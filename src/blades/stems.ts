import { fract, TAU } from '../core/math';

/** Metres along one side of a tile of grass. */
export const TILE_SIZE = 6;

/** Steps of the R2 sequence, whose every beginning covers the square evenly. */
const R2_X = 0.7548776662466927;
const R2_Z = 0.5698402909980532;

const jitter = (index: number, channel: number): number => fract(Math.sin(index * 127.1 + channel * 311.7) * 43758.5453123);

export interface StemData {
  /** x, z, rank and variation of each stem. */
  readonly stems: Float32Array;
  /** Sine and cosine of the way it faces. */
  readonly facings: Float32Array;
}

/**
 * Stems of one tile in a lasting order. A distant tile draws only the first of
 * them, and those are the very stems it had close up, so none jump.
 */
export function createStems(count: number, tileSize = TILE_SIZE): StemData {
  const stems = new Float32Array(count * 4);
  const facings = new Float32Array(count * 2);
  for (let index = 0; index < count; index += 1) {
    const angle = jitter(index, 7) * TAU;
    stems.set(
      [
        (fract(0.5 + (index + 1) * R2_X + (jitter(index, 31) - 0.5) * 0.018) - 0.5) * tileSize,
        (fract(0.5 + (index + 1) * R2_Z + (jitter(index, 47) - 0.5) * 0.018) - 0.5) * tileSize,
        index / count,
        jitter(index, 13)
      ],
      index * 4
    );
    facings.set([Math.sin(angle), Math.cos(angle)], index * 2);
  }
  return { stems, facings };
}

export interface BladeTemplate {
  /** Side (-1 to 1), height ratio (0 to 1) and 0. */
  readonly positions: Float32Array;
  readonly indices: Uint16Array;
}

/** A ribbon that ends in one point: `2 * segments - 1` triangles. */
export function createBladeTemplate(segments: number): BladeTemplate {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row < segments; row += 1) {
    // Closer rings towards the tip, where a blade bends most.
    const r = (row / segments) ** 0.9;
    positions.push(-1, r, 0, 1, r, 0);
    const a = row * 2;
    if (row + 1 < segments) {
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    } else {
      indices.push(a, a + 1, a + 2);
    }
  }
  positions.push(0, 1, 0);
  return { positions: Float32Array.from(positions), indices: Uint16Array.from(indices) };
}

export interface BladeReach {
  /** Metres that keep every stem. */
  readonly near: number;
  /** Metres where the grass ends. */
  readonly far: number;
}

/** Fall of the stem count with distance; higher thins sooner. */
export const THINNING = 1.5;

/** Share of the stems a place keeps at a distance. There are no bands to step over. */
export const keptShare = (distance: number, { near }: BladeReach, thinning = THINNING): number =>
  distance <= near ? 1 : (near / distance) ** thinning;

/** Stems a tile must draw: those kept at its nearest corner and those still fading. */
export const drawnStems = (count: number, distance: number, reach: BladeReach, thinning = THINNING): number =>
  Math.min(count, Math.ceil(count * keptShare(distance, reach, thinning) * 1.1) + 1);
