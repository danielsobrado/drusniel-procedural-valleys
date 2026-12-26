import type { VegetationEnvironment } from '../environment';
import { mix, smoothstep, vec3, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

/** Metres are what the numbers divide: patches of 5 to 15 m, so a meadow is never one note. */
const RUSSET = { across: 0.085, shift: 71.3, tone: [1.12, 0.76, 0.56], share: 0.6 } as const;
const OLIVE = { across: 0.13, shift: 113.9, tone: [0.66, 0.84, 0.5], share: 0.62 } as const;

/** Grass that has turned red-brown in some places and kept its green in others. Blades and far ground ask alike. */
export function meadowPatches({ noise }: VegetationEnvironment, place: ShaderNode): ShaderNode {
  const patch = ({ across, shift, tone, share }: typeof RUSSET | typeof OLIVE): ShaderNode =>
    mix(vec3(1), vec3(...tone), smoothstep(0.52, 0.68, noise(place.mul(across).add(shift))).mul(share));
  return patch(RUSSET).mul(patch(OLIVE));
}

/** How tall grass stands from place to place, against its own height. */
export const meadowHeight = ({ noise }: VegetationEnvironment, place: ShaderNode): ShaderNode =>
  mix(0.5, 1.18, smoothstep(0.32, 0.66, noise(place.mul(0.21).add(41.7))));

/** Light and dark that a gust, 0..1, combs into a stand of grass or grain. */
export const gustWaves = (gust: ShaderNode, strength: ShaderNode): ShaderNode => gust.sub(LOOK_VALUES.gustWaves.rest).mul(LOOK_VALUES.gustWaves.depth).mul(strength).add(1);
