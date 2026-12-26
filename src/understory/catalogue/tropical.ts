import { createSeasonalLantanaBush } from './bushes';
import { createRainforestBirdOfParadise, createRainforestBromeliadEpiphyte, createRainforestElephantEar, createRainforestMonsteraPatch, createRainforestNestFern, createRainforestSwordLily, createRainforestTreeFern, createRainforestUndergrowth, createSeasonalBambooCulmClump, createSeasonalCycadCrown, createSeasonalHeliconiaCluster } from './herbs';
import { createRainforestButtressSnag, createSeasonalTeakStump } from './stumps';
import type { PlantDefinition } from './PlantDefinition';

// --- Biome 7: Tropical Rainforest ---
export const TROPICAL_BIOME_FLORA: readonly PlantDefinition[] = [
  // Biome 5: Tropical Seasonal Forest
  { id: 'seasonal_teak_stump', biome: 5, kind: 'trunk', motionProfile: 'rigid', height: 0.72, weight: 0.65, conform: false, barkProfile: 'pine', build: createSeasonalTeakStump },
  { id: 'seasonal_bamboo_culm_clump', biome: 5, kind: 'understory', motionProfile: 'flexible-stem', height: 1.04, weight: 1.1, conform: false, build: createSeasonalBambooCulmClump },
  { id: 'seasonal_heliconia_cluster', biome: 5, kind: 'blossom', motionProfile: 'broadleaf', height: 0.74, weight: 1.2, conform: false, build: createSeasonalHeliconiaCluster },
  { id: 'seasonal_cycad_crown', biome: 5, kind: 'understory', motionProfile: 'fern-frond', height: 0.65, weight: 1.1, conform: false, build: createSeasonalCycadCrown },
  { id: 'seasonal_lantana_bush', biome: 5, kind: 'blossom', motionProfile: 'woody-shrub', height: 0.46, weight: 1.3, conform: false, build: createSeasonalLantanaBush },
  // Biome 7: Tropical Rainforest
  { id: 'rainforest_buttress_snag', biome: 7, kind: 'trunk', motionProfile: 'rigid', height: 1.32, weight: 0.65, conform: false, barkProfile: 'pine', build: createRainforestButtressSnag },
  { id: 'rainforest_tree_fern', biome: 7, kind: 'understory', motionProfile: 'fern-frond', height: 0.96, weight: 1.1, conform: false, build: createRainforestTreeFern },
  { id: 'rainforest_monstera_patch', biome: 7, kind: 'broadleaf', motionProfile: 'broadleaf', height: 0.5, weight: 1.3, conform: false, build: createRainforestMonsteraPatch },
  { id: 'rainforest_bird_of_paradise', biome: 7, kind: 'blossom', motionProfile: 'broadleaf', height: 0.74, weight: 1.2, conform: false, build: createRainforestBirdOfParadise },
  { id: 'rainforest_bromeliad_epiphyte', biome: 7, kind: 'blossom', motionProfile: 'rigid', height: 0.36, weight: 1.4, conform: true, build: createRainforestBromeliadEpiphyte },
  { id: 'rainforest_elephant_ear', biome: 7, kind: 'broadleaf', motionProfile: 'broadleaf', height: 1.6, weight: 1.2, conform: false, build: createRainforestElephantEar },
  { id: 'rainforest_nest_fern', biome: 7, kind: 'broadleaf', motionProfile: 'broadleaf', height: 1.3, weight: 1.1, conform: false, build: createRainforestNestFern },
  { id: 'rainforest_sword_lily', biome: 7, kind: 'understory', motionProfile: 'flexible-stem', height: 1.1, weight: 1, conform: false, build: createRainforestSwordLily },
  { id: 'rainforest_undergrowth', biome: 7, kind: 'understory', motionProfile: 'grass-tuft', height: 0.42, weight: 1.6, conform: false, build: createRainforestUndergrowth },
];
