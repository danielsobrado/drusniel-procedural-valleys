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
  color.mul(share.mul(share).mul(0.75).add(share.mul(0.25))).mul(environment.glow).mul(environment.gills).mul(breathing(environment, own)).mul(LOOK_VALUES.glow.gills);

/** Hundreds of thin blades round the stem, each a little wider or brighter than the next; a shorter one begins between two long ones further out. */
function gillBlades({ noise }: VegetationEnvironment, round: ShaderNode, out: ShaderNode, dense: ShaderNode, own: ShaderNode): ShaderNode {
  const { folds, thin, mean, waver } = LOOK_VALUES.gills;
  const way = round.div(out.max(0.05)).toVar();
  const angle = atan(round.y, round.x).add(noise(round.mul(3.7).add(own)).sub(0.5).mul(waver)).toVar();
  const single = noise(way.mul(53).add(own)).toVar();
  const blade = (count: number, shift: number): ShaderNode => pow(cos(angle.mul(count).add(shift)).mul(0.5).add(0.5), mix(float(thin * 0.6), float(thin * 1.5), single));
  // Fewer blades near the stem, where they would run into one another.
  const inner = blade(folds / 2, 0);
  const outer = blade(folds, Math.PI);
  const seen = mix(inner, outer, smoothstep(0.4, 0.62, out)).mul(single.mul(0.6).add(0.72));
  const width = dense.mul(folds / TAU).div(out.max(0.05)).mul(smoothstep(0.4, 0.62, out).mul(0.5).add(0.5));
  // One tone where a pixel holds several.
  return mix(seen, float(mean).mul(single.mul(1.1).add(0.45)), smoothstep(0.45, 1, width));
}

/** A dark fibrous stem, a dark cap whose light seeps through towards its rim, and gills that shine. */
export function paintFungus(material: MeshStandardNodeMaterial, environment: VegetationEnvironment, { stem, cap, light }: { readonly stem: ShaderNode; readonly cap: ShaderNode; readonly light: ShaderNode }): void {
  const { noise } = environment;
  const { spots: bright, skin: faint } = LOOK_VALUES.glow;
  const { gaps, rim, fall, streaks, sheen, collar } = LOOK_VALUES.gills;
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
  const seeping = smoothstep(0.3, 0.8, lines).mul(smoothstep(begins, begins.add(0.5), out)).mul(streaks).mul(patches.mul(0.6).add(0.4)).add(baked.z.mul(lines.mul(0.8).add(0.3)));
  const blades = gillBlades(environment, round, out, length(fwidth(round)), own);
  // Flesh between the blades is thin and passes light on, most of it near the stem.
  const combed = blades.mul(oneMinus(gaps)).add(gaps).mul(mix(float(1.2), float(rim), pow(out, fall))).mul(smoothstep(0.02, 0.14, out).mul(0.6).add(0.4));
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
  material.maskNode = isDrawn(seed.z, float(AT_ONCE));
  material.roughnessNode = mix(float(0.72), float(0.42), onCap);
  // Each shines in a hue and strength of its own.
  const hue = mix(vec3(0.75, 1.02, 0.86), vec3(1.05, 0.9, 1.12), seed.y).mul(mix(float(0.72), float(1.18), fract(own.mul(3.7))));
  material.emissiveNode = fungusLight(environment, light.mul(hue), share, seed.x).add(environment.glowOn(skin.add(outline)));
}
