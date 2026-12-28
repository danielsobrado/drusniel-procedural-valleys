import { findSpecies } from '../trees/species';
import { VALLEYS, findValley } from '../valley/valleys';
import type { ValleyLand, ValleyPlanting, ValleyRecipe } from '../valley/ValleyRecipe';
import type { ProjectState } from './ProjectState';

const FLAT: ValleyLand = { size: 48, relief: 0, floorWidth: 60, meander: 0, roughness: 0.05, stream: 0, streamDepth: 0.1 };
const BARE: ValleyPlanting = { treeDensity: 0, groves: 0, clearing: 0, shrubDensity: 0, understoryDensity: 0, grassCover: 1 };
export const GROVE_SIZE = 72;
/** Room for grass round a row of large trees. */
const LAB_SIZE = 200;

/** Level ground with grass, on which a single plant stands; grass on stage may have a slope. */
function plinth({ grass, subject, plot }: ProjectState): ValleyRecipe {
  return { seed: 1, land: subject.kind === 'grass' ? { ...FLAT, ...plot } : FLAT, planting: BARE, trees: [], shrubs: [], understory: [], grass: grass.id, soil: { open: '#5a5636', shade: '#4a3f2a', bank: '#5a5040' } };
}

/** The scene whose plants keep a species company in a grove. */
function companions(id: string): ValleyRecipe {
  const { group } = findSpecies(id);
  const home = VALLEYS.find(({ recipe }) => recipe.trees.some(({ species, weight }) => species === id && weight >= 1));
  const byGroup = { broadleaf: 'oak-vale', shrub: 'oak-vale', conifer: 'spruce-gorge', tropical: 'jungle-river', dry: 'acacia-plain', crystal: 'wyrmreach-gray-crust' } as const;
  return (home ?? findValley(byGroup[group])).recipe;
}

function groveRecipe(state: ProjectState): ValleyRecipe {
  const { subject, shape, grove, grass } = state;
  const isTree = subject.kind === 'tree';
  const home = companions(isTree ? subject.id : 'oak');
  const land = { ...FLAT, size: GROVE_SIZE, relief: grove.relief, roughness: 1 };
  const planting: ValleyPlanting = { ...BARE, treeDensity: isTree ? grove.treeDensity : 0, groves: grove.groves, shrubDensity: grove.shrubDensity, understoryDensity: grove.understoryDensity, grassCover: 0.95 };
  const isShrub = isTree && findSpecies(subject.id).group === 'shrub';
  return {
    seed: grove.seed,
    land,
    planting: isShrub ? { ...planting, treeDensity: grove.treeDensity * 4, shrubDensity: 0 } : planting,
    trees: isTree ? [{ species: subject.id, weight: 1, shape: { ...shape }, age: subject.age }] : [],
    shrubs: home.shrubs.filter(({ species }) => species !== subject.id),
    understory: subject.kind === 'plant' ? [{ id: subject.id, weight: 1 }] : isTree ? home.understory.filter(({ habitat }) => habitat !== 'water') : [],
    grass: grass.id,
    soil: home.soil
  };
}

function valleyRecipe({ valley, land, planting, surface, grass }: ProjectState): ValleyRecipe {
  const { path, crust, fields: _, ...recipe } = findValley(valley.id).recipe;
  const { pathWidth: width, pathWear: wear, pathDepth: depth, pathRidge: ridge, pathLoose: loose, pathPuddles: puddles, crust: amount, crustPlate: plate, fields } = surface;
  return {
    ...recipe,
    ...(width > 0 && { path: { width, wear, depth, ridge, loose, ...(puddles > 0 && { puddles }), color: path?.color ?? recipe.soil.bank } }),
    ...(fields > 0 && { fields }),
    ...(amount > 0 && { crust: { amount, plate } }),
    seed: valley.seed, land: { ...land, size: recipe.land.size }, planting: { ...planting }, grass: grass.id
  };
}

/** The ground and plants a project needs around what is on stage. */
export function sceneRecipe(state: ProjectState): ValleyRecipe {
  switch (state.mode) {
    case 'plant':
      return plinth(state);
    case 'lab': {
      const recipe = plinth(state);
      return { ...recipe, land: { ...FLAT, size: LAB_SIZE } };
    }
    case 'grove':
      return groveRecipe(state);
    default:
      return valleyRecipe(state);
  }
}
