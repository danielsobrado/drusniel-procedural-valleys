import { describe, expect, it } from 'vitest';
import { projectFrom } from '../src/app/ProjectState';
import { findValley, VALLEYS } from '../src/library';
import { ribbonSamples } from '../src/library/three/air/auroraRibbon';
import { broken } from '../src/valley/crags';
import { ValleyTerrain } from '../src/valley/ValleyTerrain';

describe('broken rock', () => {
  it('leaves land alone that does not ask for it, and low banks of land that does', () => {
    expect(broken(30, 12, -40, 0)).toBe(30);
    expect(broken(1.5, 12, -40, 1)).toBe(1.5);
    const { land, seed } = findValley('oak-vale').recipe;
    const [plain, asked] = [new ValleyTerrain(land, seed), new ValleyTerrain({ ...land, crags: 0 }, seed)];
    expect(asked.height(60, -20)).toBe(plain.height(60, -20));
  });

  it('cuts high sides without pushing them below their foot', () => {
    const heights = Array.from({ length: 200 }, (_, index) => broken(30, index * 1.7, index * -0.9, 1));
    expect(Math.min(...heights)).toBeGreaterThan(0);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(8);
  });
});

describe('the ribbon of northern light', () => {
  it('has samples that lie close enough to run into one another', () => {
    const { spots, looks } = ribbonSamples(72);
    for (let index = 1; index < spots.length; index += 1) {
      const gap = Math.hypot(spots[index].x - spots[index - 1].x, spots[index].y - spots[index - 1].y);
      expect(gap).toBeLessThan(1.8 * Math.max(spots[index].w, spots[index - 1].w));
    }
    expect(Math.min(...looks.map(({ x }) => x))).toBeGreaterThanOrEqual(0);
  });

  it('stands over the fjord only', () => {
    const asked = VALLEYS.filter(({ id }) => {
      const { light, land } = projectFrom({ kind: 'scene', id });
      return light.ribbon + land.crags + land.peaks > 0;
    });
    expect(asked.map(({ id }) => id)).toEqual(['frostgard-fjord']);
  });
});
