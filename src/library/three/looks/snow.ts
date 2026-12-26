import type { VegetationEnvironment } from '../environment';
import { cameraPosition, cross, dFdx, dFdy, float, Fn, If, length, mix, normalize, oneMinus, positionGeometry, positionWorld, sign, smoothstep, uv, vec2, type ShaderNode } from '../tsl';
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

/** Only worked out while snow lies. */
const whileSnowing = ({ snow }: VegetationEnvironment, cover: () => ShaderNode): ShaderNode =>
  Fn(() => {
    const lies = float(0).toVar();
    If(snow.greaterThan(0.001), () => {
      lies.assign(cover().mul(smoothstep(0, 0.08, snow)));
    });
    return lies;
  })().toVar();

/** Snow on leaves, 0..1. `up` is how far they face the sky, `skyLight` how open they lie and `detail` a tone of their own. */
export const leafSnow = (environment: VegetationEnvironment, up: ShaderNode, skyLight: ShaderNode, detail: ShaderNode): ShaderNode =>
  whileSnowing(environment, () => {
    const { snow, snowClumps } = environment;
    const { leaf, edge } = LOOK_VALUES.snow;
    const line = mix(float(leaf[0]), float(leaf[1]), snow);
    const depth = heaps(environment).mul(snowClumps.mul(4)).add(up.sub(0.5)).add(skyLight.sub(0.5).mul(0.7)).add(detail.sub(0.5).mul(0.2));
    return smoothstep(line, line.add(edge), depth).mul(smoothstep(-0.1, 0.12, up));
  });

/** Where snow bridges the gaps between the needles of a spray and lies on it as one pad. */
export function snowPad({ noise }: VegetationEnvironment, cover: ShaderNode): ShaderNode {
  const spot = uv();
  const ragged = noise(spot.mul(7).add(positionWorld.xz.mul(1.3))).sub(0.5).mul(1.5);
  const inside = oneMinus(length(spot.sub(vec2(0.5, 0.5)).mul(vec2(2.5, 2.15)))).add(ragged);
  return cover.greaterThan(0.8).and(seenUp().greaterThan(0.16)).and(inside.greaterThan(0.12));
}

/** Snow on wood: on what faces up, and blown on in streaks to the foot of a trunk. `height` is that of the bark's ridges. */
export const barkSnow = (environment: VegetationEnvironment, normal: ShaderNode, height: ShaderNode): ShaderNode =>
  whileSnowing(environment, () => {
    const { snow, noise, windDirection } = environment;
    const { blown } = LOOK_VALUES.snow;
    const { x, y, z } = positionWorld;
    const lying = smoothstep(0.3, 0.55, normal.y.add(height.sub(0.5).mul(0.3))).mul(smoothstep(0.1, 0.5, snow));
    const streaks = noise(vec2(x.add(z).mul(5), y.mul(0.4))).mul(0.4).add(noise(vec2(x.sub(z).mul(17), y.mul(1.1))).mul(0.6)).sub(0.5);
    const against = normal.xz.dot(windDirection).negate();
    const driven = oneMinus(smoothstep(0, float(blown), positionGeometry.y)).mul(1.15).add(streaks.mul(2)).add(against.mul(0.28)).add(height.sub(0.5).mul(0.7));
    return lying.max(smoothstep(0.55, 1.05, driven).mul(snow).mul(0.9));
  });

/** Snow on small plants and stones. */
export const plantSnow = (environment: VegetationEnvironment, detail: ShaderNode): ShaderNode => leafSnow(environment, seenUp(), float(0.75), detail);
