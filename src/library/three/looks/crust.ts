import type { CrackedCrust } from '../../../valley/ValleyRecipe';
import { dot, float, floor, Fn, fract, If, Loop, mix, normalize, oneMinus, sin, smoothstep, uniform, vec2, vec3, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

const scattered = (cell: ShaderNode): ShaderNode => fract(sin(vec2(cell.dot(vec2(127.1, 311.7)), cell.dot(vec2(269.5, 183.3)))).mul(43.7585));

/** Slope along x and z (xy) and tone (z) of ground broken into plates, which end in soft dark gaps. */
export const crackedCrust = (place: ShaderNode, distance: ShaderNode, { amount, plate }: CrackedCrust): ShaderNode => {
  const strength = uniform(amount);
  const { gap, bevel, tilt, tone, reach } = LOOK_VALUES.crust;
  return Fn(() => {
    const result = vec3(0, 0, 1).toVar();
    If(distance.lessThan(reach[1]), () => {
      const seen = oneMinus(smoothstep(reach[0], reach[1], distance)).mul(strength).toVar();
      // Edges that wander, or the plates would look cut with a ruler.
      const bent = place.add(vec2(sin(place.y.mul(5.3 / plate)), sin(place.x.mul(4.7 / plate))).mul(0.09 * plate)).div(plate).toVar();
      const cell = floor(bent).toVar();
      const local = fract(bent).toVar();
      const first = vec2(9, 9).toVar();
      const second = vec2(9, 9).toVar();
      const own = vec2(0, 0).toVar();
      Loop(9, ({ i }: { i: ShaderNode }) => {
        const step = vec2(float(i).mod(3).sub(1), floor(float(i).div(3)).sub(1)).toVar();
        const chance = scattered(cell.add(step)).toVar();
        const towards = step.add(chance).sub(local).toVar();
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
      const slope = own.sub(0.5).mul(tilt).add(across.mul(lip).mul(0.9));
      result.assign(vec3(slope.mul(seen), mix(float(1), own.y.sub(0.5).mul(tone).add(1).add(lip.mul(0.12)).mul(oneMinus(open.mul(0.82))), seen)));
    });
    return result;
  })().toVar();
};
