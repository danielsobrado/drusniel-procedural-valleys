import { BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import { shoreRocks } from '../../valley/headland';
import { beddingOf, buildRocks } from '../../valley/rockMesh';
import type { ValleyTerrain } from '../../valley/ValleyTerrain';
import type { VegetationEnvironment } from './environment';
import { applyShadowLooks } from './looks/shadows';
import { LOOK_VALUES } from './looks/values';
import { attribute, cameraPosition, Fn, float, mix, normalize, normalWorldGeometry, oneMinus, positionWorld, smoothstep, transformNormalToView, vec2, vec3, type ShaderNode } from './tsl';

/** Steps of the mesh and the least detail each is for, the finest first. The last one throws no shadows. */
const LEVELS = [{ from: 0.9, step: 1 }, { from: 0.5, step: 1.75 }, { from: 0, step: 3.2 }] as const;

const tone = (value: string): ShaderNode => vec3(...new Color(value).toArray());

/** Tilted beds with joints across them: colour by the bed, relief from the same pattern, wet and dark where the sea reaches. */
function createRockMaterial(environment: VegetationEnvironment, terrain: ValleyTerrain): MeshStandardNodeMaterial {
  const { noise } = environment;
  const { tones, wet, relief, reach, turf } = LOOK_VALUES.seaRock;
  const material = new MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
  material.name = 'sea-rock';
  const { up, along, across } = beddingOf(terrain.headland);
  const [upward, lengthwise, sideways] = [up, along, across].map((way) => vec3(...way));
  /** Place in the beds: up through them (x), and along them (y, z); they are folded a little. */
  const bedded = (p: ShaderNode): ShaderNode => {
    const [a, c] = [p.dot(lengthwise), p.dot(sideways)];
    const fold = noise(vec2(a.mul(0.07), c.mul(0.06))).sub(0.5).mul(5).add(noise(vec2(a.mul(0.31).add(9), c.mul(0.27))).sub(0.5).mul(0.9));
    return vec3(p.dot(upward).add(fold), a, c);
  };
  /** Height of the relief, about 0..1: beds of three sizes, joints that cut them, and grain. */
  const reliefAt = Fn(([p]: ShaderNode[]) => {
    const bed = bedded(p).toVar();
    const run = bed.y.add(bed.z.mul(0.8)).toVar();
    const beds = noise(vec2(bed.x.mul(1.15), run.mul(0.06))).mul(0.42).add(noise(vec2(bed.x.mul(3.7), run.mul(0.17).add(3))).mul(0.33)).add(noise(vec2(bed.x.mul(11), run.mul(0.5).add(7))).mul(0.17));
    const joints = smoothstep(0, 0.07, noise(vec2(bed.y.mul(0.52).add(bed.x.mul(0.17)), bed.z.mul(0.44))).sub(0.5).abs()).mul(0.16)
      .add(smoothstep(0, 0.09, noise(vec2(bed.y.mul(1.7).sub(bed.x.mul(0.5)), bed.z.mul(1.5).add(11))).sub(0.5).abs()).mul(0.1));
    const grain = noise(vec2(bed.y.mul(5.1).add(bed.x.mul(2.3)), bed.z.mul(4.7).sub(bed.x.mul(3.1)))).mul(0.12).add(noise(vec2(bed.y.mul(17).add(bed.x.mul(9)), bed.z.mul(19).sub(bed.x.mul(7)))).mul(0.06));
    return beds.add(joints).add(grain);
  });
  environment.features.shade(material, () => {
    const place = positionWorld;
    const bed = bedded(place).toVar();
    const here = reliefAt(place).toVar();
    const away = place.sub(cameraPosition).length();
    // Steps no finer than a pixel, so that far rock does not glitter.
    const step = away.mul(reach.pixel).max(reach.least).toVar();
    const normal = normalWorldGeometry;
    const side = normalize(vec3(normal.z, 0, normal.x.negate()).add(vec3(1e-4, 0, 0))).toVar();
    const rise = normal.cross(side).toVar();
    const strength = float(relief).div(step);
    const cut = side.mul(reliefAt(place.add(side.mul(step))).sub(here)).add(rise.mul(reliefAt(place.add(rise.mul(step))).sub(here))).mul(strength);
    const uneven = normalize(normal.sub(cut)).toVar();
    material.normalNode = transformNormalToView(uneven);

    const seen = attribute('shade', 'float');
    const broad = noise(vec2(bed.y.mul(0.09).add(bed.x.mul(0.2)), bed.z.mul(0.11))).toVar();
    const band = noise(vec2(bed.x.mul(0.62), bed.y.add(bed.z).mul(0.025).add(21))).toVar();
    const [dark, middle, pale, warm, rose] = tones.map(tone);
    const stone = mix(mix(dark, middle, smoothstep(0.34, 0.62, here)), pale, smoothstep(0.6, 0.82, here.add(broad.sub(0.5).mul(0.3))));
    const veined = mix(mix(stone, warm.mul(here.add(0.45)), smoothstep(0.52, 0.68, band).mul(0.65)), rose.mul(here.add(0.4)), oneMinus(smoothstep(0.32, 0.46, band)).mul(0.6));
    const cracks = smoothstep(0.3, 0.56, here).mul(0.8).add(0.2);
    // What faces up and lies above the spray carries lichen and turf.
    const above = place.y.sub(environment.waterLevel).toVar();
    const patch = noise(place.xz.mul(0.37)).mul(0.6).add(noise(place.xz.mul(1.9).add(4)).mul(0.4));
    const green = smoothstep(0.5, 0.72, uneven.y.mul(0.45).add(normal.y.mul(0.55)).add(patch.sub(0.5).mul(0.9))).mul(smoothstep(turf.from, turf.to, above.add(patch.mul(3)))).toVar();
    const grown = mix(tone(turf.dark), tone(turf.light), noise(place.xz.mul(3.3)).mul(0.6).add(noise(place.xz.mul(11)).mul(0.4)));
    const splash = oneMinus(smoothstep(wet.low, wet.high, above.add(broad.sub(0.5).mul(wet.uneven)))).toVar();
    const weed = oneMinus(smoothstep(0.1, 0.9, above.add(patch.sub(0.5).mul(1.2))));
    // Crystals and pits, seen from close by only.
    const fine = noise(vec2(bed.y.mul(23).add(bed.x.mul(17)), bed.z.mul(27).sub(bed.x.mul(13)))).mul(0.6).add(noise(vec2(bed.y.mul(61).sub(bed.x.mul(47)), bed.z.mul(67).add(bed.x.mul(41)))).mul(0.4));
    const grainy = mix(float(1), smoothstep(0.25, 0.72, fine).mul(0.6).add(0.68), oneMinus(smoothstep(reach.grain[0], reach.grain[1], away)));
    const dressed = mix(mix(veined.mul(cracks).mul(grainy), grown, green.mul(0.85)), tone(wet.weed), weed.mul(0.6));
    material.colorNode = dressed.mul(mix(float(1), float(wet.dark), splash)).mul(seen.mul(0.72).add(0.28));
    material.aoNode = seen;
    material.roughnessNode = mix(mix(float(0.86), float(0.6), environment.wet), float(wet.rough), splash.mul(smoothstep(0.35, 0.6, here).mul(0.6).add(0.4))).max(green.mul(0.9));
    applyShadowLooks(material, environment, false);
  });
  return material;
}

/** The headland of a land by the sea and the blocks along its shore. */
export class SeaRocks {
  public readonly mesh: Mesh;
  private readonly rocks: ReturnType<typeof shoreRocks>;
  private readonly made = new Map<number, BufferGeometry>();

  public constructor(environment: VegetationEnvironment, private readonly terrain: ValleyTerrain, seed: number) {
    this.rocks = shoreRocks(terrain, seed);
    this.mesh = new Mesh(new BufferGeometry(), createRockMaterial(environment, terrain));
    this.mesh.name = 'sea-rocks';
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.setDetail(1);
  }

  /** Choose the mesh for how far details reach. */
  public setDetail(detail: number): void {
    const level = LEVELS.find(({ from }) => detail >= from) ?? LEVELS[LEVELS.length - 1];
    this.mesh.geometry = this.geometry(level.step);
    this.mesh.castShadow = level !== LEVELS[LEVELS.length - 1];
  }

  private geometry(step: number): BufferGeometry {
    const known = this.made.get(step);
    if (known !== undefined) {
      return known;
    }
    const { positions, normals, shades, indices } = buildRocks(this.terrain, this.rocks, step);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(normals, 3));
    geometry.setAttribute('shade', new BufferAttribute(shades, 1));
    geometry.setIndex(new BufferAttribute(indices, 1));
    this.made.set(step, geometry);
    return geometry;
  }

  public dispose(): void {
    this.made.forEach((geometry) => geometry.dispose());
    (this.mesh.material as MeshStandardNodeMaterial).dispose();
  }
}

/** Whether a land has any rock by the sea. */
export const hasSeaRocks = ({ land }: ValleyTerrain): boolean => (land.sea ?? 0) > 0 && ((land.headland ?? 0) > 0 || (land.rocks ?? 0) > 0);
