import { describe, expect, it } from 'vitest';
import { projectFrom } from '../src/app/ProjectState';
import { ColliderMap, findValley, generateValley, PLACEMENT_STRIDE, PLAIN_FLOOR, PLAIN_WATER, valleyColliders, VALLEYS, walkStart } from '../src/library';
import { LIGHTS } from '../src/library/three/air/lights';
import { pathShare } from '../src/valley/path';
import { ValleyTerrain } from '../src/valley/ValleyTerrain';

const valley = generateValley(findValley('oak-vale').recipe);
const colliders = valleyColliders(valley);

describe('scenes in a game', () => {
  it('names a light that exists for every scene', () => {
    expect(VALLEYS.filter(({ light }) => LIGHTS[light.preset] === undefined)).toEqual([]);
  });

  it('has trunks and large stones in the way, and nothing that is stepped over', () => {
    expect(new Set(colliders.map(({ kind }) => kind))).toEqual(new Set(['trunk', 'stone']));
    expect(colliders.every(({ radius, height }) => radius > 0.02 && radius < 4 && height > 0.4)).toBe(true);
    expect(colliders.some(({ id }) => id === 'stone_cobbles')).toBe(false);
  });

  it('puts a walker beside a trunk, not into it', () => {
    const map = new ColliderMap(colliders);
    const trunk = colliders.find(({ x, z }) => map.near(x, z).filter((other) => Math.hypot(other.x - x, other.z - z) < 3).length === 1)!;
    const place = map.clear(trunk.x + 0.01, trunk.z, 0.3);
    expect(Math.hypot(place.x - trunk.x, place.z - trunk.z)).toBeCloseTo(trunk.radius + 0.3, 5);
    expect(map.clear(trunk.x + trunk.radius + 0.5, trunk.z, 0.3)).toEqual({ x: trunk.x + trunk.radius + 0.5, z: trunk.z });
  });

  it('starts a walk where nothing stands', () => {
    for (const { recipe, start } of VALLEYS.filter(({ recipe: { land } }) => land.length === undefined)) {
      if (start === undefined) {
        const { x, z } = walkStart(recipe);
        expect(new ColliderMap(valleyColliders(generateValley(recipe))).clear(x, z, 0.5)).toEqual({ x, z });
      }
    }
  });

  it('starts from the same water and floor as the Lab', () => {
    expect(projectFrom({ kind: 'scene', id: 'oak-vale' })).toMatchObject({ water: PLAIN_WATER, floor: PLAIN_FLOOR, leaf: { transmission: 0.75, wrap: 0.45, canopy: 0, flecks: 1 } });
  });

  it('keeps stones off a path', () => {
    const { recipe } = findValley('oak-vale');
    const walked = { ...recipe, planting: { ...recipe.planting, stoneDensity: 12 }, path: { width: 3, color: '#6b5a40', wear: 1 } };
    const terrain = new ValleyTerrain(walked.land, walked.seed);
    const stones = generateValley(walked, 65).placements.filter(({ id }) => id.startsWith('stone_'));
    expect(stones.length).toBeGreaterThan(0);
    stones.forEach(({ items }) => {
      for (let at = 0; at < items.length; at += PLACEMENT_STRIDE) {
        expect(pathShare(walked, terrain, items[at], items[at + 2])).toBe(0);
      }
    });
  });
});
