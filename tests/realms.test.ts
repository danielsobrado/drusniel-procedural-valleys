import { describe, expect, it } from 'vitest';
import { projectFrom } from '../src/app/ProjectState';
import { findValley, generateTree, generateValley, groundHeight, PLACEMENT_STRIDE, type GeneratedValley, type ValleyRecipe } from '../src/library';
import { createLitterPixels } from '../src/surfaces/litter';
import { MOSS_PICTURE } from '../src/trees/foliageMesh';
import { canopyShade } from '../src/valley/canopyMap';

const heightsOf = ({ placements, ground }: GeneratedValley, id: string): { y: number; ground: number }[] =>
  placements.filter((entry) => entry.id === id).flatMap(({ items }) =>
    Array.from({ length: items.length / PLACEMENT_STRIDE }, (_, index) => {
      const [x, y, z] = items.subarray(index * PLACEMENT_STRIDE);
      return { x, y, z, ground: groundHeight(ground, x, z) };
    }).filter(({ x, z }) => Math.abs(x) < ground.size / 2 && Math.abs(z) < ground.length / 2)
  );

describe('a bog', () => {
  const { recipe } = findValley('grukmar-bog-marches');
  const bog = generateValley(recipe);
  const water = bog.ground.water as number;

  it('has trees that stand in its water', () => {
    const trees = heightsOf(bog, 'swamp_cypress');
    expect(trees.filter(({ y }) => y < water).length).toBeGreaterThan(trees.length * 0.5);
  });

  it('floats lily pads on the water and nowhere else', () => {
    const pads = heightsOf(bog, 'wetland_lily_pads');
    expect(pads.length).toBeGreaterThan(20);
    pads.forEach(({ y, ground }) => {
      expect(y).toBeCloseTo(water, 4);
      expect(ground).toBeLessThan(water);
    });
  });

  it('keeps plants of the bank out of the water', () => {
    heightsOf(bog, 'wetland_cattails').slice(1).forEach(({ y }) => expect(y).toBeGreaterThan(water - 0.02));
  });
});

it('maps the shade and the tops of crowns', () => {
  const recipe: ValleyRecipe = { ...findValley('oak-vale').recipe, placed: [{ kind: 'tree', id: 'oak', x: 0, z: 0 }] };
  const { canopy, ground } = generateValley(recipe, 65);
  const heights = canopy.values.filter((_, index) => index % 2 === 1);
  expect(canopyShade(canopy, ground, 0, 0)).toBeGreaterThan(0.7);
  expect(Math.max(...heights)).toBeGreaterThan(0);
  expect(Math.min(...heights)).toBe(0);
});

describe('hanging moss and fluted trunks', () => {
  const grow = (shape: object): ReturnType<typeof generateTree> => generateTree({ species: 'swamp_cypress', seed: 2, shape }, [0]);

  it('hangs below the boughs, clear of the ground, in a picture of its own', () => {
    const { positions, uvs } = grow({ moss: 1, mossLength: 0.5 }).levels[0].foliage;
    const heights = Array.from({ length: uvs.length / 2 }, (_, vertex) => vertex).filter((vertex) => uvs[vertex * 2] >= MOSS_PICTURE).map((vertex) => positions[vertex * 3 + 1]);
    expect(heights.length).toBeGreaterThan(100);
    expect(Math.min(...heights)).toBeGreaterThan(0.5);
  });

  it('gives a fluted trunk enough sides for its ribs', () => {
    expect(grow({ flutes: 10 }).metrics[0].wood.triangleCount).toBeGreaterThan(grow({ flutes: 0 }).metrics[0].wood.triangleCount);
    expect(grow({ flutes: 10 }).levels[0].wood.positions.every(Number.isFinite)).toBe(true);
  });
});

it('draws a heap of leaves with soil between', () => {
  const { albedoOrder, size } = createLitterPixels(128);
  const bare = albedoOrder.filter((value, index) => index % 4 === 3 && value === 0).length / size ** 2;
  expect(bare).toBeGreaterThan(0.02);
  expect(bare).toBeLessThan(0.6);
  expect(createLitterPixels(128).albedoOrder).toEqual(albedoOrder);
});

it('lets a scene bring its water and its floor', () => {
  expect(projectFrom({ kind: 'scene', id: 'grukmar-bog-marches' })).toMatchObject({ water: { murk: 0.9 }, light: { preset: 'murk' } });
  expect(projectFrom({ kind: 'scene', id: 'elenoria-eternal-woods' })).toMatchObject({ floor: { litter: 0.8 } });
  expect(projectFrom({ kind: 'scene', id: 'oak-vale' })).toMatchObject({ water: { duckweed: 0 }, floor: { litter: 0.35 } });
});
