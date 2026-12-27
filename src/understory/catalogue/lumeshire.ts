import { hexColor as C } from '../../core/color';
import { GOLDEN_ANGLE, lerp } from '../../core/math';
import { hashUnit } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import type { PlantDefinition } from './PlantDefinition';

const GREEN = [C('#4b5a2a'), C('#93a052')] as const;
const STRAW = [C('#7a6a40'), C('#cdb87c')] as const;

/** A ragged tuft from the edge of a road: green blades among dry ones, some bent right over. */
const vergeGrass = (b: OrganicMeshBuilder): void => {
  for (let index = 0; index < 34; index += 1) {
    if (!b.keeps(index)) {
      continue;
    }
    const chance = (salt: number): number => hashUnit(811, index, salt);
    const [base, tip] = chance(1) < 0.68 ? GREEN : STRAW;
    const angle = index * GOLDEN_ANGLE;
    const out = 0.2 * Math.sqrt(chance(2));
    b.addSculptedLeaf({ origin: [Math.cos(angle) * out, 0, Math.sin(angle) * out], yaw: angle + chance(3) - 0.5, pitch: lerp(0.45, 1.35, chance(4)), length: lerp(0.16, 0.46, chance(5)), width: 0.013 * b.grown, arch: lerp(0.04, 0.16, chance(6)), segments: 3, colorBase: base, colorTip: tip.clone().multiplyScalar(lerp(0.8, 1.15, chance(7))) });
  }
};

export const LUMESHIRE_FLORA: readonly PlantDefinition[] = [
  { id: 'lumeshire_verge_grass', biome: 14, kind: 'smallPlant', motionProfile: 'grass-tuft', height: 0.36, weight: 1, conform: true, build: vergeGrass }
];
