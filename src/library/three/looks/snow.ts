import type { VegetationEnvironment } from '../environment';
import { SNOW_PICTURE } from '../../../trees/snowPads';
import { attribute, cameraPosition, cross, dFdx, dFdy, float, Fn, If, mix, normalize, normalWorldGeometry, oneMinus, positionGeometry, positionWorld, sign, smoothstep, step, uv, vec2, vec3, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

/** How far the side of a leaf that is seen faces the sky: below 0 it is seen from underneath, where no snow lies. */
export function seenUp(): ShaderNode {
  const face = normalize(cross(dFdx(positionWorld), dFdy(positionWorld)));
  return face.y.mul(sign(face.dot(cameraPosition.sub(positionWorld))));
}

/** Snow gathers in heaps of a bough's size with smaller ones at their edges. */
function heaps({ noise }: VegetationEnvironment): ShaderNode {
  const { metres, crumbs } = LOOK_VALUES.snow;
  const place = vec2(positionWorld.x.add(positionWorld.z.mul(0.31)), positionWorld.z.sub(positionWorld.x.mul(0.27))).add(positionWorld.y.mul(0.83)).toVar();
  return noise(place.div(metres)).mul(0.72).add(noise(place.div(metres * crumbs)).mul(0.28)).sub(0.5);
}

/** 1 where snow lies in heaps, 0 where it lies in loads on whole boughs. */
export const heaped = ({ snowClumps }: VegetationEnvironment): ShaderNode => step(0.001, snowClumps);

/** Snow on what faces the sky, breaking up at its edge. */
export function snowCover(environment: VegetationEnvironment, up: ShaderNode, detail: ShaderNode, softness = 0.35, reach = 1.25): ShaderNode {
  const line = oneMinus(environment.snow.mul(reach));
  return smoothstep(line, line.add(softness), up.mul(0.5).add(0.5).mul(0.8).add(detail.mul(0.3))).mul(smoothstep(0, 0.08, environment.snow));
}

/** Only one of the two ways snow lies is worked out, and none while there is no snow. */
const lying = ({ snow, snowClumps }: VegetationEnvironment, loads: () => ShaderNode, heaps: () => ShaderNode): ShaderNode =>
  Fn(() => {
    const lies = float(0).toVar();
    If(snow.greaterThan(0.001), () => {
      If(snowClumps.greaterThan(0), () => {
        lies.assign(heaps().mul(smoothstep(0, 0.08, snow)));
      }).Else(() => {
        lies.assign(loads());
      });
    });
    return lies;
  })().toVar();

export interface SnowyLeaf {
  /** How far the crown faces the sky here, and the side of the leaf that is seen. */
  readonly up: ShaderNode;
  readonly seen: ShaderNode;
  /** How open it lies, and a tone of its own that frays the edges. */
  readonly skyLight: ShaderNode;
  readonly tone: ShaderNode;
  /** Share of wood in what a billboard shows. */
  readonly wood?: ShaderNode;
}

const leafHeaps = (environment: VegetationEnvironment, seen: ShaderNode, skyLight: ShaderNode, tone: ShaderNode): ShaderNode => {
  const { leaf, edge } = LOOK_VALUES.snow;
  const line = mix(float(leaf[0]), float(leaf[1]), environment.snow);
  const depth = heaps(environment).mul(environment.snowClumps.mul(4)).add(seen.sub(0.5)).add(skyLight.sub(0.5).mul(0.7)).add(tone.sub(0.5).mul(0.2));
  return smoothstep(line, line.add(edge), depth).mul(smoothstep(-0.1, 0.12, seen));
};

/** Snow on leaves, 0..1: loads on whole boughs, or heaps. */
export const leafSnow = (environment: VegetationEnvironment, { up, seen, skyLight, tone, wood = float(0) }: SnowyLeaf): ShaderNode =>
  lying(
    environment,
    () => {
      const load = environment.noise(positionWorld.xz.mul(1.3).add(positionWorld.y.mul(1.9))).mul(1.5).sub(0.3);
      const leaves = snowCover(environment, up, load.add(tone.mul(0.3)), 0.16, 0.5).mul(smoothstep(0.3, 0.8, skyLight.add(tone.mul(0.3)))).mul(0.82);
      return mix(leaves, snowCover(environment, up, float(0.5), 0.2), wood);
    },
    () => leafHeaps(environment, seen, skyLight, tone).mul(oneMinus(wood.mul(0.7)))
  );

/** Brightness by which a billboard's picture knows a pad of snow; no leaf is as bright. */
export const PAD_BRIGHT = 0.98;

/** Whether a pixel of a crown's mesh belongs to a pad of snow. */
export const onPad = (): ShaderNode => uv().x.greaterThan(SNOW_PICTURE - 0.5);

/** Where a pad is whole: ragged at its rim, where needles stand through, and gone while there is no snow. Nobody sees one from below. */
export function padHolds({ noise, snow }: VegetationEnvironment, melts = true): ShaderNode {
  const { rim, crumbs, fray } = LOOK_VALUES.snowPads;
  const spot = vec2(uv().x.sub(SNOW_PICTURE), uv().y);
  const own = attribute('color', 'vec3').y.mul(57);
  const { x, y, z } = positionGeometry;
  const place = vec2(x.add(y.mul(0.6)), z.sub(y.mul(0.5))).add(own);
  const ragged = noise(place.mul(crumbs)).mul(0.55).add(noise(place.mul(crumbs * 3.1)).mul(0.45)).sub(0.5);
  const reach = oneMinus(spot.x.mul(2).sub(1).abs()).min(oneMinus(spot.y).mul(3.2)).min(spot.y.mul(3)).toVar();
  // Needles stand through near the rim only.
  const needles = noise(spot.mul(crumbs * 11).add(own)).sub(0.5).mul(fray).mul(oneMinus(smoothstep(0.25, 0.7, reach)));
  const inside = reach.add(ragged.mul(rim)).add(needles);
  const line = melts ? mix(float(1.2), float(0.24), snow.clamp()) : float(0.62);
  return inside.greaterThan(line).and(melts ? seenUp().greaterThan(-0.04) : float(1).greaterThan(0));
}

/** Snow in the shade of the boughs above is as dim and cool as the air there. */
export const padColour = ({ snowColor }: VegetationEnvironment, skyLight: ShaderNode): ShaderNode =>
  snowColor.mul(mix(vec3(...LOOK_VALUES.snowPads.shade), vec3(1), smoothstep(0.25, 0.8, skyLight)));

/** Light and dark of the lumps in a pad, which thins out and dims towards its rim. */
export function padRelief({ noise }: VegetationEnvironment): ShaderNode {
  const { crumbs, lumps, thin } = LOOK_VALUES.snowPads;
  // Along the pad itself, or steep ends would show streaks.
  const place = vec2(uv().x.sub(SNOW_PICTURE), uv().y.mul(1.4)).add(attribute('color', 'vec3').y.mul(31));
  const lump = noise(place.mul(crumbs)).mul(0.6).add(noise(place.mul(crumbs * 3.7)).mul(0.4));
  const inside = oneMinus(uv().x.sub(SNOW_PICTURE).mul(2).sub(1).abs()).min(oneMinus(uv().y).mul(2.4));
  return mix(float(1 - lumps), float(1), smoothstep(0.25, 0.65, lump)).mul(mix(float(1 - thin), float(1), smoothstep(0.05, 0.6, inside)));
}

/** Snow on the needles of a tree with pads: rime beside heaps, and loads with a little less in them. */
export const besidePads = ({ snowClumps }: VegetationEnvironment, rime: ShaderNode, loads: ShaderNode): ShaderNode =>
  rime.max(loads.mul(LOOK_VALUES.snowPads.loads).mul(oneMinus(step(0.001, snowClumps))));

/** Rime on needles that lie open to the sky, where pads carry the snow itself. */
export const frost = ({ snow }: VegetationEnvironment, seen: ShaderNode, skyLight: ShaderNode, tone: ShaderNode, bright: ShaderNode): ShaderNode =>
  smoothstep(0.5, 1.05, seen.mul(0.45).add(skyLight.mul(0.4)).add(tone.mul(0.25)).add(bright.sub(0.5).mul(0.8))).mul(snow).mul(LOOK_VALUES.snowPads.frost);

/** Where a drift lies against the foot of a trunk, with an uneven upper edge. */
const banked = ({ noise }: VegetationEnvironment): ShaderNode =>
  smoothstep(LOOK_VALUES.barkSnow.bank, 0, positionGeometry.y.add(noise(positionWorld.xz.mul(3.1)).sub(0.5).mul(LOOK_VALUES.barkSnow.bank * 1.4)));

/** Snow on wood: on what faces up; in heaps it is blown on in streaks to the foot of a trunk too. `height` is that of the bark's ridges. */
export const barkSnow = (environment: VegetationEnvironment, normal: ShaderNode, height: ShaderNode): ShaderNode =>
  lying(
    environment,
    () => snowCover(environment, normal.y, height.mul(0.35).add(0.2), 0.16, 0.5),
    () => {
      const { snow, noise, windDirection } = environment;
      const { blown } = LOOK_VALUES.snow;
      const { x, y, z } = positionWorld;
      const settled = smoothstep(0.3, 0.55, normal.y.add(height.sub(0.5).mul(0.3))).mul(smoothstep(0.1, 0.5, snow));
      // Patches longer than wide, thickest on the side the wind blows at and at the foot.
      const fibre = x.sub(z);
      const patches = noise(vec2(fibre.mul(2.6), y.mul(0.75))).mul(0.55).add(noise(vec2(fibre.mul(8), y.mul(2.6))).mul(0.3)).add(noise(vec2(x.add(z).mul(2.1), y.mul(1.1))).mul(0.15)).sub(0.5);
      const against = normal.xz.dot(windDirection).negate();
      const foot = oneMinus(positionGeometry.y.div(float(blown)).clamp());
      const [bare, ridges, line, edge] = LOOK_VALUES.barkSnow.rows;
      const driven = foot.mul(foot).mul(0.72).add(patches.mul(bare)).add(against.mul(0.3)).add(float(0.6).sub(height).mul(ridges));
      return settled.max(banked(environment)).max(smoothstep(line, line + edge, driven).mul(snow).mul(1.1).min(1));
    }
  );

/** Snow on bark shows the plates below it. */
export const crusted = (environment: VegetationEnvironment, height: ShaderNode): ShaderNode =>
  environment.snowColor.mul(mix(float(1), mix(float(LOOK_VALUES.barkSnow.hollow), float(1), smoothstep(0.1, 0.75, height).max(banked(environment))), heaped(environment)));

/** Snow on small plants; `own` is a number of each. */
export const plantSnow = (environment: VegetationEnvironment, own: ShaderNode): ShaderNode =>
  lying(environment, () => snowCover(environment, normalWorldGeometry.y, own.mul(0.5).add(0.25), 0.3, 0.66), () => leafHeaps(environment, seenUp(), float(0.75), own));
