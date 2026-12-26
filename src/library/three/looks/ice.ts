import type { VegetationEnvironment } from '../environment';
import { dot, float, floor, Fn, fract, If, Loop, mix, normalize, oneMinus, sin, smoothstep, vec2, vec3, vec4, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

const scattered = (cell: ShaderNode): ShaderNode => fract(sin(vec2(cell.dot(vec2(127.1, 311.7)), cell.dot(vec2(269.5, 183.3)))).mul(43.7585));

/** Metres from a place to the nearest crack between plates of a size: long, nearly straight lines. */
function toCrack(place: ShaderNode, plate: number): ShaderNode {
  const spot = place.div(plate).toVar();
  const cell = floor(spot).toVar();
  const local = fract(spot).toVar();
  const first = vec2(9, 9).toVar();
  const second = vec2(9, 9).toVar();
  Loop(9, ({ i }: { i: ShaderNode }) => {
    const offset = vec2(float(i).mod(3).sub(1), floor(float(i).div(3)).sub(1)).toVar();
    const towards = offset.add(scattered(cell.add(offset))).sub(local).toVar();
    const near = dot(towards, towards);
    If(near.lessThan(dot(first, first)), () => {
      second.assign(first);
      first.assign(towards);
    }).ElseIf(near.lessThan(dot(second, second)), () => {
      second.assign(towards);
    });
  });
  return dot(first.add(second).mul(0.5), normalize(second.sub(first))).mul(plate);
}

/** Dark ice: its colour without snow (rgb), and the share of snow blown over it (a). */
export function darkIce({ noise }: VegetationEnvironment, place: ShaderNode, distance: ShaderNode, depth: ShaderNode): ShaderNode {
  const { deep, pale, crack, plates, line, veil, drifts, rim } = LOOK_VALUES.ice;
  return Fn(() => {
    // Lines wander a little; one pixel far off covers more than a line is wide.
    const bent = place.add(vec2(noise(place.mul(0.7)), noise(place.mul(0.7).add(19))).sub(0.5).mul(1.1)).toVar();
    const wide = distance.mul(0.0016).add(line).toVar();
    const large = toCrack(bent, plates[0]).toVar();
    const small = toCrack(bent.add(41), plates[1]).toVar();
    const lines = oneMinus(smoothstep(wide.mul(0.3), wide, large)).add(oneMinus(smoothstep(wide.mul(0.15), wide.mul(0.6), small)).mul(smoothstep(0.42, 0.62, noise(place.mul(0.13)))).mul(0.6)).clamp();
    // A crack is a pale wall that goes down into the ice.
    const walls = oneMinus(smoothstep(0, 0.42, large)).mul(noise(place.mul(3.3)).mul(0.8).add(0.1));
    const cloud = smoothstep(0.42, 0.75, noise(place.mul(0.31)).mul(0.6).add(noise(place.mul(1.4)).mul(0.4))).mul(veil);
    const color = mix(mix(vec3(...deep), vec3(...pale), cloud.add(walls.mul(0.5)).clamp()), vec3(...crack), lines.mul(0.85));
    const ribbon = noise(vec2(place.x.mul(0.21).add(place.y.mul(0.07)), place.y.mul(0.09))).mul(0.66).add(noise(place.mul(vec2(0.9, 0.42))).mul(0.24)).add(noise(place.mul(5)).mul(0.1));
    const shore = oneMinus(smoothstep(0, rim, depth.add(noise(place.mul(0.8)).sub(0.5).mul(0.3))));
    const snow = smoothstep(drifts[0], drifts[1], ribbon.add(shore.mul(0.35)));
    return vec4(color, snow);
  })();
}
