import { describe, expect, it } from 'vitest';
import { generatePlant, generateTree, GROWTH_VERSION, growthKey, PLANT_LEVELS, PLANTS, TREE_SPECIES } from '../src/library';
import budgets from './triangle-budgets.json';

/** How much heavier than recorded a level may get before somebody has to say that it is meant, with `npm run record:budgets`. */
const SLACK = 1.1;
/** The one that scripts/record-budgets.mjs uses. */
const SEED = 5;

const treeLevels = (species: string): number[] =>
  generateTree({ species, seed: SEED }).levels.map(({ wood, foliage }) => (wood.indices.length + foliage.indices.length) / 3);
const plantLevels = (id: string): number[] => PLANT_LEVELS.map((_, level) => generatePlant(id, level).indices.length / 3);

const KINDS = {
  trees: { ids: TREE_SPECIES.map(({ id }) => id), measure: treeLevels },
  plants: { ids: PLANTS.map(({ id }) => id), measure: plantLevels }
} as const;

describe.each(Object.entries(KINDS))('%s stay within their triangles', (kind, { ids, measure }) => {
  const recorded: Record<string, number[]> = budgets[kind as keyof typeof budgets];

  it('and every one has a budget', () => {
    expect(Object.keys(recorded).sort()).toEqual([...ids].sort());
  });

  it.each([...ids])('%s', (id) => {
    measure(id).forEach((triangles, level) => expect(triangles, `level ${level}`).toBeLessThanOrEqual(recorded[id][level] * SLACK));
  });
});

it('the growth version names the code, and is part of every key', () => {
  expect(GROWTH_VERSION).toMatch(/^[0-9a-f]{12}$/);
  expect(growthKey('plant', { id: 'fern', levels: [0] })).toBe(`${GROWTH_VERSION}|plant|{"id":"fern","levels":[0]}`);
});
