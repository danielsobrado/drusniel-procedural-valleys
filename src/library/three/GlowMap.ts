import { Color, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, Vector4 } from 'three/webgpu';
import { resolveTreeShape } from '../../trees/generateTree';
import { isFungus } from '../../trees/fungusMesh';
import { findSpecies } from '../../trees/species';
import type { GeneratedValley } from '../../valley/generateValley';
import { PLACEMENT_STRIDE, type Placements, type ValleyRecipe } from '../../valley/ValleyRecipe';
import { LOOK_VALUES } from './looks/values';
import { exp, Fn, If, step, texture, uniform, vec3, type ShaderNode } from './tsl';

/** Something that shines: its cap's place and radius, and its colour in linear light. */
export interface Glower {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly color: Color;
}

/** All fungi of a valley, or none. */
export function glowersOf(placements: readonly Placements[], { trees, shrubs }: ValleyRecipe): Glower[] {
  return placements.flatMap(({ kind, id, items }) => {
    if (kind === 'plant' || !isFungus(findSpecies(id))) {
      return [];
    }
    const shape = resolveTreeShape((kind === 'tree' ? trees : shrubs).find(({ species }) => species === id) ?? { species: id });
    const color = new Color(findSpecies(id).palette.light);
    return Array.from({ length: items.length / PLACEMENT_STRIDE }, (_, index): Glower => {
      const [x, y, z, , size] = items.subarray(index * PLACEMENT_STRIDE);
      const clump = shape.stems > 3 ? 1.6 : 1;
      return { x, y: y + shape.height * size * (0.5 + shape.crownBase * 0.4), z, radius: shape.height * shape.crownWidth * size * clump, color };
    });
  });
}

const WHITE = new Color('#c8d4dc');

/** Light of fungi over the land, worked out once from where they stand: a picture read by all that is drawn near them, in place of a lamp for each. */
export class GlowMap {
  private readonly frame = uniform(new Vector4(0, 0, 0, 0));
  private readonly on = uniform(0);
  /** 1 where something shines, 0 in all other valleys. */
  public readonly lit: ShaderNode = this.on;
  private readonly picture: ShaderNode = texture(blank(1, 1));

  public set({ placements, recipe, ground }: Pick<GeneratedValley, 'placements' | 'recipe' | 'ground'>): readonly Glower[] {
    const glowers = glowersOf(placements, recipe);
    this.clear();
    if (glowers.length === 0) {
      return glowers;
    }
    const { cells, reach, strength, pale, high: lift } = LOOK_VALUES.glow;
    const { size, length, originX, originZ } = ground;
    const step = size / cells;
    const rows = Math.round(length / step);
    const light = new Float32Array(cells * rows * 3);
    for (const { x, y, z, radius, color: own } of glowers) {
      const color = own.clone().lerp(WHITE, pale);
      const high = Math.max(0.35, y * lift) ** 2;
      const [column, row] = [(x - originX) / step, (z - originZ) / step];
      const wide = Math.ceil((radius * reach + 3) / step);
      for (let j = Math.max(0, Math.floor(row) - wide); j <= Math.min(rows - 1, Math.floor(row) + wide); j += 1) {
        for (let i = Math.max(0, Math.floor(column) - wide); i <= Math.min(cells - 1, Math.floor(column) + wide); i += 1) {
          const away = ((i + 0.5 - column) ** 2 + (j + 0.5 - row) ** 2) * step * step;
          const edge = Math.max(0, 1 - away / (wide * step) ** 2);
          const power = ((strength * radius * radius) / (away + high + radius * radius * 0.4)) * edge;
          const at = (j * cells + i) * 3;
          light[at] += color.r * power;
          light[at + 1] += color.g * power;
          light[at + 2] += color.b * power;
        }
      }
    }
    const made = blank(cells, rows);
    const data = made.image.data as unknown as Uint16Array;
    for (let cell = 0; cell < cells * rows; cell += 1) {
      for (let band = 0; band < 3; band += 1) {
        data[cell * 4 + band] = DataUtils.toHalfFloat(light[cell * 3 + band]);
      }
    }
    this.picture.value = made;
    this.frame.value.set(originX, originZ, 1 / size, 1 / length);
    this.on.value = 1;
    return glowers;
  }

  public clear(): void {
    this.on.value = 0;
  }

  public at(place: ShaderNode): ShaderNode {
    const { fades, below } = LOOK_VALUES.glow;
    return Fn(() => {
      const light = vec3(0).toVar();
      If(this.on.greaterThan(0), () => {
        const spot = place.xz.sub(this.frame.xy).mul(this.frame.zw).toVar();
        const off = spot.sub(0.5).abs();
        light.assign(this.picture.sample(spot).level(0).rgb.mul(step(off.x.max(off.y), 0.5)).mul(exp(place.y.sub(below).max(0).div(-fades))));
      });
      return light;
    })();
  }

  public dispose(): void {
    (this.picture.value as DataTexture).dispose();
  }
}

function blank(columns: number, rows: number): DataTexture {
  const made = new DataTexture(new Uint16Array(columns * rows * 4), columns, rows, RGBAFormat, HalfFloatType);
  Object.assign(made, { name: 'fungus-light', magFilter: LinearFilter, minFilter: LinearFilter, needsUpdate: true });
  return made;
}
