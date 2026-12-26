import { describe, expect, it } from 'vitest';
import { projectFrom } from '../src/app/ProjectState';
import { buildValley, findValley, generateValley, groundHeight, isGrassId, isPlantId, isTreeId, PLACEMENT_STRIDE, VALLEYS } from '../src/library';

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

describe('scenes set by hand', () => {
  const jungle = findValley('coastal-jungle');

  it('keep every placed plant where it was put', () => {
    const { placements } = generateValley(jungle.recipe, 65);
    for (const { kind, id, x, z, variant = 0 } of jungle.recipe.placed ?? []) {
      const { items } = placements.find((entry) => entry.kind === kind && entry.id === id && entry.variant === variant) ?? { items: new Float32Array(0) };
      const spots = Array.from({ length: items.length / PLACEMENT_STRIDE }, (_, index) => Math.hypot(items[index * PLACEMENT_STRIDE] - x, items[index * PLACEMENT_STRIDE + 2] - z));
      expect(Math.min(...spots), id).toBeLessThan(0.001);
    }
  });

  it('bring their own light, and leave that of the others alone', () => {
    expect(projectFrom({ kind: 'scene', id: jungle.id }).light.preset).toBe('canopy');
    expect(projectFrom({ kind: 'scene', id: 'jungle-river' })).toMatchObject({ light: { preset: 'noon' }, leaf: { flecks: 1, transmission: 0.75 } });
  });
});
