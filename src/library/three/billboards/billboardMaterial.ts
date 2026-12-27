import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, OneFactor, Sphere, Vector3, ZeroFactor } from 'three/webgpu';
import { isFungus } from '../../../trees/fungusMesh';
import type { VegetationEnvironment } from '../environment';
import { fungusLight } from '../looks/fungus';
import { FoliageMaterial } from '../FoliageMaterial';
import { airLight, barkGrade } from '../looks/tone';
import { besidePads, frost, leafSnow, padColour, PAD_BRIGHT } from '../looks/snow';
import { LOOK_VALUES } from '../looks/values';
import { crownLight, glossOf, gradeLeaf, leafColour, leafKindOf, MOSS, type LeafPalette } from '../leafColour';
import { AT_ONCE, isDrawn, tintLevel } from '../levels';
import { instanceSeed, leanOf } from '../plantMotion';
import {
  attribute,
  cameraPosition,
  cos,
  dot,
  float,
  fwidth,
  max,
  min,
  mix,
  modelWorldMatrix,
  modelWorldMatrixInverse,
  normalize,
  oneMinus,
  positionGeometry,
  sin,
  smoothstep,
  sqrt,
  texture,
  transformNormalToView,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
  type ShaderNode
} from '../tsl';
import type { BillboardAtlas, BillboardSource } from './BillboardBaker';
import { frameAxes, frameDirection, FRAME_FILL, frameHeight, framePlace, nearestFrames } from './frames';

/** Name of the place and size of each billboard. Its turn takes the place of the level in the seed. */
export const BILLBOARD_PLACE = 'billboardPlace';
const BILLBOARD_LEVEL = 4;
/** Cover above which a pixel of the picture counts as tree. */
const CUT = 0.42;

/** Turn about the vertical, as an instance matrix does. */
const turned = (v: ShaderNode, c: ShaderNode, s: ShaderNode): ShaderNode => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));

/** Four corners; the shader puts them round the tree. */
export function billboardGeometry({ species, middle, radius, half }: BillboardSource): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.name = `${species.id}-billboard`;
  geometry.setAttribute('position', new BufferAttribute(Float32Array.of(-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0), 3));
  geometry.setAttribute('normal', new BufferAttribute(Float32Array.of(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1), 3));
  geometry.setAttribute('uv', new BufferAttribute(Float32Array.of(0, 0, 1, 0, 1, 1, 0, 1), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.boundingSphere = new Sphere(new Vector3(...middle), Math.hypot(radius, half));
  return geometry;
}

export interface BillboardLook {
  /** Metres the top leans in a fresh breeze. */
  readonly bend: number;
  /** Smooth edges with multisampling; needs a renderer whose canvas is opaque (`alpha: false`). */
  readonly softEdges: boolean;
  /** Rime on the needles of a tree whose boughs carry pads of snow; other trees have none to tell of. */
  readonly rime?: ShaderNode;
}

/**
 * A tree as one upright picture that turns to the viewer. It blends the three
 * views nearest to where it is seen from, and is lit and coloured like the mesh.
 */
export function createBillboardMaterial(environment: VegetationEnvironment, palette: LeafPalette, source: BillboardSource, atlas: BillboardAtlas, { bend, softEdges, rime }: BillboardLook): FoliageMaterial {
  const { species } = source;
  const material = new FoliageMaterial({ side: DoubleSide, roughness: 0.85 });
  material.name = `${species.id}-billboard`;
  const views = float(atlas.views);
  const bounds = { middle: vec3(...source.middle), radius: float(source.radius), half: float(source.half) };
  const place = attribute(BILLBOARD_PLACE, 'vec4');
  const seed = instanceSeed();
  const [c, s] = [cos(seed.w), sin(seed.w)];

  // Seen from: in the tree's own frame, never from below.
  const centre = place.xyz.add(turned(bounds.middle, c, s).mul(place.w));
  const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz.sub(centre);
  const seen = turned(eye, c, s.negate());
  const from = normalize(vec3(seen.x, max(seen.y, 0), seen.z)).toVar();
  const axes = frameAxes(from);
  const corner = axes.right.mul(positionGeometry.x.mul(bounds.radius)).add(axes.up.mul(positionGeometry.y.mul(frameHeight(bounds, from)))).toVar();
  const lift = corner.y.add(bounds.middle.y).div(bounds.half.mul(2)).clamp();
  const world = modelWorldMatrix.mul(vec4(place.xyz, 1)).xyz;
  const lean = leanOf(environment, environment.windAt(world.xz).force, seed.x).mul(lift.pow(1.8)).mul(bend);
  const { windDirection: wind } = environment;
  material.positionNode = centre.add(turned(corner, c, s).mul(place.w)).add(vec3(wind.x.mul(lean), 0, wind.y.mul(lean)));

  // Where this corner lies in each of the three pictures, along the line of sight.
  const { cells, weights } = nearestFrames(framePlace(from, views), views);
  const shares = varying(weights);
  const spots = cells.map((cell) => {
    const direction = frameDirection(cell, views).toVar();
    const own = frameAxes(direction);
    const onFrame = corner.sub(from.mul(dot(corner, direction).div(max(dot(from, direction), 0.2))));
    const x = dot(onFrame, own.right).div(bounds.radius);
    const y = dot(onFrame, own.up).div(frameHeight(bounds, direction));
    return varying(vec4(x, y.negate(), cell));
  });
  const sum = (offset: number): ShaderNode =>
    spots
      .map((spot, index) => {
        const inside = spot.xy.clamp(-1, 1).mul(FRAME_FILL * 0.5).add(0.5);
        const at = inside.add(spot.zw.add(0.5).floor()).div(views);
        return texture(atlas.texture, vec2(at.x.mul(0.5).add(offset), at.y)).mul([shares.x, shares.y, shares.z][index]);
      })
      .reduce((all, one) => all.add(one));
  const [shape, matter] = [sum(0).toVar(), sum(0.5).toVar()];
  const cover = shape.w;
  const whole = max(cover, 0.004);
  const skyLight = shape.z.div(whole);
  const [age, tone, bright, wood] = [matter.x, matter.y, matter.z, matter.w].map((value) => value.div(whole).clamp());

  const flat = shape.xy.div(whole).mul(2).sub(1);
  const facing = varying(from);
  const seenAxes = frameAxes(normalize(facing));
  const bulge = sqrt(max(oneMinus(dot(flat, flat)), 0.02));
  const inTree = seenAxes.right.mul(flat.x).add(seenAxes.up.mul(flat.y)).add(normalize(facing).mul(bulge));
  // The crown as one round body, seen from here.
  const across = positionGeometry.xy;
  const round = seenAxes.right.mul(across.x).add(seenAxes.up.mul(across.y)).add(normalize(facing).mul(sqrt(max(oneMinus(dot(across, across)), 0.02))));

  environment.features.shade(material, () => {
    const { features } = environment;
    const shape3d = features.has('crownNormals') ? mix(inTree, normalize(round), LOOK_VALUES.crownNormals.billboard) : inTree;
    const normal = normalize(turned(shape3d, varying(c), varying(s))).toVar();

    const traits = { skyLight, leafTone: tone, age, own: seed.y };
    const height = varying(lift).sub(0.15).div(0.85).clamp();
    const leaf = gradeLeaf(environment, leafColour(palette, environment, traits), height, skyLight);
    const moss = species.group === 'dry' || species.group === 'crystal' ? float(0) : smoothstep(0.32, 0.75, tone.mul(0.9).add(0.12)).mul(0.55);
    const plainBark = mix(palette.bark, MOSS.mul(0.6), moss);
    const bark = (features.has('barkGrade') ? barkGrade(environment, plainBark, float(0.5)) : plainBark).mul(skyLight);
    const seenFrom = normal.y.mul(0.6).add(0.18);
    const pads = smoothstep(0.62, PAD_BRIGHT, bright).mul(smoothstep(0, 0.1, environment.snow));
    const lying = leafSnow(environment, { up: normal.y, seen: seenFrom, skyLight, tone, wood });
    const snow = rime !== undefined ? max(pads, besidePads(environment, frost(environment, seenFrom, skyLight, tone, bright).mul(rime), lying)).mul(oneMinus(wood)) : lying;
    const white = rime !== undefined ? mix(environment.snowColor, padColour(environment, skyLight), pads) : environment.snowColor;
    const surface = mix(mix(leaf, bark, wood).mul(min(bright, 0.62).mul(2)), white, snow);
    material.colorNode = vec4(tintLevel(environment, surface, uniform(BILLBOARD_LEVEL)), 1);
    material.normalNode = transformNormalToView(normal);
    // A billboard takes no shadows, not even its own.
    material.leafLight = crownLight(environment, { kind: leafKindOf(species), skyLight, leafy: oneMinus(wood).mul(oneMinus(snow)), gloss: glossOf(species), unshaded: float(1) });
    material.emissiveNode = isFungus(species) ? fungusLight(environment, palette.light, tone.mul(environment.noise(vec2(across.x.mul(19).add(seed.x.mul(31)), across.y.mul(1.7))).mul(0.95).add(0.2)), seed.x) : features.has('airLight') ? airLight(environment) : null;
  });

  // Clumps of the picture come and go as sprays of the mesh do.
  const order = isFungus(species) ? float(AT_ONCE) : smoothstep(0.24, 0.76, environment.noise(positionGeometry.xy.mul(vec2(11, 17)).add(seed.x.mul(31)))).mul(0.98).add(0.01);
  const solid = isDrawn(seed.z, order).and(cover.greaterThan(CUT));
  material.maskNode = solid;
  if (softEdges) {
    // Edges go to the samples of a pixel, so far crowns stay soft without sorting. The picture's own alpha has to stay
    // as it is, or tone mapping would draw a dark line round every tree.
    material.alphaToCoverage = true;
    material.opacityNode = cover.sub(CUT).div(max(fwidth(cover), 0.02)).add(0.5).clamp();
    material.maskNode = isDrawn(seed.z, order).and(cover.greaterThan(0.08));
    material.maskShadowNode = solid;
    Object.assign(material, { blending: CustomBlending, blendSrc: OneFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor });
  }
  return material;
}
