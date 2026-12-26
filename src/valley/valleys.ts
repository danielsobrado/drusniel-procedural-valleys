import type { BladeSettings } from '../blades/BladeSettings';
import type { Habitat, PlacedPlant, PlantShare, TreeShare, ValleyLand, ValleyPlanting, ValleyRecipe } from './ValleyRecipe';

export interface ValleyDefinition {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  /** Season and light the valley looks its best in. */
  readonly season: 'spring' | 'summer' | 'autumn' | 'winter';
  readonly recipe: ValleyRecipe;
  /** One of the Lab's lights; the season chooses when left out. */
  readonly light?: string;
  /** Changes to the light in leaves and below them. */
  readonly leaf?: { readonly transmission?: number; readonly flecks?: number };
  /** Changes to the grass of the recipe. */
  readonly blades?: Partial<BladeSettings>;
  /** Where a walk begins. Angles are radians; the middle of the valley when left out. */
  readonly start?: WalkStart;
}

export interface WalkStart {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch?: number;
}

const LAND: ValleyLand = { size: 180, relief: 26, floorWidth: 34, meander: 16, roughness: 0.5, stream: 5, streamDepth: 0.55 };
const PLANTING: ValleyPlanting = { treeDensity: 9, groves: 0.75, clearing: 26, shrubDensity: 0.8, understoryDensity: 16, grassCover: 1, backdrop: 0.8 };

type Row<T extends string> = readonly [T, number, Habitat?, number?];
const trees = (...rows: Row<string>[]): TreeShare[] =>
  rows.map(([species, weight, habitat, scale]) => ({ species, weight, ...(habitat && { habitat }), ...(scale && { scale }) }));
const plants = (...rows: Row<string>[]): PlantShare[] =>
  rows.map(([id, weight, habitat, scale]) => ({ id, weight, ...(habitat && { habitat }), ...(scale && { scale }) }));

type Spot = readonly [string, number, number, number?, number?, number?];
/** Rows of id, x, z, size, turn and variant. */
const placed = (kind: PlacedPlant['kind'], ...rows: Spot[]): PlacedPlant[] =>
  rows.map(([id, x, z, size = 1, turn = 0, variant = 0]) => ({ kind, id, x, z, size, turn, variant }));

interface Sketch {
  readonly seed: number;
  readonly land?: Partial<ValleyLand>;
  readonly planting?: Partial<ValleyPlanting>;
  readonly trees: TreeShare[];
  readonly shrubs: TreeShare[];
  readonly understory: PlantShare[];
  readonly placed?: PlacedPlant[];
  readonly grass: string;
  readonly soil: readonly [string, string, string];
}

const valley = (
  id: string,
  label: string,
  description: string,
  season: ValleyDefinition['season'],
  { seed, land, planting, soil: [open, shade, bank], ...rest }: Sketch,
  look: Pick<ValleyDefinition, 'light' | 'leaf' | 'blades' | 'start'> = {}
): ValleyDefinition => ({
  id,
  label,
  description,
  season,
  ...look,
  recipe: { seed, land: { ...LAND, ...land }, planting: { ...PLANTING, ...planting }, soil: { open, shade, bank }, ...rest }
});

export const VALLEYS: readonly ValleyDefinition[] = [
  valley('oak-vale', 'Oak vale', 'Old oaks over a flowering meadow', 'summer', {
    seed: 7,
    trees: trees(['oak', 4], ['beech', 2], ['ash', 1.5], ['ancient_oak', 0.35], ['willow', 2, 'water'], ['alder', 2, 'water']),
    shrubs: trees(['hazel', 3, 'edge'], ['bush', 3], ['bramble_bush', 2, 'edge']),
    understory: plants(
      ['fern_lady', 5, 'shade'], ['fern_bracken', 4, 'edge'], ['deciduous_bluebells', 4, 'shade'], ['deciduous_foxglove_spire', 2, 'edge'],
      ['grassland_yarrow_clump', 3, 'light'], ['grassland_poppy_tuft', 3, 'light'], ['wetland_cattails', 6, 'water'],
      ['floor_fallen_log', 0.5, 'shade'], ['floor_mossy_stump', 0.5, 'shade'], ['floor_leaf_litter', 3, 'shade'], ['floor_toadstools', 1.5, 'shade']
    ),
    grass: 'meadow',
    soil: ['#5a5a34', '#4a3d28', '#5d5140']
  }),
  valley('birch-water', 'Birch water', 'White stems and gold leaf along a stream', 'autumn', {
    seed: 21,
    planting: { treeDensity: 13, groves: 0.6, clearing: 20, understoryDensity: 18 },
    trees: trees(['birch', 6], ['maple', 1.4], ['spruce', 0.8, undefined, 0.8], ['alder', 2, 'water']),
    shrubs: trees(['dwarf_birch', 3, 'edge', 1.4], ['heath', 4, 'light'], ['juniper', 0.6, 'light', 0.6]),
    understory: plants(
      ['fern_bracken', 6, 'edge'], ['floor_leaf_litter', 5, 'shade'], ['floor_toadstools', 2.5, 'shade'], ['taiga_lingonberry_tussock', 3, 'shade'],
      ['wetland_cattails', 5, 'water'], ['floor_moss_cushions', 3, 'shade'], ['floor_fallen_log', 0.7, 'shade']
    ),
    grass: 'hay',
    soil: ['#6b5a34', '#5a4026', '#57493a']
  }),
  valley('spruce-gorge', 'Spruce gorge', 'Steep dark forest over fern and moss', 'summer', {
    seed: 5,
    land: { relief: 44, floorWidth: 18, meander: 20, roughness: 0.7, stream: 4.2, streamDepth: 0.7 },
    planting: { treeDensity: 18, groves: 0.35, clearing: 13, shrubDensity: 0.35, understoryDensity: 24, grassCover: 0.8 },
    trees: trees(['spruce', 6], ['fir', 3], ['larch', 1], ['birch', 0.6], ['dead', 0.4]),
    shrubs: trees(['spruce', 3, undefined, 0.22], ['fir', 2, undefined, 0.16], ['heath', 2, 'light']),
    understory: plants(
      ['fern_lady', 8, 'shade'], ['floor_moss_cushions', 6, 'shade'], ['temperate_rain_oxalis_carpet', 3, 'shade'], ['taiga_horsetail_reed_patch', 3, 'water'],
      ['floor_fallen_log', 1, 'shade'], ['floor_mossy_stump', 1, 'shade'], ['taiga_lingonberry_tussock', 3, 'edge'], ['floor_toadstools', 1, 'shade']
    ),
    grass: 'taiga',
    soil: ['#4c5230', '#463a27', '#4d4a40']
  }),
  valley('blossom-dell', 'Blossom dell', 'Cherries in flower above new grass', 'spring', {
    seed: 14,
    land: { relief: 16, floorWidth: 40, meander: 18, roughness: 0.4, stream: 4 },
    planting: { treeDensity: 9, groves: 0.65, clearing: 22, understoryDensity: 20 },
    trees: trees(['cherry', 5], ['birch', 1.4], ['maple', 0.8], ['willow', 2.4, 'water']),
    shrubs: trees(['bush', 3, 'light'], ['hazel', 1.4, 'edge']),
    understory: plants(
      ['deciduous_wood_anemone_patch', 5, 'shade'], ['deciduous_bluebells', 5, 'shade'], ['grassland_poppy_tuft', 3, 'light'], ['farm_clover_hay_patch', 4, 'light'],
      ['road_chicory_stalk', 2, 'light'], ['fern_lady', 2, 'shade'], ['wetland_cattails', 4, 'water']
    ),
    grass: 'meadow',
    soil: ['#5c5e36', '#54452f', '#5e5341']
  }),
  valley('jungle-river', 'Jungle river', 'Giants, palms and broad leaves in the wet', 'summer', {
    seed: 9,
    land: { relief: 24, floorWidth: 26, meander: 22, stream: 8, streamDepth: 0.9 },
    planting: { treeDensity: 15, groves: 0.3, clearing: 14, shrubDensity: 0.4, understoryDensity: 32, grassCover: 0.75 },
    trees: trees(['rainforest', 2], ['kapok', 5], ['palm', 3, 'water']),
    shrubs: trees(['kapok', 3, 'shade', 0.3], ['bush', 2]),
    understory: plants(
      ['rainforest_tree_fern', 3, 'shade'], ['rainforest_monstera_patch', 6, 'shade'], ['rainforest_bird_of_paradise', 3, 'edge'], ['seasonal_heliconia_cluster', 3, 'edge'],
      ['seasonal_cycad_crown', 2, 'edge'], ['seasonal_bamboo_culm_clump', 1.4, 'water'], ['fern_lady', 6, 'shade'], ['rainforest_bromeliad_epiphyte', 2, 'shade']
    ),
    grass: 'jungle',
    soil: ['#4a4a28', '#3f3220', '#5a4a34']
  }),
  valley('coastal-jungle', 'Coastal jungle', 'Vines, broad leaves and palms in blue haze', 'summer', {
    seed: 12,
    land: { relief: 7, floorWidth: 90, meander: 0, roughness: 0.3, stream: 0 },
    planting: { treeDensity: 13, groves: 0.15, clearing: 8, shrubDensity: 0.5, understoryDensity: 95, grassCover: 0.9, backdrop: 0.6 },
    trees: trees(['canopy', 6], ['palm', 2]),
    shrubs: [{ species: 'kapok', weight: 3, scale: 0.36, shape: { crownBase: 0.05, forkHeight: 0.12, crownWidth: 0.5, climbers: 0, vines: 0 } }, { species: 'palm', weight: 2, scale: 0.36 }],
    understory: plants(
      ['rainforest_undergrowth', 12], ['rainforest_elephant_ear', 2.6, undefined, 1.15], ['rainforest_nest_fern', 2.6, undefined, 1.2], ['rainforest_sword_lily', 1], ['fern_lady', 3, 'shade', 1.3], ['floor_leaf_litter', 2]
    ),
    placed: [
      ...placed('tree', ['canopy', -5.3, 40, 1.05, 0.4, 2], ['canopy', 3.9, 41, 0.95, 1.9, 0], ['canopy', 4.2, 35.5, 1.05, 3.4, 1], ['canopy', 8.6, 40, 1.05, 4.4, 2], ['canopy', -9.5, 32, 1, 2.6, 1], ['canopy', 6.2, 25, 0.9, 5, 2],
        ['canopy', -7, 21, 0.95, 1.2, 0], ['palm', -2.4, 47.4, 0.42, 0.5, 0],
        ['palm', -2.6, 25, 1.05, 0.6, 0], ['palm', -1.4, 22, 1.15, 2.2, 1], ['palm', 1, 17, 1.2, 4.1, 0], ['palm', -6.5, 12, 1.3, 5.2, 2]),
      ...placed('plant', ['rainforest_nest_fern', 0.7, 47.7, 1.7, 0.7], ['rainforest_elephant_ear', 0.75, 48.7, 0.62, 1.1], ['rainforest_elephant_ear', -1.9, 48, 0.8, 2.4], ['rainforest_sword_lily', -1.05, 49.1, 1.1, 0.3], ['rainforest_nest_fern', 2.7, 45, 1.2, 2.1],
        ['rainforest_undergrowth', -0.55, 50.3, 1, 0.4], ['rainforest_undergrowth', 0.35, 50.2, 1.05, 1.9], ['rainforest_undergrowth', -0.15, 49.5, 1.1, 3.2], ['rainforest_undergrowth', 1.15, 50, 1, 4.4], ['rainforest_undergrowth', -0.4, 48.6, 1.2, 5.1],
        ['rainforest_undergrowth', 0, 51, 0.9, 2.2], ['rainforest_undergrowth', -1, 50.9, 1, 0.9], ['rainforest_undergrowth', 0.8, 51, 1, 3.9], ['rainforest_undergrowth', -1.6, 50, 1, 1.4], ['rainforest_undergrowth', 1.8, 49.3, 1, 5.8], ['rainforest_undergrowth', -0.2, 47.6, 1.2, 0.2])
    ],
    grass: 'jungle',
    soil: ['#2f3019', '#2c2416', '#3d3324']
  }, { light: 'canopy', leaf: { flecks: 0.3, transmission: 0.6 }, blades: { density: 36, width: 0.085, shortHeight: 0.24, tallHeight: 0.62 }, start: { x: 0, z: 52, yaw: 0, pitch: 0.1 } }),
  valley('acacia-plain', 'Acacia plain', 'Gold grass, flat crowns and a baobab', 'summer', {
    seed: 31,
    land: { relief: 9, floorWidth: 70, meander: 12, roughness: 0.35, stream: 0 },
    planting: { treeDensity: 2.6, groves: 0.4, clearing: 6, shrubDensity: 1.4, understoryDensity: 8 },
    trees: trees(['acacia', 6], ['baobab', 0.6], ['dead', 0.5]),
    shrubs: trees(['bush', 2, 'light', 1.1], ['juniper', 0.7, 'light', 0.5]),
    understory: plants(
      ['savanna_red_oat_tussock', 6, 'light'], ['savanna_termite_stump', 0.7, 'light'], ['savanna_aloe_candelabra', 1.5, 'light'],
      ['savanna_wait_a_bit_thorn', 2, 'edge'], ['savanna_baobab_sapling', 0.5]
    ),
    grass: 'savanna',
    soil: ['#8a6a3c', '#6e5432', '#7a6040']
  }),
  valley('snow-pass', 'Snow pass', 'Laden conifers and bare birch', 'winter', {
    seed: 17,
    land: { relief: 38, floorWidth: 26, roughness: 0.6, stream: 3.6 },
    planting: { treeDensity: 12, groves: 0.7, clearing: 18, shrubDensity: 0.4, understoryDensity: 10, grassCover: 0.55 },
    trees: trees(['spruce', 5], ['pine', 2], ['birch', 2], ['larch', 1]),
    shrubs: trees(['spruce', 3, undefined, 0.2], ['dwarf_birch', 2, 'light', 1.3]),
    understory: plants(
      ['tundra_crowberry_cushion', 3, 'light'], ['taiga_labrador_tea_bush', 3, 'edge'], ['tundra_reindeer_lichen_clump', 3, 'light'],
      ['floor_mossy_stump', 0.8, 'shade'], ['floor_fallen_log', 0.8, 'shade']
    ),
    grass: 'tundra',
    soil: ['#5d5a48', '#4b4335', '#54504a']
  }),
  valley('cypress-fen', 'Cypress fen', 'Swollen trunks in still, dark water', 'summer', {
    seed: 25,
    land: { relief: 7, floorWidth: 60, meander: 20, roughness: 0.45, stream: 16, streamDepth: 0.4 },
    planting: { treeDensity: 9, groves: 0.4, clearing: 16, shrubDensity: 0.6, understoryDensity: 22, grassCover: 0.9 },
    trees: trees(['swamp_cypress', 6, 'water'], ['willow', 1, 'water'], ['alder', 2]),
    shrubs: trees(['bush', 3], ['hazel', 1]),
    understory: plants(
      ['wetland_cattails', 8, 'water'], ['wetland_skunk_cabbage_rosette', 4, 'water'], ['wetland_cypress_knees', 3, 'water'], ['wetland_pitcher_plant_cluster', 3, 'edge'],
      ['wetland_bog_myrtle_clump', 3, 'edge'], ['wetland_sundew_sphagnum_pad', 3, 'light'], ['fern_lady', 4, 'shade']
    ),
    grass: 'reedbed',
    soil: ['#4c4a2c', '#3a3222', '#463d2c']
  }),
  valley('long-vale', 'Long vale', 'Over a kilometre of oak, beech and open meadow', 'summer', {
    seed: 11,
    land: { size: 220, length: 1200, relief: 30, floorWidth: 48, meander: 34, stream: 6 },
    planting: { treeDensity: 7, groves: 0.8, clearing: 34, shrubDensity: 0.6, understoryDensity: 9 },
    trees: trees(['oak', 4], ['beech', 3], ['ash', 2], ['birch', 1], ['willow', 2, 'water'], ['alder', 2, 'water']),
    shrubs: trees(['hazel', 3, 'edge'], ['bush', 3], ['bramble_bush', 1.5, 'edge']),
    understory: plants(
      ['fern_bracken', 5, 'edge'], ['fern_lady', 4, 'shade'], ['deciduous_foxglove_spire', 2, 'edge'], ['grassland_yarrow_clump', 3, 'light'],
      ['grassland_poppy_tuft', 3, 'light'], ['wetland_cattails', 5, 'water'], ['floor_fallen_log', 0.5, 'shade']
    ),
    grass: 'meadow',
    soil: ['#5a5a34', '#4a3d28', '#5d5140']
  }),
  valley('great-pass', 'Great pass', 'A mile of larch and spruce between high walls', 'autumn', {
    seed: 23,
    land: { size: 260, length: 1600, relief: 62, floorWidth: 44, meander: 38, roughness: 0.6, stream: 7, streamDepth: 0.7 },
    planting: { treeDensity: 9, groves: 0.7, clearing: 28, shrubDensity: 0.3, understoryDensity: 7, grassCover: 0.9 },
    trees: trees(['larch', 4], ['spruce', 4], ['pine', 1.5], ['birch', 1.5]),
    shrubs: trees(['spruce', 2, undefined, 0.2], ['heath', 3, 'light'], ['dwarf_birch', 2, 'edge', 1.3]),
    understory: plants(
      ['fern_bracken', 4, 'edge'], ['taiga_lingonberry_tussock', 4, 'shade'], ['floor_moss_cushions', 3, 'shade'], ['floor_mossy_stump', 0.8, 'shade'],
      ['taiga_horsetail_reed_patch', 3, 'water'], ['floor_fallen_log', 0.8, 'shade']
    ),
    grass: 'taiga',
    soil: ['#5a5a36', '#4a3d28', '#54504a']
  })
];

export function findValley(id: string): ValleyDefinition {
  const found = VALLEYS.find((entry) => entry.id === id);
  if (found === undefined) {
    throw new Error(`There is no valley called "${id}".`);
  }
  return found;
}
