import type { MeshStandardNodeMaterial } from 'three/webgpu';
import type { VegetationEnvironment } from '../environment';
import { dot, float, Fn, If, mix, normalWorld, positionWorld, select, sin, smoothstep, vec2, vec3, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

/**
 * Gaps between leaves, 0..1, where the sun's ray through this pixel meets level
 * zero. A fern, the trunk behind it and the soil on one ray therefore share a
 * fleck, and all of them move with the same wind.
 */
export function sunFlecks(environment: VegetationEnvironment): ShaderNode {
  const { metres, threshold, swayMetres, branchHz } = LOOK_VALUES.sunFlecks;
  const { sunDirection: sun, windDirection: wind, time, windStrength, noise } = environment;
  const floor = positionWorld.xz.sub(sun.xz.mul(positionWorld.y.div(sun.y.max(0.25))));
  const sway = sin(time.mul(branchHz * Math.PI * 2).sub(dot(floor, wind).mul(0.35))).mul(swayMetres).mul(windStrength.min(1.5));
  const place = floor.add(wind.mul(sway));
  const gaps = noise(place.div(metres)).mul(0.62).add(noise(place.div(metres * 0.37).add(5.1)).mul(0.38));
  return smoothstep(threshold, threshold + 0.09, gaps).mul(environment.flecks);
}

/** Share of the sun that passing clouds leave to a place; they drift with the wind. */
export const underClouds = ({ cloudShade, noise, time, windDirection }: VegetationEnvironment): ShaderNode =>
  Fn(() => {
    const left = float(1).toVar();
    If(cloudShade.greaterThan(0), () => {
      const { metres, pace, edge } = LOOK_VALUES.cloudShade;
      const place = positionWorld.xz.sub(windDirection.mul(time.mul(pace))).div(metres).toVar();
      const cloud = noise(place).mul(0.72).add(noise(place.mul(3.1).add(4.4)).mul(0.28));
      left.subAssign(smoothstep(edge[0], edge[1], cloud).mul(cloudShade));
    });
    return left;
  })();

/** What the vegetation's own shadows do to a surface that receives them. */
export function applyShadowLooks(material: MeshStandardNodeMaterial, environment: VegetationEnvironment, leafy: boolean): void {
  const { features } = environment;
  const through = features.has('leafShadows') ? float(LOOK_VALUES.leafShadows.through) : null;
  // A crown has gaps of its own; flecks are for what stands below it.
  const flecks = features.has('sunFlecks') && !leafy;
  material.receivedShadowNode =
    ((shadow: ShaderNode): ShaderNode => {
      const gaps = flecks ? mix(through ?? float(0), float(LOOK_VALUES.sunFlecks.through), sunFlecks(environment)) : through;
      return (gaps === null ? shadow : mix(shadow, float(1), gaps)).mul(underClouds(environment));
    }) as never;
  material.receivedShadowPositionNode = features.has('shadowEdge') && !leafy ? brokenEdge(environment) : null;
}

/** The place whose shadow is read, moved along the surface so that round edges break up into leaves. */
function brokenEdge({ shadowArea, noise }: VegetationEnvironment): ShaderNode {
  const { metres, breakup, share } = LOOK_VALUES.shadowEdge;
  // A map drawn for one fern must not have its shadow torn by a shift made for trees.
  const reach = select(shadowArea.w.greaterThan(0), shadowArea.w.mul(share).min(metres), float(metres));
  const place = positionWorld.xz.mul(breakup);
  const shift = vec2(noise(place), noise(place.add(37.7))).sub(0.5).mul(2).mul(reach);
  const offset = vec3(shift.x, 0, shift.y);
  return positionWorld.add(offset.sub(normalWorld.mul(dot(offset, normalWorld))));
}

