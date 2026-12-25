import { describe, expect, it } from 'vitest';
import type { PlantMesh } from '../src/core/mesh';
import { findSpecies, generateTree, TREE_LEVELS, TREE_SPECIES } from '../src/library';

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
