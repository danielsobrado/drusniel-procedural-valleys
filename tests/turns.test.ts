import { expect, it } from 'vitest';
import { PerspectiveCamera } from 'three/webgpu';
import { ShadowTurns } from '../src/library/three/ShadowTurns';
import { VegetationKit } from '../src/library/three/VegetationKit';
import type { VegetationLayer } from '../src/library/three/VegetationLayer';
import { ViewScope } from '../src/library/three/ViewScope';
import { generateTree } from '../src/trees/generateTree';

it('lets one layer after another throw the shadows of its leaves', () => {
  const kit = new VegetationKit(undefined, 128);
  const layers = [1, 2, 3].map((seed) => kit.createTree({ species: 'birch', seed }, { levels: [2] }));
  const camera = new PerspectiveCamera(42, 1, 0.1, 5000);
  camera.position.set(0, 4, 20);
  camera.lookAt(0, 4, 0);
  const view = new ViewScope().read(camera);
  const turns = new ShadowTurns<VegetationLayer>();
  view.turns = turns;
  const thrown = (): string[] =>
    layers.map(({ object, levels }) => {
      const leaves = object.children.some((child) => child.castShadow && child.visible && (child as unknown as { material: unknown }).material === levels[0].parts[1].material);
      const simple = object.children.some((child) => child.visible && child.name === 'crown-shadow');
      return leaves === simple ? 'wrong' : leaves ? 'leaves' : 'simple';
    });
  layers.forEach((layer) => layer.update(view));
  expect(thrown()).toEqual(['simple', 'simple', 'simple']);
  turns.next()?.update(view);
  expect(thrown()).toEqual(['leaves', 'simple', 'simple']);
  // Not before the shadow map has drawn the first.
  expect(turns.next()).toBeNull();
  layers[0].leavesDrawn = true;
  turns.next()?.update(view);
  expect(thrown()).toEqual(['leaves', 'leaves', 'simple']);
  // A shadow map that rests does not hold the others up for good.
  for (let frame = 0; frame < 12; frame += 1) {
    turns.next()?.update(view);
  }
  expect(thrown()).toEqual(['leaves', 'leaves', 'leaves']);
});

it.each(['oak', 'beech', 'birch', 'spruce'])('keeps the outline of %s at every level', (species) => {
  for (const seed of [1, 2, 3, 4]) {
    const tops = generateTree({ species, seed }).levels.map(({ foliage: { positions } }) => positions.reduce((top, value, at) => (at % 3 === 1 ? Math.max(top, value) : top), 0));
    tops.forEach((top) => expect(Math.abs(top / tops[0] - 1)).toBeLessThan(0.12));
  }
});
