import { describe, expect, it } from 'vitest';
import { createBladeTemplate, createPlumePixels, createPlumeTemplate, createStems, drawnStems, findGrass, GRASSES, PLUME_DETAILS, simplerPlume, soilShade, standHeight, TILE_SIZE, tuftOccupancy } from '../src/library';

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

  it('has lighter plumes far away and with fewer joints', () => {
    const triangles = PLUME_DETAILS.map((detail) => createPlumeTemplate(detail).indices.length / 3);
    expect(triangles).toEqual([...triangles].sort((a, b) => b - a));
    for (const detail of PLUME_DETAILS) {
      const { positions, indices } = createPlumeTemplate(simplerPlume(detail, 3));
      expect(indices.length / 3).toBeLessThanOrEqual(createPlumeTemplate(detail).indices.length / 3);
      expect(Math.max(...indices)).toBe(positions.length / 3 - 1);
    }
  });

  it('draws threads with gaps between them, the same each time', () => {
    const { data, width, height } = createPlumePixels(128, 128);
    expect(createPlumePixels(128, 128).data).toEqual(data);
    const covered = data.filter((_, index) => index % 4 === 3).filter((alpha) => alpha > 128).length / (width * height);
    expect(covered).toBeGreaterThan(0.2);
    expect(covered).toBeLessThan(0.9);
  });

  it('keeps plumes and dark soil to the grasses that ask for them', () => {
    expect(GRASSES.filter(({ settings }) => settings.plumes > 0).map(({ id }) => id)).toEqual(['silver_grass']);
    expect(soilShade(findGrass('hay').settings.tallHeight)).toBe(0);
  });
});
