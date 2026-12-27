import type { PlantMesh } from '../core/mesh';
import { COMMON_FLORA } from './catalogue/common';
import { COASTAL_ARID_BIOME_FLORA } from './catalogue/coastalArid';
import { COLD_ALPINE_BIOME_FLORA } from './catalogue/coldAlpine';
import type { PlantDefinition, PlantMotion } from './catalogue/PlantDefinition';
import { FROSTGARD_FLORA } from './catalogue/frostgard';
import { SAVANNA_BADLANDS_BIOME_FLORA } from './catalogue/savannaBadlands';
import { STONES } from './catalogue/stones';
import { TEMPERATE_ROAD_FARM_BIOME_FLORA } from './catalogue/temperateFarm';
import { TROPICAL_BIOME_FLORA } from './catalogue/tropical';
import { LUMESHIRE_FLORA } from './catalogue/lumeshire';
import { UMBRAKOR_FLORA } from './catalogue/umbrakor';
import { WETLAND_RAINFOREST_BIOME_FLORA } from './catalogue/wetlandRainforest';
import { WYRMREACH_FLORA } from './catalogue/wyrmreach';
import { OrganicMeshBuilder, type MeshDetail } from './OrganicMeshBuilder';

export type { PlantDefinition, PlantKind, PlantMotion } from './catalogue/PlantDefinition';

export const PLANTS: readonly PlantDefinition[] = [
  ...COMMON_FLORA,
  ...TEMPERATE_ROAD_FARM_BIOME_FLORA,
  ...COLD_ALPINE_BIOME_FLORA,
  ...WETLAND_RAINFOREST_BIOME_FLORA,
  ...TROPICAL_BIOME_FLORA,
  ...SAVANNA_BADLANDS_BIOME_FLORA,
  ...COASTAL_ARID_BIOME_FLORA,
  ...STONES,
  ...WYRMREACH_FLORA,
  ...FROSTGARD_FLORA,
  ...UMBRAKOR_FLORA,
  ...LUMESHIRE_FLORA
];

const BY_ID = new Map(PLANTS.map((plant) => [plant.id, plant]));

/** Metres a plant's top may lean in full wind, per metre of its height. */
const FLEX: Readonly<Record<PlantMotion, number>> = {
  rigid: 0,
  'fallen-leaf': 0.06,
  'woody-shrub': 0.35,
  broadleaf: 0.5,
  'fern-frond': 0.75,
  'flexible-stem': 0.9,
  'grass-tuft': 1
};

/** From a portrait to a speck. */
export const PLANT_LEVELS: readonly MeshDetail[] = [
  { rings: 1, leaves: 1, portrait: true },
  { rings: 1, leaves: 1, portrait: false },
  { rings: 0.6, leaves: 0.62, portrait: false },
  { rings: 0.34, leaves: 0.28, portrait: false }
];

export const isPlantId = (id: string): boolean => BY_ID.has(id);

export function findPlant(id: string): PlantDefinition {
  const plant = BY_ID.get(id);
  if (plant === undefined) {
    throw new Error(`There is no plant called "${id}".`);
  }
  return plant;
}

/** Mesh a plant of the catalogue. Level 0 is for portraits, 1 to 3 for scenes. */
export function generatePlant(id: string, level = 1): PlantMesh {
  const plant = findPlant(id);
  const detail = PLANT_LEVELS[Math.min(PLANT_LEVELS.length - 1, Math.max(0, Math.round(level)))];
  const builder = new OrganicMeshBuilder(detail);
  plant.build(builder);
  return builder.build(FLEX[plant.motionProfile], plant.ice);
}

/** `deciduous_wood_anemone_patch` becomes `Wood anemone patch`. */
export function plantLabel(id: string): string {
  if (id === 'fern_lady') {
    return 'Lady fern';
  }
  const words = id.replace(/^(temperate_rain|[a-z]+)_/, '').replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}
