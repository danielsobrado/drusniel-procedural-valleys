import { describe, expect, it } from 'vitest';
import { generatePlant, PLANT_LEVELS, plantLabel, PLANTS } from '../src/library';

describe('understory plants', () => {
  it('have unique ids and labels to show', () => {
    expect(new Set(PLANTS.map(({ id }) => id)).size).toBe(PLANTS.length);
    PLANTS.forEach(({ id }) => expect(plantLabel(id).length).toBeGreaterThan(2));
  });

  it.each(PLANTS.map(({ id }) => id))('%s is sound at every level and never gets heavier', (id) => {
    const meshes = PLANT_LEVELS.map((_, level) => generatePlant(id, level));
    meshes.forEach(({ positions, normals, colors, motion, indices }) => {
      expect(indices.length).toBeGreaterThan(0);
      for (const values of [positions, normals, colors, motion]) {
        expect(values.every(Number.isFinite)).toBe(true);
      }
      expect(indices.every((index) => index < positions.length / 3)).toBe(true);
    });
    meshes.slice(1).forEach((mesh, level) => expect(mesh.indices.length).toBeLessThanOrEqual(meshes[level].indices.length));
  });

  it('are the same every time', () => {
    expect(generatePlant('fern_lady', 1).positions).toEqual(generatePlant('fern_lady', 1).positions);
  });
});
