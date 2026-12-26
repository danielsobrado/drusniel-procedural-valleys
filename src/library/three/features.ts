import type { EventDispatcher, Material } from 'three/webgpu';

/** Looks are part of a shader: one that is off is not compiled in and costs nothing. */
export const LOOK_FEATURES = [
  'crownTone',
  'colourPatches',
  'groundTint',
  'softTurn',
  'leafThickness',
  'rimGlow',
  'skyFill',
  'crownNormals',
  'leafShadows',
  'sunFlecks',
  'shadowEdge',
  'crownEdges',
  'airLight',
  'leafSheen',
  'footSlope',
  'footShade',
  'footSoil',
  'barkGrade',
  'barkRelief',
  'leafVeins',
  'floorDressing'
] as const;

/** Rays laid over the finished picture. They change at once, without new shaders. */
export const AIR_FEATURES = ['woodRays', 'sunRays'] as const;

/** Savings decide what is drawn, and when. */
export const SAVING_FEATURES = [
  'crownShadows',
  'viewCulling',
  'shadowSkip',
  'shadowRest',
  'screenDetail',
  'hazeCulling',
  'noisePicture',
  'grassField',
  'grassCulling',
  'drawOrder'
] as const;
/** Features that are part of shaders; the others change at once. */
const COMPILED: readonly FeatureId[] = [...LOOK_FEATURES, 'noisePicture', 'grassField'];

export type LookFeature = (typeof LOOK_FEATURES)[number];
export type AirFeature = (typeof AIR_FEATURES)[number];
export type SavingFeature = (typeof SAVING_FEATURES)[number];
export type FeatureId = LookFeature | AirFeature | SavingFeature;
export type FeatureChoice = Readonly<Record<FeatureId, boolean>>;

export const FEATURES: readonly FeatureId[] = [...LOOK_FEATURES, ...AIR_FEATURES, ...SAVING_FEATURES];

/** Nothing of the world builder's light, and every saving that does not change the picture. */
export const PLAIN_FEATURES: FeatureChoice = {
  ...(Object.fromEntries(FEATURES.map((id) => [id, false])) as Record<FeatureId, boolean>),
  viewCulling: true,
  shadowSkip: true,
  shadowRest: true,
  noisePicture: true,
  grassField: true,
  grassCulling: true,
  drawOrder: true
};

/** Which features are on, and what has to be built again when that changes. */
export class FeatureSet {
  private choice: FeatureChoice = PLAIN_FEATURES;
  private readonly followers = new Set<() => void>();

  public has(id: FeatureId): boolean {
    return this.choice[id];
  }

  /** Compiled features that are on, as a key for shaders. */
  public get key(): string {
    return COMPILED.filter((id) => this.choice[id]).join('+');
  }

  /** Returns whether shaders have to be made again. */
  public set(changes: Partial<FeatureChoice>): boolean {
    const before = this.key;
    this.choice = { ...this.choice, ...changes };
    if (this.key === before) {
      return false;
    }
    this.followers.forEach((build) => build());
    return true;
  }

  /** Run `build` now and whenever a compiled feature changes, until `owner` is disposed. */
  public follow(owner: EventDispatcher<{ dispose: unknown }>, build: () => void): void {
    const stop = (): void => {
      this.followers.delete(build);
      owner.removeEventListener('dispose', stop);
    };
    this.followers.add(build);
    owner.addEventListener('dispose', stop);
    build();
  }

  /** The same for a material, whose shader is then made again. */
  public shade(material: Material, build: () => void): void {
    const own = material.customProgramCacheKey.bind(material);
    // Light and shadow terms hang on functions, which the material's own key does not see.
    material.customProgramCacheKey = () => `${own()}|${this.key}`;
    this.follow(material as unknown as EventDispatcher<{ dispose: unknown }>, () => {
      build();
      material.needsUpdate = true;
    });
  }
}
