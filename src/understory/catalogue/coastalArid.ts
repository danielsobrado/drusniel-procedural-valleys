import { hexColor as C } from '../../core/color';
import { createRandom } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import { createCoastalSeaBuckthorn, createDesertCreosoteScrub, createSteppeBigSagebrush, createSteppeEphedraJointfir, createSteppeRabbitbrushClump } from './bushes';
import { createDesertBarrelCactusCluster, createDesertJoshuaAgave, createDesertPricklyPear } from './cacti';
import { createCoastalSamphireTuft, createSteppeCushionBuckwheat } from './cushions';
import { createCoastalSeaHolly } from './herbs';
import { createCoastalDriftwoodSnag, createDesertPetrifiedTrunk, createSteppeTwistedJuniperSnag } from './stumps';
import type { PlantDefinition } from './PlantDefinition';

// --- Biome 0: Marine / Coastal ---
function createCoastalBeachPeaTangle(b: OrganicMeshBuilder): void {
  const rng = createRandom(103);
  const stem = C('#5b7c3c');
  const leaf = C('#6a9145');
  const leafTip = C('#8bb25e');
  const petal = C('#b84e88');
  for (let r = 0; r < 6; r += 1) {
    const a = (r / 6) * Math.PI * 2 + rng() * 0.3;
    const pts = [];
    for (let k = 0; k < 4; k += 1) {
      const dist = 0.05 + k * 0.12;
      pts.push([Math.cos(a + k * 0.12) * dist, 0.025 + Math.sin(k * 0.8) * 0.02, Math.sin(a + k * 0.12) * dist]);
    }
    b.addTube(pts, [0.012, 0.01, 0.008, 0.005], 5, { colorBase: stem, colorTip: leaf });
    for (let p = 1; p < pts.length; p += 1) {
      for (const side of [-1, 1]) {
        b.addSculptedLeaf({
          origin: pts[p],
          yaw: a + side * 1.1,
          pitch: 0.18 + rng() * 0.25,
          length: 0.085,
          width: 0.048,
          arch: 0.015,
          segments: 3,
          colorBase: leaf,
          colorTip: leafTip,
        });
      }
    }
    if (r % 2 === 0) {
      const end = pts[2];
      b.addBlossom({
        center: [end[0], end[1] + 0.055, end[2]],
        radius: 0.048,
        petals: 5,
        tilt: [0.3, a, 0],
        colorPetal: petal,
        colorCore: C('#e5c0db'),
        cupDepth: 0.016,
      });
    }
  }
}

// --- Biome 2: Cold Desert / Steppe ---
export const COASTAL_ARID_BIOME_FLORA: readonly PlantDefinition[] = [
  // Biome 0: Marine / Coastal
  { id: 'coastal_driftwood_snag', biome: 0, kind: 'trunk', motionProfile: 'rigid', height: 1.18, weight: 0.7, conform: false, barkProfile: 'beech', build: createCoastalDriftwoodSnag },
  { id: 'coastal_sea_buckthorn', biome: 0, kind: 'understory', motionProfile: 'woody-shrub', height: 0.6, weight: 1.1, conform: false, build: createCoastalSeaBuckthorn },
  { id: 'coastal_sea_holly', biome: 0, kind: 'blossom', motionProfile: 'flexible-stem', height: 0.45, weight: 1.3, conform: true, build: createCoastalSeaHolly },
  { id: 'coastal_beach_pea_tangle', biome: 0, kind: 'blossom', motionProfile: 'grass-tuft', height: 0.15, weight: 1.4, conform: true, build: createCoastalBeachPeaTangle },
  { id: 'coastal_samphire_tuft', biome: 0, kind: 'smallPlant', motionProfile: 'grass-tuft', height: 0.3, weight: 1.5, conform: true, build: createCoastalSamphireTuft },
  // Biome 1: Hot Desert
  { id: 'desert_petrified_trunk', biome: 1, kind: 'trunk', motionProfile: 'rigid', height: 0.96, weight: 0.6, conform: false, barkProfile: 'beech', build: createDesertPetrifiedTrunk },
  { id: 'desert_prickly_pear', biome: 1, kind: 'understory', motionProfile: 'rigid', height: 0.68, weight: 1.2, conform: false, build: createDesertPricklyPear },
  { id: 'desert_barrel_cactus_cluster', biome: 1, kind: 'smallPlant', motionProfile: 'rigid', height: 0.42, weight: 1.3, conform: true, build: createDesertBarrelCactusCluster },
  { id: 'desert_joshua_agave', biome: 1, kind: 'understory', motionProfile: 'rigid', height: 1.02, weight: 1.0, conform: false, build: createDesertJoshuaAgave },
  { id: 'desert_creosote_scrub', biome: 1, kind: 'understory', motionProfile: 'woody-shrub', height: 0.64, weight: 1.3, conform: false, build: createDesertCreosoteScrub },
  // Biome 2: Cold Desert / Steppe
  { id: 'steppe_twisted_juniper_snag', biome: 2, kind: 'trunk', motionProfile: 'rigid', height: 1.06, weight: 0.6, conform: false, barkProfile: 'spruce', build: createSteppeTwistedJuniperSnag },
  { id: 'steppe_big_sagebrush', biome: 2, kind: 'understory', motionProfile: 'woody-shrub', height: 0.52, weight: 1.4, conform: false, build: createSteppeBigSagebrush },
  { id: 'steppe_cushion_buckwheat', biome: 2, kind: 'blossom', motionProfile: 'grass-tuft', height: 0.28, weight: 1.4, conform: true, build: createSteppeCushionBuckwheat },
  { id: 'steppe_ephedra_jointfir', biome: 2, kind: 'understory', motionProfile: 'flexible-stem', height: 0.54, weight: 1.2, conform: false, build: createSteppeEphedraJointfir },
  { id: 'steppe_rabbitbrush_clump', biome: 2, kind: 'blossom', motionProfile: 'woody-shrub', height: 0.56, weight: 1.3, conform: false, build: createSteppeRabbitbrushClump },
];
