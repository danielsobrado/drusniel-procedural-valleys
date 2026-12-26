import { BufferAttribute, BufferGeometry, Sphere } from 'three/webgpu';
import { SOLID_COVER } from './crownShadow';

/**
 * One body that throws the shadow of a whole plant: a crown's shadow shape, if
 * it has one, and coarse meshes such as its trunk. The coarse meshes let no light through.
 */
export function silhouetteGeometry(name: string, solids: readonly BufferGeometry[], crown: BufferGeometry | null = null): BufferGeometry {
  const parts = crown === null ? solids : [crown, ...solids];
  const vertices = parts.reduce((sum, part) => sum + part.getAttribute('position').count, 0);
  const positions = new Float32Array(vertices * 3);
  const covers = new Float32Array(vertices).fill(SOLID_COVER);
  const index: number[] = [];
  let from = 0;
  for (const part of parts) {
    const position = part.getAttribute('position');
    positions.set(position.array as Float32Array, from * 3);
    if (part === crown) {
      covers.set(crown.getAttribute('cover').array as Float32Array, from);
    }
    for (const corner of part.getIndex()?.array ?? []) {
      index.push(corner + from);
    }
    from += position.count;
  }
  const geometry = new BufferGeometry();
  geometry.name = `${name}-shadow`;
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('cover', new BufferAttribute(covers, 1));
  geometry.setIndex(index);
  geometry.boundingSphere = parts.reduce((all, { boundingSphere }) => (boundingSphere === null ? all : all.union(boundingSphere)), new Sphere());
  return geometry;
}
