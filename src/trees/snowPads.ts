import { acrossAxes, add, along, clamp, cross, lerp, normalize, scale, smoothstep, type Vec3 } from '../core/math';
import type { MeshWriter } from '../core/mesh';
import { hashUnit } from '../core/random';
import { growLeafMasses, type LeafMass } from './leafMasses';
import { limbLength, sampleLimb, type TreeSkeleton } from './TreeSkeleton';
import type { TreeShape } from './TreeShape';

/** Steps across the pictures from a spray of leaves to a pad of snow, which has none. */
export const SNOW_PICTURE = 4;

/** A load of snow on one bough: a domed sheet that hangs over the bough's end and sides. */
export interface SnowPad {
  readonly spine: readonly Vec3[];
  /** Level direction across the bough at each point of the spine. */
  readonly sides: readonly Vec3[];
  readonly half: number;
  readonly thickness: number;
  readonly phase: number;
  readonly own: number;
}

/** Points of a spine before a level of detail thins them. */
const SPINE = 7;
/** Rows along and columns across a pad at each level of detail. */
const PIECES = [[6, 6], [4, 5], [2, 3], [2, 2]] as const;
/** Shares of a bough: where its load begins, its half width, and its height against that. */
const PAD = { from: [0.04, 0.3], past: 0.04, half: 0.48, thickness: 0.34, hang: 0.3 } as const;

/** The same on a cushion of leaves: how far it reaches along and across, how high it lies, its height, and how far its end sinks. */
const CAP = { along: [-0.85, 1.05], half: 0.86, seat: 0.74, thickness: 0.42, sink: 0.55 } as const;

/** Loads that lie over cushions of leaves and hang with their outer ends. */
function capMasses(masses: readonly LeafMass[], { snowLoad, leafDroop }: TreeShape, seed: number): SnowPad[] {
  return masses.flatMap(({ centre, heading, half, phase }, index): SnowPad[] => {
    const draw = (key: number): number => hashUnit(seed, 975, index, key);
    if (draw(1) > 0.15 + 0.75 * snowLoad) {
      return [];
    }
    const across = normalize(cross(heading, [0, 1, 0]));
    const load = lerp(0.65, 1.1, draw(2));
    const shift = (draw(3) - 0.5) * half[2] * 0.4;
    const spine = Array.from({ length: SPINE }, (_, step): Vec3 => {
      const forward = lerp(CAP.along[0], CAP.along[1], step / (SPINE - 1)) * load;
      const dome = Math.sqrt(Math.max(0, 1 - forward * forward * 0.75)) * CAP.seat;
      const sink = Math.max(0, forward) ** 2 * (CAP.sink * half[1] + Math.max(0, leafDroop) * half[0] * 0.35);
      return add(add(add(centre, scale(heading, forward * half[0])), scale(across, shift)), [0, dome * half[1] - sink, 0]);
    });
    return [{ spine, sides: spine.map(() => across), half: half[2] * CAP.half * load, thickness: half[1] * CAP.thickness, phase, own: draw(4) }];
  });
}

/** Pads for every main bough; `snowLoad` is how much of them lies under snow. */
export function growSnowPads(skeleton: TreeSkeleton, shape: TreeShape, seed: number): SnowPad[] {
  if (shape.snowLoad <= 0) {
    return [];
  }
  if (shape.massing > 0) {
    return capMasses(growLeafMasses(skeleton, shape, seed), shape, seed);
  }
  return skeleton.bearers.flatMap(({ limb }, index): SnowPad[] => {
    const draw = (key: number): number => hashUnit(seed, 970, index, key);
    if (limb.order !== 1 || draw(1) > 0.35 + shape.snowLoad) {
      return [];
    }
    const reach = limbLength(limb);
    const from = lerp(PAD.from[0], PAD.from[1], draw(2));
    const load = lerp(0.7, 1.2, draw(3)) * lerp(0.6, 1, shape.snowLoad);
    const half = Math.max(reach * PAD.half, shape.leafSize * 0.3) * load;
    const thickness = Math.min(half * PAD.thickness, 0.34);
    const spine: Vec3[] = [];
    const sides: Vec3[] = [];
    for (let step = 0; step < SPINE; step += 1) {
      const share = step / (SPINE - 1);
      const { place, heading } = sampleLimb(limb, Math.min(1, lerp(from, 1, share)));
      const level = cross(heading, [0.001, 1, 0]);
      sides.push(normalize(level));
      // Past the wood the load follows the sprays down.
      const past = smoothstep(0.7, 1, share);
      spine.push(add(along(place, heading, reach * PAD.past * past), [0, -shape.leafDroop * shape.leafSize * 0.25 * past, 0]));
    }
    return [{ spine, sides, half, thickness, phase: limb.phase, own: draw(4) }];
  });
}

export const padCentre = ({ spine, thickness }: SnowPad): Vec3 => add(spine[SPINE >> 1], [0, thickness * 2, 0]);

export function writeSnowPad(writer: MeshWriter, pad: SnowPad, detail: number, light: number, shape: TreeShape): void {
  const { spine, sides, half, thickness, phase, own } = pad;
  const [rows, columns] = PIECES[Math.min(PIECES.length - 1, detail)];
  const start = writer.count;
  for (let row = 0; row <= rows; row += 1) {
    const t = row / rows;
    const at = t * (SPINE - 1);
    const index = Math.min(SPINE - 2, Math.floor(at));
    const [low, high] = [spine[index], spine[index + 1]];
    const middle: Vec3 = [0, 1, 2].map((axis) => lerp(low[axis], high[axis], at - index)) as unknown as Vec3;
    const side = sides[Math.round(at)];
    // Widest over the outer half, round at both ends.
    const width = half * Math.sqrt(clamp(1 - (t * 1.75 - 1.05) ** 2 * 0.9)) + half * 0.12;
    const crest = thickness * Math.sqrt(clamp(1 - (t * 2 - 1) ** 6));
    const front = smoothstep(0.72, 1, t) * thickness * 1.5;
    const [, up] = acrossAxes(normalize([high[0] - low[0], high[1] - low[1], high[2] - low[2]]));
    for (let column = 0; column <= columns; column += 1) {
      const s = (column / columns) * 2 - 1;
      const lump = 1 + (hashUnit(Math.round(own * 65536), row, column) - 0.5) * 0.35;
      // Flat on top with a round shoulder, not a roof with a ridge.
      const rise = crest * (1 - s ** 4) * lump - s ** 4 * width * PAD.hang - front;
      const place = add(add(middle, scale(side, s * width * lump)), [0, rise + thickness * 0.35, 0]);
      const out = normalize(add(add(scale(side, s ** 3 * 1.2 + s * 0.5), [0, 1, 0]), scale(up, 0.1)));
      writer.positions.push(...place);
      writer.normals.push(...out);
      writer.uvs.push(SNOW_PICTURE + s * 0.5 + 0.5, t);
      writer.colors.push(light, own, own);
      const lift = clamp(place[1] / Math.max(0.01, shape.height));
      writer.motion.push(lift ** 1.8, lift * lerp(0.75, 1.1, t), phase, 0);
    }
  }
  const ring = columns + 1;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const a = start + row * ring + column;
      writer.indices.push(a, a + 1, a + ring, a + 1, a + ring + 1, a + ring);
    }
  }
}
