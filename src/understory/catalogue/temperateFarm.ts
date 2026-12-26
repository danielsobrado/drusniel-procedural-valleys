import { hexColor as C } from '../../core/color';
import { createRandom } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import { createDeciduousBrambleArch, createDeciduousFoxgloveSpire, createDeciduousRhododendronClump } from './woodland';
import { createGrasslandGorseThicket } from './bushes';
import { createFarmCloverHayPatch, createRoadPlantainWheel } from './cushions';
import { createFarmCornflowerTuft, createFarmSunflowerTrio, createGrasslandPoppyTuft, createGrasslandThistleRosette, createGrasslandYarrowClump, createRoadChicoryStalk, createRoadMulleinSpire } from './herbs';
import { createDeciduousCoppiceStool, createFarmPollardWillowStump, createGrasslandHawthornStump, createRoadMilestoneStump } from './stumps';
import { createDeciduousWoodAnemonePatch, createFarmCornMaizeSheaf } from './carpets';
import { createFarmWindmill } from './windmill';
import type { PlantDefinition } from './PlantDefinition';

// --- Biome 6: Temperate Deciduous Forest ---
// --- Biome 14: Farm / Meadow Orchard ---
function createFarmLavenderMound(b: OrganicMeshBuilder): void {
  const rng = createRandom(1403);
  const [sageB, sageT, violet, lilac] = [C('#567360'), C('#8ba892'), C('#7a4fbe'), C('#b48ae6')];
  // A cushion of narrow grey leaves, standing in the middle and leaning out at the rim.
  for (let i = 0; i < 90; i += 1) {
    const share = Math.sqrt((i + 0.5) / 90);
    const yaw = i * Math.PI * (3 - Math.sqrt(5));
    b.addSculptedLeaf({
      origin: [Math.cos(yaw) * share * 0.12, 0.01, Math.sin(yaw) * share * 0.12],
      yaw: yaw + (rng() - 0.5) * 0.6,
      pitch: 1.35 - share * 0.85 + (rng() - 0.5) * 0.2,
      length: 0.2 + rng() * 0.08,
      width: 0.018,
      arch: 0.03,
      cup: 0.004,
      segments: 3,
      colorBase: sageB,
      colorTip: sageT
    });
  }
  for (let i = 0; i < 26; i += 1) {
    const share = Math.sqrt((i + 0.5) / 26);
    const angle = i * Math.PI * (3 - Math.sqrt(5)) + rng() * 0.3;
    const [dx, dz] = [Math.cos(angle) * share, Math.sin(angle) * share];
    const h = 0.42 - share * 0.09 + rng() * 0.06;
    const top: [number, number, number] = [dx * 0.27, h, dz * 0.27];
    b.addTube([[dx * 0.08, 0.02, dz * 0.08], [dx * 0.2, h * 0.62, dz * 0.2], top], [0.004, 0.0035, 0.003], 4, { colorBase: sageB, colorTip: sageT });
    // Flowers sit in whorls that shrink towards the tip.
    for (let whorl = 0; whorl < 4; whorl += 1) {
      const size = 0.0135 * (1 - whorl * 0.16);
      b.addBlob({
        center: [top[0] + dx * whorl * 0.004, h + whorl * 0.0165, top[2] + dz * whorl * 0.004],
        radiusX: size,
        radiusY: 0.0115,
        radiusZ: size,
        rings: 3,
        sides: 5,
        ribAmp: 0.2,
        colorBase: violet,
        colorTop: lilac
      });
    }
  }
}

export const TEMPERATE_ROAD_FARM_BIOME_FLORA: readonly PlantDefinition[] = [
  // Biome 4: Grassland
  { id: 'grassland_hawthorn_stump', biome: 4, kind: 'trunk', motionProfile: 'woody-shrub', height: 0.85, weight: 0.65, conform: false, barkProfile: 'beech', build: createGrasslandHawthornStump },
  { id: 'grassland_gorse_thicket', biome: 4, kind: 'blossom', motionProfile: 'woody-shrub', height: 0.52, weight: 1.2, conform: false, build: createGrasslandGorseThicket },
  { id: 'grassland_yarrow_clump', biome: 4, kind: 'blossom', motionProfile: 'flexible-stem', height: 0.44, weight: 1.4, conform: true, build: createGrasslandYarrowClump },
  { id: 'grassland_thistle_rosette', biome: 4, kind: 'blossom', motionProfile: 'flexible-stem', height: 0.46, weight: 1.2, conform: true, build: createGrasslandThistleRosette },
  { id: 'grassland_poppy_tuft', biome: 4, kind: 'blossom', motionProfile: 'flexible-stem', height: 0.42, weight: 1.5, conform: true, build: createGrasslandPoppyTuft },
  // Biome 6: Temperate Deciduous Forest
  { id: 'deciduous_coppice_stool', biome: 6, kind: 'trunk', motionProfile: 'woody-shrub', height: 0.96, weight: 0.75, conform: false, barkProfile: 'beech', build: createDeciduousCoppiceStool },
  { id: 'deciduous_bramble_arch', biome: 6, kind: 'understory', motionProfile: 'woody-shrub', height: 0.42, weight: 1.2, conform: false, build: createDeciduousBrambleArch },
  { id: 'deciduous_rhododendron_clump', biome: 6, kind: 'blossom', motionProfile: 'woody-shrub', height: 0.55, weight: 1.1, conform: false, build: createDeciduousRhododendronClump },
  { id: 'deciduous_foxglove_spire', biome: 6, kind: 'blossom', motionProfile: 'flexible-stem', height: 0.74, weight: 1.3, conform: false, build: createDeciduousFoxgloveSpire },
  { id: 'deciduous_wood_anemone_patch', biome: 6, kind: 'blossom', motionProfile: 'grass-tuft', height: 0.24, weight: 1.5, conform: true, build: createDeciduousWoodAnemonePatch },
  // Biome 13: Road Verge
  { id: 'road_milestone_stump', biome: 13, kind: 'trunk', motionProfile: 'rigid', height: 0.78, weight: 0.55, conform: false, barkProfile: 'beech', build: createRoadMilestoneStump },
  { id: 'road_chicory_stalk', biome: 13, kind: 'blossom', motionProfile: 'flexible-stem', height: 0.54, weight: 1.4, conform: true, build: createRoadChicoryStalk },
  { id: 'road_mullein_spire', biome: 13, kind: 'blossom', motionProfile: 'flexible-stem', height: 0.96, weight: 1.1, conform: false, build: createRoadMulleinSpire },
  { id: 'road_plantain_wheel', biome: 13, kind: 'smallPlant', motionProfile: 'grass-tuft', height: 0.24, weight: 1.6, conform: true, build: createRoadPlantainWheel },
  { id: 'road_blackberry_hedgerow', biome: 13, kind: 'understory', motionProfile: 'woody-shrub', height: 0.42, weight: 1.1, conform: false, build: createDeciduousBrambleArch },
  // Biome 14: Farm / Orchard Meadow
  { id: 'farm_pollard_willow_stump', biome: 14, kind: 'trunk', motionProfile: 'woody-shrub', height: 1.24, weight: 0.65, conform: false, barkProfile: 'beech', build: createFarmPollardWillowStump },
  { id: 'farm_sunflower_trio', biome: 14, kind: 'blossom', motionProfile: 'flexible-stem', height: 1.06, weight: 1.2, conform: false, build: createFarmSunflowerTrio },
  { id: 'farm_lavender_mound', biome: 14, kind: 'blossom', motionProfile: 'woody-shrub', height: 0.46, weight: 1.4, conform: true, build: createFarmLavenderMound },
  { id: 'farm_corn_maize_sheaf', biome: 14, kind: 'understory', motionProfile: 'flexible-stem', height: 1.18, weight: 1.2, conform: false, build: createFarmCornMaizeSheaf },
  { id: 'farm_cornflower_tuft', biome: 14, kind: 'blossom', motionProfile: 'flexible-stem', height: 0.56, weight: 1.3, conform: true, build: createFarmCornflowerTuft },
  { id: 'farm_windmill', biome: 14, kind: 'floor', motionProfile: 'rigid', height: 13, weight: 0.05, conform: false, build: createFarmWindmill },
  { id: 'farm_clover_hay_patch', biome: 14, kind: 'blossom', motionProfile: 'grass-tuft', height: 0.24, weight: 1.6, conform: true, build: createFarmCloverHayPatch },
];
