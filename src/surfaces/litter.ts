import { hexColor } from '../core/color';
import { clamp, lerp, smoothstep, TAU } from '../core/math';
import { createRandom, seedFrom } from '../core/random';

/** Fallen leaves drawn from their outlines into a picture that repeats without a seam. */
export interface LitterPixels {
  readonly size: number;
  /** Square root of the linear colour, and the leaf's place in the heap: 0 is bare soil, 1 the topmost leaf. */
  readonly albedoOrder: Uint8Array;
  /** Slope of the surface along x and y round 128, and the light between the leaves. */
  readonly slopeShade: Uint8Array;
}

/** Metres of ground in one repeat. */
export const LITTER_METRES = 2.2;
const LEAVES = 2900;
const LENGTHS = [0.045, 0.115] as const;
const TONES = ['#6d4a2c', '#8a6238', '#9c7442', '#5a3d26', '#a8824e', '#7a5a3a', '#4d3826', '#87754a'];
/** Metres round a leaf that lie in its shadow. */
const SHADOW = 0.009;

export function createLitterPixels(size = 1024): LitterPixels {
  const random = createRandom(seedFrom('litter'));
  const albedoOrder = new Uint8Array(size * size * 4);
  const slopeShade = new Uint8Array(size * size * 4);
  for (let at = 0; at < slopeShade.length; at += 4) {
    slopeShade.set([128, 128, 255, 255], at);
  }
  const tones = TONES.map(hexColor);
  const scale = size / LITTER_METRES;
  for (let leaf = 0; leaf < LEAVES; leaf += 1) {
    const [cx, cy, turn] = [random() * size, random() * size, random() * TAU];
    const length = lerp(...LENGTHS, random() ** 1.4) * scale;
    const [broad, lobes, curl] = [lerp(0.2, 0.34, random()), random() < 0.45 ? 0.24 : 0, lerp(-1, 1.3, random())];
    const [tiltX, tiltY] = [(random() - 0.5) * 0.9, (random() - 0.5) * 0.9];
    const tone = tones[Math.floor(random() * tones.length)].clone().multiplyScalar(lerp(0.65, 1.3, random()));
    const order = 40 + (215 * (leaf + 1)) / LEAVES;
    const [dx, dy] = [Math.cos(turn), Math.sin(turn)];
    const rim = SHADOW * scale;
    const reach = Math.ceil(length / 2 + rim + 1);
    for (let row = -reach; row <= reach; row += 1) {
      for (let column = -reach; column <= reach; column += 1) {
        const s = (column * dx + row * dy) / length + 0.5;
        const t = (row * dx - column * dy) / length;
        const bent = t - 0.05 * Math.sin(s * 5 + turn);
        const inside = clamp(s);
        const half = broad * Math.sin(Math.PI * inside ** 0.85) ** 0.8 * (1 - lobes * 0.5 + lobes * Math.abs(Math.sin(inside * 13)));
        const edge = Math.max(Math.abs(bent) - half, -s, s - 1) * length;
        if (edge > rim) {
          continue;
        }
        const at = ((((Math.round(cy) + row) % size) + size) % size) * size * 4 + ((((Math.round(cx) + column) % size) + size) % size) * 4;
        if (edge > 0) {
          slopeShade[at + 2] *= lerp(0.62, 1, edge / rim);
          continue;
        }
        const across = bent / Math.max(half, 0.02);
        const rib = smoothstep(0.03, 0.008, Math.abs(bent));
        const vein = smoothstep(0.75, 1, Math.abs(Math.sin((s * 8 - Math.abs(bent) * 9) * Math.PI)));
        const light = 1 + rib * 0.25 - vein * 0.12 + across ** 4 * 0.12 + (across > 0 ? 0.05 : -0.05);
        albedoOrder.set([tone.r, tone.g, tone.b].map((value) => Math.round(255 * Math.sqrt(clamp(value * light)))), at);
        albedoOrder[at + 3] = order;
        // A dry leaf curls across its midrib.
        const roll = across * curl * 0.8 + (across > 0 ? 0.22 : -0.22);
        slopeShade[at] = 128 + 127 * clamp(tiltX - dy * roll, -1, 1);
        slopeShade[at + 1] = 128 + 127 * clamp(tiltY + dx * roll, -1, 1);
        slopeShade[at + 2] = 255;
      }
    }
  }
  return { size, albedoOrder, slopeShade };
}
