import { Color, Mesh, MeshStandardNodeMaterial, PlaneGeometry } from 'three/webgpu';
import type { VegetationEnvironment } from './environment';
import type { GroundNodes } from './ground';
import { LOOK_VALUES } from './looks/values';
import { cameraPosition, float, length, max, mix, normalize, oneMinus, positionWorld, pow, smoothstep, transformNormalToView, uniform, vec2, vec3, type ShaderNode } from './tsl';

const TONES = { shallow: '#5c6a48', deep: '#16302f', peatShallow: '#2b2614', peatDeep: '#0b0c08', weed: '#9aac3e', weedShade: '#566a24' } as const;

/**
 * What a mirrored ray meets of banks and woods: how much of the sky they hide (x), and how
 * much of that lies far off in the haze (y). The ray walks over the maps of the ground and its
 * crowns, so nothing is drawn a second time. Low rays pass below crowns, between the trunks.
 */
function mirroredLand({ noise }: VegetationEnvironment, ground: GroundNodes, place: ShaderNode, level: number, ray: ShaderNode): ShaderNode {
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

/** A sheet of water. Depth and mirrored banks come from the maps of the land, so no copy of the scene is made. */
export function createWater(environment: VegetationEnvironment, ground: GroundNodes, level: number, metres: number, width: number): Mesh {
  const material = new MeshStandardNodeMaterial({ metalness: 0, transparent: true, depthWrite: false });
  material.name = 'valley-water';
  const { noise, water } = environment;
  const place = positionWorld.xz;
  const depth = float(level).sub(ground.height(place)).toVar();
  // Still water has no current.
  const still = oneMinus(water.murk);
  const flow = environment.time.mul(0.42).mul(still.mul(0.9).add(0.1));
  const near = oneMinus(smoothstep(10, 60, place.sub(cameraPosition.xz).length()));
  const wave = (p: ShaderNode): ShaderNode =>
    noise(vec2(p.x.mul(1.7), p.y.mul(0.9).sub(flow))).add(noise(vec2(p.x.mul(4.2).add(7), p.y.mul(2.6).sub(flow.mul(1.7)))).mul(0.45));
  const here = wave(place).toVar();
  const step = 0.09;
  const slope = vec2(here.sub(wave(place.add(vec2(step, 0)))), here.sub(wave(place.add(vec2(0, step))))).mul(0.045 / step).mul(near.mul(0.8).add(0.2)).mul(water.ripples);
  const tone = (value: string): ShaderNode => uniform(new Color(value));
  const shallow = mix(tone(TONES.shallow), tone(TONES.peatShallow), water.murk);
  const deep = mix(tone(TONES.deep), tone(TONES.peatDeep), water.murk);
  const edge = noise(place.mul(3.7)).sub(0.5).mul(0.05);
  const body = mix(shallow, deep, smoothstep(0.02, mix(float(0.6), float(0.3), water.murk), depth));
  const froth = smoothstep(0.62, 0.8, noise(vec2(place.x.mul(3.1), place.y.mul(1.3).sub(flow.mul(1.2)))).add(oneMinus(smoothstep(0, 0.12, depth)).mul(0.24)))
    .mul(oneMinus(smoothstep(0.05, 0.26, depth))).mul(still);
  const ice = smoothstep(0.55, 0.9, environment.snow);
  // Duckweed drifts into wide rafts whose rims break up into single plants.
  const speck = noise(place.mul(38)).toVar();
  const raft = noise(place.mul(0.16)).mul(0.5).add(noise(place.mul(vec2(0.55, 0.9)).add(5.3)).mul(0.3)).add(noise(place.mul(3.1)).mul(0.12)).add(speck.mul(0.2)).add(oneMinus(smoothstep(0, 0.4, depth)).mul(0.06));
  const cut = mix(float(0.86), float(0.36), water.duckweed);
  const weed = smoothstep(cut, cut.add(0.035), raft).mul(smoothstep(0, 0.02, water.duckweed)).toVar();
  const weedTone = mix(tone(TONES.weedShade), tone(TONES.weed), speck.mul(0.9).add(noise(place.mul(1.3)).mul(0.5)).sub(0.15).clamp());
  const surface = mix(body, vec3(0.75), froth.mul(0.5));
  material.colorNode = mix(mix(surface, vec3(0.5, 0.62, 0.7).mul(here.mul(0.2).add(0.8)), ice.mul(0.85)), weedTone, weed);
  const normal = normalize(vec3(slope.x, 1, slope.y)).toVar();
  const towards = positionWorld.sub(cameraPosition).normalize().toVar();
  const mirrored = towards.sub(normal.mul(towards.dot(normal).mul(2))).toVar();
  const rim = pow(oneMinus(towards.y.negate().clamp()), 3.4).mul(0.9).add(0.05).mul(water.mirror).clamp().toVar();
  const sky = mix(environment.skyHorizon, environment.skyZenith, pow(mirrored.y.clamp(), 0.55));
  const land = environment.groundTone.mul(0.4).add(vec3(...LOOK_VALUES.mirror.tone).mul(0.22)).mul(environment.skyHorizon.add(0.25));
  const met = mirroredLand(environment, ground, place, level, mirrored).toVar();
  const banks = land.mul(met.x.sub(met.y)).add(environment.skyHorizon.mul(met.y).mul(0.75));
  const clear = oneMinus(max(max(froth, ice.mul(0.8)), weed)).toVar();
  material.emissiveNode = sky.mul(oneMinus(met.x)).add(banks).mul(rim).mul(clear);
  const filled = smoothstep(0, mix(float(0.55), float(0.22), water.murk), depth);
  material.opacityNode = smoothstep(0, 0.1, depth.add(edge)).mul(mix(filled.mul(0.5).add(0.3).add(rim), float(0.96), max(ice, weed))).clamp();
  material.roughnessNode = mix(mix(float(0.09), float(0.45), max(froth, ice)), float(0.95), weed);
  material.normalNode = transformNormalToView(normalize(normal.add(vec3(speck.sub(0.5), 0, noise(place.mul(38).add(9)).sub(0.5)).mul(weed).mul(0.4))));
  environment.features.shade(material, () => undefined);
  const geometry = new PlaneGeometry(width, metres).rotateX(-Math.PI / 2);
  const mesh = new Mesh(geometry, material);
  mesh.name = 'valley-water';
  mesh.position.y = level;
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  return mesh;
}
