import { clamp, fract, lerp, normalize, smoothstep, TAU, type Vec3 } from '../core/math';
import { computeNormals } from '../core/mesh';
import { fractalNoise, gradientNoise } from '../core/noise';
import { hashUnit } from '../core/random';
import { BEDS, type Headland, type ShoreRock } from './headland';
import type { ValleyTerrain } from './ValleyTerrain';

/** Bare rock in world metres. `shades` holds what of the sky each point sees, 0..1. */
export interface RockMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly shades: Float32Array;
  readonly indices: Uint32Array;
}

/** Metres between points on the side of the land and on that of the open sea, before `step` is applied. */
const CELL = { near: 0.5, far: 1.5 } as const;
/** Slopes from which soil gives way to rock, metres rock lies below soil and stands out of the ground, and how far beds stand out of a face. */
const BARE = { from: 0.5, to: 0.95, below: 0.7, above: 0.3, beds: 0.75 } as const;
/** Metres below the water where nothing is drawn any more. */
const SUNK = 1.4;

/** Which way is up through the beds, and two ways along them; the headland, its blocks and their grain share them. */
export function beddingOf(headland: Headland | null): { readonly up: Vec3; readonly along: Vec3; readonly across: Vec3 } {
  const [[ox, oz], [ax, az], [cx, cz]] = headland === null ? [[0, 0], [1, 0], [0, 1]] : [headland.outward(0, 0), headland.outward(1, 0), headland.outward(0, 1)];
  const [a, c] = [[ax - ox, az - oz], [cx - ox, cz - oz]];
  const up = normalize([a[0] * BEDS.along + c[0] * BEDS.across, 1, a[1] * BEDS.along + c[1] * BEDS.across]);
  const slope = a[0] * up[0] + a[1] * up[2];
  const along = normalize([a[0] - up[0] * slope, -up[1] * slope, a[1] - up[2] * slope]);
  return { up, along, across: [up[1] * along[2] - up[2] * along[1], up[2] * along[0] - up[0] * along[2], up[0] * along[1] - up[1] * along[0]] };
}

/** Places across the ridge, closer together on the side of the land. */
function rowsAcross(half: number, step: number): number[] {
  const rows: number[] = [];
  for (let across = half; across > -half; across -= step * lerp(CELL.near, CELL.far, smoothstep(0.1, -0.45, across / half))) {
    rows.push(across);
  }
  return rows;
}

/** Rock of the headland where it is too steep for soil; what lies between is left to the ground. */
function headlandRock(terrain: ValleyTerrain, headland: Headland, step: number): RockMesh {
  const level = (terrain.water ?? 0) - SUNK;
  const half = headland.halfWidth * 1.75;
  const rows = rowsAcross(half, step);
  const [from, to] = [-32, headland.length + 36];
  const columns = Math.ceil((to - from) / (step * CELL.near)) + 1;
  const along = (column: number): number => from + ((to - from) * column) / (columns - 1);
  const heights = new Float32Array(rows.length * columns);
  rows.forEach((across, row) => {
    for (let column = 0; column < columns; column += 1) {
      heights[row * columns + column] = headland.height(...headland.outward(along(column), across));
    }
  });
  const at = (row: number, column: number): number => heights[clamp(row, 0, rows.length - 1) * columns + clamp(column, 0, columns - 1)];
  const positions = new Float32Array(heights.length * 3);
  const shades = new Float32Array(heights.length);
  const bare = new Uint8Array(heights.length);
  const metres = (to - from) / (columns - 1);
  rows.forEach((across, row) => {
    const apart = Math.max(0.1, rows[Math.max(0, row - 1)] - rows[Math.min(rows.length - 1, row + 1)]);
    for (let column = 0; column < columns; column += 1) {
      const index = row * columns + column;
      const height = heights[index];
      const [x, z] = headland.outward(along(column), across);
      const [fallAlong, fallAcross] = [(at(row, column - 1) - at(row, column + 1)) / (2 * metres), (at(row + 1, column) - at(row - 1, column)) / apart];
      const steep = Math.hypot(fallAlong, fallAcross);
      const patch = gradientNoise(x * 0.23, z * 0.23);
      // The foot of a cliff is washed bare.
      const washed = 1 - smoothstep(1.2, 3.4, height + (patch - 0.5) * 3);
      const rocky = Math.max(washed, smoothstep(BARE.from, BARE.to, steep + (patch - 0.5) * 0.9));
      const bed = (height + along(column) * BEDS.along + across * BEDS.across) / 0.85 + fractalNoise(x * 0.09, z * 0.09, 2) * 2;
      const ledge = (smoothstep(0.1, 0.45, fract(bed)) - fract(bed)) * BARE.beds + (gradientNoise(bed * 1.7, along(column) * 0.12) - 0.5) * 1.3;
      const out = lerp(-BARE.below, BARE.above, rocky) + ledge * rocky * smoothstep(0.4, 1.4, steep);
      const long = Math.hypot(steep, 1);
      const [dx, dz] = [fallAlong / long, fallAcross / long];
      const [px, pz] = headland.outward(along(column) + dx * out, across + dz * out);
      positions.set([px, height + out / long, pz], index * 3);
      const round = (reach: number): number => (at(row, column - reach) + at(row, column + reach) + at(row - reach, column) + at(row + reach, column)) / 4 - height;
      shades[index] = clamp(0.86 - 0.42 * round(3) - 0.13 * round(9) + ledge * 0.35, 0.12, 1);
      bare[index] = rocky > 0.02 && height > level ? 1 : 0;
    }
  });
  const indices: number[] = [];
  for (let row = 0; row + 1 < rows.length; row += 1) {
    for (let column = 0; column + 1 < columns; column += 1) {
      const a = row * columns + column;
      const c = a + columns;
      if (bare[a] + bare[a + 1] + bare[c] + bare[c + 1] > 0) {
        indices.push(a, a + 1, c, a + 1, c + 1, c);
      }
    }
  }
  return packed(positions, shades, indices);
}

/** Leave out points that no triangle uses. */
function packed(positions: ArrayLike<number>, shades: ArrayLike<number>, indices: readonly number[]): RockMesh {
  const place = new Map<number, number>();
  const kept: number[] = [];
  const next = Uint32Array.from(indices, (index) => {
    const known = place.get(index);
    if (known !== undefined) {
      return known;
    }
    place.set(index, kept.length);
    return kept.push(index) - 1;
  });
  const points = Float32Array.from({ length: kept.length * 3 }, (_, at) => positions[kept[Math.floor(at / 3)] * 3 + (at % 3)]);
  return { positions: points, normals: computeNormals(points, next), shades: Float32Array.from(kept, (index) => shades[index]), indices: next };
}

/** Blocks broken along the beds and the joints across them, then worn a little. */
function blocks(rocks: readonly ShoreRock[], { up, along, across }: ReturnType<typeof beddingOf>, step: number): RockMesh {
  const positions: number[] = [];
  const shades: number[] = [];
  const indices: number[] = [];
  for (const { center, size, turn, seed } of rocks) {
    const chance = (key: number): number => hashUnit(seed, key, 83);
    const rows = Math.round((5 + 4.5 * Math.sqrt(size[0])) / step ** 0.7);
    const sides = Math.round(rows * 1.7);
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    // Beds keep their tilt, blocks that rolled have a little of their own.
    const roll = [(chance(1) - 0.5) * 0.7, (chance(2) - 0.5) * 0.7];
    const bed = normalize([up[0] + roll[0], up[1], up[2] + roll[1]]);
    const joints: Vec3[] = [bed, [along[0] * cos + across[0] * sin, along[1] * cos + across[1] * sin, along[2] * cos + across[2] * sin], [across[0] * cos - along[0] * sin, across[1] * cos - along[1] * sin, across[2] * cos - along[2] * sin]];
    const planes = [
      ...joints.flatMap((normal, index): { normal: Vec3; depth: number }[] => [1, -1].map((side) => ({ normal: [normal[0] * side, normal[1] * side, normal[2] * side], depth: 0.62 + 0.24 * chance(3 + index * 2 + side) }))),
      ...Array.from({ length: 5 }, (_, index): { normal: Vec3; depth: number } => {
        const [round, lift] = [chance(20 + index) * TAU, chance(30 + index) * 1.5 - 0.35];
        return { normal: normalize([Math.cos(round), lift, Math.sin(round)]), depth: 0.72 + 0.2 * chance(40 + index) };
      })
    ];
    const first = shades.length;
    for (let row = 0; row <= rows; row += 1) {
      const lift = (row / rows) * Math.PI;
      for (let side = 0; side <= sides; side += 1) {
        const angle = (side % sides) / sides * TAU;
        const [x, y, z] = [Math.sin(lift) * Math.cos(angle), -Math.cos(lift), Math.sin(lift) * Math.sin(angle)];
        const cut = planes.reduce((sum, { normal, depth }) => sum + Math.max(0, (x * normal[0] + y * normal[1] + z * normal[2]) / depth) ** 22, 0) ** (-1 / 22);
        const layer = (x * bed[0] + y * bed[1] + z * bed[2]) * cut * size[0] * 2.6 + chance(50) * 9;
        const notch = (smoothstep(0.15, 0.5, fract(layer)) - fract(layer)) * 0.13 + (gradientNoise(layer * 1.3, angle * 0.6 + seed) - 0.5) * 0.24;
        const radius = cut * (1 + notch * Math.sin(lift));
        const [px, py, pz] = [x * radius * size[0], y * radius * size[1], z * radius * size[2]];
        positions.push(center[0] + px * cos - pz * sin, center[1] + py, center[2] + px * sin + pz * cos);
        shades.push(clamp(lerp(0.2, 1, smoothstep(-0.35, 0.55, y)) + notch * 1.6, 0.1, 1));
        if (row < rows && side < sides) {
          const at = first + row * (sides + 1) + side;
          indices.push(at, at + sides + 1, at + 1, at + 1, at + sides + 1, at + sides + 2);
        }
      }
    }
  }
  return { positions: Float32Array.from(positions), normals: computeNormals(positions, indices), shades: Float32Array.from(shades), indices: Uint32Array.from(indices) };
}

/** All rock by the sea of a land, in one mesh; a larger `step` makes it coarser. */
export function buildRocks(terrain: ValleyTerrain, rocks: readonly ShoreRock[], step = 1): RockMesh {
  const { headland } = terrain;
  const parts = [...(headland === null ? [] : [headlandRock(terrain, headland, step)]), blocks(rocks, beddingOf(headland), step)];
  const joined = (key: 'positions' | 'normals' | 'shades'): Float32Array => {
    const values = new Float32Array(parts.reduce((sum, part) => sum + part[key].length, 0));
    parts.reduce((at, part) => (values.set(part[key], at), at + part[key].length), 0);
    return values;
  };
  const indices = new Uint32Array(parts.reduce((sum, part) => sum + part.indices.length, 0));
  let [at, points] = [0, 0];
  for (const part of parts) {
    indices.set(part.indices.map((index) => index + points), at);
    at += part.indices.length;
    points += part.shades.length;
  }
  return { positions: joined('positions'), normals: joined('normals'), shades: joined('shades'), indices };
}
