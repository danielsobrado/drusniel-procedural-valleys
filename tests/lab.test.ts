import { describe, expect, it, vi } from 'vitest';
import { normalizeProject, projectFrom, starterProject } from '../src/app/ProjectState';
import { sceneRecipe } from '../src/app/sceneRecipes';
import { createShareLink, readShareLink } from '../src/app/ShareLink';
import { AppState } from '../src/app/AppState';
import { LAB_PRESETS } from '../src/config/interfaceConfig';
import { generateValley, GRASSES, PLANTS, TREE_SPECIES, VALLEYS } from '../src/library';

const origins = [
  ...LAB_PRESETS.map(({ id }) => ({ kind: 'preset' as const, id })),
  ...VALLEYS.map(({ id }) => ({ kind: 'scene' as const, id })),
  ...[...TREE_SPECIES, ...PLANTS].map(({ id }) => ({ kind: 'species' as const, id }))
];

describe('Lab projects', () => {
  it('open from every tile and survive a round trip', () => {
    for (const origin of origins) {
      const project = projectFrom(origin);
      expect(normalizeProject(JSON.parse(JSON.stringify(project))), origin.id).toEqual(project);
    }
  });

  it('turn rubbish into something that opens', () => {
    for (const raw of [null, 7, 'x', [], {}, { origin: { kind: 'preset', id: 'gone' }, shape: { height: 'tall' }, land: { size: NaN } }]) {
      expect(normalizeProject(raw).subject.id).toBe(starterProject().subject.id);
    }
    const wild = normalizeProject({ ...starterProject(), shape: { ...starterProject().shape, height: 1e9 } });
    expect(wild.shape.height).toBeLessThan(200);
  });

  it('travel in a link', async () => {
    const project = projectFrom({ kind: 'scene', id: 'birch-water' });
    const camera = { position: [1, 2, 3], target: [0, 1, 0] };
    const link = await createShareLink('https://example.test/lab', project, camera);
    const shared = await readShareLink(new URL(link).hash);
    expect(normalizeProject(shared?.project)).toEqual(project);
    expect(shared?.camera).toEqual(camera);
    expect(await readShareLink('#other')).toBeNull();
  });

  it('undo and redo a change', () => {
    vi.stubGlobal('window', { setTimeout: () => 0, clearTimeout: () => undefined, localStorage: { getItem: () => null, setItem: () => undefined } });
    const state = new AppState();
    const { seed } = state.state.subject;
    state.update((draft) => (draft.subject.seed = seed + 1));
    expect(state.state.subject.seed).toBe(seed + 1);
    state.undo();
    expect(state.state.subject.seed).toBe(seed);
    state.redo();
    expect(state.state.subject.seed).toBe(seed + 1);
  });

  it('make a land for each mode', () => {
    for (const mode of ['plant', 'grove', 'valley'] as const) {
      const project = { ...starterProject(), mode };
      expect(generateValley(sceneRecipe(project), 65).ground.form.every(Number.isFinite)).toBe(true);
    }
  });
});

it('stands a grass on a slope when its preset asks for one', () => {
  const heights = (id: string): number => {
    const { lowest, highest } = generateValley(sceneRecipe(projectFrom({ kind: 'preset', id })), 65).ground;
    return highest - lowest;
  };
  expect(heights('silver-grass')).toBeGreaterThan(3);
  expect(heights('summer-meadow')).toBeLessThan(0.5);
});

it('gives every tree, plant and grass an id of its own', () => {
  const ids = [...TREE_SPECIES, ...PLANTS, ...GRASSES].map(({ id }) => id);
  expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
});
