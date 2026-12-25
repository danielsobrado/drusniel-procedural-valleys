import { createBadlandsApachePlumeShrub, createSavannaWaitABitThorn } from './bushes';
import { createBadlandsCenturyAgave, createBadlandsChollaSkeleton, createSavannaAloeCandelabra } from './cacti';
import { createBadlandsMarigoldTuft } from './herbs';
import { createBadlandsBrittlebushSnag, createSavannaBaobabSapling, createSavannaTermiteStump } from './stumps';
import { createSavannaRedOatTussock } from './carpets';
import type { PlantDefinition } from './PlantDefinition';

// --- Biome 32: Stonehold Badlands / Canyon ---
export const SAVANNA_BADLANDS_BIOME_FLORA: readonly PlantDefinition[] = [
  // Biome 3: Savanna
  { id: 'savanna_termite_stump', biome: 3, kind: 'trunk', motionProfile: 'rigid', height: 1.15, weight: 0.6, conform: false, barkProfile: 'beech', build: createSavannaTermiteStump },
  { id: 'savanna_wait_a_bit_thorn', biome: 3, kind: 'understory', motionProfile: 'woody-shrub', height: 0.58, weight: 1.2, conform: false, build: createSavannaWaitABitThorn },
  { id: 'savanna_aloe_candelabra', biome: 3, kind: 'blossom', motionProfile: 'rigid', height: 0.88, weight: 1.1, conform: false, build: createSavannaAloeCandelabra },
  { id: 'savanna_baobab_sapling', biome: 3, kind: 'trunk', motionProfile: 'woody-shrub', height: 0.9, weight: 0.7, conform: false, barkProfile: 'beech', build: createSavannaBaobabSapling },
  { id: 'savanna_red_oat_tussock', biome: 3, kind: 'smallPlant', motionProfile: 'grass-tuft', height: 0.5, weight: 1.6, conform: true, build: createSavannaRedOatTussock },
  // Biome 32: Stonehold Badlands
  { id: 'badlands_brittlebush_snag', biome: 32, kind: 'trunk', motionProfile: 'rigid', height: 1.08, weight: 0.65, conform: false, barkProfile: 'spruce', build: createBadlandsBrittlebushSnag },
  { id: 'badlands_cholla_skeleton', biome: 32, kind: 'understory', motionProfile: 'rigid', height: 0.76, weight: 1.2, conform: false, build: createBadlandsChollaSkeleton },
  { id: 'badlands_century_agave', biome: 32, kind: 'understory', motionProfile: 'rigid', height: 1.02, weight: 1.1, conform: false, build: createBadlandsCenturyAgave },
  { id: 'badlands_desert_marigold_tuft', biome: 32, kind: 'blossom', motionProfile: 'grass-tuft', height: 0.32, weight: 1.5, conform: true, build: createBadlandsMarigoldTuft },
  { id: 'badlands_apache_plume_shrub', biome: 32, kind: 'blossom', motionProfile: 'woody-shrub', height: 0.62, weight: 1.3, conform: false, build: createBadlandsApachePlumeShrub },
];
