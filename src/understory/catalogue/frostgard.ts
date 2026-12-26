import { hexColor } from '../../core/color';
import { lerp, TAU } from '../../core/math';
import { hashUnit } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import type { PlantDefinition } from './PlantDefinition';

const STEM = [hexColor('#6a5233'), hexColor('#a88a5e')] as const;
const HEAD = [hexColor('#f1e4de'), hexColor('#c9b1a4')] as const;
const HEADS = 34;
const LOBES = 18;
const BLADES = 34;

/** A dense tuft of straw whose heavy heads nod outward all round. */
function createStrawTussock(b: OrganicMeshBuilder): void {
  for (let blade = 0; blade < BLADES; blade += 1) {
    const chance = (key: number): number => hashUnit(blade, key, 311);
    const yaw = chance(1) * TAU;
    b.addSculptedLeaf({
      origin: [Math.cos(yaw) * 0.1 * chance(2), 0, Math.sin(yaw) * 0.1 * chance(3)], yaw, pitch: lerp(0.7, 1.4, chance(4)), length: lerp(0.14, 0.28, chance(5)), width: 0.007, arch: 0.05, segments: 2, colorBase: STEM[0], colorTip: STEM[1]
    });
  }
  for (let head = 0; head < HEADS; head += 1) {
    if (head % 2 === 1 && !b.keeps(head)) {
      continue;
    }
    const chance = (key: number): number => hashUnit(head, key, 313);
    const yaw = head * 2.399963 + chance(1) * 0.5;
    const away = Math.sqrt((head + 0.5) / HEADS);
    const [out, up] = [0.04 + 0.31 * away + 0.05 * chance(2), lerp(0.36, 0.13, away ** 1.8) + 0.06 * chance(3)];
    const [x, z] = [Math.cos(yaw), Math.sin(yaw)];
    b.addTube([[x * 0.06 * away, 0, z * 0.06 * away], [x * out * 0.55, up * 0.78, z * out * 0.55], [x * out, up, z * out]], 0.0047, 3, { colorBase: STEM[0], colorTip: STEM[1], capEnd: false });
    const size = lerp(0.075, 0.115, chance(4));
    const shade = lerp(0.82, 1.08, chance(5));
    for (let lobe = 0; lobe < LOBES; lobe += 1) {
      const own = (key: number): number => hashUnit(head, lobe, key, 317);
      const turn = lobe * 2.399963 + own(1) * 0.6;
      const fall = lobe / (LOBES - 1);
      b.addSculptedLeaf({
        origin: [x * out, up + 0.012, z * out],
        yaw: turn,
        pitch: lerp(0.4, -1.15, fall) + (own(2) - 0.5) * 0.3,
        roll: (own(3) - 0.5) * 0.6,
        length: size * lerp(0.7, 1.15, fall),
        width: size * 0.19,
        arch: size * 0.34,
        segments: 2,
        colorBase: HEAD[0].clone().multiplyScalar(shade),
        colorTip: HEAD[1].clone().lerp(HEAD[0], 0.35 * own(4)).multiplyScalar(shade)
      });
    }
  }
}

export const FROSTGARD_FLORA: readonly PlantDefinition[] = [
  { id: 'frostgard_straw_tussock', biome: 9, kind: 'understory', motionProfile: 'grass-tuft', height: 0.44, weight: 1, conform: false, build: createStrawTussock }
];
