import { hashUnit, seedFrom } from '../core/random';
import { measureMesh, MeshWriter, type MeshMetrics, type PlantMesh } from '../core/mesh';
import { buildFoliageMesh, growCards, type FoliageDetail } from './foliageMesh';
import { buildCrystalMesh } from './crystalMesh';
import { buildFungusMesh, isFungus } from './fungusMesh';
import { growClimbers } from './climbers';
import { growLeafMasses, hiddenTwigs } from './leafMasses';
import { growSnowPads } from './snowPads';
import { findSpecies } from './species';
import { growSkeleton, type Limb, type TreeSkeleton } from './TreeSkeleton';
import type { TreeShape, TreeSpecies } from './TreeShape';
import { buildWoodMesh, type WoodDetail } from './woodMesh';

/** Everything needed to grow one tree again. */
export interface TreeRecipe {
  readonly species: string;
  readonly seed: number;
  /** Changes to the species' own shape. */
  readonly shape?: Partial<TreeShape>;
  /** 0 is a sapling, 1 full grown, 2 ancient. */
  readonly age?: number;
}

export interface TreeLevel {
  readonly wood: PlantMesh;
  readonly foliage: PlantMesh;
}

export interface GeneratedTree {
  readonly species: TreeSpecies;
  /** The shape after age and changes. */
  readonly shape: TreeShape;
  /** From the closest view to the farthest. */
  readonly levels: readonly TreeLevel[];
  readonly metrics: readonly { readonly wood: MeshMetrics; readonly foliage: MeshMetrics }[];
}

interface TreeDetail {
  readonly wood: WoodDetail;
  readonly foliage: FoliageDetail;
}

/** Every level keeps the first sprays of one order, so none jump between them. */
export const TREE_LEVELS: readonly TreeDetail[] = [
  { wood: { sides: 18, orders: 3, skip: 1 }, foliage: { keep: 1, rows: 2 } },
  { wood: { sides: 8, orders: 2, skip: 3 }, foliage: { keep: 0.36, gathered: 0.42, rows: 1 } },
  { wood: { sides: 5, orders: 1, skip: 3 }, foliage: { keep: 0.1, gathered: 0.1, rows: 1 } },
  { wood: { sides: 4, orders: 0, skip: 3 }, foliage: { keep: 0.05, rows: 1 } }
];

/** A young tree is slender with few limbs; an old one is stout, wide and crooked. */
export function shapeAtAge(shape: TreeShape, age: number): TreeShape {
  if (age === 1) {
    return shape;
  }
  if (age < 1) {
    const size = 0.16 + 0.84 * age;
    return {
      ...shape,
      height: shape.height * size,
      trunkRadius: shape.trunkRadius * size ** 1.35,
      flare: shape.flare * size,
      gnarl: shape.gnarl * (0.4 + 0.6 * age),
      forks: age < 0.45 ? 1 : shape.forks,
      branches: Math.max(6, shape.branches * (0.45 + 0.55 * age)),
      twigs: Math.max(Math.min(2, shape.twigs), shape.twigs * (0.5 + 0.5 * age)),
      leafSize: shape.leafSize * (0.55 + 0.45 * age),
      leafDensity: shape.leafDensity * (1.6 - 0.6 * age)
    };
  }
  const old = age - 1;
  return {
    ...shape,
    height: shape.height * (1 + 0.04 * old),
    trunkRadius: shape.trunkRadius * (1 + 1.1 * old),
    flare: shape.flare * (1 + 0.5 * old),
    gnarl: Math.min(1.4, shape.gnarl + 0.45 * old),
    crownWidth: shape.crownWidth * (1 + 0.28 * old),
    lopsided: Math.min(0.9, shape.lopsided + 0.25 * old),
    leafDensity: shape.leafDensity * (1 - 0.3 * old)
  };
}

export function resolveTreeShape({ species, shape, age = 1 }: Omit<TreeRecipe, 'seed'>): TreeShape {
  return shapeAtAge({ ...findSpecies(species).shape, ...shape }, age);
}

/** The wood that shows: cushions of leaves hide the twigs that carry them. */
function bareLimbs(skeleton: TreeSkeleton, shape: TreeShape, seed: number): readonly Limb[] {
  if (shape.massing <= 0) {
    return skeleton.limbs;
  }
  const hidden = hiddenTwigs(skeleton, shape, growLeafMasses(skeleton, shape, seed));
  return skeleton.limbs.filter((limb) => !hidden.has(limb));
}

/** Grow a tree at the levels of detail asked for: 0 the closest, 3 the farthest. */
export function generateTree(recipe: TreeRecipe, levels: readonly number[] = [0, 1, 2, 3]): GeneratedTree {
  const species = findSpecies(recipe.species);
  const shape = resolveTreeShape(recipe);
  const seed = seedFrom(recipe.species, Math.round(hashUnit(recipe.seed) * 0x7fffffff));
  const finish = (built: readonly TreeLevel[]): GeneratedTree => ({
    species,
    shape,
    levels: built,
    metrics: built.map(({ wood, foliage }) => ({ wood: measureMesh(wood), foliage: measureMesh(foliage) }))
  });
  if (isFungus(species)) {
    return finish(levels.map((level) => ({ wood: buildFungusMesh(shape, seed, level), foliage: new MeshWriter().finish() })));
  }
  if (species.group === 'crystal') {
    return finish(levels.map((level) => ({ wood: buildCrystalMesh(shape, seed, level), foliage: new MeshWriter().finish() })));
  }
  const skeleton = growSkeleton(species, shape, seed);
  const climbers = growClimbers(species, shape, skeleton, seed);
  const limbs = [...bareLimbs(skeleton, shape, seed), ...climbers.limbs];
  const cards = growCards(species, shape, skeleton, seed, climbers.cards);
  const pads = growSnowPads(skeleton, shape, seed);
  return finish(levels.map((level): TreeLevel => {
    const detail = TREE_LEVELS[Math.min(TREE_LEVELS.length - 1, Math.max(0, level))];
    return {
      wood: buildWoodMesh(limbs, shape, detail.wood, seed),
      foliage: buildFoliageMesh(cards, skeleton, shape, detail.foliage, { pads, detail: level })
    };
  }));
}
