import { clamp, fract, GOLDEN_ANGLE, lerp, smoothstep, TAU } from '../core/math';
import { createRandom, seedFrom } from '../core/random';

/**
 * Sprays of leaves drawn from their outlines, so the library ships no pictures.
 *
 * Red is lightness (0.5 is neutral), green tells leaves of one spray apart,
 * blue is 1 on wood, and alpha is coverage. Every kind points up the picture
 * from its twig's foot at the middle of the lower edge.
 */
export interface LeafPixels {
  readonly kind: LeafKind;
  readonly size: number;
  /** The full picture, then each half-size step down to one pixel. */
  readonly levels: readonly Uint8Array[];
}

export type LeafKind =
  | 'oak'
  | 'beech'
  | 'birch'
  | 'maple'
  | 'willow'
  | 'ash'
  | 'acacia'
  | 'tropical'
  | 'palm'
  | 'spruce'
  | 'pine'
  | 'scale'
  | 'blossom'
  | 'heather'
  | 'feather'
  | 'beard'
  | 'spray'
  | 'lace'
  | 'bough'
  | 'plume'
  | 'brush';

/** Where a renderer should cut the leaves out. */
export const LEAF_ALPHA_TEST = 0.45;

/** Half width of a leaf at `s` from foot to tip, as a share of its length. */
type Outline = (s: number) => number;

const ovate = (width: number, belly: number, tip: number): Outline => (s) =>
  width * Math.max(0, Math.sin(Math.PI * s ** belly)) ** tip;

const OUTLINES = {
  oak: (s) => ovate(0.31, 1.35, 0.75)(s) * (0.72 + 0.34 * Math.abs(Math.sin(s * Math.PI * 4.2 + 0.5))),
  beech: (s) => ovate(0.31, 0.92, 0.85)(s) * (0.97 + 0.05 * fract(s * 9)),
  birch: (s) => ovate(0.36, 0.66, 0.95)(s) * (0.92 + 0.12 * fract(s * 8)),
  willow: ovate(0.11, 0.8, 0.8),
  ash: ovate(0.19, 0.85, 0.9),
  acacia: ovate(0.27, 0.95, 0.6),
  tropical: ovate(0.22, 0.78, 0.95),
  petal: (s) => 0.42 * Math.sqrt(Math.max(0, s * (1.55 - s) * 1.8)) * smoothstep(1.02, 0.86, s),
  needle: (s) => 0.028 * smoothstep(1, 0.7, s),
  fineNeedle: (s) => 0.045 * smoothstep(1, 0.55, s),
  bristle: (s) => 0.05 * smoothstep(1, 0.4, s),
  frond: ovate(0.044, 0.6, 0.7),
  small: ovate(0.235, 0.85, 0.9),
  lace: ovate(0.13, 0.8, 0.6)
} satisfies Record<string, Outline>;

interface LeafStroke {
  readonly x: number;
  readonly y: number;
  /** Radians from straight up, clockwise. */
  readonly angle: number;
  readonly length: number;
  readonly outline: Outline;
  readonly tone: number;
  /** Strength of the side veins. */
  readonly veins?: number;
  /** Added to its lightness. */
  readonly light?: number;
}

class LeafCanvas {
  private readonly data: Float32Array;

  public constructor(private readonly size: number) {
    this.data = new Float32Array(size * size * 4);
    for (let at = 0; at < this.data.length; at += 4) {
      this.data[at] = 0.42;
      this.data[at + 1] = 0.5;
    }
  }

  private cover(x: number, y: number, alpha: number, light: number, tone: number, wood: number): void {
    const at = (y * this.size + x) * 4;
    const { data } = this;
    data[at] = lerp(data[at], light, alpha);
    data[at + 1] = lerp(data[at + 1], tone, alpha);
    data[at + 2] = lerp(data[at + 2], wood, alpha);
    data[at + 3] = Math.max(data[at + 3], alpha);
  }

  public leaf({ x, y, angle, length, outline, tone, veins = 0.5, light: own = 0 }: LeafStroke): void {
    const { size } = this;
    const [dx, dy] = [Math.sin(angle), Math.cos(angle)];
    const reach = length * 0.55;
    const [mx, my] = [x + dx * length * 0.5, y + dy * length * 0.5];
    const low = (v: number): number => Math.max(0, Math.floor((v - reach) * size));
    const high = (v: number): number => Math.min(size - 1, Math.ceil((v + reach) * size));
    for (let py = low(my); py <= high(my); py += 1) {
      for (let px = low(mx); px <= high(mx); px += 1) {
        const ox = (px + 0.5) / size - x;
        const oy = (py + 0.5) / size - y;
        const s = (ox * dx + oy * dy) / length;
        if (s <= 0 || s >= 1) {
          continue;
        }
        const t = (ox * dy - oy * dx) / length;
        const half = outline(s);
        const alpha = clamp((half - Math.abs(t)) * length * size + 0.5);
        if (alpha <= 0) {
          continue;
        }
        const across = Math.abs(t) / Math.max(half, 1e-4);
        const rib = smoothstep(0.02, 0.006, Math.abs(t)) * (1 - s * 0.6);
        const side = smoothstep(0.55, 1, Math.abs(Math.sin((s * 7 - Math.abs(t) * 9) * Math.PI)));
        // One half of a folded leaf catches more light than the other.
        const fold = t > 0 ? 0.045 : -0.045;
        const light = 0.5 + own + fold + (tone - 0.5) * 0.22 + rib * 0.2 - side * 0.07 * veins + across ** 3 * 0.06 - (1 - s) ** 3 * 0.13;
        this.cover(px, py, alpha, light, tone, 0);
      }
    }
  }

  public twig(points: readonly (readonly [number, number])[], from: number, to: number, thread?: { readonly tone: number; readonly light: number }): void {
    const { size } = this;
    for (let index = 1; index < points.length; index += 1) {
      const [[ax, ay], [bx, by]] = [points[index - 1], points[index]];
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * size * 1.5);
      for (let step = 0; step <= steps; step += 1) {
        const share = step / steps;
        const [x, y] = [lerp(ax, bx, share) * size, lerp(ay, by, share) * size];
        const radius = lerp(from, to, (index - 1 + share) / (points.length - 1)) * size;
        for (let py = Math.floor(y - radius - 1); py <= y + radius + 1; py += 1) {
          for (let px = Math.floor(x - radius - 1); px <= x + radius + 1; px += 1) {
            if (px < 0 || py < 0 || px >= size || py >= size) {
              continue;
            }
            const alpha = clamp(radius - Math.hypot(px + 0.5 - x, py + 0.5 - y) + 0.5);
            if (alpha > 0) {
              this.cover(px, py, alpha, (thread?.light ?? 0.46) + ((px + 0.5 - x) / Math.max(radius, 1)) * 0.12, thread?.tone ?? 0.5, thread === undefined ? 1 : 0);
            }
          }
        }
      }
    }
  }

  public finish(): Uint8Array {
    return Uint8Array.from(this.data, (value) => Math.round(clamp(value) * 255));
  }
}

/** A gently bending twig from the foot of the picture. */
const bend = (sway: number, top: number) => (t: number): readonly [number, number] =>
  [0.5 + sway * Math.sin(t * 2.4), 0.01 + t * top];

/** Strands of narrow leaves that hang side by side and end unevenly, so that few sheets make a curtain. */
function curtain(canvas: LeafCanvas, random: () => number): void {
  const strands = 6;
  for (let strand = 0; strand < strands; strand += 1) {
    const x = (strand + 0.3 + 0.4 * random()) / strands;
    const [from, to] = [0.02 + 0.16 * random(), 0.7 + 0.24 * random()];
    const sway = (random() - 0.5) * 0.07;
    const at = (t: number): readonly [number, number] => [x + Math.sin(t * Math.PI) * sway, lerp(from, to, t)];
    canvas.twig([0, 0.25, 0.5, 0.75, 1].map(at), 0.0045, 0.002);
    for (let leaf = 0; leaf < 26; leaf += 1) {
      const [px, py] = at(leaf / 25);
      const angle = leaf === 25 ? 0 : (leaf % 2 === 0 ? 1 : -1) * (0.28 + 0.3 * random());
      canvas.leaf({ x: px, y: py, angle, length: 0.075 + 0.035 * random(), outline: OUTLINES.willow, tone: random(), veins: 0 });
    }
  }
}

interface BranchedSpray {
  readonly outline: Outline;
  /** Side twigs, and the leaves on each. */
  readonly twigs: number;
  readonly leaves: number;
  readonly length: number;
  readonly angle: number;
  readonly veins?: number;
}

/** A twig with side twigs, so that single leaves stay small on a large spray. */
function branched(canvas: LeafCanvas, random: () => number, { outline, twigs, leaves, length, angle, veins }: BranchedSpray): void {
  const main = bend(0.03, 0.8);
  canvas.twig([0, 0.25, 0.5, 0.75, 1].map(main), 0.0095, 0.004);
  const shoots: { foot: readonly [number, number]; angle: number; size: number }[] = [];
  for (let twig = 0; twig < twigs; twig += 1) {
    const share = twig / (twigs - 1);
    const side = twig % 2 === 0 ? 1 : -1;
    shoots.push({ foot: main(lerp(0.16, 0.86, share)), angle: side * lerp(1.12, 0.62, share) + (random() - 0.5) * 0.2, size: lerp(0.42, 0.2, share) * (0.88 + random() * 0.2) });
  }
  shoots.push({ foot: main(0.6), angle: 0, size: 0.3 });
  for (const { foot, angle: heading, size } of shoots) {
    const at = (t: number): readonly [number, number] => [foot[0] + Math.sin(heading * (1 - t * 0.18)) * size * t, foot[1] + Math.cos(heading * (1 - t * 0.18)) * size * t];
    canvas.twig([0, 0.5, 1].map(at), 0.005, 0.0025);
    for (let leaf = 0; leaf < leaves; leaf += 1) {
      const share = leaf / (leaves - 1);
      const [x, y] = at(lerp(0.12, 1, share));
      const open = share > 0.99 ? 0 : lerp(angle, angle * 0.5, share);
      canvas.leaf({
        x,
        y,
        angle: heading + (leaf % 2 === 0 ? 1 : -1) * open + (random() - 0.5) * 0.45,
        length: length * (0.82 + random() * 0.32),
        outline,
        tone: random(),
        veins
      });
    }
  }
}

interface FineSpray {
  readonly outline: Outline;
  /** Side shoots of the twig, and the smaller ones on each. */
  readonly shoots: number;
  readonly offshoots: number;
  readonly length: number;
  /** Room between two leaves, against their length. */
  readonly spacing: number;
  /** Half the width of the spray at its broadest. */
  readonly breadth: number;
}

/** A flat fan of shoots on shoots with many small leaves and gaps between, as shade twigs grow. */
function fineSpray(canvas: LeafCanvas, random: () => number, { outline, shoots, offshoots, length, spacing, breadth }: FineSpray): void {
  const leafy = (foot: readonly [number, number], heading: number, size: number, thick: number, from: number): ((t: number) => readonly [number, number]) => {
    const sag = (random() - 0.5) * 0.5;
    const at = (t: number): readonly [number, number] => [foot[0] + Math.sin(heading + sag * t) * size * t, foot[1] + Math.cos(heading + sag * t) * size * t];
    canvas.twig([0, 0.35, 0.7, 1].map(at), thick, thick * 0.45);
    const leaves = Math.max(3, Math.round((size * (1 - from)) / (length * spacing)));
    for (let leaf = 0; leaf <= leaves; leaf += 1) {
      const t = lerp(from, 1, leaf / leaves);
      const [x, y] = at(t);
      const open = leaf === leaves ? 0 : lerp(1.15, 0.7, t);
      canvas.leaf({
        x, y, angle: heading + sag * t + (leaf % 2 === 0 ? 1 : -1) * open + (random() - 0.5) * 0.7, length: length * (0.65 + random() * 0.6) * lerp(1, 0.75, t), outline, tone: random(), veins: 0
      });
    }
    return at;
  };
  const main = leafy([0.5, 0.01], 0, 0.9, 0.007, 0.3);
  for (let shoot = 0; shoot < shoots; shoot += 1) {
    const share = (shoot + 0.3 + random() * 0.4) / shoots;
    const side = shoot % 2 === 0 ? 1 : -1;
    const heading = side * lerp(1.2, 0.6, share);
    const size = breadth * Math.sin(Math.PI * lerp(0.3, 0.9, share)) * (0.7 + random() * 0.42);
    const at = leafy(main(lerp(0.12, 0.92, share)), heading, size, 0.0042, 0.12);
    for (let offshoot = 0; offshoot < offshoots; offshoot += 1) {
      const t = lerp(0.25, 0.85, (offshoot + random() * 0.6) / offshoots);
      leafy(at(t), heading + (offshoot % 2 === 0 ? 1 : -1) * (0.65 + random() * 0.3), size * lerp(0.5, 0.25, t), 0.0026, 0.1);
    }
  }
}

interface LeafMassDrawing {
  readonly outline: Outline;
  readonly length: number;
  /** Shoots that make the ragged rim, and how far they turn to the sides, in radians. */
  readonly shoots: number;
  readonly spread: number;
  /** Half the width of a shoot's leaves at its foot. */
  readonly thick: number;
  /** Leaves on each shoot in each layer. */
  readonly leaves: number;
  /** Angle of a leaf from its shoot. */
  readonly open: number;
  /** Side twigs on each shoot, which break up its straight line. */
  readonly forks?: number;
}

/** Layers from the dark inside of a mass to its lit tips. */
const MASS_LAYERS = [{ light: -0.32, leaves: 1, reach: 0.94 }, { light: -0.08, leaves: 0.7, reach: 0.98 }, { light: 0.15, leaves: 0.45, reach: 1 }] as const;

/** Height in the picture where its shoots part, with room for leaves below. */
const MASS_FOOT = 0.1;

/** Leaves over leaves: closed in the middle, dark inside, and open only at its ragged rim. */
function leafMass(canvas: LeafCanvas, random: () => number, { outline, length, shoots, spread, thick, leaves, open, forks = 0 }: LeafMassDrawing): void {
  const stems = Array.from({ length: shoots }, (_, index) => {
    const share = shoots === 1 ? 0 : (index / (shoots - 1)) * 2 - 1;
    const angle = share * spread + (random() - 0.5) * 0.12;
    // Within the picture whatever the angle.
    const room = Math.min((0.97 - MASS_FOOT) / Math.max(0.2, Math.cos(angle)), 0.47 / Math.max(0.05, Math.abs(Math.sin(angle))));
    return { angle, reach: Math.min(room, 0.94) * (0.64 + 0.36 * random()) - length * 0.6, sag: (random() - 0.5) * 0.3, own: (random() - 0.5) * 0.12 };
  });
  for (const { light, leaves: share, reach: extent } of MASS_LAYERS) {
    for (const { angle, reach, sag, own } of stems) {
      const count = Math.round(leaves * share);
      for (let leaf = 0; leaf < count; leaf += 1) {
        const t = ((leaf + random()) / count) ** 0.8 * extent;
        const across = (random() + random() - 1) * thick * (1.15 - t);
        const heading = angle + sag * t;
        // Every other leaf stands on a side twig, if there are any.
        const fork = forks > 0 && leaf % 2 === 1 ? 1 + (leaf >> 1) % forks : 0;
        const foot = fork === 0 ? t : (fork / (forks + 1)) * 0.85 * extent;
        const turn = heading + (fork % 2 === 0 ? -1 : 1) * 0.8;
        const out = fork === 0 ? 0 : random() * 0.2 * (1.2 - foot);
        const x = clamp(0.5 + Math.sin(heading) * reach * foot + Math.cos(heading) * across + Math.sin(turn) * out, 0.02, 0.98);
        const y = MASS_FOOT + Math.cos(heading) * reach * foot - Math.sin(heading) * across + Math.cos(turn) * out;
        const points = heading + (random() - 0.5) * 2 * open * (1.1 - t * 0.5) + (across / thick) * 0.5;
        const size = length * (0.7 + random() * 0.5);
        const [tone, stray] = [random(), (random() - 0.5) * 0.16];
        // A leaf cut off by the picture's edge would show as a straight line in the crown.
        if ([x + Math.sin(points) * size, y + Math.cos(points) * size, y].some((place) => place < 0.01 || place > 0.99)) {
          continue;
        }
        canvas.leaf({ x, y, angle: points, length: size, outline, tone, veins: 0, light: light + own + (t - 0.5) * 0.12 + stray });
      }
    }
  }
}

/** Leaflets in pairs along one stalk, as ash, acacia and palm carry them. */
function pinnate(canvas: LeafCanvas, random: () => number, x: number, y: number, angle: number, size: number, pairs: number, leaflet: number, outline: Outline, veins = 0.2): void {
  const at = (t: number): readonly [number, number] => [x + Math.sin(angle) * size * t, y + Math.cos(angle) * size * t];
  canvas.twig([at(0), at(1)], 0.0055, 0.0025);
  for (let pair = 0; pair < pairs; pair += 1) {
    const t = lerp(0.12, 0.98, pair / (pairs - 1));
    for (const side of [-1, 1]) {
      const [lx, ly] = at(t);
      canvas.leaf({
        x: lx,
        y: ly,
        angle: angle + side * lerp(1.25, 0.55, t) + (random() - 0.5) * 0.12,
        length: leaflet * (0.75 + 0.45 * Math.sin(t * Math.PI)) * (0.9 + random() * 0.2),
        outline,
        tone: random(),
        veins
      });
    }
  }
}

/** Needles all round a twig, drawn as the fan the eye sees. */
function needles(canvas: LeafCanvas, random: () => number, points: readonly (readonly [number, number])[], count: number, length: number, spread: number): void {
  canvas.twig(points, 0.009, 0.004);
  const [foot, tip] = [points[0], points[points.length - 1]];
  const angle = Math.atan2(tip[0] - foot[0], tip[1] - foot[1]);
  for (let needle = 0; needle < count; needle += 1) {
    const share = needle / count;
    const step = share * (points.length - 1);
    const index = Math.min(points.length - 2, Math.floor(step));
    const side = needle % 2 === 0 ? 1 : -1;
    canvas.leaf({
      x: lerp(points[index][0], points[index + 1][0], step - index),
      y: lerp(points[index][1], points[index + 1][1], step - index),
      angle: angle + side * spread * (0.35 + 0.65 * random()) * (1 - share * 0.45),
      length: length * (0.8 + random() * 0.35),
      outline: OUTLINES.needle,
      tone: random(),
      veins: 0
    });
  }
}

/** A conifer's shoot with shorter ones on both sides, all in fine needles that end unevenly. */
function featherShoot(canvas: LeafCanvas, random: () => number, x: number, y: number, angle: number, reach: number, pairs: number, light: number): void {
  const spine = (t: number): readonly [number, number] => [x + Math.sin(angle * (1 - t * 0.22)) * reach * t, y + Math.cos(angle * (1 - t * 0.22)) * reach * t];
  const furnish = (from: readonly [number, number], heading: number, length: number, shade: number): void => {
    const count = Math.max(8, Math.round(length * 210));
    for (let needle = 0; needle < count; needle += 1) {
      const t = needle / count;
      canvas.leaf({
        x: from[0] + Math.sin(heading) * length * t,
        y: from[1] + Math.cos(heading) * length * t,
        angle: heading + (needle % 2 === 0 ? 1 : -1) * lerp(0.75, 0.25, t) * (0.6 + 0.7 * random()),
        length: 0.03 * (0.6 + 0.9 * random()) * lerp(1, 0.6, t),
        outline: OUTLINES.fineNeedle,
        tone: random(),
        veins: 0,
        // Needles are dark at the wood and light at the young tips.
        light: shade + lerp(-0.13, 0.14, t)
      });
    }
  };
  for (let index = 0; index < pairs * 2; index += 1) {
    const t = (index + 0.6) / (pairs * 2);
    const heading = angle * (1 - t * 0.22) + (index % 2 === 0 ? 1 : -1) * lerp(0.85, 0.45, t) + (random() - 0.5) * 0.2;
    furnish(spine(t * 0.92), heading, reach * lerp(0.34, 0.05, t) * (0.6 + 0.7 * random()), light - 0.03);
  }
  canvas.twig([0, 0.5, 0.8].map(spine), 0.0032, 0.0014);
  for (let piece = 0; piece < 3; piece += 1) {
    furnish(spine(piece / 3), angle * (1 - (piece / 3) * 0.22), reach / 3, light + piece * 0.03);
  }
}

const MAPLE_LOBE = ovate(0.3, 1.15, 0.8);

type Drawing = (canvas: LeafCanvas, random: () => number) => void;

const DRAWINGS: Readonly<Record<LeafKind, Drawing>> = {
  oak: (canvas, random) => branched(canvas, random, { outline: OUTLINES.oak, twigs: 9, leaves: 7, length: 0.125, angle: 1.2 }),
  beech: (canvas, random) => branched(canvas, random, { outline: OUTLINES.beech, twigs: 9, leaves: 8, length: 0.105, angle: 1.15 }),
  birch: (canvas, random) => branched(canvas, random, { outline: OUTLINES.birch, twigs: 9, leaves: 8, length: 0.084, angle: 1.3 }),
  maple: (canvas, random) => {
    const at = bend(0.03, 0.76);
    canvas.twig([0, 0.5, 1].map(at), 0.01, 0.005);
    for (let leaf = 0; leaf < 25; leaf += 1) {
      const t = lerp(0.1, 1, leaf / 24);
      const angle = leaf === 24 ? 0 : (leaf % 2 === 0 ? 1 : -1) * lerp(1.35, 0.6, t) + (random() - 0.5) * 0.3;
      const stalk = lerp([0.38, 0.3, 0.2, 0.09][leaf % 8 >> 1], 0.05, t);
      const [x, y] = at(t);
      const [hx, hy] = [x + Math.sin(angle) * stalk, y + Math.cos(angle) * stalk];
      canvas.twig([[x, y], [hx, hy]], 0.004, 0.0025);
      const tone = random();
      const size = 0.85 + random() * 0.3;
      for (const [turn, length] of [[-1.75, 0.052], [1.75, 0.052], [-0.9, 0.08], [0.9, 0.08], [0, 0.102]]) {
        canvas.leaf({ x: hx, y: hy, angle: angle + turn, length: length * size, outline: MAPLE_LOBE, tone, veins: 0.7 });
      }
    }
  },
  willow: curtain,
  ash: (canvas, random) => {
    pinnate(canvas, random, 0.5, 0.02, -0.62, 0.62, 7, 0.17, OUTLINES.ash);
    pinnate(canvas, random, 0.5, 0.02, 0.62, 0.62, 7, 0.17, OUTLINES.ash);
    pinnate(canvas, random, 0.5, 0.02, 0, 0.8, 9, 0.17, OUTLINES.ash);
  },
  acacia: (canvas, random) => {
    // Many small feathers along a zigzag twig, so the spray reads as haze and not as one large hand.
    const at = bend(0.05, 0.78);
    canvas.twig([0, 0.25, 0.5, 0.75, 1].map(at), 0.009, 0.004);
    for (let feather = 0; feather < 17; feather += 1) {
      const t = feather / 16;
      const [x, y] = at(lerp(0.06, 1, t));
      const angle = feather === 16 ? 0 : (feather % 2 === 0 ? 1 : -1) * lerp(1.5, 0.5, t) + (random() - 0.5) * 0.5;
      pinnate(canvas, random, x, y, angle, lerp(0.42, 0.24, t) * (0.7 + 0.5 * random()), 9, 0.055, OUTLINES.acacia, 0);
    }
  },
  tropical: (canvas, random) => branched(canvas, random, { outline: OUTLINES.tropical, twigs: 8, leaves: 6, length: 0.2, angle: 1.1, veins: 0.6 }),
  palm: (canvas, random) => {
    canvas.twig([[0.5, 0], [0.5, 1]], 0.016, 0.006);
    for (let leaflet = 0; leaflet < 52; leaflet += 1) {
      const t = leaflet / 52;
      canvas.leaf({
        x: 0.5,
        y: t * 0.96,
        angle: (leaflet % 2 === 0 ? 1 : -1) * lerp(1.05, 0.36, t) + (random() - 0.5) * 0.16,
        length: 0.5 * Math.sin(Math.min(1, t * 1.6 + 0.35) * Math.PI * 0.5) * (1 - t * 0.72) * (0.84 + random() * 0.24),
        outline: OUTLINES.frond,
        tone: random(),
        veins: 0
      });
    }
  },
  spruce: (canvas, random) => {
    const at = bend(0.02, 0.84);
    const pairs = 12;
    // Lower shoots first and darker, so that the spray has a depth of its own.
    for (let shoot = pairs * 2 - 1; shoot >= 0; shoot -= 1) {
      const t = (Math.floor(shoot / 2) + 0.5 * (shoot % 2) + 0.3 * random()) / pairs;
      const side = shoot % 2 === 0 ? 1 : -1;
      const [x, y] = at(lerp(0.03, 0.97, t));
      const reach = 0.46 * Math.sin(Math.PI * (0.2 + 0.74 * t) ** 0.8) ** 0.8 * (0.5 + 0.68 * random());
      featherShoot(canvas, random, x, y, side * lerp(1.05, 0.42, t) + (random() - 0.5) * 0.3, reach, 6, (random() - 0.5) * 0.24);
    }
    featherShoot(canvas, random, ...at(0.55), 0, 0.42, 6, 0.04);
    canvas.twig([0, 0.25, 0.5, 0.75].map(at), 0.0065, 0.002);
  },
  pine: (canvas, random) => {
    const at = bend(0.02, 0.5);
    canvas.twig([0, 0.5, 1].map(at), 0.016, 0.009);
    for (let needle = 0; needle < 230; needle += 1) {
      const [x, y] = at(lerp(0.2, 1, (needle % 46) / 46));
      const side = (fract(needle * 0.618) - 0.5) * 2;
      canvas.leaf({ x, y, angle: side * 1.35, length: 0.34 + random() * 0.12, outline: OUTLINES.needle, tone: random(), veins: 0 });
    }
  },
  scale: (canvas, random) => {
    for (let shoot = 0; shoot < 13; shoot += 1) {
      const angle = lerp(-0.95, 0.95, shoot / 12);
      const size = 0.9 - Math.abs(angle) * 0.36;
      const at = (t: number): readonly [number, number] => [0.5 + Math.sin(angle * (0.35 + 0.65 * t)) * size * t, 0.01 + Math.cos(angle * (0.35 + 0.65 * t)) * size * t];
      for (let scale = 0; scale < 30; scale += 1) {
        const t = scale / 30;
        const [x, y] = at(t);
        canvas.leaf({ x, y, angle: angle + (scale % 2 === 0 ? 0.55 : -0.55), length: 0.095 * (1 - t * 0.3), outline: ovate(0.2, 0.7, 0.7), tone: random(), veins: 0 });
      }
    }
  },
  blossom: (canvas, random) => {
    const at = bend(0.03, 0.8);
    canvas.twig([0, 0.33, 0.66, 1].map(at), 0.012, 0.005);
    for (let flower = 0; flower < 15; flower += 1) {
      const [x, y] = at(lerp(0.18, 1, flower / 14));
      const angle = flower * GOLDEN_ANGLE;
      const [cx, cy] = [x + Math.sin(angle) * 0.17, y + Math.cos(angle) * 0.1 + 0.02];
      const turn = random() * TAU;
      const tone = random();
      for (let petal = 0; petal < 5; petal += 1) {
        canvas.leaf({ x: cx, y: cy, angle: turn + (petal / 5) * TAU, length: 0.088, outline: OUTLINES.petal, tone, veins: 0 });
      }
    }
  },
  feather: (canvas, random) => branched(canvas, random, { outline: ovate(0.1, 0.8, 0.7), twigs: 11, leaves: 17, length: 0.085, angle: 1.05, veins: 0 }),
  // Skeins of hanging moss, foot down like every picture: fine threads that part and end one by one, so that a curtain has no cut edge.
  beard: (canvas, random) => {
    const skeins = 12;
    for (let skein = 0; skein < skeins; skein += 1) {
      const root = lerp(0.07, 0.93, (skein + 0.2 + random() * 0.6) / skeins);
      const reach = [0.95, 0.4, 0.66, 0.28, 0.84, 0.52, 0.74, 0.35, 0.9, 0.46, 0.6, 0.3][skein] * (0.85 + random() * 0.18);
      const [width, sway, phase, start] = [lerp(0.03, 0.055, random()), 0.012 + random() * 0.02, random() * TAU, random() * 0.06];
      for (let thread = 0; thread < 34; thread += 1) {
        const across = random() + random() - 1;
        const [own, fray, tone] = [reach * lerp(1, 0.55, Math.abs(across)) * (0.45 + random() * 0.6), (random() - 0.5) * 0.07, random()];
        const at = (t: number): readonly [number, number] => [
          clamp(root + sway * Math.sin(t * own * 11 + phase) + across * width * (1 - 0.35 * t) + fray * t * t, 0.01, 0.99),
          start * Math.abs(across) + t * Math.min(own, 0.96)
        ];
        canvas.twig(Array.from({ length: 11 }, (_, step) => at(step / 10)), 0.0036, 0.0012, { tone, light: 0.3 + 0.34 * tone });
      }
    }
  },
  spray: (canvas, random) => fineSpray(canvas, random, { outline: OUTLINES.small, shoots: 13, offshoots: 4, length: 0.039, spacing: 0.6, breadth: 0.47 }),
  lace: (canvas, random) => fineSpray(canvas, random, { outline: OUTLINES.lace, shoots: 13, offshoots: 5, length: 0.036, spacing: 0.36, breadth: 0.48 }),
  bough: (canvas, random) => leafMass(canvas, random, { outline: OUTLINES.small, length: 0.082, shoots: 11, spread: 1.4, thick: 0.1, leaves: 30, open: 1.6, forks: 4 }),
  plume: (canvas, random) => leafMass(canvas, random, { outline: OUTLINES.lace, length: 0.036, shoots: 19, spread: 1.4, thick: 0.05, leaves: 150, open: 1.1, forks: 6 }),
  brush: (canvas, random) => leafMass(canvas, random, { outline: OUTLINES.bristle, length: 0.042, shoots: 21, spread: 1.25, thick: 0.035, leaves: 210, open: 0.9, forks: 7 }),
  heather: (canvas, random) => {
    for (let shoot = 0; shoot < 9; shoot += 1) {
      const angle = lerp(-0.8, 0.8, shoot / 8);
      needles(canvas, random, [[0.5, 0.01], [0.5 + Math.sin(angle) * 0.72, 0.01 + Math.cos(angle) * 0.9]], 64, 0.06, 0.95);
    }
  }
};

/** Pictures of many tiny leaves. */
const FINE_KINDS: ReadonlySet<LeafKind> = new Set(['spray', 'lace', 'beard', 'bough', 'plume', 'brush']);
/** How many times more pixels a side pictures of fine parts have. */
const FINE_SCALE = 2;

export const isFineLeaf = (kind: LeafKind): boolean => FINE_KINDS.has(kind);

export const leafPictureSize = (kind: LeafKind, size: number): number => (isFineLeaf(kind) || kind === 'spruce' ? size * FINE_SCALE : size);

export const LEAF_KINDS = Object.keys(DRAWINGS) as LeafKind[];

/** Share of a picture that survives the alpha test when alpha is scaled. */
function coverage(data: Uint8Array, scale: number): number {
  const threshold = LEAF_ALPHA_TEST * 255;
  let covered = 0;
  for (let at = 3; at < data.length; at += 4) {
    covered += data[at] * scale > threshold ? 1 : 0;
  }
  return covered / (data.length / 4);
}

/**
 * Halves a picture. Averaging alone thins leaves until far crowns go bald, so
 * each step scales alpha back to the coverage of the full picture.
 */
function halve(data: Uint8Array, size: number, wanted: number): Uint8Array {
  const half = size / 2;
  const next = new Uint8Array(half * half * 4);
  for (let y = 0; y < half; y += 1) {
    for (let x = 0; x < half; x += 1) {
      const from = [0, 1, size, size + 1].map((step) => (y * 2 * size + x * 2 + step) * 4);
      const weight = from.reduce((sum, at) => sum + data[at + 3] + 1, 0);
      const to = (y * half + x) * 4;
      for (let part = 0; part < 3; part += 1) {
        next[to + part] = Math.round(from.reduce((sum, at) => sum + data[at + part] * (data[at + 3] + 1), 0) / weight);
      }
      next[to + 3] = Math.round(from.reduce((sum, at) => sum + data[at + 3], 0) / 4);
    }
  }
  let [low, high] = [0.25, 6];
  for (let step = 0; step < 12; step += 1) {
    const middle = (low + high) / 2;
    if (coverage(next, middle) < wanted) {
      low = middle;
    } else {
      high = middle;
    }
  }
  for (let at = 3; at < next.length; at += 4) {
    next[at] = Math.min(255, Math.round(next[at] * high));
  }
  return next;
}

const cache = new Map<string, LeafPixels>();

export function createLeafPixels(kind: LeafKind, size = 256): LeafPixels {
  if (size < 16 || (size & (size - 1)) !== 0) {
    throw new Error('A leaf picture needs a power of two of at least 16 pixels a side.');
  }
  const key = `${kind}:${size}`;
  const known = cache.get(key);
  if (known !== undefined) {
    return known;
  }
  const canvas = new LeafCanvas(size);
  DRAWINGS[kind](canvas, createRandom(seedFrom(kind)));
  const levels = [canvas.finish()];
  const wanted = coverage(levels[0], 1);
  for (let side = size; side > 1; side /= 2) {
    levels.push(halve(levels[levels.length - 1], side, wanted));
  }
  const pixels: LeafPixels = { kind, size, levels };
  cache.set(key, pixels);
  return pixels;
}
