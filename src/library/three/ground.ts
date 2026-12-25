import { Color, DataTexture, HalfFloatType, LinearFilter, RGBAFormat, DataUtils, Vector2, Vector4 } from 'three/webgpu';
import type { GroundMap } from '../../valley/GroundMap';
import { float, max, mix, smoothstep, texture, uniform, vec3, type ShaderNode } from './tsl';

/**
 * The ground as the grass sees it. A game with its own terrain implements this
 * with its own nodes; places are world metres on the XZ plane.
 */
export interface GroundNodes {
  height(place: ShaderNode): ShaderNode;
  normal(place: ShaderNode): ShaderNode;
  /** Share of full grass that grows here, 0..1. */
  cover(place: ShaderNode): ShaderNode;
  /** Colour the roots fade into. */
  color(place: ShaderNode): ShaderNode;
}

/** Level ground at one height. */
export function flatGround(height = 0, soil = '#4d4a30', cover: (place: ShaderNode) => ShaderNode = () => float(1)): GroundNodes {
  const color = uniform(new Color(soil));
  return { height: () => float(height), normal: () => vec3(0, 1, 0), cover, color: () => color };
}

export interface MappedGround extends GroundNodes {
  update(map: GroundMap): void;
  dispose(): void;
}

function halfFloatMap(resolution: number, rows: number, values: Float32Array): DataTexture {
  const data = Uint16Array.from(values, (value) => DataUtils.toHalfFloat(value));
  const map = new DataTexture(data, resolution, rows, RGBAFormat, HalfFloatType);
  map.magFilter = LinearFilter;
  map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** Ground read from a height map, such as the one a generated valley carries. */
export function mappedGround(map: GroundMap): MappedGround {
  const frame = uniform(new Vector4());
  const form = halfFloatMap(map.resolution, map.rows, map.form);
  const surface = halfFloatMap(map.resolution, map.rows, map.surface);
  const mean = uniform(new Vector4());
  const border = uniform(new Vector2(0.06, 0.06));
  const at = (source: DataTexture, place: ShaderNode): ShaderNode => texture(source, place.sub(frame.xy).mul(frame.zw));
  const place = ({ size, resolution, rows, originX, originZ }: GroundMap): void => {
    // Heights sit on texel centres, so the outermost ones lie on the border.
    const step = size / (resolution - 1);
    frame.value.set(originX - step / 2, originZ - step / 2, 1 / (step * resolution), 1 / (step * rows));
    // Metres over which the surface eases to its mean, as a share of each side.
    border.value.set(0.06, (0.06 * resolution) / rows);
  };
  const average = ({ surface: values }: GroundMap): void => {
    const sum = [0, 0, 0, 0];
    values.forEach((value, index) => (sum[index % 4] += value));
    mean.value.fromArray(sum.map((value) => value / (values.length / 4)));
  };
  /** The surface, easing to its mean outside the map instead of smearing its border. */
  const surfaceAt = (p: ShaderNode): ShaderNode => {
    const inside = p.sub(frame.xy).mul(frame.zw).sub(0.5).abs();
    return mix(at(surface, p), mean, smoothstep(0, 1, max(inside.x.sub(0.5).div(border.x), inside.y.sub(0.5).div(border.y)).add(1)));
  };
  place(map);
  average(map);
  return {
    // Whole metres and the rest apart: one half float is too coarse for a hillside.
    height: (p) => {
      const sample = at(form, p);
      return sample.x.add(sample.y);
    },
    normal: (p) => {
      const slope = at(form, p).zw;
      return vec3(slope.x, 1, slope.y).normalize();
    },
    cover: (p) => surfaceAt(p).w,
    color: (p) => surfaceAt(p).xyz,
    update(next) {
      if (next.resolution !== map.resolution || next.rows !== map.rows) {
        throw new Error('A ground map can only be replaced by one of the same resolution.');
      }
      place(next);
      average(next);
      for (const [target, values] of [[form, next.form], [surface, next.surface]] as const) {
        (target.image.data as unknown as Uint16Array).set(Uint16Array.from(values, (value) => DataUtils.toHalfFloat(value)));
        target.needsUpdate = true;
      }
    },
    dispose() {
      form.dispose();
      surface.dispose();
    }
  };
}
