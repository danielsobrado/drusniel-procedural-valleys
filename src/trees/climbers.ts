import { add, along, clamp, cross, fract, lerp, normalize, scale, TAU, type Vec3 } from '../core/math';
import { hashUnit } from '../core/random';
import type { LeafCard } from './foliageMesh';
import { limbLength, sampleLimb, type Limb, type TreeSkeleton } from './TreeSkeleton';
import type { TreeShape, TreeSpecies } from './TreeShape';

export interface Climbers {
  readonly limbs: readonly Limb[];
  readonly cards: readonly LeafCard[];
}

/** Stems that wind up a trunk at full cover, their rings, and their radius in metres. */
const STRANDS = 6;
const STRAND_RINGS = 12;
const STRAND_RADIUS = 0.022;
/** Sprays on each metre of a climbing stem and of a hanging one. */
const CLIMBING_SPRAYS = 5.5;
const HANGING_SPRAYS = 3;
/** Metres of trunk radius they cover; thicker trunks take more. */
const CLIMBED_RADIUS = 0.35;
/** Their size against the sprays of the crown. */
const CLIMBING_SIZE = 0.62;
const HANGING_SIZE = 0.27;
/** Light that reaches sprays below the crown, which hang close to bark or in its shade. */
const LIT = 0.75;
const VINE_RADIUS = 0.012;
const VINE_RINGS = 7;
/** Metres a vine stays above the ground. */
const VINE_CLEAR = 0.9;

type Draw = (...keys: readonly number[]) => number;

interface Hold {
  readonly foot: Vec3;
  readonly out: Vec3;
  readonly side: Vec3;
  readonly size: number;
  readonly clump: Vec3;
  readonly phase: number;
}

/** A spray that lies on what carries it like a tile: foot up, tip out and down. */
const hangingSpray = ({ foot, out, side, size, clump, phase }: Hold, drop: number): LeafCard => ({
  foot,
  axis: normalize(add(out, [0, -drop, 0])),
  side,
  size,
  width: size * 0.95,
  droop: 0.7,
  clump,
  phase,
  rank: phase,
  rows: 2,
  fold: 0.1,
  lit: LIT
});

/** Stems that wind round the trunk, thick with leaves. */
function climbTrunk(draw: Draw, shape: TreeShape, trunk: Limb): Climbers {
  const limbs: Limb[] = [];
  const cards: LeafCard[] = [];
  const count = Math.ceil(shape.climbers * STRANDS);
  for (let strand = 0; strand < count; strand += 1) {
    const reach = lerp(0.45, 1, draw(strand, 1)) * lerp(0.7, 1, shape.climbers);
    const start = (strand / count) * TAU + draw(strand, 2);
    const turns = (draw(strand, 3) - 0.35) * 1.8;
    const at = (t: number): { place: Vec3; out: Vec3; middle: Vec3 } => {
      const { place, radius } = sampleLimb(trunk, t * reach);
      const angle = start + turns * t * TAU + Math.sin(t * 9 + strand) * 0.35;
      const out: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
      const spread = 1 + shape.flare * 0.62 * Math.exp((-Math.max(0, place[1]) / Math.max(0.01, shape.trunkRadius * 3.2)) * 2.6);
      return { place: along(place, out, radius * spread + STRAND_RADIUS * 0.5), out, middle: place };
    };
    const points = Array.from({ length: STRAND_RINGS }, (_, ring) => at(ring / (STRAND_RINGS - 1)).place);
    const limb: Limb = { points, radii: points.map((_, ring) => STRAND_RADIUS * lerp(1.3, 0.5, ring / STRAND_RINGS)), order: 2, phase: draw(strand, 4), parentRadius: 0 };
    limbs.push(limb);
    const sprays = Math.round(limbLength(limb) * CLIMBING_SPRAYS * clamp(Math.sqrt(shape.trunkRadius / CLIMBED_RADIUS), 1, 2.4));
    for (let spray = 0; spray < sprays; spray += 1) {
      const { place, out, middle } = at((spray + draw(strand, spray, 5)) / sprays);
      const turn = (draw(strand, spray, 6) - 0.5) * 1.8;
      const side = normalize(cross(out, [0, 1, 0]));
      const way = normalize(add(scale(out, Math.cos(turn)), scale(side, Math.sin(turn))));
      cards.push(
        hangingSpray(
          {
            foot: place,
            out: way,
            side: normalize(cross(way, [0, 1, 0])),
            size: shape.leafSize * CLIMBING_SIZE * lerp(0.6, 1.25, draw(strand, spray, 7)),
            clump: middle,
            phase: draw(strand, spray, 8)
          },
          lerp(0.15, 1.1, draw(strand, spray, 9))
        )
      );
    }
  }
  return { limbs, cards };
}

/** Thin vines that fall from the boughs, with a few small sprays. */
function hangVines(draw: Draw, shape: TreeShape, boughs: readonly Limb[]): Climbers {
  const limbs: Limb[] = [];
  const cards: LeafCard[] = [];
  for (let vine = 0; vine < Math.round(shape.vines) && boughs.length > 0; vine += 1) {
    const bough = boughs[Math.floor(draw(vine, 1) * boughs.length)];
    const { place, heading } = sampleLimb(bough, lerp(0.4, 1, draw(vine, 2)));
    const fall = Math.min(shape.vineLength * shape.height * lerp(0.3, 1, draw(vine, 3)), place[1] - VINE_CLEAR);
    if (fall <= shape.leafSize) {
      continue;
    }
    const sway = (draw(vine, 4) - 0.5) * 0.5;
    const points = Array.from({ length: VINE_RINGS }, (_, ring): Vec3 => {
      const t = ring / (VINE_RINGS - 1);
      return [place[0] + heading[2] * Math.sin(t * 3) * sway, place[1] - fall * t, place[2] - heading[0] * Math.sin(t * 3) * sway];
    });
    const phase = draw(vine, 5);
    const limb: Limb = { points, radii: points.map(() => VINE_RADIUS), order: 2, phase, parentRadius: 0 };
    limbs.push(limb);
    const sprays = Math.round(fall * HANGING_SPRAYS * lerp(0.4, 1.5, draw(vine, 6)));
    for (let spray = 0; spray < sprays; spray += 1) {
      const angle = draw(vine, spray, 7) * TAU;
      const { place: foot } = sampleLimb(limb, lerp(0.08, 1, (spray + 0.5) / sprays));
      const out: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
      const size = shape.leafSize * HANGING_SIZE * lerp(0.7, 1.3, draw(vine, spray, 8));
      cards.push(hangingSpray({ foot, out, side: normalize(cross(out, [0, 1, 0])), size, clump: along(foot, out, -0.1), phase: fract(phase + spray * 0.02) }, 1.3));
    }
  }
  return { limbs, cards };
}

/** Strips of moss on each metre of bough at full growth, their width in metres, and the light they get. */
const MOSS_STRIPS = 2.6;
const MOSS_WIDTH = 0.72;
const MOSS_LIT = 0.8;

/** Curtains of gray moss: uneven strips side by side below the boughs. */
function hangMoss(draw: Draw, shape: TreeShape, boughs: readonly Limb[]): LeafCard[] {
  return boughs.flatMap((bough, index) => {
    // Some boughs are laden, others nearly free.
    const laden = draw(index, 1) ** 0.7;
    const count = Math.round(limbLength(bough) * MOSS_STRIPS * shape.moss * laden * (bough.order === 1 ? 1 : 0.6));
    return Array.from({ length: count }, (_, strip): LeafCard => {
      const { place, heading } = sampleLimb(bough, lerp(0.12, 1, (strip + draw(index, strip, 2)) / count));
      const wave = 0.5 + 0.5 * Math.sin(strip * 0.9 + draw(index, 3) * TAU);
      const wanted = shape.mossLength * shape.height * lerp(0.2, 1, wave * 0.5 + draw(index, strip, 4) ** 2 * 0.5) * lerp(0.55, 1, laden);
      const size = Math.min(wanted, Math.max(0.2, place[1] - VINE_CLEAR));
      const turn = (draw(index, strip, 5) - 0.5) * 1.5;
      const flat = normalize([heading[0] * Math.cos(turn) - heading[2] * Math.sin(turn), 0, heading[0] * Math.sin(turn) + heading[2] * Math.cos(turn) + 1e-3]);
      const lean = (draw(index, strip, 6) - 0.5) * 0.12;
      return {
        foot: along(place, [0, 1, 0], 0.03),
        axis: normalize([flat[0] * lean, -1, flat[2] * lean]),
        side: flat,
        size,
        width: Math.min(size * 0.8, MOSS_WIDTH * lerp(0.6, 1.4, draw(index, strip, 7))),
        droop: 0,
        clump: place,
        phase: fract(bough.phase + strip * 0.07),
        rank: draw(index, strip, 8),
        rows: 2,
        fold: 0.12,
        lit: MOSS_LIT * lerp(0.7, 1.1, draw(index, strip, 9)),
        moss: true
      };
    });
  });
}

/** What grows on a tree without being part of it. A shape without climbers, vines and moss gets nothing. */
export function growClimbers({ palm }: TreeSpecies, shape: TreeShape, { limbs }: TreeSkeleton, seed: number): Climbers {
  const [trunk] = limbs;
  const boughs = palm === true ? [] : limbs.filter(({ order, points }) => order === 1 && points[0][1] > shape.height * 0.25);
  const onTrunk = climbTrunk((...keys) => hashUnit(seed, 970, ...keys), { ...shape, climbers: clamp(shape.climbers) }, trunk);
  const hanging = hangVines((...keys) => hashUnit(seed, 980, ...keys), shape, boughs);
  const laden = palm === true || shape.moss <= 0 ? [] : limbs.filter(({ order, points }) => (order === 1 || order === 2) && points[0][1] > shape.height * 0.15);
  const moss = hangMoss((...keys) => hashUnit(seed, 990, ...keys), shape, laden);
  return { limbs: [...onTrunk.limbs, ...hanging.limbs], cards: [...onTrunk.cards, ...hanging.cards, ...moss] };
}
