import type { MeshStandardNodeMaterial } from 'three/webgpu';
import { CAP_PICTURE, GILL_PICTURE } from '../../../trees/fungusMesh';
import type { VegetationEnvironment } from '../environment';
import { AT_ONCE, isDrawn, tintLevel } from '../levels';
import { instanceSeed } from '../plantMotion';
import { attribute, float, max, mix, normalWorldGeometry, oneMinus, positionGeometry, fwidth, sin, smoothstep, step, uv, vec2, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

/** Folds of the gills in one half turn. */
const GILL_FOLDS = 46;

/** Light of a fungus that swells and sinks slowly, each in its own time. */
const breathing = ({ time }: VegetationEnvironment, own: ShaderNode): ShaderNode => sin(time.mul(0.5).add(own.mul(40))).mul(0.1).add(0.95);

/** Light that a part of a fungus gives; `share` is baked into its mesh and its billboard. */
export const fungusLight = (environment: VegetationEnvironment, color: ShaderNode, share: ShaderNode, own: ShaderNode): ShaderNode =>
  color.mul(share.mul(share).mul(0.75).add(share.mul(0.25))).mul(environment.glow).mul(breathing(environment, own)).mul(LOOK_VALUES.glow.gills);

/** Flesh of a stem, a darker cap with bright spots, and shining gills. */
export function paintFungus(material: MeshStandardNodeMaterial, environment: VegetationEnvironment, { stem, cap, light }: { readonly stem: ShaderNode; readonly cap: ShaderNode; readonly light: ShaderNode }): void {
  const { noise } = environment;
  const { spots: bright, skin: faint } = LOOK_VALUES.glow;
  const baked = attribute('color', 'vec3');
  const seed = instanceSeed();
  const onCap = step(CAP_PICTURE - 0.5, uv().x);
  const place = vec2(positionGeometry.x.add(positionGeometry.y.mul(0.4)), positionGeometry.z.sub(positionGeometry.y.mul(0.3))).add(seed.x.mul(31));
  const mottle = noise(place.mul(1.1)).mul(0.6).add(noise(place.mul(4.3)).mul(0.4)).toVar();
  const fibre = noise(vec2(uv().x.mul(21), uv().y.mul(1.6)));
  const skin = mix(stem.mul(fibre.mul(0.7).add(0.5)), cap.mul(mottle.mul(1.1).add(0.4)), onCap).mul(baked.x);
  const upward = smoothstep(0.1, 0.5, normalWorldGeometry.y);
  const spots = smoothstep(0.66, 0.72, noise(place.mul(1.7).add(9))).mul(upward).mul(onCap).mul(bright);
  // Folds stand on edge: bright combs with darker gaps, one tone where a pixel holds several.
  const under = step(GILL_PICTURE - 0.5, uv().x);
  const turn = uv().x.mul(GILL_FOLDS);
  const folds = mix(sin(turn.mul(Math.PI)).mul(0.5).add(0.5), float(0.5), smoothstep(0.35, 0.9, fwidth(turn))).mul(0.62).add(0.38);
  const share = max(baked.z.mul(mix(float(1), folds, under)), max(spots, float(faint)));
  material.colorNode = tintLevel(environment, mix(skin, light.mul(0.6), smoothstep(0.3, 1, baked.z).mul(0.5)), seed.w);
  material.maskNode = isDrawn(seed.z, float(AT_ONCE));
  material.roughnessNode = mix(float(0.7), float(0.38), onCap.mul(oneMinus(spots)));
  material.emissiveNode = fungusLight(environment, light, share, seed.x).add(environment.glowOn(skin));
}
