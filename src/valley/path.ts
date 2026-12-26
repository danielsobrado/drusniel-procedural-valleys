import { smoothstep } from '../core/math';
import { gradientNoise } from '../core/noise';
import type { GroundMap } from './GroundMap';
import type { ValleyRecipe } from './ValleyRecipe';
import type { ValleyTerrain } from './ValleyTerrain';

/** How far a path has worn the ground, finer than the ground map and over the same land. */
export interface PathMap {
  readonly columns: number;
  readonly rows: number;
  /** One byte each. */
  readonly values: Uint8Array;
  readonly color: string;
}

/** What stays between the ruts of a path that does not say. */
export const COMMON_RIDGE = 0.3;
/** Metres between two points, and the most points along the longer side. */
const STEP = 0.3;
const MOST = 6144;
/** Metres between a stream's bank and the path beside it. */
const BANK = 1.6;

type PathRecipe = Pick<ValleyRecipe, 'land' | 'path' | 'seed'>;

/** 1 along the middle of the path to 0 at its edge, which lies `room` metres further out. */
export function pathShare({ land, path, seed }: PathRecipe, terrain: ValleyTerrain, x: number, z: number, room = 0): number {
  if (path === undefined || path.width <= 0) {
    return 0;
  }
  const beside = land.stream > 0 ? land.stream / 2 + BANK + path.width / 2 : 0;
  const wander = (gradientNoise(z * 0.07 + seed, seed * 1.7) - 0.5) * path.width * 1.4;
  return Math.max(0, 1 - Math.abs(terrain.fromCentre(x, z) - beside - wander) / (path.width / 2 + room));
}

export function mapPath(recipe: PathRecipe, terrain: ValleyTerrain, { size, length, originX, originZ }: GroundMap): PathMap | null {
  const { path } = recipe;
  if (path === undefined || path.width <= 0 || path.wear <= 0) {
    return null;
  }
  const step = Math.max(STEP, Math.max(size, length) / MOST);
  const [columns, rows] = [Math.round(size / step), Math.round(length / step)];
  const values = new Uint8Array(columns * rows);
  for (let row = 0; row < rows; row += 1) {
    const z = originZ + ((row + 0.5) * length) / rows;
    for (let column = 0; column < columns; column += 1) {
      const share = pathShare(recipe, terrain, originX + ((column + 0.5) * size) / columns, z, 0.25);
      if (share > 0) {
        // Feet and runners wear two tracks; the ridge between them keeps a little.
        const ridge = 1 - (path.ridge ?? COMMON_RIDGE) * smoothstep(0.7, 1, share);
        values[row * columns + column] = smoothstep(0, 0.45, share) * ridge * path.wear * 255;
      }
    }
  }
  return { columns, rows, values, color: path.color };
}
