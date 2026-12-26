import type { VegetationEnvironment } from './environment';
import { followSlope } from './looks/feet';
import { attribute, float, modelWorldMatrix, positionLocal, sin, vec3, vec4, type ShaderNode } from './tsl';

const TAU = Math.PI * 2;

/**
 * Name of the four numbers of each plant: a phase and a tint, both 0..1, how far
 * it has faded in (see `isDrawn`), and its level of detail.
 */
export const INSTANCE_SEED = 'instanceSeed';

export const instanceSeed = (): ShaderNode => attribute(INSTANCE_SEED, 'vec4');

/** How far a plant leans now, as a share of its bend. */
export function leanOf(environment: VegetationEnvironment, force: ShaderNode, own: ShaderNode): ShaderNode {
  return force.mul(sin(environment.time.mul(1.15).add(own.mul(TAU))).mul(0.16).add(0.84));
}

export interface MotionScale {
  /** Metres the top leans in a fresh breeze. */
  readonly bend: ShaderNode;
  /** Metres a twig swings. */
  readonly swing: ShaderNode;
  /** Metres a leaf trembles. */
  readonly flutter: ShaderNode;
}

/**
 * Where a vertex stands in the wind. It starts from `positionLocal`, which already
 * includes the instance's own place, and reads the mesh's `motion` attribute.
 */
export const swayingPosition = (environment: VegetationEnvironment, scale: MotionScale): ShaderNode => followSlope(environment, inWind(environment, scale));

function inWind(environment: VegetationEnvironment, { bend, swing, flutter }: MotionScale): ShaderNode {
  const motion = attribute('motion', 'vec4');
  const own = instanceSeed().x;
  const { time, windDirection: direction } = environment;
  const world = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz;
  const { force, gust } = environment.windAt(world.xz);
  // Leaning downwind, then rocking back between gusts.
  const lean = leanOf(environment, force, own).mul(motion.x).mul(bend);
  const phase = motion.z.add(own).mul(TAU);
  const rock = sin(time.mul(2.1).add(phase)).add(sin(time.mul(3.7).add(phase.mul(2.3))).mul(0.4)).mul(force).mul(motion.y).mul(swing);
  const tremble = sin(time.mul(8.5).add(phase.mul(7)).add(world.y.mul(3)))
    .mul(gust.mul(0.8).add(0.35))
    .mul(force)
    .mul(motion.w)
    .mul(flutter);
  return positionLocal.add(
    vec3(
      direction.x.mul(lean).sub(direction.y.mul(rock).mul(0.5)),
      rock.mul(0.6).add(tremble).sub(lean.mul(lean).mul(float(0.06))),
      direction.y.mul(lean).add(direction.x.mul(rock).mul(0.5))
    )
  );
}
