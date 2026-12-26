import { add, clamp, cross, GOLDEN_ANGLE, lerp, normalize, rotateAbout, scale, smoothstep, TAU, type Vec3 } from '../core/math';
import { hashUnit } from '../core/random';
import type { LeafCard } from './foliageMesh';
import { limbLength, sampleLimb, type Limb, type TreeSkeleton } from './TreeSkeleton';
import type { TreeShape } from './TreeShape';

/** A cushion of leaves on a bough: close in the middle, and loose towards its rim. */
export interface LeafMass {
  /** The wood that carries it. */
  readonly limb: Limb;
  readonly centre: Vec3;
  /** Level direction of its bough, and half its size along it, up and across. */
  readonly heading: Vec3;
  readonly half: Vec3;
  readonly phase: number;
}

/** How far from the middle sprays start, against the outline, which their tips then reach past one by one. */
const START = [0.12, 0.95] as const;
/** Height below its middle where a mass ends, against its half height. */
const LOWEST = -0.7;
/** Masses are longer along their bough than across. */
const LONG = [1.2, 0.92] as const;
/** Height of a mass's middle above the wood, against its own. */
const SEAT = 0.3;
/** Room between masses on a bough, against their half width. */
const SPACING = 1.15;
/** Sprays of the smallest mass. */
const FEWEST = 5;

const level = ([x, , z]: Vec3): Vec3 => normalize([x, 0, z + 1e-4]);

/** Masses at the outer end of each bough and on its twigs, as many as its length has room for. */
export function growLeafMasses({ bearers, crownRadius }: TreeSkeleton, shape: TreeShape, seed: number): LeafMass[] {
  if (shape.massing <= 0) {
    return [];
  }
  const wide = shape.massSize * Math.min(crownRadius, shape.crownWidth * shape.height * 1.2);
  const masses: LeafMass[] = [];
  const put = (limb: Limb, t: number, size: number, key: number): void => {
    const draw = (...keys: readonly number[]): number => hashUnit(seed, 910, key, ...keys);
    const { place, heading } = sampleLimb(limb, t);
    const half = wide * size * lerp(0.72, 1.2, draw(1));
    const tall = half * shape.massHeight * lerp(0.8, 1.2, draw(2));
    masses.push({ limb, centre: add(place, [0, tall * SEAT, 0]), heading: level(heading), half: [half * LONG[0], tall, half * LONG[1]], phase: limb.phase });
  };
  let bough: { limb: Limb; twigs: Limb[]; key: number } | null = null;
  const furnish = (): void => {
    if (bough === null) {
      return;
    }
    const { limb, twigs, key } = bough;
    const reach = limbLength(limb);
    // A short bough near the top carries less.
    const size = clamp(reach / (wide * 1.6), 0.45, 1);
    const count = Math.max(1, Math.min(twigs.length + 1, Math.round(reach / (wide * size * SPACING))));
    put(limb, 0.88, size, key);
    for (let index = 1; index < count; index += 1) {
      const twig = twigs[Math.floor(((index - 0.5) / Math.max(1, count - 1)) * twigs.length)];
      put(twig, 0.62, size * 0.9, key + index);
    }
  };
  bearers.forEach(({ limb }, index) => {
    if (limb.order === 1) {
      furnish();
      bough = { limb, twigs: [], key: index * 16 };
    } else if (limb.order === 2 && limb.radii[0] > 0) {
      bough?.twigs.push(limb);
    } else if (limb.order === 2) {
      put(limb, 0.6, 0.8, index * 16);
    }
  });
  furnish();
  return masses;
}

/** Twigs that bear neither a mass nor sprays of their own, and are left out. */
export function hiddenTwigs({ bearers }: TreeSkeleton, { massing }: TreeShape, masses: readonly LeafMass[]): ReadonlySet<Limb> {
  const carriers = new Set(masses.map(({ limb }) => limb));
  return new Set(bearers.flatMap(({ limb }) => (massing > 0 && limb.order === 2 && limb.phase < massing && !carriers.has(limb) ? [limb] : [])));
}

/** Sprays that fan out of their masses, `wanted` in all, shared out by the size of each. */
export function massCards(masses: readonly LeafMass[], shape: TreeShape, wanted: number, width: number, seed: number): LeafCard[] {
  const areas = masses.map(({ half }) => half[0] * half[2]);
  const whole = areas.reduce((sum, area) => sum + area, 0);
  return masses.flatMap(({ centre, heading, half, phase }, mass) => {
    const count = Math.max(FEWEST, Math.round((wanted * areas[mass]) / whole));
    const across = normalize(cross(heading, [0, 1, 0]));
    // Every mass bulges to other sides.
    const lobes = hashUnit(seed, 921, mass) * TAU;
    return Array.from({ length: count }, (_, index): LeafCard => {
      const draw = (key: number): number => hashUnit(seed, 920, mass, index, key);
      const angle = index * GOLDEN_ANGLE + draw(2) * 0.9;
      const y = lerp(1, LOWEST, (index + draw(1)) / count);
      const ring = Math.sqrt(Math.max(0, 1 - y * y));
      const out = add(scale(heading, Math.cos(angle)), scale(across, Math.sin(angle)));
      const bulge = 1 + 0.22 * Math.sin(angle * 3 + lobes) + 0.12 * Math.sin(angle * 5 - lobes * 2);
      const reach = lerp(START[0], START[1], draw(3)) * bulge;
      const [forward, aside] = [Math.cos(angle) * ring * reach, Math.sin(angle) * ring * reach];
      // The end of a mass hangs with its bough.
      const sag = Math.max(0, forward) ** 2 * Math.max(0, shape.leafDroop) * half[0] * 0.7;
      const foot = add(add(add(centre, scale(heading, forward * half[0])), scale(across, aside * half[2])), [0, y * half[1] * reach - sag, 0]);
      const axis = normalize(add(scale(out, 0.35 + ring), [0, y * 0.45 + (draw(4) - 0.5) * 0.9 - shape.leafDroop * 0.6, 0]));
      // Turned every way about its own axis, a spray is seldom seen from its edge at the same time as its neighbours.
      const side = rotateAbout(normalize(cross(axis, [0.001, 1, 0])), axis, (draw(5) - 0.5) * Math.PI * shape.leafTurn);
      const size = shape.leafSize * lerp(0.7, 1.25, draw(6)) * lerp(1.1, 0.85, reach);
      const height = y * reach;
      return {
        foot,
        axis,
        side,
        size,
        width: size * width,
        droop: shape.leafDroop + 0.15,
        clump: centre,
        half,
        phase: (phase + draw(7) * 0.25) % 1,
        rank: draw(8),
        // Sprays that overlap this much show no bend of their own.
        rows: 1,
        fold: 0,
        lit: 1 - shape.massShade * Math.max(smoothstep(0.35, -0.6, height), 0.5 * smoothstep(0.7, 0.1, reach))
      };
    });
  });
}

/** Way out of a mass, as if it were one round body: its sprays are lit together. */
export const massNormal = (at: Vec3, centre: Vec3, half: Vec3): Vec3 =>
  normalize([(at[0] - centre[0]) / half[0] ** 2, (at[1] - centre[1]) / half[1] ** 2, (at[2] - centre[2]) / half[2] ** 2]);

