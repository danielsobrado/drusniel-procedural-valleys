import { describe, expect, it } from 'vitest';
import { normalizeProject, projectFrom } from '../src/app/ProjectState';
import { sceneRecipe } from '../src/app/sceneRecipes';
import { findSpecies, findValley, generateTree, generateValley, groundHeight, VALLEYS } from '../src/library';
import { LIGHTS } from '../src/library/three';
import { GlowMap, glowersOf } from '../src/library/three/GlowMap';
import { isFungus } from '../src/trees/fungusMesh';
import { controlGroups } from '../src/ui/ParameterCatalog';
import { hillHeight } from '../src/valley/hills';
import { roofHeight } from '../src/valley/roof';
import { ValleyTerrain } from '../src/valley/ValleyTerrain';

const deep = findValley('umbrakor-fungus-deep');

describe('a cavern', () => {
  const { recipe, start } = deep;
  const terrain = new ValleyTerrain(recipe.land, recipe.seed);

  it('has rock above the river and no gap to the sky anywhere round it', () => {
    for (let z = -70; z <= 70; z += 10) {
      expect(roofHeight(recipe, terrain.centre(z), z)).toBeGreaterThan(6);
    }
    for (let turn = 0; turn < 360; turn += 5) {
      const [x, z] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
      const most = Math.max(Math.abs(x), Math.abs(z));
      const [farX, farZ] = [(x / most) * 157, (z / most) * 157];
      expect(roofHeight(recipe, farX, farZ), `${turn}`).toBeLessThan(hillHeight(terrain, farX, farZ));
    }
  });

  it('leaves room for whoever begins a walk', () => {
    const { ground } = generateValley(recipe, 129);
    const { x, z } = start ?? { x: 0, z: 0 };
    expect(roofHeight(recipe, x, z) - groundHeight(ground, x, z)).toBeGreaterThan(8);
  });
});

describe('fungi', () => {
  const top = (id: string, shape: object): number => generateTree({ species: id, seed: 2, shape }, [0]).metrics[0].wood.triangleCount;

  it('grow from the numbers of a tree', () => {
    expect(isFungus(findSpecies('lantern_cap'))).toBe(true);
    expect(isFungus(findSpecies('split_crystal'))).toBe(false);
    expect(top('lantern_cap', { vines: 40 })).toBeGreaterThan(top('lantern_cap', { vines: 0 }));
    expect(top('lantern_cap', { tiers: 4 })).toBeGreaterThan(top('lantern_cap', { tiers: 0 }));
    expect(top('ember_cup', { stems: 9 })).toBeGreaterThan(top('ember_cup', { stems: 2 }));
    const wide = (crownWidth: number): number => generateTree({ species: 'veil_bell', seed: 2, shape: { crownWidth, stems: 1 } }, [0]).metrics[0].wood.max[0];
    expect(wide(0.4)).toBeGreaterThan(wide(0.2));
  });

  it('light the land they stand on, and only that', () => {
    const map = new GlowMap();
    expect(map.set(generateValley(deep.recipe, 65)).length).toBeGreaterThan(40);
    const { placements, recipe } = generateValley(findValley('wyrmreach-gray-crust').recipe, 65);
    expect(glowersOf(placements, recipe)).toEqual([]);
    map.dispose();
  });
});

describe('fair weather, waves and spores', () => {
  it('stay off where nobody asks for them', () => {
    const asks = (key: 'cumulus' | 'cloudShade' | 'spores'): string[] => Object.entries(LIGHTS).filter(([, light]) => (light[key] ?? 0) > 0).map(([id]) => id);
    expect([asks('cumulus'), asks('cloudShade'), asks('spores')]).toEqual([['fair'], ['fair'], ['depths']]);
    VALLEYS.filter(({ id }) => !['lumeshire-grain-march', 'umbrakor-fungus-deep'].includes(id)).forEach(({ id }) => {
      expect(projectFrom({ kind: 'scene', id })).toMatchObject({ light: { cumulus: 0, cloudShade: 0, spores: 0 }, grass: { waves: 0 }, land: { roof: 0 }, surface: { fields: 0 } });
    });
  });

  it('reach a project and its land, survive saving and have controls', () => {
    for (const id of ['lumeshire-grain-march', 'umbrakor-fungus-deep']) {
      const project = projectFrom({ kind: 'scene', id });
      expect(normalizeProject(JSON.parse(JSON.stringify(project)))).toEqual(project);
      const ids = controlGroups(project).flatMap(({ controls }) => controls.map((control) => control.id));
      expect(ids).toEqual(expect.arrayContaining(['light.cumulus', 'light.cloudShade', 'light.spores', 'grass.waves', 'land.roof', 'surface.fields', 'leaf.glow']));
    }
    expect(sceneRecipe(projectFrom({ kind: 'scene', id: 'lumeshire-grain-march' })).fields).toBe(62);
    expect(sceneRecipe(projectFrom({ kind: 'scene', id: 'umbrakor-fungus-deep' })).land.roof).toBe(27);
  });
});
