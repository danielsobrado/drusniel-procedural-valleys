import { hexColor } from '../../core/color';
import { lerp, TAU } from '../../core/math';
import { hashUnit } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import type { PlantDefinition } from './PlantDefinition';

const STEM = [hexColor('#5e4626'), hexColor('#a5865a')] as const;
const HEAD = [hexColor('#e9e4dc'), hexColor('#b3a896')] as const;
const HEADS = 26;
const LOBES = 13;
const BLADES = 34;

/** A dense tuft of straw whose heavy heads nod outward all round. */
function createStrawTussock(b: OrganicMeshBuilder): void {
  for (let blade = 0; blade < BLADES && b.keepsSmall; blade += 1) {
    const chance = (key: number): number => hashUnit(blade, key, 311);
    const yaw = chance(1) * TAU;
    b.addSculptedLeaf({
      origin: [Math.cos(yaw) * 0.1 * chance(2), 0, Math.sin(yaw) * 0.1 * chance(3)], yaw, pitch: lerp(0.7, 1.4, chance(4)), length: lerp(0.18, 0.34, chance(5)), width: 0.007, arch: 0.05, segments: 2, colorBase: STEM[0], colorTip: STEM[1]
    });
  }
  for (let head = 0; head < HEADS; head += 1) {
    if (!b.keeps(head)) {
      continue;
    }
    const chance = (key: number): number => hashUnit(head, key, 313);
    const yaw = head * 2.399963 + chance(1) * 0.5;
    const away = Math.sqrt((head + 0.5) / HEADS);
    const [out, up] = [0.05 + 0.27 * away + 0.05 * chance(2), lerp(0.44, 0.24, away ** 1.6) + 0.07 * chance(3)];
    const [x, z] = [Math.cos(yaw), Math.sin(yaw)];
    b.addTube([[x * 0.06 * away, 0, z * 0.06 * away], [x * out * 0.55, up * 0.78, z * out * 0.55], [x * out, up, z * out]], 0.0036, 3, { colorBase: STEM[0], colorTip: STEM[1], capEnd: false });
    const size = lerp(0.07, 0.105, chance(4)) * b.grown;
    const shade = lerp(0.82, 1.08, chance(5));
    for (let lobe = 0; lobe < LOBES; lobe += 1) {
      const own = (key: number): number => hashUnit(head, lobe, key, 317);
      const turn = lobe * 2.399963 + own(1) * 0.6;
      const fall = lobe / (LOBES - 1);
      b.addSculptedLeaf({
        origin: [x * out, up + 0.012, z * out],
        yaw: turn,
        pitch: lerp(0.55, -0.95, fall) + (own(2) - 0.5) * 0.3,
        roll: (own(3) - 0.5) * 0.6,
        length: size * lerp(0.7, 1.15, fall),
        width: size * 0.24,
        arch: size * 0.34,
        segments: 2,
        colorBase: HEAD[0].clone().multiplyScalar(shade),
        colorTip: HEAD[1].clone().lerp(HEAD[0], 0.35 * own(4)).multiplyScalar(shade)
      });
    }
  }
}

export const FROSTGARD_FLORA: readonly PlantDefinition[] = [
  { id: 'frostgard_straw_tussock', biome: 9, kind: 'understory', motionProfile: 'grass-tuft', height: 0.5, weight: 1, conform: false, build: createStrawTussock }
];
