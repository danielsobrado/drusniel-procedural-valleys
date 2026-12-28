import type { Camera, PerspectiveCamera, Scene, Vector3, WebGPURenderer } from 'three/webgpu';
import { PLAIN_FLOOR, PLAIN_WATER } from '../../valley/surfaceSettings';
import { findValley, type ValleyDefinition, type ValleyLight, type WalkStart } from '../../valley/valleys';
import { walkStart } from '../../valley/walkStart';
import type { ValleyMeshes } from '../buildValley';
import type { VegetationBuilder } from '../VegetationBuilder';
import { findLight } from './air/lights';
import { findStyle, type PictureStyle } from './air/pictureStyle';
import { ScenePicture } from './air/ScenePicture';
import { SunRig, type SunState } from './air/SunRig';
import type { Press } from './BladeField';
import { SEASONS, type WindSettings } from './environment';
import { FEATURES, type FeatureChoice } from './features';
import { ValleyScene, type ValleySceneOptions } from './ValleyScene';
import { VegetationKit } from './VegetationKit';

export interface ValleyWorldOptions {
  readonly renderer: WebGPURenderer;
  readonly scene: Scene;
  readonly builder: VegetationBuilder;
  /** Looks and savings to switch off; all are on by default. */
  readonly features?: Partial<FeatureChoice>;
  /** How far details reach; 1 suits a desktop, 0.6 a phone. */
  readonly detail?: number;
  /** Metres the shadow map reaches each way round the camera, its texels, and the frames that share one. */
  readonly shadows?: { readonly reach?: number; readonly texels?: number; readonly every?: number };
}

/** The light of a valley, which may bring the strength of its shafts. */
export type WorldLight = SunState & Pick<ValleyLight, 'rays' | 'shafts'>;

/** What a game needs of the valley it is in. */
export interface OpenValley {
  readonly definition: ValleyDefinition;
  readonly scene: ValleyScene;
  /** Where a walk begins, and which way it looks. */
  readonly start: WalkStart;
}

/**
 * Any of the scenes in a game: opens one with its land, plants, water, season, sun, sky,
 * haze and picture style, and changes to another while the first still stands.
 */
export class ValleyWorld {
  public readonly kit = new VegetationKit();
  public readonly sky: SunRig;
  private current: OpenValley | null = null;
  private light: WorldLight = { preset: 'morning' };
  private style: PictureStyle = findStyle('realistic');
  private picture: ScenePicture | null = null;
  /** Ends the growing of the valley asked for last. */
  private opening = new AbortController();
  /** The wind before a valley brought its own. */
  private calm: WindSettings | null = null;

  public constructor(private readonly options: ValleyWorldOptions) {
    const { renderer, scene, features, shadows } = options;
    const { environment } = this.kit;
    environment.setFeatures({ ...Object.fromEntries(FEATURES.map((id) => [id, true])), ...features });
    this.kit.useBillboards(renderer);
    renderer.shadowMap.enabled = true;
    this.sky = new SunRig(scene, environment);
    this.sky.setQuality(shadows?.texels ?? 2048, shadows?.every ?? 2);
  }

  /** The valley that stands now. */
  public get valley(): OpenValley | null {
    return this.current;
  }

  /**
   * Grow a scene and put it in place of the one before. `light` changes its sun or time of day.
   * When another is asked for meanwhile, only the last one opens, and this returns null.
   */
  public async open(which: string | ValleyDefinition, light: Partial<WorldLight> = {}): Promise<OpenValley | null> {
    this.opening.abort();
    this.opening = new AbortController();
    const { signal } = this.opening;
    const definition = typeof which === 'string' ? findValley(which) : which;
    let meshes: ValleyMeshes;
    try {
      meshes = await this.options.builder.build('valley', { recipe: definition.recipe }, { signal });
      signal.throwIfAborted();
    } catch (error) {
      if (signal.aborted) {
        return null;
      }
      throw error;
    }
    const { environment } = this.kit;
    this.close();
    environment.setSeason({ ...SEASONS[definition.season], ...definition.weather });
    environment.setLeafLight({ transmission: 0.75, wrap: 0.45, flecks: 1, canopy: 0, glow: 1, gills: 1, pools: 1, ...definition.leaf });
    environment.setWater({ ...PLAIN_WATER, ...definition.water });
    environment.setFloor({ ...PLAIN_FLOOR, ...definition.floor });
    this.calm ??= environment.wind;
    environment.setWind({ ...this.calm, ...definition.wind });
    this.calm = definition.wind === undefined ? null : this.calm;
    this.style = findStyle(definition.style ?? 'realistic');
    this.setLight({ ...definition.light, ...light });
    const options: ValleySceneOptions = { surroundings: true, detail: this.options.detail ?? 1, ...(definition.blades && { blades: definition.blades }) };
    const scene = new ValleyScene(this.kit, meshes, options);
    scene.setDetail({ crownShadows: environment.features.has('crownShadows'), nearFirst: true, hazeReach: this.sky.hazeReach });
    this.options.scene.add(scene.object);
    this.current = { definition, scene, start: definition.start ?? walkStart(definition.recipe) };
    return this.current;
  }

  /** Another sun, sky or haze for the valley that stands. */
  public setLight(light: WorldLight): void {
    this.light = light;
    this.sky.configure({ ...light, haze: (light.haze ?? findLight(light.preset).haze) * this.style.haze });
    this.options.renderer.toneMappingExposure = findLight(light.preset).exposure;
  }

  /** Another picture style for the valley that stands: one of `PICTURE_STYLES`, or your own. */
  public setStyle(style: string | PictureStyle): void {
    this.style = typeof style === 'string' ? findStyle(style) : style;
    this.setLight(this.light);
  }

  /** Height of the ground at a place. */
  public heightAt(x: number, z: number): number {
    return this.current?.scene.heightAt(x, z) ?? 0;
  }

  /** A walker's next place: out of trunks and stones, inside the valley, and on the ice where there is any. */
  public walk(x: number, z: number, radius = 0.3): { readonly x: number; readonly y: number; readonly z: number } {
    if (this.current === null) {
      return { x, y: 0, z };
    }
    const { scene } = this.current;
    const [halfX, halfZ] = scene.half;
    const free = scene.colliders.clear(x, z, radius);
    const [inX, inZ] = [Math.min(halfX - 2, Math.max(2 - halfX, free.x)), Math.min(halfZ - 2, Math.max(2 - halfZ, free.z))];
    return { x: inX, y: Math.max(scene.heightAt(inX, inZ), this.kit.environment.iceLevel), z: inZ };
  }

  /** Call once a frame before drawing. Shadows gather round `focus`, and `feet` press the grass down. */
  public update(camera: Camera, seconds: number, focus: Vector3 = camera.position, feet: readonly Press[] = []): void {
    camera.updateMatrixWorld();
    this.kit.environment.update(seconds);
    this.sky.follow(focus, this.options.shadows?.reach ?? 45, camera, seconds);
    this.current?.scene.press(feet);
    this.current?.scene.update(camera);
  }

  /**
   * Draw the world as the Lab does, with sun rays and the style of its scene. Drawing it with your
   * renderer instead leaves both out.
   */
  public draw(camera: PerspectiveCamera): void {
    const { renderer, scene } = this.options;
    this.picture ??= new ScenePicture(renderer, this.kit.environment, this.sky.sun);
    this.picture.setStyle(this.style);
    Object.assign(this.picture.shafts, { strength: this.light.rays ?? 1, glow: this.light.glow ?? 0, contrast: this.light.shafts ?? 0 });
    this.picture.draw(scene, camera);
  }

  public dispose(): void {
    this.opening.abort();
    this.close();
    this.picture?.dispose();
    this.sky.dispose();
    this.kit.dispose();
  }

  private close(): void {
    this.current?.scene.dispose();
    this.current = null;
  }
}
