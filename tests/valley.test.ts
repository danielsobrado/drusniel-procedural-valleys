import { describe, expect, it } from 'vitest';
import { buildValley, generateValley, groundHeight, isGrassId, isPlantId, isTreeId, PLACEMENT_STRIDE, VALLEYS } from '../src/library';

describe.each(VALLEYS.map((valley) => [valley.id, valley] as const))('%s', (_id, { recipe }) => {
  const valley = generateValley(recipe);

  it('names plants that exist', () => {
    [...recipe.trees, ...recipe.shrubs].forEach(({ species }) => expect(isTreeId(species), species).toBe(true));
    recipe.understory.forEach(({ id }) => expect(isPlantId(id), id).toBe(true));
    expect(isGrassId(recipe.grass)).toBe(true);
  });

  it('plants on its ground, inside its borders', () => {
    const { ground, placements } = valley;
    expect(ground.form.every(Number.isFinite)).toBe(true);
    let planted = 0;
    for (const { kind, items } of placements) {
      expect(items.length % PLACEMENT_STRIDE).toBe(0);
      expect(items.every(Number.isFinite)).toBe(true);
      for (let at = 0; at < items.length; at += PLACEMENT_STRIDE) {
        if (Math.max(Math.abs(items[at]) - ground.size / 2, Math.abs(items[at + 2]) - ground.length / 2) > 0) {
          expect(kind).toBe('tree');
          continue;
        }
        expect(Math.abs(items[at + 1] - groundHeight(ground, items[at], items[at + 2]))).toBeLessThan(0.6);
        planted += 1;
      }
    }
    expect(planted).toBeGreaterThan(100);
  });

  it('is the same every time', () => {
    const again = generateValley(recipe);
    expect(again.ground.form).toEqual(valley.ground.form);
    expect(again.placements).toEqual(valley.placements);
  });
});

it('builds meshes for every layer', () => {
  const { layers } = buildValley(VALLEYS[0].recipe);
  layers.forEach(({ tree, plant }) => expect(tree ?? plant).toBeDefined());
});
