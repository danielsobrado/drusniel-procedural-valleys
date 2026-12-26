import type { VegetationEnvironment } from '../environment';
import { cameraPosition, mix, normalWorldGeometry, oneMinus, positionWorld, pow, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

/** Sky in the facets of a smooth dark surface, most where it is seen at a flat angle. */
export function skyMirror({ skyHorizon, skyZenith }: VegetationEnvironment): ShaderNode {
  const { straight, glancing } = LOOK_VALUES.mirror;
  const towards = positionWorld.sub(cameraPosition).normalize().toVar();
  const facing = towards.dot(normalWorldGeometry).toVar();
  const up = towards.y.sub(normalWorldGeometry.y.mul(facing.mul(2)));
  return mix(skyHorizon, skyZenith, pow(up.clamp(), 0.55)).mul(up.mul(0.5).add(0.6).clamp()).mul(pow(oneMinus(facing.abs().clamp()), 4).mul(glancing).add(straight));
}
