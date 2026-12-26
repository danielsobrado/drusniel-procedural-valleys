import {
  acrossAxes,
  add,
  along,
  clamp,
  GOLDEN_ANGLE,
  length,
  lerp,
  mixVec,
  normalize,
  rotateAbout,
  scale,
  smoothstep,
  sub,
  TAU,
  type Vec3
} from '../core/math';
import { hashUnit } from '../core/random';
import type { CrownForm, TreeShape, TreeSpecies } from './TreeShape';

/** A tapering line of wood: trunk, limb or twig. */
export interface Limb {
  readonly points: readonly Vec3[];
  readonly radii: readonly number[];
  /** 0 trunk, 1 limb, 2 twig, 3 hanging shoot. */
  readonly order: number;
  /** Own swing in the wind, 0..1. */
  readonly phase: number;
  /** Radius of the wood it leaves, which hides its foot; 0 on a trunk. */
  readonly parentRadius: number;
}

/** A twig or shoot that carries leaves. */
export interface LeafBearer {
  readonly limb: Limb;
  /** Middle of the leaf mass this twig belongs to. */
  readonly clump: Vec3;
}

export interface TreeSkeleton {
  readonly limbs: readonly Limb[];
  readonly bearers: readonly LeafBearer[];
  readonly crownCentre: Vec3;
  readonly crownRadius: number;
}

/** Crown radius at `u`, from its lowest branch (0) to its top (1). */
const CROWN_PROFILES: Readonly<Record<CrownForm, (u: number) => number>> = {
  round: (u) => Math.sqrt(Math.max(0, 1 - (u * 1.7 - 0.7) ** 2)) * 0.96 + 0.04,
  oval: (u) => Math.max(0, Math.sin(Math.PI * (0.14 + 0.84 * u))) ** 0.75,
  cone: (u) => (1 - u) ** 0.86 * lerp(0.86, 1, smoothstep(0, 0.12, u)) + 0.02,
  tiered: (u) => (1 - u) ** 0.7 * 0.96 + 0.03,
  column: (u) => Math.max(0, Math.sin(Math.PI * (0.2 + 0.79 * u))) ** 0.6,
  umbrella: (u) => lerp(0.62, 1, smoothstep(0, 0.6, u)) * Math.sqrt(Math.max(0, 1 - (u * 0.94) ** 5)),
  vase: (u) => lerp(0.45, 1, smoothstep(0, 0.62, u)) * Math.sqrt(Math.max(0, 1 - (u * 0.96) ** 4)),
  dome: (u) => Math.sqrt(Math.max(0, 1 - (u * 0.97) ** 2))
};

export const crownRadiusAt = (form: CrownForm, u: number): number => CROWN_PROFILES[form](clamp(u));

const RADIANS = Math.PI / 180;

/** Random numbers named by what they decide, so one slider never reshuffles the rest. */
type Draw = (...keys: readonly number[]) => number;

interface Growth {
  readonly start: Vec3;
  readonly direction: Vec3;
  readonly length: number;
  readonly radius: number;
  readonly tip: number;
  readonly segments: number;
  readonly order: number;
  readonly parentRadius: number;
  /** Turn towards the sky (or the ground, below 0) over the whole length. */
  readonly rise: number;
  readonly wander: number;
  readonly crook?: number;
  readonly keys: readonly number[];
}

/** Turn of a full bend in one segment, and how far the next segment is along it, in radians. */
const CROOK = 0.42;
const CROOK_STEP = 1.45;

function growLimb(draw: Draw, { start, direction, length: reach, radius, tip, segments, order, parentRadius, rise, wander, crook = 0, keys }: Growth): Limb {
  const points: Vec3[] = [start];
  const radii = [radius];
  let heading = normalize(direction);
  let place = start;
  for (let segment = 1; segment <= segments; segment += 1) {
    const [side, up] = acrossAxes(heading);
    const turn = wander / Math.sqrt(segments);
    const bend = crook === 0 ? 0 : crook * CROOK * Math.sin(segment * CROOK_STEP + draw(...keys, 8) * TAU);
    heading = normalize(
      add(
        add(heading, scale(side, (draw(...keys, segment, 1) - 0.5) * turn * 2 + bend)),
        add(scale(up, (draw(...keys, segment, 2) - 0.5) * turn * 2), [0, rise / segments, 0])
      )
    );
    place = along(place, heading, reach / segments);
    points.push(place);
    radii.push(lerp(radius, tip, (segment / segments) ** 0.8));
  }
  return { points, radii, order, phase: draw(...keys, 9), parentRadius };
}

/** Place, direction and radius at a share of a limb's length. */
function sampleLimb({ points, radii }: Limb, t: number): { place: Vec3; heading: Vec3; radius: number } {
  const step = clamp(t) * (points.length - 1);
  const index = Math.min(points.length - 2, Math.floor(step));
  return {
    place: mixVec(points[index], points[index + 1], step - index),
    heading: normalize(sub(points[index + 1], points[index])),
    radius: lerp(radii[index], radii[index + 1], step - index)
  };
}

const FOOT_DEPTH = 0.12;

/** The trunk, curved by a sweep that returns to upright, and its kinks. */
function growTrunk(draw: Draw, shape: TreeShape, stem: number): Limb {
  const { height, trunkRadius, stems, sweep, gnarl, forks, forkHeight, crownWidth } = shape;
  const turn = stem * GOLDEN_ANGLE + draw(1, stem) * TAU;
  const alone = stems <= 1;
  const tall = height * (alone ? 1 : 0.78 + 0.22 * draw(2, stem));
  const top = forks > 1 ? tall * forkHeight : tall;
  const spread = alone ? 0 : crownWidth * height * 0.55;
  const segments = Math.max(5, Math.round(6 + top * 0.55));
  const points: Vec3[] = [];
  const radii: number[] = [];
  for (let index = 0; index <= segments; index += 1) {
    const t = index / segments;
    const share = (t * top) / tall;
    const bow = Math.sin(share * Math.PI * 0.95) * sweep * height * 0.09;
    // Never more than a share of the ring spacing, or a stout trunk folds into itself.
    const kink = gnarl * Math.min(trunkRadius * 1.1, (top / segments) * 0.36) * Math.min(1, t * 4);
    const out = spread * t ** 1.25 + (alone ? 0 : trunkRadius * 2.2 * Math.sqrt(stem + 0.5));
    points.push([
      Math.cos(turn) * (bow + out) + (draw(3, stem, index) - 0.5) * 2 * kink,
      t * top - (index === 0 ? FOOT_DEPTH * Math.min(1, height) : 0),
      Math.sin(turn) * (bow + out) + (draw(4, stem, index) - 0.5) * 2 * kink
    ]);
    radii.push(trunkRadius * Math.max(0.05, (1 - share) ** 0.85));
  }
  return { points, radii, order: 0, phase: draw(5, stem), parentRadius: 0 };
}

/** Leaders that take over where the trunk divides. */
function growLeaders(draw: Draw, shape: TreeShape, trunk: Limb): Limb[] {
  const { height, forks, forkHeight, crownWidth, gnarl } = shape;
  const count = Math.round(forks);
  if (count <= 1) {
    return [];
  }
  const { place, heading, radius } = sampleLimb(trunk, 0.985);
  const rest = height * (1 - forkHeight);
  const start = draw(20) * TAU;
  return Array.from({ length: count }, (_, index) => {
    const angle = start + (index / count) * TAU + (draw(21, index) - 0.5) * 0.7;
    const open = clamp((crownWidth * height * 0.62) / rest, 0.18, 1.25) * (0.7 + 0.5 * draw(22, index));
    const direction = normalize(add(heading, [Math.cos(angle) * open, 0, Math.sin(angle) * open]));
    return growLimb(draw, {
      start: along(place, direction, -radius * 0.3),
      direction,
      length: rest * (0.84 + 0.16 * draw(23, index)) * Math.sqrt(1 + open * open * 0.35),
      radius: radius * lerp(0.86, 0.66, clamp((count - 1) / 4)),
      tip: radius * 0.07,
      segments: Math.max(5, Math.round(5 + rest * 0.5)),
      order: 0,
      parentRadius: radius * 0.8,
      rise: 0.55,
      wander: 0.12 + gnarl * 0.32,
      crook: shape.crook * 0.6,
      keys: [24, index]
    });
  });
}

/** Jitter of a bough within its storey. */
const STOREY_SPREAD = 0.3;
/** Share of the crown's height below the first storey. */
const FIRST_STOREY = 0.22;

/** Share of the crown's height where a bough starts, drawn towards its storey. The last storey closes the top. */
function storeyShare(share: number, tiers: number, chance: number): number {
  const count = Math.round(tiers);
  if (count < 1) {
    return share;
  }
  const storey = Math.min(count - 1, Math.floor(share * count));
  return clamp(lerp(FIRST_STOREY, 1, storey / Math.max(1, count - 1)) + ((chance - 0.5) * STOREY_SPREAD) / count);
}

/** Point the outer end of a limb is allowed to reach. */
function branchLength(shape: TreeShape, form: CrownForm, place: Vec3, angle: number, lean: number): number {
  const base = shape.crownBase * shape.height;
  const u = clamp((place[1] + Math.cos(angle) * shape.crownWidth * shape.height * 0.35 - base) / Math.max(0.01, shape.height - base));
  const wanted = crownRadiusAt(form, u) * shape.crownWidth * shape.height * lean;
  // Leaders already stand off the axis; what is left is the branch's own.
  const used = Math.hypot(place[0], place[2]) * 0.7;
  return Math.max(wanted * 0.28, wanted - used) / Math.max(0.42, Math.sin(angle));
}

function growCrown(draw: Draw, species: TreeSpecies, shape: TreeShape, axes: readonly Limb[]): { limbs: Limb[]; bearers: LeafBearer[] } {
  const limbs: Limb[] = [];
  const bearers: LeafBearer[] = [];
  const base = shape.crownBase * shape.height;
  const heavySide = draw(30) * TAU;
  const perAxis = Math.max(1, Math.round(shape.branches / axes.length));
  axes.forEach((axis, axisIndex) => {
    const low = axis.points[0][1];
    const high = axis.points[axis.points.length - 1][1];
    const from = clamp((base - low) / Math.max(0.01, high - low), 0, 0.92);
    const turn = draw(31, axisIndex) * TAU;
    for (let index = 0; index < perAxis; index += 1) {
      const keys = [40, axisIndex, index];
      const { whorl } = species;
      const share = whorl === undefined
        ? storeyShare((index + 0.5 * draw(...keys, 1)) / perAxis, shape.tiers, draw(...keys, 6))
        : (Math.floor(index / whorl) + 0.22 * draw(...keys, 1)) / Math.ceil(perAxis / whorl);
      const t = lerp(from, 0.985, share);
      const { place, heading, radius } = sampleLimb(axis, t);
      const azimuth = whorl === undefined
        ? turn + index * GOLDEN_ANGLE + (draw(...keys, 2) - 0.5) * 0.7
        : turn + ((index % whorl) / whorl) * TAU + Math.floor(index / whorl) * 0.9 + (draw(...keys, 2) - 0.5) * 0.4;
      const angle = lerp(shape.branchAngle, shape.topAngle, share) * RADIANS * (0.88 + 0.24 * draw(...keys, 3));
      const [side] = acrossAxes(heading);
      const outward = rotateAbout(rotateAbout(heading, side, angle), heading, azimuth);
      const lean = 1 + shape.lopsided * Math.cos(Math.atan2(outward[2], outward[0]) - heavySide) * 0.7;
      const reach = branchLength(shape, species.form, place, angle, lean) * (0.8 + 0.32 * draw(...keys, 4));
      const thickness = Math.min(radius * 0.72, 0.012 * shape.height ** 0.4 + reach * 0.021);
      const limb = growLimb(draw, {
        start: place,
        direction: outward,
        length: reach,
        radius: thickness,
        tip: thickness * 0.2,
        segments: Math.max(3, Math.min(8, Math.round(3 + reach * 1.1))),
        order: 1,
        parentRadius: radius,
        rise: shape.rise * 1.7,
        wander: 0.1 + shape.gnarl * 0.5,
        crook: shape.crook,
        keys: [...keys, 5]
      });
      limbs.push(limb);
      growTwigs(draw, species, shape, limb, reach, keys, limbs, bearers);
    }
  });
  return { limbs, bearers };
}

/** What is left of the boughs that a trunk has outgrown: crooked, bare and shorter towards the ground. */
function growDeadwood(draw: Draw, shape: TreeShape, trunk: Limb): Limb[] {
  const top = trunk.points[trunk.points.length - 1][1];
  const base = clamp((shape.crownBase * shape.height) / top, 0, 1);
  return Array.from({ length: Math.round(shape.deadwood) }, (_, index) => {
    const keys = [80, index];
    const share = Math.sqrt((index + draw(...keys, 1)) / shape.deadwood);
    const { place, radius } = sampleLimb(trunk, base * lerp(0.42, 1.08, share));
    const turn = index * GOLDEN_ANGLE + draw(...keys, 2);
    const reach = shape.crownWidth * shape.height * lerp(0.18, 0.75, share) * (0.45 + 0.75 * draw(...keys, 3));
    const thickness = Math.min(radius * 0.2, 0.012 + reach * 0.014);
    const bough = growLimb(draw, {
      start: place,
      direction: [Math.cos(turn), 0.1 + 0.35 * (draw(...keys, 4) - 0.5), Math.sin(turn)],
      length: reach,
      radius: thickness,
      tip: thickness * 0.2,
      segments: 5,
      order: 1,
      parentRadius: radius,
      rise: -0.35,
      wander: 0.5,
      keys: [...keys, 5]
    });
    const twigs = Array.from({ length: 5 }, (_unused, twig) => {
      const t = lerp(0.3, 0.92, (twig + draw(...keys, 6, twig)) / 5);
      const foot = sampleLimb(bough, t);
      const [side, up] = acrossAxes(foot.heading);
      const out = add(scale(side, twig % 2 === 0 ? 0.9 : -0.9), scale(up, draw(...keys, 7, twig) - 0.5));
      return growLimb(draw, {
        start: foot.place, direction: add(foot.heading, out), length: reach * 0.36 * (1.1 - t * 0.5), radius: foot.radius * 0.6, tip: foot.radius * 0.15, segments: 3, order: 2, parentRadius: foot.radius,
        rise: -0.2, wander: 0.55, keys: [...keys, 8, twig]
      });
    });
    return [bough, ...twigs];
  }).flat();
}

function growTwigs(
  draw: Draw,
  species: TreeSpecies,
  shape: TreeShape,
  limb: Limb,
  reach: number,
  keys: readonly number[],
  limbs: Limb[],
  bearers: LeafBearer[]
): void {
  const clump = sampleLimb(limb, 0.72).place;
  const flat = species.whorl !== undefined;
  const carriers: Limb[] = [limb];
  const count = Math.round(shape.twigs);
  for (let index = 0; index < count; index += 1) {
    const own = [...keys, 60, index];
    const t = lerp(flat ? 0.16 : 0.26, 0.97, (index + 0.4 * draw(...own, 1)) / count);
    const { place, heading, radius } = sampleLimb(limb, t);
    const sideways = index % 2 === 0 ? 1 : -1;
    const [across, up] = acrossAxes(heading);
    // Conifer twigs lie in the plane of their branch, others go round it.
    const around = flat ? (sideways > 0 ? 0 : Math.PI) + (draw(...own, 2) - 0.5) * 0.35 : index * GOLDEN_ANGLE + draw(...own, 2);
    const outward = add(scale(across, Math.cos(around)), scale(up, Math.sin(around) * (flat ? 1 : 0.8 * (1 - shape.plates))));
    const open = lerp(1.05, 0.55, t) * (0.8 + 0.4 * draw(...own, 3));
    const twig = growLimb(draw, {
      start: place,
      direction: normalize(add(scale(heading, Math.cos(open)), scale(outward, Math.sin(open)))),
      length: Math.max(shape.leafSize * 0.5, reach * shape.twigLength * lerp(1.1, 0.5, t) * (0.75 + 0.5 * draw(...own, 4))),
      radius: radius * 0.55,
      tip: radius * 0.16,
      segments: shape.crook > 0 ? 4 : 3,
      order: 2,
      parentRadius: radius,
      rise: shape.rise * 0.9,
      wander: 0.12 + shape.gnarl * 0.35,
      crook: shape.crook * 0.7,
      keys: [...own, 5]
    });
    limbs.push(twig);
    carriers.push(twig);
  }
  for (const [index, carrier] of carriers.entries()) {
    bearers.push({ limb: carrier, clump });
    if (shape.weep > 0) {
      growShoots(draw, shape, carrier, [...keys, 70, index], limbs, bearers);
    }
  }
}

/** Shoots on each twig that weeps. */
const SHOOTS = 4;

/** Shoots that fall from a twig in a curtain, never through the ground. */
function growShoots(draw: Draw, shape: TreeShape, carrier: Limb, keys: readonly number[], limbs: Limb[], bearers: LeafBearer[]): void {
  for (let index = 0; index < SHOOTS; index += 1) {
    const { place, heading, radius } = sampleLimb(carrier, 0.34 + (0.64 * index) / (SHOOTS - 1));
    const fall = Math.min(shape.weep * shape.height * (0.55 + 0.7 * draw(...keys, index, 1)), place[1] - 0.12 * shape.height);
    if (fall < shape.leafSize * 0.6) {
      continue;
    }
    const points = Array.from({ length: 6 }, (_, step): Vec3 => {
      const t = step / 5;
      const out = Math.sin(t * Math.PI * 0.5) * shape.leafSize * 0.75;
      return [
        place[0] + heading[0] * out + (draw(...keys, index, step, 2) - 0.5) * 0.12 * t,
        place[1] - fall * t ** 1.35,
        place[2] + heading[2] * out + (draw(...keys, index, step, 3) - 0.5) * 0.12 * t
      ];
    });
    const shoot: Limb = {
      points,
      radii: points.map((_, step) => radius * 0.2 * (1 - step * 0.14)),
      order: 3,
      phase: draw(...keys, index, 4),
      parentRadius: radius
    };
    limbs.push(shoot);
    bearers.push({ limb: shoot, clump: mixVec(points[0], points[5], 0.4) });
  }
}

export const limbLength = ({ points }: Limb): number =>
  points.slice(1).reduce((sum, point, index) => sum + length(sub(point, points[index])), 0);

export { sampleLimb };

/** Grow all the wood of a tree. The same species, shape and seed always agree. */
export function growSkeleton(species: TreeSpecies, shape: TreeShape, seed: number): TreeSkeleton {
  const draw: Draw = (...keys) => hashUnit(seed, ...keys);
  const trunks = Array.from({ length: Math.max(1, Math.round(shape.stems)) }, (_, stem) => growTrunk(draw, shape, stem));
  const leaders = trunks.length === 1 ? growLeaders(draw, shape, trunks[0]) : [];
  const axes = leaders.length > 0 ? leaders : trunks;
  if (species.palm === true) {
    const bud = trunks[0].points[trunks[0].points.length - 1];
    return { limbs: trunks, bearers: [], crownCentre: bud, crownRadius: shape.crownWidth * shape.height };
  }
  const { limbs, bearers } = growCrown(draw, species, shape, axes);
  // A leader's own tip carries leaves too, or the crown would end in bare spikes.
  const tips = axes.map((axis): LeafBearer => {
    const points = [0.8, 0.87, 0.94, 1].map((t) => sampleLimb(axis, t).place);
    return { limb: { ...axis, points, radii: [0, 0, 0, 0], order: 2 }, clump: points[1] };
  });
  const dead = shape.deadwood > 0 ? growDeadwood(draw, shape, trunks[0]) : [];
  return fitHeight([...trunks, ...leaders, ...limbs, ...dead], [...bearers, ...tips], shape, draw(90) * TAU);
}

/** Curved limbs overshoot by an amount only known once grown; shrink the tree to its height. */
function fitHeight(limbs: readonly Limb[], bearers: readonly LeafBearer[], shape: TreeShape, leanTowards: number): TreeSkeleton {
  const heights = bearers.flatMap(({ limb }) => limb.points.map((point) => point[1]));
  const grown = Math.max(...limbs.flatMap(({ points }) => points.map((point) => point[1])));
  const size = clamp(shape.height / (grown + shape.leafSize * 0.6), 0.4, 1.25);
  const lean = [Math.cos(leanTowards) * shape.lean, Math.sin(leanTowards) * shape.lean];
  const settle = ([x, y, z]: Vec3): Vec3 => [(x + lean[0] * y) * size, y * size, (z + lean[1] * y) * size];
  const resized = new Map<Limb, Limb>();
  const resize = (limb: Limb): Limb => {
    const known = resized.get(limb);
    if (known !== undefined) {
      return known;
    }
    const next = { ...limb, points: limb.points.map(settle) };
    resized.set(limb, next);
    return next;
  };
  const low = Math.min(...heights) * size;
  const reach = Math.max(...bearers.flatMap(({ limb }) => limb.points.map((point) => Math.hypot(point[0], point[2])))) * size;
  return {
    limbs: limbs.map(resize),
    bearers: bearers.map(({ limb, clump }) => ({ limb: resize(limb), clump: settle(clump) })),
    crownCentre: [lean[0] * lerp(low, shape.height, 0.45), lerp(low, shape.height, 0.45), lean[1] * lerp(low, shape.height, 0.45)],
    crownRadius: Math.max(reach, (shape.height - low) * 0.5)
  };
}
