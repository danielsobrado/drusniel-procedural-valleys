import { Box3, CapsuleGeometry, Group, Mesh, MeshStandardNodeMaterial, SphereGeometry, Vector3, type Camera, type Material, type Object3D } from 'three/webgpu';
import { findGrass } from '../blades/grasses';
import { LAB_PRESETS } from '../config/interfaceConfig';
import { LAB_CONFIG, type QualityLevel } from '../config/labConfig';
import type { Stage } from '../engine/Stage';
import type { WalkGround } from '../engine/WalkMode';
import { ValleyScene } from '../library/three/ValleyScene';
import { BILLBOARD_REACH, type VegetationKit } from '../library/three/VegetationKit';
import type { LevelLoad } from '../library/three/VegetationLayer';
import { ViewScope, type DetailSettings } from '../library/three/ViewScope';
import type { ValleyMeshes } from '../library/buildValley';
import { findSpecies } from '../trees/species';
import { findValley, type WalkStart } from '../valley/valleys';
import { roofHeight } from '../valley/roof';
import { ValleyTerrain } from '../valley/ValleyTerrain';
import { walkStart } from '../valley/walkStart';
import type { CameraView, ProjectState } from './ProjectState';
import { GROVE_SIZE, sceneRecipe } from './sceneRecipes';
import { createBuilder } from './createBuilder';
import { createStand, standKey, type Stand } from './stands';

/** What is on stage. Another of these is another scene, not a change to the one that stands. */
function placeOf({ mode, subject, valley }: ProjectState): string {
  return mode === 'valley' || mode === 'walk' ? `valley:${valley.id}` : `${mode}:${subject.kind}:${subject.id}`;
}

/** Builds what a project describes and keeps it in step, doing only the work a change needs. */
export class SceneDirector {
  /** Something is being grown or its shaders are being made. */
  public onBusy: ((busy: boolean) => void) | null = null;
  public onError: ((error: unknown) => void) | null = null;
  /** Signs over the plants on stage have changed. */
  public onStand: ((stand: Stand | null) => void) | null = null;

  private builder = createBuilder();
  private readonly view = new ViewScope();
  private land: ValleyScene | null = null;
  private stand: Stand | null = null;
  private figure: Mesh | null = null;
  private landKey = '';
  private standKey = '';
  private pictureKey = '';
  private readonly yard = new Group();
  private grassKey = '';
  /** Species whose leaves may wear a palette of the project. */
  private recoloured: string | null = null;
  private wanted: ProjectState | null = null;
  /** What is being built, and the end of it. */
  private building: { readonly place: string; readonly end: AbortController } | null = null;
  private work: Promise<void> | null = null;
  private quality: QualityLevel = LAB_CONFIG.quality.high;

  public constructor(
    private readonly stage: Stage,
    private readonly kit: VegetationKit
  ) {
    stage.onFrame = (camera) => this.frame(camera);
    stage.scene.add(this.yard);
    stage.groundAt = (x, z) => this.land?.heightAt(x, z) ?? 0;
  }

  /**
   * Follow a project. While something is being built only the newest wish is kept. When that is another scene,
   * the one being built is given up; a change to the same scene lets it finish, so it moves while a slider does.
   */
  public show(state: ProjectState): Promise<void> {
    this.applyLight(state);
    this.wanted = state;
    if (this.building !== null && this.building.place !== placeOf(state)) {
      this.building.end.abort();
    }
    this.work ??= this.run();
    return this.work;
  }

  public setQuality(quality: QualityLevel, state: ProjectState): void {
    this.quality = quality;
    this.stage.setQuality(quality);
    this.applyDetail(state);
    this.grassKey = '';
    this.applyGrass(state);
  }

  /** Where the camera should stand for what is on stage. */
  public framing(state: ProjectState): CameraView {
    if (this.stand?.view != null) {
      return this.stand.view;
    }
    if (this.stand?.bounds !== undefined) {
      return this.stage.viewOf(this.stand.bounds, 1, [0, 0.05, 1]);
    }
    const preset = state.origin.kind === 'preset' ? LAB_PRESETS.find(({ id }) => id === state.origin.id) : undefined;
    if (preset?.view !== undefined && state.mode === 'plant' && state.subject.id === preset.subject) {
      const { position, target } = preset.view;
      return { position: this.above(position), target: this.above(target) };
    }
    if (state.mode === 'plant' || state.mode === 'lab') {
      const box = this.subjectBox();
      return this.stage.viewOf(box, state.subject.kind === 'grass' ? 0.8 : 1);
    }
    if (state.mode === 'grove') {
      const height = this.specimenHeight(state);
      // From just outside the stand, or the nearest tree would fill the picture.
      const far = GROVE_SIZE / 2 + 5 + height * 0.7;
      return { position: [far * 0.35, 2 + height * 0.45, far], target: [0, height * 0.36, 0] };
    }
    const recipe = sceneRecipe(state);
    const { land } = recipe;
    const terrain = new ValleyTerrain(land, state.valley.seed);
    const z = (land.length ?? land.size) / 2 - 24;
    const x = terrain.centre(z) * 0.9 + 4;
    // In a cavern the eye stays below the rock that hangs before it.
    const rock = (land.roof ?? 0) > 0 ? Math.min(...[0, 8, 16, 24, 32].map((ahead) => roofHeight(recipe, x, z - ahead))) - 3 : Infinity;
    return {
      position: [x, Math.min((this.land?.heightAt(x, z) ?? 0) + 12, rock), z],
      target: [terrain.centre(z - 62), (this.land?.heightAt(terrain.centre(z - 62), z - 62) ?? 0) + 3, z - 62]
    };
  }

  /** A place whose height counts from the ground. */
  private above([x, y, z]: readonly number[]): number[] {
    return [x, (this.land?.heightAt(x, z) ?? 0) + y, z];
  }

  /** A place to begin a walk: beside the stream, looking up the valley. */
  public walkStart(state: ProjectState): WalkStart {
    const { start } = findValley(state.valley.id);
    if (start !== undefined) {
      return start;
    }
    return walkStart(sceneRecipe(state));
  }

  public get walkGround(): WalkGround {
    const colliders = this.land?.colliders;
    return { heightAt: (x, z) => Math.max(this.land?.heightAt(x, z) ?? 0, -0.5, this.kit.environment.iceLevel), half: this.land?.half ?? [20, 20], ...(colliders && { clear: (x: number, z: number) => colliders.clear(x, z) }) };
  }

  /** Plants and triangles drawn at each level now. */
  public get load(): readonly LevelLoad[] {
    return [...(this.stand?.layers ?? this.land?.layers ?? [])].flatMap(({ load }) => load);
  }

  public get billboardBytes(): number {
    return this.kit.billboardBytes;
  }

  public get tree(): Stand['tree'] {
    return this.stand?.tree ?? null;
  }

  private async run(): Promise<void> {
    while (this.wanted !== null) {
      const state = this.wanted;
      this.wanted = null;
      const end = new AbortController();
      this.building = { place: placeOf(state), end };
      try {
        await this.build(state, end.signal);
      } catch (error) {
        if (!end.signal.aborted) {
          this.onError?.(error);
        }
      }
    }
    // At once, or a wish made before this promise is heard of would be lost.
    this.building = null;
    this.work = null;
    this.onBusy?.(false);
  }

  private async build(state: ProjectState, signal: AbortSignal): Promise<void> {
    await this.applyFeatures(state);
    signal.throwIfAborted();
    const recipe = sceneRecipe(state);
    const { views, texels } = state.detail;
    const pictureKey = `${views}:${texels}`;
    // Grass changes in place, so its kind is no reason to plant a valley again.
    const landKey = JSON.stringify([{ ...recipe, grass: '' }, pictureKey]);
    const wanted = standKey(state);
    const nextStand = wanted === '' ? '' : `${wanted}${pictureKey}`;
    if (landKey !== this.landKey || nextStand !== this.standKey) {
      this.onBusy?.(true);
      const pictures = `${pictureKey}:${this.quality.billboardTexels}`;
      if (pictures !== this.pictureKey) {
        this.kit.useBillboards(this.stage.drawer, { views: Number(views), texels: texels === 'auto' ? this.quality.billboardTexels : Number(texels) });
        this.pictureKey = pictures;
      }
    }
    if (this.builder.stopped) {
      this.builder = createBuilder();
    }
    const [grown, set] = await Promise.allSettled([
      landKey === this.landKey ? null : this.builder.build('valley', { recipe }, { signal }),
      nextStand === this.standKey ? null : createStand(state, this.kit, this.builder, signal)
    ]);
    const stand = set.status === 'fulfilled' ? set.value : null;
    let land: ValleyScene | null = null;
    try {
      signal.throwIfAborted();
      if (grown.status === 'rejected' || set.status === 'rejected') {
        throw (grown.status === 'rejected' ? grown : (set as PromiseRejectedResult)).reason;
      }
      if (grown.value !== null) {
        land = this.stageLand(grown.value, state);
        await this.warm(land.object);
        signal.throwIfAborted();
      }
      if (stand !== null) {
        await this.warm(new Group().add(...stand.layers.map(({ object }) => object)));
        signal.throwIfAborted();
      }
    } catch (error) {
      land?.dispose();
      stand?.layers.forEach((layer) => layer.dispose());
      throw error;
    }
    // Nothing waits from here on: land and plants change in the same frame.
    if (land !== null) {
      this.replaceLand(land);
      this.landKey = landKey;
    }
    if (nextStand !== this.standKey) {
      this.replaceStand(stand);
      this.standKey = nextStand;
    }
    this.applyColours(state);
    this.applyGrass(state);
    this.applyView(state);
    this.applyDetail(state);
  }

  private async applyFeatures({ features }: ProjectState): Promise<void> {
    if (this.kit.environment.setFeatures(features) && this.land !== null) {
      this.onBusy?.(true);
      await this.stage.renewShaders();
    }
  }

  private replaceStand(stand: Stand | null): void {
    this.stand?.layers.forEach((layer) => layer.dispose());
    this.stand = stand;
    if (stand !== null) {
      this.yard.add(...stand.layers.map(({ object }) => object));
    }
    this.onStand?.(stand);
  }

  /** Land that is ready to be seen, while the one before still is. */
  private stageLand(meshes: ValleyMeshes, state: ProjectState): ValleyScene {
    const { grassNear, grassFar } = this.quality;
    try {
      const land = new ValleyScene(this.kit, meshes, { reach: { near: grassNear, far: grassFar }, surroundings: true });
      land.setDetail(this.detailOf(state));
      this.layGrass(land, state);
      land.update(this.stage.camera);
      return land;
    } finally {
      this.land?.claim();
    }
  }

  private replaceLand(land: ValleyScene): void {
    this.land?.dispose();
    this.land = land;
    this.grassKey = '';
    land.claim();
    this.stage.scene.add(land.object);
  }

  /** Make the shaders of what is not on stage yet. Without them it is still drawn, after a pause. */
  private async warm(object: Object3D): Promise<void> {
    await this.stage.compile(this.withHidden(object)).catch(() => undefined);
  }

  /** Layers hide meshes that draw nothing yet; shaders are made for those too. */
  private withHidden(object: Object3D): Object3D {
    object.traverse((child) => {
      if (child.name !== 'blade-tile' && child.name !== 'plume-tile') {
        child.visible = true;
      }
    });
    return object;
  }

  private applyLight(state: ProjectState): void {
    const { environment } = this.kit;
    environment.setSeason(this.seasonOf(state));
    environment.setWind(state.wind);
    environment.setLeafLight(state.leaf);
    environment.setWater(state.water);
    environment.setFloor(state.floor);
    this.stage.setLight(state.light, state.style);
  }

  private seasonOf({ season: { autumn, bare, spring, dry, snow, snowClumps } }: ProjectState): Parameters<typeof this.kit.environment.setSeason>[0] {
    return { autumn, bare, spring, dry, snow, snowClumps };
  }

  private detailOf({ detail, features }: ProjectState): DetailSettings {
    const { reach, billboards, billboardFrom, blend } = detail;
    return {
      detail: this.quality.detail * reach,
      billboards,
      billboardReach: billboardFrom / BILLBOARD_REACH,
      blend,
      viewCulling: features.viewCulling,
      shadowSkip: features.shadowSkip,
      crownShadows: features.crownShadows,
      nearFirst: features.drawOrder,
      screenHeight: features.screenDetail ? this.stage.height : 0,
      hazeReach: features.hazeCulling ? this.stage.sun.hazeReach : 0
    };
  }

  private applyDetail(state: ProjectState): void {
    const settings = this.detailOf(state);
    this.stage.sun.sky.mesh.renderOrder = state.features.drawOrder ? 2 : -10;
    this.stage.shadowRest = state.features.shadowRest;
    this.land?.setDetail(settings);
    Object.assign(this.view, settings);
    if (state.mode === 'plant') {
      // A single plant can afford its closest level at any distance it is looked at from.
      this.view.detail = 6;
    }
    this.kit.environment.levelTint.value = state.detail.tint ? 1 : 0;
  }

  private applyColours({ subject, leafPalette }: ProjectState): void {
    if (this.recoloured !== null && this.recoloured !== subject.id) {
      // Materials are shared by every tree of a species; scenes want its own colours.
      const { palette } = findSpecies(this.recoloured);
      this.kit.treeMaterials(findSpecies(this.recoloured)).setPalette(palette.shade, palette.light);
      this.recoloured = null;
    }
    if (subject.kind === 'tree') {
      const species = findSpecies(subject.id);
      this.recoloured = species.id;
      const { shade, light } = leafPalette === 'own' ? species.palette : LAB_CONFIG.leafPalettes[leafPalette];
      this.kit.treeMaterials(species).setPalette(shade, light);
    }
  }

  private applyGrass(state: ProjectState): void {
    const key = JSON.stringify([state.grass, this.quality]);
    if (this.land === null || key === this.grassKey) {
      return;
    }
    this.grassKey = key;
    this.layGrass(this.land, state);
  }

  private layGrass(land: ValleyScene, { grass }: ProjectState): void {
    const { id, ...settings } = grass;
    const { palette, shape } = findGrass(id);
    const { grassNear: near, grassFar: far, grassDensity, grassJoints } = this.quality;
    // Plumes make the picture of a stand, so fewer of them go than of its blades.
    const counts = { density: settings.density * grassDensity, plumes: settings.plumes / Math.sqrt(grassDensity), joints: Math.min(settings.joints, grassJoints) };
    land.blades.configure({ settings: { ...settings, ...counts }, shape, reach: { near, far } });
    land.setGrassPalette(palette);
  }

  private applyView(state: ProjectState): void {
    const { view, mode } = state;
    const [first] = this.stand?.layers ?? [];
    if (first !== undefined && mode === 'plant') {
      first.fixedLevel = view.level === 'auto' ? null : Number(view.level);
    }
    if (first !== undefined) {
      const { radius } = first.extent;
      this.stage.shadowReach = mode === 'plant' ? Math.max(1.2, radius * 1.5) : Math.min(78, Math.max(3, radius * 5.5));
    } else {
      this.stage.shadowReach = mode === 'plant' ? 5 : mode === 'grove' ? 40 : mode === 'walk' ? 36 : 78;
    }
    this.stage.steady = mode === 'lab';
    this.stage.turntable = view.turntable && mode !== 'walk';
    this.stage.scene.traverse((object) => {
      const { material, name } = object as Mesh;
      if (material !== undefined && name !== 'sky') {
        (material as Material & { wireframe?: boolean }).wireframe = view.wireframe;
      }
    });
    this.showFigure(view.figure, state);
  }

  /** A person of 1.75 metres, to judge sizes by. */
  private showFigure(shown: boolean, state: ProjectState): void {
    if (shown && this.figure === null) {
      const material = new MeshStandardNodeMaterial({ color: '#c96f4a', roughness: 0.8 });
      this.figure = new Mesh(new CapsuleGeometry(0.2, 1.05, 6, 16), material);
      const head = new Mesh(new SphereGeometry(0.125, 20, 14), material);
      head.position.y = 0.86;
      this.figure.add(head);
      for (const part of [this.figure, head]) {
        part.castShadow = true;
      }
      this.stage.scene.add(this.figure);
    }
    if (this.figure !== null) {
      this.figure.visible = shown;
      const x = state.mode === 'plant' ? Math.max(0.6, this.specimenHeight(state) * 0.12 + 0.5) : 2;
      this.figure.position.set(x, (this.land?.heightAt(x, 1) ?? 0) + 0.725, state.mode === 'plant' ? 0.4 : 1);
    }
  }

  private specimenHeight({ subject, shape }: ProjectState): number {
    return subject.kind === 'tree' ? shape.height * Math.min(1.1, 0.16 + 0.84 * subject.age) : subject.kind === 'grass' ? 1 : (this.stand?.layers[0].extent.radius ?? 0.6) * 1.6;
  }

  private subjectBox(): Box3 {
    const [layer] = this.stand?.layers ?? [];
    if (layer === undefined) {
      return new Box3(new Vector3(-1.6, 0, -1.6), new Vector3(1.6, 0.9, 1.6));
    }
    const { center, radius } = layer.extent;
    const box = new Box3();
    layer.levels.forEach(({ parts }) =>
      parts.forEach(({ geometry }) => {
        if (geometry.boundingBox !== null) {
          box.union(geometry.boundingBox);
        }
      })
    );
    return box.isEmpty() ? new Box3().setFromCenterAndSize(center, new Vector3(radius, radius * 2, radius)) : box;
  }

  private frame(camera: Camera): void {
    this.land?.update(camera);
    if (this.stage.walk.active) {
      const { x, y, z } = this.stage.walk.feet;
      this.land?.press([{ x, y, z, radius: 0.55 }]);
    }
    if (this.stand !== null) {
      this.view.read(camera);
      this.stand.layers.forEach((layer) => layer.update(this.view));
    }
  }
}

