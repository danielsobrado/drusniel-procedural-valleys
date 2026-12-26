import { clamp, normalize, type Vec3 } from '../core/math';

/** Ways light comes down to a leaf: straight, slanting, and a little from the side. */
const DIRECTIONS: readonly (readonly [Vec3, number])[] = [
  [[0, 1, 0], 0.28],
  ...[0, 1, 2, 3].map((quarter): readonly [Vec3, number] => {
    const angle = (quarter * Math.PI) / 2 + 0.6;
    return [normalize([Math.cos(angle), 0.9, Math.sin(angle)]), 0.13];
  }),
  ...[0, 1, 2].map((third): readonly [Vec3, number] => {
    const angle = (third * Math.PI * 2) / 3;
    return [normalize([Math.cos(angle), 0.12, Math.sin(angle)]), 0.0667];
  })
];

const STEPS = 7;
/** Share of the light one full cell of leaves takes away. */
const SHADE = 0.042;
const DARKEST = 0.22;

/**
 * Share of the sky each spray sees through the rest of the crown, from a coarse
 * count of leaves along a few directions. It is the only occlusion foliage gets:
 * the world builder multiplied several masks together and lost its leaf colours.
 * `cover` is how much light one spray takes against a common one.
 */
export function bakeSkyLight(places: readonly Vec3[], leafSize: number, cover = 1): Float32Array {
  const light = new Float32Array(places.length).fill(1);
  if (places.length === 0) {
    return light;
  }
  const cell = Math.max(leafSize * 1.15, 0.05);
  const counts = new Map<number, number>();
  const key = (x: number, y: number, z: number): number => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512);
  const at = ([x, y, z]: Vec3): number => key(Math.floor(x / cell), Math.floor(y / cell), Math.floor(z / cell));
  for (const place of places) {
    const own = at(place);
    counts.set(own, (counts.get(own) ?? 0) + 1);
  }
  places.forEach((place, index) => {
    let sum = 0;
    for (const [[dx, dy, dz], weight] of DIRECTIONS) {
      let crossed = (counts.get(at(place)) ?? 1) * 0.25;
      for (let step = 1; step <= STEPS; step += 1) {
        const reach = step * cell;
        crossed += counts.get(at([place[0] + dx * reach, place[1] + dy * reach, place[2] + dz * reach])) ?? 0;
      }
      sum += weight * Math.exp(-crossed * SHADE * cover);
    }
    light[index] = clamp(DARKEST + (1 - DARKEST) * sum * 1.12);
  });
  return light;
}
