import { cross, floor, max, min, normalize, oneMinus, select, sqrt, vec2, vec3, type ShaderNode } from '../tsl';

/** Share of a frame the tree fills; the rest keeps neighbours apart in the smaller pictures. */
export const FRAME_FILL = 0.95;

/** Upright cylinder round a tree, which every frame fits. */
export interface TreeBounds {
  readonly middle: ShaderNode;
  readonly radius: ShaderNode;
  readonly half: ShaderNode;
}

export interface FrameAxes {
  readonly right: ShaderNode;
  readonly up: ShaderNode;
}

/**
 * Directions a tree is pictured from: a square folded over the upper half of a
 * sphere, so its border is the horizon and its middle the sky.
 */
export function frameDirection(cell: ShaderNode, views: ShaderNode): ShaderNode {
  const place = cell.div(views.sub(1)).mul(2).sub(1);
  const x = place.x.add(place.y).mul(0.5);
  const z = place.x.sub(place.y).mul(0.5);
  return normalize(vec3(x, max(oneMinus(x.abs()).sub(z.abs()), 0), z));
}

/** Place on that square, 0..views - 1, of a direction. */
export function framePlace(direction: ShaderNode, views: ShaderNode): ShaderNode {
  const reach = direction.x.abs().add(direction.y).add(direction.z.abs());
  const x = direction.x.div(reach);
  const z = direction.z.div(reach);
  return vec2(x.add(z), x.sub(z)).mul(0.5).add(0.5).clamp().mul(views.sub(1));
}

export function frameAxes(direction: ShaderNode): FrameAxes {
  const right = normalize(vec3(direction.z.add(1e-5), 0, direction.x.negate())).toVar();
  return { right, up: cross(direction, right).toVar() };
}

/** Half the height the cylinder covers when seen from a direction. */
export function frameHeight({ radius, half }: TreeBounds, direction: ShaderNode): ShaderNode {
  return half.mul(sqrt(max(oneMinus(direction.y.mul(direction.y)), 0))).add(radius.mul(direction.y));
}

/** The three frames round a place and how much each counts. */
export function nearestFrames(place: ShaderNode, views: ShaderNode): { readonly cells: readonly ShaderNode[]; readonly weights: ShaderNode } {
  const base = min(floor(place), views.sub(2)).toVar();
  const part = place.sub(base).toVar();
  const lower = part.x.greaterThan(part.y);
  const [high, low] = [max(part.x, part.y), min(part.x, part.y)];
  return {
    cells: [base, base.add(select(lower, vec2(1, 0), vec2(0, 1))), base.add(1)],
    weights: vec3(oneMinus(high), high.sub(low), low)
  };
}

