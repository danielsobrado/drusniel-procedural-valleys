import { Color, Vector2, Vector3, Vector4 } from 'three/webgpu';
import { dot, Fn, normalWorldGeometry, positionWorld, sin, smoothstep, step, uniform, vec2, type ShaderNode } from './tsl';
import { PLAIN_FLOOR, PLAIN_WATER, type FloorSettings, type WaterSettings } from '../../valley/surfaceSettings';
import { GlowMap } from './GlowMap';
import { FeatureSet, type FeatureChoice } from './features';
import { noiseNode, pictureNoiseNode } from './noise';

export type SeasonName = 'spring' | 'summer' | 'autumn' | 'winter';

export interface SeasonSettings {
  /** 0 is summer green, 1 full autumn colour. */
  readonly autumn: number;
  /** Share of leaves dropped from trees that drop them. */
  readonly bare: number;
  /** Fresh yellow-green and flowers in the grass. */
  readonly spring: number;
  /** Straw in the grass. */
  readonly dry: number;
  /** Snow lying on what faces up. */
  readonly snow: number;
  /** 0 lays snow in loads on whole boughs; above that it lies in heaps with bare boughs between, 1 with the most. */
  readonly snowClumps: number;
}

export const SEASONS: Readonly<Record<SeasonName, SeasonSettings>> = {
  spring: { autumn: 0, bare: 0.12, spring: 1, dry: 0, snow: 0, snowClumps: 0 },
  summer: { autumn: 0, bare: 0, spring: 0, dry: 0.12, snow: 0, snowClumps: 0 },
  autumn: { autumn: 0.85, bare: 0.22, spring: 0, dry: 0.5, snow: 0, snowClumps: 0 },
  winter: { autumn: 1, bare: 0.94, spring: 0, dry: 0.55, snow: 0.85, snowClumps: 0 }
};

export interface WindSettings {
  /** Degrees the wind blows towards, from east round to south. */
  readonly bearing: number;
  /** 0 is still, 1 a fresh breeze, 2 a gale. */
  readonly strength: number;
  readonly gusts: number;
  readonly speed: number;
}

export interface LeafLightSettings {
  /** Sun that comes through a leaf. */
  readonly transmission: number;
  /** How far light wraps round a crown. */
  readonly wrap: number;
  /** Depth of the shade baked into crowns. */
  readonly occlusion: number;
  /** Rain on leaves and bark; seen while `leafSheen` or `barkGrade` is on. */
  readonly wet: number;
  /** Sun that falls through gaps in the crowns; seen while `sunFlecks` is on. */
  readonly flecks: number;
  /** Sky that crowns keep from plants and soil below them. */
  readonly canopy: number;
  /** Light that fungi give. */
  readonly glow: number;
  /** Share of it that shines inside their caps. */
  readonly gills: number;
  /** Share of it that falls on what stands round them. */
  readonly pools: number;
}

export interface WindNodes {
  /** Wind here and now: steady push plus the passing gust. */
  readonly force: ShaderNode;
  /** Only the gust, 0..1. */
  readonly gust: ShaderNode;
}

type Uniforms<T> = { readonly [Key in keyof T]: ShaderNode };
const uniformsOf = <T extends object>(settings: T): Uniforms<T> => Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, uniform(value)])) as Uniforms<T>;
function assign<T extends object>(nodes: Uniforms<T>, settings: Partial<T>): void {
  for (const [key, value] of Object.entries(settings) as [keyof T, unknown][]) {
    nodes[key].value = value;
  }
}

/**
 * Season, wind and leaf light shared by every material of a scene, so one call
 * changes trees, plants and grass together.
 */
export class VegetationEnvironment {
  /** Switches for parts of the light and for what is drawn. */
  public readonly features = new FeatureSet();
  public readonly time = uniform(0);
  public readonly windDirection = uniform(new Vector2(1, 0));
  public readonly windStrength = uniform(0.6);
  public readonly windGusts = uniform(0.6);
  public readonly windSpeed = uniform(1);
  public readonly autumn = uniform(0);
  public readonly bare = uniform(0);
  public readonly spring = uniform(0);
  public readonly dry = uniform(0.12);
  public readonly snow = uniform(0);
  public readonly snowClumps = uniform(0);
  public readonly snowColor = uniform(new Color('#e6edf5'));
  /** Sky mirrored by water; set them to the colours of your own. */
  public readonly skyHorizon = uniform(new Color('#b9cbd6'));
  public readonly skyZenith = uniform(new Color('#4f7fb0'));
  /** Northern lights and stars, in the sky and in what mirrors it. */
  public readonly aurora = uniform(0);
  /** 0 folds them in many curtains, 1 gathers them in one curling ribbon. */
  public readonly ribbon = uniform(0);
  public readonly stars = uniform(0);
  /** How much of the sun passing clouds take from the land, 0 for none. */
  public readonly cloudShade = uniform(0);
  public readonly transmission = uniform(0.75);
  public readonly wrap = uniform(0.45);
  public readonly occlusion = uniform(1);
  public readonly wet = uniform(0);
  public readonly flecks = uniform(1);
  public readonly canopy = uniform(0);
  public readonly glow = uniform(1);
  /** Shares of that glow: inside the caps of fungi, and on what stands round them. */
  public readonly gills = uniform(1);
  public readonly pools = uniform(1);
  /** Motes that drift in the air, 0 for none. */
  public readonly spores = uniform(0);
  /** Small lights on the roof of a cavern, 0 for none. */
  public readonly glints = uniform(0);
  /** What glowing growths throw on the land round them; see `GlowMap`. */
  public readonly glowMap = new GlowMap();
  public readonly water = uniformsOf(PLAIN_WATER);
  public readonly floor = uniformsOf(PLAIN_FLOOR);
  /** Towards the sun; sun flecks need it. */
  public readonly sunDirection = uniform(new Vector3(0.4, 0.8, 0.45));
  /** Height of still water in the scene; far below everything when there is none. */
  public readonly waterLevel = uniform(-1e4);
  /** Mean colour of the ground, for the feet of plants and the light it throws up. */
  public readonly groundTone = uniform(new Color('#4d4a30'));
  /** Haze in the air, 0 on a clear day; sun rays show more of themselves in it. */
  public readonly haze = uniform(0.3);
  /** Colours trees and plants by the level of detail they are drawn at, 0..1. */
  public readonly levelTint = uniform(0);

  /** Middle of the shadow map in the world, and how far it reaches; 0 when there is none to tell of. */
  public readonly shadowArea = uniform(new Vector4(0, 0, 0, 0));

  /**
   * Noise for decoration, 0..1: from a picture, or worked out when that is switched
   * off. Which of them is decided each time a shader is made.
   */
  public readonly noise = Fn(([point]: ShaderNode[]) => (this.features.has('noisePicture') ? pictureNoiseNode(point) : noiseNode(point))) as (point: ShaderNode) => ShaderNode;

  /**
   * Tell where the sun's shadow map lies. Crowns beyond it then get an estimate
   * of their own shade, so trees do not brighten where the map ends.
   */
  public setShadowArea({ x, y, z }: { readonly x: number; readonly y: number; readonly z: number }, reach: number): void {
    this.shadowArea.value.set(x, y, z, reach);
  }

  /** 0 where the shadow map covers a place, 1 beyond it. */
  public beyondShadows(place: ShaderNode): ShaderNode {
    const { xyz, w: reach } = this.shadowArea;
    return smoothstep(reach.mul(0.85), reach.mul(1.05), place.sub(xyz).length()).mul(step(0.001, reach));
  }

  /** Coloured light from fungi at a place in the world, less of it high above them. */
  public glowAt(place: ShaderNode): ShaderNode {
    return this.glowMap.at(place).mul(this.glow).mul(this.pools);
  }

  /** The same thrown back by the surface that is drawn. */
  public glowOn(surface: ShaderNode): ShaderNode {
    return surface.mul(this.glowAt(positionWorld)).mul(normalWorldGeometry.y.mul(0.3).add(0.7));
  }

  /** Turn features on or off, all at once. Returns whether shaders have to be made again. */
  public setFeatures(changes: Partial<FeatureChoice>): boolean {
    return this.features.set(changes);
  }

  /** Advance the wind by the seconds since the last frame. */
  public update(seconds: number): void {
    this.time.value += seconds;
  }

  public setSeason(season: SeasonName | Partial<SeasonSettings>): void {
    const settings = typeof season === 'string' ? SEASONS[season] : season;
    for (const [key, value] of Object.entries(settings) as [keyof SeasonSettings, number][]) {
      this[key].value = value;
    }
  }

  public setWind({ bearing, strength, gusts, speed }: Partial<WindSettings>): void {
    if (bearing !== undefined) {
      const angle = (bearing * Math.PI) / 180;
      this.windDirection.value.set(Math.cos(angle), Math.sin(angle));
    }
    this.windStrength.value = strength ?? this.windStrength.value;
    this.windGusts.value = gusts ?? this.windGusts.value;
    this.windSpeed.value = speed ?? this.windSpeed.value;
  }

  /** The wind as it is set. */
  public get wind(): WindSettings {
    const { x, y } = this.windDirection.value as Vector2;
    return { bearing: (Math.atan2(y, x) * 180) / Math.PI, strength: this.windStrength.value, gusts: this.windGusts.value, speed: this.windSpeed.value };
  }

  public setLeafLight(settings: Partial<LeafLightSettings>): void {
    for (const [key, value] of Object.entries(settings) as [keyof LeafLightSettings, number][]) {
      this[key].value = value;
    }
  }

  /** Height of ice that bears a walker; far below everything when there is none. */
  public get iceLevel(): number {
    return this.water.ice.value > 0.5 ? this.waterLevel.value : -1e4;
  }

  public setWater(settings: Partial<WaterSettings>): void {
    assign(this.water, settings);
  }

  /** Fallen leaves and moss on the soil. */
  public setFloor(settings: Partial<FloorSettings>): void {
    assign(this.floor, settings);
  }

  /** Gust fronts that travel with the wind, uneven across it, at a place in the world. */
  public windAt(place: ShaderNode): WindNodes {
    const { windDirection: direction, time, windSpeed: speed } = this;
    const across = vec2(direction.y.negate(), direction.x);
    const travelled = time.mul(speed);
    const downwind = dot(place, direction);
    const sidewind = dot(place, across);
    const patch = this.noise(vec2(downwind.mul(0.045).sub(travelled.mul(0.32)), sidewind.mul(0.075)));
    const front = sin(downwind.mul(0.33).sub(travelled.mul(1.45)).add(patch.mul(5)));
    const gust = smoothstep(-0.15, 0.95, front).mul(smoothstep(0.32, 0.68, patch));
    return { gust, force: this.windStrength.mul(gust.mul(this.windGusts).mul(1.3).add(0.42)) };
  }
}
