import { AdditiveBlending, BufferAttribute, Color, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import { smoothstep as ease } from '../../core/math';
import { gradientNoise } from '../../core/noise';
import { createRandom } from '../../core/random';
import { roofHeight } from '../../valley/roof';
import type { ValleyRecipe } from '../../valley/ValleyRecipe';
import type { VegetationEnvironment } from './environment';
import type { Glower } from './GlowMap';
import { LOOK_VALUES } from './looks/values';
import { attribute, cameraPosition, cross, exp, float, fract, length, mix, normalize, oneMinus, positionGeometry, positionWorld, sin, smoothstep, varying, vec3, type ShaderNode } from './tsl';

/** Caps smaller than this throw no halo of their own, and the most halos there are. */
const HALO = { least: 0.9, most: 150, wide: 2.6 } as const;

/** What large lights on the roof lean to. */
const PALE = new Color('#cfeaff');

function squares(count: number, attributes: Readonly<Record<string, Float32Array>>): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(Float32Array.of(-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, values] of Object.entries(attributes)) {
    geometry.setAttribute(name, new InstancedBufferAttribute(values, 4));
  }
  geometry.instanceCount = count;
  return geometry;
}

/** A corner of a square that turns to the eye, or of an upright one that is `tall` times as high as wide. */
function facing(middle: ShaderNode, size: ShaderNode, tall: ShaderNode = float(1)): ShaderNode {
  const towards = normalize(cameraPosition.sub(middle)).toVar();
  const right = normalize(cross(vec3(0, 1, 0), towards)).toVar();
  return middle.add(right.mul(positionGeometry.x.mul(size))).add(cross(towards, right).mul(positionGeometry.y.mul(size).mul(tall)));
}

function shining(name: string, position: ShaderNode, color: ShaderNode): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false });
  material.name = name;
  material.positionNode = position;
  material.colorNode = color;
  return material;
}

/** Light in the mist round large caps, and small fungi on the rock above, as soft round lights in one draw. */
function halos(environment: VegetationEnvironment, recipe: ValleyRecipe, glowers: readonly Glower[]): Mesh {
  const { count: lights, field, from, hang, size, long, large: largeShare, wide } = LOOK_VALUES.roofLights;
  const large = glowers.filter(({ radius }) => radius > HALO.least).sort((a, b) => b.radius - a.radius).slice(0, HALO.most);
  const spots: number[] = [];
  const tones: number[] = [];
  large.forEach(({ x, y, z, radius, color }) => {
    spots.push(x, y, z, radius * HALO.wide);
    tones.push(color.r, color.g, color.b, 0);
  });
  if ((recipe.land.roof ?? 0) > 0) {
    const random = createRandom(recipe.seed + 5);
    const colors = [...new Map(large.map(({ color }) => [color.getHex(), color])).values()];
    const span = [recipe.land.size, recipe.land.length ?? recipe.land.size];
    for (let attempt = 0, left = lights; attempt < lights * 8 && left > 0 && colors.length > 0; attempt += 1) {
      const [x, z] = [(random() - 0.5) * span[0], (random() - 0.5) * span[1]];
      if (random() > ease(...from, gradientNoise(x / field + recipe.seed, z / field)) + 0.04) {
        continue;
      }
      left -= 1;
      const grand = random() < largeShare;
      const [least, most] = grand ? wide : size;
      const color = (colors[Math.floor(random() ** 2.4 * colors.length)] ?? new Color()).clone().lerp(PALE, grand ? 0.7 : 0.25 * random()).multiplyScalar(0.35 + 0.9 * random() ** 2);
      spots.push(x, roofHeight(recipe, x, z) - 0.5 - random() ** 1.6 * hang, z, least + (most - least) * random() ** 2);
      tones.push(color.r, color.g, color.b, 1);
    }
  }
  const spot = attribute('spot', 'vec4');
  const tone = varying(attribute('tone', 'vec4'));
  const ball = varying(positionGeometry.xy);
  const soft = exp(ball.dot(ball).mul(-3.6)).sub(0.027).max(0);
  const core = exp(ball.dot(ball).mul(-9));
  const metres = positionWorld.sub(cameraPosition).length();
  const thin = exp(metres.div(-60)).mul(smoothstep(1, 7, metres));
  const strength = mix(soft.mul(LOOK_VALUES.glow.halo), core.mul(2.6).mul(environment.glints), tone.w).mul(thin).mul(environment.glow);
  const count = spots.length / 4;
  const mesh = new Mesh(squares(count, { spot: Float32Array.from(spots), tone: Float32Array.from(tones) }), shining('fungus-halos', facing(spot.xyz, spot.w.max(spot.xyz.sub(cameraPosition).length().mul(LOOK_VALUES.roofLights.least).mul(tone.w)), tone.w.mul(long - 1).add(1)), tone.rgb.mul(strength)));
  mesh.visible = count > 0;
  return mesh;
}

/** Motes that drift about the eye and take the light of what glows near them. */
function motes(environment: VegetationEnvironment, seed: number): Mesh {
  const { count, box, size, pace } = LOOK_VALUES.spores;
  const { time, spores, skyHorizon, windDirection } = environment;
  const random = createRandom(seed + 9);
  const seat = attribute('seat', 'vec4');
  const room = vec3(...box);
  const passed = time.mul(pace);
  const drift = vec3(windDirection.x.mul(passed).add(sin(time.mul(0.31).add(seat.w.mul(40))).mul(0.5)), sin(time.mul(0.23).add(seat.x.mul(50))).mul(0.4).add(passed.mul(0.12)), windDirection.y.mul(passed).add(sin(time.mul(0.27).add(seat.y.mul(60))).mul(0.5)));
  const middle = cameraPosition.add(fract(seat.xyz.add(drift.sub(cameraPosition).div(room))).sub(0.5).mul(room)).toVar();
  const away = length(middle.sub(cameraPosition)).toVar();
  const lit = varying(environment.glowAt(middle).mul(1.6).add(skyHorizon.mul(1.2)).mul(smoothstep(0.8, 2.2, away).mul(oneMinus(smoothstep(box[0] * 0.32, box[0] * 0.5, away)))).mul(spores).mul(sin(time.mul(seat.w.add(0.4)).add(seat.z.mul(30))).mul(0.35).add(0.65)));
  const ball = varying(positionGeometry.xy);
  const round = exp(ball.dot(ball).mul(-5));
  return new Mesh(squares(count, { seat: Float32Array.from({ length: count * 4 }, random) }), shining('motes', facing(middle, float(size).mul(seat.w.mul(0.9).add(0.45)).mul(away.mul(0.07).add(0.7))), lit.mul(round)));
}

/** Lights without a body: halos in the mist, lights on a cavern's roof and drifting motes. What a scene has none of is not drawn. */
export class GlowSprites {
  public readonly object = new Group();
  private readonly motes: Mesh;
  private readonly meshes: readonly Mesh[];

  public constructor(private readonly environment: VegetationEnvironment, recipe: ValleyRecipe, glowers: readonly Glower[]) {
    this.object.name = 'glow-sprites';
    this.motes = motes(environment, recipe.seed);
    this.meshes = [halos(environment, recipe, glowers), this.motes];
    this.meshes.forEach((mesh) => {
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
    });
    this.object.add(...this.meshes);
    this.update();
  }

  public update(): void {
    this.motes.visible = this.environment.spores.value > 0;
  }

  public dispose(): void {
    this.meshes.forEach((mesh) => {
      mesh.geometry.dispose();
      (mesh.material as MeshBasicNodeMaterial).dispose();
    });
  }
}
