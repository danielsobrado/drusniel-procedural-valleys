import type { VegetationEnvironment } from '../environment';
import { mix, oneMinus, smoothstep, vec2, vec3, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

interface RoadSite {
  readonly place: ShaderNode;
  readonly color: ShaderNode;
  /** How far wheels and feet have worn it here, 0..1. */
  readonly worn: ShaderNode;
  readonly fine: ShaderNode;
  /** 1 where small things are seen, 0 far off. */
  readonly near: ShaderNode;
  /** The picture of litter and pebbles at this place. */
  readonly found: ShaderNode;
  /** Share of stones, clods and straw. */
  readonly loose: number;
}

/** Height of clods and crumbs on a road, for its relief. */
export const clods = ({ noise }: VegetationEnvironment, place: ShaderNode): ShaderNode =>
  noise(place.mul(3.7)).mul(0.5).add(noise(place.mul(11)).mul(0.3)).add(noise(place.mul(31)).mul(0.2));

/** Dry earth of a cart road: packed and darker in its ruts, crumbled beside them, with pebbles that wheels threw out and straw that fell from the load. */
export function cartRoad(environment: VegetationEnvironment, { place, color, worn, fine, near, found, loose }: RoadSite): ShaderNode {
  const { noise } = environment;
  const { rut, packed, crumbs, stones, straw, strawTone, strawLine } = LOOK_VALUES.road;
  const patch = noise(place.mul(0.6).add(11)).toVar();
  const crumbled = clods(environment, place).toVar();
  const inRut = smoothstep(rut[0], rut[1], worn.add(noise(place.mul(1.3)).sub(0.5).mul(0.25))).toVar();
  const earth = color.mul(patch.mul(0.35).add(0.8)).mul(mix(crumbled.sub(0.5).mul(crumbs * 2).add(1.04), vec3(...packed).mul(fine.mul(0.2).add(0.9)), inRut));
  const strewn = smoothstep(0.42, 0.75, patch.add(oneMinus(inRut).mul(0.2))).mul(loose).mul(oneMinus(inRut.mul(0.6)));
  const line = oneMinus(strewn.mul(stones));
  const gravel = mix(earth, vec3(0.46, 0.36, 0.25).mul(found.z.mul(1.5).add(0.25)), smoothstep(line, line.add(0.1), found.w).mul(smoothstep(0, 0.05, strewn)));
  // Stalks lie in every direction: thin strokes in a few of them.
  const stroke = (turn: number, shift: number): ShaderNode => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const at = vec2(place.x.mul(c).add(place.y.mul(s)), place.y.mul(c).sub(place.x.mul(s))).add(noise(place.mul(2.1).add(shift)).mul(0.12));
    return smoothstep(...strawLine, noise(at.mul(vec2(3.6, 62)).add(shift)));
  };
  const lying = stroke(0.4, 3).max(stroke(1.5, 17)).max(stroke(2.5, 41)).mul(smoothstep(0.35, 0.65, noise(place.mul(0.9).add(23)).add(oneMinus(worn).mul(0.35)))).mul(loose).mul(straw);
  return mix(gravel, vec3(...strawTone).mul(fine.mul(0.5).add(0.75)), lying.mul(near.mul(0.75).add(0.1)));
}
