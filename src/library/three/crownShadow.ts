import { BufferAttribute, BufferGeometry, DoubleSide, MeshBasicNodeMaterial, Sphere, Vector3, type DirectionalLight } from 'three/webgpu';
import type { VegetationEnvironment } from './environment';
import { attribute, dot, float, floor, fract, mix, oneMinus, positionGeometry, screenCoordinate, smoothstep, vec2 } from './tsl';

/** `cover` of parts that let no light through, such as trunks. */
export const SOLID_COVER = 2;

/** Gaps in a crown's shadow on one metre. */
const GAPS = 1.5;
const BANDS = 7;
const SIDES = 10;
/** Share of a crown's leaves, by distance from its axis, that lie inside its shadow shape. */
const INSIDE = 0.76;

/** How far leaves reach from the axis in each band of height, from the lowest. */
export function crownProfile(positions: ArrayLike<number>, axis: readonly [number, number], lowest: number, highest: number): number[] {
  const bands = Array.from({ length: BANDS }, (): number[] => []);
  const height = Math.max(1e-4, highest - lowest);
  for (let at = 0; at < positions.length; at += 3) {
    const band = Math.min(BANDS - 1, Math.max(0, Math.floor(((positions[at + 1] - lowest) / height) * BANDS)));
    bands[band].push(Math.hypot(positions[at] - axis[0], positions[at + 2] - axis[1]));
  }
  return bands.map((reaches) => {
    reaches.sort((a, b) => a - b);
    return reaches[Math.floor((reaches.length - 1) * INSIDE)] ?? 0;
  });
}

/**
 * The shape a crown casts its shadow with: a turned body that follows how far
 * the leaves reach at each height. Some 140 triangles take the place of
 * thousands of leaves, whose holes a shadow map is too coarse to show.
 */
export function crownShadowGeometry(foliage: BufferGeometry, name: string): BufferGeometry {
  const { boundingBox: box } = foliage;
  if (box === null) {
    throw new Error('A crown needs bounds before it can cast a shadow.');
  }
  const axis = [(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2] as const;
  const profile = crownProfile(foliage.getAttribute('position').array, axis, box.min.y, box.max.y);
  const step = (box.max.y - box.min.y) / BANDS;
  const rings = [
    { y: box.min.y + step * 0.15, reach: profile[0] * 0.35, cover: 0 },
    ...profile.map((reach, band) => ({ y: box.min.y + step * (band + 0.5), reach, cover: 1 })),
    { y: box.max.y - step * 0.1, reach: profile[BANDS - 1] * 0.2, cover: 0.6 }
  ];
  const positions: number[] = [];
  const covers: number[] = [];
  const index: number[] = [];
  rings.forEach(({ y, reach, cover }, ring) => {
    for (let side = 0; side < SIDES; side += 1) {
      const angle = ((side + (ring % 2) * 0.5) / SIDES) * Math.PI * 2;
      positions.push(axis[0] + Math.cos(angle) * reach, y, axis[1] + Math.sin(angle) * reach);
      covers.push(cover);
      if (ring > 0) {
        const [a, b] = [(ring - 1) * SIDES + side, (ring - 1) * SIDES + ((side + 1) % SIDES)];
        index.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.name = `${name}-shadow`;
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3));
  geometry.setAttribute('cover', new BufferAttribute(Float32Array.from(covers), 1));
  geometry.setIndex(index);
  geometry.boundingSphere = new Sphere(new Vector3((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2), box.min.distanceTo(box.max) / 2);
  return geometry;
}

/** Layer the shadow bodies stand on, so that no camera but the sun's draws them. */
export const CROWN_SHADOW_LAYER = 30;

/** Let a light draw the shadow bodies of crowns. Without this, crowns throw none while `crownShadows` is on. */
export function receiveCrownShadows({ shadow }: DirectionalLight): void {
  shadow.camera.layers.enable(CROWN_SHADOW_LAYER);
}

/** Leaves the shadow open where a crown is thin, and more as its leaves fall; bare twigs keep some of it. */
export function crownShadowMaterial(environment: VegetationEnvironment, sheds: boolean): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial({ side: DoubleSide });
  material.name = 'crown-shadow';
  const grain = fract(fract(dot(floor(screenCoordinate.xy), vec2(0.06711056, 0.00583715))).mul(52.9829189));
  const leaves = sheds ? oneMinus(smoothstep(0.1, 1, environment.bare).mul(0.8)) : float(1);
  // Gaps as large as sprays of leaves, so that the edge of a shadow is not that of a smooth body.
  const gap = environment.noise(vec2(positionGeometry.x.add(positionGeometry.z.mul(0.7)), positionGeometry.y.mul(1.2).add(positionGeometry.z.mul(0.7))).mul(GAPS)).lessThan(0.6);
  const cover = attribute('cover', 'float');
  material.maskShadowNode = grain.lessThan(mix(float(0.2), float(0.92), cover.min(1)).mul(leaves)).and(gap).or(cover.greaterThan(1.5));
  return material;
}
