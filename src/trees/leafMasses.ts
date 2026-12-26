import { add, clamp, cross, GOLDEN_ANGLE, lerp, normalize, scale, smoothstep, type Vec3 } from '../core/math';
import { hashUnit } from '../core/random';
import type { LeafCard } from './foliageMesh';
import { limbLength, sampleLimb, type Limb, type TreeSkeleton } from './TreeSkeleton';
import type { TreeShape } from './TreeShape';

/** A cushion of leaves on a bough: a flat dome with an uneven rim, closed below by sprays that lie in its shade. */
export interface LeafMass {
  readonly centre: Vec3;
  /** Level direction of its bough, and half its size along it, up and across. */
  readonly heading: Vec3;
  readonly half: Vec3;
  readonly phase: number;
}

/** Share of the sprays that close a mass from below. */
const BELLY = 0.26;
/** How far sprays start inside the outline, whose rim they then reach past. */
const INSET = 0.62;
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
    masses.push({ centre: add(place, [0, tall * SEAT, 0]), heading: level(heading), half: [half * LONG[0], tall, half * LONG[1]], phase: limb.phase });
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

/** Sprays that lie on their masses like shingles, `wanted` in all, shared out by the size of each. */
export function massCards(masses: readonly LeafMass[], shape: TreeShape, wanted: number, width: number, seed: number): LeafCard[] {
  const areas = masses.map(({ half }) => half[0] * half[2]);
  const whole = areas.reduce((sum, area) => sum + area, 0);
  return masses.flatMap(({ centre, heading, half, phase }, mass) => {
    const count = Math.max(FEWEST, Math.round((wanted * areas[mass]) / whole));
    const across = normalize(cross(heading, [0, 1, 0]));
    const belly = Math.round(count * BELLY);
    return Array.from({ length: count }, (_, index): LeafCard => {
      const draw = (key: number): number => hashUnit(seed, 920, mass, index, key);
      const below = index < belly;
      const share = below ? (index + draw(1)) / belly : (index - belly + draw(1)) / (count - belly);
      const angle = index * GOLDEN_ANGLE + draw(2) * 0.6;
      // Height on the dome from its top to a little below its rim; sprays of the belly lie in a disc.
      const y = below ? -0.35 : lerp(1, -0.25, share);
      const ring = below ? Math.sqrt(share) * 0.6 : Math.sqrt(Math.max(0, 1 - y * y));
      const out = add(scale(heading, Math.cos(angle)), scale(across, Math.sin(angle)));
      const lump = INSET * lerp(0.82, 1.18, draw(3));
      const [forward, aside] = [Math.cos(angle) * ring * lump, Math.sin(angle) * ring * lump];
      // The end of a mass hangs with its bough.
      const sag = Math.max(0, forward) ** 2 * Math.max(0, shape.leafDroop) * half[0] * 0.7;
      const foot = add(add(add(centre, scale(heading, forward * half[0])), scale(across, aside * half[2])), [0, y * half[1] * lump - sag, 0]);
      const down = below ? 0.05 : lerp(0.1, 0.75, smoothstep(0.9, -0.2, y)) + shape.leafDroop * 0.3;
      const axis = normalize(add(out, [0, (draw(4) - 0.5) * 0.7 - down, 0]));
      const side = normalize(add(cross(axis, [0.001, 1, 0]), [0, (draw(5) - 0.5) * lerp(0.35, 1.3, shape.leafTurn), 0]));
      const size = shape.leafSize * lerp(0.75, 1.25, draw(6));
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
        fold: 0.16,
        lit: 1 - shape.massShade * (below ? 0.85 : 0.6 * smoothstep(0.75, -0.25, y))
      };
    });
  });
}

/** Way out of a mass, as if it were one round body: its sprays are lit together. */
export const massNormal = (at: Vec3, centre: Vec3, half: Vec3): Vec3 =>
  normalize([(at[0] - centre[0]) / half[0] ** 2, (at[1] - centre[1]) / half[1] ** 2, (at[2] - centre[2]) / half[2] ** 2]);

