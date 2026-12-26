import { gradientNoise } from '../core/noise';
import { clamp, lerp, smoothstep } from '../core/math';
import type { BladeSettings } from './BladeSettings';

/**
 * Where stems gather into plants and where they thin to gaps, in world metres.
 * A core octave sets the plants and a wider one groups them into drifts. The
 * shader reads the same numbers.
 */
export const TUFT_FIELD = {
  core: { meters: 0.55, offset: [31.7, 11.3] },
  cluster: { meters: 1.45, offset: [5.9, 47.1] },
  lean: { meters: 2.6, offset: [71.3, 2.9], turns: 1.5 },
  coreWeight: 0.6,
  occupancy: [0.3, 0.78],
  crown: [0.2, 0.86],
  shoulderRise: [0.16, 0.54],
  shoulderFall: [0.62, 0.96],
  gap: [0.12, 0.42],
  tall: [0.25, 0.9],
  /** Share of the tuft weight that a tall patch gives up. */
  tallRelief: 0.6
} as const;

/** 0 between plants, 1 in the heart of a tuft. */
export function tuftOccupancy(x: number, z: number): number {
  const { core, cluster, coreWeight, occupancy } = TUFT_FIELD;
  const near = gradientNoise(x / core.meters + core.offset[0], z / core.meters + core.offset[1]);
  const wide = gradientNoise(x / cluster.meters + cluster.offset[0], z / cluster.meters + cluster.offset[1]);
  return smoothstep(occupancy[0], occupancy[1], lerp(wide, near, coreWeight));
}

/** Share of the light that a stand of this height keeps from the soil; low grass lets it through. */
export const soilShade = (height: number): number => smoothstep(1.2, 1.6, height) * 0.92;

/** Height of the grass at a place, before single blades differ. */
export function standHeight({ shortHeight, tallHeight, patchMeters, tufts, mounds }: BladeSettings, x: number, z: number): number {
  const { tall, tallRelief, crown } = TUFT_FIELD;
  const occupancy = tuftOccupancy(x, z);
  const swell = smoothstep(tall[0], tall[1], gradientNoise(x / patchMeters, z / patchMeters));
  const weight = tufts * (1 - tallRelief * swell);
  const base = clamp(swell * (1 - weight) + occupancy * weight);
  const grown = clamp(base + (1 - base) * smoothstep(crown[0], crown[1], occupancy) * mounds);
  return lerp(shortHeight * 0.85, tallHeight, grown);
}
