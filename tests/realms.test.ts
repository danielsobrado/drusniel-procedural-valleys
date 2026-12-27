import { describe, expect, it } from 'vitest';
import { normalizeProject, projectFrom, styleState } from '../src/app/ProjectState';
import { sceneRecipe } from '../src/app/sceneRecipes';
import { findSpecies, findValley, generateTree, generateValley, groundHeight, PLAIN_FLOOR, PLAIN_WATER, PLACEMENT_STRIDE, VALLEYS, type GeneratedValley, type ValleyRecipe } from '../src/library';
import { isPlainStyle, PICTURE_STYLES } from '../src/library/three';
import { createLeafPixels, LEAF_ALPHA_TEST, leafPictureSize } from '../src/surfaces/leaves';
import { createLitterPixels } from '../src/surfaces/litter';
import { MOSS_PICTURE } from '../src/trees/foliageMesh';
import { growSkeleton } from '../src/trees/TreeSkeleton';
import { canopyShade } from '../src/valley/canopyMap';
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
    const trees = heightsOf(bog, 'bog_cypress');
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

it('lets a scene bring its water, its floor and its snow', () => {
  expect(projectFrom({ kind: 'scene', id: 'grukmar-bog-marches' })).toMatchObject({ water: { murk: 0.9 }, light: { preset: 'murk' } });
  expect(projectFrom({ kind: 'scene', id: 'elenoria-eternal-woods' })).toMatchObject({ floor: { litter: 0.3 } });
  expect(projectFrom({ kind: 'scene', id: 'frostgard-pine-road' }).season).toMatchObject({ name: 'winter', snow: 0.85, snowClumps: 0.6 });
  expect(projectFrom({ kind: 'scene', id: 'snow-pass' }).season.snowClumps).toBe(0);
  expect(projectFrom({ kind: 'scene', id: 'oak-vale' })).toMatchObject({ water: { ...PLAIN_WATER }, floor: { ...PLAIN_FLOOR } });
});

it('bends the boughs of a crooked tree and leaves the others as they were', () => {
  const oak = findSpecies('oak');
  const grown = (crook: number) => growSkeleton(oak, { ...oak.shape, crook }, 3);
  expect(grown(0)).toEqual(growSkeleton(oak, oak.shape, 3));
  const bough = (crook: number) => grown(crook).limbs.find(({ order }) => order === 1);
  expect(bough(1)?.points).not.toEqual(bough(0)?.points);
});

it('draws small leaves at twice the pixels, with gaps that far levels keep', () => {
  expect(leafPictureSize('spray', 256)).toBe(512);
  expect(leafPictureSize('oak', 256)).toBe(256);
  const covered = (data: Uint8Array): number => data.filter((value, at) => at % 4 === 3 && value > LEAF_ALPHA_TEST * 255).length / (data.length / 4);
  for (const kind of ['spray', 'lace', 'beard'] as const) {
    const { levels } = createLeafPixels(kind, 128);
    expect(covered(levels[0])).toBeLessThan(0.45);
    expect(covered(levels[2])).toBeCloseTo(covered(levels[0]), 1);
  }
});
