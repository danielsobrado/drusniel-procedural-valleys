import type { BufferAttribute, BufferGeometry } from 'three/webgpu';
import type { VegetationEnvironment } from '../environment';
import { LOOK_VALUES } from './values';

/** Box round the leaves of a tree. */
export interface CrownBox {
  readonly centre: readonly [number, number, number];
  readonly half: readonly [number, number, number];
}

export function crownBox({ boundingBox }: BufferGeometry): CrownBox {
  if (boundingBox === null) {
    return { centre: [0, 0.5, 0], half: [0.5, 0.5, 0.5] };
  }
  const { min, max } = boundingBox;
  return {
    centre: [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2],
    half: [Math.max(0.01, (max.x - min.x) / 2), Math.max(0.01, (max.y - min.y) / 2), Math.max(0.01, (max.z - min.z) / 2)]
  };
}

/** Face of each leaf at its corners, turned to the side its own normal is on. */
function leafFaces(positions: Float32Array, normals: Float32Array, index: ArrayLike<number>): Float32Array {
  const faces = new Float32Array(positions.length);
  for (let at = 0; at < index.length; at += 3) {
    const [a, b, c] = [index[at] * 3, index[at + 1] * 3, index[at + 2] * 3];
    const [ux, uy, uz] = [positions[b] - positions[a], positions[b + 1] - positions[a + 1], positions[b + 2] - positions[a + 2]];
    const [vx, vy, vz] = [positions[c] - positions[a], positions[c + 1] - positions[a + 1], positions[c + 2] - positions[a + 2]];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const corner of [a, b, c]) {
      const side = x * normals[corner] + y * normals[corner + 1] + z * normals[corner + 2] < 0 ? -1 : 1;
      faces[corner] += x * side;
      faces[corner + 1] += y * side;
      faces[corner + 2] += z * side;
    }
  }
  return faces;
}

/**
 * Normals that show single leaves near by and the whole crown from afar. Levels
 * of detail already go by distance, so each carries its share in its mesh and
 * no pixel has to work it out.
 */
export function blendCrownNormals(positions: Float32Array, normals: Float32Array, index: ArrayLike<number>, { centre, half }: CrownBox, detail: number): Float32Array {
  const { rows } = LOOK_VALUES.crownNormals;
  const [leaf, cluster, crown] = rows[Math.min(detail, rows.length - 1)];
  const faces = leafFaces(positions, normals, index);
  const blended = new Float32Array(normals.length);
  const unit = (x: number, y: number, z: number, share: number): readonly [number, number, number] => {
    const scale = share / Math.max(1e-6, Math.hypot(x, y, z));
    return [x * scale, y * scale, z * scale];
  };
  for (let at = 0; at < normals.length; at += 3) {
    const parts = [
      unit(faces[at], faces[at + 1], faces[at + 2], leaf),
      unit(normals[at], normals[at + 1], normals[at + 2], cluster),
      unit((positions[at] - centre[0]) / half[0] ** 2, (positions[at + 1] - centre[1]) / half[1] ** 2, (positions[at + 2] - centre[2]) / half[2] ** 2, crown)
    ];
    blended.set(unit(parts[0][0] + parts[1][0] + parts[2][0], parts[0][1] + parts[1][1] + parts[2][1], parts[0][2] + parts[1][2] + parts[2][2], 1), at);
  }
  return blended;
}

/** Keep the normals of a crown's mesh as the feature asks. */
export function followCrownNormals(environment: VegetationEnvironment, geometry: BufferGeometry, detail: number): void {
  const normals = geometry.getAttribute('normal') as BufferAttribute;
  const plain = normals.array as Float32Array;
  let blended: Float32Array | null = null;
  let shown = false;
  environment.features.follow(geometry as never, () => {
    const wanted = environment.features.has('crownNormals');
    if (wanted === shown) {
      return;
    }
    shown = wanted;
    blended ??= blendCrownNormals(geometry.getAttribute('position').array as Float32Array, plain.slice(), geometry.getIndex()?.array ?? [], crownBox(geometry), detail);
    const kept = plain.slice();
    plain.set(blended);
    blended = kept;
    normals.needsUpdate = true;
  });
}
