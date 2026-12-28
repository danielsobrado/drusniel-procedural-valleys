import { smoothstep, TAU } from '../core/math';
import { gradientNoise } from '../core/noise';
import { createRandom, seedFrom } from '../core/random';
import { findPlant } from '../understory/plants';
import { pathShare } from './path';
import { choose, type PlacementBook } from './planting';
import type { SpacingGrid } from './SpacingGrid';
import type { ValleyRecipe } from './ValleyRecipe';
import type { ValleyTerrain } from './ValleyTerrain';

const COBBLES = 'stone_cobbles';

/**
 * Stones where water and slopes leave them: along the stream and in it, below
 * steep ground, and here and there in the open. One large stone gathers smaller
 * ones, so they lie in groups with room between.
 */
export function plantStones(recipe: ValleyRecipe, terrain: ValleyTerrain, book: PlacementBook, taken: SpacingGrid): void {
  const { land, planting, seed, stones = [] } = recipe;
  const { stoneDensity = 0 } = planting;
  const { size, length = size, stream } = land;
  if (stoneDensity <= 0 || stones.length === 0) {
    return;
  }
  const random = createRandom(seedFrom('stones', seed));
  const [halfX, halfZ] = [size / 2 - 1, length / 2 - 1];
  const put = (id: string, x: number, z: number, scale: number): boolean => {
    const plant = findPlant(id);
    const radius = scale * (id === COBBLES ? 0.7 : 1);
    if (Math.abs(x) > halfX || Math.abs(z) > halfZ || !taken.isFree(x, z, radius, id === COBBLES ? 0.45 : 0.8) || pathShare(recipe, terrain, x, z, radius) > 0 || terrain.sheer(x, z)) {
      return false;
    }
    taken.add(x, z, radius * 0.8);
    const [leanX, leanZ] = plant.conform ? terrain.slope(x, z) : [0, 0];
    book.add('plant', id, 0, [x, terrain.height(x, z) - 0.03 * scale, z, random() * TAU, scale, random(), random(), leanX, leanZ]);
    return true;
  };
  let left = Math.round((size * length * stoneDensity) / 1000);
  for (let attempt = 0; attempt < left * 40 && left > 0; attempt += 1) {
    const z = (random() * 2 - 1) * halfZ;
    // Half of the tries are made beside the stream, which is a small part of the land.
    const byStream = stream > 0 && random() < 0.6;
    const x = byStream ? terrain.centre(z) + (random() * 2 - 1) * (stream * 0.6 + 2.5) : (random() * 2 - 1) * halfX;
    const steep = Math.hypot(...terrain.slope(x, z));
    const bank = stream > 0 ? 1 - smoothstep(stream * 0.55 + 0.5, stream * 0.55 + 4, Math.abs(terrain.fromCentre(x, z))) : 0;
    const field = smoothstep(0.52, 0.66, gradientNoise(x * 0.045 + 31, z * 0.045 - 17));
    if (random() > Math.max(bank * (0.25 + 0.75 * field), 0.08 + 0.3 * field + 0.5 * smoothstep(0.35, 0.8, steep) * field)) {
      continue;
    }
    const share = choose(stones, { shade: 0.3, wet: bank }, random);
    if (share === undefined || !put(share.id, x, z, (share.scale ?? 1) * (0.42 + 1.35 * random() ** 2.4))) {
      continue;
    }
    left -= 1;
    const followers = Math.floor(random() * 4) + (bank > 0.4 ? 2 : 0);
    for (let index = 0; index < followers; index += 1) {
      const angle = random() * TAU;
      const out = 1.3 + 2.4 * random();
      put(random() < 0.6 ? COBBLES : share.id, x + Math.cos(angle) * out * 0.7, z + Math.sin(angle) * out * 1.5, 0.3 + 0.75 * random());
    }
  }
}
