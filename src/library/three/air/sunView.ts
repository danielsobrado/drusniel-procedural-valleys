import { MathUtils, Vector3, type Camera } from 'three/webgpu';
import { LOOK_VALUES } from '../looks/values';
import { dot, sqrt, step, type ShaderNode } from '../tsl';

export interface SunView {
  /** Where the sun stands in the picture, from its upper left corner; outside 0..1 it is out of sight. */
  readonly u: number;
  readonly v: number;
  /** Cosine between the view and the sun. */
  readonly ahead: number;
}

const direction = new Vector3();
const place = new Vector3();

export function sunOnScreen(sun: Readonly<Vector3>, camera: Camera): SunView {
  const ahead = -direction.copy(sun).transformDirection(camera.matrixWorldInverse).z;
  if (ahead <= 0) {
    return { u: 0.5, v: 0.5, ahead };
  }
  place.setFromMatrixPosition(camera.matrixWorld).addScaledVector(sun, 1e5).project(camera);
  return { u: place.x * 0.5 + 0.5, v: 0.5 - place.y * 0.5, ahead };
}

/** How strong the rays round the sun are: they end as it leaves the picture, or stands high. */
export function raysOf({ u, v, ahead }: SunView, height: number): number {
  const { margin, facing, lowSun, highSun } = LOOK_VALUES.rays.round;
  const outside = Math.hypot(Math.max(0, -u, u - 1), Math.max(0, -v, v - 1));
  const elevation = MathUtils.radToDeg(Math.asin(MathUtils.clamp(height, -1, 1)));
  return (
    (1 - MathUtils.smoothstep(outside, 0, margin)) *
    MathUtils.smoothstep(ahead, 0, facing) *
    (1 - MathUtils.smoothstep(elevation, lowSun, highSun))
  );
}

/** Metres along a ray where it enters and leaves a sphere; `from` is seen from the sphere's middle. */
export function crossing(from: ShaderNode, along: ShaderNode, radius: ShaderNode): { near: ShaderNode; end: ShaderNode } {
  const middle = dot(from, along).negate().toVar();
  const gap = radius.mul(radius).sub(dot(from, from)).add(middle.mul(middle)).toVar();
  const half = sqrt(gap.max(0)).mul(step(0, gap));
  return { near: middle.sub(half), end: middle.add(half) };
}
