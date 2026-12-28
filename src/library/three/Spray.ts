import { BufferAttribute, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, type BufferGeometry } from 'three/webgpu';
import { createRandom } from '../../core/random';
import type { ValleyTerrain } from '../../valley/ValleyTerrain';
import type { VegetationEnvironment } from './environment';
import { LOOK_VALUES } from './looks/values';
import { attribute, cameraPosition, cross, float, fract, length, mix, normalize, oneMinus, positionGeometry, sin, smoothstep, vec2, vec3, varying, type ShaderNode } from './tsl';

/** Upright squares from -0.5 to 0.5, with four numbers of its own for each. */
function squares(seats: Float32Array): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(Float32Array.of(-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('seat', new InstancedBufferAttribute(seats, 4));
  geometry.instanceCount = seats.length / 4;
  return geometry;
}

const seat = (): ShaderNode => attribute('seat', 'vec4');

function material(name: string, position: ShaderNode, color: ShaderNode, opacity: ShaderNode): MeshBasicNodeMaterial {
  const made = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  made.name = name;
  made.positionNode = position;
  made.colorNode = color;
  made.opacityNode = opacity;
  return made;
}

/** Drops in a box that goes with the eye; each comes back on the other side when the wind has carried it out. */
function drops({ time, windDirection, windStrength, skyHorizon, water }: VegetationEnvironment, seed: number): Mesh {
  const { drops: count, box, streak, pace, fall, faint } = LOOK_VALUES.spray;
  const random = createRandom(seed);
  const size = vec3(...box);
  const course = vec3(windDirection.x, float(-fall), windDirection.y);
  const own = seat();
  const flown = course.mul(time.mul(pace).mul(windStrength.mul(0.5).add(0.5)).mul(own.w.mul(0.5).add(0.75)));
  const middle = fract(own.xyz.add(flown.sub(cameraPosition).div(size))).sub(0.5).mul(size).toVar();
  const side = normalize(cross(course, middle));
  const place = cameraPosition.add(middle).add(normalize(course).mul(positionGeometry.x.mul(streak[0]))).add(side.mul(positionGeometry.y.mul(length(middle).mul(0.12).add(0.6)).mul(streak[1])));
  const far = length(middle);
  const shown = varying(smoothstep(2, 5, far).mul(oneMinus(smoothstep(box[0] * 0.3, box[0] * 0.5, far))));
  const ends = smoothstep(0, 0.5, oneMinus(varying(positionGeometry.x).abs().mul(2)));
  return new Mesh(squares(Float32Array.from({ length: count * 4 }, random)), material('sea-drops', place, skyHorizon.mul(1.9), ends.mul(shown).mul(water.spray).mul(faint)));
}

/** Clouds of spray that rise where the swell meets the shore and drift off on the wind. */
function clouds(environment: VegetationEnvironment, terrain: ValleyTerrain, seed: number): Mesh {
  const { time, windDirection, windStrength, skyHorizon, water, noise } = environment;
  const { clouds: count, cloud, seconds, veil } = LOOK_VALUES.spray;
  const random = createRandom(seed + 1);
  const { size, shore = 0 } = terrain.land;
  const seats = Array.from({ length: count }, () => {
    const x = (random() - 0.5) * size;
    let z = shore + 20;
    while (z > shore - 60 && terrain.offshore(x, z) < 6) {
      z -= 1;
    }
    return [x, z - random() * 14, random(), random()];
  }).flat();
  const own = seat();
  const age = fract(time.div(seconds).mul(own.w.mul(0.5).add(0.75)).add(own.z)).toVar();
  const across = mix(float(cloud[0]), float(cloud[1]), age.mul(0.7).add(own.w.mul(0.3)));
  const drift = windDirection.mul(age.mul(windStrength).mul(5));
  const middle = vec3(own.x.add(drift.x), age.mul(1.6).sub(0.3).add(across.mul(0.12)), own.y.add(drift.y)).toVar();
  const right = normalize(cross(vec3(0, 1, 0), cameraPosition.sub(middle)));
  const place = middle.add(right.mul(positionGeometry.x.mul(across))).add(vec3(0, positionGeometry.y.mul(across).mul(0.3), 0));
  const spot = varying(positionGeometry.xy).toVar();
  const form = varying(vec2(own.z.mul(91), own.w.mul(57))).toVar();
  const torn = noise(spot.mul(vec2(4.5, 2.4)).add(form)).mul(0.65).add(noise(spot.mul(vec2(13, 7)).add(form)).mul(0.35));
  const round = smoothstep(0, 0.75, oneMinus(length(spot.mul(2))));
  const shown = varying(sin(age.mul(Math.PI))).mul(varying(smoothstep(5, 16, length(middle.sub(cameraPosition)))));
  return new Mesh(squares(Float32Array.from(seats)), material('sea-spray', place, skyHorizon.mul(2), smoothstep(0.32, 0.72, torn.mul(round.mul(0.55).add(0.45))).mul(round).mul(shown).mul(water.spray).mul(veil)));
}

/** Spray and rain on the shore of a sea. Nothing of it is drawn while `water.spray` is 0. */
export class Spray {
  public readonly object = new Group();
  private readonly meshes: readonly Mesh[];

  public constructor(private readonly environment: VegetationEnvironment, terrain: ValleyTerrain, seed: number) {
    this.object.name = 'sea-spray';
    this.meshes = [clouds(environment, terrain, seed), drops(environment, seed)];
    this.meshes.forEach((mesh) => {
      mesh.frustumCulled = false;
      mesh.renderOrder = 3;
      environment.features.shade(mesh.material as MeshBasicNodeMaterial, () => undefined);
    });
    this.object.add(...this.meshes);
    this.update();
  }

  /** Fewer drops fall where details reach less far. */
  public setDetail(detail: number): void {
    const { drops: count, sparse } = LOOK_VALUES.spray;
    (this.meshes[1].geometry as InstancedBufferGeometry).instanceCount = Math.round(count * (detail < sparse.below ? sparse.share : 1));
  }

  public update(): void {
    this.object.visible = (this.environment.water.spray.value as number) > 0;
  }

  public dispose(): void {
    this.meshes.forEach(({ geometry, material: made }) => {
      (geometry as BufferGeometry).dispose();
      (made as MeshBasicNodeMaterial).dispose();
    });
  }
}
