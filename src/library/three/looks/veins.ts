import type { VegetationEnvironment } from '../environment';
import { abs, cameraPosition, float, fract, fwidth, max, mix, oneMinus, positionWorld, smoothstep, uv, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

/** 1 near the eye, 0 where veins are finer than a pixel. */
const closeBy = (): ShaderNode => {
  const { near, far } = LOOK_VALUES.veins;
  return oneMinus(smoothstep(near, far, positionWorld.sub(cameraPosition).length()));
};

/**
 * Tone of the midrib and the veins of a leaf of the understory. Its mesh runs from 0 to 1
 * across the leaf; along it, whole numbers lie on side veins. Lines keep the width of a pixel at least.
 */
export function veined(leafy: ShaderNode): ShaderNode {
  const { midrib, side, blade, tone } = LOOK_VALUES.veins;
  const place = uv();
  const across = abs(place.x.sub(0.5)).mul(2).toVar();
  const thin = max(fwidth(across), 0.012);
  const rib = oneMinus(smoothstep(midrib * 0.4, float(midrib).add(thin), across.add(place.y.mul(0.012))));
  const past = abs(fract(place.y.add(0.5)).sub(0.5));
  const vein = oneMinus(smoothstep(0.015, max(fwidth(place.y), side), past)).mul(oneMinus(across.mul(0.75))).mul(smoothstep(0.5, 0.9, place.y)).mul(place.y.greaterThan(1.02).select(float(1), float(0)));
  const nerve = oneMinus(smoothstep(0.02, max(fwidth(across), 0.07), abs(across.sub(0.46)))).mul(blade);
  const furrow = smoothstep(midrib, midrib * 2.2, across).mul(oneMinus(smoothstep(midrib * 2.2, 0.42, across)));
  const lines = max(max(rib, vein.mul(0.7)), nerve).mul(tone).sub(furrow.mul(0.14));
  return mix(float(1), lines.add(1), closeBy().mul(leafy));
}

/** Broken sheen: wax wears off in patches, so no leaf shines like plastic. */
export const leafGloss = ({ noise }: VegetationEnvironment): ShaderNode => {
  const { gloss, patches } = LOOK_VALUES.veins;
  return smoothstep(0.3, 0.75, noise(positionWorld.xz.add(positionWorld.y).mul(patches))).mul(gloss).add(0.05);
};
