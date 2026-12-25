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
