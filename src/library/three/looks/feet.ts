import type { VegetationEnvironment } from '../environment';
import { attribute, float, mix, oneMinus, positionGeometry, positionWorld, select, smoothstep, vec2, vec3, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

/**
 * Names of the eight numbers of each plant about the ground it stands on: slope along
 * x and z, the slope at its own place, and the metres of the plant that follow it;
 * then the colour of the soil, with x below 0 where that is not known, and the
 * share of the sky that crowns above it hide. They come
 * with the plant, so no vertex has to look the ground up.
 */
export const INSTANCE_FOOTING = 'instanceFooting';
export const INSTANCE_SOIL = 'instanceSoil';

/**
 * Bends the foot of a plant along the slope while its top keeps standing. Trunks
 * then close the gap on the low side, and flat plants lie on the ground.
 */
export function followSlope(environment: VegetationEnvironment, position: ShaderNode): ShaderNode {
  if (!environment.features.has('footSlope')) {
    return position;
  }
  const { most, bury } = LOOK_VALUES.footSlope;
  const footing = attribute(INSTANCE_FOOTING, 'vec4');
  const rise = position.x.mul(footing.x).add(position.z.mul(footing.y)).sub(footing.z).clamp(-most, most);
  const foot = oneMinus(smoothstep(0, footing.w.max(0.01), positionGeometry.y));
  return position.add(vec3(0, rise.sub(bury).mul(foot), 0));
}

/** Colour of the soil below a plant. */
export function soilOf(environment: VegetationEnvironment): ShaderNode {
  const soil = attribute(INSTANCE_SOIL, 'vec4').xyz;
  return select(soil.x.lessThan(0), environment.groundTone, soil);
}

/** Share of the sky that is left to a plant below crowns; deeper down among its neighbours it gets less still. */
export function skyBelowCrowns(environment: VegetationEnvironment, metres: ShaderNode): ShaderNode {
  const { sky, sunk, reach } = LOOK_VALUES.canopyShade;
  const hidden = attribute(INSTANCE_SOIL, 'vec4').w.mul(environment.canopy);
  return oneMinus(hidden.mul(oneMinus(smoothstep(0, reach, metres)).mul(sunk).add(sky)));
}

/** Soil and shade that climb the foot of a trunk with an uneven edge. */
export function soiledFoot(environment: VegetationEnvironment, color: ShaderNode): ShaderNode {
  const { metres, uneven, share, shade, shadeMetres } = LOOK_VALUES.footSoil;
  const height = positionGeometry.y;
  const edge = environment.noise(vec2(positionWorld.x.add(positionWorld.z).mul(3.1), positionWorld.y.mul(2.3))).sub(0.5).mul(uneven * 2);
  const soil = oneMinus(smoothstep(0, metres, height.add(edge).max(0))).mul(share);
  return mix(color, soilOf(environment).mul(0.85), soil).mul(oneMinus(oneMinus(smoothstep(0, float(shadeMetres), height)).mul(shade)));
}
