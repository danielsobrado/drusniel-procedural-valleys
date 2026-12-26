import { BufferAttribute, BufferGeometry, Mesh } from 'three/webgpu';
import { smoothstep, TAU } from '../../core/math';
import { createRandom } from '../../core/random';
import { ROOF_REACH, roofHeight } from '../../valley/roof';
import type { ValleyRecipe } from '../../valley/ValleyRecipe';

/** Points across the roof, and stones that hang from it: how many, their sides and the rings of each. */
const ROOF = { across: 46, stones: 140, sides: 6, rings: 3 } as const;

/** The rock over a cavern with stones that hang from it, seen from below. It wears the ground's material, which is bare rock where it is steep. */
export function createRoof(recipe: ValleyRecipe, material: Mesh['material']): Mesh {
  const { size, length = size, roof = 0 } = recipe.land;
  const positions: number[] = [];
  const indices: number[] = [];
  const { across, stones, sides, rings } = ROOF;
  const [halfX, halfZ] = [(size / 2) * ROOF_REACH, (length / 2) * ROOF_REACH];
  for (let row = 0; row <= across; row += 1) {
    for (let column = 0; column <= across; column += 1) {
      const [x, z] = [((column / across) * 2 - 1) * halfX, ((row / across) * 2 - 1) * halfZ];
      positions.push(x, roofHeight(recipe, x, z), z);
      if (row < across && column < across) {
        const at = row * (across + 1) + column;
        indices.push(at, at + 1, at + across + 1, at + 1, at + across + 2, at + across + 1);
      }
    }
  }
  const random = createRandom(recipe.seed + 77);
  for (let stone = 0; stone < stones; stone += 1) {
    const [x, z] = [(random() * 2 - 1) * size * 0.52, (random() * 2 - 1) * length * 0.52];
    const top = roofHeight(recipe, x, z);
    const long = roof * (0.12 + 0.42 * random() ** 2);
    const wide = long * (0.1 + 0.12 * random()) + 0.25;
    const bow = random() * TAU;
    const start = positions.length / 3;
    for (let ring = 0; ring <= rings; ring += 1) {
      const share = ring / rings;
      const out = wide * (2.4 * (1 - smoothstep(0, 0.3, share)) + (1 - share) ** 0.8 + 0.03);
      for (let side = 0; side <= sides; side += 1) {
        const angle = (side / sides) * TAU;
        const uneven = 1 + 0.24 * Math.cos(angle * 2 + bow) + 0.14 * Math.cos(angle * 3 - bow + share * 4);
        positions.push(x + Math.cos(angle) * out * uneven + Math.cos(bow) * share * wide * 0.5, top + 0.7 - long * share, z + Math.sin(angle) * out * uneven + Math.sin(bow) * share * wide * 0.5);
        if (ring < rings && side < sides) {
          const at = start + ring * (sides + 1) + side;
          indices.push(at, at + 1, at + sides + 1, at + 1, at + sides + 2, at + sides + 1);
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, material);
  mesh.name = 'cavern-roof';
  mesh.receiveShadow = false;
  return mesh;
}
