import { describe, expect, it } from 'vitest';
import { normalizeProject, projectFrom } from '../src/app/ProjectState';
import { findValley, generateValley, groundHeight, PLACEMENT_STRIDE, VALLEYS } from '../src/library';
import { LIGHTS } from '../src/library/three';
import { controlGroups } from '../src/ui/ParameterCatalog';
import { shoreRocks } from '../src/valley/headland';
import { hillHeight } from '../src/valley/hills';
import { buildRocks } from '../src/valley/rockMesh';
import { ValleyTerrain } from '../src/valley/ValleyTerrain';

const COASTS = ['frostgard-fjord', 'wyrmreach-storm-coast'] as const;

describe('a step across the valley', () => {
  it('leaves the land before it alone and lifts what lies behind', () => {
    const { land, seed } = findValley('oak-vale').recipe;
    const [plain, stepped] = [new ValleyTerrain(land, seed), new ValleyTerrain({ ...land, step: 2, stepAt: 10 }, seed)];
    for (const x of [-30, 0, 30]) {
      expect(stepped.height(x, 20)).toBe(plain.height(x, 20));
      expect(stepped.height(x, -20) - plain.height(x, -20)).toBeCloseTo(2);
    }
  });
});

describe('a sea', () => {
  it('leaves valleys without one as they were', () => {
    const { land, seed } = findValley('oak-vale').recipe;
    const [plain, dry] = [new ValleyTerrain(land, seed), new ValleyTerrain({ ...land, sea: 0, shore: 20, bluff: 5 }, seed)];
    for (const [x, z] of [[0, 0], [30, -60], [-70, 80]]) {
      expect(dry.height(x, z)).toBe(plain.height(x, z));
      expect(plain.drowned(x, z)).toBe(0);
    }
  });

  it.each(COASTS)('lies before the land of %s and reaches the horizon', (id) => {
    const { recipe, start } = findValley(id);
    const { ground } = generateValley(recipe, 129);
    const terrain = new ValleyTerrain(recipe.land, recipe.seed, recipe.path);
    const water = ground.water as number;
    expect(groundHeight(ground, terrain.centre(-70), -70)).toBeLessThan(water - 1);
    expect(hillHeight(terrain, terrain.centre(-300), -300)).toBeLessThan(water - 1);
    expect(start).toBeDefined();
  });

  it.each(COASTS)('has a shore without steps in %s', (id) => {
    const { land, seed } = findValley(id).recipe;
    const terrain = new ValleyTerrain(land, seed);
    for (let x = -80; x <= 80; x += 8) {
      for (let z = (land.shore ?? 0) - 40; z < (land.shore ?? 0) + 20; z += 0.5) {
        // Half a metre of way, and what the ragged edge of the shore adds to it.
        expect(Math.abs(terrain.offshore(x, z + 0.5) - terrain.offshore(x, z))).toBeLessThan(2.5);
      }
    }
  });

  it.each(COASTS)('keeps trees and shrubs of %s out of the water', (id) => {
    const { recipe } = findValley(id);
    const { placements, ground } = generateValley(recipe, 129);
    const terrain = new ValleyTerrain(recipe.land, recipe.seed, recipe.path);
    placements.filter(({ kind, id: own }) => kind !== 'plant' && own !== 'split_crystal').forEach(({ items }) => {
      for (let at = 0; at < items.length; at += PLACEMENT_STRIDE) {
        if (Math.max(Math.abs(items[at]) - ground.size / 2, Math.abs(items[at + 2]) - ground.length / 2) < 0) {
          expect(terrain.height(items[at], items[at + 2])).toBeGreaterThan(ground.water as number);
        }
      }
    });
  });
});

describe('a headland', () => {
  const { land, seed } = findValley('wyrmreach-storm-coast').recipe;
  const terrain = new ValleyTerrain(land, seed);

  it('is left out of land that has none', () => {
    const plain = new ValleyTerrain({ ...land, headland: 0, rocks: 0 }, seed);
    expect(plain.headland).toBeNull();
    expect(shoreRocks(plain, seed)).toEqual([]);
    expect(terrain.height(60, 10)).toBe(plain.height(60, 10));
  });

  it('rises out of the sea and keeps the ground below its rock', () => {
    const headland = terrain.headland as NonNullable<typeof terrain.headland>;
    const [x, z] = headland.outward(headland.length * 0.4, 0);
    expect(headland.height(x, z)).toBeGreaterThan(15);
    expect(headland.footing(x, z)).toBeLessThanOrEqual(headland.height(x, z));
    const [along, across] = headland.inward(...headland.outward(12, -7));
    expect([along, across]).toEqual([expect.closeTo(12), expect.closeTo(-7)]);
  });

  it('has a sound mesh that is the same every time, and a lighter one', () => {
    const rocks = shoreRocks(terrain, seed);
    expect(shoreRocks(new ValleyTerrain(land, seed), seed)).toEqual(rocks);
    const [fine, coarse] = [buildRocks(terrain, rocks), buildRocks(terrain, rocks, 1.75)];
    expect(coarse.indices.length).toBeLessThan(fine.indices.length * 0.6);
    expect(fine.positions.every(Number.isFinite) && fine.normals.every(Number.isFinite)).toBe(true);
    expect(fine.indices.reduce((most, index) => Math.max(most, index), 0)).toBe(fine.shades.length - 1);
  });
});

it('leans all scrub of a windy coast the same way', () => {
  const { placements } = generateValley(findValley('wyrmreach-storm-coast').recipe, 65);
  const leans = placements.filter(({ id }) => id === 'salt_thorn').flatMap(({ items }) => Array.from({ length: items.length / PLACEMENT_STRIDE }, (_, index) => items[index * PLACEMENT_STRIDE + 7]));
  expect(leans.length).toBeGreaterThan(20);
  expect(Math.min(...leans)).toBeGreaterThan(0.4);
});

describe('northern lights, ice, swell and spray', () => {
  it('are off unless a light or a scene asks for them', () => {
    expect(Object.entries(LIGHTS).filter(([, { aurora = 0, stars = 0 }]) => aurora + stars > 0).map(([id]) => id)).toEqual(['polar', 'boreal']);
    VALLEYS.filter(({ id }) => !(COASTS as readonly string[]).includes(id)).forEach(({ id }) => {
      expect(projectFrom({ kind: 'scene', id })).toMatchObject({ light: { aurora: 0, stars: 0 }, water: { ice: 0, swell: 0, breakers: 0, foam: 0, spray: 0 }, land: { sea: 0, headland: 0, rocks: 0 }, surface: { pathPuddles: 0 } });
    });
  });

  it('reach a project from its scene, survive saving and have controls', () => {
    const fjord = projectFrom({ kind: 'scene', id: 'frostgard-fjord' });
    expect(fjord).toMatchObject({ light: { aurora: 1, ribbon: 1, stars: 0.7 }, water: { ice: 1 } });
    const coast = projectFrom({ kind: 'scene', id: 'wyrmreach-storm-coast' });
    expect(coast).toMatchObject({ water: { foam: 0.7, breakers: 1 }, wind: { bearing: 15 }, style: { id: 'storm' } });
    expect(normalizeProject(JSON.parse(JSON.stringify(coast)))).toEqual(coast);
    const ids = controlGroups(coast).flatMap(({ controls }) => controls.map(({ id }) => id));
    expect(ids).toEqual(expect.arrayContaining(['light.aurora', 'light.stars', 'water.ice', 'water.swell', 'water.foam', 'water.spray', 'land.sea', 'planting.swept']));
  });
});
