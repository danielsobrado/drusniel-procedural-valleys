import { lerp, smoothstep } from '../core/math';
import { gradientNoise } from '../core/noise';

/** Metres of height where broken rock begins and where it is whole; ribs and gullies as turns on a metre and metres of depth, less of them on low land; metres from ledge to ledge, how far these wander, and how much of a step is wall. */
const CRAG = { from: [2.5, 13], high: 34, ribs: [[0.019, 14], [0.043, 12], [0.105, 5], [0.27, 1.6]], ledge: 6.5, wander: 11, wall: 0.55, cut: 0.72 } as const;

/** Sharp crests with round hollows between them, about -0.6 to 0.4. */
const rib = (x: number, z: number): number => 0.4 - Math.abs(gradientNoise(x, z) * 2 - 1) * 1.7;

/** Height of a smooth slope once frost has broken it into ribs, gullies and ledges; `amount` 0 leaves it alone. */
export function broken(height: number, x: number, z: number, amount: number): number {
  const share = amount * smoothstep(CRAG.from[0], CRAG.from[1], height);
  if (share <= 0) {
    return height;
  }
  const size = 0.35 + 0.65 * smoothstep(0, CRAG.high, height);
  const ribbed = CRAG.ribs.reduce((sum, [rate, metres], index) => sum + rib(x * rate + index * 31.7, z * rate - index * 17.3) * metres * size, height);
  const shift = gradientNoise(x * 0.023 + 5.1, z * 0.023) * CRAG.wander + gradientNoise(x * 0.09, z * 0.09 + 8.3) * CRAG.wander * 0.3;
  const step = (ribbed + shift) / CRAG.ledge;
  const ledge = (Math.floor(step) + smoothstep(1 - CRAG.wall, 1, step % 1 < 0 ? (step % 1) + 1 : step % 1)) * CRAG.ledge - shift;
  return lerp(height, Math.max(CRAG.from[0], lerp(ribbed, ledge, CRAG.cut)), share);
}
