import type { CrackedCrust } from '../../../valley/ValleyRecipe';
import type { VegetationEnvironment } from '../environment';
import { cos, dot, float, floor, Fn, fract, If, Loop, mix, normalize, oneMinus, sin, smoothstep, step, uniform, vec2, vec3, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

const scattered = (cell: ShaderNode): ShaderNode => fract(sin(vec2(cell.dot(vec2(127.1, 311.7)), cell.dot(vec2(269.5, 183.3)))).mul(43.7585));

/** Slope along x and z (xy) and tone (z) of ground broken into plates, which end in soft dark gaps. */
export const crackedCrust = ({ noise }: VegetationEnvironment, place: ShaderNode, distance: ShaderNode, { amount, plate }: CrackedCrust): ShaderNode => {
  const strength = uniform(amount);
  const { gap, bevel, tilt, tone, sand, reach } = LOOK_VALUES.crust;
  return Fn(() => {
    const result = vec3(0, 0, 1).toVar();
    If(distance.lessThan(reach[1]), () => {
      // Blown sand fills the gaps in drifts, and small ones of its own run on over the plates.
      const drift = smoothstep(sand[0], sand[1], noise(place.mul(0.16).add(7.7)).mul(0.7).add(noise(place.mul(vec2(0.9, 0.5))).mul(0.3))).toVar();
      const seen = oneMinus(smoothstep(reach[0], reach[1], distance)).mul(strength).toVar();
      // Edges that wander, or the plates would look cut with a ruler; their size changes from place to place.
      const jagged = vec2(noise(place.mul(3.1 / plate)), noise(place.mul(3.1 / plate).add(31.7))).sub(0.5).mul(0.2);
      const bent = place.div(plate).add(jagged).add(vec2(noise(place.mul(0.5 / plate)), noise(place.mul(0.5 / plate).add(13.1))).mul(0.5)).toVar();
      const cell = floor(bent).toVar();
      const local = fract(bent).toVar();
      const first = vec2(9, 9).toVar();
      const second = vec2(9, 9).toVar();
      const own = vec2(0, 0).toVar();
      Loop(9, ({ i }: { i: ShaderNode }) => {
        const offset = vec2(float(i).mod(3).sub(1), floor(float(i).div(3)).sub(1)).toVar();
        const chance = scattered(cell.add(offset)).toVar();
        const towards = offset.add(chance).sub(local).toVar();
        const near = dot(towards, towards);
        If(near.lessThan(dot(first, first)), () => {
          second.assign(first);
          first.assign(towards);
          own.assign(chance);
        }).ElseIf(near.lessThan(dot(second, second)), () => {
          second.assign(towards);
        });
      });
      const across = normalize(second.sub(first)).toVar();
      const edge = dot(first.add(second).mul(0.5), across).mul(plate).toVar();
      // Wider gaps beside some plates; a pixel far off cannot show a thin one.
      const wide = own.x.mul(own.x).mul(1.6).add(0.5).mul(gap).mul(plate);
      const open = oneMinus(smoothstep(wide.mul(0.35), wide.add(distance.mul(0.0012)), edge));
      const lip = oneMinus(smoothstep(wide, wide.add(bevel * plate), edge)).mul(oneMinus(open));
      // One plate in two has split along a line of its own.
      const course = own.x.mul(43).add(noise(place.mul(2.3 / plate)).mul(0.9)).toVar();
      const split = first.x.mul(cos(course)).add(first.y.mul(sin(course))).add(own.y.sub(0.5).mul(0.3)).abs();
      const hairline = oneMinus(smoothstep(0.008, 0.03, split)).mul(step(0.5, fract(own.x.mul(17)))).mul(oneMinus(smoothstep(8, 30, distance)));
      const free = oneMinus(drift.mul(0.92)).toVar();
      const slope = own.sub(0.5).mul(tilt).add(across.mul(lip).mul(0.9)).mul(free);
      const plates = own.y.sub(0.5).mul(tone).add(1).add(lip.mul(0.12)).mul(oneMinus(hairline.mul(0.45))).mul(oneMinus(open.mul(0.85)));
      result.assign(vec3(slope.mul(seen), mix(float(1), mix(float(1.22), plates, free), seen)));
    });
    return result;
  })().toVar();
};
