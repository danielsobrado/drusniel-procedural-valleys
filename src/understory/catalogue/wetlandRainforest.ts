import { createTemperateRainSalalThicket, createWetlandBogMyrtleClump } from './bushes';
import { createWetlandSundewSphagnumPad } from './cushions';
import { createTemperateRainDevilsClub, createWetlandPitcherPlantCluster, createWetlandSkunkCabbageRosette } from './herbs';
import { createTemperateRainNurseStump, createWetlandCypressKnees } from './stumps';
import { createTemperateRainOxalisCarpet, createTemperateRainTrilliumTrio } from './carpets';
import { createLilyPads, createSedgeTussock } from './floorCover';
import type { PlantDefinition } from './PlantDefinition';

// --- Biome 12: Wetland / Mire ---
export const WETLAND_RAINFOREST_BIOME_FLORA: readonly PlantDefinition[] = [
  // Biome 8: Temperate Rainforest
  { id: 'temperate_rain_nurse_stump', biome: 8, kind: 'trunk', motionProfile: 'rigid', height: 1.08, weight: 0.7, conform: false, barkProfile: 'spruce', build: createTemperateRainNurseStump },
  { id: 'temperate_rain_devils_club', biome: 8, kind: 'understory', motionProfile: 'broadleaf', height: 0.88, weight: 1.1, conform: false, build: createTemperateRainDevilsClub },
  { id: 'temperate_rain_salal_thicket', biome: 8, kind: 'understory', motionProfile: 'woody-shrub', height: 0.44, weight: 1.3, conform: false, build: createTemperateRainSalalThicket },
  { id: 'temperate_rain_trillium_trio', biome: 8, kind: 'blossom', motionProfile: 'grass-tuft', height: 0.28, weight: 1.4, conform: true, build: createTemperateRainTrilliumTrio },
  { id: 'temperate_rain_oxalis_carpet', biome: 8, kind: 'blossom', motionProfile: 'grass-tuft', height: 0.14, weight: 1.6, conform: true, build: createTemperateRainOxalisCarpet },
  // Biome 12: Wetland
  { id: 'wetland_cypress_knees', biome: 12, kind: 'trunk', motionProfile: 'rigid', height: 0.62, weight: 0.75, conform: false, barkProfile: 'swamp', build: createWetlandCypressKnees },
  { id: 'wetland_pitcher_plant_cluster', biome: 12, kind: 'blossom', motionProfile: 'flexible-stem', height: 0.48, weight: 1.3, conform: false, build: createWetlandPitcherPlantCluster },
  { id: 'wetland_skunk_cabbage_rosette', biome: 12, kind: 'understory', motionProfile: 'broadleaf', height: 0.44, weight: 1.2, conform: true, build: createWetlandSkunkCabbageRosette },
  { id: 'wetland_bog_myrtle_clump', biome: 12, kind: 'understory', motionProfile: 'woody-shrub', height: 0.52, weight: 1.3, conform: false, build: createWetlandBogMyrtleClump },
  { id: 'wetland_sundew_sphagnum_pad', biome: 12, kind: 'blossom', motionProfile: 'grass-tuft', height: 0.28, weight: 1.5, conform: true, build: createWetlandSundewSphagnumPad },
  { id: 'wetland_lily_pads', biome: 12, kind: 'floor', motionProfile: 'rigid', height: 0.12, weight: 1.2, conform: false, floats: true, build: createLilyPads },
  { id: 'wetland_sedge_tussock', biome: 12, kind: 'understory', motionProfile: 'grass-tuft', height: 0.85, weight: 1.5, conform: false, build: createSedgeTussock },
];
