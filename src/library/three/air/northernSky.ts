import type { VegetationEnvironment } from '../environment';
import { LOOK_VALUES } from '../looks/values';
import { exp, float, floor, Fn, fract, If, length, Loop, mix, oneMinus, pow, sin, smoothstep, step, vec2, vec3, type ShaderNode } from '../tsl';
import { smoothNoiseNode } from '../noise';
import { auroraRibbon, RIBBON_SAMPLES } from './auroraRibbon';

/**
 * Northern lights in a direction: folded curtains that stand on a high plane and are
 * walked upwards in a few steps, green at the hem and violet above. A mirror takes
 * fewer steps and a wider `soften`. `VegetationEnvironment.ribbon` gathers them in one curling band.
 */
export function northernLights(environment: VegetationEnvironment, ray: ShaderNode, steps: number, soften = 1): ShaderNode {
  const { aurora, ribbon, time } = environment;
  const { hem, crown, tall, fold, width, drift, strength, low } = LOOK_VALUES.aurora;
  return Fn(() => {
    const light = vec3(0).toVar();
    If(aurora.greaterThan(0).and(ribbon.lessThan(1)), () => {
      const foot = ray.xz.div(ray.y.max(0.02).add(0.13)).toVar();
      const passed = time.mul(drift).toVar();
      // A sheet is never thinner than the gap between two steps, or its hem would show as stripes.
      const wide = foot.y.abs().mul((tall / steps) * 0.8).add(width * soften).toVar();
      const patch = smoothstep(0.3, 0.62, smoothNoiseNode(vec2(foot.x.mul(0.2).sub(passed), foot.y.mul(0.16).add(11.7)))).mul(0.8).add(0.2).toVar();
      Loop(steps, ({ i }: { i: ShaderNode }) => {
        const height = float(i).add(0.5).div(steps).toVar();
        const spot = foot.mul(height.mul(tall).add(1)).toVar();
        const bent = spot.y.add(smoothNoiseNode(vec2(spot.x.mul(0.4).add(passed), spot.y.mul(0.22))).sub(0.5).mul(fold));
        const veil = smoothNoiseNode(vec2(spot.x.mul(0.12).add(passed.mul(0.6)), bent.mul(0.5).add(3.1))).sub(0.5).abs();
        const sheet = exp(veil.div(wide).negate()).mul(float(width * soften).div(wide).sqrt());
        // Fine rays stand upright in a curtain; some reach higher than others.
        const threads = smoothNoiseNode(vec2(spot.x.mul(4.2).add(passed.mul(3)), bent.mul(0.4))).toVar();
        const rise = exp(height.mul(mix(float(6.5), float(2), threads)).negate()).mul(smoothstep(0, 0.07, height));
        light.addAssign(mix(vec3(...hem), vec3(...crown), smoothstep(0.12, 0.75, height)).mul(sheet).mul(rise).mul(threads.mul(1.5).add(0.25)));
      });
      light.mulAssign(patch);
      light.mulAssign(aurora.mul(strength / steps).mul(smoothstep(low[0], low[1], ray.y)));
      light.mulAssign(oneMinus(ribbon));
    });
    If(aurora.greaterThan(0).and(ribbon.greaterThan(0)), () => {
      light.addAssign(auroraRibbon(environment, ray, soften > 1 ? RIBBON_SAMPLES.mirror : RIBBON_SAMPLES.sky, soften).mul(aurora).mul(ribbon));
    });
    return light;
  })();
}

/** Stars in a direction, each with a brightness, a warmth and a slow twinkle of its own. */
export function starlight({ stars, time }: VegetationEnvironment, ray: ShaderNode): ShaderNode {
  const { cells, radius, share, strength } = LOOK_VALUES.stars;
  return Fn(() => {
    const light = vec3(0).toVar();
    If(stars.greaterThan(0), () => {
      const place = ray.mul(cells).toVar();
      const cell = floor(place).toVar();
      const chance = (key: number): ShaderNode => fract(sin(cell.dot(vec3(12.9898, 78.233, 37.719)).add(key)).mul(43758.5453));
      const middle = vec3(chance(1.3), chance(7.1), chance(3.7)).mul(0.6).add(0.2);
      const off = length(fract(place).sub(middle)).div(radius);
      const bright = pow(chance(5.9), 7).mul(1.6).add(0.12).mul(step(chance(9.2), share));
      const twinkle = sin(time.mul(chance(2.2).mul(2).add(1)).add(chance(4.4).mul(40))).mul(0.2).add(0.8);
      light.assign(mix(vec3(0.7, 0.82, 1), vec3(1, 0.86, 0.7), chance(6.6)).mul(exp(off.mul(off).negate())).mul(bright).mul(twinkle).mul(stars).mul(strength).mul(smoothstep(0.02, 0.3, ray.y)));
    });
    return light;
  })();
}
