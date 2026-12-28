import { BufferAttribute, BufferGeometry, Mesh } from 'three/webgpu';
import { HILL_REACH, hillHeight } from '../../valley/hills';
import type { ValleyRecipe } from '../../valley/ValleyRecipe';
import { ValleyTerrain } from '../../valley/ValleyTerrain';

const RINGS = 26;
/** Metres between the points of the innermost ring. */
const SPACING = 4.5;
/** The same for sides of broken rock, whose ledges need closer points. */
const CRAGS = { rings: 42, spacing: 3.9 } as const;
/** Metres the innermost ring lies inside the valley's own ground, and below it. */
const TUCK = 1.2;

/** Points round a rectangle, against the clock as seen from above, with the way out from each. */
function borderOf(halfX: number, halfZ: number, spacing: number): { x: number; z: number; outX: number; outZ: number }[] {
  const round = 4 * (halfX + halfZ);
  const count = Math.max(48, Math.round(round / spacing));
  // Its ends open like a fan; the long sides go straight out.
  const spine = Math.min(halfX, halfZ);
  return Array.from({ length: count }, (_, index) => {
    let along = (index / count) * round;
    let [x, z] = [halfX, -halfZ];
    for (const [dx, dz, side] of [[0, 1, 2 * halfZ], [-1, 0, 2 * halfX], [0, -1, 2 * halfZ], [1, 0, 2 * halfX]]) {
      const walked = Math.min(along, side);
      [x, z, along] = [x + dx * walked, z + dz * walked, along - walked];
    }
    const [cx, cz] = [halfX - spine, halfZ - spine];
    const [outX, outZ] = [x - Math.min(cx, Math.max(-cx, x)), z - Math.min(cz, Math.max(-cz, z))];
    const reach = Math.hypot(outX, outZ);
    return { x, z, outX: outX / reach, outZ: outZ / reach };
  });
}

/**
 * Hills that carry the valley on to the horizon. They follow the same terrain
 * and share the ground's material, whose map then repeats its border cells.
 */
export function createSurroundings({ land, path, seed }: ValleyRecipe, material: Mesh['material']): Mesh {
  const terrain = new ValleyTerrain(land, seed, path);
  const { size, length = size } = land;
  const { rings, spacing } = (land.crags ?? 0) > 0 ? CRAGS : { rings: RINGS, spacing: SPACING };
  const border = borderOf(size / 2 - TUCK, length / 2 - TUCK, spacing);
  const sides = border.length;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const out = HILL_REACH * (ring / rings) ** 2.1;
    border.forEach(({ x: fromX, z: fromZ, outX, outZ }, side) => {
      const [x, z] = [fromX + outX * out, fromZ + outZ * out];
      positions.push(x, hillHeight(terrain, x, z) - (ring === 0 ? 0.12 : 0), z);
      const a = ring * sides + side;
      const b = ring * sides + ((side + 1) % sides);
      if (ring < rings) {
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, material);
  mesh.name = 'valley-surroundings';
  mesh.receiveShadow = false;
  return mesh;
}
