import { clamp, fract, smoothstep, TAU } from '../core/math';
import { gradientNoise } from '../core/noise';
import { createRandom, seedFrom } from '../core/random';
import { resolveTreeShape } from '../trees/generateTree';
import { findSpecies } from '../trees/species';
import { findPlant } from '../understory/plants';
import { pathShare } from './path';
import { plantBackdrop } from './plantBackdrop';
import { plantStones } from './plantStones';
import { roofHeight } from './roof';
import { choose, groveAt, MIRE_DEPTH, PlacementBook, SHRUB_VARIANTS, TREE_VARIANTS } from './planting';
import { SpacingGrid } from './SpacingGrid';
import type { Habitat, Placements, TreeShare, ValleyRecipe } from './ValleyRecipe';
import type { ValleyTerrain } from './ValleyTerrain';
import { walkStart } from './walkStart';

/** Metres round the start of a walk without trees, shrubs and stones. */
const START_ROOM = 2.6;
/** Metres beside a path and round a trunk where plants of the verge stand. */
const VERGE = { path: 1.7, trunk: 1.6 } as const;

/** Places in metres round a plant on a headland, and how much higher or lower the ground may lie there. */
const LEDGE = { around: [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]], most: 0.5 } as const;

export interface PlantedValley {
  readonly placements: readonly Placements[];
  /** Crowns, to shade the grass and the soil. */
  readonly crowns: SpacingGrid;
}

/** Metres an understory plant keeps free round itself. */
const plantRoom = (id: string): number => clamp(findPlant(id).height * 0.32, 0.12, 0.7);

const plantFloats = (kind: Placements['kind'], id: string): boolean => kind === 'plant' && findPlant(id).floats === true;

/** Trees first, then shrubs, then the plants that live round them. */
export function plantValley(recipe: ValleyRecipe, terrain: ValleyTerrain): PlantedValley {
  const { land, planting, seed } = recipe;
  const book = new PlacementBook();
  const crowns = new SpacingGrid(6);
  const trunks = new SpacingGrid(6);
  const feet = new SpacingGrid(3);
  const half = land.size / 2 - 1;
  const { length = land.size } = land;
  const halfLength = length / 2 - 1;
  const water = land.stream / 2 + 1;
  const wetness = (x: number, z: number): number =>
    land.stream <= 0 ? 0 : 1 - smoothstep(water * 0.85, water + 4.5, Math.abs(terrain.fromCentre(x, z)));
  /** Whether something `room` metres wide would stand on the path. */
  const onPath = (x: number, z: number, room: number): boolean => pathShare(recipe, terrain, x, z, room) > 0;
  /** Faces and ledges of a headland carry nothing. */
  const isFace = (x: number, z: number): boolean => {
    const here = terrain.headland === null ? 0 : terrain.height(x, z);
    return terrain.headland !== null && LEDGE.around.some(([dx, dz]) => Math.abs(terrain.height(x + dx, z + dz) - here) > LEDGE.most);
  };
  const isDry = (x: number, z: number): boolean => terrain.water === null || (terrain.height(x, z) > terrain.water + 0.12 && !isFace(x, z));
  const onVerge = (x: number, z: number): boolean => onPath(x, z, VERGE.path) || feet.closeness(x, z, VERGE.trunk) > 0;
  const standsAt = (x: number, z: number, habitat?: Habitat): boolean =>
    habitat === 'verge' ? isDry(x, z) && onVerge(x, z) :
    habitat === 'mire' && terrain.water !== null ? terrain.height(x, z) > terrain.water - MIRE_DEPTH : isDry(x, z);
  /** Floating plants need water below them; the rest stand on the ground. */
  const levelAt = (id: string, x: number, z: number): number | null => {
    const height = terrain.height(x, z);
    return findPlant(id).floats !== true ? height : terrain.water !== null && height < terrain.water - 0.08 ? terrain.water : null;
  };

  /** Whether a crown clears the rock of a cavern on all sides. */
  const underRoof = (x: number, z: number, crown: number, tall: number): boolean =>
    (land.roof ?? 0) <= 0 || [[0, 0], [crown, 0], [-crown, 0], [0, crown], [0, -crown]].every(([dx, dz]) => roofHeight(recipe, x + dx, z + dz) > terrain.height(x, z) + tall * 1.08);

  const { swept = 0, sweptTo = 0 } = planting;
  const [sweptX, sweptZ] = [Math.cos((sweptTo * Math.PI) / 180) * swept, Math.sin((sweptTo * Math.PI) / 180) * swept];

  const plantTrees = (kind: 'tree' | 'shrub', mix: readonly TreeShare[], wanted: number, variants: number): void => {
    const random = createRandom(seedFrom(kind, seed));
    if (mix.length === 0) {
      return;
    }
    let left = Math.round(wanted);
    for (let attempt = 0; attempt < wanted * 14 && left > 0; attempt += 1) {
      const x = (random() * 2 - 1) * half;
      const z = (random() * 2 - 1) * halfLength;
      const isTree = kind === 'tree';
      const site = { shade: isTree ? 0 : crowns.shade(x, z), wet: wetness(x, z) };
      const share = choose(mix, isTree ? { shade: 0.3, wet: site.wet } : site, random);
      const grove = groveAt(x, z, seed);
      const open = smoothstep(planting.clearing * 0.5, planting.clearing * 0.5 + 9, Math.abs(terrain.fromCentre(x, z)));
      const chance = (1 - planting.groves * (1 - grove)) * (share?.habitat === 'water' || share?.habitat === 'mire' ? 1 : open);
      const steep = Math.hypot(...terrain.slope(x, z));
      if (share === undefined || random() > chance || steep > 0.95 || !standsAt(x, z, share.habitat) || onPath(x, z, isTree ? 1 : 0.4) || terrain.sheer(x, z)) {
        continue;
      }
      const shape = resolveTreeShape(share);
      const size = (share.scale ?? 1) * (isTree ? 0.58 + 0.78 * random() ** 1.5 : 0.62 + 0.7 * random());
      const crown = shape.crownWidth * shape.height * size;
      const room = isTree ? crown * 0.62 : crown * 0.55;
      if (!trunks.isFree(x, z, room) || !underRoof(x, z, crown, shape.height * size)) {
        continue;
      }
      trunks.add(x, z, isTree ? room : crown * 0.4);
      crowns.add(x, z, crown);
      if (isTree) {
        feet.add(x, z, shape.trunkRadius * size);
      }
      left -= 1;
      book.add(kind, share.species, Math.floor(random() * variants), [
        x, terrain.height(x, z) - 0.04 * size, z, random() * TAU, size, random(), random(), (random() - 0.5) * (isTree ? 0.12 : 0.2) + sweptX, (random() - 0.5) * (isTree ? 0.12 : 0.2) + sweptZ
      ]);
    }
  };
  const plants = new SpacingGrid(2);
  // Whoever begins a walk here has nothing right before the eyes.
  const start = walkStart(recipe);
  trunks.add(start.x, start.z, START_ROOM);
  for (const { kind, id, x, z, size = 1, turn = 0, variant = 0 } of recipe.placed ?? []) {
    if (kind === 'plant') {
      plants.add(x, z, plantRoom(id) * size);
    } else {
      const { crownWidth, height, trunkRadius } = resolveTreeShape((kind === 'tree' ? recipe.trees : recipe.shrubs).find(({ species }) => species === id) ?? { species: id });
      trunks.add(x, z, crownWidth * height * size * (kind === 'tree' ? 0.62 : 0.4));
      crowns.add(x, z, crownWidth * height * size);
      if (kind === 'tree') {
        feet.add(x, z, trunkRadius * size);
      }
    }
    const level = (kind === 'plant' ? levelAt(id, x, z) : null) ?? terrain.height(x, z);
    // Fallen leaves follow the slope and must not sink into it.
    const lies = kind === 'plant' && findPlant(id).motionProfile === 'fallen-leaf';
    book.add(kind, id, variant, [x, plantFloats(kind, id) ? level : level + (lies ? 0.055 : -0.04 * size), z, turn, size, fract(x * 0.37 + z * 0.73), fract(x * 0.61 - z * 0.29), ...(lies ? terrain.slope(x, z) : kind === 'plant' || findSpecies(id).group === 'crystal' ? [0, 0] : [sweptX, sweptZ])]);
  }
  const area = land.size * length;
  const trees = (area / 1000) * planting.treeDensity;
  plantTrees('tree', recipe.trees, trees, TREE_VARIANTS);
  plantTrees('shrub', recipe.shrubs, trees * planting.shrubDensity, SHRUB_VARIANTS);

  plantStones(recipe, terrain, book, trunks);
  plantBackdrop(recipe, terrain, book);

  const random = createRandom(seedFrom('understory', seed));
  const wanted = (area / 100) * planting.understoryDensity;
  let left = Math.round(wanted);
  for (let attempt = 0; attempt < wanted * 6 && left > 0 && recipe.understory.length > 0; attempt += 1) {
    const x = (random() * 2 - 1) * half;
    const z = (random() * 2 - 1) * halfLength;
    const share = choose(recipe.understory, { shade: crowns.shade(x, z), wet: wetness(x, z) }, random);
    if (share === undefined) {
      continue;
    }
    // Plants of a kind keep company: each patch of ground favours some of them.
    const own = seedFrom(share.id) % 97;
    if (random() > smoothstep(0.34, 0.6, gradientNoise(x * 0.12 + own, z * 0.12 - own)) + 0.12) {
      continue;
    }
    const plant = findPlant(share.id);
    const size = (share.scale ?? 1) * (0.72 + 0.56 * random());
    const radius = plantRoom(share.id) * size;
    const level = levelAt(share.id, x, z);
    if (level === null || (plant.floats !== true && !standsAt(x, z, share.habitat)) || onPath(x, z, 0) || !plants.isFree(x, z, radius) || !trunks.isFree(x, z, radius, 0.35) || terrain.sheer(x, z)) {
      continue;
    }
    plants.add(x, z, radius);
    left -= 1;
    const [leanX, leanZ] = plant.conform ? terrain.slope(x, z) : [0, 0];
    book.add('plant', share.id, 0, [
      x, plant.floats === true ? level : level - 0.015, z, random() * TAU, size, random(), random(), leanX, leanZ
    ]);
  }
  return { placements: book.finish(), crowns };
}
