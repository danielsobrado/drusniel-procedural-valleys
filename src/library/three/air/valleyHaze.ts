import type { VegetationEnvironment } from '../environment';
import { cameraPosition, exp, fog, max, mix, oneMinus, positionWorld, pow, smoothstep, type ShaderNode } from '../tsl';

export interface HazeSource {
  /** Colour of the air towards the sun. */
  readonly warm: ShaderNode;
  /** Thickness, as `FogExp2` has it. */
  readonly density: ShaderNode;
  /** Most of a far thing that haze can hide; what is left keeps ridges apart. */
  readonly most?: number;
}

/**
 * Haze for `scene.fogNode`. It is warm towards the sun and blue away from it,
 * leaves the first metres clear, and never hides a ridge altogether.
 */
export function valleyHaze({ sunDirection, skyHorizon, skyZenith }: VegetationEnvironment, { warm, density, most = 0.9 }: HazeSource): ShaderNode {
  const seen = positionWorld.sub(cameraPosition).toVar();
  const metres = seen.length().toVar();
  const towards = seen.div(max(metres, 0.01)).dot(sunDirection).mul(0.5).add(0.5);
  const cool = mix(skyHorizon, skyZenith, 0.42).mul(0.86);
  const thick = metres.mul(density);
  const share = oneMinus(exp(thick.mul(thick).negate())).mul(smoothstep(20, 105, metres)).mul(most);
  return fog(mix(cool, warm, pow(towards, 4.5)), share);
}
