import { DirectionalLight, PerspectiveCamera } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { normalizeProject, projectFrom } from '../src/app/ProjectState';
import { FEATURE_TEXTS, featureDefaults } from '../src/config/labConfig';
import { createTreeMaterials } from '../src/library/three/materials';
import { CROWN_SHADOW_LAYER, crownProfile, receiveCrownShadows } from '../src/library/three/crownShadow';
import { VegetationEnvironment } from '../src/library/three/environment';
import { FEATURES, LOOK_FEATURES } from '../src/library/three/features';
import { blendCrownNormals } from '../src/library/three/looks/crownNormals';
import { LOOK_VALUES } from '../src/library/three/looks/values';
import { SurfaceTextures } from '../src/library/three/textures';
import { VegetationKit } from '../src/library/three/VegetationKit';
import type { VegetationLayer } from '../src/library/three/VegetationLayer';
import { ViewScope } from '../src/library/three/ViewScope';
import { findSpecies } from '../src/trees/species';
import { controlGroups } from '../src/ui/ParameterCatalog';

const casting = (layer: VegetationLayer, name: string): boolean =>
  layer.object.children.some((child) => child.visible && child.castShadow && child.name === name);

function lookAt(distance: number): ViewScope {
  const camera = new PerspectiveCamera(42, 1, 0.1, 5000);
  camera.position.set(0, 4, distance);
  camera.lookAt(0, 4, 0);
  return new ViewScope().read(camera);
}

/** Savings that change shaders, and are on from the start. */
const COMPILED_SAVINGS = 'noisePicture+grassField';

describe('features', () => {
  it('has a text and a switch for each, and nothing else', () => {
    expect(Object.keys(FEATURE_TEXTS).sort()).toEqual([...FEATURES].sort());
    const ids = controlGroups(projectFrom({ kind: 'species', id: 'oak' })).flatMap(({ controls }) => controls.map(({ id }) => id));
    FEATURES.forEach((id) => expect(ids).toContain(`features.${id}`));
  });

  it('starts as configured, keeps saved switches and ignores what it does not know', () => {
    expect(projectFrom({ kind: 'species', id: 'oak' }).features).toEqual(featureDefaults());
    const { features } = normalizeProject({ features: { sunFlecks: !featureDefaults().sunFlecks, rimGlow: 'yes', other: true } });
    expect(features).toEqual({ ...featureDefaults(), sunFlecks: !featureDefaults().sunFlecks });
  });

  it('makes shaders again for a look and not for a saving, until the material is gone', () => {
    const environment = new VegetationEnvironment();
    const { foliage } = createTreeMaterials(findSpecies('oak'), new SurfaceTextures(128), environment);
    const looks = (): string | undefined => foliage.customProgramCacheKey().split('|')[1];
    const { version } = foliage;
    expect(looks()).toBe(COMPILED_SAVINGS);
    expect(environment.setFeatures({ crownShadows: true })).toBe(false);
    expect(foliage.version).toBe(version);
    for (const id of LOOK_FEATURES) {
      expect(environment.setFeatures({ [id]: true })).toBe(true);
    }
    expect(foliage.version).toBe(version + LOOK_FEATURES.length);
    expect(looks()).toBe([...LOOK_FEATURES, COMPILED_SAVINGS].join('+'));
    expect(foliage.leafLight.extra?.rim).toBeDefined();
    environment.setFeatures(Object.fromEntries(LOOK_FEATURES.map((id) => [id, false])));
    expect(looks()).toBe(COMPILED_SAVINGS);
    expect(foliage.leafLight.extra).toEqual({});
    const last = foliage.version;
    foliage.dispose();
    environment.setFeatures({ rimGlow: true });
    expect(foliage.version).toBe(last);
  });
});

describe('crown normals', () => {
  it('share out all of a normal at every level', () => {
    LOOK_VALUES.crownNormals.rows.forEach((row) => expect(row[0] + row[1] + row[2]).toBeCloseTo(1));
  });

  it('turn from the leaf near by to the crown from afar', () => {
    // One leaf at the right of the crown, facing up.
    const positions = Float32Array.of(2, 0, 0, 2, 0, 1, 3, 0, 0);
    const normals = Float32Array.of(0, 1, 0, 0, 1, 0, 0, 1, 0);
    const box = { centre: [0, 0, 0], half: [3, 3, 3] } as const;
    const sideways = [0, 1, 2, 3].map((detail) => blendCrownNormals(positions, normals, [0, 1, 2], box, detail)[0]);
    expect(sideways).toEqual([...sideways].sort((a, b) => a - b));
    expect(sideways[3]).toBeGreaterThan(0.6);
  });

  it('come back exactly when switched off', () => {
    const kit = new VegetationKit(undefined, 128);
    const layer = kit.createTree({ species: 'birch', seed: 2 }, { levels: [2] });
    const normals = layer.levels[0].parts[1].geometry.getAttribute('normal');
    const plain = normals.array.slice();
    kit.environment.setFeatures({ crownNormals: true });
    expect(normals.array).not.toEqual(plain);
    kit.environment.setFeatures({ crownNormals: false });
    expect(normals.array).toEqual(plain);
  });
});

describe('savings', () => {
  const kit = new VegetationKit(undefined, 128);
  const layer = kit.createTree({ species: 'birch', seed: 2 }, { levels: [1, 3] });

  it('throw one simple shadow in place of the leaves', () => {
    const view = lookAt(20);
    layer.update(view);
    expect(casting(layer, 'crown-shadow')).toBe(false);
    const leaves = (): boolean => layer.object.children.some((child) => child.castShadow && child.visible && (child as unknown as { material: { name: string } }).material.name === 'birch-leaves');
    expect(leaves()).toBe(true);
    view.crownShadows = true;
    layer.update(view);
    expect(casting(layer, 'crown-shadow')).toBe(true);
    expect(leaves()).toBe(false);
  });

  it('show shadow bodies to the sun only', () => {
    const light = new DirectionalLight();
    const body = layer.object.children.find(({ name }) => name === 'crown-shadow');
    expect(body?.layers.test(new PerspectiveCamera().layers)).toBe(false);
    receiveCrownShadows(light);
    expect(body?.layers.test(light.shadow.camera.layers)).toBe(true);
    expect(body?.layers.mask).toBe(1 << CROWN_SHADOW_LAYER);
  });

  it('leave out what haze hides and what stands behind the viewer', () => {
    const drawn = (view: ViewScope): number => {
      layer.update(view);
      return layer.load.reduce((sum, { plants }) => sum + plants, 0);
    };
    const view = lookAt(200);
    expect(drawn(view)).toBe(1);
    view.hazeReach = 150;
    expect(drawn(view)).toBe(0);
    const behind = lookAt(20);
    behind.frustum.planes.forEach((plane) => plane.negate());
    behind.shadowMargin = 0;
    expect(drawn(behind)).toBe(0);
    behind.viewCulling = false;
    expect(drawn(behind)).toBe(1);
  });

  it('follow the size on screen', () => {
    const camera = new PerspectiveCamera(42, 1, 0.1, 100);
    const view = new ViewScope();
    view.screenHeight = 800;
    expect(view.read(camera).reach).toBeCloseTo(1, 2);
    view.screenHeight = 400;
    expect(view.read(camera).reach).toBeCloseTo(0.5, 2);
    camera.fov = 70;
    camera.updateProjectionMatrix();
    expect(view.read(camera).reach).toBeLessThan(0.5);
  });

  it('follow the outline of the crown', () => {
    // A cone: wide at the foot, a point at the top.
    const positions = Array.from({ length: 700 }, (_, index) => {
      const height = index / 700;
      return [Math.cos(index) * (1 - height), height, Math.sin(index) * (1 - height)];
    }).flat();
    const profile = crownProfile(positions, [0, 0], 0, 1);
    expect(profile).toEqual([...profile].sort((a, b) => b - a));
    expect(profile[0]).toBeGreaterThan(0.8);
  });
});
