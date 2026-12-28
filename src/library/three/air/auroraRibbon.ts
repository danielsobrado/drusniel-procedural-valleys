import { Vector4 } from 'three/webgpu';
import type { VegetationEnvironment } from '../environment';
import { smoothNoiseNode } from '../noise';
import { LOOK_VALUES } from '../looks/values';
import { atan, exp, float, Fn, fract, If, Loop, max, mix, smoothstep, uniformArray, vec2, vec3, type ShaderNode } from '../tsl';

const RADIANS = Math.PI / 180;

/** Width of a sample against the way to the next one, so that none of them shows. */
const OVERLAP = 0.95;

/** Samples of the ribbon that are drawn in the sky, and in water. */
export const RIBBON_SAMPLES = { sky: 72, mirror: 30 } as const;

/** A smooth curve through rows of numbers, at `along` 0..1. */
function passing(rows: readonly (readonly number[])[], along: number): number[] {
  const at = Math.min(rows.length - 1.0001, Math.max(0, along * (rows.length - 1)));
  const [from, t] = [Math.floor(at), at % 1];
  const [a, b, c, d] = [-1, 0, 1, 2].map((step) => rows[Math.min(rows.length - 1, Math.max(0, from + step))]);
  return b.map((value, key) => value + 0.5 * t * (c[key] - a[key] + t * (2 * a[key] - 5 * value + 4 * c[key] - d[key] + t * (3 * (value - c[key]) + d[key] - a[key]))));
}

/**
 * Samples along the course of the ribbon: bearing, height, slope of the hem and width of each, all in radians, then its
 * light, how high it reaches and its place along the ribbon.
 */
export function ribbonSamples(count: number): { readonly spots: Vector4[]; readonly looks: Vector4[] } {
  const { course } = LOOK_VALUES.auroraRibbon;
  const step = 0.5 / count;
  const samples = Array.from({ length: count }, (_, index) => {
    const along = (index + 0.5) / count;
    const [bearing, height, strength, reach] = passing(course, along);
    const [before, after] = [passing(course, along - step), passing(course, along + step)];
    const [across, up] = [(after[0] - before[0]) * RADIANS, (after[1] - before[1]) * RADIANS];
    const way = Math.hypot(across, up);
    // Where the hem stands upright, the samples themselves follow it.
    const slope = (across * up) / (across * across + up * up);
    const width = way * OVERLAP;
    return {
      spot: new Vector4(bearing * RADIANS, height * RADIANS, slope, width),
      look: new Vector4((Math.max(0, strength) * way) / (width * Math.sqrt(2 * Math.PI)), reach, along * course.length, 0)
    };
  });
  return { spots: samples.map(({ spot }) => spot), looks: samples.map(({ look }) => look) };
}

/**
 * Northern lights as one curtain that sweeps across the sky and curls back under itself: sharp and brightest at its hem,
 * with fine rays that fade upwards. Its course is a row of samples whose light runs into one another, so the
 * curtain brightens where it turns away from the eye. A dim glow of the sun below the horizon lies beside it.
 */
export function auroraRibbon({ time }: VegetationEnvironment, ray: ShaderNode, count: number, soften = 1): ShaderNode {
  const { hem, veil, dusk, duskAt: [duskBearing, duskHeight, duskWide, duskTall], band, tall, sharp, rays, drift, strength } = LOOK_VALUES.auroraRibbon;
  const { spots, looks } = ribbonSamples(count);
  return Fn(() => {
    const [spotOf, lookOf] = [uniformArray(spots, 'vec4'), uniformArray(looks, 'vec4')];
    const height = atan(ray.y, ray.xz.length().max(1e-4)).toVar();
    const passed = time.mul(drift).toVar();
    // The whole curtain sways a little, more of it high above the hem.
    const bearing = atan(ray.x, ray.z.negate()).add(smoothNoiseNode(vec2(height.mul(5).add(passed), passed.mul(0.7))).sub(0.5).mul(0.02)).toVar();
    const fine = smoothNoiseNode(vec2(bearing.mul(rays[1]).add(passed.mul(4)), height.mul(0.9))).toVar();
    const light = vec2(0).toVar();
    Loop(count, ({ i }: { i: ShaderNode }) => {
      const spot = spotOf.element(i).toVar();
      const off = fract(bearing.sub(spot.x).div(Math.PI * 2).add(0.5)).sub(0.5).mul(Math.PI * 2).toVar();
      const share = off.div(spot.w).toVar();
      If(share.abs().lessThan(3.2), () => {
        const look = lookOf.element(i).toVar();
        const above = height.sub(spot.y).sub(off.mul(spot.z)).toVar();
        const coarse = smoothNoiseNode(vec2(bearing.mul(rays[0]).add(passed.mul(2)), look.z.mul(0.9)));
        // Rays run into one another high above the hem.
        const thread = coarse.mul(0.72).add(fine.mul(0.28)).sub(0.5).mul(exp(max(above, 0).mul(-5)).mul(1.3)).add(0.5).clamp().toVar();
        const rise = max(above, 0).div(look.y.mul(thread.mul(0.7).add(0.65))).toVar();
        const edge = smoothstep(sharp[0] * soften, sharp[1] * soften, above);
        const shine = exp(share.mul(share).mul(-0.5)).mul(look.x).mul(edge).toVar();
        light.addAssign(vec2(exp(rise.div(-band)).mul(thread.mul(0.5).add(0.75)), exp(rise.div(-tall)).mul(thread.mul(0.6).add(0.6))).mul(shine));
      });
    });
    const glow = vec2(bearing.div(RADIANS).sub(duskBearing).div(duskWide), height.div(RADIANS).sub(duskHeight).div(duskTall)).toVar();
    return vec3(...hem).mul(light.x).add(vec3(...veil).mul(light.y).mul(0.42)).mul(strength)
      .add(vec3(...dusk).mul(exp(glow.dot(glow).negate())))
      .mul(mix(float(1), float(0.6), smoothstep(0.9, 1.4, height)));
  })();
}
