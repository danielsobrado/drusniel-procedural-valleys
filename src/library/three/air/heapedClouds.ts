import { TAU } from '../../../core/math';
import type { VegetationEnvironment } from '../environment';
import { LOOK_VALUES } from '../looks/values';
import { atan, float, Fn, fract, If, mix, oneMinus, pow, sin, smoothstep, vec2, vec3, vec4, type ShaderNode } from '../tsl';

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

/** Balls that make up one cloud: across, up and their radius, against its height. */
const HEAP = [[-1.3, 0.1, 0.27], [-0.8, 0.24, 0.4], [-0.1, 0.4, 0.55], [0.62, 0.3, 0.45], [1.18, 0.12, 0.3], [0.24, 0.74, 0.36], [-0.42, 0.62, 0.33]] as const;

const chanceOf = (cell: ShaderNode, salt: number): ShaderNode => fract(sin(cell.mul(12.9898).add(salt * 78.233)).mul(43758.5453));

/** Fair-weather clouds in rows, the far ones lower and smaller: balls heaped on a flat base, each lit as a body from the side of the sun. Colour (rgb) and cover (a). */
export function heapedClouds({ noise }: VegetationEnvironment, direction: ShaderNode, { sun, amount, drift, horizon, zenith, light }: HeapedSky): ShaderNode {
  const { rows, base: shaded, top, soft, ragged } = LOOK_VALUES.cumulus;
  return Fn(() => {
    const seen = vec4(0).toVar();
    If(amount.greaterThan(0), () => {
      const flat = direction.xz.div(direction.xz.length().max(0.001)).toVar();
      const round = atan(flat.x, flat.y).div(TAU).add(0.5).toVar();
      const rise = direction.y.clamp(-1, 1).asin().toVar();
      // The sun as a cloud here has it: to its right, above it, and before it.
      const from = vec3(sun.x.mul(flat.y).sub(sun.z.mul(flat.x)), sun.y, sun.dot(direction).negate()).toVar();
      const through = pow(sun.dot(direction).clamp(), 3).toVar();
      rows.forEach(([foot, tall, count, share], row) => {
        const along = round.add(drift.mul(0.03 / (row + 1))).mul(count).toVar();
        // The nearest ball of all clouds that reach here: its outward direction (xyz) and how deep the cloud is (w).
        const ball = vec4(0, 0, 1, 0).toVar();
        const height = float(0).toVar();
        for (const beside of [-1, 0, 1]) {
          const place = along.floor().add(beside).toVar();
          const cell = place.sub(place.div(count).floor().mul(count)).add(row * 37).toVar();
          If(chanceOf(cell, 1).lessThan(amount.mul(share)), () => {
            const size = mix(float(0.55), 1.1, chanceOf(cell, 2)).mul(tall).toVar();
            const middle = place.add(chanceOf(cell, 3).mul(0.5).add(0.25));
            const spot = vec2(along.sub(middle).mul(TAU / count).mul(direction.y.mul(direction.y).oneMinus().sqrt()), rise.sub(foot)).div(size).toVar();
            If(spot.x.abs().lessThan(1.9).and(spot.y.greaterThan(-0.15)).and(spot.y.lessThan(1.4)), () => {
              const own = spot.add(cell.mul(3.17)).toVar();
              const puff = vec2(noise(own.mul(2.6)), noise(own.mul(2.6).add(17))).sub(0.5).mul(0.6).add(vec2(noise(own.mul(6.7)), noise(own.mul(6.7).add(31))).sub(0.5).mul(0.27)).add(vec2(noise(own.mul(15)), noise(own.mul(15).add(5))).sub(0.5).mul(0.11));
              const at = spot.add(puff.mul(ragged)).toVar();
              HEAP.forEach(([x, y, radius], index) => {
                const swollen = chanceOf(cell, 10 + index).mul(0.5).add(0.9).mul(radius);
                const off = at.sub(vec2(chanceOf(cell, 20 + index).sub(0.5).mul(0.3).add(x), y)).div(swollen).toVar();
                const depth = oneMinus(off.dot(off)).toVar();
                const front = depth.max(0).sqrt().mul(swollen).toVar();
                If(depth.greaterThan(0).and(front.greaterThan(ball.w)), () => {
                  ball.assign(vec4(off, depth.sqrt(), front));
                  height.assign(spot.y);
                });
              });
            });
          });
        }
        // Rims thin out into wisps.
        const wisp = noise(vec2(round.mul(count * 9), rise.mul(57))).mul(0.6).add(noise(vec2(round.mul(count * 23), rise.mul(131))).mul(0.4)).toVar();
        const cover = smoothstep(0, soft, ball.w.sub(wisp.mul(soft * 0.45))).mul(smoothstep(0, 0.2, height.add(wisp.mul(0.1)))).toVar();
        const turned = ball.xyz.dot(from);
        const lit = smoothstep(-0.7, 0.95, turned.add(height.mul(0.75))).toVar();
        const thin = oneMinus(smoothstep(0, 0.22, ball.w));
        const gray = mix(horizon, zenith, 0.3).mul(shaded).add(vec3(0.1, 0.1, 0.13));
        const tone = mix(gray, light.mul(top), lit.max(thin.mul(through.mul(0.7).add(0.3))));
        // Far rows stand in more air.
        const own = mix(tone, horizon, row * 0.17);
        seen.assign(mix(seen, vec4(own, 1), cover.mul(oneMinus(seen.w))));
      });
    });
    return seen;
  })();
}
