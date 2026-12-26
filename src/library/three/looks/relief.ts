import type { Texture } from 'three/webgpu';
import { cameraPosition, normalize, oneMinus, parallaxDirection, positionWorld, smoothstep, texture, uv, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

/** Where bark is read when its furrows have depth: two steps along the view, near by only. */
export function reliefPlace(surface: Texture, place: ShaderNode = uv()): ShaderNode {
  const { depth, near, far } = LOOK_VALUES.barkRelief;
  const reach = oneMinus(smoothstep(near, far, positionWorld.sub(cameraPosition).length())).mul(depth);
  const along = normalize(parallaxDirection).xy.mul(reach).toVar();
  const first = place.sub(along.mul(oneMinus(texture(surface, uv()).a)));
  return place.sub(along.mul(oneMinus(texture(surface, first).a))).toVar();
}
