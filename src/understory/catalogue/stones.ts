import { hexColor as C } from '../../core/color';
import { GOLDEN_ANGLE, lerp } from '../../core/math';
import { hashUnit } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import { addStone } from '../stone';
import type { PlantDefinition } from './PlantDefinition';

/** Stones of all sizes. A third of each lies in the ground, or it would look put there. */

/** Smaller stones that broke off or were washed against a large one. */
function addFollowers(b: OrganicMeshBuilder, seed: number, count: number, reach: number, largest: number, moss: number): void {
  for (let index = 0; index < count; index += 1) {
    const size = largest * (0.35 + 0.65 * hashUnit(seed, index, 1) ** 2);
    const angle = index * GOLDEN_ANGLE + hashUnit(seed, index, 2);
    const out = reach * (0.95 + 0.35 * hashUnit(seed, index, 3));
    addStone(b, { seed: seed * 13 + index, center: [Math.cos(angle) * out, size * 0.22, Math.sin(angle) * out], size: [size, size * 0.66, size * 0.8], turn: angle * 2.7, worn: 0.5, moss, rows: 7, sides: 9 });
  }
}

const boulder = (b: OrganicMeshBuilder): void => {
  addStone(b, { seed: 3, center: [0, 0.2, 0], size: [1.05, 0.68, 0.82], faces: 9, worn: 0.1, moss: 0.5, rows: 18, sides: 26 });
  addStone(b, { seed: 8, center: [0.82, 0.1, 0.42], size: [0.5, 0.36, 0.42], turn: 1.9, faces: 9, worn: 0.12, moss: 0.45, rows: 12, sides: 16 });
  addFollowers(b, 5, 8, 1, 0.26, 0.35);
};

const slab = (b: OrganicMeshBuilder): void => {
  addStone(b, { seed: 21, center: [0, 0.14, 0], size: [1.25, 0.36, 0.85], faces: 10, worn: 0.18, moss: 0.55, rows: 15, sides: 26 });
  addStone(b, { seed: 22, center: [0.32, 0.42, -0.12], size: [0.78, 0.24, 0.6], turn: 0.7, faces: 9, worn: 0.18, moss: 0.8, rows: 13, sides: 20 });
  addFollowers(b, 23, 5, 1.15, 0.2, 0.3);
};

const crag = (b: OrganicMeshBuilder): void => {
  addStone(b, { seed: 31, center: [0, 0.32, 0], size: [1.15, 1.05, 0.8], faces: 9, worn: 0.08, moss: 0.4, rows: 20, sides: 24 });
  addStone(b, { seed: 32, center: [0.75, 0.32, 0.25], size: [0.78, 0.62, 0.6], turn: 1.1, faces: 10, worn: 0.12, moss: 0.65, rows: 14, sides: 18 });
  addStone(b, { seed: 33, center: [-0.65, 0.18, 0.4], size: [0.55, 0.45, 0.45], turn: 2.3, faces: 10, worn: 0.15, moss: 0.7, rows: 12, sides: 16 });
  addFollowers(b, 34, 8, 1.3, 0.26, 0.35);
};

/** Stones a stream left, sorted from large in the middle to small at the edge. */
const cobbles = (b: OrganicMeshBuilder): void => {
  for (let index = 0; index < 26; index += 1) {
    const share = index / 26;
    const size = lerp(0.17, 0.05, share ** 0.6) * (0.7 + 0.6 * hashUnit(41, index));
    const angle = index * GOLDEN_ANGLE;
    const out = 0.92 * Math.sqrt(share) * (0.85 + 0.3 * hashUnit(41, index, 1));
    const warm = hashUnit(41, index, 2);
    addStone(b, { seed: 410 + index, center: [Math.cos(angle) * out, size * 0.2, Math.sin(angle) * out], size: [size, size * 0.58, size * 0.78], turn: angle * 3.1, worn: 0.85, moss: index % 5 === 0 ? 0.35 : 0, tones: warm > 0.7 ? [C('#5a4c3c'), C('#96846a')] : [C('#4c4a47'), C('#8d8a82')], rows: 6, sides: 8 });
  }
};

const stone = (id: string, height: number, conform: boolean, build: PlantDefinition['build']): PlantDefinition => ({ id, biome: 4, kind: 'stone', motionProfile: 'rigid', height, weight: 0.4, conform, build });

export const STONES: readonly PlantDefinition[] = [
  stone('stone_boulder', 1, false, boulder),
  stone('stone_slab', 0.65, true, slab),
  stone('stone_crag', 1.35, false, crag),
  stone('stone_cobbles', 0.13, true, cobbles)
];
