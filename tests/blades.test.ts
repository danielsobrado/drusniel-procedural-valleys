import { describe, expect, it } from 'vitest';
import { createBladeTemplate, createStems, drawnStems, GRASSES, standHeight, TILE_SIZE, tuftOccupancy } from '../src/library';

describe('grass', () => {
  const reach = { near: 8, far: 66 };

  it('keeps stems inside their tile and in a fixed order', () => {
    const { stems } = createStems(2000);
    expect(stems).toEqual(createStems(2000).stems);
    expect(stems.every(Number.isFinite)).toBe(true);
    const spots = new Set<string>();
    for (let at = 0; at < stems.length; at += stems.length / 2000) {
      expect(Math.abs(stems[at])).toBeLessThanOrEqual(TILE_SIZE);
      spots.add(`${stems[at].toFixed(4)},${stems[at + 1].toFixed(4)}`);
    }
    expect(spots.size).toBeGreaterThan(1950);
  });

  it('thins with distance and never adds stems', () => {
    let last = Infinity;
    for (let distance = 0; distance < 70; distance += 2) {
      const drawn = drawnStems(8000, distance, reach);
      expect(drawn).toBeLessThanOrEqual(last);
      last = drawn;
    }
    expect(last).toBeLessThan(800);
  });

  it('stands within its settings', () => {
    for (const { settings } of GRASSES) {
      for (let step = 0; step < 60; step += 1) {
        const height = standHeight(settings, step * 1.7, step * -2.3);
        expect(height).toBeGreaterThan(0);
        expect(height).toBeLessThan(settings.tallHeight * 2);
      }
    }
    expect(tuftOccupancy(3.2, 8.1)).toBe(tuftOccupancy(3.2, 8.1));
  });

  it('has lighter blades with fewer segments', () => {
    expect(createBladeTemplate(2).indices.length).toBeLessThan(createBladeTemplate(5).indices.length);
  });
});
