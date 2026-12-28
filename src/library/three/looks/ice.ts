import type { VegetationEnvironment } from '../environment';
import { cameraPosition, dot, float, floor, Fn, fract, If, Loop, mix, normalize, oneMinus, positionWorld, sin, smoothstep, vec2, vec3, vec4, type ShaderNode } from '../tsl';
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

/** What is caught in clear ice: pale walls of cracks that lean away below the surface, and strings of flat bubbles. */
function within({ noise }: VegetationEnvironment, bent: ShaderNode, place: ShaderNode, look: ShaderNode, distance: ShaderNode): ShaderNode {
  const { plates, sunk, bubbles } = LOOK_VALUES.ice;
  return Fn(() => {
    const near = oneMinus(smoothstep(9, 24, distance)).toVar();
    const light = float(0).toVar();
    If(near.greaterThan(0), () => {
      for (const [depth, share] of sunk) {
        const wall = toCrack(bent.add(look.mul(depth)), plates[0]);
        light.addAssign(oneMinus(smoothstep(0, 0.05 + depth * 0.5, wall)).mul(share));
      }
      light.mulAssign(noise(place.mul(2.3)).mul(1.5).sub(0.2).clamp());
      const [cells, radius] = bubbles;
      for (const depth of [0.05, 0.16]) {
        const spot = place.add(look.mul(depth)).mul(cells).add(depth * 90).toVar();
        const cell = floor(spot).toVar();
        const middle = scattered(cell).mul(0.6).add(0.2);
        const size = scattered(cell.add(31)).x.toVar();
        const off = fract(spot).sub(middle).length().div(size.mul(radius).add(0.05));
        const gathered = smoothstep(0.6, 0.72, noise(place.mul(0.9).add(depth * 40)));
        light.addAssign(smoothstep(1, 0.7, off).mul(smoothstep(0.1, 0.9, off).mul(0.7).add(0.3)).mul(gathered).mul(0.5 - depth));
      }
    });
    return light.mul(near).clamp();
  })();
}

/** Dark ice: its colour without snow (rgb), and the share of snow blown over it (a). */
export function darkIce(environment: VegetationEnvironment, place: ShaderNode, distance: ShaderNode, depth: ShaderNode): ShaderNode {
  const { noise } = environment;
  const { deep, pale, crack, plates, line, veil, drifts, rim, frost } = LOOK_VALUES.ice;
  return Fn(() => {
    // Lines wander a little; one pixel far off covers more than a line is wide.
    const bent = place.add(vec2(noise(place.mul(0.9)), noise(place.mul(0.9).add(19))).sub(0.5).mul(1.3)).add(vec2(noise(place.mul(5.3)), noise(place.mul(5.3).add(7))).sub(0.5).mul(0.16)).toVar();
    const wide = distance.mul(0.003).add(line).toVar();
    const large = toCrack(bent, plates[0]).toVar();
    const small = toCrack(bent.add(41), plates[1]).toVar();
    const least = toCrack(bent.mul(vec2(1, 0.7)).add(13), plates[2]).toVar();
    // Cracks swell, thin out and end; fine ones branch from the large.
    const strength = noise(place.mul(1.7).add(3)).toVar();
    const beside = oneMinus(smoothstep(0.1, 1.5, large)).toVar();
    const lines = oneMinus(smoothstep(0, wide.mul(strength.mul(1.6).add(0.15)), large)).mul(0.9)
      .add(oneMinus(smoothstep(0, wide.mul(0.6), small)).mul(smoothstep(0.42, 0.62, noise(place.mul(0.33)).mul(0.6).add(beside.mul(0.4)))).mul(0.55))
      .add(oneMinus(smoothstep(0, wide.mul(0.45), least)).mul(beside).mul(smoothstep(0.45, 0.6, strength)).mul(0.5)).clamp();
    const towards = positionWorld.sub(cameraPosition).toVar();
    // Bent by the ice, sight goes down more steeply than in air.
    const look = towards.xz.div(towards.length().max(0.01)).mul(0.76).div(towards.y.div(towards.length().max(0.01)).pow(2).mul(0.58).add(0.42).sqrt());
    const inside = within(environment, bent, place, look, distance);
    const cloud = smoothstep(0.42, 0.75, noise(place.mul(0.31)).mul(0.6).add(noise(place.mul(1.4)).mul(0.4))).mul(veil);
    const ribbon = noise(vec2(place.x.mul(0.21).add(place.y.mul(0.07)), place.y.mul(0.09))).mul(0.62).add(noise(place.mul(vec2(0.9, 0.42))).mul(0.22)).add(noise(place.mul(3.1)).mul(0.1)).add(noise(place.mul(11)).mul(0.06));
    const shore = oneMinus(smoothstep(0, rim, depth.add(noise(place.mul(0.8)).sub(0.5).mul(0.3))));
    const blown = ribbon.add(shore.mul(0.35)).toVar();
    // Frost feathers out from the rims of the snow.
    const feathers = smoothstep(drifts[0] - frost, drifts[0], blown).mul(smoothstep(0.35, 0.7, noise(place.mul(vec2(23, 9))).mul(0.5).add(noise(place.mul(7)).mul(0.5))));
    const clear = mix(vec3(...deep), vec3(...pale), cloud.mul(0.6).add(inside).clamp());
    const color = mix(mix(clear, vec3(...crack).mul(0.7), feathers.mul(0.55)), vec3(...crack), lines.mul(0.8).mul(oneMinus(smoothstep(6, 40, distance).mul(0.6))));
    return vec4(color, smoothstep(drifts[0], drifts[1], blown));
  })();
}
