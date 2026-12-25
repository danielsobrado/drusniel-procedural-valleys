import { Color } from 'three/webgpu';
import type { VegetationEnvironment } from './environment';
import { dot, floor, fract, int, mix, screenCoordinate, select, uniformArray, vec2, type ShaderNode } from './tsl';

/** Colours that tell levels of detail apart, from the closest view to the billboard. */
export const LEVEL_COLORS = ['#e8503a', '#f0a830', '#58b84a', '#3d8fe0', '#b45ae0'] as const;

/**
 * Whether a pixel belongs to a plant that is fading between two levels. 1 is
 * fully there; w lets a share w of the pixels through, and -w exactly the rest,
 * so two levels at w and -w fill the picture between them.
 */
export function isDrawn(fade: ShaderNode): ShaderNode {
  const noise = fract(fract(dot(floor(screenCoordinate.xy), vec2(0.06711056, 0.00583715))).mul(52.9829189));
  return select(fade.greaterThanEqual(0), noise.lessThan(fade), noise.greaterThanEqual(fade.negate()));
}

/** A colour, or the colour of its level when the environment asks for that. */
export function tintLevel(environment: VegetationEnvironment, color: ShaderNode, level: ShaderNode): ShaderNode {
  const marks = uniformArray(LEVEL_COLORS.map((value) => new Color(value)));
  return mix(color, marks.element(int(level.add(0.5))), environment.levelTint.mul(0.72));
}
