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
  { from: 0, stalk: 2, ear: 3 },
  { from: 1.2, stalk: 1, ear: 2 },
  { from: 8, stalk: 0, ear: 1 }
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

/**
 * Far grain is drawn by the strip: one upright card holds a stretch of the stand, ears above their stalks. Strips take
 * over from single stems between `from[0]` and `from[1]`, in reaches of the full stand.
 */
export const STAND = {
  from: [1.25, 2.1],
  /** Metres a strip is wide, and how many of them stand on a square metre. */
  wide: 1.2,
  dense: 1.9,
  /** Height of the picture against that of the stand. */
  tall: 1.12,
  patterns: 2,
  ears: 46
} as const;

/** An upright square, 1 wide and 1 high. */
export const createStandTemplate = (): { readonly positions: Float32Array; readonly indices: Uint16Array } => ({
  positions: Float32Array.of(-0.5, 0, 2, 0.5, 0, 2, -0.5, 1, 2, 0.5, 1, 2),
  indices: Uint16Array.of(0, 1, 2, 2, 1, 3)
});

/** Strips side by side, from the soil up; the same channels as an ear, with blue 1 on stalks and leaves. `share` is an ear's length against the height of the picture. */
export function createStandPixels(share: number, width = 512, height = 256): EarPixels {
  const source = createEarPixels();
  const data = new Uint8Array(width * height * 4);
  for (let at = 0; at < data.length; at += 4) {
    data.set([110, 128, 255, 0], at);
  }
  const strip = width / STAND.patterns;
  const put = (left: number, x: number, y: number, tone: readonly [number, number, number], cover: number): void => {
    if (cover <= 0 || x < 0 || x >= strip || y < 0 || y >= height) {
      return;
    }
    const at = (y * width + left + x) * 4;
    data.set([...tone.map((value, channel) => lerp(data[at + channel], clamp(value) * 255, cover)), Math.max(data[at + 3], cover * 255)], at);
  };
  const rows = source.height / EAR_PATTERNS;
  for (let pattern = 0; pattern < STAND.patterns; pattern += 1) {
    const random = createRandom(171 + pattern);
    const left = pattern * strip;
    const stroke = (x0: number, y0: number, x1: number, y1: number, thick: number, light: number): void => {
      const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5);
      for (let step = 0; step <= steps; step += 1) {
        const [x, y] = [lerp(x0, x1, step / steps), lerp(y0, y1, step / steps)];
        for (let ix = Math.floor(x - thick); ix <= x + thick; ix += 1) {
          put(left, ix, Math.floor(y), [light * lerp(0.35, 1, y / height), 0.5, 1], clamp(thick + 0.5 - Math.abs(ix + 0.5 - x)));
        }
      }
    };
    for (let ear = 0; ear < STAND.ears; ear += 1) {
      const depth = ear / STAND.ears;
      const x = strip * (0.05 + 0.9 * random());
      const long = share * height * lerp(0.8, 1.15, random());
      // Ears at the back stand highest; those in front hang over the stalks.
      const top = height * (1 - share * 0.9) * lerp(1, 0.8, depth * random());
      const lean = (random() - 0.5) * 0.5;
      const light = lerp(0.45, 0.95, random());
      stroke(x - lean * 8, 0, x, top, 1.1, light);
      if (ear % 2 === 0) {
        const [side, high] = [random() < 0.5 ? -1 : 1, top * lerp(0.35, 0.8, random())];
        stroke(x, high, x + side * 14 * random(), high + 16, 1.5, light);
        stroke(x + side * 14, high + 14, x + side * 24, high - 8, 1.1, light * 0.9);
      }
      const angle = Math.PI / 2 - lean - (random() - 0.5) * (random() < 0.25 ? 2.4 : 0.6);
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const kind = Math.floor(random() * EAR_PATTERNS);
      const reach = Math.ceil(long * 1.1);
      for (let iy = -reach; iy <= reach; iy += 1) {
        for (let ix = -reach; ix <= reach; ix += 1) {
          const [u, v] = [(ix * c + iy * s) / long, (iy * c - ix * s) / (2 * EAR.aspect * long) + 0.5];
          if (u < 0 || u >= 1 || v < 0.02 || v >= 0.98) {
            continue;
          }
          const sum = [0, 0, 0, 0];
          for (const [du, dv] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
            const [sx, sy] = [clamp(u + du / long) * (source.width - 1), clamp(v + dv / (2 * EAR.aspect * long)) * (rows - 1)];
            const from = ((kind * rows + Math.round(sy)) * source.width + Math.round(sx)) * 4;
            const cover = source.data[from + 3] / 255 / 4;
            sum[0] += (source.data[from] / 255) * cover;
            sum[1] += (source.data[from + 1] / 255) * cover;
            sum[2] += source.data[from + 2] / 255 * cover;
            sum[3] += cover;
          }
          if (sum[3] > 0.05) {
            put(left, Math.floor(x) + ix, Math.floor(top) + iy, [(sum[0] / sum[3]) * lerp(0.75, 1.1, light), sum[1] / sum[3], 0], sum[3] * (1 - 0.45 * (sum[2] / sum[3])));
          }
        }
      }
    }
  }
  return { width, height, data };
}
