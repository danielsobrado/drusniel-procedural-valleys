import { add, along, clamp, cross, dot, GOLDEN_ANGLE, lerp, normalize, scale, sub, TAU, type Vec3 } from '../core/math';
import { MeshWriter, type PlantMesh } from '../core/mesh';
import { hashUnit } from '../core/random';
import type { TreeShape } from './TreeShape';

interface CrystalDetail {
  readonly sides: number;
  /** Facets along a shard. */
  readonly rows: number;
  /** Share of the smaller shards that stay. */
  readonly keep: number;
}

const DETAILS: readonly CrystalDetail[] = [
  { sides: 7, rows: 4, keep: 1 },
  { sides: 6, rows: 3, keep: 0.8 },
  { sides: 5, rows: 2, keep: 0.5 },
  { sides: 4, rows: 1, keep: 0.25 }
];

/** Metres of growth lines in one repeat of their picture. */
const LINES_METRES = 1.6;
/** Metres a shard stands in the ground, against its radius. */
const SUNK = 1.2;

interface Shard {
  readonly foot: Vec3;
  readonly heading: Vec3;
  readonly length: number;
  readonly radius: number;
  /** Share of the length after which it closes to a point. */
  readonly shoulder: number;
  readonly key: number;
}

/** Every corner belongs to one facet, so that edges stay sharp. */
function writeFacet(writer: MeshWriter, corners: readonly Vec3[], tint: number, centre: Vec3): void {
  let normal = normalize(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const outward = dot(normal, sub(corners[0], centre)) >= 0;
  normal = outward ? normal : scale(normal, -1);
  const across = normalize(cross([0.001, 1, 0], normal));
  const start = writer.count;
  for (const corner of corners) {
    writer.positions.push(...corner);
    writer.normals.push(...normal);
    writer.uvs.push(dot(corner, across) / LINES_METRES + tint, corner[1] / LINES_METRES);
    writer.colors.push(lerp(0.55, 1, clamp(corner[1] / 0.8)), tint, 0);
    writer.motion.push(0, 0, 0, 0);
  }
  for (let index = 2; index < corners.length; index += 1) {
    writer.indices.push(...(outward ? [start, start + index - 1, start + index] : [start, start + index, start + index - 1]));
  }
}

function writeShard(writer: MeshWriter, { foot, heading, length, radius, shoulder, key }: Shard, { gnarl, sweep }: TreeShape, { sides, rows }: CrystalDetail, seed: number): void {
  const draw = (...keys: readonly number[]): number => hashUnit(seed, 700, key, ...keys);
  const across = normalize(cross(heading, [draw(1) - 0.5, 0.2, draw(2) - 0.5]));
  const beside = cross(heading, across);
  const bow = sweep * length * 0.09;
  const middle = (t: number): Vec3 => along(along(foot, heading, length * t), across, Math.sin(t * Math.PI * 0.5) ** 2 * bow);
  const angles = Array.from({ length: sides }, (_, side) => ((side + (draw(3, side) - 0.5) * 0.7) / sides) * TAU);
  const ring = (row: number): Vec3[] => {
    const t = (row / rows) * shoulder;
    return angles.map((angle, side) => {
      const uneven = 1 + (draw(4, side) - 0.5) * 0.7 + (draw(5, side, row) - 0.5) * gnarl * 0.4;
      const reach = radius * uneven * lerp(1, 0.46, t / Math.max(shoulder, 0.01));
      const slant = row === rows ? (draw(6, side) - 0.5) * length * 0.22 : 0;
      return along(add(middle(t), add(scale(across, Math.cos(angle) * reach), scale(beside, Math.sin(angle) * reach * 0.8))), heading, slant);
    });
  };
  const tip = along(middle(1), across, (draw(7) - 0.5) * radius);
  let below = ring(0);
  for (let row = 1; row <= rows; row += 1) {
    const above = ring(row);
    const centre = middle(((row - 0.5) / rows) * shoulder);
    below.forEach((corner, side) => {
      const next = (side + 1) % sides;
      writeFacet(writer, [corner, below[next], above[next], above[side]], draw(8, side, row), centre);
    });
    below = above;
  }
  below.forEach((corner, side) => writeFacet(writer, [corner, below[(side + 1) % sides], tip], draw(9, side), middle(shoulder)));
}

/**
 * A stand of crystal from the numbers of a tree: `stems` counts the shards round the tallest, `crownWidth` is how far
 * they lean out, `forks` and `forkHeight` split the tip, `sweep` bends and `gnarl` breaks the facets.
 */
export function buildCrystalMesh(shape: TreeShape, seed: number, level: number): PlantMesh {
  const detail = DETAILS[Math.min(DETAILS.length - 1, Math.max(0, level))];
  const { height, trunkRadius, stems, forks, forkHeight, crownWidth, lean, flare } = shape;
  const draw = (...keys: readonly number[]): number => hashUnit(seed, 701, ...keys);
  const writer = new MeshWriter();
  const turn = draw(1) * TAU;
  const main = normalize([Math.cos(turn) * lean, 1, Math.sin(turn) * lean]);
  const write = (shard: Shard): void => writeShard(writer, shard, shape, detail, seed);
  const foot: Vec3 = [0, -trunkRadius * SUNK, 0];
  const prongs = Math.round(forks);
  const reach = height + trunkRadius * SUNK;
  write({ foot, heading: main, length: prongs > 1 ? reach * (forkHeight + 0.14) : reach, radius: trunkRadius, shoulder: prongs > 1 ? 0.84 : 0.72, key: 0 });
  for (let prong = 0; prong < (prongs > 1 ? prongs : 0); prong += 1) {
    const angle = turn + (prong / prongs) * TAU + draw(2, prong) * 0.7;
    const out: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
    const start = reach * forkHeight * 0.72;
    const length = (reach - start) * (prong === 0 ? 1 : 0.62 + 0.3 * draw(3, prong));
    write({
      foot: along(along(foot, main, start), out, trunkRadius * 0.34),
      heading: normalize(add(main, scale(out, 0.05 + crownWidth * 0.22))),
      length,
      radius: trunkRadius * 0.56,
      shoulder: 0.34,
      key: 10 + prong
    });
  }
  const others = Math.round((Math.round(stems) - 1) * detail.keep);
  for (let stem = 0; stem < others; stem += 1) {
    const angle = turn + 1 + stem * GOLDEN_ANGLE + draw(4, stem) * 0.6;
    const share = 0.18 + 0.45 * draw(5, stem) ** 1.6;
    const away = trunkRadius * (0.8 + flare * draw(6, stem));
    write({
      foot: [Math.cos(angle) * away, -trunkRadius * SUNK, Math.sin(angle) * away],
      heading: normalize([Math.cos(angle) * crownWidth * (0.7 + draw(7, stem)), 1, Math.sin(angle) * crownWidth * (0.7 + draw(7, stem))]),
      length: height * share,
      radius: trunkRadius * lerp(0.28, 0.62, share),
      shoulder: 0.68,
      key: 30 + stem
    });
  }
  return writer.finish();
}
