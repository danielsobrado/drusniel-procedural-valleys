import { smoothstep } from '../core/math';
import { gradientNoise } from '../core/noise';
import type { Random } from '../core/random';
import type { Habitat, Placements } from './ValleyRecipe';

/** Shapes grown of each tree in a valley; turns and sizes hide the repeat. */
export const TREE_VARIANTS = 3;
export const SHRUB_VARIANTS = 2;

export interface Site {
  readonly shade: number;
  /** 1 at the water's edge. */
  readonly wet: number;
}

/** How well a plant likes a place, 0..1. */
function liking(habitat: Habitat | undefined, { shade, wet }: Site): number {
  switch (habitat) {
    case 'shade':
      return smoothstep(0.12, 0.6, shade) * (1 - wet * 0.5);
    case 'light':
      return 1 - smoothstep(0.1, 0.55, shade);
    case 'water':
    case 'mire':
      return wet;
    case 'edge':
      return Math.max(0, 1 - Math.abs(shade - 0.3) * 3.2);
    case 'verge':
      return 1;
    default:
      return 0.7;
  }
}

export function choose<T extends { readonly weight: number; readonly habitat?: Habitat }>(
  mix: readonly T[],
  site: Site,
  random: Random
): T | undefined {
  const scores = mix.map(({ weight, habitat }) => weight * liking(habitat, site));
  const total = scores.reduce((sum, score) => sum + score, 0);
  const best = mix.reduce((sum, { weight }) => sum + weight, 0);
  // A place nobody likes stays mostly empty.
  if (total <= 0 || random() > Math.min(1, (total / best) * 2.2)) {
    return undefined;
  }
  let left = random() * total;
  return mix.find((_, index) => (left -= scores[index]) <= 0) ?? mix[mix.length - 1];
}

export class PlacementBook {
  private readonly books = new Map<string, { kind: Placements['kind']; id: string; variant: number; items: number[] }>();

  public add(kind: Placements['kind'], id: string, variant: number, item: readonly number[]): void {
    const key = `${kind}:${id}:${variant}`;
    const book = this.books.get(key) ?? { kind, id, variant, items: [] };
    book.items.push(...item);
    this.books.set(key, book);
  }

  public finish(): Placements[] {
    return [...this.books.values()].map((book) => ({ ...book, items: Float32Array.from(book.items) }));
  }
}

/** Metres of water that plants of the mire stand in at most. */
export const MIRE_DEPTH = 0.75;

/** 1 inside a grove, 0 on the open ground between. */
export const groveAt = (x: number, z: number, seed: number): number =>
  smoothstep(0.36, 0.62, gradientNoise(x * 0.034 + seed * 3.7, z * 0.034 - seed * 1.9));
