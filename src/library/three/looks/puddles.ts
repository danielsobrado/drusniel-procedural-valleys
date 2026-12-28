import type { VegetationEnvironment } from '../environment';
import { cameraPosition, float, mix, normalWorldGeometry, oneMinus, positionWorld, pow, smoothstep, vec3, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

export interface Puddles {
  /** Share of standing water, 0..1, and of soil that is soaked. */
  readonly water: ShaderNode;
  readonly soaked: ShaderNode;
  readonly color: (ground: ShaderNode) => ShaderNode;
  /** Sky in the puddles. */
  readonly mirror: ShaderNode;
  readonly roughness: ShaderNode;
}

/** Rain that stands in the hollows of level ground, most of it on a trodden path, and soil soaked round it and along the shore. */
export function rainPuddles({ noise, skyHorizon, skyZenith }: VegetationEnvironment, place: ShaderNode, worn: ShaderNode, amount: number, level: number | null): Puddles {
  const { from, soft, path, tone, damp, rough, shore } = LOOK_VALUES.puddles;
  const hollow = noise(place.mul(0.62).add(17)).mul(0.62).add(noise(place.mul(2.3)).mul(0.26)).add(noise(place.mul(7.9)).mul(0.12)).add(worn.mul(path)).add((amount - 1) * 0.12);
  const even = smoothstep(0.965, 0.992, normalWorldGeometry.y);
  const water = smoothstep(from, from + soft, hollow).mul(even).toVar();
  const beach = level === null ? float(0) : oneMinus(smoothstep(shore[0], shore[1], positionWorld.y.sub(level)));
  const soaked = smoothstep(from - 0.16, from, hollow).mul(even).max(beach).toVar();
  const facing = cameraPosition.sub(positionWorld).normalize().dot(vec3(0, 1, 0)).clamp();
  return {
    water,
    soaked,
    color: (ground) => mix(ground.mul(mix(float(1), float(damp), soaked)), vec3(...tone), water.mul(0.85)),
    mirror: mix(skyHorizon, skyZenith, facing.mul(0.8)).mul(pow(oneMinus(facing), 3).mul(0.85).add(0.05)).mul(water),
    roughness: mix(mix(float(0.96), float(rough), soaked), float(0.16), water)
  };
}
