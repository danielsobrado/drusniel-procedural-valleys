import { resolveTreeShape } from '../trees/generateTree';
import type { GroundMap } from './GroundMap';
import type { SpacingGrid } from './SpacingGrid';
import { PLACEMENT_STRIDE, type Placements, type ValleyRecipe } from './ValleyRecipe';

/** What hangs over the land, coarser than the ground map. Undergrowth reads its shade, water what it mirrors. */
export interface CanopyMap {
  readonly columns: number;
  readonly rows: number;
  /** Shade below crowns, and the height of their tops above the ground in steps of `CANOPY_STEP` metres; a byte each. */
  readonly values: Uint8Array;
}

export const CANOPY_STEP = 0.2;
/** Metres between two points, and the most points along the longer side. */
const SPACING = 1.5;
const MOST = 1024;

export function mapCanopy({ trees }: ValleyRecipe, placements: readonly Placements[], { size, length, originX, originZ }: GroundMap, crowns: SpacingGrid): CanopyMap {
  const step = Math.max(SPACING, Math.max(size, length) / MOST);
  const [columns, rows] = [Math.round(size / step), Math.round(length / step)];
  const [acrossStep, downStep] = [size / columns, length / rows];
  const values = new Uint8Array(columns * rows * 2);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      values[(row * columns + column) * 2] = 255 * crowns.shade(originX + (column + 0.5) * acrossStep, originZ + (row + 0.5) * downStep);
    }
  }
  for (const { kind, id, items } of placements) {
    if (kind !== 'tree') {
      continue;
    }
    const { height, crownWidth } = resolveTreeShape(trees.find(({ species }) => species === id) ?? { species: id });
    for (let at = 0; at < items.length; at += PLACEMENT_STRIDE) {
      const [x, z, scale] = [items[at] - originX, items[at + 2] - originZ, items[at + 4]];
      const reach = Math.max(height * crownWidth * scale, step);
      for (let row = Math.max(0, Math.floor((z - reach) / downStep)); row <= Math.min(rows - 1, (z + reach) / downStep); row += 1) {
        for (let column = Math.max(0, Math.floor((x - reach) / acrossStep)); column <= Math.min(columns - 1, (x + reach) / acrossStep); column += 1) {
          const out = Math.hypot((column + 0.5) * acrossStep - x, (row + 0.5) * downStep - z) / reach;
          const top = (height * scale * (1 - out * out * 0.6)) / CANOPY_STEP;
          const index = (row * columns + column) * 2 + 1;
          if (out < 1 && top > values[index]) {
            values[index] = Math.min(255, top);
          }
        }
      }
    }
  }
  return { columns, rows, values };
}

/** Shade of the nearest point of the map, 0..1. */
export function canopyShade({ columns, rows, values }: CanopyMap, { size, length, originX, originZ }: GroundMap, x: number, z: number): number {
  const column = Math.min(columns - 1, Math.max(0, Math.floor(((x - originX) / size) * columns)));
  const row = Math.min(rows - 1, Math.max(0, Math.floor(((z - originZ) / length) * rows)));
  return values[(row * columns + column) * 2] / 255;
}
