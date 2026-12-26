import type { VegetationEnvironment } from '../environment';
import { LOOK_VALUES } from '../looks/values';
import { cameraPosition, exp, float, fog, max, mix, oneMinus, positionWorld, pow, smoothstep, type ShaderNode } from '../tsl';

export interface HazeSource {
  /** Colour of the air towards the sun. */
  readonly warm: ShaderNode;
  /** Colour of the air away from the sun; mixed from the sky when left out. */
  readonly cool?: ShaderNode;
  /** Light of a low sun in the air before it, and its strength, 0..1 and more. */
  readonly glowColor?: ShaderNode;
  readonly glow?: ShaderNode;
  /** Thickness, as `FogExp2` has it. */
  readonly density: ShaderNode;
  /** Most of a far thing that haze can hide; what is left keeps ridges apart. */
  readonly most?: number;
  /** 0 is haze as described below, 1 fog that begins at the eye and hides far things altogether. */
  readonly fog?: ShaderNode;
  /** Metres of a step in which it thickens; 0 lets it thicken evenly. */
  readonly layers?: ShaderNode;
}

/**
 * Haze for `scene.fogNode`. It is warm towards the sun and blue away from it,
 * leaves the first metres clear, glows before a low sun, and never hides a ridge altogether.
 */
export function valleyHaze({ sunDirection, skyHorizon, skyZenith }: VegetationEnvironment, { warm, cool, glow, glowColor, density, most = 0.9, fog: dense = float(0), layers = float(0) }: HazeSource): ShaderNode {
  const seen = positionWorld.sub(cameraPosition).toVar();
  const metres = seen.length().toVar();
  const facing = seen.div(max(metres, 0.01)).dot(sunDirection).toVar();
  const away = cool ?? mix(skyHorizon, skyZenith, 0.42).mul(0.86);
  const spans = metres.div(max(layers, 1));
  const stepped = spans.floor().add(smoothstep(LOOK_VALUES.hazeLayers.rise, 1, spans.fract())).mul(layers);
  const thick = mix(metres, stepped, layers.greaterThan(0).select(float(LOOK_VALUES.hazeLayers.share), float(0))).mul(density);
  const share = oneMinus(exp(thick.mul(thick).negate())).mul(mix(smoothstep(20, 105, metres), 1, dense)).mul(mix(float(most), 1, dense));
  const air = mix(away, warm, pow(facing.mul(0.5).add(0.5), 4.5));
  if (glow === undefined || glowColor === undefined) {
    return fog(air, share);
  }
  const { haze, narrow, metres: build } = LOOK_VALUES.sunGlow;
  const lit = pow(facing.clamp(), narrow).mul(oneMinus(exp(metres.div(-build)))).mul(glow.mul(haze)).clamp().toVar();
  // Both layers of air become one.
  const both = lit.add(share.mul(oneMinus(lit))).toVar();
  return fog(mix(air, glowColor, lit.div(max(both, 1e-4))), both);
}
