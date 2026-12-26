import { lerp, TAU } from './math';

/** Direction at a lattice point, 0..1. Whole numbers, so both machines get the very same one. */
function latticeTurn(x: number, z: number): number {
  let hash = Math.imul(x, 0x9e3779b1) ^ Math.imul(z, 0x85ebca77);
  hash = Math.imul(hash ^ (hash >>> 15), 0xc2b2ae3d);
  return ((hash ^ (hash >>> 13)) & 0xffff) / 65536;
}

/**
 * Gradient noise in about 0..1, centred on 0.5. `three/noise.ts` holds the same
 * function for the graphics card, and the two must agree: plants are placed with
 * one and coloured with the other. The world builder's version drew faint stripes
 * across plains, because its hash repeated along one direction.
 */
export function gradientNoise(x: number, z: number): number {
  const cellX = Math.floor(x);
  const cellZ = Math.floor(z);
  const u = x - cellX;
  const v = z - cellZ;
  const fade = (t: number): number => t * t * (3 - 2 * t);
  const corner = (dx: number, dz: number): number => {
    const angle = latticeTurn(cellX + dx, cellZ + dz) * TAU;
    return Math.cos(angle) * (u - dx) + Math.sin(angle) * (v - dz);
  };
  return (
    lerp(
      lerp(corner(0, 0), corner(1, 0), fade(u)),
      lerp(corner(0, 1), corner(1, 1), fade(u)),
      fade(v)
    ) + 0.5
  );
}

/** Octaves of gradient noise round 0. */
export function fractalNoise(x: number, z: number, octaves: number): number {
  let sum = 0;
  let weight = 1;
  let size = 1;
  for (let octave = 0; octave < octaves; octave += 1) {
    sum += (gradientNoise(x * size + octave * 17.3, z * size - octave * 9.1) - 0.5) * weight;
    weight *= 0.5;
    size *= 2.03;
  }
  return sum;
}

/**
 * A square of gradient noise that repeats after `cells`, with `texels` numbers
 * along each cell. A number lies in the middle of its texel.
 */
export function periodicNoise(cells: number, texels: number): Float32Array {
  const side = cells * texels;
  const slopes = new Float32Array(cells * cells * 2);
  for (let index = 0; index < cells * cells; index += 1) {
    const angle = latticeTurn(index % cells, Math.floor(index / cells)) * TAU;
    slopes.set([Math.cos(angle), Math.sin(angle)], index * 2);
  }
  const along = Float32Array.from({ length: texels }, (_, texel) => (texel + 0.5) / texels);
  const fades = along.map((t) => t * t * (3 - 2 * t));
  const values = new Float32Array(side * side);
  for (let row = 0; row < side; row += 1) {
    const z = Math.floor(row / texels);
    const v = along[row % texels];
    const low = z * cells;
    const high = ((z + 1) % cells) * cells;
    for (let x = 0; x < cells; x += 1) {
      const next = (x + 1) % cells;
      const [a, b, c, d] = [(low + x) * 2, (low + next) * 2, (high + x) * 2, (high + next) * 2];
      for (let texel = 0; texel < texels; texel += 1) {
        const u = along[texel];
        const near = lerp(slopes[a] * u + slopes[a + 1] * v, slopes[b] * (u - 1) + slopes[b + 1] * v, fades[texel]);
        const far = lerp(slopes[c] * u + slopes[c + 1] * (v - 1), slopes[d] * (u - 1) + slopes[d + 1] * (v - 1), fades[texel]);
        values[row * side + x * texels + texel] = lerp(near, far, fades[row % texels]) + 0.5;
      }
    }
  }
  return values;
}
