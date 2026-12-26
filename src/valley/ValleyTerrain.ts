import { clamp, lerp, smoothstep, TAU } from '../core/math';
import { fractalNoise, gradientNoise } from '../core/noise';
import { hashUnit } from '../core/random';
import type { ValleyLand } from './ValleyRecipe';

/** The shape of a valley as a function, so nothing has to agree with a stored grid. */
export class ValleyTerrain {
  private readonly offset: number;
  private readonly bends: readonly number[];

  public constructor(
    public readonly land: ValleyLand,
    seed: number
  ) {
    this.offset = hashUnit(seed, 11) * 400;
    this.bends = [hashUnit(seed, 12) * TAU, hashUnit(seed, 13) * TAU];
  }

  /** Surface of the stream; the floor lies a little above it. */
  public get water(): number | null {
    return this.land.stream > 0 ? -0.32 : null;
  }

  /** x of the middle of the valley at a z. */
  public centre(z: number): number {
    const { size, meander } = this.land;
    const t = (z / size) * TAU;
    return (Math.sin(t * 0.9 + this.bends[0]) * 0.65 + Math.sin(t * 2.1 + this.bends[1]) * 0.35) * meander;
  }

  /** Metres from the middle of the valley, square to its course. */
  public fromCentre(x: number, z: number): number {
    const slope = this.centre(z + 0.5) - this.centre(z - 0.5);
    return (x - this.centre(z)) / Math.sqrt(1 + slope * slope);
  }

  public height(x: number, z: number): number {
    const { size, relief, floorWidth, roughness, stream, streamDepth } = this.land;
    const across = this.fromCentre(x, z);
    const away = Math.abs(across);
    const u = x + this.offset;
    const v = z - this.offset;
    const wander = (gradientNoise(u * 0.021, v * 0.021) - 0.5) * floorWidth * 0.8;
    const side = clamp((away - floorWidth / 2 + wander) / (size * 0.42));
    // Steep at the foot, easing to rounded shoulders.
    const rise = relief * (smoothstep(0, 1, side) * 0.55 + side * 0.45);
    const hills = fractalNoise(u * 0.018, v * 0.018, 4) * relief * roughness * (0.12 + side);
    const bumps = fractalNoise(u * 0.11, v * 0.11, 3) * roughness * 0.55;
    const ground = rise + hills + bumps * lerp(0.5, 1, side);
    if (stream <= 0) {
      return ground;
    }
    const half = stream * (0.38 + 0.3 * gradientNoise(u * 0.06, v * 0.06));
    // The edge wanders by a metre or so, as banks fall in here and grow out there.
    const ragged = away + fractalNoise(u * 0.24, v * 0.24, 2) * Math.min(3.2, stream * 0.5);
    const bed = 1 - smoothstep(half * 0.45, half + 1.6, ragged);
    return lerp(Math.max(ground, 0.02 + bumps * 0.3), -0.32 - streamDepth * (0.75 + bumps * 0.4), bed);
  }

  /** x and z of a normal whose y is 1. */
  public slope(x: number, z: number, step = 0.6): readonly [number, number] {
    return [
      (this.height(x - step, z) - this.height(x + step, z)) / (2 * step),
      (this.height(x, z - step) - this.height(x, z + step)) / (2 * step)
    ];
  }
}
