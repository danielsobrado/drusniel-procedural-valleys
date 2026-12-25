import { BufferAttribute, BufferGeometry } from 'three/webgpu';
import type { PlantMesh } from '../../core/mesh';

/**
 * Wrap a generated mesh; the arrays are used as they are, without copies. `reach`
 * turns shares of movement into metres, so plants of any height share a material.
 */
export function toGeometry(mesh: PlantMesh, name = '', reach = 1): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.name = name;
  geometry.setAttribute('position', new BufferAttribute(mesh.positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(mesh.normals, 3));
  geometry.setAttribute('uv', new BufferAttribute(mesh.uvs, 2));
  geometry.setAttribute('color', new BufferAttribute(mesh.colors, 3));
  geometry.setAttribute('motion', new BufferAttribute(reach === 1 ? mesh.motion : reachOf(mesh.motion, reach), 4));
  const small = mesh.positions.length / 3 < 65536;
  geometry.setIndex(new BufferAttribute(small ? Uint16Array.from(mesh.indices) : mesh.indices, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

function reachOf(motion: Float32Array, reach: number): Float32Array {
  return motion.map((value, index) => (index % 4 === 2 ? value : value * reach));
}
