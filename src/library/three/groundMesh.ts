import { Color, Mesh, MeshStandardNodeMaterial, PlaneGeometry } from 'three/webgpu';
import type { BladePalette } from '../../blades/BladeSettings';
import type { CrackedCrust } from '../../valley/ValleyRecipe';
import { crackedCrust } from './looks/crust';
import type { VegetationEnvironment } from './environment';
import type { GroundNodes } from './ground';
import { applyShadowLooks } from './looks/shadows';
import { LOOK_VALUES } from './looks/values';
import {
  cameraPosition,
  float,
  max,
  mix,
  normalize,
  normalWorldGeometry,
  oneMinus,
  positionWorld,
  pow,
  smoothstep,
  transformNormalToView,
  uniform,
  vec2,
  vec3,
  vec4,
  type ShaderNode
} from './tsl';

/** Bumps of the ground in the world, as a slope along x and z. */
function bumps({ noise }: VegetationEnvironment, place: ShaderNode, strength: number): ShaderNode {
  const height = (p: ShaderNode): ShaderNode => noise(p.mul(1.9)).mul(0.6).add(noise(p.mul(6.3)).mul(0.28)).add(noise(p.mul(17)).mul(0.12));
  const here = height(place).toVar();
  const step = 0.06;
  return vec2(here.sub(height(place.add(vec2(step, 0)))), here.sub(height(place.add(vec2(0, step))))).mul(strength / step);
}

export interface GroundMaterial {
  readonly material: MeshStandardNodeMaterial;
  /** `shade` is the share of light that tall grass keeps from the soil. */
  setGrass(palette: BladePalette, shade?: number): void;
}

/** Soil near by; far off it takes the colour of the grass that has thinned away. */
export function createGroundMaterial(environment: VegetationEnvironment, ground: GroundNodes, palette: BladePalette, grassReach: number, crust?: CrackedCrust): GroundMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: 0.96, metalness: 0 });
  material.name = 'valley-ground';
  const { noise } = environment;
  const base = uniform(new Color(palette.base));
  const tip = uniform(new Color(palette.tip));
  const dry = uniform(new Color(palette.dry));
  const shade = uniform(0);
  const place = positionWorld.xz;
  const distance = place.sub(cameraPosition.xz).length();
  const near = oneMinus(smoothstep(14, 46, distance));
  const cover = ground.cover(place).toVar();
  const fine = noise(place.mul(5.1)).toVar();
  const coarse = noise(place.mul(0.7)).toVar();
  const soil = (ground.color(place) as ShaderNode).mul(fine.mul(0.55).add(0.72)).mul(coarse.mul(0.4).add(0.8));
  const patch = noise(place.mul(0.07)).mul(0.65).add(noise(place.mul(0.19).add(19.3)).mul(0.35));
  const parched = smoothstep(0.46, 0.7, noise(place.mul(0.045).add(53.7))).mul(0.34).add(environment.dry.mul(0.75)).clamp();
  const green = mix(base, tip, noise(place.mul(1.4)).mul(0.35).add(0.32))
    .mul(mix(vec3(0.88, 0.97, 0.92), vec3(1.08, 1.03, 0.84), smoothstep(0.3, 0.7, patch)));
  const turf = mix(green, dry.mul(1.05), parched.mul(0.75)).mul(fine.mul(0.3).add(0.8));
  const thinned = smoothstep(grassReach * 0.12, grassReach * 0.75, distance);
  const grown = cover.mul(mix(float(0.35), float(0.95), thinned));
  const white = smoothstep(oneMinus(environment.snow), oneMinus(environment.snow).add(0.3), normalWorldGeometry.y.mul(0.72).add(coarse.mul(0.4)))
    .mul(smoothstep(0, 0.08, environment.snow));
  const plates = crust === undefined ? null : crackedCrust(environment, place, distance, crust);
  const uneven = bumps(environment, place, 0.05).mul(near).mul(oneMinus(white.mul(0.75)));
  const slope = plates === null ? uneven : uneven.add(plates.xy);
  material.normalNode = transformNormalToView(normalize(normalWorldGeometry.add(vec3(slope.x, 0, slope.y))));
  environment.features.shade(material, () => {
    const { ground: darker, thinned: gone, litter } = LOOK_VALUES.footShade;
    const feet = environment.features.has('footShade') ? ground.contact?.(place) : undefined;
    const bare = feet === undefined ? soil : mix(soil, soil.mul(vec3(...litter)), feet.y);
    const land = mix(bare, turf, feet === undefined ? grown : grown.mul(oneMinus(feet.y.mul(gone))));
    const path = ground.path?.(place).toVar();
    // Its edge is trodden unevenly, and what is left of the snow lies in its hollows.
    const trodden = path === undefined ? float(0) : smoothstep(0.24, 0.62, path.w.add(fine.sub(0.5).mul(0.7)).add(noise(place.mul(vec2(3.4, 12))).sub(0.5).mul(0.6)).add(coarse.sub(0.5).mul(0.4))).mul(smoothstep(0, 0.1, path.w)).toVar();
    const shaded = feet === undefined ? land : land.mul(oneMinus(feet.x.mul(darker)));
    const covered = shaded.mul(oneMinus(shade.mul(cover)));
    const broken = plates === null ? covered : covered.mul(plates.z);
    const walked = path === undefined ? broken : mix(broken, path.xyz.mul(fine.mul(0.5).add(noise(place.mul(vec2(4, 15))).mul(0.6)).add(0.45)), trodden);
    material.colorNode = vec4(mix(walked, environment.snowColor, white.mul(oneMinus(trodden))), 1);
    applyShadowLooks(material, environment, false);
  });
  return {
    material,
    setGrass(next, shaded = 0) {
      shade.value = shaded;
      base.value.set(next.base);
      tip.value.set(next.tip);
      dry.value.set(next.dry);
    }
  };
}

/** A sheet of still-flowing water. Depth comes from the ground map, so no scene copy is made. */
export function createWater(environment: VegetationEnvironment, ground: GroundNodes, level: number, length: number, width: number): Mesh {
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
  const slope = vec2(here.sub(wave(place.add(vec2(step, 0)))), here.sub(wave(place.add(vec2(0, step))))).mul(0.045 / step).mul(near.mul(0.8).add(0.2));
  const shallow = uniform(new Color('#5c6a48'));
  const deep = uniform(new Color('#16302f'));
  const body = mix(shallow, deep, smoothstep(0.04, 0.55, depth));
  const froth = smoothstep(0.62, 0.8, noise(vec2(place.x.mul(3.1), place.y.mul(1.3).sub(flow.mul(1.2)))).add(oneMinus(smoothstep(0, 0.12, depth)).mul(0.24)))
    .mul(oneMinus(smoothstep(0.05, 0.26, depth)));
  const ice = smoothstep(0.55, 0.9, environment.snow);
  const surface = mix(body, vec3(0.75), froth.mul(0.5));
  material.colorNode = mix(surface, vec3(0.5, 0.62, 0.7).mul(here.mul(0.2).add(0.8)), ice.mul(0.85));
  const normal = normalize(vec3(slope.x, 1, slope.y)).toVar();
  const towards = positionWorld.sub(cameraPosition).normalize().toVar();
  const mirrored = towards.sub(normal.mul(towards.dot(normal).mul(2))).toVar();
  const rim = pow(oneMinus(towards.y.negate().clamp()), 4).mul(0.8).add(0.06).toVar();
  const sky = mix(environment.skyHorizon, environment.skyZenith, pow(mirrored.y.clamp(), 0.55));
  material.emissiveNode = sky.mul(rim).mul(oneMinus(max(froth, ice.mul(0.8))));
  material.opacityNode = smoothstep(0, 0.05, depth).mul(mix(smoothstep(0, 0.5, depth).mul(0.42).add(0.48).add(rim), float(0.95), ice)).clamp();
  material.roughnessNode = mix(float(0.09), float(0.4), max(froth, ice));
  material.normalNode = transformNormalToView(normal);
  environment.features.shade(material, () => undefined);
  const geometry = new PlaneGeometry(width, length).rotateX(-Math.PI / 2);
  const mesh = new Mesh(geometry, material);
  mesh.name = 'valley-water';
  mesh.position.y = level;
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  return mesh;
}
