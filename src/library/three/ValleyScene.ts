import { Group, Mesh, type Camera, type MeshStandardNodeMaterial } from 'three/webgpu';
import { findGrass } from '../../blades/grasses';
import type { BladePalette, BladeSettings } from '../../blades/BladeSettings';
import type { BladeReach } from '../../blades/stems';
import { footingAt, groundHeight, groundRange, type Footing } from '../../valley/GroundMap';
import { canopyShade } from '../../valley/canopyMap';
import type { ValleyMeshes } from '../buildValley';
import { ColliderMap, valleyColliders } from '../colliders';
import { soilShade } from '../../blades/stand';
import { BladeField, type Press } from './BladeField';
import { mappedGround, type MappedGround } from './ground';
import { createGroundMaterial, type GroundMaterial } from './groundMesh';
import { createWater } from './water';
import { GroundTiles } from './GroundTiles';
import { createFarRange } from './farRange';
import { createSurroundings } from './surroundings';
import { createRoof } from './cavern';
import type { Glower } from './GlowMap';
import { GlowSprites } from './GlowSprites';
import { hasSeaRocks, SeaRocks } from './SeaRocks';
import { Spray } from './Spray';
import { ValleyTerrain } from '../../valley/ValleyTerrain';
import type { VegetationLayer } from './VegetationLayer';
import { ShadowTurns } from './ShadowTurns';
import { ViewScope, type DetailSettings } from './ViewScope';
import type { VegetationKit } from './VegetationKit';

export interface ValleySceneOptions {
  /** Changes to the grass the recipe names. */
  readonly blades?: Partial<BladeSettings>;
  readonly palette?: BladePalette;
  readonly reach?: Partial<BladeReach>;
  /** How far details reach; 1 suits a desktop, 0.6 a phone. */
  readonly detail?: number;
  /** Hills round the valley, up to the horizon. */
  readonly surroundings?: boolean;
}

/** Turn and distance the camera may move before plants are sorted again. */
const RESORT_METERS = 0.6;
const RESORT_COSINE = Math.cos((3.5 * Math.PI) / 180);

/** Mean colour of the soil. */
function meanSurface(surface: Float32Array): [number, number, number] {
  const sum: [number, number, number] = [0, 0, 0];
  surface.forEach((value, index) => index % 4 < 3 && (sum[index % 4] += value));
  return sum.map((value) => value / (surface.length / 4)) as [number, number, number];
}

/** A generated valley, ready to add to a scene. */
export class ValleyScene {
  public readonly object = new Group();
  public readonly blades: BladeField;

  public readonly layers: readonly VegetationLayer[];
  /** Trunks and large stones, for walkers and physics. */
  public readonly colliders: ColliderMap;
  private readonly ground: MappedGround;
  private readonly soil: GroundMaterial;
  private readonly land: GroundTiles;
  private readonly water: Mesh | null = null;
  private readonly hills: Mesh | null = null;
  private readonly range: Mesh | null = null;
  private readonly spray: Spray | null = null;
  private readonly rocks: SeaRocks | null = null;
  private readonly roof: Mesh | null = null;
  private readonly lights: GlowSprites;
  private readonly tone: readonly [number, number, number];
  private readonly view = new ViewScope();
  private readonly turns = new ShadowTurns<VegetationLayer>();
  private readonly sorted = { x: Infinity, y: 0, z: 0, dx: 0, dy: 0, dz: 0, fov: 0 };

  public constructor(
    private readonly kit: VegetationKit,
    private readonly meshes: ValleyMeshes,
    { blades, palette, reach, detail = 1, surroundings = false }: ValleySceneOptions = {}
  ) {
    const { valley } = meshes;
    const { ground, recipe } = valley;
    const { environment } = kit;
    const grass = findGrass(recipe.grass);
    this.object.name = 'valley';
    this.colliders = new ColliderMap(valleyColliders(valley));
    this.view.detail = detail;
    this.view.turns = this.turns;
    this.ground = mappedGround(ground, valley.contacts, valley);
    this.soil = createGroundMaterial(environment, this.ground, palette ?? grass.palette, reach?.far ?? 64, {
      picture: kit.textures.ground(), leaves: kit.textures.litter(), water: ground.water, crust: recipe.crust, crags: recipe.land.crags ?? 0, loose: recipe.path?.loose ?? 0, puddles: recipe.path?.puddles ?? 0, ...(recipe.fields !== undefined && { fields: { metres: recipe.fields, half: [ground.size / 2, ground.length / 2] } })
    });
    this.tone = meanSurface(ground.surface);
    this.land = new GroundTiles(ground, this.soil.material);
    this.object.add(this.land.object);
    if (surroundings) {
      this.hills = createSurroundings(recipe, this.soil.material);
      this.object.add(this.hills);
      this.range = createFarRange(recipe, this.soil.material);
      if (this.range !== null) {
        this.object.add(this.range);
      }
    }
    if ((recipe.land.roof ?? 0) > 0) {
      this.roof = createRoof(environment, recipe);
      this.object.add(this.roof);
    }
    this.lights = new GlowSprites(environment, recipe, this.claim());
    this.object.add(this.lights.object);
    if (ground.water !== null) {
      const { size, meander, stream, sea = 0 } = recipe.land;
      const coast = sea > 0 ? recipe.land : undefined;
      this.water = createWater(environment, this.ground, ground.water, ground.length, Math.min(size, meander * 2 + stream * 3 + 24), coast);
      this.object.add(this.water);
      if (coast !== undefined) {
        const terrain = new ValleyTerrain(recipe.land, recipe.seed);
        this.spray = new Spray(environment, terrain, recipe.seed);
        this.spray.setDetail(detail);
        this.object.add(this.spray.object);
        if (hasSeaRocks(terrain)) {
          this.rocks = new SeaRocks(environment, terrain, recipe.seed);
          this.rocks.setDetail(detail);
          this.object.add(this.rocks.mesh);
        }
      }
    }
    this.blades = new BladeField(environment, {
      grass: recipe.grass,
      ground: this.ground,
      heights: [ground.lowest, ground.highest],
      heightsNear: (x, z, reachOut) => groundRange(ground, x, z, reachOut),
      renderer: kit.renderer,
      extent: [ground.size / 2, ground.length / 2],
      ...(blades && { settings: blades }),
      ...(palette && { palette }),
      ...(reach && { reach })
    });
    this.object.add(this.blades.object);
    this.matchSoil(palette ?? grass.palette);
    const footing = (x: number, z: number): Footing => ({ ...footingAt(ground, x, z), shade: canopyShade(valley.canopy, ground, x, z) });
    this.layers = meshes.layers.map(({ placements, tree, plant, levels }) =>
      tree !== undefined
        ? kit.treeLayer(tree, levels, placements.items, footing)
        : kit.plantLayer(placements.id, plant ?? [], levels, placements.items, footing)
    );
    this.layers.forEach((layer) => this.object.add(layer.object));
  }

  /**
   * Make the water level, the tone of the ground and the light of fungi, which all scenes of a kit share,
   * those of this one. A new scene does so itself; call it when another was made and this is the one to be seen.
   */
  public claim(): readonly Glower[] {
    const { environment } = this.kit;
    const { valley } = this.meshes;
    environment.waterLevel.value = valley.ground.water ?? -1e4;
    environment.groundTone.value.setRGB(...this.tone);
    return environment.glowMap.set(valley);
  }

  /** Bring grass and plants in step with the camera. Call it before each frame. */
  public update(camera: Camera): void {
    const e = camera.matrixWorld.elements;
    const s = this.sorted;
    const lens = camera.projectionMatrix.elements[0];
    const moved = Math.hypot(e[12] - s.x, e[13] - s.y, e[14] - s.z);
    const turned = e[8] * s.dx + e[9] * s.dy + e[10] * s.dz;
    this.blades.update({ x: e[12], z: e[14] });
    this.kit.refreshBillboards();
    this.spray?.update();
    this.lights.update();
    if (this.hills !== null) {
      // Shadows of clouds go on over the hills.
      this.hills.receiveShadow = this.kit.environment.cloudShade.value > 0;
    }
    this.turns.next()?.update(this.view);
    const shadows = this.kit.environment.shadowArea.value;
    if (moved < RESORT_METERS && turned > RESORT_COSINE && lens === s.fov && shadows.equals(this.view.shadowArea)) {
      return;
    }
    Object.assign(s, { x: e[12], y: e[13], z: e[14], dx: e[8], dy: e[9], dz: e[10], fov: lens });
    this.view.shadowArea.copy(shadows);
    this.view.read(camera);
    this.land.update(this.view.place, this.view.reach);
    this.layers.forEach((layer) => layer.update(this.view));
  }

  /** Metres from the middle to the border of the ground, along x and z. */
  public get half(): readonly [number, number] {
    const { size, length } = this.meshes.valley.ground;
    return [size / 2, length / 2];
  }

  /** Height of the ground, for a walker or a camera. */
  public heightAt(x: number, z: number): number {
    return groundHeight(this.meshes.valley.ground, x, z);
  }

  public press(presses: readonly Press[]): void {
    this.blades.setPresses(presses);
  }

  /** Change how far details reach, and where and how billboards take over. */
  public setDetail(settings: Partial<DetailSettings>): void {
    Object.assign(this.view, settings);
    this.rocks?.setDetail(this.view.detail);
    this.spray?.setDetail(this.view.detail);
    this.turns.forget();
    // The ground is dear to shade and mostly under grass, so it waits until that is drawn.
    [...this.land.object.children, ...(this.hills === null ? [] : [this.hills]), ...(this.range === null ? [] : [this.range]), ...(this.roof === null ? [] : [this.roof])].forEach((mesh) => (mesh.renderOrder = this.view.nearFirst ? 1 : 0));
    this.sorted.x = Infinity;
  }

  public setGrassPalette(palette: BladePalette): void {
    this.blades.configure({ palette });
    this.matchSoil(palette);
  }

  /** Far ground takes the colours of the grass, and tall grass shades it. */
  private matchSoil(palette: BladePalette): void {
    this.soil.setGrass(palette, soilShade(this.blades.height), this.blades.patchwork, this.blades.waves);
  }

  public dispose(): void {
    this.layers.forEach((layer) => layer.dispose());
    this.blades.dispose();
    this.land.dispose();
    [this.water, this.hills, this.range, this.roof].forEach((mesh) => mesh?.geometry.dispose());
    this.soil.material.dispose();
    (this.roof?.material as MeshStandardNodeMaterial | undefined)?.dispose();
    this.spray?.dispose();
    this.rocks?.dispose();
    this.lights.dispose();
    (this.water?.material as MeshStandardNodeMaterial | undefined)?.dispose();
    this.ground.dispose();
    this.object.removeFromParent();
  }
}
