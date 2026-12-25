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
