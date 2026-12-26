/**
 * Map of the ground in world metres. Its arrays hold four numbers a cell
 * and can go to a texture as they are.
 */
export interface GroundMap {
  /** Metres along x and z. */
  readonly size: number;
  readonly length: number;
  /** Points along x and z, equally far apart both ways. */
  readonly resolution: number;
  readonly rows: number;
  /** Corner with the lowest x and z. */
  readonly originX: number;
  readonly originZ: number;
  readonly lowest: number;
  readonly highest: number;
  /** Whole metres, the rest of the height, and the x and z of a normal whose y is 1. */
  readonly form: Float32Array;
  /** Linear colour of the soil and the share of grass that grows. */
  readonly surface: Float32Array;
  /** Water level where there is a stream. */
  readonly water: number | null;
}

/** Height between the cells of a map. */
export function groundHeight({ size, resolution, rows, originX, originZ, form }: GroundMap, x: number, z: number): number {
  const step = size / (resolution - 1);
  const u = Math.min(resolution - 1.001, Math.max(0, (x - originX) / step));
  const v = Math.min(rows - 1.001, Math.max(0, (z - originZ) / step));
  const column = Math.floor(u);
  const row = Math.floor(v);
  const at = (i: number, j: number): number => {
    const index = (j * resolution + i) * 4;
    return form[index] + form[index + 1];
  };
  const a = u - column;
  const b = v - row;
  return (
    (at(column, row) * (1 - a) + at(column + 1, row) * a) * (1 - b) +
    (at(column, row + 1) * (1 - a) + at(column + 1, row + 1) * a) * b
  );
}

/** Lowest and highest ground in a square that reaches `reach` metres from a place. */
export function groundRange({ size, resolution, rows, originX, originZ, form }: GroundMap, x: number, z: number, reach: number): readonly [number, number] {
  const step = size / (resolution - 1);
  const clampTo = (value: number, last: number): number => Math.min(last, Math.max(0, value));
  let [low, high] = [Infinity, -Infinity];
  const lastRow = clampTo(Math.ceil((z + reach - originZ) / step), rows - 1);
  const lastColumn = clampTo(Math.ceil((x + reach - originX) / step), resolution - 1);
  for (let row = clampTo(Math.floor((z - reach - originZ) / step), rows - 1); row <= lastRow; row += 1) {
    for (let column = clampTo(Math.floor((x - reach - originX) / step), resolution - 1); column <= lastColumn; column += 1) {
      const at = (row * resolution + column) * 4;
      const height = form[at] + form[at + 1];
      low = Math.min(low, height);
      high = Math.max(high, height);
    }
  }
  return [low, high];
}

/** What a plant has to know of the ground it stands on. */
export interface Footing {
  /** Metres the ground rises for each metre along x and z. */
  readonly slope: readonly [number, number];
  /** Linear colour of the soil. */
  readonly color: readonly [number, number, number];
  /** Share of the sky that crowns hide; none when left out. */
  readonly shade?: number;
}

/** The nearest point of the map, which is close enough for one plant. */
export function footingAt({ size, resolution, rows, originX, originZ, form, surface }: GroundMap, x: number, z: number): Footing {
  const step = size / (resolution - 1);
  const column = Math.min(resolution - 1, Math.max(0, Math.round((x - originX) / step)));
  const row = Math.min(rows - 1, Math.max(0, Math.round((z - originZ) / step)));
  const at = (row * resolution + column) * 4;
  return { slope: [-form[at + 2], -form[at + 3]], color: [surface[at], surface[at + 1], surface[at + 2]] };
}
