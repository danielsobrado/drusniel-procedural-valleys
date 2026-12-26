import type { VegetationEnvironment } from '../environment';
import { cameraPosition, cross, dFdx, dFdy, float, Fn, If, length, mix, normalize, normalWorldGeometry, oneMinus, positionGeometry, positionWorld, sign, smoothstep, step, uv, vec2, type ShaderNode } from '../tsl';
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

/** Where a heap bridges the gaps between the needles of a spray and lies on it as one pad. */
export function snowPad({ noise, snowClumps }: VegetationEnvironment, cover: ShaderNode): ShaderNode {
  const spot = uv();
  const ragged = noise(spot.mul(7).add(positionWorld.xz.mul(1.3))).sub(0.5).mul(1.5);
  const inside = oneMinus(length(spot.sub(vec2(0.5, 0.5)).mul(vec2(2.5, 2.15)))).add(ragged);
  return snowClumps.greaterThan(0).and(cover.greaterThan(0.8)).and(seenUp().greaterThan(0.16)).and(inside.greaterThan(0.12));
}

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
      const streaks = noise(vec2(x.add(z).mul(5), y.mul(0.4))).mul(0.4).add(noise(vec2(x.sub(z).mul(17), y.mul(1.1))).mul(0.6)).sub(0.5);
      const against = normal.xz.dot(windDirection).negate();
      const driven = oneMinus(smoothstep(0, float(blown), positionGeometry.y)).mul(1.15).add(streaks.mul(2)).add(against.mul(0.28)).add(height.sub(0.5).mul(0.7));
      return settled.max(smoothstep(0.55, 1.05, driven).mul(snow).mul(0.9));
    }
  );

/** Snow on small plants; `own` is a number of each. */
export const plantSnow = (environment: VegetationEnvironment, own: ShaderNode): ShaderNode =>
  lying(environment, () => snowCover(environment, normalWorldGeometry.y, own.mul(0.5).add(0.25), 0.3, 0.66), () => leafHeaps(environment, seenUp(), float(0.75), own));
