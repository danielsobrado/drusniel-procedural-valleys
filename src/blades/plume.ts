import { clamp, lerp, smoothstep } from '../core/math';
import { createRandom } from '../core/random';

/**
 * A plume is a stem and a few cards that share its tip. Along a card run its
 * threads: they leave the upper end of the stem and bow over with the wind.
 */
export const PLUME = {
  /** Part of the plume along which threads leave the stem. */
  rachis: 0.42,
  /** Length of the lowest thread against the highest. */
  shortest: 0.62,
  /** Turn of each card round the stem, in radians. */
  turns: [0, 0.42, -0.4],
  /** Half width of a stem in metres. */
  stemWidth: 0.0042,
  /** Metres from the eye over which plumes appear, so none hangs before the picture. */
  clear: [0.8, 1.5],
  /** Far plumes stand for those left out: fall of their number, and how much each may grow. */
  thinning: 1.15,
  nearShare: 1.5,
  growth: 0.5,
  largest: 2.4
} as const;

export interface PlumeDetail {
  readonly from: number;
  readonly stem: number;
  readonly along: number;
  readonly across: number;
  readonly cards: number;
}

/** Pieces of a plume by detail: along the stem, along and across a card, and cards. */
export const PLUME_DETAILS: readonly PlumeDetail[] = [
  { from: 0, stem: 5, along: 6, across: 3, cards: 3 },
  { from: 4, stem: 3, along: 4, across: 2, cards: 3 },
  { from: 14, stem: 1, along: 3, across: 1, cards: 2 }
];

export interface PlumeTemplate {
  /** Across (-1 to 1 on the stem, 0 to 1 on a card), along (0 to 1), and 0 for the stem or the number of the card. */
  readonly positions: Float32Array;
  readonly indices: Uint16Array;
}

/** Fewer pieces for a field whose blades have fewer than eight joints. */
export function simplerPlume({ from, stem, along, across, cards }: PlumeDetail, joints: number): PlumeDetail {
  const less = (pieces: number, fewest: number): number => Math.max(Math.min(pieces, fewest), Math.round(pieces * Math.min(1, joints / 8)));
  return { from, stem: less(stem, 1), along: less(along, 3), across: less(across, 1), cards };
}

export function createPlumeTemplate({ stem, along, across, cards }: PlumeDetail): PlumeTemplate {
  const positions: number[] = [];
  const indices: number[] = [];
  const sheet = (columns: number, rows: number, part: number, from: number): void => {
    const first = positions.length / 3;
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        positions.push(lerp(from, 1, column / columns), row / rows, part);
        if (row < rows && column < columns) {
          const a = first + row * (columns + 1) + column;
          const b = a + columns + 1;
          indices.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    }
  };
  sheet(1, stem, 0, -1);
  for (let card = 1; card <= cards; card += 1) {
    sheet(across, along, card, 0);
  }
  return { positions: Float32Array.from(positions), indices: Uint16Array.from(indices) };
}

/** Different plumes in one picture, one above the other. */
export const PLUME_PATTERNS = 2;

export interface PlumePixels {
  readonly width: number;
  readonly height: number;
  /** Red is lightness, green tells threads apart, alpha is coverage. */
  readonly data: Uint8Array;
}

const THREADS = 12;
const HAIRS = 95;
/** Width of a card against its length, where threads end. */
const ASPECT = 0.85;

/** Hairy threads that run along the picture, drawn stroke by stroke. */
export function createPlumePixels(width = 512, height = 512): PlumePixels {
  const data = new Uint8Array(width * height * 4);
  for (let at = 0; at < data.length; at += 4) {
    data.set([150, 128, 0, 0], at);
  }
  const rows = height / PLUME_PATTERNS;
  const across = rows / ASPECT;

  /** A stroke that thins towards its end; places are shares of the card's length. */
  const stroke = (pattern: number, x0: number, y0: number, x1: number, y1: number, radius: number, light: number, id: number, strength: number, fade: number): void => {
    const [ax, ay, bx, by] = [x0 * width, y0 * across, x1 * width, y1 * across];
    const reach = radius * width + 1;
    const [dx, dy] = [bx - ax, by - ay];
    const square = dx * dx + dy * dy || 1;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - reach)); y <= Math.min(rows - 1, Math.ceil(Math.max(ay, by) + reach)); y += 1) {
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - reach)); x <= Math.min(width - 1, Math.ceil(Math.max(ax, bx) + reach)); x += 1) {
        const share = clamp(((x - ax) * dx + (y - ay) * dy) / square);
        const away = Math.hypot(x - ax - dx * share, y - ay - dy * share);
        const cover = clamp(radius * width * (1 - share * 0.6) + 0.5 - away) * strength * (1 - fade * share);
        const at = ((pattern * rows + y) * width + x) * 4;
        if (cover > 0) {
          // Each stroke lies over the last and darkens to its edge, so hairs stay apart.
          const tone = light * (1.12 - 0.4 * clamp(away / (radius * width)));
          data.set([lerp(data[at], clamp(tone) * 255, cover), id * 255, 0, Math.max(data[at + 3], cover * 255)], at);
        }
      }
    }
  };

  for (let pattern = 0; pattern < PLUME_PATTERNS; pattern += 1) {
    const random = createRandom(71 + pattern);
    for (let thread = 0; thread < THREADS; thread += 1) {
      const id = random();
      const middle = ((thread + 0.5 + (random() - 0.5) * 1.2) / THREADS) * ASPECT;
      const end = lerp(0.66, 0.97, random());
      const [sway, phase] = [lerp(0.008, 0.034, random()), random() * 6];
      const line = (x: number): number => middle + Math.sin(x * 4 + phase) * sway * smoothstep(0, 0.4, x);
      const light = lerp(0.5, 0.72, random());
      for (let step = 0; step < HAIRS; step += 1) {
        const x = (step / HAIRS) * end;
        const next = ((step + 1) / HAIRS) * end;
        // Hairs are longest in the middle of a thread and close up at its end; its core lies in their shade.
        const long = 0.074 * smoothstep(0, 0.3, x) * (1 - smoothstep(0.45, 1, x / end) * 0.8);
        stroke(pattern, x, line(x), next, line(next), 0.0015 + long * 0.09, light * 0.62, id, 1, 0);
        for (const side of [-1, 1]) {
          const angle = lerp(0.25, 0.62, random());
          const reach = long * lerp(0.6, 1.1, random());
          stroke(pattern, x, line(x), x + Math.cos(angle) * reach, line(x) + side * Math.sin(angle) * reach, 0.0018, light * lerp(0.4, 1.75, random()), id, 1, 0.55);
        }
      }
    }
  }
  return { width, height, data };
}
