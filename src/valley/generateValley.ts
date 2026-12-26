import { hexColor } from '../core/color';
import { clamp, lerp, smoothstep } from '../core/math';
import { fractalNoise, gradientNoise } from '../core/noise';
import type { GroundMap } from './GroundMap';
import { mapCanopy, type CanopyMap } from './canopyMap';
import { mapContacts, type ContactMap } from './contactMap';
import { mapPath, pathShare, type PathMap } from './path';
import { mapGrid } from './mapGrid';
import { plantValley } from './plantValley';
import { SpacingGrid } from './SpacingGrid';
import { resolveTreeShape } from '../trees/generateTree';
import { PLACEMENT_STRIDE, type Placements, type ValleyRecipe } from './ValleyRecipe';
import { ValleyTerrain } from './ValleyTerrain';

export interface GeneratedValley {
  readonly recipe: ValleyRecipe;
  readonly ground: GroundMap;
  readonly placements: readonly Placements[];
  /** Shade and litter where plants meet the ground. */
  readonly contacts: ContactMap;
  /** Where a path has worn the ground, if there is one. */
  readonly path?: PathMap;
  /** Crowns above the ground: their shade and height. */
  readonly canopy: CanopyMap;
}

/** Points across the ground map. */
export const GROUND_RESOLUTION = 257;

/** Metres round a trunk where wind heaps up what it carries, the height of a heap against the drifts, and where grass gathers; the same beside a path. */
const LEE = { drift: 1.5, heap: 1.15, grass: 2.6, verge: 2 } as const;

/** The feet of trees, as discs with room for what gathers round them. */
function trunkFeet({ trees }: ValleyRecipe, placements: readonly Placements[]): SpacingGrid {
  const feet = new SpacingGrid(3);
  for (const { kind, id, items } of placements) {
    if (kind !== 'tree') {
      continue;
    }
    const { trunkRadius } = resolveTreeShape(trees.find(({ species }) => species === id) ?? { species: id });
    for (let at = 0; at < items.length; at += PLACEMENT_STRIDE) {
      feet.add(items[at], items[at + 2], trunkRadius * items[at + 4]);
    }
  }
  return feet;
}

function mapGround(recipe: ValleyRecipe, terrain: ValleyTerrain, crowns: SpacingGrid, feet: SpacingGrid, resolution: number): GroundMap {
  const { size, stream, drifts = 0 } = recipe.land;
  const { gathered = 0 } = recipe.planting;
  const { step, rows, length } = mapGrid(recipe.land, resolution);
  const [originX, originZ] = [-size / 2, -length / 2];
  const form = new Float32Array(resolution * rows * 4);
  const surface = new Float32Array(resolution * rows * 4);
  const [open, shaded, bank] = [recipe.soil.open, recipe.soil.shade, recipe.soil.bank].map(hexColor);
  const { water } = terrain;
  const heaped = (x: number, z: number): number =>
    terrain.height(x, z) + (drifts > 0 ? drifts * LEE.heap * feet.closeness(x, z, LEE.drift) ** 2 * (0.5 + gradientNoise(x * 0.8, z * 0.8)) : 0);
  /** Share of the grass that stands here when it keeps to paths and trunks: tussocks with free ground between. */
  const company = (x: number, z: number): number => {
    const beside = Math.max(pathShare(recipe, terrain, x, z, LEE.verge) ** 0.5, feet.closeness(x, z, LEE.grass) ** 0.6);
    const free = pathShare(recipe, terrain, x, z, 0.35) > 0 ? 0 : 1;
    return free * smoothstep(0.52, 0.66, gradientNoise(x * 0.55 + 7, z * 0.55) * 0.75 + beside * 0.26) * smoothstep(0.02, 0.3, beside);
  };
  const heights = new Float32Array(resolution * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < resolution; column += 1) {
      heights[row * resolution + column] = heaped(originX + column * step, originZ + row * step);
    }
  }
  const at = (column: number, row: number): number =>
    heights[clamp(row, 0, rows - 1) * resolution + clamp(column, 0, resolution - 1)];
  let lowest = Infinity;
  let highest = -Infinity;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < resolution; column += 1) {
      const x = originX + column * step;
      const z = originZ + row * step;
      const index = row * resolution + column;
      const height = heights[index];
      lowest = Math.min(lowest, height);
      highest = Math.max(highest, height);
      const whole = Math.floor(height);
      const slopeX = (at(column - 1, row) - at(column + 1, row)) / (2 * step);
      const slopeZ = (at(column, row - 1) - at(column, row + 1)) / (2 * step);
      form.set([whole, height - whole, slopeX, slopeZ], index * 4);

      const shade = crowns.shade(x, z);
      const patch = clamp(gradientNoise(x * 0.21, z * 0.21) + fractalNoise(x * 0.9, z * 0.9, 2) * 0.5);
      const above = water === null ? 9 : height - water;
      const wet = stream > 0 ? 1 - smoothstep(0.1, 0.55, above) : 0;
      const soil = open.clone().lerp(shaded, clamp(shade * 1.2 + (patch - 0.5) * 0.7)).lerp(bank, wet).multiplyScalar(0.82 + 0.36 * patch);
      const steep = Math.hypot(slopeX, slopeZ);
      const cover =
        recipe.planting.grassCover *
        lerp(1, 0.42, smoothstep(0.25, 0.9, shade)) *
        smoothstep(0.08, 0.4, above) *
        (1 - smoothstep(0.8, 1.3, steep)) *
        lerp(1, smoothstep(0.22, 0.5, patch), 0.35 + shade * 0.4);
      const stands = gathered > 0 ? cover * lerp(1, company(x, z), gathered) : cover;
      surface.set([soil.r, soil.g, soil.b, clamp(stands)], index * 4);
    }
  }
  return { size, length, resolution, rows, originX, originZ, lowest, highest, form, surface, water };
}

/** Shape the land of a valley and decide where everything in it grows. */
export function generateValley(wanted: ValleyRecipe, resolution = GROUND_RESOLUTION): GeneratedValley {
  const { length } = mapGrid(wanted.land, resolution);
  const recipe: ValleyRecipe = { ...wanted, land: { ...wanted.land, length } };
  const terrain = new ValleyTerrain(recipe.land, recipe.seed, recipe.path);
  const { placements, crowns } = plantValley(recipe, terrain);
  const ground = mapGround(recipe, terrain, crowns, trunkFeet(recipe, placements), resolution);
  const path = mapPath(recipe, terrain, ground);
  return { recipe, placements, ground, contacts: mapContacts(recipe, placements, ground), canopy: mapCanopy(recipe, placements, ground, crowns), ...(path !== null && { path }) };
}
