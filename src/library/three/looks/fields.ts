import type { VegetationEnvironment } from '../environment';
import { cos, float, floor, fract, max, mix, sin, smoothstep, step, vec2, vec3, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

/** Fields with hedges between them on the land beyond a rectangle; the first kind of field is the grass itself. */
export function farFields({ noise }: VegetationEnvironment, place: ShaderNode, grass: ShaderNode, { metres, half }: { readonly metres: number; readonly half: readonly [number, number] }): ShaderNode {
  const { turn, hedge, pasture, stubble, plough, line, shares, sets } = LOOK_VALUES.fields;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const bent = place.add(vec2(noise(place.mul(0.011)), noise(place.mul(0.011).add(31))).sub(0.5).mul(metres * 0.7)).toVar();
  const row = bent.y.mul(c).sub(bent.x.mul(s)).div(metres).toVar();
  // Each row of fields is shifted, as if walls had been built one after another.
  const own = fract(sin(floor(row).mul(12.99)).mul(4375.5)).toVar();
  const column = bent.x.mul(c).add(bent.y.mul(s)).div(metres).mul(own.mul(0.5).add(0.55)).add(own.mul(7)).toVar();
  const chance = fract(sin(floor(column).mul(78.2).add(floor(row).mul(37.7))).mul(4358.5)).toVar();
  const furrow = cos(column.mul(metres * 1.3)).mul(0.08).add(1);
  const after = (share: number): ShaderNode => step(share, chance);
  const crop = mix(mix(mix(grass, vec3(...pasture), after(shares[0])), vec3(...stubble).mul(furrow), after(shares[1])), vec3(...plough).mul(furrow), after(shares[2]));
  const edge = vec2(column, row).fract().sub(0.5).abs();
  const rim = float(0.5).sub(max(edge.x, edge.y)).mul(metres);
  const hedged = mix(vec3(...line), crop.mul(noise(place.mul(0.09)).mul(0.3).add(0.85)), smoothstep(hedge * 0.4, hedge, rim.add(noise(place.mul(0.35)).sub(0.5).mul(2))));
  const outside = max(place.x.abs().sub(half[0]), place.y.abs().sub(half[1]));
  return mix(grass, hedged, smoothstep(0, sets, outside));
}
