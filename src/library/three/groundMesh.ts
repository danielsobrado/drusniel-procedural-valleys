import { Color, MeshStandardNodeMaterial, type Texture } from 'three/webgpu';
import { GROUND_PICTURE_METERS } from '../../surfaces/ground';
import type { BladePalette } from '../../blades/BladeSettings';
import type { CrackedCrust } from '../../valley/ValleyRecipe';
import type { VegetationEnvironment } from './environment';
import type { GroundNodes } from './ground';
import { brokenRock } from './looks/crags';
import { crackedCrust } from './looks/crust';
import { floorCover, slush, trackColour, trodden } from './looks/floor';
import { farFields } from './looks/fields';
import { cartRoad, clods } from './looks/road';
import { gustWaves, meadowPatches } from './looks/meadow';
import { rainPuddles } from './looks/puddles';
import { applyShadowLooks } from './looks/shadows';
import { LOOK_VALUES } from './looks/values';
import { cameraPosition, float, max, mix, normalize, normalWorldGeometry, oneMinus, positionWorld, pow, smoothstep, texture, transformNormalToView, uniform, vec2, vec3, vec4, type ShaderNode } from './tsl';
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
  /** `shade` is the share of light that tall grass keeps from the soil, `patchwork` as in `BladeSettings`. */
  setGrass(palette: BladePalette, shade?: number, patchwork?: number, waves?: number): void;
}

export interface GroundLook {
  /** Litter and pebbles, from `SurfaceTextures.ground()`; without it the soil is bare. */
  readonly picture?: Texture;
  /** Heaps of leaves for `VegetationEnvironment.setFloor`, from `SurfaceTextures.litter()`. */
  readonly leaves?: ReturnType<SurfaceTextures['litter']>;
  /** Height of the water, whose banks are wet and stony. */
  readonly water?: number | null;
  /** Plates the ground is broken into. */
  readonly crust?: CrackedCrust;
  /** Broken rock on its steep sides, 0..1; smooth ones when left out. */
  readonly crags?: number;
  /** Stones, clods and straw on its path, 0..1; plain earth when left out. */
  readonly loose?: number;
  /** Rain that stands on it, most of it on the path, 0..1. */
  readonly puddles?: number;
  /** Fields of so many metres beyond the borders of the land. */
  readonly fields?: { readonly metres: number; readonly half: readonly [number, number] };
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
function dressed({ noise, autumn, water: { margin }, floor: { crumbs } }: VegetationEnvironment, { picture, water = null }: GroundLook, { place, soil, fine, coarse, litter }: Layers): ShaderNode {
  if (picture === undefined) {
    return soil;
  }
  const found = texture(picture, place.div(GROUND_PICTURE_METERS)).toVar();
  const above = positionWorld.y.sub(water ?? -1e3);
  const patch = noise(place.mul(0.34).add(5.3)).toVar();
  const bank = oneMinus(smoothstep(0.12, 0.72, above.add(patch.sub(0.5).mul(0.7))));
  const steep = smoothstep(0.24, 0.42, oneMinus(normalWorldGeometry.y).add(patch.sub(0.5).mul(0.4)));
  const stony = max(bank.mul(0.95), max(steep.mul(0.75), max(smoothstep(0.62, 0.8, patch).mul(0.45), crumbs.mul(smoothstep(0.44, 0.66, patch)).mul(0.3))));
  const fallen = max(litter, smoothstep(0.42, 0.7, coarse.mul(0.6).add(patch.mul(0.4))).mul(autumn.mul(0.4).add(0.5))).mul(oneMinus(bank));
  const leaves = mix(vec3(...LITTER[0].toArray()), vec3(...LITTER[1].toArray()), found.x.mul(1.25).sub(0.12).clamp()).mul(coarse.mul(0.6).add(0.62));
  const stones = mix(vec3(...PEBBLES[0].toArray()), vec3(...PEBBLES[1].toArray()), found.z).mul(fine.mul(0.4).add(0.8));
  const earth = soil.mul(found.y.mul(0.35).add(0.75));
  const strewn = mix(earth, leaves, smoothstep(oneMinus(fallen), oneMinus(fallen).add(0.12), found.y).mul(smoothstep(0, 0.1, fallen)));
  const gravel = mix(strewn, stones, smoothstep(oneMinus(stony), oneMinus(stony).add(0.12), found.w).mul(smoothstep(0, 0.1, stony)));
  return water === null ? gravel : gravel.mul(mix(float(0.42), float(1), smoothstep(0.02, margin.add(0.02), above.add(patch.sub(0.5).mul(0.16)))));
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
  const patchwork = uniform(1);
  const waves = uniform(0);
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
  const grain = mix(green, dry.mul(1.05), parched.mul(0.75)).mul(fine.mul(0.3).add(0.8)).mul(mix(vec3(1), meadowPatches(environment, place), patchwork));
  const swept = grain.mul(gustWaves(environment.windAt(place).gust.mul(environment.windStrength.min(1)), waves));
  const turf = look.fields === undefined ? swept : farFields(environment, place, swept, look.fields);
  const thinned = smoothstep(grassReach * 0.12, grassReach * 0.75, distance);
  const grown = cover.mul(mix(float(0.35), float(0.95), thinned));
  const white = smoothstep(oneMinus(environment.snow), oneMinus(environment.snow).add(0.3), normalWorldGeometry.y.mul(0.72).add(coarse.mul(0.4)))
    .mul(smoothstep(0, 0.08, environment.snow));
  // Wind lays snow in long drifts with ripples across them, where it is not too steep for them to hold.
  const drift = (p: ShaderNode): ShaderNode => noise(vec2(p.x.mul(0.16).add(p.y.mul(0.07)), p.y.mul(0.42))).mul(0.85).add(noise(vec2(p.x.mul(0.9), p.y.mul(2.4).add(p.x.mul(0.5)))).mul(0.09));
  const lies = drift(place).toVar();
  const drifted = vec2(lies.sub(drift(place.add(vec2(0.2, 0)))), lies.sub(drift(place.add(vec2(0, 0.2))))).mul(0.62 / 0.2);
  const plates = look.crust === undefined ? null : crackedCrust(environment, place, distance, look.crust);
  environment.features.shade(material, () => {
    const { ground: darker, thinned: gone } = LOOK_VALUES.footShade;
    const feet = environment.features.has('footShade') ? ground.contact?.(place) : undefined;
    const canopy = ground.canopy?.(place).x.toVar() ?? float(0);
    const path = ground.path?.(place).toVar();
    const snowy = smoothstep(0, 0.2, environment.snow);
    const churned = path === undefined ? null : slush(environment, path.w, place, coarse);
    const { loose = 0 } = look;
    const dug = path === undefined ? null : loose > 0 ? smoothstep(0.16, 0.5, path.w.add(fine.sub(0.5).mul(0.34)).add(noise(place.mul(13)).sub(0.5).mul(0.3)).add(coarse.sub(0.5).mul(0.25))).mul(smoothstep(0, 0.1, path.w)) : trodden(environment, path.w, { place, fine, coarse });
    const walked = churned === null || dug === null ? float(0) : mix(dug, oneMinus(churned.x), snowy).toVar();
    const { crags = 0 } = look;
    const cliff = crags > 0 ? brokenRock(environment, distance) : null;
    const lying = (cliff === null ? white : mix(white, cliff.snow, crags)).mul(oneMinus(walked)).toVar();
    const bare = dressed(environment, look, { place, soil, fine, coarse, litter: feet === undefined ? float(0) : feet.y.mul(1.5).clamp() });
    const shore = look.water == null ? float(1) : smoothstep(0, environment.water.margin.max(0.01), positionWorld.y.sub(look.water).sub(fine.sub(0.5).mul(0.12)));
    const strewn = look.leaves !== undefined && environment.features.has('floorDressing')
      ? floorCover(environment, look.leaves, { place, distance, near, coarse, canopy, bare: oneMinus(walked).mul(shore) })
      : null;
    const rock = outcrop(environment, { place, fine, coarse });
    const land = mix(mix(strewn?.over(bare) ?? bare, turf, feet === undefined ? grown : grown.mul(oneMinus(feet.y.mul(gone)))), cliff === null ? rock.color : mix(rock.color, cliff.color, crags), rock.share);
    const shaded = (feet === undefined ? land : land.mul(oneMinus(feet.x.mul(darker)))).mul(oneMinus(shade.mul(cover)));
    // Where no shadow map reaches, crowns still keep the sun from what lies below them.
    const dim = oneMinus(canopy.mul(environment.canopy).mul(environment.beyondShadows(positionWorld)).mul(LOOK_VALUES.canopyShade.far));
    const broken = plates === null ? shaded : shaded.mul(plates.z);
    const track = path === undefined ? null : loose > 0 && look.picture !== undefined
      ? cartRoad(environment, { place, color: path.xyz, worn: path.w, fine, near, found: texture(look.picture, place.div(GROUND_PICTURE_METERS)).toVar(), loose })
      : trackColour(environment, path.xyz, place, fine);
    const mire = track === null || churned === null ? null : mix(track, mix(environment.snowColor.mul(vec3(...LOOK_VALUES.slush.wet)), track.mul(noise(place.mul(vec2(41, 53))).mul(1.1).add(0.45)).mul(LOOK_VALUES.slush.mud), churned.y), snowy);
    const paved = mire === null ? broken : mix(broken, mire, walked);
    // Ruts and prints that light picks out.
    const [deep, crumbs] = LOOK_VALUES.road.relief;
    const sunk = (p: ShaderNode): ShaderNode => loose > 0
      ? (ground.path?.(p).w ?? float(0)).mul(deep).sub(clods(environment, p).mul(crumbs * loose)).div(LOOK_VALUES.slush.depth)
      : (ground.path?.(p).w ?? float(0)).mul(0.55).add(noise(p.mul(vec2(3.1, 5.7))).mul(0.5));
    const step = LOOK_VALUES.slush.step;
    const rutted = path === undefined ? vec2(0) : vec2(sunk(place.add(vec2(step, 0))).sub(sunk(place)), sunk(place.add(vec2(0, step))).sub(sunk(place))).mul(LOOK_VALUES.slush.depth / step).mul(walked.mul(0.8).add(0.2).mul(smoothstep(0, 0.1, path.w))).mul(near);
    const level = bumps(environment, place, 0.05).mul(near);
    const uneven = (strewn === null ? level : level.mul(oneMinus(strewn.leaves)).add(strewn.slope.mul(near))).mul(oneMinus(lying.mul(0.75))).add(drifted.mul(lying).mul(smoothstep(0.6, 0.86, normalWorldGeometry.y)));
    const cut = path === undefined ? uneven : uneven.add(rutted);
    const rain = (look.puddles ?? 0) > 0 ? rainPuddles(environment, place, path?.w ?? float(0), look.puddles as number, look.water ?? null) : null;
    const broad = plates === null ? cut : cut.add(plates.xy);
    const slope = rain === null ? broad : broad.mul(oneMinus(rain.water));
    const bent = normalize(normalWorldGeometry.add(vec3(slope.x, 0, slope.y)));
    material.normalNode = transformNormalToView(cliff === null ? bent : normalize(mix(bent, cliff.normal, crags)));
    // Crowns hide the sky, not the sun, whose shadows are drawn apart.
    material.aoNode = oneMinus(canopy.mul(environment.canopy).mul(LOOK_VALUES.canopyShade.sky));
    // Needles and twigs that fell on the snow, and the shade in the hollow round a foot.
    const { specks, shade: hollow } = LOOK_VALUES.snowFloor;
    const dropped = smoothstep(...specks.line, noise(place.mul(vec2(...specks.metre))).add(canopy.mul(specks.canopy))).mul(smoothstep(0.1, 0.5, canopy)).mul(near);
    const bright = environment.snowColor.mul(feet === undefined ? float(1) : oneMinus(feet.x.mul(hollow)));
    const settled = mix(bright, vec3(...specks.color), dropped.mul(specks.share));
    material.colorNode = vec4(mix(rain?.color(paved) ?? paved, settled, lying).mul(dim), 1);
    material.roughnessNode = rain?.roughness ?? null;
    // Wet banks mirror what shines above them, in glints and more of it from a low eye.
    const { strength, least } = LOOK_VALUES.wetGlow;
    const low = pow(oneMinus(cameraPosition.sub(positionWorld).normalize().dot(normalWorldGeometry).clamp()), 4).add(least);
    const shining = environment.glowAt(positionWorld).mul(oneMinus(shore)).mul(low).mul(smoothstep(0.35, 0.8, fine)).mul(strength);
    material.emissiveNode = rain === null ? environment.glowOn(mix(paved, settled, lying)).add(shining) : environment.glowOn(mix(paved, settled, lying)).add(shining).add(rain.mirror);
    applyShadowLooks(material, environment, false);
  });
  return {
    material,
    setGrass(next, shaded = 0, patches = 1, combed = 0) {
      waves.value = combed;
      shade.value = shaded;
      patchwork.value = patches;
      base.value.set(next.base);
      tip.value.set(next.tip);
      dry.value.set(next.dry);
    }
  };
}
