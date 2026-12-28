import type { VegetationEnvironment } from '../environment';
import { LOOK_VALUES } from '../looks/values';
import { atan, Fn, If, mix, oneMinus, pow, smoothstep, vec2, vec4, type ShaderNode } from '../tsl';

export interface TornSky {
  readonly direction: ShaderNode;
  readonly sun: ShaderNode;
  /** Share of the sky they take, 0..1. */
  readonly amount: ShaderNode;
  readonly drift: ShaderNode;
  readonly zenith: ShaderNode;
  readonly horizon: ShaderNode;
  /** Light of the breaks, and the hue that thin cloud takes away from the sun. */
  readonly glow: ShaderNode;
  readonly blush: ShaderNode;
}

/** Storm cloud torn into long streaks that run towards the light: dark undersides, thin veils with a hue of their own, bright breaks. Colour, and in w its share. */
export function tornClouds({ noise }: VegetationEnvironment, { direction, sun, amount, drift, zenith, horizon, glow, blush }: TornSky): ShaderNode {
  const { turn, stretch, warp, flat, thin, light, blushFrom, showers } = LOOK_VALUES.tornSky;
  return Fn(() => {
    const seen = vec4(0).toVar();
    If(amount.greaterThan(0), () => {
      const up = direction.y.max(0).toVar();
      const plane = direction.xz.div(up.add(flat)).toVar();
      const towards = sun.xz.div(sun.xz.length().max(0.05)).toVar();
      const course = vec2(towards.x.mul(Math.cos(turn)).sub(towards.y.mul(Math.sin(turn))), towards.x.mul(Math.sin(turn)).add(towards.y.mul(Math.cos(turn)))).toVar();
      const bent = plane.add(vec2(noise(plane.mul(0.55).add(3)), noise(plane.mul(0.55).add(41))).sub(0.5).mul(warp)).toVar();
      const run = vec2(bent.dot(course).sub(drift).mul(stretch[0]), bent.x.mul(course.y).sub(bent.y.mul(course.x)).mul(stretch[1])).toVar();
      const rags = noise(run.mul(2.7).add(8)).mul(0.25).add(noise(run.mul(vec2(7.5, 6.1)).add(2)).mul(0.13)).add(noise(run.mul(vec2(19, 14))).mul(0.07)).add(noise(run.mul(vec2(43, 31))).mul(0.035)).sub(0.022).toVar();
      const thick = noise(run).mul(0.56).add(rags).toVar();
      const lit = pow(direction.dot(sun).clamp(), 5).toVar();
      const open = smoothstep(thin[1], thin[0], thick.sub(lit.mul(0.07))).toVar();
      const veil = smoothstep(0.62, 0.36, noise(run.mul(vec2(1.3, 1.7)).add(23)).mul(0.6).add(rags.mul(0.9))).toVar();
      const dark = mix(zenith, horizon, 0.12).mul(veil.mul(0.5).add(0.7));
      const gray = mix(zenith, horizon, 0.62).mul(veil.mul(0.35).add(0.85));
      const body = mix(dark, gray, smoothstep(0.02, 0.6, open));
      // A second hue where cloud is thin enough for light, in wide fields away from the brightest place.
      const field = smoothstep(blushFrom[0], blushFrom[1], noise(plane.mul(0.62).add(vec2(5.3, 17))).add(rags.mul(0.3))).mul(smoothstep(0.08, 0.55, open)).mul(oneMinus(lit.mul(0.8)));
      const tinted = mix(body, blush, field.mul(0.8));
      const bright = smoothstep(0.5, 1, open.add(lit.mul(0.12))).mul(lit.mul(0.95).add(0.14));
      const broken = mix(tinted, glow.mul(light).mul(veil.mul(0.55).add(0.62)), bright.clamp(0, 0.95)).add(glow.mul(pow(lit, 9)).mul(open).mul(0.22));
      // Showers hang below the deck as slanted veils.
      const round = atan(direction.x, direction.z.negate()).add(up.mul(showers.slant));
      const hang = smoothstep(0.5, 0.7, noise(vec2(round.mul(showers.wide), 3)).mul(0.75).add(noise(vec2(round.mul(showers.fine), up.mul(1.5))).mul(0.25))).mul(smoothstep(showers.high, 0.02, up)).mul(oneMinus(lit.mul(0.75)));
      const low = mix(horizon.mul(0.8), blush, smoothstep(0.35, 0.65, noise(vec2(round.mul(1.7), up.mul(5))).add(0.05)).mul(0.6).mul(oneMinus(lit)));
      const deck = mix(low.add(glow.mul(pow(lit, 3)).mul(0.2)), broken, smoothstep(0.015, 0.2, up.add(thick.sub(0.5).mul(0.22))));
      seen.assign(vec4(deck.mul(oneMinus(hang.mul(showers.dark))), amount));
    });
    return seen;
  })();
}
