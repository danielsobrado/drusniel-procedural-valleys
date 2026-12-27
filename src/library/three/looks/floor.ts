import type { Texture } from 'three/webgpu';
import { LITTER_METRES } from '../../../surfaces/litter';
import type { VegetationEnvironment } from '../environment';
import { MOSS } from '../leafColour';
import { float, Fn, If, max, mix, oneMinus, smoothstep, texture, vec2, vec3, vec4, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

interface FloorSite {
  readonly place: ShaderNode;
  readonly distance: ShaderNode;
  /** 1 where the relief of the soil is seen, 0 far off. */
  readonly near: ShaderNode;
  readonly coarse: ShaderNode;
  /** Shade of the crowns above. */
  readonly canopy: ShaderNode;
  /** 0 on wet banks and trodden paths, which stay bare. */
  readonly bare: ShaderNode;
}

/** Fallen leaves and moss on the soil. */
export interface FloorCover {
  /** Share of leaves, whose own relief replaces that of the soil. */
  readonly leaves: ShaderNode;
  /** Relief as a slope along x and z. */
  readonly slope: ShaderNode;
  /** The soil with both on it. */
  over(soil: ShaderNode): ShaderNode;
}

export function floorCover({ noise, floor }: VegetationEnvironment, heap: { readonly albedo: Texture; readonly form: Texture }, { place, distance, near, coarse, canopy, bare }: FloorSite): FloorCover {
  const { fade, open, tufts, hollow, stray, crumb } = LOOK_VALUES.floor;
  // Pushed about by a slow noise, so that the picture is never seen to repeat.
  const spread = place.div(LITTER_METRES).add(noise(place.mul(stray.rate)).mul(vec2(stray.share, -stray.share)));
  // Slope (xy) and height (z) of the hollows.
  const swell = Fn(() => {
    const found = vec3(0, 0, 0.5).toVar();
    If(floor.relief.greaterThan(0), () => {
      const height = (at: ShaderNode): ShaderNode => noise(at.mul(hollow.rate)).mul(0.62).add(noise(at.mul(hollow.rate * 2.9).add(3.1)).mul(0.38));
      const here = height(place).toVar();
      const slope = vec2(here.sub(height(place.add(vec2(hollow.step, 0)))), here.sub(height(place.add(vec2(0, hollow.step))))).mul(floor.relief.mul(hollow.depth / hollow.step));
      found.assign(vec3(slope, here));
    });
    return found;
  })().toVar();
  // Slope (xy) and height (z, round 0.5) of the crumbs.
  const crumbs = Fn(() => {
    const found = vec3(0, 0, 0.5).toVar();
    If(floor.crumbs.greaterThan(0), () => {
      let shift = 0;
      for (const [along, down, step, tall, reach] of crumb.rows) {
        shift += 11.3;
        If(distance.lessThan(reach), () => {
          const height = (at: ShaderNode): ShaderNode => smoothstep(...crumb.edge, noise(at.mul(vec2(along, down)).add(shift)));
          const here = height(place).toVar();
          const kept = oneMinus(smoothstep(reach * 0.4, reach, distance)).mul(floor.crumbs).toVar();
          const slope = vec2(here.sub(height(place.add(vec2(step, 0)))), here.sub(height(place.add(vec2(0, step))))).mul(tall / step);
          found.addAssign(vec3(slope, here.sub(0.5).mul(tall / crumb.rows[0][3]).mul(0.8)).mul(kept));
        });
      }
    });
    return found;
  })().toVar();
  const picture = texture(heap.albedo, spread).toVar();
  const form = texture(heap.form, spread).toVar();
  // Leaves (x), how many fell here (y), moss (z) and its tufts (w).
  const grown = Fn(() => {
    const found = vec4(0).toVar();
    If(max(floor.litter, floor.moss).greaterThan(0), () => {
      const tuft = noise(place.mul(tufts)).mul(0.45).add(noise(place.mul(tufts * 2.7)).mul(0.3)).add(noise(place.mul(tufts * 7.3)).mul(0.25)).toVar();
      const line = oneMinus(floor.moss);
      const moss = smoothstep(line, line.add(0.22), coarse.mul(0.55).add(noise(place.mul(2.3).add(7.7)).mul(0.45)).add(canopy.mul(0.12)).add(tuft.mul(0.1)).sub(0.05).sub(crumbs.z.sub(0.5).mul(0.5)))
        .mul(mix(float(1), smoothstep(0.38, 0.62, tuft).mul(0.65).add(0.15), floor.crumbs.min(1)))
        .mul(smoothstep(0, 0.05, floor.moss)).mul(bare).toVar();
      // Leaves gather below crowns and in drifts; the topmost of the heap are the first to lie there.
      const fallen = floor.litter.mul(mix(float(open), float(1.15), canopy)).mul(coarse.mul(1.1).add(0.45)).add(oneMinus(swell.z.mul(2)).mul(floor.relief).mul(0.5)).mul(oneMinus(moss.mul(0.86))).mul(bare).clamp().toVar();
      found.assign(vec4(smoothstep(oneMinus(fallen), oneMinus(fallen).add(0.05), picture.a.sub(0.02)).mul(smoothstep(0, 0.04, fallen)), fallen, moss, tuft));
    });
    return found;
  })().toVar();
  const [leaves, fallen, moss, tuft] = [grown.x, grown.y, grown.z, grown.w];
  const cushions = Fn(() => {
    const slope = vec2(0).toVar();
    If(moss.greaterThan(0), () => {
      slope.assign(vec2(tuft.sub(0.5), noise(place.mul(tufts).add(31)).sub(0.5)).mul(moss).mul(0.32));
    });
    return slope;
  })();
  return {
    leaves,
    slope: swell.xy.add(crumbs.xy.mul(oneMinus(leaves.mul(0.75)))).add(cushions.mul(oneMinus(leaves))).add(form.xy.sub(128 / 255).mul(-2).mul(leaves)),
    over(soil) {
      const worked = mix(float(1), mix(float(crumb.dark), float(crumb.light), smoothstep(0.32, 0.62, crumbs.z)), floor.crumbs.min(1));
      const green = MOSS.mul(mix(vec3(1), vec3(...crumb.moss).mul(3), floor.crumbs.min(1)));
      const covered = mix(soil, green.mul(tuft.mul(1.7).add(0.72)), moss).mul(worked);
      const shown = mix(leaves, fallen.mul(0.8), smoothstep(...fade, distance));
      const sunk = mix(float(1), smoothstep(0.18, 0.55, swell.z).mul(0.5).add(0.5), floor.relief.min(1));
      return mix(covered, picture.rgb.mul(picture.rgb).mul(mix(vec3(1), vec3(...crumb.leaves), floor.crumbs.min(1))), shown).mul(mix(float(1), form.z, oneMinus(leaves).mul(near).mul(smoothstep(0, 0.3, fallen)))).mul(sunk);
    }
  };
}

/** How far a path is worn here, 0..1. Its edge is trodden unevenly, and what is left of the snow lies in its hollows. */
export const trodden = ({ noise }: VegetationEnvironment, wear: ShaderNode, { place, fine, coarse }: { readonly place: ShaderNode; readonly fine: ShaderNode; readonly coarse: ShaderNode }): ShaderNode =>
  smoothstep(0.24, 0.62, wear.add(fine.sub(0.5).mul(0.7)).add(noise(place.mul(vec2(3.4, 12))).sub(0.5).mul(0.6)).add(coarse.sub(0.5).mul(0.4))).mul(smoothstep(0, 0.1, wear));

/** Snow trodden to brown slush: how much of it is left as snow (x), and how much of the mud below shows (y). */
export function slush({ noise }: VegetationEnvironment, wear: ShaderNode, place: ShaderNode, coarse: ShaderNode): ShaderNode {
  const churned = noise(place.mul(vec2(1.7, 2.6))).mul(0.4).add(noise(place.mul(vec2(6, 9))).mul(0.3)).add(noise(place.mul(vec2(23, 31))).mul(0.2)).add(coarse.mul(0.1)).sub(0.5);
  const worn = wear.add(churned.mul(1.25)).sub(0.05).toVar();
  return vec2(oneMinus(smoothstep(...LOOK_VALUES.slush.edge, worn)), smoothstep(0.45, 0.95, worn)).toVar();
}

/** Colour of a path that feet and runners have drawn out along the valley. */
export const trackColour = ({ noise }: VegetationEnvironment, color: ShaderNode, place: ShaderNode, fine: ShaderNode): ShaderNode =>
  color.mul(vec3(fine.mul(0.5).add(noise(place.mul(vec2(4, 15))).mul(0.6)).add(0.45)));
