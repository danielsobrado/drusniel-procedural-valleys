import type { ValleyTerrain } from './ValleyTerrain';

/** Metres the hills reach beyond the valley. */
export const HILL_REACH = 420;

/** Height of the hills outside a valley, which go on from its own ground. */
export function hillHeight(terrain: ValleyTerrain, x: number, z: number): number {
  const { size, length = size, relief } = terrain.land;
  const outside = Math.hypot(Math.max(0, Math.abs(x) - size / 2), Math.max(0, Math.abs(z) - length / 2));
  return terrain.height(x, z) + (outside / HILL_REACH) ** 1.5 * relief * 1.6;
}
