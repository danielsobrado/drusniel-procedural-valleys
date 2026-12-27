import { MeshStandardNodeMaterial } from 'three/webgpu';
import type { VegetationEnvironment } from './environment';
import { isDrawn, tintLevel } from './levels';
import { soilOf } from './looks/feet';
import { applyShadowLooks } from './looks/shadows';
import { snowCover } from './looks/snow';
import { followSlope } from './looks/feet';
import { instanceSeed } from './plantMotion';
import { attribute, dFdx, dFdy, cross, float, mix, normalize, normalView, normalWorldGeometry, oneMinus, positionGeometry, positionLocal, positionView, smoothstep, vec2, vec3, type ShaderNode } from './tsl';

/** Stones: their colours and moss come with the mesh; grain, cracks and lichen are laid on here. */
export function createStoneMaterial(environment: VegetationEnvironment): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
  material.name = 'stone';
  const { noise } = environment;
  const seed = instanceSeed();
  const p = positionGeometry;
  // Slanted planes instead of three projections: no face of a stone lies along both of them for long.
  const across = vec2(p.x.add(p.y.mul(0.83)), p.z.sub(p.y.mul(0.71)));
  const grain = noise(across.mul(23)).mul(0.55).add(noise(across.mul(61)).mul(0.45)).toVar();
  const broad = noise(across.mul(4.6).add(seed.y.mul(31))).toVar();
  const own = attribute('color', 'vec3');
  const green = smoothstep(0.005, 0.03, own.y.sub(own.x)).toVar();
  const crack = smoothstep(0.035, 0, noise(across.mul(3.1).add(3.7)).sub(0.5).abs()).mul(oneMinus(green));
  const lichen = smoothstep(0.62, 0.68, noise(across.mul(9.3).add(17))).mul(smoothstep(0.5, 0.62, broad)).mul(oneMinus(green));
  const tone = grain.mul(0.75).add(0.62).mul(broad.mul(0.5).add(0.75)).mul(oneMinus(crack.mul(0.45)));
  const stone = mix(own.mul(tone).mul(mix(vec3(0.94, 0.97, 1.03), vec3(1.08, 1.0, 0.88), seed.y)), vec3(0.3, 0.31, 0.22), lichen.mul(0.55));
  material.positionNode = followSlope(environment, positionLocal);
  material.maskNode = isDrawn(seed.z);
  // The grain as relief, from how it changes from pixel to pixel.
  const height = grain.mul(0.012).add(broad.mul(0.02));
  const [dx, dy] = [dFdx(positionView), dFdy(positionView)];
  const [r1, r2] = [cross(dy, normalView), cross(normalView, dx)];
  const area = dx.dot(r1).toVar();
  const slope = area.sign().mul(dFdx(height).mul(r1).add(dFdy(height).mul(r2)));
  const near = oneMinus(smoothstep(9, 22, positionView.length()));
  material.normalNode = mix(normalView, normalize(area.abs().mul(normalView).sub(slope)), near);
  environment.features.shade(material, () => {
    const cover = snowCover(environment, normalWorldGeometry.y, grain, 0.14, 0.62);
    const soil = oneMinus(smoothstep(0, 0.16, p.y.add(grain.mul(0.1)))).mul(0.5);
    const rooted: ShaderNode = mix(stone, soilOf(environment).mul(0.8), soil);
    material.colorNode = tintLevel(environment, mix(rooted, environment.snowColor, cover), seed.w);
    // Damp stones in a cavern catch more of its light than soil does.
    material.emissiveNode = environment.glowOn(rooted.mul(broad.mul(1.1).add(0.65)));
    material.roughnessNode = mix(float(0.92), float(0.5), environment.wet);
    applyShadowLooks(material, environment, false);
  });
  return material;
}
