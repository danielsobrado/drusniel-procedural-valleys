import { Color, DoubleSide, Vector2, Vector4 } from 'three/webgpu';
import { PLUME_COLORS, type BladePalette, type BladeSettings, type BladeShape } from '../../blades/BladeSettings';
import { OUTLINE_CODES, SILHOUETTE } from '../../blades/silhouette';
import { TUFT_FIELD } from '../../blades/stand';
import { THINNING, type BladeReach } from '../../blades/stems';
import type { VegetationEnvironment } from './environment';
import { FoliageMaterial } from './FoliageMaterial';
import { lightExtras } from './leafColour';
import { gustWaves, meadowHeight, meadowPatches } from './looks/meadow';
import { applyShadowLooks } from './looks/shadows';
import { LOOK_VALUES } from './looks/values';
import type { GroundNodes } from './ground';
import type { GrassFieldMap } from './GrassFieldMap';
import { noiseNode } from './noise';
import {
  attribute,
  cos,
  cross,
  exp,
  float,
  Fn,
  fract,
  If,
  max,
  min,
  mix,
  modelWorldMatrix,
  normalize,
  oneMinus,
  positionGeometry,
  pow,
  sin,
  smoothstep,
  sqrt,
  transformNormalToView,
  uniform,
  uniformArray,
  varyingProperty,
  vec2,
  vec3,
  vec4,
  type ShaderNode
} from './tsl';

/** Feet, wheels or anything else that can press grass down at once. */
export const MAX_PRESSES = 4;
const HIDDEN = -1e4;
/** Share of its width a blade keeps at the eye. */
const NEAR_WIDTH = 0.5;
/** Half of the sharpest bend a blade takes. */
const MAX_HALF_BEND = 1.18;

type NumberUniform = ShaderNode & { value: number };

export interface BladeUniforms {
  readonly settings: Readonly<Record<keyof BladeSettings, NumberUniform>>;
  readonly outline: NumberUniform;
  readonly base: { value: Color };
  readonly tip: { value: Color };
  readonly dry: { value: Color };
  readonly stem: { value: Color };
  readonly plume: { value: Color };
  readonly plumeAged: { value: Color };
  readonly near: NumberUniform;
  readonly far: NumberUniform;
  /** Metres where single blades end, where something else takes over before `far`. */
  readonly bladesTo: NumberUniform;
  readonly focus: { value: Vector2 };
  /** World x, y, z and radius of each press; radius 0 is none. */
  readonly presses: readonly Vector4[];
}

export interface BladeMaterial {
  readonly material: FoliageMaterial;
  readonly uniforms: BladeUniforms;
}

const between = ([low, high]: readonly [number, number], share: ShaderNode): ShaderNode => mix(float(low), float(high), share);
const offset = ([x, z]: readonly [number, number]): ShaderNode => vec2(x, z);

/** `bladeSilhouette` for the graphics card. */
function silhouetteNode(outline: ShaderNode, r: ShaderNode, variation: ShaderNode): ShaderNode {
  const s = SILHOUETTE;
  const slender = mix(float(s.sheathWidth), 1, smoothstep(0, s.shoulderHeight, r)).mul(pow(oneMinus(r), between(s.slenderTaper, variation)));
  const reed = oneMinus(pow(r, between(s.sedgeTaper, variation))).mul(between(s.sedgeWidth, variation));
  const broad = sqrt(max(float(0), oneMinus(r.mul(r)))).mul(pow(oneMinus(r.mul(0.22)), between(s.broadTip, variation))).mul(0.85);
  const peak = between(s.leafPeak, variation);
  const body = pow(r.div(peak).clamp(), 0.72).mul(pow(oneMinus(r).div(oneMinus(peak)).clamp(), s.leafTip));
  const lance = max(oneMinus(r).mul(s.petiole), body.mul(between(s.leafWidth, variation)));
  const strap = oneMinus(pow(r, between(s.strapTaper, variation))).mul(between(s.strapWidth, variation));
  const distance = r.sub(between(s.headPeak, variation)).div(s.headSpread);
  const head = exp(distance.mul(distance).negate()).mul(between(s.headWidth, variation));
  const seedHead = between(s.stalk, r).add(head).mul(oneMinus(r.sub(0.9).div(0.1).clamp()).mul(0.8).add(0.2));
  const is = (code: number): ShaderNode => outline.lessThan(code + 0.5);
  return is(0).select(slender, is(1).select(reed, is(2).select(broad, is(3).select(lance, is(4).select(strap, seedHead)))));
}

/** What the ground says about the grass at a place, each 0..1. */
export interface GrassField {
  /** 0 between plants, 1 in the heart of a tuft. */
  readonly occupancy: ShaderNode;
  /** Which way a tuft leans, before it is turned into an angle. */
  readonly lean: ShaderNode;
  /** Where the stand is tall. */
  readonly swell: ShaderNode;
  /** Warm and cool patches. */
  readonly patch: ShaderNode;
}

/** The tuft field of `blades/stand.ts`, worked out. */
export function grassField(place: ShaderNode, patchMeters: ShaderNode): GrassField {
  const { core, cluster, lean, coreWeight, occupancy, tall } = TUFT_FIELD;
  const near = noiseNode(place.div(core.meters).add(offset(core.offset)));
  const wide = noiseNode(place.div(cluster.meters).add(offset(cluster.offset)));
  return {
    occupancy: smoothstep(occupancy[0], occupancy[1], mix(wide, near, coreWeight)),
    lean: noiseNode(place.div(lean.meters).add(offset(lean.offset))),
    swell: smoothstep(tall[0], tall[1], noiseNode(place.div(patchMeters))),
    patch: noiseNode(place.mul(0.07)).mul(0.65).add(noiseNode(place.mul(0.19).add(19.3)).mul(0.35))
  };
}

function tuftNodes({ occupancy, lean }: GrassField): { crown: ShaderNode; shoulder: ShaderNode; lean: ShaderNode } {
  const { crown, shoulderRise, shoulderFall, lean: leaning } = TUFT_FIELD;
  const angle = lean.mul(Math.PI * 2 * leaning.turns);
  return {
    crown: smoothstep(crown[0], crown[1], occupancy),
    shoulder: smoothstep(shoulderRise[0], shoulderRise[1], occupancy).mul(oneMinus(smoothstep(shoulderFall[0], shoulderFall[1], occupancy))),
    lean: vec2(cos(angle), sin(angle))
  };
}

/** The tuft at a place and how tall the grass has grown there, 0..1: `standHeight` for the graphics card. */
export function standNodes(s: BladeUniforms['settings'], field: GrassField): { tuft: ReturnType<typeof tuftNodes> & { occupancy: ShaderNode }; grown: ShaderNode } {
  const tuft = { ...tuftNodes(field), occupancy: field.occupancy };
  const weight = s.tufts.mul(oneMinus(field.swell.mul(TUFT_FIELD.tallRelief)));
  const base = field.swell.mul(oneMinus(weight)).add(tuft.occupancy.mul(weight)).clamp();
  return { tuft, grown: base.add(oneMinus(base).mul(tuft.crown).mul(s.mounds)).clamp().toVar() };
}

/**
 * Rest and wind turn one centre line. The chord of a circular arc is worked out
 * with short series, which stay finite when the blade stands straight.
 */
function bladeArc(bend: ShaderNode, stiffness: ShaderNode, length: ShaderNode): ShaderNode {
  const axis = bend.mul(float(MAX_HALF_BEND).div(bend.length().max(MAX_HALF_BEND))).mul(stiffness);
  const a2 = axis.dot(axis);
  const sinc = oneMinus(a2.mul(float(1 / 6).sub(a2.mul(float(1 / 120).sub(a2.div(5040))))));
  const cosine = oneMinus(a2.mul(float(1 / 2).sub(a2.mul(float(1 / 24).sub(a2.div(720))))));
  return vec3(axis.x.mul(sinc), cosine, axis.y.mul(sinc)).mul(length.mul(sinc));
}

function createUniforms(settings: BladeSettings, palette: BladePalette, shape: BladeShape, reach: BladeReach): BladeUniforms & { pressNodes: ShaderNode } {
  const presses = Array.from({ length: MAX_PRESSES }, () => new Vector4());
  return {
    settings: Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, uniform(value)])) as unknown as BladeUniforms['settings'],
    outline: uniform(OUTLINE_CODES[shape]),
    base: uniform(new Color(palette.base)),
    tip: uniform(new Color(palette.tip)),
    dry: uniform(new Color(palette.dry)),
    stem: uniform(new Color(palette.stem ?? PLUME_COLORS.stem)),
    plume: uniform(new Color(palette.plume ?? PLUME_COLORS.plume)),
    plumeAged: uniform(new Color(palette.plumeAged ?? PLUME_COLORS.plumeAged)),
    near: uniform(reach.near),
    far: uniform(reach.far),
    bladesTo: uniform(reach.far),
    focus: uniform(new Vector2()),
    presses,
    pressNodes: uniformArray(presses, 'vec4')
  };
}

/** One material for all tiles of a field. */
export function createBladeMaterial(
  environment: VegetationEnvironment,
  ground: GroundNodes,
  { settings, palette, shape, reach }: { settings: BladeSettings; palette: BladePalette; shape: BladeShape; reach: BladeReach },
  map: GrassFieldMap | null = null
): BladeMaterial {
  const { pressNodes, ...uniforms } = createUniforms(settings, palette, shape, reach);
  const s = uniforms.settings;
  const material = new FoliageMaterial({ side: DoubleSide, roughness: 0.8 });
  material.name = 'grass-blades';

  const normalOut = varyingProperty('vec3', 'bladeNormal');
  const rootOut = varyingProperty('vec4', 'bladeRoot');
  const tipOut = varyingProperty('vec4', 'bladeTip');
  const soilOut = varyingProperty('vec4', 'bladeSoil');
  const shadeOut = varyingProperty('vec4', 'bladeShade');
  const skyOut = varyingProperty('float', 'bladeSky');

  material.positionNode = Fn(() => {
    const stem = attribute('stem', 'vec4');
    const facing = attribute('facing', 'vec2');
    const side = positionGeometry.x;
    const r = positionGeometry.y;
    const tile = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xz;
    const place = tile.add(stem.xy).toVar();
    const rank = stem.z;
    // Tiles share their stems; a number of their own keeps the repeat from showing.
    const own = fract(sin(tile.dot(vec2(0.137, 0.291))).mul(913.7)).toVar();
    const variation = fract(stem.w.add(own)).toVar();
    const curveSeed = fract(stem.w.mul(7.31).add(own.mul(3.1))).toVar();

    const distance = place.sub(uniforms.focus as ShaderNode).length().toVar();
    const kept = min(float(1), pow(uniforms.near.div(distance.max(0.01)), THINNING)).toVar();
    const edge = oneMinus(smoothstep(uniforms.bladesTo.mul(0.8), uniforms.bladesTo, distance));
    const coverage = smoothstep(rank, rank.add(0.1), kept.mul(1.1)).mul(edge).toVar();
    // Out of sight until the stem turns out to be drawn; most of the work is behind these tests.
    const result = vec3(stem.x, HIDDEN, stem.y).toVar();
    If(coverage.greaterThan(0.002), () => {
      const feet = environment.features.has('footShade') ? ground.contact?.(place).toVar() : undefined;
      const cover = (feet === undefined ? ground.cover(place) : ground.cover(place).mul(oneMinus(feet.y.mul(LOOK_VALUES.footShade.thinned)))).toVar();
      // Snow buries all but the tall tufts, which stand together; islands of grass are such tufts already.
      const buried = smoothstep(0.35, 0.7, environment.snow).mul(oneMinus(smoothstep(0.6, 0.68, environment.noise(place.mul(0.31).add(7.7))))).mul(s.islands.greaterThan(0).select(float(0), float(1))).toVar();
      const footShade = feet === undefined ? float(1) : oneMinus(feet.x.mul(LOOK_VALUES.footShade.blades));
      const field = map !== null && environment.features.has('grassField') ? map.at(place) : grassField(place, s.patchMeters);
      const { patch } = field;
      const { tuft, grown } = standNodes(s, field);
      const isSeed = fract(rank.mul(977.13).add(own)).lessThan(s.seedHeads).and(grown.greaterThan(0.12)).toVar();
      const height = mix(s.shortHeight.mul(0.85), s.tallHeight, grown)
        .mul(mix(float(0.55), 1, cover))
        .mul(oneMinus(variation.mul(0.34)))
        .mul(mix(float(1), meadowHeight(environment, place), s.patchwork))
        .mul(isSeed.select(s.seedHeight, float(1)))
        .toVar();
      // Between the tufts of short grass the ground shows through.
      const gap = smoothstep(TUFT_FIELD.gap[0], TUFT_FIELD.gap[1], tuft.occupancy);
      const short = oneMinus(smoothstep(0.3, 0.75, grown));
      const islanded = field.swell.add(curveSeed.sub(0.5).mul(0.2)).lessThan(s.islands).and(s.islands.greaterThan(0));
      const missing = oneMinus(gap).mul(short).mul(s.gaps).greaterThan(curveSeed).or(variation.greaterThan(cover.mul(1.6))).or(curveSeed.lessThan(buried)).or(islanded);

      If(missing.not(), () => {
        const detail = oneMinus(smoothstep(7, 16, distance)).toVar();
        const stature = height.div(s.tallHeight.max(0.01)).clamp().toVar();
        const outline = isSeed.select(float(OUTLINE_CODES.seedHead), uniforms.outline);
        const widened = min(float(5), pow(kept, -0.52));
        const width = s.width
          .mul(max(float(0.4), pow(stature, 0.6)))
          .mul(mix(0.85, 1.15, variation))
          .mul(widened)
          .mul(coverage)
          .mul(silhouetteNode(outline, r, curveSeed))
          // Right before the eye a blade of full width would hide the stand.
          .mul(mix(float(NEAR_WIDTH), 1, smoothstep(0.4, 3, distance)))
          .mul(0.62);

        const turn = variation.mul(2).sub(1).mul(s.twist).mul(detail).mul(r.mul(r));
        const turned = normalize(vec2(facing.x.add(facing.y.mul(turn)), facing.y.sub(facing.x.mul(turn)))).toVar();
        const forward = vec2(facing.x.negate(), facing.y);
        const { force, gust } = environment.windAt(place);
        const { windDirection: direction, time } = environment;
        // Blades that roll over also lie down with the wind.
        const splayed = mix(mix(forward, tuft.lean, s.lean.add(tuft.shoulder.mul(0.32)).clamp()), direction, s.roll.mul(force.min(1)).mul(0.85));
        const rest = normalize(splayed.add(vec2(1e-4, 0)))
          .mul(s.bend)
          .mul(mix(float(0.55), 1.35, curveSeed))
          .mul(mix(float(1.5), 0.85, tuft.occupancy))
          .mul(tuft.shoulder.mul(s.splay).add(1))
          .mul(isSeed.select(float(0.4), float(1)));
        const phase = variation.mul(2.2).add(place.dot(direction).mul(1.3)).sub(time.mul(2.6));
        const push = force.mul(sin(phase).mul(0.2).add(0.8)).mul(mix(float(0.6), 1, stature)).mul(oneMinus(variation.mul(0.3))).mul(0.62);
        const bend = rest.add(direction.mul(push));
        const local = bladeArc(bend, pow(r, 1.25), height.mul(r)).toVar();
        const tremble = sin(time.mul(9).add(rank.mul(1900)).add(curveSeed.mul(6.28)))
          .mul(gust.mul(0.7).add(0.3)).mul(force).mul(height).mul(r.mul(r)).mul(0.035).mul(detail);
        local.x.subAssign(direction.y.mul(tremble));
        local.z.addAssign(direction.x.mul(tremble));

        const y = ground.height(place).toVar();
        for (let index = 0; index < MAX_PRESSES; index += 1) {
          const press = pressNodes.element(index);
          const away = place.sub(press.xz);
          const reachOut = away.length();
          const weightDown = oneMinus(smoothstep(press.w.mul(0.45), press.w.max(0.001), reachOut))
            .mul(oneMinus(smoothstep(0.2, 0.9, press.y.sub(y).abs())));
          const flat = away.div(reachOut.max(0.05)).mul(height).mul(r).mul(0.85);
          local.assign(mix(local, vec3(flat.x, height.mul(r).mul(0.16), flat.y), weightDown));
        }

        const slope = ground.normal(place).toVar();
        const lying = normalize(bend.add(vec2(1e-4, 0)));
        turned.assign(normalize(mix(turned, vec2(lying.x, lying.y.negate()), s.roll)));
        // A rounded ribbon, tilted by the bend of the blade it lies on.
        const rolled = s.roll.mul(smoothstep(0.1, 0.7, r)).toVar();
        const widthAxis = normalize(vec3(turned.y, curveSeed.mul(2.8).sub(0.7).mul(rolled), turned.x)).toVar();
        const forwardAxis = vec3(turned.x.negate(), 0, turned.y);
        const tipward = smoothstep(0.15, 1, r);
        const ribbon = normalize(vec3(0, 1, 0).add(widthAxis.mul(side).mul(mix(float(0.6), 0.25, tipward))).add(forwardAxis.mul(tipward).mul(0.45)));
        const lean = local.xz.div(local.y.max(height.mul(0.12)).max(1e-3));
        const bounded = lean.mul(float(1.2).div(lean.length().max(1.2))).mul(smoothstep(0.02, 0.35, r)).mul(0.75);
        const upright = normalize(mix(slope, ribbon, smoothstep(0, 0.28, r)).sub(vec3(bounded.x, 0, bounded.y)));
        // The true face of a blade that lies over, a little rounded across.
        const chord = normalize(local.add(vec3(0, 1e-4, 0))).toVar();
        const along = chord.mul(chord.y.mul(2)).sub(vec3(0, 1, 0)).toVar();
        const face = cross(widthAxis, along).toVar();
        const facedUp = normalize(face.mul(face.y.greaterThanEqual(0).select(float(1), float(-1))).add(vec3(0, 1e-4, 0)));
        // A blade is a shallow channel: some part of it faces up wherever it lies level, and shines along its length.
        const crest = normalize(vec3(0, 1.0001, 0).sub(along.mul(along.y)));
        normalOut.assign(normalize(mix(upright, mix(facedUp, crest, mix(float(0.35), 0.95, variation)).add(widthAxis.mul(side).mul(0.4)), rolled)));

        // Pigment belongs to the stem: worked out here, not again for every pixel.
        const warmth = mix(vec3(0.88, 0.97, 0.92), vec3(1.08, 1.03, 0.84), smoothstep(0.3, 0.7, patch));
        const parched = smoothstep(0.46, 0.7, environment.noise(place.mul(0.045).add(53.7))).mul(s.dryPatches).add(environment.dry.mul(0.75)).clamp().toVar();
        const jitter = fract(rank.mul(618.034).add(own)).sub(0.5).mul(s.variety).mul(detail.mul(0.7).add(0.3)).add(1);
        const straw = uniforms.dry as ShaderNode;
        const seedColor = vec3(0.62, 0.5, 0.28);
        const fresh = mix(vec3(1), vec3(1.02, 1.14, 0.72), environment.spring);
        const root = mix((uniforms.base as ShaderNode).mul(warmth).mul(fresh), straw.mul(0.72), parched.mul(0.8));
        const tip = mix((uniforms.tip as ShaderNode).mul(warmth).mul(fresh), straw.mul(1.35), parched.mul(0.75));
        const tuftTone = tuft.occupancy.sub(0.5).mul(0.2).add(1).mul(footShade).mul(mix(vec3(1), meadowPatches(environment, place), s.patchwork)).toVar();
        skyOut.assign(oneMinus((ground.canopy?.(place).x ?? float(0)).mul(environment.canopy).mul(LOOK_VALUES.canopyShade.sky)));
        rootOut.assign(vec4(root.mul(tuftTone).mul(jitter), r));
        tipOut.assign(vec4(isSeed.select(mix(tip, seedColor, 0.7), tip).mul(tuftTone).mul(jitter), side));
        soilOut.assign(vec4(ground.color(place).mul(footShade), detail));
        const flower = fract(rank.mul(324.7)).lessThan(environment.spring.mul(0.05)).select(float(1), float(0));
        shadeOut.assign(vec4(mix(s.rootLight, float(0.92), short.mul(0.6)), gust.mul(force.min(1)), flower, stature));

        local.addAssign(widthAxis.mul(side).mul(width));
        result.assign(vec3(stem.x, y.sub(0.02), stem.y).add(local));
      });
    });
    return result;
  })();

  const r = rootOut.w;
  const side = tipOut.w;
  const detail = soilOut.w;
  const gradient = pow(r, 1.25);
  const flower = shadeOut.z.mul(smoothstep(0.7, 0.86, r)).mul(detail);
  let color: ShaderNode = mix(mix(rootOut.xyz, tipOut.xyz, gradient), vec3(0.9, 0.72, 0.24), flower);
  const vein = oneMinus(smoothstep(0, 0.22, side.abs())).mul(0.16);
  const fold = side.mul(5).clamp(-1, 1).mul(0.09);
  color = color.mul(vein.add(fold).mul(detail).add(1));
  color = mix(color, soilOut.xyz, oneMinus(smoothstep(0, 0.2, r)).mul(0.6));
  // The back of a blade shows as the wind lays it over: the shimmer of a gust.
  color = mix(color, color.mul(1.35).add(0.015), shadeOut.y.mul(r.mul(r)).mul(0.45));
  color = color.mul(gustWaves(shadeOut.y, s.waves).sub(1).mul(r).add(1));
  // Snow lies round the feet, and straw stands out of it.
  const snowy = oneMinus(smoothstep(environment.snow.mul(0.12), environment.snow.mul(0.5).add(0.01), r)).mul(smoothstep(0, 0.1, environment.snow));
  material.colorNode = vec4(mix(color, environment.snowColor, snowy), 1);
  material.normalNode = transformNormalToView(normalOut).normalize();
  const shade = mix(shadeOut.x, float(1), smoothstep(0, 0.7, r));
  environment.features.shade(material, () => {
    material.leafLight = {
      wrap: environment.wrap.mul(1.1),
      transmission: environment.transmission.mul(smoothstep(0.1, 0.9, r)).mul(vec3(1.1, 1.1, 0.6)).mul(0.9),
      sky: shade.mul(skyOut),
      sun: mix(float(0.55), float(1), shade),
      gloss: s.gloss.mul(detail),
      extra: lightExtras(environment, 'plant', smoothstep(0.3, 1, r), float(1))
    };
    material.emissiveNode = environment.glowOn(color).mul(shade);
    applyShadowLooks(material, environment, false);
  });
  return { material, uniforms };
}
