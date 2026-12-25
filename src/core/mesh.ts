import type { Vec3 } from './math';

/**
 * Geometry as plain arrays, ready for any renderer or to cross a worker.
 *
 * `motion` says how each vertex answers the wind: bend with the whole plant,
 * swing with its branch, phase of that swing, and flutter as a leaf.
 */
export interface PlantMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  readonly colors: Float32Array;
  readonly motion: Float32Array;
  readonly indices: Uint32Array;
}

export interface MeshMetrics {
  readonly vertexCount: number;
  readonly triangleCount: number;
  readonly min: Vec3;
  readonly max: Vec3;
}

export function measureMesh({ positions, indices }: PlantMesh): MeshMetrics {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let index = 0; index < positions.length; index += 1) {
    const axis = index % 3;
    min[axis] = Math.min(min[axis], positions[index]);
    max[axis] = Math.max(max[axis], positions[index]);
  }
  const empty = positions.length === 0;
  return {
    vertexCount: positions.length / 3,
    triangleCount: indices.length / 3,
    min: empty ? [0, 0, 0] : [min[0], min[1], min[2]],
    max: empty ? [0, 0, 0] : [max[0], max[1], max[2]]
  };
}

export const meshBuffers = (mesh: PlantMesh): ArrayBuffer[] =>
  [mesh.positions, mesh.normals, mesh.uvs, mesh.colors, mesh.motion, mesh.indices].map(
    ({ buffer }) => buffer as ArrayBuffer
  );

/** Area-weighted normals; vertices listed twice keep a crease between them. */
export function computeNormals(positions: ArrayLike<number>, indices: ArrayLike<number>): Float32Array {
  const normals = new Float32Array(positions.length);
  for (let index = 0; index < indices.length; index += 3) {
    const [a, b, c] = [indices[index] * 3, indices[index + 1] * 3, indices[index + 2] * 3];
    const ux = positions[b] - positions[a];
    const uy = positions[b + 1] - positions[a + 1];
    const uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a];
    const vy = positions[c + 1] - positions[a + 1];
    const vz = positions[c + 2] - positions[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const at of [a, b, c]) {
      normals[at] += nx;
      normals[at + 1] += ny;
      normals[at + 2] += nz;
    }
  }
  for (let at = 0; at < normals.length; at += 3) {
    const size = Math.hypot(normals[at], normals[at + 1], normals[at + 2]);
    if (size < 1e-12) {
      normals[at + 1] = 1;
      continue;
    }
    normals[at] /= size;
    normals[at + 1] /= size;
    normals[at + 2] /= size;
  }
  return normals;
}

/** Growing lists of vertices that become a `PlantMesh`. */
export class MeshWriter {
  public readonly positions: number[] = [];
  public readonly normals: number[] = [];
  public readonly uvs: number[] = [];
  public readonly colors: number[] = [];
  public readonly motion: number[] = [];
  public readonly indices: number[] = [];

  public get count(): number {
    return this.positions.length / 3;
  }

  public finish(): PlantMesh {
    return {
      positions: Float32Array.from(this.positions),
      normals: Float32Array.from(this.normals),
      uvs: Float32Array.from(this.uvs),
      colors: Float32Array.from(this.colors),
      motion: Float32Array.from(this.motion),
      indices: Uint32Array.from(this.indices)
    };
  }
}
