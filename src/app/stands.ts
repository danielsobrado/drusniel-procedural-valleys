import { Box3, Vector3 } from 'three/webgpu';
import { hashUnit } from '../core/random';
import { INTERFACE_CONFIG } from '../config/interfaceConfig';
import { singlePlacement, type VegetationKit } from '../library/three/VegetationKit';
import type { VegetationLayer } from '../library/three/VegetationLayer';
import type { VegetationBuilder } from '../library/VegetationBuilder';
import type { GeneratedTree } from '../trees/generateTree';
import { PLACEMENT_STRIDE } from '../valley/ValleyRecipe';
import type { CameraView, ProjectState } from './ProjectState';

const ALL_LEVELS = [0, 1, 2, 3];
/** Distances of the pairs, in heights of the plant. */
const PAIR_HEIGHTS = [3.6, 6.5, 11, 18, 30, 50];
/** Sizes of the shapes a forest repeats. */
const FOREST_SEEDS = [0, 101, 202];
const EYE = 1.7;

/** A sign over a plant on stage. */
export interface StageMark {
  readonly place: readonly [number, number, number];
  readonly label: string;
  readonly detail: string;
}

/** Plants set out to be looked at, apart from the land they stand on. */
export interface Stand {
  readonly layers: readonly VegetationLayer[];
  readonly marks: readonly StageMark[];
  readonly view: CameraView | null;
  /** What has to fit the picture, seen from the front, where there is no view. */
  readonly bounds?: Box3;
  /** The tree on stage, for export. */
  readonly tree: GeneratedTree | null;
}

interface Grown {
  readonly layer: VegetationLayer;
  readonly tree: GeneratedTree | null;
}

/** Grows a plant. Its layer is made by the function this brings, so nothing has to be freed when another fails. */
async function grow({ subject, shape }: ProjectState, kit: VegetationKit, builder: VegetationBuilder, signal: AbortSignal, seed = 0): Promise<() => Grown> {
  if (subject.kind === 'plant') {
    const meshes = await builder.build('plant', { id: subject.id, levels: ALL_LEVELS }, { signal });
    return () => ({ layer: kit.plantLayer(subject.id, meshes, ALL_LEVELS), tree: null });
  }
  const recipe = { species: subject.id, seed: subject.seed + seed, age: subject.age, shape: { ...shape } };
  const tree = await builder.build('tree', { recipe, levels: ALL_LEVELS }, { signal });
  return () => ({ layer: kit.treeLayer(tree, ALL_LEVELS), tree });
}

const heightOf = ({ layer, tree }: Grown): number => tree?.shape.height ?? Math.max(0.15, layer.extent.center.y + layer.extent.radius * 0.7);

function placementsOf(places: readonly (readonly [number, number])[], vary: boolean): Float32Array {
  const items = new Float32Array(places.length * PLACEMENT_STRIDE);
  places.forEach(([x, z], index) => {
    items.set(singlePlacement(), index * PLACEMENT_STRIDE);
    items.set([x, 0, z], index * PLACEMENT_STRIDE);
    if (vary) {
      items.set([hashUnit(index, 1) * Math.PI * 2, 0.75 + 0.5 * hashUnit(index, 2), hashUnit(index, 3), hashUnit(index, 4)], index * PLACEMENT_STRIDE + 3);
    }
  });
  return items;
}

/** One plant at every level, side by side. */
function eachLevel(grown: Grown): Stand {
  const { layer, tree } = grown;
  const height = heightOf(grown);
  const { length: count } = layer.levels;
  const gap = Math.max(layer.extent.radius * 1.5, height * 0.8);
  const places = layer.levels.map((_, index): [number, number] => [(index - (count - 1) / 2) * gap, 0]);
  layer.setPlacements(placementsOf(places, false));
  layer.fixedLevel = layer.levels.map((_, index) => index);
  const marks = layer.load.map(({ detail, triangles }, index): StageMark => ({
    place: [places[index][0], height * 1.06, 0],
    label: INTERFACE_CONFIG.levels[detail],
    detail: `${triangles.toLocaleString()} tris`
  }));
  return { layers: [layer], marks, tree, view: null, bounds: new Box3(new Vector3(-gap * count * 0.5, 0, 0), new Vector3(gap * count * 0.5, height * 1.1, 0)) };
}

/** The full mesh on the left and what a scene would draw on the right, ever farther away. */
function byDistance(grown: Grown): Stand {
  const { layer, tree } = grown;
  const height = heightOf(grown);
  const wide = layer.extent.radius * 1.15;
  const places: [number, number][] = [];
  const marks: StageMark[] = [];
  let angle = 0.02;
  for (const heights of [...PAIR_HEIGHTS].reverse()) {
    const distance = heights * height;
    const half = Math.atan(wide / distance);
    angle += half;
    const [x, z] = [Math.sin(angle) * distance, -Math.cos(angle) * distance];
    places.push([-x, z], [x, z]);
    marks.push({ place: [x, height * 1.06, z], label: `${distance < 10 ? distance.toFixed(1) : Math.round(distance)} m`, detail: '' });
    angle += half + 0.012;
  }
  marks.push({ place: [places[places.length - 2][0], height * 1.06, places[places.length - 2][1]], label: 'Full mesh', detail: '' });
  layer.setPlacements(placementsOf(places, false));
  layer.fixedLevel = places.map((_, index) => (index % 2 === 0 ? 0 : null));
  const eye = Math.min(EYE, height * 1.2);
  return { layers: [layer], marks, tree, view: { position: [0, eye, 0], target: [0, eye + height * 0.02, -height * 0.4] } };
}

/** Thousands of plants on level ground. */
function forest(shapes: readonly Grown[], { trial }: ProjectState): Stand {
  const height = heightOf(shapes[0]);
  const gap = shapes[0].layer.extent.radius * (shapes[0].tree === null ? 1.7 : 1) * trial.spacing;
  const books = shapes.map((): [number, number][] => []);
  // A sunflower fills a circle evenly at any count.
  for (let index = 0; index < trial.count; index += 1) {
    const radius = gap * 0.62 * Math.sqrt(index + 0.5);
    const angle = index * 2.399963 + (hashUnit(index, 7) - 0.5) * (0.9 / Math.sqrt(index + 1));
    const reach = radius + (hashUnit(index, 8) - 0.5) * gap * 0.6;
    books[index % shapes.length].push([Math.cos(angle) * reach, Math.sin(angle) * reach]);
  }
  shapes.forEach(({ layer }, index) => layer.setPlacements(placementsOf(books[index], true)));
  const edge = gap * 0.62 * Math.sqrt(trial.count);
  return {
    layers: shapes.map(({ layer }) => layer),
    marks: [],
    tree: shapes[0].tree,
    view: { position: [0, height * 2.1, edge + height * 1.6], target: [0, height * 0.9, edge - height * 2.2] }
  };
}

/** Set out what a project has on stage, or null where only the land shows. */
export async function createStand(state: ProjectState, kit: VegetationKit, builder: VegetationBuilder, signal: AbortSignal): Promise<Stand | null> {
  const { mode, subject, trial } = state;
  if (subject.kind === 'grass' || (mode !== 'plant' && mode !== 'lab')) {
    return null;
  }
  if (mode === 'lab' && trial.layout === 'forest') {
    const seeds = subject.kind === 'tree' ? FOREST_SEEDS : [0];
    const shapes = await Promise.all(seeds.map((seed) => grow(state, kit, builder, signal, seed)));
    return forest(shapes.map((make) => make()), state);
  }
  const grown = (await grow(state, kit, builder, signal))();
  if (mode === 'plant') {
    return { layers: [grown.layer], marks: [], tree: grown.tree, view: null };
  }
  return trial.layout === 'levels' ? eachLevel(grown) : byDistance(grown);
}

/** What `createStand` depends on. */
export const standKey = ({ mode, subject, shape, trial }: ProjectState): string =>
  subject.kind === 'grass' || (mode !== 'plant' && mode !== 'lab')
    ? ''
    : JSON.stringify([subject, subject.kind === 'tree' ? shape : 0, mode === 'lab' ? (trial.layout === 'forest' ? trial : trial.layout) : 0]);
