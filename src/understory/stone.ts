import type { Rgb } from '../core/color';
import { hexColor as C } from '../core/color';
import { clamp, normalize, smoothstep, TAU, type Vec3 } from '../core/math';
import { hashUnit } from '../core/random';
import type { OrganicMeshBuilder } from './OrganicMeshBuilder';

export interface StoneShape {
  readonly seed: number;
  /** Where its middle lies; metres. */
  readonly center: Vec3;
  /** Half its extent along x, y and z. */
  readonly size: Vec3;
  readonly turn?: number;
  /** Faces it broke along: few make a crag, many a worn boulder. */
  readonly faces?: number;
  /** 0 leaves edges sharp, 1 rounds them right off. */
  readonly worn?: number;
  readonly tones?: readonly [Rgb, Rgb];
  /** Share of what faces up that carries moss. */
  readonly moss?: number;
  readonly rows?: number;
  readonly sides?: number;
}

const GREY = [C('#4f4b44'), C('#8b867b')] as const;
const MOSS = [C('#2f3d18'), C('#5f6e2c')] as const;

/** Slow waves that differ in every direction, about -1 to 1. */
function waves(x: number, y: number, z: number, seed: number, frequency: number): number {
  const s = seed * 1.7;
  return (
    (Math.sin(x * frequency + 1.3 * y * frequency + s) * Math.cos(z * frequency * 1.1 - y * frequency * 0.7 + s * 2.1) +
      0.5 * Math.sin(x * frequency * 2.3 - z * frequency * 1.9 + s * 0.6) * Math.cos(y * frequency * 2.7 + s)) /
    1.5
  );
}

/**
 * A stone cut out of a ball by planes, then worn. Unlike a ball with noise on it,
 * that gives the flats, ledges and corners broken rock has.
 */
export function addStone(b: OrganicMeshBuilder, { seed, center, size, turn = 0, faces = 11, worn = 0.35, tones = GREY, moss = 0.6, rows = 15, sides = 22 }: StoneShape): void {
  const planes = Array.from({ length: faces }, (_, face) => {
    const up = 1 - (2 * (face + 0.5)) / faces;
    const round = face * 2.399963 + hashUnit(seed, face, 1) * 1.4;
    const flat = Math.sqrt(1 - up * up);
    return { normal: normalize([Math.cos(round) * flat, up + (hashUnit(seed, face, 2) - 0.5) * 0.5, Math.sin(round) * flat]), depth: 0.62 + 0.3 * hashUnit(seed, face, 3) };
  });
  // Many planes at a small distance blend like worn edges, a sharp power keeps them.
  const power = 34 - 27 * worn;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  b.addSurface({
    rows,
    sides,
    at: (round, along) => {
      const lift = along * Math.PI;
      const angle = round * TAU;
      const [x, y, z] = [Math.sin(lift) * Math.cos(angle), -Math.cos(lift), Math.sin(lift) * Math.sin(angle)];
      const cut = planes.reduce((sum, { normal, depth }) => sum + Math.max(0, (x * normal[0] + y * normal[1] + z * normal[2]) / depth) ** power, 0);
      const radius = cut ** (-1 / power) * (1 + 0.045 * waves(x, y, z, seed, 5.2));
      const [px, py, pz] = [x * radius * size[0], y * radius * size[1], z * radius * size[2]];
      const layer = 0.5 + 0.5 * waves(x * 0.3, y * 2.2, z * 0.3, seed + 3, 3.1);
      const color = tones[0].clone().lerp(tones[1], clamp(0.25 + 0.4 * layer + 0.35 * waves(x, y, z, seed + 9, 3.4)));
      const grown = smoothstep(0.62 - moss * 0.75, 1.05 - moss * 0.6, y + 0.35 * waves(x, y, z, seed + 5, 4.3));
      color.lerp(MOSS[0].clone().lerp(MOSS[1], clamp(0.5 + 0.5 * waves(x, y, z, seed + 7, 6))), moss <= 0 ? 0 : grown * 0.9);
      return { place: [center[0] + px * cos - pz * sin, center[1] + py, center[2] + px * sin + pz * cos], color };
    }
  });
}
