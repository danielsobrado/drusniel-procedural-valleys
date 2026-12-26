import type { PlantMesh } from '../core/mesh';
import { hashUnit, seedFrom } from '../core/random';
import { generateTree, type GeneratedTree } from '../trees/generateTree';
import { generatePlant } from '../understory/plants';
import { generateValley, type GeneratedValley } from '../valley/generateValley';
import type { Placements, ValleyRecipe } from '../valley/ValleyRecipe';
import type { VegetationJobs } from './vegetationMessages';

export interface ValleyLayer {
  readonly placements: Placements;
  /** Levels of detail its meshes hold, from the closest view. */
  readonly levels: readonly number[];
  readonly tree?: GeneratedTree;
  readonly plant?: readonly PlantMesh[];
}

/** A valley with the meshes of everything that grows in it. */
export interface ValleyMeshes {
  readonly valley: GeneratedValley;
  readonly layers: readonly ValleyLayer[];
}

const TREE_SCENE_LEVELS = [0, 1, 2, 3];
/** Shrubs are never large enough on screen for their closest level. */
const SHRUB_SCENE_LEVELS = [1, 2, 3];
const PLANT_SCENE_LEVELS = [1, 2, 3];

/** Ages of the shapes grown of each tree: one younger, one in its prime, one older. */
const AGES = [1, 0.82, 1.25];

/** What has to be grown for one kind of plant in a valley. */
export type LayerJob = { readonly kind: 'tree'; readonly job: VegetationJobs['tree'] } | { readonly kind: 'plant'; readonly job: VegetationJobs['plant'] };

export function layerJob({ kind, id, variant }: Placements, { seed, trees, shrubs }: ValleyRecipe): LayerJob {
  if (kind === 'plant') {
    return { kind: 'plant', job: { id, levels: PLANT_SCENE_LEVELS } };
  }
  const own = Math.floor(hashUnit(seedFrom(id, seed), variant) * 1e6);
  const share = (kind === 'tree' ? trees : shrubs).find(({ species }) => species === id);
  const recipe = { species: id, seed: own, age: (share?.age ?? 1) * AGES[variant % AGES.length], ...(share?.shape && { shape: share.shape }) };
  return { kind: 'tree', job: { recipe, levels: kind === 'tree' ? TREE_SCENE_LEVELS : SHRUB_SCENE_LEVELS } };
}

function buildLayer(placements: Placements, recipe: ValleyRecipe): ValleyLayer {
  const { kind, job } = layerJob(placements, recipe);
  const { levels } = job;
  return kind === 'tree' ? { placements, levels, tree: generateTree(job.recipe, levels) } : { placements, levels, plant: levels.map((level) => generatePlant(job.id, level)) };
}

/** Everything a valley needs to be drawn, without a renderer. Takes some seconds: `VegetationBuilder` does it in workers. */
export function buildValley(recipe: ValleyRecipe): ValleyMeshes {
  const valley = generateValley(recipe);
  return { valley, layers: valley.placements.map((placements) => buildLayer(placements, recipe)) };
}
