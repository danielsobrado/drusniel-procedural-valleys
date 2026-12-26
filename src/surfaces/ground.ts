import { clamp, lerp, smoothstep, TAU } from '../core/math';
import { createRandom } from '../core/random';

/**
 * What lies on the ground: fallen leaves and twigs, and pebbles. Red is the tone
 * of the litter (0.5 is neutral) and green how high it lies; blue and alpha say
 * the same of the pebbles. The picture repeats on all sides.
 */
export interface GroundPixels {
  readonly size: number;
  readonly data: Uint8Array;
}

/** Metres the picture covers. */
export const GROUND_PICTURE_METERS = 2.4;

type Stamp = (u: number, v: number) => { readonly height: number; readonly tone: number } | null;

class GroundCanvas {
  public readonly data: Float32Array;

  public constructor(private readonly size: number) {
    this.data = new Float32Array(size * size * 4);
    for (let at = 0; at < this.data.length; at += 4) {
      this.data[at] = 0.4;
      this.data[at + 2] = 0.4;
    }
  }

  /** Lay a thing down at a place given in shares of the picture; the higher of two shows. */
  public lay(channel: 0 | 2, x: number, y: number, reach: number, turn: number, stamp: Stamp): void {
    const { size, data } = this;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const [cx, cy, r] = [x * size, y * size, Math.ceil(reach * size) + 1];
    for (let py = Math.floor(cy - r); py <= cy + r; py += 1) {
      for (let px = Math.floor(cx - r); px <= cx + r; px += 1) {
        const [dx, dy] = [(px + 0.5 - cx) / (reach * size), (py + 0.5 - cy) / (reach * size)];
        const found = stamp(dx * cos + dy * sin, dy * cos - dx * sin);
        if (found === null) {
          continue;
        }
        const at = ((((py % size) + size) % size) * size + (((px % size) + size) % size)) * 4 + channel;
        if (found.height > data[at + 1]) {
          data[at] = found.tone;
          data[at + 1] = found.height;
        }
      }
    }
  }
}

/** A dry leaf: pointed at both ends, with a rib and one side catching the light. */
function leaf(lift: number, tone: number, width: number): Stamp {
  return (u, v) => {
    if (Math.abs(u) >= 1) {
      return null;
    }
    const half = width * (1 - u * u) ** 0.8;
    const across = Math.abs(v) / half;
    if (across >= 1) {
      return null;
    }
    const rib = smoothstep(0.16, 0.04, across) * 0.09;
    return { height: lift, tone: clamp(tone + rib + (v > 0 ? 0.05 : -0.05) - 0.16 * across ** 5) };
  };
}

const twig = (lift: number, tone: number): Stamp => (u, v) => {
  const across = Math.abs(v + 0.05 * Math.sin(u * 4)) / 0.035;
  return Math.abs(u) < 1 && across < 1 ? { height: lift + 0.1 * (1 - across), tone: tone - 0.22 * across * across } : null;
};

/** A water-worn stone with an uneven outline, lit from above and a little from one side. */
function pebble(random: () => number, turn: number): Stamp {
  const waves = [2, 3, 5].map((order) => ({ order, size: (0.16 * random()) / Math.sqrt(order), phase: random() * TAU }));
  const tone = 0.3 + 0.42 * random();
  const flat = 0.62 + 0.3 * random();
  return (u, v) => {
    const distance = Math.hypot(u, v / flat);
    const edge = waves.reduce((sum, { order, size, phase }) => sum + size * Math.cos(Math.atan2(v, u) * order + phase), 0.82);
    const share = distance / edge;
    if (share >= 1) {
      return null;
    }
    const dome = Math.sqrt(1 - share * share);
    const side = (u * Math.cos(turn) - v * Math.sin(turn)) * 0.2;
    return { height: 0.25 + 0.75 * dome, tone: clamp(tone * (0.35 + 0.65 * dome ** 0.5) + side * tone) };
  };
}

const cache = new Map<number, GroundPixels>();

export function createGroundPixels(size = 512): GroundPixels {
  const known = cache.get(size);
  if (known !== undefined) {
    return known;
  }
  const canvas = new GroundCanvas(size);
  const random = createRandom(4711);
  const cm = 0.01 / GROUND_PICTURE_METERS;
  const LEAVES = 2600;
  for (let index = 0; index < LEAVES; index += 1) {
    const lift = lerp(0.15, 0.85, index / LEAVES) + random() * 0.15;
    canvas.lay(0, random(), random(), lerp(1.4, 3.6, random()) * cm, random() * TAU, leaf(lift, 0.3 + 0.45 * random() * lift + 0.1 * random(), 0.3 + 0.2 * random()));
  }
  for (let index = 0; index < 90; index += 1) {
    canvas.lay(0, random(), random(), lerp(4, 13, random()) * cm, random() * TAU, twig(0.82, 0.3 + 0.2 * random()));
  }
  for (let index = 0; index < 2300; index += 1) {
    const turn = random() * TAU;
    canvas.lay(2, random(), random(), (0.7 + 6.5 * random() ** 5) * cm, turn, pebble(random, turn));
  }
  const pixels: GroundPixels = { size, data: Uint8Array.from(canvas.data, (value) => Math.round(clamp(value) * 255)) };
  cache.set(size, pixels);
  return pixels;
}
