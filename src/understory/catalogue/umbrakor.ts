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

const FROND = [C('#2c5a4c'), C('#8fd8bc')] as const;
const CUSHION = [C('#2f5230'), C('#86b45c')] as const;

/** Arching fronds with hanging leaflets, dark below and pale at their tips. */
const frond = (b: OrganicMeshBuilder): void => {
  for (let index = 0; index < 11; index += 1) {
    if (!b.keepsSmall && index % 2 > 0) {
      continue;
    }
    const chance = (salt: number): number => hashUnit(641, index, salt);
    const yaw = index * GOLDEN_ANGLE + chance(1) * 0.8;
    const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
    const [reach, rise, twist] = [lerp(0.45, 0.95, chance(2)), lerp(0.4, 0.85, chance(3)), (chance(4) - 0.5) * 0.5];
    const at = (t: number): Point => [cos * reach * t ** 1.3 - sin * twist * t * t, rise * Math.sin(t * lerp(1.7, 2.3, chance(5))), sin * reach * t ** 1.3 + cos * twist * t * t];
    b.addTube([at(0), at(0.35), at(0.7), at(1)], [0.011, 0.008, 0.005, 0.002], 3, { colorBase: FROND[0], colorTip: FROND[1], capEnd: false });
    const pairs = b.keepsSmall ? 10 : 6;
    for (let pair = 0; pair < pairs; pair += 1) {
      const t = lerp(0.22, 0.97, pair / (pairs - 1));
      const size = 0.24 * Math.sin(Math.min(1, (1 - t) * 1.2 + 0.14) * 1.5) * lerp(0.75, 1.2, chance(20 + pair));
      for (const side of [-1, 1]) {
        b.addSculptedLeaf({ origin: at(t), yaw: yaw + side * lerp(1.4, 0.7, t), pitch: lerp(0.1, -0.7, t), roll: side * 0.3, length: size, width: size * 0.4 * b.grown, arch: size * 0.12, segments: 1, colorBase: FROND[0].clone().lerp(FROND[1], t * 0.6), colorTip: FROND[1].clone().multiplyScalar(lerp(0.8, 1.35, t)) });
      }
    }
  }
};

/** A lumpy cushion of moss with stalks of spores that stand out against the light. */
const cushion = (b: OrganicMeshBuilder): void => {
  for (let index = 0; index < 6; index += 1) {
    const chance = (salt: number): number => hashUnit(651, index, salt);
    const angle = index * GOLDEN_ANGLE;
    const out = index === 0 ? 0 : lerp(0.26, 0.6, chance(1));
    const size = lerp(0.36, 0.16, index / 5) * lerp(0.8, 1.2, chance(2));
    addStone(b, { seed: 680 + index, center: [Math.cos(angle) * out, size * 0.12, Math.sin(angle) * out], size: [size, size * lerp(0.5, 0.85, chance(3)), size * lerp(0.75, 1, chance(4))], turn: angle, faces: 12, worn: 0.9, moss: 1.6, tones: CUSHION, rows: 8, sides: 13 });
  }
  for (let index = 0; index < 34; index += 1) {
    if (!b.keeps(index)) {
      continue;
    }
    const chance = (salt: number): number => hashUnit(661, index, salt);
    const angle = index * GOLDEN_ANGLE;
    const out = 0.68 * Math.sqrt((index + 0.5) / 34);
    const [x, z] = [Math.cos(angle) * out, Math.sin(angle) * out];
    const foot = 0.2 * (1 - out);
    const tall = lerp(0.08, 0.24, chance(1));
    b.addSpike([x, foot, z], [x * 1.18 + (chance(2) - 0.5) * 0.08, foot + tall, z * 1.18 + (chance(3) - 0.5) * 0.08], 0.006 * b.grown, CUSHION[1], FROND[1].clone().multiplyScalar(1.3));
  }
};

/** Long blades that bow from a bank over the water. */
const drape = (b: OrganicMeshBuilder): void => {
  for (let index = 0; index < 20; index += 1) {
    if (!b.keeps(index)) {
      continue;
    }
    const chance = (salt: number): number => hashUnit(671, index, salt);
    const angle = index * GOLDEN_ANGLE;
    const tone = lerp(0.7, 1.25, chance(1));
    b.addSculptedLeaf({ origin: [Math.cos(angle) * 0.1, 0, Math.sin(angle) * 0.1], yaw: angle + chance(2) - 0.5, pitch: lerp(0.75, 1.3, chance(3)), length: lerp(0.5, 1.05, chance(4)), width: 0.026 * b.grown, arch: lerp(0.15, 0.4, chance(5)), segments: 5, colorBase: FROND[0], colorTip: FROND[1].clone().multiplyScalar(tone) });
  }
};

export const UMBRAKOR_FLORA: readonly PlantDefinition[] = [
  { id: 'umbrakor_rubble', biome: 11, kind: 'stone', motionProfile: 'rigid', height: 0.9, weight: 0.6, conform: true, build: rubble },
  { id: 'umbrakor_sprouts', biome: 11, kind: 'floor', motionProfile: 'rigid', height: 0.22, weight: 1, conform: true, build: sprouts },
  { id: 'umbrakor_frond', biome: 11, kind: 'understory', motionProfile: 'fern-frond', height: 1.7, weight: 1, conform: false, build: frond },
  { id: 'umbrakor_moss_cushion', biome: 11, kind: 'stone', motionProfile: 'rigid', height: 1.1, weight: 1, conform: true, build: cushion },
  { id: 'umbrakor_drape', biome: 11, kind: 'understory', motionProfile: 'grass-tuft', height: 1.3, weight: 1, conform: false, build: drape }
];
