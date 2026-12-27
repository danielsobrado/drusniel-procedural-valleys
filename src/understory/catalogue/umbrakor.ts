import { hexColor as C } from '../../core/color';
import { GOLDEN_ANGLE, lerp, TAU, type Point } from '../../core/math';
import { hashUnit } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import { addStone } from '../stone';
import type { PlantDefinition } from './PlantDefinition';

/** What covers the floor of a cavern between its great fungi. */

const SLATE = [C('#3d4649'), C('#98a6a8')] as const;
const STEM = [C('#39443f'), C('#8fa79c')] as const;
/** Caps are painted brighter than white: they pass on the light that falls on them from all round. */
const CAP = [C('#4f8f8c').multiplyScalar(1.1), C('#86e8da').multiplyScalar(3.4)] as const;

/** Broken rock that came down from the roof: a few large pieces with splinters round them. */
const rubble = (b: OrganicMeshBuilder): void => {
  const pieces = 17;
  for (let index = 0; index < pieces; index += 1) {
    const chance = (salt: number): number => hashUnit(611, index, salt);
    const share = index / pieces;
    const size = lerp(0.36, 0.05, share ** 0.55) * lerp(0.7, 1.25, chance(1));
    const angle = index * GOLDEN_ANGLE + chance(2);
    const out = 0.95 * share ** 0.6 * lerp(0.75, 1.3, chance(3));
    addStone(b, { seed: 620 + index, center: [Math.cos(angle) * out, size * 0.24, Math.sin(angle) * out], size: [size, size * lerp(0.45, 0.85, chance(4)), size * lerp(0.6, 0.95, chance(5))], turn: angle * 2.3, faces: 7, worn: 0.03, moss: index % 3 === 0 ? 0.45 : 0.1, tones: SLATE, rows: index < 4 ? 10 : 6, sides: index < 4 ? 13 : 8 });
  }
};

/** Slender fungi a hand high, a loose troop of all ages. */
const sprouts = (b: OrganicMeshBuilder): void => {
  for (let index = 0; index < 14; index += 1) {
    if (!b.keepsSmall && index % 2 > 0) {
      continue;
    }
    const chance = (salt: number): number => hashUnit(631, index, salt);
    const angle = index * GOLDEN_ANGLE + chance(1);
    const out = 0.34 * Math.sqrt(index / 14) * lerp(0.7, 1.4, chance(2));
    const [x, z] = [Math.cos(angle) * out, Math.sin(angle) * out];
    const tall = lerp(0.07, 0.24, chance(3) ** 1.5);
    const lean = lerp(0.02, 0.07, chance(4));
    const turn = chance(5) * TAU;
    const top: Point = [x + Math.cos(turn) * lean, tall, z + Math.sin(turn) * lean];
    const wide = lerp(0.016, 0.04, chance(6)) * (0.6 + tall * 2.4);
    b.addTube([[x, -0.02, z], [x + Math.cos(turn) * lean * 0.3, tall * 0.55, z + Math.sin(turn) * lean * 0.3], top], [wide * 0.24, wide * 0.17, wide * 0.15], 4, { colorBase: STEM[0], colorTip: STEM[1], capEnd: false });
    b.addBlob({ center: [top[0], top[1], top[2]], radiusX: wide, radiusY: wide * lerp(0.6, 1.1, chance(7)), radiusZ: wide, rings: 6, sides: 17, colorBase: CAP[1], colorTop: CAP[0] });
  }
};

export const UMBRAKOR_FLORA: readonly PlantDefinition[] = [
  { id: 'umbrakor_rubble', biome: 11, kind: 'stone', motionProfile: 'rigid', height: 0.9, weight: 0.6, conform: true, build: rubble },
  { id: 'umbrakor_sprouts', biome: 11, kind: 'floor', motionProfile: 'rigid', height: 0.22, weight: 1, conform: true, build: sprouts }
];
