import { Color, Mesh, MeshStandardNodeMaterial, PlaneGeometry } from 'three/webgpu';
import type { VegetationEnvironment } from './environment';
import type { GroundNodes } from './ground';
import { LOOK_VALUES } from './looks/values';
import { cameraPosition, float, Fn, If, length, max, mix, normalize, oneMinus, positionWorld, pow, smoothstep, transformNormalToView, uniform, vec2, vec3, type ShaderNode } from './tsl';

/** What silt and leaves take out of a stream's mirror, blue most of all. */
const MURK = vec3(0.86, 0.88, 0.78);

const TONES = { shallow: '#38351f', deep: '#0e1713', peatShallow: '#2b2614', peatDeep: '#0b0c08', weed: '#b4bb6c', weedShade: '#66743c' } as const;

/** Where in the noise the drifts of duckweed begin. */
const DRIFT_ORIGIN = 97;

/** Metres of water ahead that make it open, so that its far bank stands low. */
const OPEN_METRES = 7;

/**
 * What a still stream mirrors: the dark of its banks and woods low down, and sky
 * above them. Along the valley, which runs with z, and over open water the sky comes down lower.
 */
function mirrored({ skyHorizon, skyZenith, groundTone, noise }: VegetationEnvironment, towards: ShaderNode, open: ShaderNode): ShaderNode {
  const flat = length(towards.xz).max(0.001);
  const along = smoothstep(0.86, 1, towards.z.abs().div(flat));
  const crowns = noise(vec2(towards.x.div(flat).mul(9), towards.z.div(flat).mul(9))).sub(0.5).mul(0.22);
  const skyline = mix(float(0.36), float(0.09), max(along, open.mul(0.85))).add(crowns.mul(oneMinus(open.mul(0.6))));
  const sky = mix(skyHorizon, skyZenith, pow(towards.y.clamp(), 0.55));
  const woods = groundTone.mul(vec3(0.5, 0.62, 0.42)).mul(skyHorizon.y.add(0.25)).add(skyHorizon.mul(0.035));
  return mix(woods, sky, smoothstep(skyline.sub(0.16), skyline.add(0.24), towards.y));
}

/**
 * What a mirrored ray meets of banks and woods: how much of the sky they hide (x), and how
 * much of that lies far off in the haze (y). The ray walks over the maps of the ground and its
 * crowns, so nothing is drawn a second time. Low rays pass below crowns, between the trunks.
 */
function standingWoods({ noise }: VegetationEnvironment, ground: GroundNodes, place: ShaderNode, level: number, ray: ShaderNode): ShaderNode {
  const { steps, first, growth, crownFrom, trunks, haze } = LOOK_VALUES.mirror;
  const flat = length(ray.xz).max(0.05);
  const way = ray.xz.div(flat).toVar();
  const climb = ray.y.max(0).div(flat).toVar();
  // Rims of crowns and trunks belong to the direction, not to the water.
  const ragged = noise(way.mul(9)).mul(0.5).add(noise(way.mul(31)).mul(0.3)).add(0.55).toVar();
  const trunk = smoothstep(0.54, 0.64, noise(way.mul(trunks))).toVar();
  let open: ShaderNode = float(1);
  let far: ShaderNode = float(0);
  for (let step = 0, reach = first; step < steps; step += 1, reach *= growth) {
    const spot = place.add(way.mul(reach)).toVar();
    const crown = ground.canopy?.(spot) ?? vec2(0, 0);
    const bank = ground.height(spot).sub(level);
    const height = climb.mul(reach);
    const wood = smoothstep(-0.15, 0.15, crown.y.mul(ragged).sub(height).div(crown.y.max(0.5))).mul(smoothstep(1, 3, crown.y))
      .mul(mix(trunk, float(0.92), smoothstep(crownFrom * 0.6, crownFrom, height.div(crown.y.max(0.5)))));
    const met = max(wood, smoothstep(0, 0.3, bank.sub(height))).mul(open).toVar();
    far = far.add(met.mul(1 - Math.exp(-reach / haze)));
    open = open.mul(oneMinus(met.div(open.max(1e-3)))).toVar();
  }
  return vec2(oneMinus(open), far);
}

/** Sky with the trunks, crowns and banks of the maps before it. */
function mirroredWoods(environment: VegetationEnvironment, ground: GroundNodes, place: ShaderNode, level: number, ray: ShaderNode): ShaderNode {
  const { skyHorizon, skyZenith, groundTone } = environment;
  const sky = mix(skyHorizon, skyZenith, pow(ray.y.clamp(), 0.55));
  const land = groundTone.mul(0.4).add(vec3(...LOOK_VALUES.mirror.tone).mul(0.22)).mul(skyHorizon.add(0.25));
  const met = standingWoods(environment, ground, place, level, ray).toVar();
  return sky.mul(oneMinus(met.x)).add(land.mul(met.x.sub(met.y))).add(skyHorizon.mul(met.y).mul(0.75));
}

/**
 * A sheet of slow water, clear at its edge and dark where it is deep. Depth comes from the ground map, so no copy of
 * the scene is made. `VegetationEnvironment.setWater` turns it into a black bog with duckweed and mirrored trunks.
 */
export function createWater(environment: VegetationEnvironment, ground: GroundNodes, level: number, reach: number, width: number): Mesh {
  const material = new MeshStandardNodeMaterial({ roughness: 0.08, metalness: 0, transparent: true, depthWrite: false });
  material.name = 'valley-water';
  const { noise, water } = environment;
  const place = positionWorld.xz;
  const depth = float(level).sub(ground.height(place)).toVar();
  // Bog water has hardly any current.
  const flow = environment.time.mul(0.42).mul(oneMinus(water.murk.mul(0.9)));
  const near = oneMinus(smoothstep(10, 60, place.sub(cameraPosition.xz).length()));
  const wave = (p: ShaderNode): ShaderNode =>
    noise(vec2(p.x.mul(1.7), p.y.mul(0.9).sub(flow))).add(noise(vec2(p.x.mul(4.2).add(7), p.y.mul(2.6).sub(flow.mul(1.7)))).mul(0.45));
  const here = wave(place).toVar();
  const step = 0.09;
  const slope = vec2(here.sub(wave(place.add(vec2(step, 0)))), here.sub(wave(place.add(vec2(0, step))))).mul(0.017 / step).mul(near.mul(0.8).add(0.2)).mul(water.ripples);
  const tone = (value: string): ShaderNode => uniform(new Color(value));
  const shallow = mix(tone(TONES.shallow), tone(TONES.peatShallow), water.murk);
  const deep = mix(tone(TONES.deep), tone(TONES.peatDeep), water.murk);
  const body = mix(shallow, deep, smoothstep(0.02, 0.34, depth));
  const ice = smoothstep(0.55, 0.9, environment.snow).mul(smoothstep(0.3, 0.55, here.mul(0.35).add(oneMinus(smoothstep(0, 0.5, depth)).mul(0.4)).add(0.15)));
  // Duckweed drifts into wide rafts whose rims break up into single plants.
  const speck = noise(place.mul(38)).mul(0.55).add(noise(place.mul(97).add(3.7)).mul(0.45)).toVar();
  const drawn = place.add(DRIFT_ORIGIN).add(vec2(noise(place.mul(0.21)), noise(place.mul(0.21).add(17))).mul(5)).toVar();
  const raft = noise(drawn.mul(vec2(0.085, 0.19))).mul(0.46).add(noise(drawn.mul(vec2(0.36, 0.85)).add(5.3)).mul(0.34)).add(noise(place.mul(vec2(1.5, 2.6))).mul(0.17)).add(noise(place.mul(7.7)).mul(0.13)).add(speck.mul(0.1)).add(oneMinus(smoothstep(0, 0.4, depth)).mul(0.06));
  const cut = mix(float(0.86), float(0.36), water.duckweed);
  const weed = smoothstep(cut, cut.add(0.05), raft).mul(smoothstep(0, 0.02, water.duckweed)).toVar();
  const weedTone = mix(tone(TONES.weedShade), tone(TONES.weed), mix(float(0.5), speck, near).mul(0.7).add(noise(place.mul(1.3)).mul(0.6)).sub(0.12).clamp());
  material.colorNode = mix(mix(body, vec3(0.42, 0.52, 0.6).mul(here.mul(0.3).add(0.7)), ice.mul(0.85)), weedTone, weed);
  const normal = normalize(vec3(slope.x, 1, slope.y)).toVar();
  const towards = positionWorld.sub(cameraPosition).normalize().toVar();
  const facing = towards.dot(normal).negate().clamp();
  const rim = pow(oneMinus(facing), 4.2).mul(0.92).add(0.035).mul(oneMinus(ice.mul(0.8))).mul(water.mirror).clamp().toVar();
  const seen = towards.add(normal.mul(facing.mul(2))).toVar();
  const beyond = place.add(seen.xz.div(length(seen.xz).max(0.001)).mul(OPEN_METRES));
  const open = smoothstep(-1.1, 0.35, float(level).sub(ground.height(beyond)));
  const image = Fn(() => {
    const picture = mirrored(environment, seen, open).toVar();
    If(water.woods.greaterThan(0), () => {
      picture.assign(mix(picture, mirroredWoods(environment, ground, place, level, seen), water.woods));
    });
    return picture;
  })();
  material.emissiveNode = image.mul(MURK).mul(rim).mul(oneMinus(weed));
  // Its bed shows through at the edge, so there is no line where it begins.
  const clear = mix(float(0.3), float(0.97), smoothstep(0.02, mix(float(0.42), float(0.22), water.murk), depth));
  material.opacityNode = smoothstep(0, 0.07, depth).mul(mix(clear.add(rim), float(0.95), max(ice, weed))).clamp();
  material.roughnessNode = mix(mix(float(0.15), float(0.4), ice), float(0.95), weed);
  material.normalNode = transformNormalToView(normalize(normal.add(vec3(speck.sub(0.5), 0, noise(place.mul(38).add(9)).sub(0.5)).mul(weed).mul(0.4))));
  // Light scatters in murky water, and shadows on it are soft.
  material.receivedShadowNode = ((shadow: ShaderNode): ShaderNode => mix(shadow, float(1), water.murk.mul(0.65))) as never;
  environment.features.shade(material, () => undefined);
  const mesh = new Mesh(new PlaneGeometry(width, reach).rotateX(-Math.PI / 2), material);
  mesh.name = 'valley-water';
  mesh.position.y = level;
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  return mesh;
}
