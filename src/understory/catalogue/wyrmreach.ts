import { hexColor } from '../../core/color';
import { TAU } from '../../core/math';
import { hashUnit } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import type { PlantDefinition } from './PlantDefinition';

const TOP = hexColor('#8f867a');
const EDGE = hexColor('#544f4a');
const SLABS = 9;

/** Plates of crust that pressure has pushed up and stacked against each other. */
function createCrustHeave(b: OrganicMeshBuilder): void {
  for (let slab = 0; slab < SLABS; slab += 1) {
    if (!b.keeps(slab)) {
      continue;
    }
    const chance = (key: number): number => hashUnit(slab, key, 77);
    const angle = (slab / SLABS) * TAU + chance(1);
    const away = slab === 0 ? 0 : 0.3 + 0.6 * chance(2);
    const sides = 5 + Math.floor(chance(3) * 4);
    const steep = 0.25 + 0.6 * chance(4);
    b.addSlab({
      center: [Math.cos(angle) * away, 0.02 + 0.1 * chance(5), Math.sin(angle) * away],
      size: 0.14 + 0.34 * chance(6) ** 1.5,
      thickness: 0.07 + 0.06 * chance(7),
      tilt: [Math.sin(angle) * steep, chance(8) * TAU, -Math.cos(angle) * steep],
      outline: Array.from({ length: sides }, (_, side) => {
        const turn = ((side + chance(20 + side) * 0.6) / sides) * TAU;
        const reach = 0.62 + 0.5 * chance(30 + side);
        return [Math.cos(turn) * reach, Math.sin(turn) * reach] as const;
      }),
      color: TOP.clone().multiplyScalar(0.82 + 0.36 * chance(9)),
      edge: EDGE
    });
  }
}

export const WYRMREACH_FLORA: readonly PlantDefinition[] = [
  { id: 'wyrmreach_crust_heave', biome: 1, kind: 'floor', motionProfile: 'rigid', height: 0.5, weight: 1, conform: true, build: createCrustHeave }
];
