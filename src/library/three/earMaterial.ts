import { CustomBlending, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, OneFactor, RGBAFormat, UnsignedByteType, ZeroFactor } from 'three/webgpu';
import { createEarPixels, createStandPixels, EAR, EAR_PATTERNS, STAND, type EarPixels } from '../../blades/ears';
import type { BladeUniforms } from './bladeMaterial';
import type { VegetationEnvironment } from './environment';
import { FoliageMaterial } from './FoliageMaterial';
import type { GroundNodes } from './ground';
import { lightExtras } from './leafColour';
import { gustWaves } from './looks/meadow';
import { applyShadowLooks } from './looks/shadows';
import { LOOK_VALUES } from './looks/values';
import { attribute, cameraPosition, cos, cross, float, floor, Fn, fract, If, max, min, mix, modelWorldMatrix, normalize, oneMinus, positionGeometry, pow, select, sin, smoothstep, step, texture, transformNormalToView, varyingProperty, vec2, vec3, vec4, type ShaderNode } from './tsl';

const HIDDEN = -1e4;

function pictureOf(name: string, { data, width, height }: EarPixels): DataTexture {
  const picture = new DataTexture(data as Uint8Array<ArrayBuffer>, width, height, RGBAFormat, UnsignedByteType);
  Object.assign(picture, { name, colorSpace: NoColorSpace, magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  return picture;
}

/** How tall grain has grown at a place (x), and how far wind and rain have laid it (y). */
const standing = ({ noise }: VegetationEnvironment, place: ShaderNode): ShaderNode => {
  const { rate, low, high, laid } = LOOK_VALUES.grain;
  return vec2(mix(float(low), float(high), smoothstep(0.3, 0.7, noise(place.mul(rate)).mul(0.7).add(noise(place.mul(rate * 3.7).add(9)).mul(0.3)))), smoothstep(...laid, noise(place.mul(rate * 1.7).add(41))));
};

/** Ears of grain on their stalks, which stand among the blades and bow with the same wind. */
export function createEarMaterial(environment: VegetationEnvironment, ground: GroundNodes, uniforms: BladeUniforms): FoliageMaterial {
  const s = uniforms.settings;
  const material = new FoliageMaterial({ side: DoubleSide, roughness: 0.75 });
  material.name = 'grass-ears';
  // Bristles dissolve in the samples of a pixel, so nothing has to be sorted.
  material.alphaToCoverage = true;
  Object.assign(material, { blending: CustomBlending, blendSrc: OneFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor });
  const picture = pictureOf('ears', createEarPixels());
  material.addEventListener('dispose', () => picture.dispose());

  const sideOut = varyingProperty('vec4', 'earSide');
  const faceOut = varyingProperty('vec4', 'earFace');
  const spotOut = varyingProperty('vec4', 'earSpot');
  const toneOut = varyingProperty('vec4', 'earTone');

  material.positionNode = Fn(() => {
    const stem = attribute('stem', 'vec4');
    const facing = attribute('facing', 'vec2');
    const [across, along, part] = [positionGeometry.x, positionGeometry.y, positionGeometry.z];
    const tile = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xz;
    const rank = stem.z;
    const own = fract(sin(tile.dot(vec2(0.211, 0.317))).mul(613.7)).toVar();
    const variation = fract(stem.w.add(own)).toVar();
    const second = fract(stem.w.mul(9.17).add(own.mul(5.3))).toVar();
    // The blades use the same stems; ears stand between them.
    const spot = stem.xy.add(facing.mul(0.07)).toVar();
    const place = tile.add(spot).toVar();
    const distance = place.sub(uniforms.focus as ShaderNode).length().toVar();
    const kept = min(float(1), pow(uniforms.near.mul(EAR.nearShare).div(distance.max(0.01)), EAR.thinning)).toVar();
    const edge = oneMinus(smoothstep(uniforms.far.mul(0.85), uniforms.far, distance));
    const alone = oneMinus(smoothstep(uniforms.near.mul(STAND.from[0]), uniforms.near.mul(STAND.from[1]), distance));
    const coverage = smoothstep(rank, rank.add(0.1), kept.mul(1.1)).mul(edge).mul(alone).toVar();
    const result = vec3(stem.x, HIDDEN, stem.y).toVar();
    If(coverage.greaterThan(0.01).and(ground.cover(place).greaterThan(variation.mul(0.8).add(0.1))), () => {
      const { windDirection: wind, time } = environment;
      const { force, gust } = environment.windAt(place);
      const clear = smoothstep(EAR.clear[0], EAR.clear[1], distance);
      const size = min(float(EAR.largest), pow(kept, -EAR.growth)).mul(coverage).mul(clear).mul(mix(float(0.68), 1.26, second)).toVar();
      const lie = standing(environment, place).toVar();
      const height = s.tallHeight.mul(s.seedHeight).mul(mix(0.8, 1.12, variation)).mul(lie.x).mul(clear).toVar();
      const heading = normalize(facing.add(wind.mul(force.mul(1.1).add(0.25)))).toVar();
      const sway = sin(time.mul(1.7).add(variation.mul(6.28)).sub(place.dot(wind).mul(0.9))).mul(0.05).mul(force.min(1.5));
      const bow = mix(float(0.05), 0.3, second.mul(second)).add(force.mul(0.2)).add(gust.mul(0.12)).add(sway).add(lie.y.mul(mix(0.5, 0.95, variation))).toVar();
      // Ripe ears hang over, a few of them right down.
      const nod = s.earNod.mul(mix(float(0.12), 1.9, pow(fract(second.mul(7.7)), 2.2))).toVar();
      const isEar = part.greaterThan(0.5);
      const y = ground.height(place).toVar();
      const bent = (share: ShaderNode): ShaderNode => vec2(sin(bow.mul(share).mul(0.5)), cos(bow.mul(share).mul(0.5))).mul(height.mul(share));
      const length = s.earLength.mul(size).toVar();
      const turn = bow.add(nod.mul(along.mul(0.55).add(0.18))).toVar();
      const reached = select(isEar, bent(float(1)).add(vec2(sin(turn), cos(turn)).mul(length.mul(along))), bent(along)).toVar();
      const tangent = select(isEar, bow.add(nod.mul(along.mul(1.1).add(0.18))), bow.mul(along)).toVar();
      const course = normalize(vec3(heading.x.mul(sin(tangent)), cos(tangent), heading.y.mul(sin(tangent)))).toVar();
      const middle = vec3(spot.x, y.sub(0.02), spot.y).add(vec3(heading.x.mul(reached.x), reached.y, heading.y.mul(reached.x))).toVar();
      const view = normalize(cameraPosition.sub(vec3(place.x, y.add(height), place.y))).toVar();
      const beside = normalize(cross(course, view).add(vec3(1e-4, 0, 0))).toVar();
      const stalk = float(EAR.stalkWidth).mul(oneMinus(along.mul(0.35))).mul(coverage).add(distance.mul(0.0003));
      result.assign(middle.add(beside.mul(across).mul(select(isEar, length.mul(EAR.aspect), stalk))));
      sideOut.assign(vec4(beside, across));
      faceOut.assign(vec4(normalize(cross(beside, course)), part));
      spotOut.assign(vec4(along, across.mul(0.5).add(0.5), floor(variation.mul(EAR_PATTERNS * 0.999)), distance));
      const jitter = fract(rank.mul(418.034).add(own)).sub(0.5).mul(s.variety);
      toneOut.assign(vec4(jitter.add(1), fract(second.mul(13.1)), gust.mul(force.min(1)), select(isEar, float(1), along.mul(along.mul(0.72).add(0.28)))));
    });
    return result;
  })();

  const isEar = faceOut.w.greaterThan(0.5);
  const { x: along, y: across, z: pattern, w: distance } = spotOut;
  const grains = texture(picture, vec2(along, across.mul(0.98).add(0.01).add(pattern).div(EAR_PATTERNS))).bias(-0.9).toVar();
  const ripe = mix(uniforms.plume as ShaderNode, uniforms.plumeAged as ShaderNode, toneOut.y);
  // Grains stand solid before a low sun; their edges and the bristles let it through.
  const edge = smoothstep(0.35, 0.85, grains.y.sub(0.5).abs().mul(2)).toVar();
  const kernel = ripe.mul(pow(grains.x, 1.7).mul(1.55).add(0.05)).mul(mix(float(0.8), 1.1, along));
  const bristle = ripe.mul(vec3(1.22, 1.16, 0.98)).mul(grains.x.mul(0.7).add(0.35));
  const head = mix(kernel, bristle, grains.z);
  const stalk = mix((uniforms.base as ShaderNode), uniforms.stem as ShaderNode, smoothstep(0.05, 0.7, toneOut.w)).mul(mix(s.rootLight.mul(1.4), float(1), smoothstep(0, 0.7, toneOut.w)));
  material.colorNode = vec4(isEar.select(head, stalk).mul(toneOut.x).mul(gustWaves(toneOut.z, s.waves.mul(0.7))), 1);
  // Far away the bristles are a thin veil round the grains.
  const cut = mix(float(0.45), float(0.36), smoothstep(3, 24, distance));
  const bristles = s.awns.mul(mix(float(1), float(0.45), smoothstep(2, 8, distance)));
  const opacity = smoothstep(cut.mul(0.5), cut.mul(1.5), grains.w.mul(mix(float(1), bristles, grains.z)));
  material.opacityNode = isEar.select(opacity, float(1));
  material.maskNode = isEar.not().or(opacity.greaterThan(0.3));
  const slope = isEar.select(grains.y.sub(0.5).mul(1.9), sideOut.w.mul(0.8));
  material.normalNode = transformNormalToView(normalize(faceOut.xyz.add(sideOut.xyz.mul(slope)).add(vec3(0, 0.25, 0))));
  environment.features.shade(material, () => {
    const thin = isEar.select(mix(edge.mul(1.5).add(0.35), float(2.6), grains.z), float(0.5));
    material.leafLight = {
      wrap: environment.wrap.mul(1.2),
      transmission: environment.transmission.mul(thin).mul(vec3(1.24, 1.08, 0.75)),
      sky: isEar.select(mix(float(0.7), float(1), max(edge, grains.z)), toneOut.w.mul(0.65).add(0.35)),
      sun: isEar.select(float(1), toneOut.w.mul(0.6).add(0.4)),
      gloss: isEar.select(float(0.35), s.gloss),
      extra: lightExtras(environment, 'plant', isEar.select(float(1.4), toneOut.w), float(1))
    };
    applyShadowLooks(material, environment, false);
  });
  return material;
}

/** Strips of a stand of grain that turn to the eye, for where single stems would be too many. `share` is an ear's length against the height of a strip. */
export function createStandMaterial(environment: VegetationEnvironment, ground: GroundNodes, uniforms: BladeUniforms, share: number): FoliageMaterial {
  const s = uniforms.settings;
  const material = new FoliageMaterial({ side: DoubleSide, roughness: 0.85 });
  material.name = 'grass-stand';
  const picture = pictureOf('stand', createStandPixels(share));
  material.addEventListener('dispose', () => picture.dispose());
  const faceOut = varyingProperty('vec4', 'standFace');
  const spotOut = varyingProperty('vec4', 'standSpot');
  const toneOut = varyingProperty('vec4', 'standTone');
  material.positionNode = Fn(() => {
    const stem = attribute('stem', 'vec4');
    const [across, up] = [positionGeometry.x, positionGeometry.y];
    const tile = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xz;
    const own = fract(sin(tile.dot(vec2(0.271, 0.187))).mul(513.7)).toVar();
    const variation = fract(stem.w.add(own)).toVar();
    const place = tile.add(stem.xy).toVar();
    const distance = place.sub(uniforms.focus as ShaderNode).length().toVar();
    const begun = smoothstep(uniforms.near.mul(STAND.from[0]), uniforms.near.mul(STAND.from[1]), distance.add(variation.sub(0.5).mul(uniforms.near).mul(0.5)));
    const grown = begun.mul(oneMinus(smoothstep(uniforms.far.mul(0.85), uniforms.far, distance))).toVar();
    const result = vec3(stem.x, HIDDEN, stem.y).toVar();
    If(grown.greaterThan(0.02), () => {
      const view = normalize(cameraPosition.sub(vec3(place.x, cameraPosition.y, place.y)).add(vec3(1e-4, 0, 0))).toVar();
      const beside = vec2(view.z, view.x.negate()).toVar();
      const half = STAND.wide / 2;
      // Neither end may stand on a road.
      const cover = min(ground.cover(place), min(ground.cover(place.add(beside.mul(half))), ground.cover(place.sub(beside.mul(half))))).toVar();
      If(cover.greaterThan(0.35), () => {
        const { windDirection: wind, time } = environment;
        const { force, gust } = environment.windAt(place);
        const lie = standing(environment, place).toVar();
        const height = s.tallHeight.mul(s.seedHeight).add(s.earLength.mul(0.7)).mul(STAND.tall).mul(mix(0.8, 1.12, variation)).mul(lie.x).mul(oneMinus(lie.y.mul(0.3))).mul(grown);
        const lean = force.mul(0.12).add(gust.mul(0.08)).add(sin(time.mul(1.7).add(variation.mul(6.28)).sub(place.dot(wind).mul(0.9))).mul(0.03)).mul(up.mul(up)).mul(height);
        const at = beside.mul(across.mul(STAND.wide)).add(wind.mul(lean)).toVar();
        const y = ground.height(place.add(beside.mul(across.mul(STAND.wide))));
        result.assign(vec3(stem.x.add(at.x), y.sub(0.03).add(height.mul(up)), stem.y.add(at.y)));
        faceOut.assign(vec4(normalize(vec3(view.x, 0.55, view.z)), gust.mul(force.min(1))));
        const flip = step(0.5, fract(variation.mul(7.3))).mul(2).sub(1);
        spotOut.assign(vec4(across.mul(flip).add(0.5), up, step(0.5, fract(variation.mul(3.7))), 0));
        const jitter = fract(stem.z.mul(1418.034).add(own)).sub(0.5).mul(s.variety).mul(0.6);
        toneOut.assign(vec4(jitter.add(1), fract(variation.mul(13.1)), up, beside.x));
      });
    });
    return result;
  })();
  const { x: along, y: up, z: pattern } = spotOut;
  const found = texture(picture, vec2(along.mul(0.98).add(0.01).add(pattern).div(STAND.patterns), up)).toVar();
  const ripe = mix(uniforms.plume as ShaderNode, uniforms.plumeAged as ShaderNode, toneOut.y);
  const grains = ripe.mul(pow(found.x, 1.6).mul(1.5).add(0.05));
  const stalks = mix(uniforms.base as ShaderNode, uniforms.stem as ShaderNode, up).mul(found.x.mul(1.1).add(0.1));
  const deep = smoothstep(0.05, 0.75, up).toVar();
  material.colorNode = vec4(mix(grains, stalks, found.z).mul(toneOut.x).mul(gustWaves(faceOut.w, s.waves.mul(0.7))), 1);
  material.maskNode = found.w.greaterThan(0.4);
  const right = vec3(toneOut.w, 0, 0);
  material.normalNode = transformNormalToView(normalize(faceOut.xyz.add(right.mul(found.y.sub(0.5).mul(1.6)))));
  environment.features.shade(material, () => {
    material.leafLight = {
      wrap: environment.wrap.mul(1.2),
      transmission: environment.transmission.mul(mix(smoothstep(0.35, 0.85, found.y.sub(0.5).abs().mul(2)).mul(1.4).add(0.55), float(0.45), found.z)).mul(vec3(1.24, 1.08, 0.75)),
      sky: deep.mul(0.7).add(0.3),
      sun: deep.mul(0.7).add(0.3),
      gloss: float(0.1),
      extra: lightExtras(environment, 'plant', deep, float(1))
    };
    applyShadowLooks(material, environment, false);
  });
  return material;
}
