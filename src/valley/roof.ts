import { smoothstep } from '../core/math';
import { gradientNoise } from '../core/noise';
import type { ValleyRecipe } from './ValleyRecipe';

/** Halves of the land the rock reaches beyond its middle; there it has come down to the floor. */
export const ROOF_REACH = 1.75;

/** Height of a cavern's rock over a place: a vault with hanging masses that comes down to the floor all round. */
export function roofHeight({ land: { size, length = size, roof = 0 }, seed }: Pick<ValleyRecipe, 'land' | 'seed'>, x: number, z: number): number {
  const out = Math.max(Math.abs(x) / (size / 2), Math.abs(z) / (length / 2));
  const [u, v] = [x + seed * 3.1, z - seed * 5.7];
  const vault = roof * (1 - 0.34 * smoothstep(0.3, 1.1, out)) - (roof * 0.7 + 14) * smoothstep(1.05, ROOF_REACH - 0.08, out);
  const swells = (gradientNoise(u * 0.031, v * 0.031) - 0.5) * roof * 0.5 + (gradientNoise(u * 0.12, v * 0.12) - 0.5) * roof * 0.16;
  const hanging = smoothstep(0.58, 0.8, gradientNoise(u * 0.074 + 9, v * 0.074)) * roof * 0.42;
  return vault + swells * (1 - smoothstep(1.1, 1.6, out)) - hanging;
}
