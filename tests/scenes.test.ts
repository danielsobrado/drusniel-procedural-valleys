import { InstancedMesh, MeshBasicNodeMaterial, PerspectiveCamera, PlaneGeometry, Sphere, Vector3, Vector4 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { findValley, generateValley, groundHeight, PLACEMENT_STRIDE } from '../src/library';
import { GroundTiles, VegetationKit, VegetationLayer, ViewScope } from '../src/library/three';
import { sortIntoCells } from '../src/library/three/placementCells';
import { hillHeight } from '../src/valley/hills';
import { mapGrid } from '../src/valley/mapGrid';
import { ValleyTerrain } from '../src/valley/ValleyTerrain';

const scattered = (count: number, reach: number): Float32Array => {
  const items = new Float32Array(count * PLACEMENT_STRIDE);
  for (let index = 0; index < count; index += 1) {
    const angle = index * 2.4;
    const away = reach * Math.sqrt((index + 0.5) / count);
    items.set([Math.cos(angle) * away, 0, Math.sin(angle) * away, angle, 1, 0.5, 0.5, 0, 0], index * PLACEMENT_STRIDE);
  }
  return items;
};

const lookFrom = (z: number, detail: Partial<ViewScope> = {}): ViewScope => {
  const camera = new PerspectiveCamera(90, 1, 0.1, 5000);
  camera.position.set(0, 1, z);
  camera.updateMatrixWorld();
  return Object.assign(new ViewScope(), detail).read(camera);
};

/** A layer of three levels, the last one a billboard. */
function threeLevels(fades: boolean, castShadow = false): VegetationLayer {
  const part = (): { geometry: PlaneGeometry; material: MeshBasicNodeMaterial; castShadow: boolean } => {
    const geometry = new PlaneGeometry(1, 1);
    geometry.computeBoundingSphere();
    return { geometry, material: new MeshBasicNodeMaterial(), castShadow };
  };
  return new VegetationLayer({
    name: 'three',
    far: 400,
    fades,
    levels: [
      { parts: [part()], from: 0, detail: 0 },
      { parts: [part()], from: 50, detail: 3 },
      { parts: [part()], from: 100, detail: 4, billboard: true }
    ]
  });
}

const drawn = (layer: VegetationLayer): number[] => layer.load.map(({ plants }) => plants);

describe('long valleys', () => {
  it('make a map of whole tiles as long as asked for', () => {
    expect(mapGrid({ size: 180 }, 257)).toMatchObject({ rows: 257, columns: 257 });
    const { rows, step, length } = mapGrid({ size: 220, length: 1200 }, 257);
    expect((rows - 1) % 64).toBe(0);
    expect(length).toBeCloseTo((rows - 1) * step);
    expect(Math.abs(length - 1200)).toBeLessThan(32 * step + 1);
  });

  it('go on without a step from the map to the hills', () => {
    const { recipe } = findValley('great-pass');
    const { ground, recipe: made } = generateValley(recipe, 129);
    const terrain = new ValleyTerrain(made.land, made.seed);
    for (const [x, z] of [[-130, 300], [130, -500], [20, ground.length / 2], [-60, -ground.length / 2]]) {
      expect(Math.abs(hillHeight(terrain, x, z) - groundHeight(ground, x, z))).toBeLessThan(0.5);
    }
  });

  it('plant woods on the hills only when asked to', () => {
    const { recipe } = findValley('oak-vale');
    const outside = (backdrop: number): number =>
      generateValley({ ...recipe, planting: { ...recipe.planting, backdrop } }, 65)
        .placements.filter(({ kind }) => kind === 'tree')
        .reduce((sum, { items }) => sum + Array.from({ length: items.length / PLACEMENT_STRIDE }, (_, index) => index * PLACEMENT_STRIDE).filter((at) => Math.max(Math.abs(items[at]), Math.abs(items[at + 2])) > 90).length, 0);
    expect(outside(0)).toBe(0);
    expect(outside(1)).toBeGreaterThan(200);
  });

  it('draw far ground with fewer triangles and no holes', () => {
    const { ground } = generateValley({ ...findValley('long-vale').recipe, understory: [] });
    const tiles = new GroundTiles(ground, new MeshBasicNodeMaterial());
    const count = (): number => tiles.object.children.reduce((sum, child) => sum + ((child as InstancedMesh).geometry.getIndex()?.count ?? 0) / 3, 0);
    tiles.update(new Vector3(0, 0, 0), 1000);
    const full = count();
    tiles.update(new Vector3(0, 0, ground.length / 2), 1);
    expect(count()).toBeLessThan(full * 0.35);
    for (const child of tiles.object.children) {
      const { geometry } = child as InstancedMesh;
      const points = geometry.getAttribute('position').count;
      expect(Array.from(geometry.getIndex()?.array ?? []).every((index) => index < points)).toBe(true);
    }
    tiles.dispose();
  });
});

describe('layers with many levels', () => {
  it('keep every plant when they are sorted into cells', () => {
    const items = scattered(500, 300);
    const { cells, order, items: sorted } = sortIntoCells(items, new Sphere(new Vector3(0, 1, 0), 2));
    expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: 500 }, (_, index) => index));
    expect(cells.reduce((sum, { start, end }) => sum + end - start, 0)).toBe(500);
    order.forEach((from, to) => expect(sorted[to * PLACEMENT_STRIDE]).toBe(items[from * PLACEMENT_STRIDE]));
    for (const { start, end, sphere } of cells) {
      for (let index = start; index < end; index += 1) {
        expect(sphere.containsPoint(new Vector3().fromArray(sorted, index * PLACEMENT_STRIDE))).toBe(true);
      }
    }
  });

  it('draw every plant in view once without a fade', () => {
    const layer = threeLevels(true);
    layer.setPlacements(scattered(800, 150));
    layer.update(lookFrom(400, { blend: 0, detail: 4 }));
    expect(drawn(layer).reduce((sum, plants) => sum + plants, 0)).toBe(800);
  });

  it('share the pixels of a fading plant between two levels', () => {
    const layer = threeLevels(true);
    layer.setPlacements(Float32Array.of(0, 1, 5, 0, 1, 0.5, 0.5, 0, 0));
    layer.update(lookFrom(100, { blend: 0.2 }));
    expect(drawn(layer)).toEqual([0, 1, 1]);
    const [out, into] = [1, 2].map((level) => (layer.object.children[level] as InstancedMesh).geometry.getAttribute('instanceSeed').getZ(0));
    expect(into).toBeCloseTo(0.75);
    expect(out).toBeCloseTo(-0.75);
  });

  it('bring billboards nearer, or leave them out', () => {
    const layer = threeLevels(true);
    layer.setPlacements(Float32Array.of(0, 1, 0, 0, 1, 0.5, 0.5, 0, 0));
    layer.update(lookFrom(200, { billboards: false }));
    expect(drawn(layer)).toEqual([0, 1, 0]);
    layer.update(lookFrom(40, { billboardReach: 0.3 }));
    expect(drawn(layer)).toEqual([0, 0, 1]);
    layer.update(lookFrom(20, { billboardReach: 0.3 }));
    expect(drawn(layer)).toEqual([1, 0, 0]);
  });

  it('leave plants beyond the shadow map out of it', () => {
    const layer = threeLevels(true, true);
    layer.setPlacements(Float32Array.of(0, 1, 90, 0, 1, 0.5, 0.5, 0, 0, 0, 1, -300, 0, 1, 0.5, 0.5, 0, 0));
    const casts = (): boolean[] => layer.object.children.map((child) => child.castShadow);
    layer.update(lookFrom(100, { shadowArea: new Vector4(0, 0, 90, 40) }));
    expect(drawn(layer)).toEqual([1, 0, 1]);
    expect(casts()).toEqual([true, false, false]);
    layer.update(lookFrom(100));
    expect(casts()).toEqual([true, false, true]);
  });

  it('give each plant a level of its own', () => {
    const layer = threeLevels(false);
    layer.setPlacements(scattered(3, 200));
    layer.fixedLevel = [2, 0, null];
    layer.update(lookFrom(1));
    expect(drawn(layer).reduce((sum, plants) => sum + plants, 0)).toBeGreaterThanOrEqual(2);
    expect(drawn(layer)[2]).toBeGreaterThanOrEqual(1);
  });

  it('do without billboards until a kit has a renderer', () => {
    const kit = new VegetationKit();
    const layer = kit.createTree({ species: 'birch', seed: 1 }, { levels: [2, 3] });
    expect(layer.levels.map(({ detail }) => detail)).toEqual([2, 3]);
    expect(kit.billboardBytes).toBe(0);
    layer.dispose();
    kit.dispose();
  });
});
