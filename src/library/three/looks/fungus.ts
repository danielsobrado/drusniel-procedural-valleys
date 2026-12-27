import type { MeshStandardNodeMaterial } from 'three/webgpu';
import { TAU } from '../../../core/math';
import { CAP_PICTURE, GILL_PICTURE, THREAD_PICTURE } from '../../../trees/fungusMesh';
import type { VegetationEnvironment } from '../environment';
import { AT_ONCE, isDrawn, tintLevel } from '../levels';
import { instanceSeed } from '../plantMotion';
import { atan, attribute, cos, float, fract, fwidth, length, mix, normalWorldGeometry, normalView, oneMinus, positionGeometry, positionViewDirection, pow, sin, smoothstep, step, uv, vec2, vec3, type ShaderNode } from '../tsl';
import { MOSS } from '../leafColour';
import { soiledFoot } from './feet';
import { LOOK_VALUES } from './values';

/** Light of a fungus that swells and sinks slowly, each in its own time. */
const breathing = ({ time }: VegetationEnvironment, own: ShaderNode): ShaderNode => sin(time.mul(0.5).add(own.mul(40))).mul(0.1).add(0.95);

/** Light that a part of a fungus gives; `share` is baked into its mesh and its billboard. */
export const fungusLight = (environment: VegetationEnvironment, color: ShaderNode, share: ShaderNode, own: ShaderNode): ShaderNode =>
  color.mul(share.mul(share).mul(0.75).add(share.mul(0.25))).mul(environment.glow).mul(breathing(environment, own)).mul(LOOK_VALUES.glow.gills);

/** Thin blades that stand round the stem. Neighbours differ in width, brightness and length, waver together, and leave dark gaps. */
function gillBlades({ noise }: VegetationEnvironment, round: ShaderNode, out: ShaderNode, dense: ShaderNode, own: ShaderNode): ShaderNode {
  const { folds, thin, mean, waver, gapsFrom } = LOOK_VALUES.gills;
  const way = round.div(out.max(0.05)).toVar();
  const angle = atan(round.y, round.x).add(noise(round.mul(2.1).add(own)).sub(0.5).mul(waver)).add(noise(round.mul(7.7).add(own)).sub(0.5).mul(waver * 0.22)).toVar();
  const single = noise(way.mul(31).add(own)).toVar();
  const group = noise(way.mul(5.3).add(own.mul(1.7))).toVar();
  const blade = (count: number, shift: number): ShaderNode => pow(cos(angle.mul(count).add(shift).add(group.mul(9))).mul(0.5).add(0.5), mix(float(thin * 0.5), float(thin * 2), single));
  const long = blade(folds, 0);
  const short = blade(folds * 1.7, Math.PI).mul(smoothstep(single.mul(0.6).add(0.15), single.mul(0.6).add(0.4), out)).mul(0.7);
  const fibre = noise(vec2(way.x.mul(67).add(out.mul(2)), way.y.mul(67).add(own))).mul(0.8).add(0.55);
  const seen = long.add(short).mul(fibre);
  const width = dense.mul(folds / TAU).div(out.max(0.05));
  // One tone where a pixel holds several; groups of them still differ.
  return mix(seen, float(mean), smoothstep(0.35, 0.85, width)).mul(mix(float(0.18), float(1.35), smoothstep(gapsFrom[0], gapsFrom[1], group.mul(0.6).add(single.mul(0.4)))));
}

/** A dark fibrous stem, a dark cap whose light seeps through towards its rim, and gills that shine. */
export function paintFungus(material: MeshStandardNodeMaterial, environment: VegetationEnvironment, { stem, cap, light }: { readonly stem: ShaderNode; readonly cap: ShaderNode; readonly light: ShaderNode }): void {
  const { noise } = environment;
  const { spots: bright, skin: faint } = LOOK_VALUES.glow;
  const { gaps, core, streaks, sheen, torn, collar } = LOOK_VALUES.gills;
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
  const fibre = noise(vec2(uv().x.mul(21), uv().y.mul(2.6))).mul(0.65).add(noise(vec2(uv().x.mul(83), uv().y.mul(37))).mul(0.35)).toVar();
  const own = seed.x.mul(31).add(seed.y.mul(17)).toVar();
  // Fine lines run down a cap towards its rim; each begins at its own height.
  const way = round.div(out.max(0.02)).toVar();
  const lines = noise(way.mul(21).add(out.mul(0.9)).add(own)).mul(0.45).add(noise(way.mul(79).add(out.mul(3)).add(own)).mul(0.55)).toVar();
  const begins = noise(way.mul(33).add(own.mul(2.3))).mul(0.75).add(0.15).toVar();
  const patches = smoothstep(0.36, 0.62, noise(round.mul(2.7).add(own)).mul(0.65).add(noise(round.mul(8.3).add(own)).mul(0.35))).toVar();
  const upward = smoothstep(0.1, 0.5, normalWorldGeometry.y);
  const spots = smoothstep(0.62, 0.8, noise(round.mul(vec2(17, 19)).add(own))).mul(upward).mul(onCap).mul(patches).mul(bright);
  const rimward = pow(out, 5).toVar();
  const seeping = smoothstep(0.34, 0.75, lines).mul(smoothstep(begins, begins.add(0.4), out)).mul(streaks).mul(out.mul(out)).mul(patches.mul(0.75).add(0.25))
    .add(baked.z.mul(smoothstep(0.3, 0.7, lines).mul(0.9).add(0.08)).mul(patches.mul(0.6).add(0.4))).add(rimward.mul(streaks).mul(patches).mul(lines).mul(0.5));
  const blades = gillBlades(environment, round, out, length(fwidth(round)), own);
  const worn = noise(round.mul(3.6).add(own.mul(1.3))).mul(1.1).add(0.35);
  const combed = blades.add(gaps).mul(mix(float(core), float(1), pow(out, 1.6))).mul(worn);
  const stalk = baked.z.mul(smoothstep(0.35, 0.7, fibre));
  const share = mix(mix(mix(stalk, seeping.max(spots).max(float(faint)), onCap), combed, onGills), baked.z, thread).toVar();
  const flesh = mix(stem.mul(smoothstep(0.25, 0.8, fibre).mul(1.15).add(0.12)), cap.mul(mottle.mul(0.7).add(0.3)).mul(lines.mul(0.8).add(0.5)).mul(patches.mul(0.6).add(0.4)).mul(smoothstep(-0.1, 1, out)), aboveStem).mul(baked.x);
  const footed = environment.features.has('footSoil') ? soiledFoot(environment, flesh) : flesh;
  // Moss climbs the foot of a stem in tongues.
  const climbed = noise(vec2(uv().x.mul(3.3).add(own), positionGeometry.y.mul(1.4))).mul(collar * 1.6);
  const mossy = oneMinus(smoothstep(climbed.mul(0.45), climbed.add(0.08), positionGeometry.y)).mul(environment.floor.moss.min(1)).mul(oneMinus(aboveStem));
  const skin = mix(mix(footed, flesh, aboveStem), MOSS.mul(fibre.mul(1.6).add(0.4)), mossy).toVar();
  // Light from behind runs along the outline of flesh.
  const outline = fibre.mul(1.2).add(0.2).mul(pow(oneMinus(normalView.dot(positionViewDirection).abs()).clamp(), 3).mul(sheen).mul(oneMinus(under)).mul(oneMinus(aboveStem.mul(0.85))));
  material.colorNode = tintLevel(environment, skin, seed.w);
  // The rim is torn: cap and gills lack the same pieces of it.
  const lost = smoothstep(0.52, 0.74, noise(way.mul(3.1).add(own))).mul(torn).add(smoothstep(0.45, 0.8, noise(way.mul(17).add(own))).mul(torn * 0.4));
  material.maskNode = isDrawn(seed.z, float(AT_ONCE)).and(out.lessThan(oneMinus(lost)).or(aboveStem.sub(thread).lessThan(0.5)));
  material.roughnessNode = mix(float(0.72), float(0.42), onCap);
  // Each shines in a hue and strength of its own.
  const hue = mix(vec3(0.75, 1.02, 0.86), vec3(1.05, 0.9, 1.12), seed.y).mul(mix(float(0.72), float(1.18), fract(own.mul(3.7))));
  material.emissiveNode = fungusLight(environment, light.mul(hue), share, seed.x).add(environment.glowOn(skin.add(outline)));
}
