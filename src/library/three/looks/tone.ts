import { INSTANCE_SEED } from '../plantMotion';
import type { VegetationEnvironment } from '../environment';
import { attribute, cameraPosition, dot, max, mix, oneMinus, positionWorld, smoothstep, vec2, vec3, type ShaderNode } from '../tsl';
import { soilOf } from './feet';
import { LOOK_VALUES } from './values';

const LUMA = vec3(0.3, 0.59, 0.11);
const viewDistance = (): ShaderNode => positionWorld.sub(cameraPosition).length();

/** Warm, light-catching top, cool foot and a cooler core. `height` and `skyLight` are shares. */
export function crownTone(color: ShaderNode, height: ShaderNode, skyLight: ShaderNode): ShaderNode {
  const { foot, top, strength, core } = LOOK_VALUES.crownTone;
  const swing = mix(vec3(...foot), vec3(...top), height).mul(strength).add(1);
  return color.mul(swing).mul(mix(vec3(...core), vec3(1), skyLight));
}

/** Trees differ in warmth, crowns in patches and near sprays in strokes, so a wood is not one green. */
export function colourPatches({ noise }: VegetationEnvironment, color: ShaderNode): ShaderNode {
  const { tree, crown, spray, near, far } = LOOK_VALUES.colourPatches;
  const own = attribute(INSTANCE_SEED, 'vec4').y.sub(0.5).mul(2);
  const place = positionWorld.xz.add(positionWorld.y.mul(0.63));
  const macro = noise(place.mul(0.42)).sub(0.5).mul(2);
  const strokes = noise(place.mul(2.7).add(11.3)).sub(0.5).mul(2).mul(oneMinus(smoothstep(near, far, viewDistance())));
  const warmth = own.mul(tree).add(macro.mul(crown * 0.5));
  return color.mul(vec3(warmth.add(1), 1, oneMinus(warmth))).mul(macro.mul(crown).add(strokes.mul(spray)).add(1));
}

/** The foot of a plant takes some of the colour of the ground it stands in. */
export function groundTint(environment: VegetationEnvironment, color: ShaderNode, metres: ShaderNode): ShaderNode {
  const { metres: reach, share } = LOOK_VALUES.groundTint;
  return mix(color, soilOf(environment), oneMinus(smoothstep(0, reach, metres)).mul(share));
}

/** Light the air between puts in front of far woods. */
export function airLight(environment: VegetationEnvironment): ShaderNode {
  const { near, far, strength } = LOOK_VALUES.airLight;
  return environment.skyHorizon.mul(smoothstep(near, far, viewDistance())).mul(strength * 0.5);
}

/** Bark with more light and dark in it, and less colour. */
export function barkGrade(environment: VegetationEnvironment, color: ShaderNode, height: ShaderNode): ShaderNode {
  const { contrast, pivot, saturation, strength } = LOOK_VALUES.barkGrade;
  const luma = dot(color, LUMA);
  const graded = mix(vec3(luma), color, saturation).mul(max(luma.sub(pivot).mul(contrast).div(luma.max(0.02)).add(1), 0.55));
  // Rain runs down the furrows first.
  const damp = environment.wet.mul(oneMinus(height).mul(0.45).add(0.2));
  return mix(color, graded, strength).mul(oneMinus(damp));
}

/** Dark wet wood just above still water, with an edge that has soaked up unevenly. */
export function waterline({ noise, waterLevel }: VegetationEnvironment, color: ShaderNode): ShaderNode {
  const { metres, uneven, dark } = LOOK_VALUES.waterline;
  const above = positionWorld.y.sub(waterLevel).add(noise(vec2(positionWorld.x.add(positionWorld.z).mul(4.3), 0.5)).sub(0.5).mul(uneven));
  return color.mul(mix(vec3(...dark), vec3(1), smoothstep(metres * 0.45, metres, above)));
}

/** How wet leaves darken. */
export const wetLeaf = (environment: VegetationEnvironment, color: ShaderNode): ShaderNode =>
  color.mul(oneMinus(environment.wet.mul(LOOK_VALUES.leafSheen.darken)));
