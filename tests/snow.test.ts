import { describe, expect, it } from 'vitest';
import { projectFrom } from '../src/app/ProjectState';
import { sceneRecipe } from '../src/app/sceneRecipes';
import { findValley, generateTree, generateValley, PLACEMENT_STRIDE, PLANT_LEVELS, generatePlant } from '../src/library';
import { createProceduralBarkPixels } from '../src/surfaces/bark';
import { SNOW_PICTURE } from '../src/trees/snowPads';
import { pathShare } from '../src/valley/path';
import { ValleyTerrain } from '../src/valley/ValleyTerrain';

const padVertices = (uvs: Float32Array): number => uvs.filter((value, at) => at % 2 === 0 && value >= SNOW_PICTURE).length;

describe('pads of snow', () => {
  const fir = (snowLoad: number) => generateTree({ species: 'fir', seed: 3, shape: { snowLoad } });

  it('lie on boughs only where a tree asks for them, and leave its sprays alone', () => {
    const [bare, laden] = [fir(0), fir(0.9)];
    expect(padVertices(bare.levels[0].foliage.uvs)).toBe(0);
    laden.levels.forEach(({ foliage }) => expect(padVertices(foliage.uvs)).toBeGreaterThan(50));
    const sprays = bare.levels[0].foliage.positions;
    expect(laden.levels[0].foliage.positions.subarray(0, sprays.length)).toEqual(sprays);
  });

  it('get lighter with distance and grow in number with the load', () => {
    const counts = fir(0.9).levels.map(({ foliage }) => padVertices(foliage.uvs));
    expect([...counts].sort((a, b) => b - a)).toEqual(counts);
    expect(padVertices(fir(0.2).levels[0].foliage.uvs)).toBeLessThan(counts[0]);
  });
});

describe('plated bark', () => {
  const { albedoHeight, resolution } = createProceduralBarkPixels({ profile: 'ribbed', resolution: 128 });
  const height = (x: number, y: number): number => albedoHeight[(y * resolution + x) * 4 + 3];

  it('has plates with deep furrows between', () => {
    const heights = Array.from({ length: resolution }, (_, x) => height(x, 40));
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(90);
  });

  it('repeats without a seam', () => {
    const step = (from: number, to: number): number => Array.from({ length: resolution }, (_, at) => Math.abs(height(at, from) - height(at, to))).reduce((sum, value) => sum + value, 0);
    const inside = Math.max(...Array.from({ length: resolution - 1 }, (_, y) => step(y, y + 1)));
    expect(step(resolution - 1, 0)).toBeLessThanOrEqual(inside * 1.2);
  });
});

describe('a sunken road through drifts', () => {
  const { recipe } = findValley('frostgard-pine-road');

  it('lies below its banks', () => {
    const level = new ValleyTerrain(recipe.land, recipe.seed);
    const cut = new ValleyTerrain(recipe.land, recipe.seed, recipe.path);
    let deepest = 0;
    for (let x = -12; x <= 12; x += 0.1) {
      deepest = Math.max(deepest, level.height(x, 20) - cut.height(x, 20));
    }
    expect(deepest).toBeCloseTo(recipe.path?.depth ?? 0, 2);
    expect(cut.height(60, 20)).toBe(level.height(60, 20));
  });

  it('keeps plants of the verge beside it or at a trunk, never on it', () => {
    const { placements } = generateValley(recipe, 65);
    const terrain = new ValleyTerrain(recipe.land, recipe.seed, recipe.path);
    const feet = placements.filter(({ kind }) => kind === 'tree').flatMap(({ items }) => Array.from({ length: items.length / PLACEMENT_STRIDE }, (_, at) => [items[at * PLACEMENT_STRIDE], items[at * PLACEMENT_STRIDE + 2]]));
    const byHand = new Set((recipe.placed ?? []).map(({ x, z }) => `${Math.fround(x)}:${Math.fround(z)}`));
    const straw = placements.filter(({ id }) => id === 'frostgard_straw_tussock').flatMap(({ items }) => Array.from({ length: items.length / PLACEMENT_STRIDE }, (_, at) => [items[at * PLACEMENT_STRIDE], items[at * PLACEMENT_STRIDE + 2]]))
      .filter(([x, z]) => !byHand.has(`${x}:${z}`));
    expect(straw.length).toBeGreaterThan(50);
    for (const [x, z] of straw) {
      expect(pathShare(recipe, terrain, x, z)).toBe(0);
      expect(pathShare(recipe, terrain, x, z, 1.8) > 0 || feet.some(([a, b]) => Math.hypot(a - x, b - z) < 3)).toBe(true);
    }
  });

  it('reaches the land from the Lab with its depth and drifts', () => {
    const made = sceneRecipe(projectFrom({ kind: 'scene', id: 'frostgard-pine-road' }));
    expect(made).toMatchObject({ path: { depth: recipe.path?.depth }, land: { drifts: recipe.land.drifts }, planting: { gathered: 1 } });
  });

  it('keeps snow between two ruts', () => {
    const { path } = generateValley(recipe, 65);
    const even = generateValley({ ...recipe, path: { ...recipe.path!, ridge: 0 } }, 65).path;
    const worn = (values: Uint8Array | undefined): number => values?.reduce((sum, value) => sum + value, 0) ?? 0;
    expect(worn(path?.values)).toBeGreaterThan(0);
    expect(worn(path?.values)).toBeLessThan(worn(even?.values) * 0.95);
  });

  it('has tussocks light enough for a whole verge', () => {
    const far = generatePlant('frostgard_straw_tussock', PLANT_LEVELS.length - 1);
    expect(far.indices.length / 3).toBeLessThan(1000);
  });
});
