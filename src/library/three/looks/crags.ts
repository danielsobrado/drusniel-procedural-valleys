import type { VegetationEnvironment } from '../environment';
import { abs, mix, normalize, normalWorldGeometry, oneMinus, positionWorld, smoothstep, vec2, vec3, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

export interface CragNodes {
  /** Colour of the bare rock. */
  readonly color: ShaderNode;
  /** Share of the ground that snow covers, 0..1, in full snow. */
  readonly snow: ShaderNode;
  /** How the ground faces once ledges and cracks, or the crust of the snow, have bent it. */
  readonly normal: ShaderNode;
}

/**
 * Broken rock on steep land, with snow only where it can lie: layers and ribs are read on two upright planes, so they are
 * not drawn out down a wall. `metres` is the distance to the eye. Level snow has a wind-cut crust in place of long folds.
 */
export function brokenRock({ noise, snow }: VegetationEnvironment, metres: ShaderNode): CragNodes {
  const { layers, depth, step, line, soft, tones, bands, lee, bare, crust, crustStep } = LOOK_VALUES.crags;
  const face = normalWorldGeometry;
  const at = positionWorld;
  // Only the broad forms of far walls are left, and they are measured over longer steps, or they would glitter.
  const reach = metres.mul(step[1]).add(step[0]).toVar();
  const far = smoothstep(120, 380, metres).toVar();
  const height = (p: ShaderNode): ShaderNode =>
    layers.map(([along, up, share, shift], index) => {
      const weight = index === 0 ? far.mul(0.45).add(share) : oneMinus(far.mul(0.85)).mul(share);
      const seen = noise(vec2(p.x.mul(along).add(p.y.mul(up * 0.45)), p.y.mul(up).sub(p.x.mul(along * 0.35))).add(shift));
      // Sharp lips over round hollows.
      return oneMinus(abs(seen.sub(0.5)).mul(2.6)).mul(weight);
    }).reduce((sum, part) => sum.add(part));
  const plane = (p: ShaderNode): ShaderNode => {
    const here = height(p).toVar();
    return vec3(here, height(p.add(vec2(reach, 0))).sub(here).div(reach), height(p.add(vec2(0, reach))).sub(here).div(reach)).toVar();
  };
  const sideways = face.x.abs().div(face.x.abs().add(face.z.abs()).max(1e-3));
  const share = smoothstep(0.35, 0.65, sideways).toVar();
  const alongZ = plane(vec2(at.z, at.y));
  const alongX = plane(vec2(at.x.add(37), at.y));
  const relief = mix(alongX.x, alongZ.x, share).toVar();
  const steep = smoothstep(0.1, 0.34, oneMinus(face.y)).toVar();
  const slope = vec3(oneMinus(share).mul(alongX.y), mix(alongX.z, alongZ.z, share), share.mul(alongZ.y)).mul(depth);
  const bent = normalize(face.sub(slope.mul(steep))).toVar();
  const patch = noise(at.xz.mul(0.09)).mul(0.6).add(noise(vec2(at.x.add(at.z).mul(0.4), at.y.mul(0.9))).mul(0.4)).toVar();
  const blown = smoothstep(bare[0], bare[1], noise(at.xz.mul(0.23).add(61)).mul(0.62).add(noise(at.xz.mul(1.3)).mul(0.28)).add(noise(at.xz.mul(6.1)).mul(0.1))).toVar();
  // Snow holds on ledges and in hollows, and is blown from ribs.
  const lies = blown.mul(-0.5).mul(oneMinus(steep)).add(bent.y.mul(0.72).add(face.y.mul(0.28)).add(patch.sub(0.5).mul(0.5)).sub(relief.sub(0.55).mul(lee)));
  const covered = smoothstep(line, line + soft, lies).max(oneMinus(steep).mul(oneMinus(blown))).mul(smoothstep(0.2, 0.6, snow)).toVar();
  const strata = noise(vec2(at.x.add(at.z).mul(0.05), at.y.mul(bands[0]).add(patch.mul(3)))).mul(0.6).add(noise(vec2(at.x.sub(at.z).mul(0.6), at.y.mul(bands[1]))).mul(0.4));
  const grain = noise(vec2(at.x.add(at.z.mul(0.7)).mul(2.1), at.y.mul(2.7)));
  const color = mix(vec3(...tones[0]), vec3(...tones[1]), smoothstep(0.34, 0.68, strata)).mul(grain.mul(0.7).add(0.62)).mul(smoothstep(0.1, 0.7, relief).mul(0.75).add(0.4));
  // Wind cuts snow into short scales that overlap, finer ones between them near by.
  const near = oneMinus(smoothstep(12, 60, metres));
  const scales = (p: ShaderNode): ShaderNode =>
    crust.map(([along, across, weight], index) => abs(noise(vec2(p.x.mul(along).add(p.y.mul(across * 0.3)), p.y.mul(across).sub(p.x.mul(along * 0.4))).add(index * 7.3)).sub(0.5)).mul(weight)).reduce((sum, part) => sum.add(part));
  const flat = scales(at.xz).toVar();
  const cut = vec2(scales(at.xz.add(vec2(crustStep, 0))).sub(flat), scales(at.xz.add(vec2(0, crustStep))).sub(flat)).div(crustStep).mul(near.mul(0.85).add(0.15));
  const crusted = normalize(mix(face, bent, 0.35).sub(vec3(cut.x, 0, cut.y)));
  return { color, snow: covered, normal: normalize(mix(bent, crusted, covered)) };
}
