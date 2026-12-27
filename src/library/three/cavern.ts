import { BufferAttribute, BufferGeometry, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import { smoothstep, TAU } from '../../core/math';
import { createRandom } from '../../core/random';
import { ROOF_REACH, roofHeight } from '../../valley/roof';
import type { ValleyRecipe } from '../../valley/ValleyRecipe';
import type { VegetationEnvironment } from './environment';
import { LOOK_VALUES } from './looks/values';
import { dFdx, dFdy, cross, mix, normalize, normalView, normalWorldGeometry, positionView, positionWorld, pow, smoothstep as ease, vec2, vec3, type ShaderNode } from './tsl';

/** Points across the roof and how much closer they lie in its middle; stones that hang from it: how many, their sides and the rings of each. */
const ROOF = { across: 40, closer: 1.6, stones: 76, sides: 6, rings: 3 } as const;

/** Broken rock in the dark: masses with ledges, lit only by what glows below. */
function createRockMaterial(environment: VegetationEnvironment): MeshStandardNodeMaterial {
  const { noise } = environment;
  const { tones, metres, depth, shine } = LOOK_VALUES.cavernRock;
  const material = new MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0 });
  material.name = 'cavern-rock';
  const relief = (across: ShaderNode): ShaderNode => {
    const ridged = (size: number): ShaderNode => noise(across.div(size)).sub(0.5).abs().mul(-2).add(1);
    return noise(across.div(metres[0])).mul(0.5).add(ridged(metres[1]).mul(0.32)).add(ridged(metres[2]).mul(0.12));
  };
  // Seen from three sides, so that no hanging face is drawn out into bands.
  const sides = pow(normalWorldGeometry.abs(), vec3(5)).toVar();
  const { x, y, z } = positionWorld;
  const height = relief(vec2(x, z)).mul(sides.y).add(relief(vec2(z, y)).mul(sides.x)).add(relief(vec2(x, y)).mul(sides.z)).div(sides.x.add(sides.y).add(sides.z)).toVar();
  const [dx, dy] = [dFdx(positionView), dFdy(positionView)];
  const [r1, r2] = [cross(dy, normalView), cross(normalView, dx)];
  const area = dx.dot(r1).toVar();
  const slope = area.sign().mul(dFdx(height).mul(r1).add(dFdy(height).mul(r2))).mul(depth);
  material.normalNode = normalize(area.abs().mul(normalView).sub(slope));
  const rock = mix(vec3(...tones[0]), vec3(...tones[1]), ease(0.45, 0.85, height)).toVar();
  environment.features.shade(material, () => {
    material.colorNode = rock;
    // Light comes from below: what faces down has all of it.
    material.emissiveNode = rock.mul(environment.glowAt(vec3(positionWorld.x, positionWorld.y.mul(shine), positionWorld.z))).mul(normalWorldGeometry.y.mul(-0.5).add(0.6)).mul(ease(0.3, 0.75, height));
  });
  return material;
}

/** The rock over a cavern with stones that hang from it, seen from below. */
export function createRoof(environment: VegetationEnvironment, recipe: ValleyRecipe): Mesh {
  const { size, length = size, roof = 0 } = recipe.land;
  const positions: number[] = [];
  const indices: number[] = [];
  const { across, closer, stones, sides, rings } = ROOF;
  const seat = (index: number): number => {
    const side = (index / across) * 2 - 1;
    return Math.sign(side) * Math.abs(side) ** closer;
  };
  const [halfX, halfZ] = [(size / 2) * ROOF_REACH, (length / 2) * ROOF_REACH];
  for (let row = 0; row <= across; row += 1) {
    for (let column = 0; column <= across; column += 1) {
      const [x, z] = [seat(column) * halfX, seat(row) * halfZ];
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
  const mesh = new Mesh(geometry, createRockMaterial(environment));
  mesh.name = 'cavern-roof';
  mesh.receiveShadow = false;
  return mesh;
}
