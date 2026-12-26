import { describe, expect, it } from 'vitest';
import type { PlantMesh } from '../src/core/mesh';
import { findSpecies, generateTree, TREE_LEVELS, TREE_SPECIES } from '../src/library';
import { growClimbers } from '../src/trees/climbers';
import { growLeafMasses, massCards } from '../src/trees/leafMasses';
import type { GeneratedTree } from '../src/trees/generateTree';
import { PLAIN_SHAPE, type TreeShape } from '../src/trees/TreeShape';
import { growSkeleton } from '../src/trees/TreeSkeleton';

function expectSound(mesh: PlantMesh, name: string): void {
  const vertices = mesh.positions.length / 3;
  expect(mesh.normals.length, name).toBe(vertices * 3);
  expect(mesh.colors.length, name).toBe(vertices * 3);
  expect(mesh.uvs.length, name).toBe(vertices * 2);
  expect(mesh.motion.length, name).toBe(vertices * 4);
  for (const values of [mesh.positions, mesh.normals, mesh.uvs, mesh.colors, mesh.motion]) {
    expect(values.every(Number.isFinite), name).toBe(true);
  }
  expect(mesh.indices.every((index) => index < vertices), name).toBe(true);
}

describe.each(TREE_SPECIES.map(({ id }) => id))('%s', (id) => {
  const tree = generateTree({ species: id, seed: 5 });

  it('has sound geometry that gets lighter with each level', () => {
    expect(tree.levels).toHaveLength(TREE_LEVELS.length);
    tree.levels.forEach(({ wood, foliage }, level) => {
      expectSound(wood, `${id} wood ${level}`);
      expectSound(foliage, `${id} foliage ${level}`);
    });
    const triangles = tree.levels.map(({ wood, foliage }) => (wood.indices.length + foliage.indices.length) / 3);
    triangles.slice(1).forEach((count, index) => expect(count).toBeLessThan(triangles[index]));
    expect(triangles[3]).toBeLessThan(1200);
  });

  it('stands on the ground at about its height', () => {
    const { height } = findSpecies(id).shape;
    const top = Math.max(tree.metrics[0].wood.max[1], tree.metrics[0].foliage.max[1]);
    expect(top).toBeGreaterThan(height * 0.8);
    expect(top).toBeLessThan(height * 1.45);
    expect(tree.metrics[0].wood.min[1]).toBeLessThan(0.05);
  });
});

describe('generateTree', () => {
  it('repeats itself for a seed and differs between seeds', () => {
    const grow = (seed: number): Float32Array => generateTree({ species: 'oak', seed }, [1]).levels[0].wood.positions;
    expect(grow(4)).toEqual(grow(4));
    expect(grow(4)).not.toEqual(grow(5));
  });

  it('grows with age', () => {
    const top = (age: number): number => generateTree({ species: 'oak', seed: 4, age }, [2]).metrics[0].foliage.max[1];
    expect(top(0.3)).toBeLessThan(top(1));
  });

  it('refuses a species it does not know', () => {
    expect(() => generateTree({ species: 'nothing', seed: 1 })).toThrow();
  });
});

describe('climbers, vines and storeys', () => {
  const grow = (shape: Partial<TreeShape>): GeneratedTree => generateTree({ species: 'oak', seed: 4, shape }, [0]);
  const plain = grow({});

  it('are left out of a tree that has none', () => {
    expect(findSpecies('oak').shape).toMatchObject(PLAIN_SHAPE);
    expect(growClimbers(findSpecies('oak'), plain.shape, growSkeleton(findSpecies('oak'), plain.shape, 1), 1)).toEqual({ limbs: [], cards: [] });
  });

  it('cover the trunk below the crown with leaves', () => {
    const below = ({ levels }: GeneratedTree): number => levels[0].foliage.positions.filter((value, index) => index % 3 === 1 && value < 1.5).length;
    expect(below(grow({ climbers: 0.6 }))).toBeGreaterThan(below(plain) + 100);
  });

  it('hang vines that stay above the ground', () => {
    const { limbs } = growClimbers(findSpecies('oak'), { ...plain.shape, vines: 20, vineLength: 0.9 }, growSkeleton(findSpecies('oak'), plain.shape, 1), 1);
    expect(limbs.length).toBeGreaterThan(10);
    expect(Math.min(...limbs.flatMap(({ points }) => points.map(([, y]) => y)))).toBeGreaterThan(0.5);
  });

  it('gather boughs in storeys', () => {
    const feet = (tiers: number): number[] => growSkeleton(findSpecies('oak'), { ...plain.shape, forks: 1, tiers }, 1).limbs.filter(({ order }) => order === 1).map(({ points }) => points[0][1]).sort((a, b) => a - b);
    const widest = (heights: number[]): number => Math.max(...heights.slice(1).map((height, index) => height - heights[index]));
    expect(widest(feet(3))).toBeGreaterThan(widest(feet(0)) * 1.5);
  });
});

describe('cushions of leaves', () => {
  const grow = (shape: Partial<TreeShape>, species = 'oak'): GeneratedTree => generateTree({ species, seed: 4, shape }, [0]);
  const skeletonOf = (shape: TreeShape): ReturnType<typeof growSkeleton> => growSkeleton(findSpecies('oak'), shape, 1);
  const massed = { ...findSpecies('oak').shape, massing: 1 };

  it('are left out of a tree that gathers no leaves', () => {
    const { shape } = findSpecies('oak');
    expect(growLeafMasses(skeletonOf(shape), shape, 1)).toEqual([]);
    expect(grow({ massSize: 0.6, massShade: 1 }).levels[0].foliage.positions).toEqual(grow({}).levels[0].foliage.positions);
  });

  it('sit on every bough and share out the sprays', () => {
    const skeleton = skeletonOf(massed);
    const masses = growLeafMasses(skeleton, massed, 1);
    expect(masses.length).toBeGreaterThanOrEqual(skeleton.bearers.filter(({ limb }) => limb.order === 1).length);
    const cards = massCards(masses, massed, 2000, 1, 1);
    expect(Math.abs(cards.length - 2000)).toBeLessThan(400);
    expect(massCards(masses, massed, 2000, 1, 1)).toEqual(cards);
  });

  it('are lit above and dark below', () => {
    const masses = growLeafMasses(skeletonOf(massed), massed, 1);
    const cards = massCards(masses, massed, 2000, 1, 1);
    const mean = (above: boolean): number => {
      const lit = cards.filter(({ foot, clump }) => foot[1] > clump[1] === above).map((card) => card.lit ?? 1);
      return lit.reduce((sum, value) => sum + value, 0) / lit.length;
    };
    expect(mean(true)).toBeGreaterThan(mean(false) + 0.2);
  });

  it('hide their twigs, and carry snow on top', () => {
    expect(grow({ massing: 1 }).metrics[0].wood.triangleCount).toBeLessThan(grow({}).metrics[0].wood.triangleCount);
    const bare = grow({ massing: 1, snowLoad: 0 }, 'fir').metrics[0].foliage.triangleCount;
    expect(grow({ massing: 1, snowLoad: 0.9 }, 'fir').metrics[0].foliage.triangleCount).toBeGreaterThan(bare);
  });
});
