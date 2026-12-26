import { Color, MeshStandardNodeMaterial, type Texture } from 'three/webgpu';
import { GROUND_PICTURE_METERS } from '../../surfaces/ground';
import type { BladePalette } from '../../blades/BladeSettings';
import type { VegetationEnvironment } from './environment';
import type { GroundNodes } from './ground';
import { meadowPatches } from './looks/meadow';
import { applyShadowLooks } from './looks/shadows';
import { LOOK_VALUES } from './looks/values';
import { cameraPosition, float, max, mix, normalize, normalWorldGeometry, oneMinus, positionWorld, smoothstep, texture, transformNormalToView, uniform, vec2, vec3, vec4, type ShaderNode } from './tsl';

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

export interface GroundLook {
  /** Litter and pebbles, from `SurfaceTextures.ground()`; without it the soil is bare. */
  readonly picture?: Texture;
  /** Height of the water, whose banks are wet and stony. */
  readonly water?: number | null;
}

const LITTER = [new Color('#33241a'), new Color('#8c6c42')] as const;
const PEBBLES = [new Color('#3b3731'), new Color('#96907f')] as const;

interface Layers {
  readonly place: ShaderNode;
  readonly soil: ShaderNode;
  readonly fine: ShaderNode;
  readonly coarse: ShaderNode;
  /** Share of fallen leaves, 0..1. */
  readonly litter: ShaderNode;
}

/** Leaves, pebbles and wet earth over bare soil; each lies where its own height in the picture reaches above the rest. */
function dressed({ noise, autumn }: VegetationEnvironment, { picture, water = null }: GroundLook, { place, soil, fine, coarse, litter }: Layers): ShaderNode {
  if (picture === undefined) {
    return soil;
  }
  const found = texture(picture, place.div(GROUND_PICTURE_METERS)).toVar();
  const above = positionWorld.y.sub(water ?? -1e3);
  const patch = noise(place.mul(0.34).add(5.3)).toVar();
  const bank = oneMinus(smoothstep(0.12, 0.72, above.add(patch.sub(0.5).mul(0.7))));
  const steep = smoothstep(0.24, 0.42, oneMinus(normalWorldGeometry.y).add(patch.sub(0.5).mul(0.4)));
  const stony = max(bank.mul(0.95), max(steep.mul(0.75), smoothstep(0.62, 0.8, patch).mul(0.45)));
  const fallen = max(litter, smoothstep(0.42, 0.7, coarse.mul(0.6).add(patch.mul(0.4))).mul(autumn.mul(0.4).add(0.5))).mul(oneMinus(bank));
  const leaves = mix(vec3(...LITTER[0].toArray()), vec3(...LITTER[1].toArray()), found.x.mul(1.25).sub(0.12).clamp()).mul(coarse.mul(0.6).add(0.62));
  const stones = mix(vec3(...PEBBLES[0].toArray()), vec3(...PEBBLES[1].toArray()), found.z).mul(fine.mul(0.4).add(0.8));
  const earth = soil.mul(found.y.mul(0.35).add(0.75));
  const strewn = mix(earth, leaves, smoothstep(oneMinus(fallen), oneMinus(fallen).add(0.12), found.y).mul(smoothstep(0, 0.1, fallen)));
  const gravel = mix(strewn, stones, smoothstep(oneMinus(stony), oneMinus(stony).add(0.12), found.w).mul(smoothstep(0, 0.1, stony)));
  return water === null ? gravel : gravel.mul(mix(float(0.42), float(1), smoothstep(0.02, 0.24, above.add(patch.sub(0.5).mul(0.16)))));
}

const ROCK = [new Color('#38342e'), new Color('#7f776a')] as const;

/** Bare rock in tilted layers where ground is too steep to hold soil: its colour, and its share. */
function outcrop({ noise }: VegetationEnvironment, { place, fine, coarse }: Pick<Layers, 'place' | 'fine' | 'coarse'>): { readonly color: ShaderNode; readonly share: ShaderNode } {
  const along = place.x.add(place.y);
  const layer = noise(vec2(positionWorld.y.mul(0.9).add(along.mul(0.12)).add(coarse), along.mul(0.07))).mul(0.6)
    .add(noise(vec2(positionWorld.y.mul(3.7).add(along.mul(0.5)), along.mul(0.31))).mul(0.4));
  const color = mix(vec3(...ROCK[0].toArray()), vec3(...ROCK[1].toArray()), smoothstep(0.32, 0.68, layer)).mul(fine.mul(0.5).add(0.75));
  const share = smoothstep(0.19, 0.29, oneMinus(normalWorldGeometry.y).add(coarse.sub(0.5).mul(0.16)).add(layer.sub(0.5).mul(0.12)));
  return { color, share: share.mul(0.92) };
}

/** Soil near by; far off it takes the colour of the grass that has thinned away. */
export function createGroundMaterial(environment: VegetationEnvironment, ground: GroundNodes, palette: BladePalette, grassReach: number, look: GroundLook = {}): GroundMaterial {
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
  const turf = mix(green, dry.mul(1.05), parched.mul(0.75)).mul(fine.mul(0.3).add(0.8)).mul(meadowPatches(environment, place));
  const thinned = smoothstep(grassReach * 0.12, grassReach * 0.75, distance);
  const grown = cover.mul(mix(float(0.35), float(0.95), thinned));
  const white = smoothstep(oneMinus(environment.snow), oneMinus(environment.snow).add(0.3), normalWorldGeometry.y.mul(0.72).add(coarse.mul(0.4)))
    .mul(smoothstep(0, 0.08, environment.snow));
  // Wind lays snow in long drifts with ripples across them.
  const drift = (p: ShaderNode): ShaderNode => noise(vec2(p.x.mul(0.16).add(p.y.mul(0.07)), p.y.mul(0.42))).mul(0.85).add(noise(vec2(p.x.mul(0.9), p.y.mul(2.4).add(p.x.mul(0.5)))).mul(0.09));
  const lies = drift(place).toVar();
  const drifts = vec2(lies.sub(drift(place.add(vec2(0.2, 0)))), lies.sub(drift(place.add(vec2(0, 0.2))))).mul(0.62 / 0.2).mul(white);
  const slope = bumps(environment, place, 0.05).mul(near).mul(oneMinus(white.mul(0.75))).add(drifts);
  material.normalNode = transformNormalToView(normalize(normalWorldGeometry.add(vec3(slope.x, 0, slope.y))));
  environment.features.shade(material, () => {
    const { ground: darker, thinned: gone } = LOOK_VALUES.footShade;
    const feet = environment.features.has('footShade') ? ground.contact?.(place) : undefined;
    const bare = dressed(environment, look, { place, soil, fine, coarse, litter: feet === undefined ? float(0) : feet.y.mul(1.5).clamp() });
    const rock = outcrop(environment, { place, fine, coarse });
    const land = mix(mix(bare, turf, feet === undefined ? grown : grown.mul(oneMinus(feet.y.mul(gone)))), rock.color, rock.share);
    const shaded = feet === undefined ? land : land.mul(oneMinus(feet.x.mul(darker)));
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
