import { BackSide, Color, Mesh, MeshBasicNodeMaterial, SphereGeometry, Vector3 } from 'three/webgpu';
import type { VegetationEnvironment } from '../environment';
import { heapedClouds } from './heapedClouds';
import { tornClouds } from './tornClouds';
import { northernLights, starlight } from './northernSky';
import { mix, oneMinus, positionWorldDirection, pow, smoothstep, uniform, vec2, type ShaderNode } from '../tsl';

export interface SkyColors {
  readonly zenith: string;
  readonly horizon: string;
  readonly glow: string;
  /** What clouds are lit by; white when left out. */
  readonly cloud?: string;
  /** Colour of the air, and how much of it stands as a bank before the horizon, 0..1. */
  readonly air?: string;
  readonly bank?: number;
  /** Light of the sun's own disc; 0 where it stands for moonlight or northern lights. */
  readonly disc?: number;
  /** Light the air throws round the sun, white-hot in its middle; none when left out. */
  readonly halo?: number;
  /** 0 lets clouds drift apart as they like, 1 closes them to a dark torn deck above a pale break over the horizon. */
  readonly deck?: number;
  /** Heaped fair-weather clouds with flat bases, 0 for none. */
  readonly cumulus?: number;
  /** Storm cloud torn into streaks that run towards the light, 0 for none, and the hue its thin parts take. */
  readonly torn?: number;
  readonly blush?: string;
}

/** Steps through a curtain of northern light. */
const AURORA_STEPS = 22;

/** Sky, sun and clouds from a few colours; no picture is loaded. */
export class SkyDome {
  public readonly mesh: Mesh;

  private readonly zenith = uniform(new Color());
  private readonly horizon = uniform(new Color());
  private readonly glow = uniform(new Color());
  private readonly cloud = uniform(new Color('#ffffff'));
  private readonly sun = uniform(new Vector3(0, 1, 0));
  private readonly clouds = uniform(0.4);
  private readonly air = uniform(new Color());
  private readonly bank = uniform(0);
  private readonly disc = uniform(1);
  private readonly halo = uniform(0);
  private readonly deck = uniform(0);
  private readonly cumulus = uniform(0);
  private readonly torn = uniform(0);
  private readonly blush = uniform(new Color());
  private readonly drift: ShaderNode = uniform(0);

  public constructor(environment: VegetationEnvironment) {
    const { features, noise } = environment;
    const direction = positionWorldDirection.toVar();
    const up = direction.y;
    const base = mix(this.horizon, this.zenith, pow(up.clamp(), 0.52));
    const towards = direction.dot(this.sun).clamp().toVar();
    const halo = pow(towards, 6).mul(0.28).add(pow(towards, 90).mul(0.55).mul(this.disc.mul(0.85).add(0.15))).add(pow(towards, 70).mul(this.halo));
    const disc = smoothstep(0.99955, 0.99975, towards).mul(this.disc).mul(9);
    const plane = direction.xz.div(up.max(0.03).add(0.12)).mul(1.15).add(vec2(this.drift, this.drift.mul(0.35))).toVar();
    const heap = (at: ShaderNode): ShaderNode => noise(at).mul(0.52).add(noise(at.mul(2.3).add(5.1)).mul(0.27));
    const large = heap(plane).toVar();
    const shape = large.add(noise(plane.mul(5.2).add(9.7)).mul(0.14)).add(noise(plane.mul(11.7).add(2.3)).mul(0.07)).toVar();
    const edge = oneMinus(this.clouds).mul(0.4).add(0.34).toVar();
    const loose = smoothstep(edge, edge.add(0.11), shape).mul(smoothstep(0.01, 0.12, up));
    // The rim of the deck hangs down in rags.
    const under = up.add(shape.sub(0.5).mul(0.34)).toVar();
    const cover = mix(loose, smoothstep(0.1, 0.17, under), this.deck);
    // How much cloud stands between here and the sun: thin edges shine, thick undersides are grey.
    const sunward = this.sun.xz.div(this.sun.xz.length().max(0.05)).mul(0.16);
    const lit = smoothstep(-0.09, 0.1, large.sub(heap(plane.add(sunward)))).mul(oneMinus(smoothstep(edge.add(0.08), edge.add(0.3), shape).mul(0.45)));
    const cloud = mix(mix(this.horizon, this.zenith, 0.38).mul(0.78), mix(this.horizon, this.cloud, 0.6).mul(1.12), lit).add(this.glow.mul(pow(towards, 5)).mul(0.5)).mul(oneMinus(smoothstep(0.1, 0.42, under).mul(this.deck).mul(0.62)));
    const night = northernLights(environment, direction, AURORA_STEPS).add(starlight(environment, direction));
    const clear = base.add(this.glow.mul(halo.add(disc))).add(night);
    const material = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, fog: false });
    const veiled = mix(clear, cloud, cover.mul(0.94));
    const heaped = heapedClouds(direction, { sun: this.sun, amount: this.cumulus, drift: this.drift, horizon: this.horizon, zenith: this.zenith, light: this.cloud });
    const streaks = tornClouds(environment, { direction, sun: this.sun, amount: this.torn, drift: this.drift, zenith: this.zenith, horizon: this.horizon, glow: this.glow, blush: this.blush });
    // Fog hides the horizon of the sky as it hides the far land, so no line parts them.
    const fogged = oneMinus(smoothstep(-0.02, 0.24, up)).mul(this.bank);
    material.colorNode = mix(mix(mix(veiled, heaped.xyz, heaped.w), streaks.xyz, streaks.w), this.air, fogged);
    features.shade(material, () => undefined);
    this.mesh = new Mesh(new SphereGeometry(900, 48, 24), material);
    this.mesh.name = 'sky';
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
  }

  public configure({ zenith, horizon, glow, cloud = '#ffffff', air = horizon, bank = 0, disc = 1, halo = 0, deck = 0, cumulus = 0, torn = 0, blush = horizon }: SkyColors, sun: Vector3, clouds: number): void {
    this.zenith.value.set(zenith);
    this.horizon.value.set(horizon);
    this.glow.value.set(glow);
    this.cloud.value.set(cloud);
    this.air.value.set(air);
    this.bank.value = bank;
    this.disc.value = disc;
    this.halo.value = halo;
    this.deck.value = deck;
    this.cumulus.value = cumulus;
    this.torn.value = torn;
    this.blush.value.set(blush);
    this.sun.value.copy(sun);
    this.clouds.value = clouds;
  }

  public update(center: Vector3, seconds: number): void {
    this.mesh.position.copy(center);
    this.drift.value += seconds * 0.004;
  }
}
