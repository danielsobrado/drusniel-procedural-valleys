import { normalize, sub, type Point, type Vec3 } from '../core/math';

/** A smooth line through waypoints, followed by a share of its length in steps. */
export interface Path {
  at(t: number): Vec3;
  heading(t: number): Vec3;
}

export function curve(points: readonly Point[]): Path {
  const last = points.length - 1;
  const at = (t: number): Vec3 => {
    const step = Math.min(last - 1, Math.max(0, Math.floor(t * last)));
    const s = t * last - step;
    const [a, b, c, d] = [points[Math.max(0, step - 1)], points[step], points[step + 1], points[Math.min(last, step + 2)]];
    const axis = (k: number): number =>
      0.5 * (2 * b[k] + (c[k] - a[k]) * s + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * s * s + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * s ** 3);
    return [axis(0), axis(1), axis(2)];
  };
  return { at, heading: (t) => normalize(sub(at(Math.min(1, t + 0.01)), at(Math.max(0, t - 0.01)))) };
}

/** A value along the waypoints, straight from one to the next. */
export function along(values: readonly number[], t: number): number {
  const place = Math.min(1, Math.max(0, t)) * (values.length - 1);
  const step = Math.min(values.length - 2, Math.floor(place));
  return values[step] + (values[step + 1] - values[step]) * (place - step);
}
