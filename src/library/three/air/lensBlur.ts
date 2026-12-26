import type { Texture } from 'three/webgpu';
import { LOOK_VALUES } from '../looks/values';
import { float, Fn, If, max, oneMinus, screenUV, smoothstep, texture, vec2, type ShaderNode } from '../tsl';

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

export interface LensNodes {
  /** 0 leaves the picture as it is. */
  readonly strength: ShaderNode;
  /** Width of the picture against its height. */
  readonly aspect: ShaderNode;
  /** Metres to what is seen at a place of the picture. */
  readonly distanceAt: (place: ShaderNode) => ShaderNode;
}

/** The picture through an open lens: sharp in the middle distance, soft far away and right before the eye. */
export function lensBlur(picture: Texture, { strength, aspect, distanceAt }: LensNodes): ShaderNode {
  const { taps, radius, far, near, least } = LOOK_VALUES.lens;
  const softness = (metres: ShaderNode): ShaderNode =>
    max(smoothstep(far[0], far[1], metres), oneMinus(smoothstep(near[0], near[1], metres))).mul(1 - least).add(least);
  return Fn(() => {
    const sum = texture(picture, screenUV).rgb.toVar();
    If(strength.greaterThan(0), () => {
      const here = distanceAt(screenUV).toVar();
      const reach = softness(here).mul(strength).mul(radius).toVar();
      const weight = float(1).toVar();
      for (let tap = 0; tap < taps; tap += 1) {
        const away = Math.sqrt((tap + 0.5) / taps);
        const place = screenUV.add(vec2(Math.cos(tap * GOLDEN) * away, Math.sin(tap * GOLDEN) * away).mul(reach).div(vec2(aspect, 1))).toVar();
        const other = distanceAt(place).toVar();
        // Sharp things in front keep their edge and do not bleed into the soft ones behind.
        const share = max(smoothstep(0.6, 0.95, other.div(here)), softness(other));
        sum.addAssign(texture(picture, place).rgb.mul(share));
        weight.addAssign(share);
      }
      sum.divAssign(weight);
    });
    return sum;
  })();
}
