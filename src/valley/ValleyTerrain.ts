import { clamp, lerp, smoothstep, TAU } from '../core/math';
import { fractalNoise, gradientNoise } from '../core/noise';
import { hashUnit } from '../core/random';
import { broken } from './crags';
import { Headland } from './headland';
import { pathShare } from './path';
import type { ValleyLand, ValleyPath } from './ValleyRecipe';

/** Metres of the slope from a sunken path up to its banks, and the height of their lip against the depth. */
const BANK = { width: 1.5, lip: 0.45 } as const;

/** Metres of water before a mouth of the sea is as wide as it gets, those over which its bed falls, those of the beach, its depth, the metres behind the shore where a bluff has its height, and the steepest slope above a shore. */
const SEA = { opens: 60, bed: [8, 34], bedShare: 0.1, beach: 5, depth: 2.6, climb: 24, steep: 1.05 } as const;

/** Metres round a foot, and how far ground may rise or fall there for a plant to hold on broken rock. */
const HOLD = { metres: 0.7, fall: 0.6 } as const;

/** Metres of run for each metre a step climbs, and how far its foot wanders in bays and in small notches. */
const STEP = { run: 3.4, bays: 7, notches: 1.6 } as const;

/** The shape of a valley as a function, so nothing has to agree with a stored grid. */
export class ValleyTerrain {
  /** Rock that stands out into the sea, if the land has any. */
  public readonly headland: Headland | null;
  private readonly offset: number;
  private readonly bends: readonly number[];

  public constructor(
    public readonly land: ValleyLand,
    private readonly seed: number,
    private readonly path?: ValleyPath
  ) {
    this.headland = Headland.of(land, seed);
    this.offset = hashUnit(seed, 11) * 400;
    this.bends = [hashUnit(seed, 12) * TAU, hashUnit(seed, 13) * TAU];
  }

  /** Surface of the stream; the floor lies a little above it. */
  public get water(): number | null {
    return this.land.stream > 0 || (this.land.sea ?? 0) > 0 ? -0.32 : null;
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
    return this.weathered(this.smooth(x, z), x, z);
  }

  /** What frost has made of a height the land has here. */
  public weathered(height: number, x: number, z: number): number {
    const { crags = 0 } = this.land;
    return crags > 0 ? broken(height, x, z, crags) : height;
  }

  /** Whether a place lies on the wall or the lip of a ledge, where nothing finds hold; never on land without crags. */
  public sheer(x: number, z: number): boolean {
    if ((this.land.crags ?? 0) <= 0) {
      return false;
    }
    const height = this.height(x, z);
    return [[-1, -1], [-1, 1], [1, -1], [1, 1]].some(([i, j]) => Math.abs(this.height(x + i * HOLD.metres, z + j * HOLD.metres) - height) > HOLD.fall);
  }

  /** Height of the land before frost has broken it. */
  public smooth(x: number, z: number): number {
    const land = this.bare(x, z) + this.stepped(x, z) + this.blown(x, z) - this.sunken(x, z);
    const { sea = 0, bluff = 0 } = this.land;
    if (sea <= 0) {
      return land;
    }
    const inland = -this.offshore(x, z);
    const shore = lerp(Math.min(land, SEA.steep * Math.max(0, inland) + 0.6) + bluff * smoothstep(0, SEA.climb, inland), -0.32 - SEA.depth, this.drowned(x, z));
    return this.headland === null ? shore : Math.max(shore, this.headland.footing(x, z));
  }

  /** Metres from the shore out to sea, below 0 on land. */
  public offshore(x: number, z: number): number {
    const { sea = 0, shore = 0 } = this.land;
    if (sea <= 0) {
      return -Infinity;
    }
    const [u, v] = [x + this.offset, z - this.offset];
    const out = shore - z;
    // It opens in a curve; metres count square to its bank.
    const left = 1 - clamp(out / SEA.opens);
    const flare = (sea * left) / SEA.opens;
    const wide = ((sea / 2) * (1 - left * left) - Math.abs(x - this.centre(z))) / Math.sqrt(1 + flare * flare);
    return Math.min(out, wide) + (gradientNoise(u * 0.045, v * 0.045) - 0.5) * 14 + (gradientNoise(u * 0.19, v * 0.19) - 0.5) * 5;
  }

  /** 0 at the shore of a sea, 1 where hills behind it may have their full height. */
  public hinterland(x: number, z: number): number {
    return smoothstep(0, 90, -this.offshore(x, z));
  }

  /** 0 on dry land, 1 where the sea has its full depth. */
  public drowned(x: number, z: number): number {
    const { sea = 0 } = this.land;
    return sea <= 0 ? 0 : smoothstep(-SEA.beach, clamp(sea * SEA.bedShare, SEA.bed[0], SEA.bed[1]), this.offshore(x, z));
  }

  /** Height of the step across the valley, with a foot that wanders. */
  private stepped(x: number, z: number): number {
    const { step = 0, stepAt = 0 } = this.land;
    if (step <= 0) {
      return 0;
    }
    const [u, v] = [x + this.offset, z - this.offset];
    const foot = stepAt + (gradientNoise(u * 0.09, v * 0.05) - 0.5) * STEP.bays + (gradientNoise(u * 0.42, v * 0.42) - 0.5) * STEP.notches;
    return step * smoothstep(0, step * STEP.run, foot - z);
  }

  /** Mounds as the wind leaves them: long, with uneven crests. */
  private blown(x: number, z: number): number {
    const { drifts = 0 } = this.land;
    if (drifts <= 0) {
      return 0;
    }
    const [u, v] = [x + this.offset, z - this.offset];
    const long = gradientNoise(u * 0.1 + v * 0.05, v * 0.24 - u * 0.09);
    const short = gradientNoise(u * 0.31 + 17, v * 0.42 - 9);
    return drifts * (smoothstep(0.25, 0.8, long) + (short - 0.5) * 0.5);
  }

  /** How far a path has cut into the ground, below 0 on the lips of its banks. */
  private sunken(x: number, z: number): number {
    const { path } = this;
    if (path?.depth === undefined || path.depth <= 0) {
      return 0;
    }
    const share = pathShare({ land: this.land, path, seed: this.seed }, this, x, z, BANK.width);
    const lip = smoothstep(0, 0.22, share) * (1 - smoothstep(0.22, 0.5, share)) * (0.4 + 1.2 * gradientNoise(x * 0.5, z * 0.5));
    return path.depth * (smoothstep(0.2, 0.72, share) - lip * BANK.lip);
  }

  private bare(x: number, z: number): number {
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
