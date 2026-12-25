import { BufferGeometry, Group, PerspectiveCamera } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { buildValley, createLeafPixels, generatePlant, LEAF_ALPHA_TEST, LEAF_KINDS, VALLEYS } from '../src/library';
import { createSurroundings, toGeometry, ValleyScene, VegetationKit } from '../src/library/three';

const FILES = import.meta.glob<string>('../src/**/*.ts', { query: '?raw', import: 'default', eager: true });

/** Everything a source file pulls in: files of this repository by path, packages by name. */
function sources(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) {
    return seen;
  }
  seen.add(file);
  for (const [, from] of FILES[file].matchAll(/from '([^']+)'/g)) {
    if (!from.startsWith('.')) {
      seen.add(from);
      continue;
    }
    const path = new URL(from, `file:///${file.replace('../', '')}`).pathname.replace(/^\//, '../');
    const found = [`${path}.ts`, `${path}/index.ts`].find((name) => name in FILES);
    if (found !== undefined) {
      sources(found, seen);
    }
  }
  return seen;
}

describe('the package', () => {
  it('keeps its core free of three.js and of the Lab', () => {
    const used = [...sources('../src/library/index.ts'), ...sources('../src/library/worker.ts')];
    expect(used.length).toBeGreaterThan(20);
    expect(used.filter((name) => /^three|[\\/]src[\\/](app|ui|engine|config)[\\/]/.test(name))).toEqual([]);
  });

  it('keeps its three entry free of the Lab', () => {
    const used = [...sources('../src/library/three/index.ts')];
    expect(used.filter((name) => /[\\/]src[\\/](app|ui|engine|config)[\\/]/.test(name))).toEqual([]);
  });
});

describe('leaf pictures', () => {
  it.each([...LEAF_KINDS])('%s keeps its coverage as it shrinks', (kind) => {
    const { levels, size } = createLeafPixels(kind, 128);
    const coverage = levels.map((data) => {
      let covered = 0;
      for (let at = 3; at < data.length; at += 4) {
        covered += data[at] > LEAF_ALPHA_TEST * 255 ? 1 : 0;
      }
      return covered / (data.length / 4);
    });
    expect(levels[0].length).toBe(size * size * 4);
    expect(coverage[0]).toBeGreaterThan(0.12);
    expect(coverage[0]).toBeLessThan(0.85);
    coverage.slice(1, 4).forEach((share) => expect(Math.abs(share - coverage[0])).toBeLessThan(0.08));
  });
});

describe('the three.js entry', () => {
  it('scales motion by the reach but leaves the phase alone', () => {
    const mesh = generatePlant('fern_lady', 1);
    const [one, two] = [toGeometry(mesh, 'a', 1), toGeometry(mesh, 'b', 2)].map((geometry) => geometry.getAttribute('motion').array);
    expect(two[4 * 40]).toBeCloseTo(one[4 * 40] * 2);
    expect(two[4 * 40 + 2]).toBeCloseTo(one[4 * 40 + 2]);
  });

  it('builds a whole valley, follows the camera and lets go of it', () => {
    const kit = new VegetationKit();
    const valley = new ValleyScene(kit, buildValley(VALLEYS[0].recipe), { surroundings: true });
    const camera = new PerspectiveCamera(50, 1, 0.1, 500);
    camera.position.set(0, valley.heightAt(0, 0) + 2, 0);
    camera.updateMatrixWorld();
    valley.update(camera);
    expect(valley.object).toBeInstanceOf(Group);
    valley.object.traverse((child) => {
      const { geometry } = child as unknown as { geometry?: BufferGeometry };
      if (geometry?.getAttribute('position') !== undefined) {
        expect(Array.from(geometry.getAttribute('position').array).every(Number.isFinite), child.name).toBe(true);
      }
    });
    expect(() => {
      valley.dispose();
      kit.dispose();
    }).not.toThrow();
  });

  it('has hills without holes for any valley', () => {
    for (const { recipe } of VALLEYS) {
      const { geometry } = createSurroundings(recipe, []);
      expect(Array.from(geometry.getAttribute('position').array).every(Number.isFinite), recipe.grass).toBe(true);
    }
  });

  it('shows a single tree', () => {
    const kit = new VegetationKit();
    const layer = kit.createTree({ species: 'birch', seed: 2 });
    expect(layer.count).toBe(1);
    expect(layer.extent.radius).toBeGreaterThan(2);
    layer.dispose();
    kit.dispose();
  });
});
