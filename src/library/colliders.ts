import { resolveTreeShape } from '../trees/generateTree';
import { findPlant } from '../understory/plants';
import type { GeneratedValley } from '../valley/generateValley';
import { shoreRocks } from '../valley/headland';
import { ValleyTerrain } from '../valley/ValleyTerrain';
import { PLACEMENT_STRIDE } from '../valley/ValleyRecipe';
import { layerJob } from './buildValley';

/** An upright cylinder that stands in the way. Lengths are metres. */
export interface Collider {
  readonly kind: 'trunk' | 'stone';
  /** Species of the tree or name of the stone. */
  readonly id: string;
  readonly x: number;
  /** Its foot. */
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly height: number;
}

/** Metres round the middle of a stone of size 1 that nobody walks through. Those left out are stepped over. */
const STONE_RADIUS: Readonly<Record<string, number>> = { stone_boulder: 0.95, stone_slab: 1.05, stone_crag: 1 };
/** Stones lower than this are stepped over too. */
const STEP = 0.45;

/** Trunks and large stones of a valley, for a physics engine or `ColliderMap`. */
export function valleyColliders({ placements, recipe }: GeneratedValley): Collider[] {
  const blocks = shoreRocks(new ValleyTerrain(recipe.land, recipe.seed), recipe.seed)
    .filter(({ size }) => size[1] * 0.8 > STEP)
    .map(({ center: [x, y, z], size }): Collider => ({ kind: 'stone', id: 'shore_rock', x, y: y - size[1], z, radius: size[0] * 0.72, height: size[1] * 2 }));
  return [...blocks, ...placements.flatMap((entry): Collider[] => {
    const { kind, id, items } = entry;
    const body = bodyOf();
    if (body === null) {
      return [];
    }
    const found: Collider[] = [];
    for (let at = 0; at < items.length; at += PLACEMENT_STRIDE) {
      const size = items[at + 4];
      if (body.kind === 'trunk' || body.height * size > STEP) {
        found.push({ kind: body.kind, id, x: items[at], y: items[at + 1], z: items[at + 2], radius: body.radius * size, height: body.height * size });
      }
    }
    return found;

    function bodyOf(): Pick<Collider, 'kind' | 'radius' | 'height'> | null {
      if (kind === 'plant') {
        return id in STONE_RADIUS ? { kind: 'stone', radius: STONE_RADIUS[id], height: findPlant(id).height } : null;
      }
      const grown = layerJob(entry, recipe);
      if (kind !== 'tree' || grown.kind !== 'tree') {
        return null;
      }
      const { trunkRadius, stems, height } = resolveTreeShape(grown.job.recipe);
      return { kind: 'trunk', radius: trunkRadius * (stems > 1 ? 2.2 : 1.15), height };
    }
  })];
}

/** Finds the colliders near a place, and keeps a walker out of them. */
export class ColliderMap {
  private readonly cells = new Map<string, Collider[]>();

  /** `cell` is the side of a square of the map in metres, and must not be smaller than the widest reach asked for. */
  public constructor(public readonly all: readonly Collider[], private readonly cell = 6) {
    for (const collider of all) {
      const key = this.key(this.index(collider.x), this.index(collider.z));
      const known = this.cells.get(key);
      if (known === undefined) {
        this.cells.set(key, [collider]);
      } else {
        known.push(collider);
      }
    }
  }

  /** Those whose middle lies in the squares round a place. */
  public near(x: number, z: number): Collider[] {
    const found: Collider[] = [];
    for (let i = -1; i <= 1; i += 1) {
      for (let j = -1; j <= 1; j += 1) {
        found.push(...(this.cells.get(this.key(this.index(x) + i, this.index(z) + j)) ?? []));
      }
    }
    return found;
  }

  /** The nearest free place for someone `radius` wide, so that they slide along a trunk and do not stop at it. */
  public clear(x: number, z: number, radius = 0.3): { readonly x: number; readonly z: number } {
    const place = { x, z };
    for (const other of this.near(x, z)) {
      const [dx, dz] = [place.x - other.x, place.z - other.z];
      const apart = Math.hypot(dx, dz);
      const room = other.radius + radius;
      if (apart < room) {
        const [ux, uz] = apart > 1e-6 ? [dx / apart, dz / apart] : [1, 0];
        place.x = other.x + ux * room;
        place.z = other.z + uz * room;
      }
    }
    return place;
  }

  private index(metres: number): number {
    return Math.floor(metres / this.cell);
  }

  private key(i: number, j: number): string {
    return `${i},${j}`;
  }
}
