export type Vec3 = readonly [number, number, number];
/** A point as authored in plant code, where literals widen to `number[]`. */
export type Point = readonly number[];

export const TAU = Math.PI * 2;
/** Turn that spreads any number of things round a stem without a lattice. */
export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));
export const lerp = (from: number, to: number, share: number): number => from + (to - from) * share;
export const fract = (value: number): number => value - Math.floor(value);

export function smoothstep(low: number, high: number, value: number): number {
  const t = clamp((value - low) / (high - low));
  return t * t * (3 - 2 * t);
}

export const add = (a: Point, b: Point): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Point, b: Point): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Point, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: Point, b: Point): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const length = (a: Point): number => Math.hypot(a[0], a[1], a[2]);
export const mixVec = (a: Point, b: Point, t: number): Vec3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t)
];
/** `a + b * s`. */
export const along = (a: Point, b: Point, s: number): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const cross = (a: Point, b: Point): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];

export function normalize(a: Point): Vec3 {
  const size = length(a);
  return size < 1e-9 ? [0, 1, 0] : [a[0] / size, a[1] / size, a[2] / size];
}

/** Two unit axes across a direction. */
export function acrossAxes(direction: Point): readonly [Vec3, Vec3] {
  const reference: Vec3 = Math.abs(direction[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
  const side = normalize(cross(reference, direction));
  return [side, cross(side, direction)];
}

/** Turns a vector round a unit axis. */
export function rotateAbout(v: Point, axis: Point, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const turned = cross(axis, v);
  const kept = dot(axis, v) * (1 - c);
  return [
    v[0] * c + turned[0] * s + axis[0] * kept,
    v[1] * c + turned[1] * s + axis[1] * kept,
    v[2] * c + turned[2] * s + axis[2] * kept
  ];
}

/** Applies X, then Y, then Z turns the way Three.js applies an `XYZ` Euler. */
export function rotateEuler(v: Point, [x, y, z]: Point): Vec3 {
  return rotateAbout(rotateAbout(rotateAbout(v, [0, 0, 1], z), [0, 1, 0], y), [1, 0, 0], x);
}
