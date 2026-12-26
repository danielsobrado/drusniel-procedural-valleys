import { describe, expect, it } from 'vitest';
import { normalizeProject, projectFrom, styleState } from '../src/app/ProjectState';
import { sceneRecipe } from '../src/app/sceneRecipes';
import { findSpecies, findValley, generateTree, generateValley, groundHeight, PLACEMENT_STRIDE, VALLEYS, type ValleyRecipe } from '../src/library';
import { isPlainStyle, PICTURE_STYLES } from '../src/library/three';
import { growSkeleton } from '../src/trees/TreeSkeleton';
import { pathShare } from '../src/valley/path';
import { ValleyTerrain } from '../src/valley/ValleyTerrain';

describe('picture styles', () => {
  it('leave the picture alone only when realistic', () => {
    expect(Object.entries(PICTURE_STYLES).filter(([, style]) => isPlainStyle(style)).map(([id]) => id)).toEqual(['realistic']);
    expect(PICTURE_STYLES.realistic.haze).toBe(1);
  });

  it('come with a scene that names one, and exist', () => {
    VALLEYS.forEach(({ id, style = 'realistic' }) => {
      expect(PICTURE_STYLES[style], id).toBeDefined();
      expect(projectFrom({ kind: 'scene', id }).style.id).toBe(style);
    });
  });

  it('are kept in a project, and missing from old ones without harm', () => {
    const project = projectFrom({ kind: 'scene', id: 'oak-vale' });
    expect(normalizeProject({ ...project, style: { ...styleState('grim'), contrast: 1.5 } }).style).toMatchObject({ id: 'grim', contrast: 1.5 });
    expect(normalizeProject({ ...project, style: undefined, surface: undefined })).toEqual(project);
  });
});

describe('a path', () => {
  const { recipe } = findValley('frostgard-pine-road');
  const bare = ({ land, seed }: ValleyRecipe): ValleyTerrain => new ValleyTerrain(land, seed);

  it('stays free of plants and grass', () => {
    const { placements, ground, path } = generateValley(recipe);
    const terrain = bare(recipe);
    expect(path?.values.some((value) => value > 150)).toBe(true);
    for (const { kind, id, items } of placements) {
      for (let at = 0; at < items.length; at += PLACEMENT_STRIDE) {
        const inside = Math.max(Math.abs(items[at]) - ground.size / 2, Math.abs(items[at + 2]) - ground.length / 2) < 0;
        expect(inside && pathShare(recipe, terrain, items[at], items[at + 2]) > 0, `${kind} ${id}`).toBe(false);
      }
    }
  });

  it('runs beside a stream, on dry land', () => {
    const { recipe: vale } = findValley('oak-vale');
    const walked = { ...vale, path: { width: 2, color: '#6b5a40', wear: 1 } };
    const { ground } = generateValley(walked, 129);
    const terrain = bare(walked);
    for (let z = -60; z <= 60; z += 10) {
      const spots = Array.from({ length: 600 }, (_, index) => terrain.centre(z) + (index - 300) * 0.1);
      const middle = spots.reduce((best, x) => (pathShare(walked, terrain, x, z) > pathShare(walked, terrain, best, z) ? x : best));
      expect(groundHeight(ground, middle, z)).toBeGreaterThan(ground.water ?? 0);
    }
  });

  it('changes nothing where there is none', () => {
    VALLEYS.filter(({ realm }) => realm === undefined).forEach(({ id, recipe: own }) => {
      const made = sceneRecipe(projectFrom({ kind: 'scene', id }));
      expect([made.path, made.crust, own.path, own.crust]).toEqual([undefined, undefined, undefined, undefined]);
    });
    expect(generateValley(findValley('oak-vale').recipe, 65).path).toBeUndefined();
  });

  it('and a crust reach the land from the Lab', () => {
    const project = projectFrom({ kind: 'scene', id: 'oak-vale' });
    Object.assign(project.surface, { pathWidth: 3, crust: 0.5 });
    expect(sceneRecipe(project)).toMatchObject({ path: { width: 3 }, crust: { amount: 0.5 } });
  });
});

describe('leaning trunks, dead boughs and crystals', () => {
  it('lean and carry bare wood without touching other trees', () => {
    const oak = findSpecies('oak');
    const plain = growSkeleton(oak, oak.shape, 3);
    const top = (lean: number): number => {
      const [trunk] = growSkeleton(oak, { ...oak.shape, lean }, 3).limbs;
      const [first, last] = [plain.limbs[0].points, trunk.points].map((points) => points[points.length - 1]);
      return Math.hypot(last[0] - first[0], last[2] - first[2]);
    };
    expect(top(0)).toBe(0);
    expect(top(0.2)).toBeGreaterThan(0.3);
    const wooded = growSkeleton(oak, { ...oak.shape, deadwood: 5 }, 3);
    expect(wooded.limbs.length).toBe(plain.limbs.length + 30);
    expect(wooded.bearers.length).toBe(plain.bearers.length);
  });

  it('build crystals from the numbers of a tree', () => {
    const count = (shape: object): number => generateTree({ species: 'split_crystal', seed: 2, shape }, [0]).metrics[0].wood.triangleCount;
    expect(count({ stems: 9 })).toBeGreaterThan(count({ stems: 2 }));
    expect(count({ forks: 3 })).toBeGreaterThan(count({ forks: 1 }));
    const { levels: [{ wood }] } = generateTree({ species: 'split_crystal', seed: 2 }, [0]);
    // Sharp edges: all corners of a triangle share its normal.
    expect([0, 1, 2].map((axis) => wood.normals[wood.indices[0] * 3 + axis] - wood.normals[wood.indices[2] * 3 + axis])).toEqual([0, 0, 0]);
  });
});
