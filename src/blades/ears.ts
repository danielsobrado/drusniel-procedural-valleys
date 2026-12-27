import { clamp, lerp, smoothstep } from '../core/math';
import { createRandom } from '../core/random';

/** An ear of grain is a stalk and one card that turns to the eye, with grains and awns drawn on it. */
export const EAR = {
  /** Half width of a stalk in metres, and of the card against its length. */
  stalkWidth: 0.0026,
  aspect: 0.27,
  /** Metres from the eye over which ears appear, so none hangs before the picture. */
  clear: [0.55, 1.1],
  /** Far ears stand for those left out: fall of their number, and how much each may grow. */
  thinning: 1.5,
  nearShare: 0.85,
  growth: 0.62,
  largest: 2.6
} as const;

export interface EarDetail {
  readonly from: number;
  /** Pieces along the stalk and along the ear; where blades hide it, the stalk is left out. */
  readonly stalk: number;
  readonly ear: number;
}

export const EAR_DETAILS: readonly EarDetail[] = [
  { from: 0, stalk: 3, ear: 3 },
  { from: 3, stalk: 1, ear: 2 },
  { from: 9, stalk: 0, ear: 1 }
];

/** Side (-1 to 1), height ratio (0 to 1), and 0 for the stalk or 1 for the ear. */
export function createEarTemplate({ stalk, ear }: EarDetail): { readonly positions: Float32Array; readonly indices: Uint16Array } {
  const positions: number[] = [];
  const indices: number[] = [];
  [stalk, ear].forEach((rows, part) => {
    if (rows === 0) {
      return;
    }
    const first = positions.length / 3;
    for (let row = 0; row <= rows; row += 1) {
      positions.push(-1, row / rows, part, 1, row / rows, part);
      if (row < rows) {
        const a = first + row * 2;
        indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    }
  });
  return { positions: Float32Array.from(positions), indices: Uint16Array.from(indices) };
}

/** Different ears in one picture, one above the other. */
export const EAR_PATTERNS = 4;

export interface EarPixels {
  readonly width: number;
  readonly height: number;
  /** Red is lightness, green the slope across the ear (0.5 is none), blue 1 on awns, alpha coverage. */
  readonly data: Uint8Array;
}

/** Share of the card that grains fill; awns reach beyond. */
const BODY = 0.56;
const WHORLS = 10;

/** Plump grains in rows that lap over each other, each with a long bristle. */
export function createEarPixels(width = 256, height = 512): EarPixels {
  const data = new Uint8Array(width * height * 4);
  const rows = height / EAR_PATTERNS;
  const middle = rows / 2;
  // Pixels are square on the card, so shapes are drawn in shares of its length.
  const across = rows / (2 * EAR.aspect);
  for (let at = 0; at < data.length; at += 4) {
    data.set([150, 128, 255, 0], at);
  }
  const put = (pattern: number, x: number, y: number, light: number, slope: number, awn: number, cover: number): void => {
    if (cover <= 0 || x < 0 || x >= width || y < 0 || y >= rows) {
      return;
    }
    const at = ((pattern * rows + y) * width + x) * 4;
    const mixed = (channel: number, value: number): number => lerp(data[at + channel], clamp(value) * 255, cover);
    data.set([mixed(0, light), mixed(1, slope * 0.5 + 0.5), mixed(2, awn), Math.max(data[at + 3], cover * 255)], at);
  };
  for (let pattern = 0; pattern < EAR_PATTERNS; pattern += 1) {
    const random = createRandom(131 + pattern);
    const bristle = (x: number, y: number, angle: number, long: number): void => {
      const steps = Math.ceil(long * width * 1.5);
      const curl = (random() - 0.5) * 0.35;
      const light = lerp(0.62, 0.95, random());
      let [px, py, turn] = [x, y, angle];
      for (let step = 0; step < steps; step += 1) {
        px += (Math.cos(turn) * long) / steps;
        py += (Math.sin(turn) * long) / steps;
        turn += (curl - Math.sign(angle) * 0.12) / steps;
        const thick = lerp(1.05, 0.5, step / steps);
        const [cx, cy] = [px * width, middle + py * across];
        for (let iy = Math.floor(cy - 1); iy <= cy + 1; iy += 1) {
          const cover = clamp(thick - Math.abs(iy + 0.5 - cy));
          put(pattern, Math.floor(cx), iy, light, Math.sign(angle) * 0.4, 1, cover * lerp(0.95, 0.6, step / steps));
        }
      }
    };
    const grain = (x: number, y: number, angle: number, long: number, wide: number, tone: number): void => {
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const reach = long * 1.1;
      for (let iy = Math.floor(middle + (y - reach) * across); iy <= middle + (y + reach) * across; iy += 1) {
        for (let ix = Math.floor((x - reach) * width); ix <= (x + reach) * width; ix += 1) {
          const [dx, dy] = [(ix + 0.5) / width - x, (iy + 0.5 - middle) / across - y];
          const [u, v] = [(dx * c + dy * s) / long, (dy * c - dx * s) / wide];
          if (Math.abs(u) >= 1) {
            continue;
          }
          // Broad at the foot and pointed above.
          const half = (1 - u * u) ** 0.62 * (1 - 0.32 * u);
          const out = Math.abs(v) / Math.max(half, 0.01);
          const cover = clamp((1 - out) * half * wide * width + 0.5);
          const ridge = 0.12 * smoothstep(0.24, 0.05, Math.abs(v - 0.1));
          put(pattern, ix, iy, tone * (0.16 + 0.88 * Math.sqrt(Math.max(0, 1 - out * out))) + ridge + 0.13 * u, clamp(v / Math.max(half, 0.2), -1, 1) * 0.8, 0, cover);
        }
      }
    };
    const [bend, phase] = [lerp(-0.02, 0.02, random()), random() * 6];
    const line = (x: number): number => bend * Math.sin(x * 5 + phase);
    for (let whorl = 0; whorl < WHORLS; whorl += 1) {
      const share = whorl / (WHORLS - 1);
      const x = lerp(0.05, BODY - 0.045, share);
      const plump = lerp(0.8, 1, smoothstep(0, 0.25, share)) * lerp(1, 0.62, smoothstep(0.62, 1, share));
      for (const side of whorl % 2 === 0 ? [-1, 1] : [1, -1]) {
        const open = lerp(0.3, 0.46, random());
        const y = line(x) + side * 0.045 * plump;
        bristle(x + 0.03, y + side * 0.014, side * lerp(0.05, 0.2, random()), lerp(0.24, 0.42, random()));
        grain(x + (side > 0 ? 0.012 : -0.008), y, side * open, 0.068 * plump, 0.031 * plump, lerp(0.62, 1, random()));
      }
      if (whorl % 2 === 0) {
        grain(x + 0.03, line(x), lerp(-0.12, 0.12, random()), 0.062 * plump, 0.027 * plump, lerp(0.85, 1.1, random()));
      }
    }
  }
  return { width, height, data };
}
