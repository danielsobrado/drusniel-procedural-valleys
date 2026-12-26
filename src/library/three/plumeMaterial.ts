import { CustomBlending, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, OneFactor, RepeatWrapping, RGBAFormat, UnsignedByteType, ZeroFactor } from 'three/webgpu';
import { createPlumePixels, PLUME, PLUME_PATTERNS } from '../../blades/plume';
import { grassField, standNodes, type BladeUniforms } from './bladeMaterial';
import type { VegetationEnvironment } from './environment';
import { FoliageMaterial } from './FoliageMaterial';
import type { GrassFieldMap } from './GrassFieldMap';
import type { GroundNodes } from './ground';
import { lightExtras } from './leafColour';
import { applyShadowLooks } from './looks/shadows';
import { attribute, cameraPosition, cos, float, floor, Fn, fract, If, max, min, mix, modelWorldMatrix, normalize, oneMinus, positionGeometry, pow, sin, smoothstep, texture, transformNormalToView, varyingProperty, vec2, vec3, vec4, type ShaderNode } from './tsl';

const HIDDEN = -1e4;

function plumePicture(): DataTexture {
  const { data, width, height } = createPlumePixels();
  const picture = new DataTexture(data as Uint8Array<ArrayBuffer>, width, height, RGBAFormat, UnsignedByteType);
  Object.assign(picture, { name: 'plume-threads', colorSpace: NoColorSpace, wrapT: RepeatWrapping, magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  return picture;
}

/** Forward and up, from the start of an arc that leaves at `angle` from upright and bends by `turn` over its length. */
function arc(angle: ShaderNode, turn: ShaderNode, length: ShaderNode): ShaderNode {
  const half = turn.mul(0.5).toVar();
  const chord = length.mul(oneMinus(half.mul(half).mul(float(1 / 6).sub(half.mul(half).div(120)))));
  return vec2(sin(angle.add(half)), cos(angle.add(half))).mul(chord);
}

/** Plumes on their stems, which grow from the same tufts as the blades below them. */
export function createPlumeMaterial(environment: VegetationEnvironment, ground: GroundNodes, uniforms: BladeUniforms, map: GrassFieldMap | null = null): FoliageMaterial {
  const s = uniforms.settings;
  const material = new FoliageMaterial({ side: DoubleSide, roughness: 0.9 });
  material.name = 'grass-plumes';
  // Edges of the picture dissolve in the samples of a pixel, so nothing has to be sorted.
  material.alphaToCoverage = true;
  Object.assign(material, { blending: CustomBlending, blendSrc: OneFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor });
  const picture = plumePicture();
  material.addEventListener('dispose', () => picture.dispose());

  const normalOut = varyingProperty('vec3', 'plumeNormal');
  const spotOut = varyingProperty('vec4', 'plumeSpot');
  const toneOut = varyingProperty('vec4', 'plumeTone');

  material.positionNode = Fn(() => {
    const stem = attribute('stem', 'vec4');
    const across = positionGeometry.x;
    const along = positionGeometry.y;
    const part = positionGeometry.z;
    const tile = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xz;
    const rank = stem.z;
    const own = fract(sin(tile.dot(vec2(0.173, 0.253))).mul(713.7)).toVar();
    const variation = fract(stem.w.add(own)).toVar();
    const second = fract(stem.w.mul(9.17).add(own.mul(5.3))).toVar();
    const place = tile.add(stem.xy).toVar();
    const distance = place.sub(uniforms.focus as ShaderNode).length().toVar();
    const kept = min(float(1), pow(uniforms.near.mul(PLUME.nearShare).div(distance.max(0.01)), PLUME.thinning)).toVar();
    const edge = oneMinus(smoothstep(uniforms.far.mul(0.8), uniforms.far, distance));
    const coverage = smoothstep(rank, rank.add(0.1), kept.mul(1.1)).mul(edge).toVar();
    const result = vec3(stem.x, HIDDEN, stem.y).toVar();
    If(coverage.greaterThan(0.01), () => {
      const field = map !== null && environment.features.has('grassField') ? map.at(place) : grassField(place, s.patchMeters);
      const { tuft, grown } = standNodes(s, field);
      // Plumes stand in the heart of a tuft; blades alone fill what lies between.
      const heart = mix(float(1), smoothstep(0.25, 0.75, tuft.occupancy), s.tufts);
      If(heart.greaterThan(second.mul(0.9)).and(ground.cover(place).greaterThan(variation)).and(field.swell.greaterThanEqual(s.islands)), () => {
        const { windDirection: wind, time } = environment;
        const { force, gust } = environment.windAt(place);
        const heading = normalize(mix(tuft.lean, wind, force.mul(1.2).clamp(0.3, 0.9)).add(wind.mul(0.2))).toVar();
        const clear = smoothstep(PLUME.clear[0], PLUME.clear[1], distance).toVar();
        const size = min(float(PLUME.largest), pow(kept, -PLUME.growth)).mul(coverage).mul(clear).toVar();
        const height = s.tallHeight.mul(s.seedHeight).mul(mix(float(0.7), 1, grown)).mul(mix(0.74, 1.14, variation)).mul(clear).toVar();
        const sway = sin(time.mul(1.9).add(variation.mul(6.28)).sub(place.dot(wind).mul(0.9))).mul(0.06).mul(force.min(1.5));
        const bow = s.bend.mul(0.2).add(force.mul(0.42)).add(gust.mul(0.1)).mul(mix(0.7, 1.25, second)).add(sway).min(1.5).toVar();
        const isStem = part.lessThan(0.5);
        const tip = arc(float(0), bow, height).toVar();
        const upward = arc(float(0), bow.mul(along), height.mul(along));
        const length = s.plumeLength.mul(size).mul(mix(0.8, 1.2, fract(second.mul(5.7)))).toVar();
        const turns = PLUME.turns;
        const turn = part.lessThan(1.5).select(float(turns[0]), part.lessThan(2.5).select(float(turns[1]), float(turns[2]))).add(variation.sub(0.5).mul(0.5));
        const spread = isStem.select(heading, vec2(heading.x.mul(cos(turn)).sub(heading.y.mul(sin(turn))), heading.x.mul(sin(turn)).add(heading.y.mul(cos(turn))))).toVar();
        const flutter = sin(time.mul(5.3).add(rank.mul(1300)).add(across.mul(2))).mul(gust.mul(0.09).add(0.03)).mul(force.min(1.5)).mul(along);
        // A thread leaves the stem lower down, flatter and shorter, the further back it stands in the fan.
        const start = vec2(sin(bow), cos(bow)).mul(length.mul(PLUME.rachis).mul(oneMinus(across)));
        const thread = arc(
          bow.add(across.mul(s.plumeWidth)).sub(0.12),
          s.plumeDroop.mul(across.mul(0.5).add(0.75)).add(force.mul(0.25)).add(flutter).mul(along),
          length.mul(along).mul(oneMinus(across.mul(1 - PLUME.shortest)))
        );
        const head = start.add(thread).toVar();
        const y = ground.height(place).toVar();
        const foot = vec3(stem.x, y.sub(0.02), stem.y);
        const stemAt = foot.add(vec3(heading.x.mul(upward.x), upward.y, heading.y.mul(upward.x))).toVar();
        const view = normalize(vec3(place.x, y.add(height), place.y).sub(cameraPosition)).toVar();
        const beside = normalize(vec3(view.z.negate(), 0, view.x));
        const broad = float(PLUME.stemWidth).mul(oneMinus(along.mul(0.45))).add(distance.mul(0.00035)).mul(coverage);
        const joint = foot.add(vec3(heading.x.mul(tip.x), tip.y, heading.y.mul(tip.x)));
        const headAt = joint.add(vec3(spread.x.mul(head.x), head.y, spread.y.mul(head.x)));
        result.assign(isStem.select(stemAt.add(beside.mul(across).mul(broad)), headAt));
        // A plume takes the light as one soft body, its cards only a little apart.
        const lifted = head.sub(vec2(sin(bow), cos(bow)).mul(length.mul(0.45))).div(length);
        const body = vec3(spread.x.mul(lifted.x), lifted.y.add(0.35), spread.y.mul(lifted.x)).add(vec3(spread.y, 0, spread.x.negate()).mul(turn.mul(0.5)));
        normalOut.assign(normalize(isStem.select(beside.mul(across.mul(0.8)).sub(view.mul(0.7)).add(vec3(0, 0.25, 0)), body)));
        spotOut.assign(vec4(along, across, part, floor(variation.mul(PLUME_PATTERNS * 0.999))));
        const jitter = fract(rank.mul(418.034).add(own)).sub(0.5).mul(s.variety);
        const deep = isStem.select(along.mul(along), float(1)).toVar();
        toneOut.assign(vec4(jitter.add(1), jitter.add(s.plumeTone).add(environment.dry.mul(0.1)).clamp(), deep, distance));
      });
    });
    return result;
  })();

  const { x: along, y: across, z: part, w: pattern } = spotOut;
  const isStem = part.lessThan(0.5);
  const spot = vec2(along, across.mul(0.98).add(0.01).add(pattern).div(PLUME_PATTERNS));
  const threads = texture(picture, spot).toVar();
  const silk = mix(uniforms.plume as ShaderNode, uniforms.plumeAged as ShaderNode, toneOut.y);
  const lightness = threads.x.sub(0.46).mul(2.1).add(1).max(0.15).mul(threads.y.sub(0.5).mul(0.16).add(1));
  const plume = silk.mul(lightness).mul(mix(float(0.55), float(1.05), smoothstep(0, 0.6, along)));
  const cane = mix((uniforms.base as ShaderNode).mul(1.2), uniforms.stem as ShaderNode, smoothstep(0.05, 0.45, along)).mul(mix(s.rootLight, float(1), toneOut.z));
  const color = isStem.select(cane, plume).mul(toneOut.x);
  // Snow caps the shoulder of a nodding head and dusts the threads below.
  const capped = max(smoothstep(0.35, 0.8, threads.x).mul(0.7), oneMinus(smoothstep(0.3, 0.62, along)).mul(0.92));
  const snowy = smoothstep(0.2, 0.9, environment.snow).mul(capped).mul(isStem.select(float(0), float(1)));
  material.colorNode = vec4(mix(color, environment.snowColor, snowy), 1);
  // Softer threads count more of their thin hairs, and lose less of them far away.
  const cut = mix(float(0.62), float(0.3), s.plumeSoftness).mul(oneMinus(smoothstep(4, 18, toneOut.w).mul(0.5)));
  const blur = cut.mul(mix(float(0.1), float(0.95), s.plumeSoftness));
  const opacity = smoothstep(cut.sub(blur), cut.add(blur), threads.w);
  material.opacityNode = isStem.select(float(1), opacity);
  material.maskNode = isStem.or(opacity.greaterThan(0.04));
  material.normalNode = transformNormalToView(normalOut).normalize();
  environment.features.shade(material, () => {
    const soft = isStem.select(float(0.8), float(1));
    material.leafLight = {
      wrap: environment.wrap.mul(1.3),
      transmission: environment.transmission.mul(soft).mul(vec3(1.2, 1.12, 0.95)),
      sky: isStem.select(toneOut.z.mul(0.8).add(0.2), smoothstep(-0.2, 0.7, along).mul(0.45).add(0.6)),
      sun: isStem.select(toneOut.z, max(float(0.6), smoothstep(-0.1, 0.5, along))),
      gloss: isStem.select(float(0.4), float(0.05)),
      extra: lightExtras(environment, 'plant', smoothstep(0.2, 0.9, along), soft)
    };
    applyShadowLooks(material, environment, false);
  });
  return material;
}
