import { Color, Mesh, MeshStandardNodeMaterial, PlaneGeometry } from 'three/webgpu';
import type { VegetationEnvironment } from './environment';
import type { GroundNodes } from './ground';
import { cameraPosition, float, length, max, mix, normalize, oneMinus, positionWorld, pow, smoothstep, transformNormalToView, uniform, vec2, vec3, type ShaderNode } from './tsl';

/** What silt and leaves take out of a stream's mirror, blue most of all. */
const MURK = vec3(0.86, 0.88, 0.78);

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

/** A sheet of slow water, clear at its edge and dark where it is deep. Depth comes from the ground map, so no copy of the scene is made. */
export function createWater(environment: VegetationEnvironment, ground: GroundNodes, level: number, reach: number, width: number): Mesh {
  const material = new MeshStandardNodeMaterial({ roughness: 0.08, metalness: 0, transparent: true, depthWrite: false });
  material.name = 'valley-water';
  const { noise } = environment;
  const place = positionWorld.xz;
  const depth = float(level).sub(ground.height(place)).toVar();
  const flow = environment.time.mul(0.42);
  const near = oneMinus(smoothstep(10, 60, place.sub(cameraPosition.xz).length()));
  const wave = (p: ShaderNode): ShaderNode =>
    noise(vec2(p.x.mul(1.7), p.y.mul(0.9).sub(flow))).add(noise(vec2(p.x.mul(4.2).add(7), p.y.mul(2.6).sub(flow.mul(1.7)))).mul(0.45));
  const here = wave(place).toVar();
  const step = 0.09;
  const slope = vec2(here.sub(wave(place.add(vec2(step, 0)))), here.sub(wave(place.add(vec2(0, step))))).mul(0.017 / step).mul(near.mul(0.8).add(0.2));
  const shallow = uniform(new Color('#38351f'));
  const deep = uniform(new Color('#0e1713'));
  const body = mix(shallow, deep, smoothstep(0.02, 0.34, depth));
  const ice = smoothstep(0.55, 0.9, environment.snow).mul(smoothstep(0.3, 0.55, here.mul(0.35).add(oneMinus(smoothstep(0, 0.5, depth)).mul(0.4)).add(0.15)));
  material.colorNode = mix(body, vec3(0.42, 0.52, 0.6).mul(here.mul(0.3).add(0.7)), ice.mul(0.85));
  const normal = normalize(vec3(slope.x, 1, slope.y)).toVar();
  const towards = positionWorld.sub(cameraPosition).normalize().toVar();
  const facing = towards.dot(normal).negate().clamp();
  const rim = pow(oneMinus(facing), 4.2).mul(0.92).add(0.035).mul(oneMinus(ice.mul(0.8))).toVar();
  const seen = towards.add(normal.mul(facing.mul(2))).toVar();
  const beyond = place.add(seen.xz.div(length(seen.xz).max(0.001)).mul(OPEN_METRES));
  const open = smoothstep(-1.1, 0.35, float(level).sub(ground.height(beyond)));
  material.emissiveNode = mirrored(environment, seen, open).mul(MURK).mul(rim);
  // Its bed shows through at the edge, so there is no line where it begins.
  const clear = mix(float(0.3), float(0.97), smoothstep(0.02, 0.42, depth));
  material.opacityNode = smoothstep(0, 0.07, depth).mul(mix(clear.add(rim), float(0.95), ice)).clamp();
  material.roughnessNode = mix(float(0.15), float(0.4), ice);
  material.normalNode = transformNormalToView(normal);
  environment.features.shade(material, () => undefined);
  const mesh = new Mesh(new PlaneGeometry(width, reach).rotateX(-Math.PI / 2), material);
  mesh.name = 'valley-water';
  mesh.position.y = level;
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  return mesh;
}
