import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { expect, it } from 'vitest';
import { raysOf, sunOnScreen } from '../src/library/three/air/sunView';
import { INSTANCE_FOOTING, INSTANCE_SOIL } from '../src/library/three/looks/feet';
import { VegetationKit } from '../src/library/three/VegetationKit';
import { ViewScope } from '../src/library/three/ViewScope';

const camera = new PerspectiveCamera(50, 1.6, 0.1, 5000);
camera.position.set(0, 2, 0);
camera.lookAt(0, 2, -10);
camera.updateMatrixWorld();
const sun = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z).normalize();
const rays = (direction: Vector3): number => raysOf(sunOnScreen(direction, camera), direction.y);

it('finds the sun in the picture', () => {
  const { u, v, ahead } = sunOnScreen(sun(0, 0, -1), camera);
  expect([u, v, ahead].map((part) => Math.round(part * 100) / 100)).toEqual([0.5, 0.5, 1]);
  expect(sunOnScreen(sun(0.2, 0.2, -1), camera).u).toBeGreaterThan(0.5);
  expect(sunOnScreen(sun(0.2, 0.2, -1), camera).v).toBeLessThan(0.5);
});

it('draws rays round a low sun in view, and none behind the eye or at noon', () => {
  expect(rays(sun(0, 0.2, -1))).toBeCloseTo(1);
  expect(rays(sun(0, 0.2, 1))).toBe(0);
  expect(rays(sun(0, 3, -1))).toBe(0);
  expect(rays(sun(1, 0.1, -0.1))).toBe(0);
});

it('tells every plant the slope and soil it stands on', () => {
  const layer = new VegetationKit(undefined, 128).createTree({ species: 'birch', seed: 2 }, { levels: [1] });
  const attributes = (): readonly number[][] => {
    layer.update(new ViewScope().read(camera));
    const { geometry } = layer.levels[0].parts[0];
    return [INSTANCE_FOOTING, INSTANCE_SOIL].map((name) => {
      const attribute = geometry.getAttribute(name);
      return [attribute.getX(0), attribute.getY(0), attribute.getZ(0)].map((value) => Math.round(value * 1000) / 1000);
    });
  };
  const upright = Float32Array.of(4, 0, -20, 0, 1, 0.5, 0.5, 0, 0);
  layer.setPlacements(upright, () => ({ slope: [0.5, -0.25], color: [0.1, 0.2, 0.3] }));
  expect(attributes()).toEqual([[0.5, -0.25, 7], [0.1, 0.2, 0.3]]);
  layer.setPlacements(upright);
  expect(attributes()).toEqual([[0, 0, 0], [-1, 0, 0]]);
});
