import { clamp, lerp, smoothstep } from '../core/math';

/** Numbers of the blade outlines, shared by the shader and its twin below. */
export const SILHOUETTE = {
  sheathWidth: 0.58,
  shoulderHeight: 0.3,
  slenderTaper: [0.64, 1],
  sedgeTaper: [1.65, 3.2],
  sedgeWidth: [0.52, 0.64],
  stalk: [0.16, 0.1],
  headPeak: [0.74, 0.84],
  headWidth: [0.34, 0.46],
  headSpread: 0.14,
  petiole: 0.08,
  leafPeak: [0.28, 0.44],
  leafWidth: [0.34, 0.5],
  leafTip: 1.45,
  broadTip: [1.05, 1.38],
  strapTaper: [2.2, 3.6],
  strapWidth: [0.56, 0.72]
} as const;

/** Outline codes in the shader; a seed head is worn by single stems of any grass. */
export const OUTLINE_CODES = { slender: 0, reed: 1, broadleaf: 2, lance: 3, strap: 4, seedHead: 5 } as const;
export type Outline = keyof typeof OUTLINE_CODES;

const between = ([low, high]: readonly [number, number], share: number): number => lerp(low, high, share);

/** Half width of a blade at height `r`, 0..1, for a blade's own `variation`. */
export function bladeSilhouette(outline: Outline, r: number, variation = 0.5): number {
  const s = SILHOUETTE;
  const ratio = clamp(r);
  switch (outline) {
    case 'slender':
      return lerp(s.sheathWidth, 1, smoothstep(0, s.shoulderHeight, ratio)) * (1 - ratio) ** between(s.slenderTaper, variation);
    case 'reed':
      return (1 - ratio ** between(s.sedgeTaper, variation)) * between(s.sedgeWidth, variation);
    case 'seedHead': {
      const distance = (ratio - between(s.headPeak, variation)) / s.headSpread;
      const head = Math.exp(-distance * distance) * between(s.headWidth, variation);
      return (between(s.stalk, ratio) + head) * (0.2 + 0.8 * (1 - clamp((ratio - 0.9) / 0.1)));
    }
    case 'broadleaf':
      return Math.sqrt(Math.max(0, 1 - ratio * ratio)) * (1 - ratio * 0.22) ** between(s.broadTip, variation) * 0.85;
    case 'lance': {
      const peak = between(s.leafPeak, variation);
      const body = clamp(ratio / peak) ** 0.72 * clamp((1 - ratio) / (1 - peak)) ** s.leafTip;
      return Math.max(s.petiole * (1 - ratio), body * between(s.leafWidth, variation));
    }
    case 'strap':
      return (1 - ratio ** between(s.strapTaper, variation)) * between(s.strapWidth, variation);
  }
}
