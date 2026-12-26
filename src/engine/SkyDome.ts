import { BackSide, Color, Mesh, MeshBasicNodeMaterial, SphereGeometry, Vector3 } from 'three/webgpu';
import type { VegetationEnvironment } from '../library/three/environment';
import { mix, oneMinus, positionWorldDirection, pow, smoothstep, uniform, vec2, type ShaderNode } from '../library/three/tsl';

export interface SkyColors {
  readonly zenith: string;
  readonly horizon: string;
  readonly glow: string;
  /** What clouds are lit by; white when left out. */
  readonly cloud?: string;
}

/** Sky, sun and clouds from a few colours; no picture is loaded. */
export class SkyDome {
  public readonly mesh: Mesh;

  private readonly zenith = uniform(new Color());
  private readonly horizon = uniform(new Color());
  private readonly glow = uniform(new Color());
  private readonly cloud = uniform(new Color('#ffffff'));
  private readonly sun = uniform(new Vector3(0, 1, 0));
  private readonly clouds = uniform(0.4);
  private readonly drift: ShaderNode = uniform(0);

  public constructor({ features, noise }: VegetationEnvironment) {
    const direction = positionWorldDirection.toVar();
    const up = direction.y;
    const base = mix(this.horizon, this.zenith, pow(up.clamp(), 0.52));
    const towards = direction.dot(this.sun).clamp().toVar();
    const halo = pow(towards, 6).mul(0.28).add(pow(towards, 90).mul(0.55));
    const disc = smoothstep(0.99955, 0.99975, towards).mul(9);
    const plane = direction.xz.div(up.max(0.03).add(0.12)).mul(1.15).add(vec2(this.drift, this.drift.mul(0.35))).toVar();
    const shape = noise(plane).mul(0.52).add(noise(plane.mul(2.3).add(5.1)).mul(0.28)).add(noise(plane.mul(5.2).add(9.7)).mul(0.14)).add(noise(plane.mul(11)).mul(0.06)).toVar();
    const cover = smoothstep(oneMinus(this.clouds).mul(0.62).add(0.12), oneMinus(this.clouds).mul(0.62).add(0.4), shape).mul(smoothstep(0.02, 0.2, up));
    const cloud = mix(this.horizon.mul(1.12), this.cloud, 0.55).mul(oneMinus(shape.mul(0.34))).add(this.glow.mul(pow(towards, 5)).mul(0.5));
    const clear = base.add(this.glow.mul(halo.add(disc)));
    const material = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, fog: false });
    material.colorNode = mix(clear, cloud, cover.mul(0.88));
    features.shade(material, () => undefined);
    this.mesh = new Mesh(new SphereGeometry(900, 48, 24), material);
    this.mesh.name = 'sky';
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
  }

  public configure({ zenith, horizon, glow, cloud = '#ffffff' }: SkyColors, sun: Vector3, clouds: number): void {
    this.zenith.value.set(zenith);
    this.horizon.value.set(horizon);
    this.glow.value.set(glow);
    this.cloud.value.set(cloud);
    this.sun.value.copy(sun);
    this.clouds.value = clouds;
  }

  public update(center: Vector3, seconds: number): void {
    this.mesh.position.copy(center);
    this.drift.value += seconds * 0.004;
  }
}
