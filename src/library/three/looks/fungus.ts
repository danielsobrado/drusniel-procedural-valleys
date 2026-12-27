import type { MeshStandardNodeMaterial } from 'three/webgpu';
import { TAU } from '../../../core/math';
import { CAP_PICTURE, GILL_PICTURE, THREAD_PICTURE } from '../../../trees/fungusMesh';
import type { VegetationEnvironment } from '../environment';
import { AT_ONCE, isDrawn, tintLevel } from '../levels';
import { instanceSeed } from '../plantMotion';
import { atan, attribute, cos, float, fwidth, length, mix, normalWorldGeometry, normalView, oneMinus, positionGeometry, positionViewDirection, pow, sin, smoothstep, step, uv, vec2, type ShaderNode } from '../tsl';
import { soiledFoot } from './feet';
import { LOOK_VALUES } from './values';

/** Light of a fungus that swells and sinks slowly, each in its own time. */
const breathing = ({ time }: VegetationEnvironment, own: ShaderNode): ShaderNode => sin(time.mul(0.5).add(own.mul(40))).mul(0.1).add(0.95);

/** Light that a part of a fungus gives; `share` is baked into its mesh and its billboard. */
export const fungusLight = (environment: VegetationEnvironment, color: ShaderNode, share: ShaderNode, own: ShaderNode): ShaderNode =>
  color.mul(share.mul(share).mul(0.75).add(share.mul(0.25))).mul(environment.glow).mul(breathing(environment, own)).mul(LOOK_VALUES.glow.gills);

/** Thin blades that stand round the stem, each of its own brightness; between two long ones a short one begins half way out. */
function gillBlades({ noise }: VegetationEnvironment, round: ShaderNode, out: ShaderNode, dense: ShaderNode): ShaderNode {
  const { folds, thin, mean } = LOOK_VALUES.gills;
  // Blades waver a little, together with their neighbours.
  const angle = atan(round.y, round.x).add(noise(round.mul(4.3)).sub(0.5).mul(0.05)).toVar();
  const own = noise(round.div(out.max(0.05)).mul(29).add(3.3)).mul(0.9).add(0.45);
  const blade = (count: number, shift: number): ShaderNode => pow(cos(angle.mul(count).add(shift)).mul(0.5).add(0.5), float(thin));
  const long = blade(folds, 0);
  const short = blade(folds, Math.PI).mul(smoothstep(0.42, 0.6, out)).mul(0.75);
  const seen = long.add(short).mul(own);
  // One tone where a pixel holds several.
  const width = dense.mul(folds / TAU).div(out.max(0.05));
  return mix(seen, float(mean), smoothstep(0.3, 0.75, width));
}

/** A dark fibrous stem, a dark cap whose light seeps through towards its rim, and gills that shine. */
export function paintFungus(material: MeshStandardNodeMaterial, environment: VegetationEnvironment, { stem, cap, light }: { readonly stem: ShaderNode; readonly cap: ShaderNode; readonly light: ShaderNode }): void {
  const { noise } = environment;
  const { spots: bright, skin: faint } = LOOK_VALUES.glow;
  const { gaps, core, streaks, sheen } = LOOK_VALUES.gills;
  const baked = attribute('color', 'vec3');
  const seed = instanceSeed();
  const from = (picture: number): ShaderNode => step(picture - 1.5, uv().x);
  const [aboveStem, under, thread] = [from(CAP_PICTURE), from(GILL_PICTURE), from(THREAD_PICTURE + 0.5)];
  const onCap = aboveStem.mul(oneMinus(under)).toVar();
  const onGills = under.mul(oneMinus(thread)).toVar();
  const round = vec2(uv().x.sub(mix(float(CAP_PICTURE), float(GILL_PICTURE), under)), uv().y).toVar();
  const out = length(round).toVar();
  const place = vec2(positionGeometry.x.add(positionGeometry.y.mul(0.4)), positionGeometry.z.sub(positionGeometry.y.mul(0.3))).add(seed.x.mul(31));
  const mottle = noise(place.mul(1.1)).mul(0.6).add(noise(place.mul(4.3)).mul(0.4)).toVar();
  const fibre = noise(vec2(uv().x.mul(21), uv().y.mul(2.6))).mul(0.65).add(noise(vec2(uv().x.mul(57), uv().y.mul(9))).mul(0.35)).toVar();
  // Fine lines run down a cap from its crown.
  const way = round.div(out.max(0.02));
  const lines = noise(way.mul(13).add(out.mul(0.9))).mul(0.5).add(noise(way.mul(41).add(out.mul(3))).mul(0.5)).toVar();
  const upward = smoothstep(0.1, 0.5, normalWorldGeometry.y);
  const spots = smoothstep(0.7, 0.76, noise(place.mul(6.1).add(9))).mul(upward).mul(onCap).mul(bright);
  const seeping = smoothstep(0.36, 0.72, lines).mul(smoothstep(0.45, 1.05, out)).mul(streaks).add(baked.z.mul(lines.add(0.4)));
  const blades = gillBlades(environment, round, out, length(fwidth(round)));
  const combed = blades.add(gaps).mul(mix(float(core), float(1), pow(out, 1.7)));
  const stalk = baked.z.mul(smoothstep(0.35, 0.7, fibre));
  const share = mix(mix(mix(stalk, seeping.max(spots).max(float(faint)), onCap), combed, onGills), baked.z, thread).toVar();
  const flesh = mix(stem.mul(fibre.mul(1.3).add(0.25)), cap.mul(mottle.mul(0.7).add(0.3)).mul(lines.mul(0.8).add(0.5)).mul(smoothstep(-0.1, 1, out)), aboveStem).mul(baked.x);
  const footed = environment.features.has('footSoil') ? soiledFoot(environment, flesh) : flesh;
  const skin = mix(footed, flesh, aboveStem).toVar();
  // Light from behind runs along the outline of flesh.
  const outline = pow(oneMinus(normalView.dot(positionViewDirection).abs()).clamp(), 3).mul(sheen).mul(oneMinus(under));
  material.colorNode = tintLevel(environment, skin, seed.w);
  material.maskNode = isDrawn(seed.z, float(AT_ONCE));
  material.roughnessNode = mix(float(0.72), float(0.42), onCap);
  material.emissiveNode = fungusLight(environment, light, share, seed.x).add(environment.glowOn(skin.add(outline)));
}
