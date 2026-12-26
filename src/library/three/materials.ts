import { Color, CustomBlending, DoubleSide, MeshStandardNodeMaterial, OneFactor, Vector2, ZeroFactor } from 'three/webgpu';
import { BARK_PICTURE } from '../../surfaces/bark';
import { isSoftLeaf, LEAF_ALPHA_TEST } from '../../surfaces/leaves';
import { isFungus } from '../../trees/fungusMesh';
import { MOSS_PICTURE } from '../../trees/foliageMesh';
import type { TreeSpecies } from '../../trees/TreeShape';
import type { VegetationEnvironment } from './environment';
import { FoliageMaterial } from './FoliageMaterial';
import { crownLight, glossOf, gradeLeaf, leafColour, leafHolds, leafKindOf, leafPalette, lightExtras, MOSS, TWIG_TONE, type LeafPalette } from './leafColour';
import { leafGloss, veined } from './looks/veins';
import { leafEdge } from './looks/edges';
import { skyBelowCrowns, soiledFoot } from './looks/feet';
import { reliefPlace } from './looks/relief';
import { paintFungus } from './looks/fungus';
import { skyMirror } from './looks/mirror';
import { barkSnow, besidePads, crusted, frost, heaped, leafSnow, onPad, padColour, padHolds, padRelief, plantSnow, seenUp } from './looks/snow';
import { applyShadowLooks } from './looks/shadows';
import { airLight, barkGrade, groundTint, waterline } from './looks/tone';
import { AT_ONCE, isDrawn, tintLevel } from './levels';
import { instanceSeed, swayingPosition } from './plantMotion';
import type { SurfaceTextures } from './textures';
import {
  attribute,
  bool,
  float,
  Fn,
  max,
  mix,
  normalMap,
  normalViewGeometry,
  normalWorldGeometry,
  oneMinus,
  positionGeometry,
  positionWorld,
  select,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
  type ShaderNode
} from './tsl';

/** How far tops lean in a fresh breeze, as a share of their height. */
export const TREE_BEND = { tree: 0.022, shrub: 0.07 } as const;

/** Fine needles blur a little early, which the samples at their edges make good. */
const NEEDLE_BIAS = -0.4;

/** Gray moss in linear light, from its shaded to its lit threads. */
const HANGING_MOSS = [[0.52, 0.55, 0.47], [1, 1.03, 0.92]] as const;

const mutable = (color: ShaderNode): { value: Color } => color as { value: Color };

export interface TreeMaterials {
  /** Colours shared by every material of the species. */
  readonly palette: LeafPalette;
  /** Share of rime on needles; see `wearSnow`. */
  readonly rime: ShaderNode;
  readonly wood: MeshStandardNodeMaterial;
  readonly foliage: FoliageMaterial;
  /** Lowest and highest leaves in the mesh, for looks that go by height. */
  setCrown(lowest: number, highest: number): void;
  /** Draw the moss that hangs on a tree; from then on every tree of the species can carry it. */
  wearMoss(): void;
  /** Draw pads of snow on boughs; from then on snow lies on them and only as rime on the needles of the species, more of it with the load. */
  wearSnow(load: number): void;
  /** Change the leaf colours without building the shaders again. */
  setPalette(shade: string, light: string): void;
  dispose(): void;
}

export function createTreeMaterials(
  species: TreeSpecies,
  textures: SurfaceTextures,
  environment: VegetationEnvironment
): TreeMaterials {
  // Shares of the tree's height, which its mesh already carries.
  const motion = { bend: float(species.group === 'shrub' ? TREE_BEND.shrub : TREE_BEND.tree), swing: float(0.012), flutter: float(0.0035) };
  const position = Fn(() => swayingPosition(environment, motion))();
  const palette = leafPalette(species);
  const wood = createWoodMaterial(species, palette.bark, textures, environment);
  wood.positionNode = position;
  if (isFungus(species)) {
    environment.features.shade(wood, () => paintFungus(wood, environment, { stem: palette.bark, cap: palette.shade, light: palette.light }));
  }
  const crown = uniform(new Vector2(0, 1));

  const foliage = new FoliageMaterial({ side: DoubleSide, roughness: 0.8 });
  foliage.name = `${species.id}-leaves`;
  const isNeedle = leafKindOf(species) === 'needle';
  const isSoft = isNeedle || isSoftLeaf(species.leaf);
  if (isSoft) {
    // Edges of needles and other fine leaves go to the samples of a pixel; a hard cut would break them up into dots.
    foliage.alphaToCoverage = true;
    Object.assign(foliage, { blending: CustomBlending, blendSrc: OneFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor });
  }
  const spray = texture(textures.leaves(species.leaf), uv()).bias(isNeedle ? NEEDLE_BIAS : -0.7);
  const baked = attribute('color', 'vec3');
  const seed = instanceSeed();
  const leafTone = spray.g;
  const skyLight = baked.x;
  const leaf = mix(leafColour(palette, environment, { skyLight, leafTone, age: baked.y, own: seed.y }).mul(spray.r.mul(2)), palette.bark.mul(TWIG_TONE), spray.b);
  const isMoss = uv().x.greaterThan(MOSS_PICTURE - 0.5).and(uv().x.lessThan(MOSS_PICTURE + 1.5));
  const threads = texture(textures.leaves('beard'), uv().sub(vec2(MOSS_PICTURE, 0)));
  const hanging = mix(vec3(...HANGING_MOSS[0]), vec3(...HANGING_MOSS[1]), threads.g.mul(0.6).add(baked.y.mul(0.4))).mul(threads.r.mul(2)).mul(mix(float(0.6), float(1), uv().y));
  let mossy = false;
  let laden = false;
  const rime = uniform(0);
  const height = positionGeometry.y.sub(crown.x).div(crown.y.sub(crown.x).max(0.01)).clamp();
  const lying = leafSnow(environment, { up: normalWorldGeometry.y, seen: seenUp(), skyLight, tone: leafTone });
  // A mask, because shadows are drawn without looking at a material's opacity.
  const holds = palette.autumn === null ? bool(true) : leafHolds(environment, baked.y);
  foliage.normalNode = normalViewGeometry;
  foliage.positionNode = position;
  const paint = (): void => {
    const { features } = environment;
    const own = gradeLeaf(environment, leaf, height, skyLight);
    const pad = onPad();
    const needles = laden ? besidePads(environment, frost(environment, seenUp(), skyLight, leafTone, spray.r).mul(rime), lying) : lying;
    const cover = laden ? select(pad, float(1), needles) : lying;
    const snow = laden ? select(pad, padColour(environment, skyLight).mul(padRelief(environment)), environment.snowColor) : environment.snowColor;
    const graded = mix(mossy ? select(isMoss, hanging, own) : own, snow, cover);
    const picture = mossy ? select(isMoss, threads.a, spray.a) : spray.a;
    const alpha = laden ? select(pad, padHolds(environment).select(float(1), float(0)), picture) : picture;
    const stays = mossy ? holds.or(isMoss) : holds;
    foliage.colorNode = vec4(tintLevel(environment, graded, seed.w), 1);
    const shown = (edge: ShaderNode): ShaderNode => alpha.greaterThan(edge).and(stays).and(isDrawn(seed.z, baked.y));
    const edge = features.has('crownEdges') ? leafEdge(LEAF_ALPHA_TEST, skyLight) : float(LEAF_ALPHA_TEST);
    const whole = isSoft ? alpha.greaterThan(edge.mul(0.72)) : alpha.greaterThan(edge);
    if (isSoft) {
      foliage.opacityNode = smoothstep(edge.mul(0.72), edge.mul(1.24).min(0.98), alpha);
    }
    foliage.maskNode = whole.and(stays).and(isDrawn(seed.z, baked.y));
    // The sun sees whole leaves, whatever the viewer does.
    foliage.maskShadowNode = features.has('crownEdges') ? shown(float(LEAF_ALPHA_TEST)) : null;
    foliage.emissiveNode = features.has('airLight') ? airLight(environment) : null;
    foliage.leafLight = crownLight(environment, {
      kind: leafKindOf(species),
      skyLight: mix(skyLight, 1, cover.mul(heaped(environment))),
      leafy: oneMinus(spray.b).mul(oneMinus(cover)),
      gloss: glossOf(species),
      unshaded: environment.beyondShadows(positionWorld)
    });
    applyShadowLooks(foliage, environment, true);
  };
  environment.features.shade(foliage, paint);
  return {
    palette,
    rime,
    wood,
    foliage,
    setCrown(lowest, highest) {
      crown.value.set(lowest, highest);
    },
    wearMoss() {
      if (!mossy) {
        mossy = true;
        paint();
        foliage.needsUpdate = true;
      }
    },
    wearSnow(load) {
      rime.value = load;
      if (!laden) {
        laden = true;
        paint();
        foliage.needsUpdate = true;
      }
    },
    setPalette(nextShade, nextLight) {
      mutable(palette.shade).value.set(nextShade);
      mutable(palette.light).value.set(nextLight);
    },
    dispose() {
      wood.dispose();
      foliage.dispose();
    }
  };
}

function createWoodMaterial(species: TreeSpecies, tone: ShaderNode, textures: SurfaceTextures, environment: VegetationEnvironment): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
  material.name = `${species.id}-wood`;
  const maps = textures.bark(species.bark);
  environment.features.shade(material, () => paintWood(material, species, maps, tone, environment));
  return material;
}

function paintWood(material: MeshStandardNodeMaterial, species: TreeSpecies, maps: ReturnType<SurfaceTextures['bark']>, tone: ShaderNode, environment: VegetationEnvironment): void {
  const { features } = environment;
  const { tall = 1 } = BARK_PICTURE[species.bark] ?? {};
  const skin = tall === 1 ? uv() : uv().div(vec2(1, tall));
  const place = features.has('barkRelief') ? reliefPlace(maps.normal, skin) : skin;
  const albedo = texture(maps.albedo, place);
  const surface = texture(maps.normal, place);
  const baked = attribute('color', 'vec3');
  // The picture is stored as a square root, and holds mid-dark wood; the tint sets the species.
  const bark = albedo.rgb.mul(albedo.rgb).mul(tone).mul(3.7).mul(baked.y.mul(0.24).add(0.88));
  // Moss climbs higher, and round to the light, as more of it grows on the floor.
  const { moss: floorMoss } = environment.floor;
  const climb = oneMinus(smoothstep(0, floorMoss.mul(3.4).add(0.05), positionGeometry.y)).mul(floorMoss.mul(1.15));
  const moss = smoothstep(0.32, 0.75, max(baked.z.mul(0.9), climb).add(surface.a.mul(0.25))).mul(floorMoss.mul(0.36).add(0.55));
  const mossy = species.group === 'dry' || species.group === 'crystal' ? bark : mix(bark, MOSS.mul(surface.a.mul(0.5).add(0.6)), moss);
  const cover = barkSnow(environment, normalWorldGeometry, surface.a);
  const seed = instanceSeed();
  const wetted = waterline(environment, mossy);
  const graded = features.has('barkGrade') ? barkGrade(environment, wetted, surface.a) : wetted;
  const footed = features.has('footSoil') ? soiledFoot(environment, graded) : graded;
  material.colorNode = tintLevel(environment, mix(footed, crusted(environment, surface.a), cover).mul(mix(baked.x, 1, cover.mul(heaped(environment)))), seed.w);
  material.maskNode = isDrawn(seed.z, float(AT_ONCE));
  material.roughnessNode = features.has('barkGrade') ? surface.b.mul(oneMinus(environment.wet.mul(0.55))) : surface.b;
  material.normalNode = normalMap(vec3(surface.xy, 1), float(0.9));
  // What sky and grass throw on a trunk from the sides, which a light from above misses.
  const around = footed.mul(environment.skyHorizon).mul(0.26).mul(baked.x);
  const beside = species.group === 'crystal' ? skyMirror(environment) : around;
  material.emissiveNode = features.has('airLight') ? airLight(environment).add(beside) : beside;
  applyShadowLooks(material, environment, false);
}

/**
 * One material for the whole plant catalogue, and one for ice. Plants carry
 * their colours, shade and reach in the mesh.
 */
export function createPlantMaterial(environment: VegetationEnvironment, ice = false): FoliageMaterial {
  const material = new FoliageMaterial({ side: DoubleSide, roughness: ice ? 0.25 : 0.85 });
  material.name = ice ? 'plant-ice' : 'plant';
  const seed = instanceSeed();
  const own = seed.y;
  const painted = attribute('color', 'vec3');
  // Greens were painted bright; among grass and crowns they have to be as quiet as those.
  const vivid = smoothstep(0.01, 0.09, painted.y.sub(max(painted.x, painted.z)));
  const quiet = mix(vec3(painted.dot(vec3(0.3, 0.59, 0.11))), painted, 0.68).mul(vec3(1.06, 0.88, 0.72));
  const base = mix(painted, quiet, vivid).mul(mix(vec3(0.86, 0.93, 0.95), vec3(1.12, 1.07, 0.9), own));
  // Only leaves flutter, so the same number tells them from wood and stone.
  const leafy = smoothstep(0.0005, 0.02, attribute('motion', 'vec4').w);
  const cover = plantSnow(environment, own);
  const straw = base.dot(vec3(0.3, 0.59, 0.11)).mul(vec3(1.75, 1.2, 0.5));
  const greenness = smoothstep(0.02, 0.1, base.y.sub(max(base.x, base.z)));
  const aged = mix(base, straw, environment.autumn.mul(0.6).mul(greenness).mul(leafy));
  material.normalNode = normalViewGeometry;
  material.positionNode = Fn(() => swayingPosition(environment, { bend: float(0.3), swing: float(0.05), flutter: float(0.035) }))();
  const metres = positionGeometry.y;
  environment.features.shade(material, () => {
    const { features } = environment;
    // Colours of a plant stand close together, so it takes the tone of a crown by its own height only.
    const graded = ice ? aged : gradeLeaf(environment, features.has('leafVeins') ? aged.mul(veined(leafy)) : aged, metres.mul(1.6).clamp(), float(1));
    const rooted = features.has('groundTint') && !ice ? groundTint(environment, graded, metres) : graded;
    material.colorNode = tintLevel(environment, mix(rooted, environment.snowColor, cover), seed.w);
    material.leafLight = {
      wrap: environment.wrap,
      transmission: ice ? float(0.5) : environment.transmission.mul(0.7).mul(leafy).mul(vec3(1.1, 1.08, 0.7)),
      sky: ice ? float(1) : skyBelowCrowns(environment, metres),
      sun: float(1),
      gloss: ice ? float(1.6) : features.has('leafVeins') ? leafGloss(environment) : float(0.14),
      extra: ice ? {} : lightExtras(environment, 'plant', smoothstep(0.05, 0.4, metres), leafy)
    };
    material.emissiveNode = environment.glowOn(rooted);
    applyShadowLooks(material, environment, false);
  });
  return material;
}
