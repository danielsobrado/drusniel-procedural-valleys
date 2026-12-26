import { cameraPosition, cross, dFdx, dFdy, float, mix, normalize, oneMinus, positionWorld, smoothstep, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

/**
 * How opaque a leaf has to be to show. Outer leaves thin out and sprays seen
 * from the side fade, which would draw as hard lines; far leaves need less, or
 * the smaller pictures of a spray would eat holes into the crown.
 */
export function leafEdge(plain: number, skyLight: ShaderNode): ShaderNode {
  const { outer, sideways, near, far } = LOOK_VALUES.crownEdges;
  const seen = positionWorld.sub(cameraPosition).toVar();
  const face = normalize(cross(dFdx(positionWorld), dFdy(positionWorld)));
  const flat = oneMinus(smoothstep(0.06, 0.3, face.dot(normalize(seen)).abs()));
  const close = oneMinus(smoothstep(near, far, seen.length())).toVar();
  const raised = float(plain).add(smoothstep(0.62, 1, skyLight).mul(outer * 0.6)).add(flat.mul(sideways));
  return mix(float(plain * 0.85), raised, close).min(0.92);
}
