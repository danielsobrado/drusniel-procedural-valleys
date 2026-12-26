import type { Camera, Scene, Vector3, WebGPURenderer } from 'three/webgpu';
import { findValley, type ValleyDefinition, type WalkStart } from '../../valley/valleys';
import { walkStart } from '../../valley/walkStart';
import type { VegetationBuilder } from '../VegetationBuilder';
import { findLight } from './air/lights';
import { SunRig, type SunState } from './air/SunRig';
import type { Press } from './BladeField';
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

/** What a game needs of the valley it is in. */
export interface OpenValley {
  readonly definition: ValleyDefinition;
  readonly scene: ValleyScene;
  /** Where a walk begins, and which way it looks. */
  readonly start: WalkStart;
}

/**
 * Any of the scenes in a game: opens one with its land, plants, season, sun, sky
 * and haze, and changes to another while the first still stands.
 */
export class ValleyWorld {
  public readonly kit = new VegetationKit();
  public readonly sky: SunRig;
  private current: OpenValley | null = null;
  private asked = 0;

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
  public async open(which: string | ValleyDefinition, light: Partial<SunState> = {}): Promise<OpenValley | null> {
    this.asked += 1;
    const turn = this.asked;
    const definition = typeof which === 'string' ? findValley(which) : which;
    const meshes = await this.options.builder.build('valley', { recipe: definition.recipe });
    if (turn !== this.asked) {
      return null;
    }
    const { environment } = this.kit;
    this.close();
    environment.setSeason(definition.season);
    environment.setLeafLight({ transmission: 0.75, flecks: 1, ...definition.leaf });
    this.setLight({ ...definition.light, ...light });
    const options: ValleySceneOptions = { surroundings: true, detail: this.options.detail ?? 1, ...(definition.blades && { blades: definition.blades }) };
    const scene = new ValleyScene(this.kit, meshes, options);
    scene.setDetail({ crownShadows: environment.features.has('crownShadows'), nearFirst: true, hazeReach: this.sky.hazeReach });
    this.options.scene.add(scene.object);
    this.current = { definition, scene, start: definition.start ?? walkStart(definition.recipe) };
    return this.current;
  }

  /** Another sun, sky or haze for the valley that stands. */
  public setLight(light: SunState): void {
    this.sky.configure(light);
    this.options.renderer.toneMappingExposure = findLight(light.preset).exposure;
  }

  /** Height of the ground at a place. */
  public heightAt(x: number, z: number): number {
    return this.current?.scene.heightAt(x, z) ?? 0;
  }

  /** A walker's next place: out of trunks and stones, and inside the valley. */
  public walk(x: number, z: number, radius = 0.3): { readonly x: number; readonly y: number; readonly z: number } {
    if (this.current === null) {
      return { x, y: 0, z };
    }
    const { scene } = this.current;
    const [halfX, halfZ] = scene.half;
    const free = scene.colliders.clear(x, z, radius);
    const [inX, inZ] = [Math.min(halfX - 2, Math.max(2 - halfX, free.x)), Math.min(halfZ - 2, Math.max(2 - halfZ, free.z))];
    return { x: inX, y: scene.heightAt(inX, inZ), z: inZ };
  }

  /** Call once a frame before drawing. Shadows gather round `focus`, and `feet` press the grass down. */
  public update(camera: Camera, seconds: number, focus: Vector3 = camera.position, feet: readonly Press[] = []): void {
    camera.updateMatrixWorld();
    this.kit.environment.update(seconds);
    this.sky.follow(focus, this.options.shadows?.reach ?? 45, camera, seconds);
    this.current?.scene.press(feet);
    this.current?.scene.update(camera);
  }

  public dispose(): void {
    this.asked += 1;
    this.close();
    this.sky.dispose();
    this.kit.dispose();
  }

  private close(): void {
    this.current?.scene.dispose();
    this.current = null;
  }
}
