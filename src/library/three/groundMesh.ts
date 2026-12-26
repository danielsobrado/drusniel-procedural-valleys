import { Color, MeshStandardNodeMaterial } from 'three/webgpu';
import type { BladePalette } from '../../blades/BladeSettings';
import { LITTER_METRES } from '../../surfaces/litter';
import type { VegetationEnvironment } from './environment';
import type { GroundNodes } from './ground';
import { MOSS } from './leafColour';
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
  smoothstep,
  texture,
  transformNormalToView,
  uniform,
  vec2,
  vec3,
  vec4,
  type ShaderNode
} from './tsl';
import type { SurfaceTextures } from './textures';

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

export interface GroundDressing {
  /** Pictures of fallen leaves. */
  readonly litter?: ReturnType<SurfaceTextures['litter']>;
  /** Level of the water that wets the banks, or null where there is none. */
  readonly water?: number | null;
}

/** Soil near by; far off it takes the colour of the grass that has thinned away. */
export function createGroundMaterial(environment: VegetationEnvironment, ground: GroundNodes, palette: BladePalette, grassReach: number, { litter: heap, water = null }: GroundDressing = {}): GroundMaterial {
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
  environment.features.shade(material, () => {
    const canopy = ground.canopy?.(place).toVar() ?? vec2(0, 0);
    const { fade, open, tufts } = LOOK_VALUES.floor;
    const spread = place.div(LITTER_METRES);
    const dressed = heap !== undefined && environment.features.has('floorDressing');
    const leaves = !dressed ? vec4(0) : texture(heap.albedo, spread);
    const lie = !dressed ? vec3(128 / 255, 128 / 255, 1) : texture(heap.form, spread);
    const wet = water === null ? float(0) : oneMinus(smoothstep(0, environment.water.margin.max(0.01), positionWorld.y.sub(water).sub(fine.sub(0.5).mul(0.12))));
    const mossiness = dressed ? environment.floor.moss : float(0);
    const tuft = noise(place.mul(tufts)).mul(0.6).add(noise(place.mul(tufts * 2.7)).mul(0.4)).toVar();
    const mossy = smoothstep(oneMinus(mossiness), oneMinus(mossiness).add(0.22), coarse.mul(0.55).add(noise(place.mul(2.3).add(7.7)).mul(0.45)).add(canopy.x.mul(0.12)).add(tuft.mul(0.16)).sub(0.08))
      .mul(smoothstep(0, 0.05, mossiness)).mul(oneMinus(wet)).toVar();
    // Leaves gather below crowns and in drifts; the topmost of the heap are the first to lie there.
    const fallen = (!dressed ? float(0) : environment.floor.litter).mul(mix(float(open), float(1.15), canopy.x)).mul(coarse.mul(1.1).add(0.45)).mul(oneMinus(max(wet.mul(0.85), mossy.mul(0.62)))).clamp().toVar();
    const lies = smoothstep(oneMinus(fallen), oneMinus(fallen).add(0.05), leaves.a.sub(0.02)).mul(smoothstep(0, 0.04, fallen)).toVar();
    const shown = mix(lies, fallen.mul(0.8), smoothstep(...fade, distance));
    const slope = bumps(environment, place, 0.05).add(vec2(noise(place.mul(tufts)).sub(0.5), noise(place.mul(tufts).add(31)).sub(0.5)).mul(mossy).mul(1.1)).mul(oneMinus(lies))
      .add(lie.xy.sub(128 / 255).mul(-2).mul(lies)).mul(near).mul(oneMinus(white.mul(0.75)));
    material.normalNode = transformNormalToView(normalize(normalWorldGeometry.add(vec3(slope.x, 0, slope.y))));
    const { ground: darker, thinned: gone, litter } = LOOK_VALUES.footShade;
    const feet = environment.features.has('footShade') ? ground.contact?.(place) : undefined;
    const bare = feet === undefined ? soil : mix(soil, soil.mul(vec3(...litter)), feet.y);
    const covered = mix(bare.mul(mix(vec3(1), vec3(0.46, 0.44, 0.42), wet)), MOSS.mul(tuft.mul(2.4).add(0.3)), mossy);
    const strewn = mix(covered, leaves.rgb.mul(leaves.rgb), shown).mul(mix(float(1), lie.z, oneMinus(lies).mul(near).mul(smoothstep(0, 0.3, fallen))));
    const land = mix(strewn, turf, feet === undefined ? grown : grown.mul(oneMinus(feet.y.mul(gone))));
    const shaded = feet === undefined ? land : land.mul(oneMinus(feet.x.mul(darker)));
    material.roughnessNode = mix(float(0.96), float(0.42), wet.mul(oneMinus(shown)));
    // Crowns hide the sky, not the sun, whose shadows are drawn apart.
    material.aoNode = oneMinus(canopy.x.mul(environment.canopy).mul(LOOK_VALUES.canopyShade.sky));
    material.colorNode = vec4(mix(shaded.mul(oneMinus(shade.mul(cover))), environment.snowColor, white), 1);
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
