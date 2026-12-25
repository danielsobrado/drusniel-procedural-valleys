import type { ValleyLand } from './ValleyRecipe';

/** Cells along one side of a tile of ground; the map is a whole number of tiles. */
export const TILE_CELLS = 64;

export interface MapGrid {
  /** Metres between two points. */
  readonly step: number;
  /** Points along x and z. */
  readonly columns: number;
  readonly rows: number;
  /** Metres along z, a whole number of tiles. */
  readonly length: number;
}

/** Points of the ground map of a land with `resolution` of them across it. */
export function mapGrid({ size, length = size }: Pick<ValleyLand, 'size' | 'length'>, resolution: number): MapGrid {
  const step = size / (resolution - 1);
  const tile = Math.min(TILE_CELLS, resolution - 1);
  const rows = Math.max(1, Math.round(length / (tile * step))) * tile + 1;
  return { step, columns: resolution, rows, length: (rows - 1) * step };
}
