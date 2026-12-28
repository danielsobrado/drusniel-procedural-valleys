import { BufferAttribute, BufferGeometry, Mesh } from 'three/webgpu';
import { smoothstep } from '../../core/math';
import { fractalNoise, gradientNoise } from '../../core/noise';
import { HILL_REACH } from '../../valley/hills';
import type { ValleyRecipe } from '../../valley/ValleyRecipe';

/** Points along the range and up its near side; metres it is wide and deep, and that it stands before the end of the sea. */
const RANGE = { columns: 260, rows: 22, wide: 780, deep: 120, before: 135, foot: 6 } as const;

/** Share of the full height at a place along and across the range: summits of uneven height with sharp ribs between them. */
function summit(x: number, across: number, seed: number): number {
  const u = x + seed * 37;
  const rib = (rate: number, shift: number): number => 1 - Math.abs(gradientNoise(u * rate + shift, across * rate * 1.6 - shift) * 2 - 1) * 2;
  const mass = 0.62 + (gradientNoise(u * 0.0075, 3.7) - 0.5) * 1.3;
  const up = smoothstep(0, 1, across / RANGE.deep) * 0.45 + (across / RANGE.deep) * 0.55;
  return up * (mass + rib(0.021, 5.3) * 0.24 + rib(0.055, 19.1) * 0.13 + fractalNoise(u * 0.12, across * 0.12, 3) * 0.16);
}

/** Mountains on the far side of a sea, as high as its land asks; they share the ground's material. Only their near side is made. */
export function createFarRange({ land, seed }: ValleyRecipe, material: Mesh['material']): Mesh | null {
  const { size, length = size, peaks = 0 } = land;
  if (peaks <= 0) {
    return null;
  }
  const { columns, rows, wide, deep, before, foot } = RANGE;
  const front = -length / 2 - HILL_REACH + before;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row += 1) {
    const across = (row / rows) * deep;
    for (let column = 0; column <= columns; column += 1) {
      const x = (column / columns - 0.5) * wide;
      positions.push(x, summit(x, across, seed) * peaks - foot * (1 - row / rows), front - across);
      if (row < rows && column < columns) {
        const at = row * (columns + 1) + column;
        indices.push(at, at + 1, at + columns + 1, at + 1, at + columns + 2, at + columns + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, material);
  mesh.name = 'valley-far-range';
  return mesh;
}
