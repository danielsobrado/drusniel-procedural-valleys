import { seedFrom } from '../core/random';
import { fract, TAU } from '../core/math';
import { resolveTreeShape } from '../trees/generateTree';
import { findPlant } from '../understory/plants';
import type { GroundMap } from './GroundMap';
import { PLACEMENT_STRIDE, type Placements, type ValleyRecipe } from './ValleyRecipe';

/** Where plants meet the ground, finer than the ground map and over the same land. */
export interface ContactMap {
  readonly columns: number;
  readonly rows: number;
  /** Shade at the foot and litter that keeps grass away, a byte each. */
  readonly values: Uint8Array;
}

/** Metres between two points, and the most points along the longer side. */
const STEP = 0.3;
const MOST = 6144;
/** Orders and greatest strengths of the waves in an outline; their sum is how far it leaves its circle. */
const WAVES = [[1, 0.08], [2, 0.13], [3, 0.08], [5, 0.05]] as const;
const LOBE = WAVES.reduce((sum, [, strength]) => sum + strength, 0);

interface Footprint {
  /** Metres, for a plant of size 1. */
  readonly radius: number;
  readonly shade: number;
  readonly litter: number;
}

/** Outline of one footprint, so no two trees stand on the same round disc. */
function outlineOf(seed: number): (angle: number) => number {
  const waves = WAVES.map(([order, strength]) => ({
    order,
    strength: strength * (0.45 + 0.55 * fract(seed * (97.31 + 41.7 * order))),
    turn: TAU * fract(seed * (13.17 + 7.93 * order) + 0.618 * order)
  }));
  return (angle) => waves.reduce((sum, { order, strength, turn }) => sum + strength * Math.cos(angle * order + turn), 1);
}

function footprintOf({ kind, id }: Placements, { trees, shrubs }: ValleyRecipe): Footprint | null {
  if (kind === 'plant') {
    const { height, kind: sort } = findPlant(id);
    return sort === 'stone' ? { radius: 1.5, shade: 0.85, litter: 0.7 } : height < 0.3 ? null : { radius: Math.min(1.3, 0.28 + height * 0.34), shade: 0.6, litter: 0.15 };
  }
  const share = (kind === 'tree' ? trees : shrubs).find(({ species }) => species === id);
  const { trunkRadius, height, crownWidth, flare } = resolveTreeShape(share ?? { species: id });
  return kind === 'tree'
    ? { radius: 1.1 + trunkRadius * (6 + flare), shade: 1, litter: 0.95 }
    : { radius: Math.max(0.5, height * crownWidth * 0.8), shade: 0.9, litter: 0.45 };
}

/** The shade and litter below everything that stands in a valley. It does not move with the sun. */
export function mapContacts(recipe: ValleyRecipe, placements: readonly Placements[], { size, length, originX, originZ }: GroundMap): ContactMap {
  const step = Math.max(STEP, Math.max(size, length) / MOST);
  const [columns, rows] = [Math.round(size / step), Math.round(length / step)];
  const values = new Uint8Array(columns * rows * 2);
  const [acrossStep, downStep] = [size / columns, length / rows];
  for (const layer of placements) {
    const footprint = footprintOf(layer, recipe);
    if (footprint === null) {
      continue;
    }
    for (let at = 0; at < layer.items.length; at += PLACEMENT_STRIDE) {
      const [x, z] = [layer.items[at] - originX, layer.items[at + 2] - originZ];
      const radius = footprint.radius * layer.items[at + 4];
      const reach = radius * (1 + LOBE);
      if (x < -reach || z < -reach || x > size + reach || z > length + reach) {
        continue;
      }
      const outline = outlineOf(fract(layer.items[at + 5] + (seedFrom(layer.id) % 97) / 97));
      const lastRow = Math.min(rows - 1, Math.ceil((z + reach) / downStep));
      const lastColumn = Math.min(columns - 1, Math.ceil((x + reach) / acrossStep));
      for (let row = Math.max(0, Math.floor((z - reach) / downStep)); row <= lastRow; row += 1) {
        for (let column = Math.max(0, Math.floor((x - reach) / acrossStep)); column <= lastColumn; column += 1) {
          const [dx, dz] = [(column + 0.5) * acrossStep - x, (row + 0.5) * downStep - z];
          const share = Math.hypot(dx, dz) / (radius * outline(Math.atan2(dz, dx)));
          if (share >= 1) {
            continue;
          }
          const index = (row * columns + column) * 2;
          // Quadratic, so no rim shows where a patch ends.
          values[index] = Math.max(values[index], footprint.shade * (1 - share) ** 2 * 255);
          values[index + 1] = Math.max(values[index + 1], footprint.litter * Math.max(0, 1 - share / 0.8) * 255);
        }
      }
    }
  }
  return { columns, rows, values };
}
