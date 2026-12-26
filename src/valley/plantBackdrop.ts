import { TAU } from '../core/math';
import { createRandom, seedFrom } from '../core/random';
import { resolveTreeShape } from '../trees/generateTree';
import { hillHeight } from './hills';
import { choose, groveAt, type PlacementBook, TREE_VARIANTS } from './planting';
import { SpacingGrid } from './SpacingGrid';
import type { ValleyRecipe } from './ValleyRecipe';
import type { ValleyTerrain } from './ValleyTerrain';

/** Metres beyond the valley that carry woods. */
const WOODS_REACH = 190;

/** The valley's own trees on the hills round it, so its woods do not end at a line. */
export function plantBackdrop({ land, planting, seed, trees }: ValleyRecipe, terrain: ValleyTerrain, book: PlacementBook): void {
  const { backdrop = 0, treeDensity, groves } = planting;
  if (backdrop <= 0 || trees.length === 0) {
    return;
  }
  const random = createRandom(seedFrom('backdrop', seed));
  const [halfX, halfZ] = [land.size / 2, (land.length ?? land.size) / 2];
  const area = 4 * ((halfX + WOODS_REACH) * (halfZ + WOODS_REACH) - halfX * halfZ);
  const trunks = new SpacingGrid(8);
  const wanted = (area / 1000) * treeDensity * backdrop;
  for (let attempt = 0; attempt < wanted * 2; attempt += 1) {
    const x = (random() * 2 - 1) * (halfX + WOODS_REACH);
    const z = (random() * 2 - 1) * (halfZ + WOODS_REACH);
    const outside = Math.max(Math.abs(x) - halfX, Math.abs(z) - halfZ);
    // Thinner towards the horizon, where haze hides the gaps.
    if (outside < 1 || random() > 1 - (outside / WOODS_REACH) ** 2 * 0.7 || random() > 1 - groves * (1 - groveAt(x, z, seed)) * 0.8) {
      continue;
    }
    const share = choose(trees, { shade: 0.3, wet: 0 }, random);
    if (share === undefined) {
      continue;
    }
    const shape = resolveTreeShape(share);
    const size = (share.scale ?? 1) * (0.78 + 0.5 * random());
    const room = shape.crownWidth * shape.height * size * 0.6;
    if (!trunks.isFree(x, z, room)) {
      continue;
    }
    if (terrain.drowned(x, z) > 0) {
      continue;
    }
    trunks.add(x, z, room);
    // The hills are drawn with coarse triangles, so trunks go a little deeper.
    book.add('tree', share.species, Math.floor(random() * TREE_VARIANTS), [x, hillHeight(terrain, x, z) - 0.35 - outside * 0.004, z, random() * TAU, size, random(), random(), 0, 0]);
  }
}
