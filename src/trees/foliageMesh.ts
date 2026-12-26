import {
  acrossAxes,
  add,
  along,
  clamp,
  cross,
  fract,
  GOLDEN_ANGLE,
  length,
  lerp,
  normalize,
  rotateAbout,
  scale,
  sub,
  TAU,
  type Vec3
} from '../core/math';
import { MeshWriter, type PlantMesh } from '../core/mesh';
import { hashUnit } from '../core/random';
import { bakeSkyLight } from './skyLight';
import { growLeafMasses, hiddenTwigs, massCards, massNormal } from './leafMasses';
import { padCentre, writeSnowPad, type SnowPad } from './snowPads';
import { limbLength, sampleLimb, type TreeSkeleton } from './TreeSkeleton';
import type { TreeShape, TreeSpecies } from './TreeShape';

/** One spray of leaves: a small bent sheet. */
export interface LeafCard {
  readonly foot: Vec3;
  readonly axis: Vec3;
  readonly side: Vec3;
  readonly size: number;
  readonly width: number;
  /** Bend towards the ground from foot to tip. */
  readonly droop: number;
  readonly clump: Vec3;
  /** Half size of the cushion it belongs to, whose roundness then lights it. */
  readonly half?: Vec3;
  readonly phase: number;
  /** Order of removal, 0..1: a level of detail keeps the lowest. */
  readonly rank: number;
  readonly rows: number;
  /** Depth of the fold along the middle, as a share of the width. */
  readonly fold: number;
  /** Share it gets of the light at its place, for sprays that something else shades; all when left out. */
  readonly lit?: number;
  /** A strip of hanging moss instead of a spray of leaves. */
  readonly moss?: boolean;
}

/** Steps across the pictures from a spray of leaves to a strip of moss. */
export const MOSS_PICTURE = 2;

export interface FoliageDetail {
  /** Share of the sprays kept. Those left grow, so the crown keeps its cover. */
  readonly keep: number;
  /** The same for sprays gathered in cushions, whose fine leaves must not grow much; `keep` when left out. */
  readonly gathered?: number;
  readonly rows: number;
}

const MAX_CARDS = 8000;
/** Sheets every level keeps; a palm with a few fronds would no longer be one. */
const FEWEST = { sprays: 10, fronds: 22 } as const;
/** How much of the area of the dropped sprays the kept ones make up for. */
const REGROW = 0.46;

const WIDTHS: Readonly<Partial<Record<TreeSpecies['leaf'], number>>> = { willow: 0.72, birch: 0.8, heather: 0.9, palm: 0.42 };

function sprayCards(species: TreeSpecies, shape: TreeShape, skeleton: TreeSkeleton, seed: number): LeafCard[] {
  const { leafDensity, leafSize, leafTurn, leafDroop } = shape;
  if (leafDensity <= 0) {
    return [];
  }
  const lengths = skeleton.bearers.map(({ limb }) => limbLength(limb));
  const wanted = lengths.reduce((sum, own) => sum + own * leafDensity + 1, 0);
  const most = Math.min(wanted, MAX_CARDS);
  const loose = 1 - clamp(shape.massing);
  const masses = growLeafMasses(skeleton, shape, seed);
  const width = WIDTHS[species.leaf] ?? 0.95;
  const gathered = masses.length === 0 ? [] : massCards(masses, shape, most * (1 - loose), width, seed);
  if (loose === 0) {
    return gathered;
  }
  const density = leafDensity * Math.min(1, MAX_CARDS / wanted) * loose;
  const hidden = hiddenTwigs(skeleton, shape, masses);
  const cards: LeafCard[] = [];
  skeleton.bearers.forEach(({ limb, clump }, bearer) => {
    if (hidden.has(limb)) {
      return;
    }
    const draw = (...keys: readonly number[]): number => hashUnit(seed, 900, bearer, ...keys);
    const count = Math.max(1, Math.round(lengths[bearer] * density));
    // The thick inner half of a limb is bare; a hanging shoot has leaves all along.
    const from = limb.order === 1 ? 0.45 : limb.order === 2 ? 0.2 : 0.04;
    for (let index = 0; index < count; index += 1) {
      const t = index === count - 1 ? 1 : lerp(from, 1, (index + draw(index, 1) * 0.8) / count);
      const { place, heading } = sampleLimb(limb, t);
      const [across, up] = acrossAxes(heading);
      const flat = 1 - leafTurn;
      const round = index * GOLDEN_ANGLE + draw(index, 2) * 1.2;
      const outward = add(scale(across, Math.cos(round)), scale(up, Math.sin(round) * leafTurn + 0.15));
      const open = t >= 1 ? 0.12 : lerp(0.95, 0.5, t) * (0.7 + 0.6 * draw(index, 3));
      const axis = normalize(add(add(scale(heading, Math.cos(open)), scale(normalize(outward), Math.sin(open))), [0, -leafDroop * 0.35, 0]));
      // The sheet faces up, then turns about its own axis by as much as the species likes.
      const level = normalize(cross(axis, [0.001, 1, 0]));
      const roll = (draw(index, 4) - 0.5) * lerp(0.5, TAU * 0.55, leafTurn) * (1 - flat * 0.4);
      const size = leafSize * (0.78 + 0.44 * draw(index, 5));
      cards.push({
        foot: along(place, axis, -size * 0.05),
        axis,
        side: rotateAbout(level, axis, roll),
        size,
        width: size * width,
        droop: leafDroop,
        clump,
        phase: fract(limb.phase + draw(index, 6) * 0.35),
        rank: draw(index, 7),
        rows: 2,
        fold: 0.1
      });
    }
  });
  return [...gathered, ...cards];
}

/** Fronds from one bud: old ones hang, young ones stand. */
function palmCards(shape: TreeShape, skeleton: TreeSkeleton, seed: number): LeafCard[] {
  const draw = (...keys: readonly number[]): number => hashUnit(seed, 950, ...keys);
  return skeleton.limbs.flatMap((trunk, stem) => {
    const top = trunk.points[trunk.points.length - 1];
    const count = Math.round(shape.branches * clamp(shape.leafDensity, 0, 1));
    return Array.from({ length: count }, (_, index): LeafCard => {
      const age = (index + 0.5) / count;
      const azimuth = index * GOLDEN_ANGLE + draw(stem, index, 1) * 0.4;
      const angle = (lerp(shape.topAngle, shape.branchAngle * 1.45, age) * Math.PI) / 180;
      const axis: Vec3 = [Math.cos(azimuth) * Math.sin(angle), Math.cos(angle), Math.sin(azimuth) * Math.sin(angle)];
      const size = shape.crownWidth * shape.height * (0.85 + 0.3 * draw(stem, index, 2));
      return {
        foot: along(top, axis, shape.trunkRadius * 0.4),
        axis,
        side: [-Math.sin(azimuth), 0, Math.cos(azimuth)],
        size,
        width: size * 0.36,
        droop: lerp(0.5, 1.15, age) * (0.4 + shape.leafDroop),
        clump: add(top, [0, -shape.trunkRadius * 2, 0]),
        phase: draw(stem, index, 3),
        rank: fract(index * 0.6180339887),
        rows: 7,
        fold: 0.42
      };
    });
  });
}

/** Every spray of a tree in the order levels of detail keep them; `extra` are those of climbers and vines. */
export function growCards(species: TreeSpecies, shape: TreeShape, skeleton: TreeSkeleton, seed: number, extra: readonly LeafCard[] = []): LeafCard[] {
  const cards = [...(species.palm === true ? palmCards(shape, skeleton, seed) : sprayCards(species, shape, skeleton, seed)), ...extra];
  return (species.palm === true ? cards : rankedEvenly(cards, hashUnit(seed, 901))).sort((a, b) => a.rank - b.rank);
}

/** Light that a spray of a cushion takes: they stand so close that the bake would count the same leaves over and over. */
const GATHERED_COVER = 0.45;

/** Moss goes later than leaves: its thin strips cannot grow to stand in for those that went. */
const MOSS_RANK = 0.6;

/** Steps of the grid that orders sprays by place. */
const GRID_BITS = 6;

/** Number of a place on a curve that winds through the crown's box, so that near numbers lie near together. */
function curvePlace(at: Vec3, low: Vec3, size: number): number {
  const cells = at.map((value, axis) => Math.min(2 ** GRID_BITS - 1, Math.floor(((value - low[axis]) / size) * 2 ** GRID_BITS)));
  let place = 0;
  for (let bit = GRID_BITS - 1; bit >= 0; bit -= 1) {
    for (const cell of cells) {
      place = place * 2 + ((cell >> bit) & 1);
    }
  }
  return place;
}

/** Bits of a whole number mirrored at the point: 1, 2, 3, 4 become 1/2, 1/4, 3/4, 1/8. */
function mirrored(index: number): number {
  let share = 0;
  for (let rest = index, step = 0.5; rest > 0; rest >>= 1, step /= 2) {
    share += (rest & 1) * step;
  }
  return share;
}

/**
 * Every share of the sprays, kept from the lowest rank, is spread evenly over the
 * crown. Left to chance a lone shoot can lose all of its leaves and stand bare.
 */
function rankedEvenly(cards: readonly LeafCard[], shift: number): LeafCard[] {
  if (cards.length === 0) {
    return [];
  }
  const low = [0, 1, 2].map((axis) => cards.reduce((least, { foot }) => Math.min(least, foot[axis]), Infinity)) as unknown as Vec3;
  const size = Math.max(1e-3, ...cards.map(({ foot }) => Math.max(...sub(foot, low)))) * 1.0001;
  const ordered = cards.map((card) => ({ card, place: curvePlace(card.foot, low, size) })).sort((a, b) => a.place - b.place || a.card.rank - b.card.rank);
  return ordered.map(({ card }, index) => ({ ...card, rank: fract(mirrored(index) + shift) * (card.moss === true ? MOSS_RANK : 1) }));
}

/** Sheets for the cards a level of detail keeps, lit by how deep they sit in the crown. */
export function buildFoliageMesh(cards: readonly LeafCard[], skeleton: TreeSkeleton, shape: TreeShape, { keep: loose, gathered = loose, rows: most }: FoliageDetail, snow: { readonly pads: readonly SnowPad[]; readonly detail: number } = { pads: [], detail: 0 }): PlantMesh {
  const keep = shape.massing > 0 ? gathered : loose;
  const kept = keep >= 1 || cards.length === 0 ? cards : cards.slice(0, Math.max(Math.min(cards.length, cards[0].rows > 2 ? FEWEST.fronds : FEWEST.sprays), Math.round(cards.length * keep)));
  const grown = (cards.length / Math.max(1, kept.length)) ** REGROW;
  // Light is baked for the whole crown, so levels of detail agree on it.
  const leafy = cards.filter(({ moss }) => moss !== true);
  const light = bakeSkyLight([...leafy.map(({ foot, axis, size }) => along(foot, axis, size * 0.5)), ...snow.pads.map(padCentre)], shape.leafSize, shape.massing > 0 ? GATHERED_COVER : 1);
  const writer = new MeshWriter();
  let leaf = 0;
  for (const card of kept) {
    writeCard(writer, card, grown, most, (card.moss === true ? 1 : light[leaf++]) * (card.lit ?? 1), skeleton, shape);
  }
  snow.pads.forEach((pad, index) => writeSnowPad(writer, pad, snow.detail, light[leafy.length + index], shape));
  return writer.finish();
}

function writeCard(writer: MeshWriter, card: LeafCard, grown: number, most: number, light: number, skeleton: TreeSkeleton, shape: TreeShape): void {
  const { foot, axis, side, width, droop, clump, half: cushion, phase, rank, fold } = card;
  const { moss = false } = card;
  const isFrond = card.rows > 2;
  const rows = Math.min(card.rows, isFrond ? most * 3 : most);
  const size = card.size * (isFrond || moss ? 1 : grown);
  // Hanging, narrow sprays grow mostly longer, or a curtain would turn into planks.
  const half = (width * (isFrond ? 1 + (grown - 1) * 0.6 : width < card.size * 0.7 ? grown ** 0.6 : grown)) / 2;
  const columns = most > 1 && fold > 0 ? [-1, 0, 1] : [-1, 1];
  const start = writer.count;
  // A spray that stands in for its neighbours grows both ways, or far crowns would bristle.
  let place = along(foot, axis, isFrond ? 0 : (card.size - size) * 0.62);
  let heading = axis;
  const step = size / rows;
  for (let row = 0; row <= rows; row += 1) {
    const t = row / rows;
    if (row > 0) {
      heading = normalize(add(heading, [0, (-droop * 0.9) / rows, 0]));
      place = along(place, heading, step);
    }
    const face = normalize(cross(side, heading));
    const facing = face[1] < 0 ? scale(face, -1) : face;
    for (const column of columns) {
      const sag = column === 0 ? 0 : -fold * half;
      const at = along(along(place, side, column * half), facing, sag);
      // Lit as one body: mostly the crown's own roundness, then its clump's, then the leaf's.
      const crown = normalize(sub(at, [skeleton.crownCentre[0], skeleton.crownCentre[1] - skeleton.crownRadius * 0.25, skeleton.crownCentre[2]]));
      const lobe = normalize(add(sub(at, clump), [0, shape.leafSize * 0.35, 0]));
      const normal = cushion !== undefined
        ? normalize(add(scale(massNormal(at, clump, cushion), 0.8), scale(crown, 0.2)))
        : normalize(add(add(scale(crown, 0.5), scale(lobe, 0.42)), scale(add(facing, scale(side, column * 0.5)), isFrond ? 0.75 : 0.3)));
      writer.positions.push(...at);
      writer.normals.push(...normal);
      writer.uvs.push(0.5 + column * 0.5 + (moss ? MOSS_PICTURE : 0), t);
      writer.colors.push(light, hashUnit(Math.round(phase * 4096), Math.round(rank * 65536)), rank);
      const lift = clamp(at[1] / Math.max(0.01, shape.height));
      writer.motion.push(lift ** 1.8, lift * lerp(0.75, 1.1, t) * (isFrond ? 0.4 + t : 1), phase, t);
    }
  }
  const across = columns.length;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column + 1 < across; column += 1) {
      const a = start + row * across + column;
      writer.indices.push(a, a + 1, a + across, a + 1, a + across + 1, a + across);
    }
  }
}

/** Middle of the leaves and how far they reach, for shadows and culling. */
export function cardExtent(cards: readonly LeafCard[]): { centre: Vec3; radius: number } {
  if (cards.length === 0) {
    return { centre: [0, 0, 0], radius: 0 };
  }
  const centre = cards.reduce<Vec3>((sum, { foot }) => add(sum, scale(foot, 1 / cards.length)), [0, 0, 0]);
  return { centre, radius: Math.max(...cards.map(({ foot, size }) => length(sub(foot, centre)) + size)) };
}

