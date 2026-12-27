import type { VegetationEnvironment } from '../environment';
import { LOOK_VALUES } from '../looks/values';
import { float, Fn, If, mix, oneMinus, pow, smoothstep, vec3, vec4, type ShaderNode } from '../tsl';

export interface HeapedSky {
  /** Towards the sun. */
  readonly sun: ShaderNode;
  /** Share of the sky that carries clouds, 0..1. */
  readonly amount: ShaderNode;
  readonly drift: ShaderNode;
  readonly horizon: ShaderNode;
  readonly zenith: ShaderNode;
  /** What the clouds are lit by. */
  readonly light: ShaderNode;
}

/** Fair-weather clouds in rows, the far ones lower and smaller: flat below, heaped above, lit from the side of the sun. Colour (rgb) and cover (a). */
export function heapedClouds({ noise }: VegetationEnvironment, direction: ShaderNode, { sun, amount, drift, horizon, zenith, light }: HeapedSky): ShaderNode {
  const { rows, base: shaded, top, soft } = LOOK_VALUES.cumulus;
  return Fn(() => {
    const seen = vec4(0).toVar();
    If(amount.greaterThan(0), () => {
      const up = direction.y;
      const flat = direction.xz.div(direction.xz.length().max(0.001)).toVar();
      const sunward = sun.xz.div(sun.xz.length().max(0.001)).sub(flat).mul(0.5).toVar();
      rows.forEach(([foot, tall, count, sparse], row) => {
        // Rings round the viewer unroll the sky without a seam.
        const spot = (ring: ShaderNode): ShaderNode => flat.mul(ring.add(count)).add(row * 19.3).add(drift.mul(row === 0 ? 2.2 : 1.4));
        const rise = up.sub(foot).div(tall).toVar();
        const ring = rise.mul(count * tall * 1.1).toVar();
        const across = spot(float(0)).toVar();
        const body = noise(across).mul(0.74).add(noise(across.mul(2.7).add(3.3)).mul(0.26));
        // A dome over the middle of each cloud, with smaller heaps on its back.
        const dome = pow(smoothstep(0, 0.24, body.sub(float(sparse).add(oneMinus(amount).mul(0.16)))), 0.75).toVar();
        const here = across.add(flat.mul(ring)).toVar();
        // Rounded heaps with creases between them, the small ones on the backs of the large.
        const puffs = (at: ShaderNode, fine: number): ShaderNode => {
          const heap = (scale: number, shift: number): ShaderNode => noise(at.mul(scale).add(shift)).sub(0.5).abs().mul(3.4).min(1);
          return heap(1.7, 1.7).mul(0.5).add(heap(4.1, 5.9).mul(0.28)).add(heap(9.3, 2.1).mul(0.15 * fine)).add(heap(21, 7.7).mul(0.07 * fine));
        };
        const lump = puffs(here, 1).toVar();
        // Heaps swell a dome but never leave it, so no scrap floats beside a cloud.
        const high = rise.max(0).toVar();
        const thick = dome.mul(lump.mul(0.62).add(0.5)).sub(high).toVar();
        const cover = smoothstep(0, soft, thick).mul(smoothstep(-0.02, 0.07, rise.add(lump.sub(0.5).mul(0.06)))).toVar();
        // What faces the sun shines, creases and undersides lie in blue shade, thin rims let light through.
        const turned = lump.sub(puffs(here.add(sunward.mul(0.2)), 0.4)).mul(1.5);
        const climbed = high.div(dome.max(0.25)).toVar();
        const rim = oneMinus(smoothstep(0, 0.3, thick)).mul(pow(direction.dot(sun).clamp(), 2).mul(0.2).add(0.95));
        const lit = smoothstep(-0.1, 1.3, turned.mul(1.2).add(climbed.mul(0.85)).add(lump.mul(0.4)).sub(0.1)).toVar();
        const gray = mix(horizon, zenith, 0.3).mul(shaded).add(vec3(0.1, 0.1, 0.13));
        const tone = mix(gray, light.mul(top), lit.max(rim.mul(0.9)));
        // Far rows stand in more air.
        const own = mix(tone, horizon, row * 0.22);
        seen.assign(mix(seen, vec4(own, 1), cover.mul(oneMinus(seen.w))));
      });
    });
    return seen;
  })();
}
