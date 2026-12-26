import { Color, Mesh, MeshStandardNodeMaterial, PlaneGeometry } from 'three/webgpu';
import type { VegetationEnvironment } from './environment';
import type { GroundNodes } from './ground';
import { LOOK_VALUES } from './looks/values';
import { cameraPosition, float, length, max, mix, normalize, oneMinus, positionWorld, pow, smoothstep, transformNormalToView, uniform, vec2, vec3, type ShaderNode } from './tsl';

const TONES = { shallow: '#5c6a48', deep: '#16302f', peatShallow: '#2b2614', peatDeep: '#0b0c08', weed: '#6f8a2e', weedShade: '#33491a' } as const;

/**
 * Banks and trees that stand in the way of a mirrored ray, 0..1. The ray walks over
 * the maps of the ground and its crowns, so nothing is drawn a second time.
 */
function mirroredLand({ noise }: VegetationEnvironment, ground: GroundNodes, place: ShaderNode, level: number, ray: ShaderNode): ShaderNode {
  const { steps, first, growth } = LOOK_VALUES.mirror;
  const flat = length(ray.xz).max(0.05);
  const way = ray.xz.div(flat).toVar();
  const climb = ray.y.max(0).div(flat).toVar();
  // Crowns end in a ragged line that belongs to the direction, not to the water.
  const ragged = noise(way.mul(9)).mul(0.5).add(noise(way.mul(31)).mul(0.3)).add(0.5).toVar();
  let hidden: ShaderNode = float(0);
  for (let step = 0, reach = first; step < steps; step += 1, reach *= growth) {
    const spot = place.add(way.mul(reach)).toVar();
    const crown = ground.canopy?.(spot) ?? vec2(0, 0);
    const top = ground.height(spot).sub(level).add(crown.y.mul(ragged)).toVar();
    const height = climb.mul(reach);
    hidden = max(hidden, smoothstep(-0.05, 0.25, top.sub(height).div(top.max(0.4))).mul(smoothstep(0.02, 0.5, top)));
  }
  return hidden;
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
  const rim = pow(oneMinus(towards.y.negate().clamp()), 4).mul(0.8).add(0.06).mul(water.mirror).clamp().toVar();
  const sky = mix(environment.skyHorizon, environment.skyZenith, pow(mirrored.y.clamp(), 0.55));
  const land = environment.groundTone.mul(0.4).add(vec3(...LOOK_VALUES.mirror.tone).mul(0.22)).mul(environment.skyHorizon.add(0.25));
  const hidden = mirroredLand(environment, ground, place, level, mirrored);
  const clear = oneMinus(max(max(froth, ice.mul(0.8)), weed)).toVar();
  material.emissiveNode = mix(sky, land, hidden).mul(rim).mul(clear);
  const filled = smoothstep(0, mix(float(0.55), float(0.22), water.murk), depth);
  material.opacityNode = smoothstep(0, 0.1, depth.add(edge)).mul(mix(filled.mul(0.5).add(0.3).add(rim), float(0.96), max(ice, weed))).clamp();
  material.roughnessNode = mix(float(0.09), float(0.45), max(max(froth, ice), weed));
  material.normalNode = transformNormalToView(normalize(normal.add(vec3(speck.sub(0.5), 0, noise(place.mul(38).add(9)).sub(0.5)).mul(weed).mul(0.8))));
  environment.features.shade(material, () => undefined);
  const geometry = new PlaneGeometry(width, metres).rotateX(-Math.PI / 2);
  const mesh = new Mesh(geometry, material);
  mesh.name = 'valley-water';
  mesh.position.y = level;
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  return mesh;
}
