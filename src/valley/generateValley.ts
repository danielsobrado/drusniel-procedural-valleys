import { hexColor } from '../core/color';
import { clamp, lerp, smoothstep } from '../core/math';
import { fractalNoise, gradientNoise } from '../core/noise';
import type { GroundMap } from './GroundMap';
import { mapCanopy, type CanopyMap } from './canopyMap';
import { mapContacts, type ContactMap } from './contactMap';
import { mapPath, type PathMap } from './path';
import { mapGrid } from './mapGrid';
import { plantValley } from './plantValley';
import type { SpacingGrid } from './SpacingGrid';
import type { Placements, ValleyRecipe } from './ValleyRecipe';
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

function mapGround(recipe: ValleyRecipe, terrain: ValleyTerrain, crowns: SpacingGrid, resolution: number): GroundMap {
  const { size, stream } = recipe.land;
  const { step, rows, length } = mapGrid(recipe.land, resolution);
  const [originX, originZ] = [-size / 2, -length / 2];
  const form = new Float32Array(resolution * rows * 4);
  const surface = new Float32Array(resolution * rows * 4);
  const [open, shaded, bank] = [recipe.soil.open, recipe.soil.shade, recipe.soil.bank].map(hexColor);
  const { water } = terrain;
  const heights = new Float32Array(resolution * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < resolution; column += 1) {
      heights[row * resolution + column] = terrain.height(originX + column * step, originZ + row * step);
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
        smoothstep(0.04, 0.3, above) *
        (1 - smoothstep(0.8, 1.3, steep)) *
        lerp(1, smoothstep(0.22, 0.5, patch), 0.35 + shade * 0.4);
      surface.set([soil.r, soil.g, soil.b, clamp(cover)], index * 4);
    }
  }
  return { size, length, resolution, rows, originX, originZ, lowest, highest, form, surface, water };
}

/** Shape the land of a valley and decide where everything in it grows. */
export function generateValley(wanted: ValleyRecipe, resolution = GROUND_RESOLUTION): GeneratedValley {
  const { length } = mapGrid(wanted.land, resolution);
  const recipe: ValleyRecipe = { ...wanted, land: { ...wanted.land, length } };
  const terrain = new ValleyTerrain(recipe.land, recipe.seed);
  const { placements, crowns } = plantValley(recipe, terrain);
  const ground = mapGround(recipe, terrain, crowns, resolution);
  const path = mapPath(recipe, terrain, ground);
  return { recipe, placements, ground, contacts: mapContacts(recipe, placements, ground), canopy: mapCanopy(recipe, placements, ground, crowns), ...(path !== null && { path }) };
}
