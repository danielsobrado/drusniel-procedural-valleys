import {
  HalfFloatType,
  LinearFilter,
  Matrix4,
  NoBlending,
  NoColorSpace,
  NodeMaterial,
  QuadMesh,
  RenderTarget,
  Vector2,
  Vector3,
  type DirectionalLight,
  type PerspectiveCamera,
  type Texture,
  type WebGPURenderer
} from 'three/webgpu';
import type { VegetationEnvironment } from '../environment';
import { LOOK_VALUES } from '../looks/values';
import { dot, exp, float, Fn, getViewPosition, If, interleavedGradientNoise, Loop, max, mix, oneMinus, pow, screenCoordinate, screenUV, select, smoothstep, step, texture, uniform, vec2, vec3, vec4, type ShaderNode } from '../tsl';
import { lensBlur } from './lensBlur';
import { crossing, raysOf, sunOnScreen } from './sunView';

export interface ShaftSource {
  /** Picture of the scene in linear light, and its depth. */
  readonly picture: Texture;
  readonly depth: Texture;
  /** The sun, whose shadow map the shafts are cut out of. */
  readonly sun: DirectionalLight;
}

/** Share of the picture's sides the shafts are worked out at. */
const SCALE = 0.25;
const SKY_DEPTH = 0.99999;

/**
 * Two kinds of sun rays in three small passes.
 *
 * `woodRays` walks the shadow map between the eye and what it sees, so shafts
 * stand between trees from any side. `sunRays` streaks out from the sun where
 * crowns and hills cover it, as the world builder does; two passes of eight
 * samples do the work of 64. Both share their passes, and neither draws the
 * scene again: they need only its picture and depth.
 */
export class SunShafts {
  /** Strength of all rays, 1 as made. */
  public strength = 1;
  /** Light of the sun that spills over what stands round it, whether or not something covers it. */
  public glow = 0;
  /** 0 lights the whole air of a wood, 1 leaves narrow shafts near the sun with shade between. */
  public contrast = 0;
  /** Blur of the lens before and behind the middle distance. */
  public blur = 0;

  private readonly march: { readonly target: RenderTarget; readonly quad: QuadMesh };
  private readonly spread: readonly { readonly target: RenderTarget; readonly quad: QuadMesh }[];
  private readonly toWorld = uniform(new Matrix4());
  private readonly fromClip = uniform(new Matrix4());
  private readonly eye = uniform(new Vector3());
  private readonly shadowMatrix = uniform(new Matrix4());
  private readonly sunUv = uniform(new Vector2(0.5, 0.5));
  private readonly aspect = uniform(1);
  /** Of the rays through the wood and of those round the sun. */
  private readonly power = uniform(new Vector2());
  private readonly spill = uniform(0);
  private readonly parted = uniform(0);
  private readonly lens = uniform(0);
  private readonly tint = uniform(new Vector3(1, 1, 1));
  private readonly texel = uniform(new Vector2(1, 1));
  private shadowMap: ShaderNode = null;

  public constructor(
    private readonly environment: VegetationEnvironment,
    private readonly source: ShaftSource
  ) {
    const passOf = (name: string): { target: RenderTarget; quad: QuadMesh } => {
      const target = new RenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType, colorSpace: NoColorSpace, minFilter: LinearFilter, magFilter: LinearFilter });
      target.texture.name = name;
      const material = new NodeMaterial();
      Object.assign(material, { name, blending: NoBlending, depthTest: false, depthWrite: false });
      return { target, quad: new QuadMesh(material) };
    };
    this.march = passOf('sun-shafts-march');
    this.spread = [passOf('sun-shafts-across'), passOf('sun-shafts-down')];
    this.materialOf(this.spread[0].quad).fragmentNode = this.spreadNode(this.march.target.texture, vec2(1, 0), 1 / 64);
    this.materialOf(this.spread[1].quad).fragmentNode = this.spreadNode(this.spread[0].target.texture, vec2(0, 1), 1 / 8);
  }

  /** Light to add to a pixel, or to take from it where the air lies in shade, of the picture, before tone mapping. */
  public get light(): ShaderNode {
    return Fn(() => {
      const sum = vec3(0).toVar();
      If(this.power.x.add(this.power.y).greaterThan(0), () => {
        const here = this.distanceAt(screenUV).toVar();
        const rays = texture(this.spread[1].target.texture, screenUV).toVar();
        // At an edge take the neighbour that lies as far away, or rays would halo the trees.
        const best = here.sub(rays.z).abs().toVar();
        for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const other = texture(this.spread[1].target.texture, screenUV.add(this.texel.mul(vec2(x, y)))).toVar();
          const gap = here.sub(other.z).abs().toVar();
          rays.x.assign(select(gap.lessThan(best.mul(0.6)), other.x, rays.x));
          best.assign(select(gap.lessThan(best.mul(0.6)), gap, best));
        }
        const round = screenUV.sub(this.sunUv).mul(vec2(this.aspect, 1)).length().div(LOOK_VALUES.rays.round.near);
        sum.assign(this.tint.mul(rays.x.add(rays.y.mul(this.power.y).mul(mix(float(1), exp(round.mul(round).negate()), this.parted)))));
      });
      If(this.spill.greaterThan(0), () => {
        const off = screenUV.sub(this.sunUv).mul(vec2(this.aspect, 1)).length().div(LOOK_VALUES.sunGlow.radius);
        sum.addAssign(this.tint.mul(this.spill).mul(exp(off.mul(off).negate()).add(exp(off.mul(-1.6)).mul(0.5))));
      });
      return sum;
    })();
  }

  /** The picture of the scene as the lens sees it. */
  public seen(picture: Texture): ShaderNode {
    return lensBlur(picture, { strength: this.lens, aspect: this.aspect, distanceAt: (place) => this.distanceAt(place) });
  }

  /** Whether the last `update` found rays to draw. */
  public get active(): boolean {
    return this.power.value.x + this.power.value.y > 0;
  }

  /** Work the rays out for the picture as it is now. */
  public update(renderer: WebGPURenderer, camera: PerspectiveCamera, width: number, height: number): void {
    const { features, sunDirection, haze } = this.environment;
    const { sun } = this.source;
    const map = sun.shadow.map?.depthTexture ?? null;
    const view = sunOnScreen(sunDirection.value, camera);
    const { wood, round } = LOOK_VALUES.rays;
    const woodPower = features.has('woodRays') && map !== null && sun.castShadow ? this.strength * wood.strength * (wood.clearAir + haze.value) : 0;
    const roundPower = features.has('sunRays') ? this.strength * round.strength * raysOf(view, sunDirection.value.y) : 0;
    this.power.value.set(woodPower, roundPower);
    this.lens.value = this.blur;
    this.parted.value = this.contrast;
    this.fromClip.value.copy(camera.projectionMatrixInverse);
    this.spill.value = this.glow * LOOK_VALUES.sunGlow.spill * raysOf(view, sunDirection.value.y);
    this.sunUv.value.set(view.u, view.v);
    this.aspect.value = width / height;
    this.tint.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity);
    if (!this.active) {
      return;
    }
    if (map !== null) {
      this.useShadowMap(map);
    }
    this.toWorld.value.copy(camera.matrixWorld);
    this.eye.value.setFromMatrixPosition(camera.matrixWorld);
    this.shadowMatrix.value.copy(sun.shadow.matrix);
    const [columns, rows] = [width, height].map((side) => Math.max(1, Math.round(side * SCALE)));
    this.texel.value.set(1 / columns, 1 / rows);
    const before = renderer.getRenderTarget();
    for (const { target, quad } of [this.march, ...this.spread]) {
      target.setSize(columns, rows);
      renderer.setRenderTarget(target);
      quad.render(renderer);
    }
    renderer.setRenderTarget(before);
  }

  public dispose(): void {
    for (const { target, quad } of [this.march, ...this.spread]) {
      target.dispose();
      this.materialOf(quad).dispose();
    }
  }

  private materialOf(quad: QuadMesh): NodeMaterial {
    return quad.material as NodeMaterial;
  }

  /** The shadow map comes with the first shadow, and anew whenever its size changes. */
  private useShadowMap(map: Texture): void {
    if (this.shadowMap === null) {
      this.shadowMap = texture(map);
      const material = this.materialOf(this.march.quad);
      material.fragmentNode = this.marchNode(this.shadowMap);
      material.needsUpdate = true;
    }
    this.shadowMap.value = map;
  }

  private viewAt(place: ShaderNode): ShaderNode {
    return getViewPosition(place, texture(this.source.depth, place).r, this.fromClip);
  }

  private distanceAt(place: ShaderNode): ShaderNode {
    return this.viewAt(place).length().min(4000);
  }

  /** x: light on the way through the wood; y: sky that shines round the sun; z: metres to what is seen. */
  private marchNode(map: ShaderNode): ShaderNode {
    const { sunDirection, shadowArea } = this.environment;
    const { steps, height, forward, sideways, reach: far, even: plain, narrow } = LOOK_VALUES.rays.wood;
    const { radius } = LOOK_VALUES.rays.round;
    return Fn(() => {
      const seen = this.toWorld.mul(vec4(this.viewAt(screenUV), 1)).xyz.sub(this.eye).toVar();
      const distance = seen.length().min(4000).toVar();
      const along = seen.normalize().toVar();
      const even = mix(float(plain), float(narrow.even), this.parted).toVar();
      const wood = float(0).toVar();
      If(this.power.x.greaterThan(0), () => {
        // Only the part of the way that the shadow map knows is walked.
        const { near, end } = crossing(this.eye.sub(shadowArea.xyz), along, shadowArea.w.mul(1.15));
        const from = near.max(0).toVar();
        const to = end.min(distance).min(far).toVar();
        If(to.greaterThan(from), () => {
          const stride = to.sub(from).div(steps).toVar();
          const way = from.add(stride.mul(interleavedGradientNoise(screenCoordinate.xy))).toVar();
          const air = float(0).toVar();
          Loop(steps, () => {
            const place = this.eye.add(along.mul(way)).toVar();
            const spot = this.shadowMatrix.mul(vec4(place, 1)).toVar();
            const at = vec3(spot.x, oneMinus(spot.y), spot.z).toVar();
            const inside = step(at.sub(0.5).abs().x.max(at.sub(0.5).abs().y), 0.5);
            // Rays fade out towards the edge of what the map knows.
            const edge = oneMinus(smoothstep(shadowArea.w.mul(0.7), shadowArea.w.mul(1.1), place.sub(shadowArea.xyz).length()));
            const thin = exp(max(place.y.sub(shadowArea.y), 0).div(-height));
            // Evenly lit air is haze, which the picture has; what stands out from it is a shaft or the shade between two.
            const lit = mix(even, map.sample(at.xy).compare(at.z).r, inside.mul(edge));
            wood.addAssign(lit.sub(even).mul(thin).mul(stride));
            air.addAssign(thin.mul(stride));
            way.addAssign(stride);
          });
          const towards = dot(along, sunDirection).toVar();
          // Air throws most light onward: rays are bright against the sun and faint beside it.
          const phase = pow(towards.mul(0.5).add(0.5), mix(float(forward), float(narrow.forward), this.parted)).add(sideways);
          // A way that is lit all along is plain haze; shafts need shade beside them.
          const open = wood.div(air.mul(oneMinus(even)).max(1e-4)).clamp(0, 1);
          const gain = wood.mul(this.power.x).mul(oneMinus(smoothstep(0.35, 0.95, open).mul(0.88)));
          // The sky has its own haze already.
          wood.assign(gain.div(gain.abs().add(1)).mul(phase).mul(mix(float(1), float(0.3), step(3900, distance))));
        });
      });
      const off = screenUV.sub(this.sunUv).mul(vec2(this.aspect, 1)).length();
      const close = oneMinus(off.div(radius)).max(0);
      const sky = float(0).toVar();
      If(this.power.y.greaterThan(0).and(close.greaterThan(0)), () => {
        for (const [x, y] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
          sky.addAssign(step(SKY_DEPTH, texture(this.source.depth, screenUV.add(this.texel.mul(vec2(x, y)))).r));
        }
        // Clouds before the sun dim its rays: the picture of the sky knows them already.
        const bright = dot(texture(this.source.picture, screenUV).rgb, vec3(0.3, 0.59, 0.11)).min(1.4);
        sky.mulAssign(close.mul(close).mul(bright).mul(0.25));
      });
      return vec4(wood, sky, distance, 1);
    })();
  }

  /** Smooths the walk's grain along one side of the picture, and draws the rays round the sun out by `share` of their way. */
  private spreadNode(from: Texture, side: ShaderNode, share: number): ShaderNode {
    const { decay } = LOOK_VALUES.rays.round;
    return Fn(() => {
      const here = texture(from, screenUV).toVar();
      const wood = here.x.mul(2).toVar();
      const weight = float(2).toVar();
      for (const offset of [-3, -2, -1, 1, 2, 3]) {
        const other = texture(from, screenUV.add(this.texel.mul(side).mul(offset))).toVar();
        const same = oneMinus(other.z.sub(here.z).abs().div(here.z.mul(0.12).add(0.5))).max(0);
        wood.addAssign(other.x.mul(same));
        weight.addAssign(same);
      }
      const round = float(0).toVar();
      If(this.power.y.greaterThan(0), () => {
        const away = this.sunUv.sub(screenUV).mul(share);
        let total = 0;
        for (let index = 0; index < 8; index += 1) {
          const kept = share > 0.1 ? decay ** index : 1;
          const at = screenUV.add(away.mul(index)).toVar();
          const inside = step(at.sub(0.5).abs().x.max(at.sub(0.5).abs().y), 0.5);
          round.addAssign(texture(from, at).y.mul(inside).mul(kept));
          total += kept;
        }
        round.divAssign(total);
      });
      return vec4(wood.div(weight), round, here.z, 1);
    })();
  }
}

/** A quad of the picture with the rays laid over it. */
export const withShafts = (picture: Texture, shafts: SunShafts): ShaderNode => {
  const seen = shafts.seen(picture).toVar();
  return vec4(seen.add(shafts.light).max(seen.mul(0.85)), 1);
};
