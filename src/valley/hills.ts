import { smoothstep } from '../core/math';
import { gradientNoise } from '../core/noise';
import type { ValleyTerrain } from './ValleyTerrain';

/** Metres the hills reach beyond the valley. */
export const HILL_REACH = 420;

/** Height of the hills outside a valley, which go on from its own ground. */
export function hillHeight(terrain: ValleyTerrain, x: number, z: number): number {
  const { size, length = size, relief } = terrain.land;
  const outside = Math.hypot(Math.max(0, Math.abs(x) - size / 2), Math.max(0, Math.abs(z) - length / 2));
  // Sharp crests one behind the other, so the skyline is more than one round hill.
  const crest = (scale: number, shift: number): number => 1 - Math.abs(gradientNoise(x * scale + shift, z * scale - shift) * 2 - 1) * 1.6;
  const ridges = (crest(0.0062, 13.1) * 0.7 + crest(0.017, 41.7) * 0.3) * smoothstep(35, 230, outside) * (relief * 1.1 + 9);
  return terrain.weathered(terrain.smooth(x, z) + ((outside / HILL_REACH) ** 1.5 * relief * 1.6 + ridges) * terrain.hinterland(x, z), x, z);
}
