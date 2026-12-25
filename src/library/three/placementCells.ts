import { Sphere } from 'three/webgpu';
import { PLACEMENT_STRIDE } from '../../valley/ValleyRecipe';

/** Neighbouring plants, skipped together when none of them can be seen. */
export interface PlacementCell {
  readonly start: number;
  readonly end: number;
  /** Round everything the plants reach. */
  readonly sphere: Sphere;
  readonly largest: number;
}

export interface SortedPlacements {
  readonly items: Float32Array;
  /** Place of each plant in the list it came from. */
  readonly order: Uint32Array;
  readonly cells: readonly PlacementCell[];
}

const CELL_METERS = 48;

/** Put plants that stand together next to each other. `reach` is the bounds of a plant of size 1. */
export function sortIntoCells(source: Float32Array, reach: Readonly<Sphere>): SortedPlacements {
  const count = source.length / PLACEMENT_STRIDE;
  const keys = Array.from({ length: count }, (_, index) => {
    const at = index * PLACEMENT_STRIDE;
    return (Math.floor(source[at] / CELL_METERS) + 4096) * 8192 + Math.floor(source[at + 2] / CELL_METERS) + 4096;
  });
  const order = Uint32Array.from(keys.keys()).sort((a, b) => keys[a] - keys[b] || a - b);
  const items = new Float32Array(source.length);
  order.forEach((from, to) => items.set(source.subarray(from * PLACEMENT_STRIDE, (from + 1) * PLACEMENT_STRIDE), to * PLACEMENT_STRIDE));
  const cells: PlacementCell[] = [];
  for (let start = 0; start < count; ) {
    let end = start + 1;
    while (end < count && keys[order[end]] === keys[order[start]]) {
      end += 1;
    }
    cells.push(boundCell(items, start, end, reach));
    start = end;
  }
  return { items, order, cells };
}

function boundCell(items: Float32Array, start: number, end: number, reach: Readonly<Sphere>): PlacementCell {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  let largest = 0;
  for (let index = start; index < end; index += 1) {
    const at = index * PLACEMENT_STRIDE;
    for (let axis = 0; axis < 3; axis += 1) {
      low[axis] = Math.min(low[axis], items[at + axis]);
      high[axis] = Math.max(high[axis], items[at + axis]);
    }
    largest = Math.max(largest, items[at + 4]);
  }
  const sphere = new Sphere();
  sphere.center.set((low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2);
  sphere.radius = Math.hypot(high[0] - low[0], high[1] - low[1], high[2] - low[2]) / 2 + (reach.center.length() + reach.radius) * largest;
  return { start, end, sphere, largest };
}
