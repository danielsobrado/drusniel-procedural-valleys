import { hexColor as C } from '../../core/color';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import { createTaigaLabradorTeaBush, createTaigaLingonberryTussock, createTundraKrummholzBirch } from './bushes';
import { createTundraArcticWillowMat, createTundraCrowberryCushion, createTundraReindeerLichenClump } from './cushions';
import { createGlacierFrozenLichenSnag, createTaigaPineWindfallSnag } from './stumps';
import { createTaigaCloudberryMat, createTaigaHorsetailReedPatch, createTundraCottonGrassTuft } from './carpets';
import type { PlantDefinition } from './PlantDefinition';

// --- Biome 10: Tundra ---
// --- Biome 11: Glacier ---
function createGlacierPenitentesCluster(b: OrganicMeshBuilder): void {
  const baseIce = C('#6898bd');
  const sunTip = C('#e4f2fc');
  b.addRootCollar({ center: [0, 0, 0], radius: 0.44, height: 0.12, sides: 12, colorBase: C('#a8cde4'), colorTop: sunTip });
  for (let i = 0; i < 10; i += 1) {
    const row = Math.floor(i / 5);
    const col = i % 5;
    const x = (col - 2.0) * 0.15 + row * 0.05;
    const z = (row - 0.5) * 0.22;
    const h = 0.56 + ((i * 3) % 4) * 0.15;
    b.addFacetedPrism({
      base: [x, -0.06, z],
      height: h,
      radiusX: 0.062,
      radiusZ: 0.11,
      sides: 6,
      tiers: 6,
      tilt: [0.18, 0.15, -0.1],
      taper: 0.88,
      colorBase: baseIce,
      colorTip: sunTip,
    });
  }
}

function createGlacierBlueSeracSpur(b: OrganicMeshBuilder): void {
  const deepBlue = C('#4580b4');
  const frostTip = C('#d4ebf8');
  b.addRootCollar({ center: [0, 0, 0], radius: 0.42, height: 0.14, sides: 12, colorBase: C('#90bddc'), colorTop: frostTip });
  b.addFacetedPrism({ base: [0, -0.1, 0], height: 1.26, radiusX: 0.27, radiusZ: 0.22, sides: 8, tiers: 7, tilt: [0.1, 0.3, -0.08], taper: 0.78, colorBase: deepBlue, colorTip: frostTip });
  const shards: readonly (readonly [number, number, number, number, number, readonly number[]])[] = [
    [-0.22, 0.12, 0.82, 0.16, 0.15, [0.22, 0.1, 0.18]],
    [0.22, -0.1, 0.72, 0.15, 0.14, [-0.15, -0.2, -0.22]],
    [-0.08, -0.24, 0.56, 0.14, 0.13, [-0.26, 0.5, 0.1]],
    [0.14, 0.22, 0.48, 0.13, 0.12, [0.28, -0.4, -0.12]],
    [-0.32, -0.04, 0.38, 0.11, 0.1, [0.12, 0.3, 0.34]],
  ];
  for (const [bx, bz, h, rx, rz, tilt] of shards) {
    b.addFacetedPrism({ base: [bx, -0.08, bz], height: h, radiusX: rx, radiusZ: rz, sides: 7, tiers: 5, tilt, taper: 0.82, colorBase: deepBlue, colorTip: frostTip });
  }
}

function createGlacierFrostCrystalRose(b: OrganicMeshBuilder): void {
  const iceB = C('#6ba6d2');
  const iceT = C('#ecf7ff');
  b.addBlob({ center: [0, 0.04, 0], radiusX: 0.22, radiusY: 0.08, radiusZ: 0.22, rings: 4, sides: 9, colorBase: iceB, colorTop: iceT });
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2;
    b.addFacetedPrism({
      base: [Math.cos(a) * 0.08, 0.03, Math.sin(a) * 0.08],
      height: 0.34 + (i % 3) * 0.09,
      radiusX: 0.04,
      radiusZ: 0.02,
      sides: 6,
      tiers: 4,
      tilt: [Math.sin(a) * 0.65, a, -Math.cos(a) * 0.65],
      taper: 0.68,
      colorBase: iceB,
      colorTip: iceT,
    });
  }
}

function createGlacierPressureRidgeHeave(b: OrganicMeshBuilder): void {
  const shadowIce = C('#4f83ad');
  const ridgeTip = C('#dff0fa');
  b.addRootCollar({ center: [0, 0, 0], radius: 0.46, height: 0.11, sides: 12, colorBase: C('#9cc4df'), colorTop: ridgeTip });
  const slabs = [
    { base: [-0.12, -0.08, 0], h: 0.58, rx: 0.26, rz: 0.065, tilt: [0.42, 0.2, 0.15] },
    { base: [0.14, -0.08, 0.06], h: 0.64, rx: 0.24, rz: 0.06, tilt: [-0.38, -0.1, -0.18] },
    { base: [0.02, -0.08, -0.18], h: 0.48, rx: 0.22, rz: 0.055, tilt: [0.28, 0.6, 0.22] },
    { base: [-0.04, -0.08, 0.22], h: 0.42, rx: 0.2, rz: 0.05, tilt: [-0.32, -0.5, -0.14] },
    { base: [-0.26, -0.08, -0.14], h: 0.36, rx: 0.17, rz: 0.045, tilt: [0.22, 0.9, 0.28] },
    { base: [0.26, -0.08, 0.16], h: 0.34, rx: 0.16, rz: 0.045, tilt: [-0.24, -0.8, -0.26] },
  ];
  for (const s of slabs) {
    b.addFacetedPrism({ base: s.base, height: s.h, radiusX: s.rx, radiusZ: s.rz, sides: 7, tiers: 5, tilt: s.tilt, taper: 0.35, colorBase: shadowIce, colorTip: ridgeTip });
  }
}

export const COLD_ALPINE_BIOME_FLORA: readonly PlantDefinition[] = [
  // Biome 9: Taiga
  { id: 'taiga_pine_windfall_snag', biome: 9, kind: 'trunk', motionProfile: 'rigid', height: 1.28, weight: 0.65, conform: false, barkProfile: 'spruce', build: createTaigaPineWindfallSnag },
  { id: 'taiga_labrador_tea_bush', biome: 9, kind: 'blossom', motionProfile: 'woody-shrub', height: 0.46, weight: 1.3, conform: false, build: createTaigaLabradorTeaBush },
  { id: 'taiga_cloudberry_mat', biome: 9, kind: 'blossom', motionProfile: 'grass-tuft', height: 0.18, weight: 1.5, conform: true, build: createTaigaCloudberryMat },
  { id: 'taiga_lingonberry_tussock', biome: 9, kind: 'smallPlant', motionProfile: 'woody-shrub', height: 0.2, weight: 1.4, conform: true, build: createTaigaLingonberryTussock },
  { id: 'taiga_horsetail_reed_patch', biome: 9, kind: 'smallPlant', motionProfile: 'flexible-stem', height: 0.52, weight: 1.4, conform: false, build: createTaigaHorsetailReedPatch },
  // Biome 10: Tundra
  { id: 'tundra_krummholz_dwarf_birch', biome: 10, kind: 'trunk', motionProfile: 'woody-shrub', height: 0.36, weight: 0.85, conform: true, barkProfile: 'beech', build: createTundraKrummholzBirch },
  { id: 'tundra_arctic_willow_mat', biome: 10, kind: 'understory', motionProfile: 'rigid', height: 0.18, weight: 1.4, conform: true, build: createTundraArcticWillowMat },
  { id: 'tundra_crowberry_cushion', biome: 10, kind: 'smallPlant', motionProfile: 'rigid', height: 0.15, weight: 1.5, conform: true, build: createTundraCrowberryCushion },
  { id: 'tundra_cotton_grass_tuft', biome: 10, kind: 'blossom', motionProfile: 'grass-tuft', height: 0.36, weight: 1.5, conform: true, build: createTundraCottonGrassTuft },
  { id: 'tundra_reindeer_lichen_clump', biome: 10, kind: 'smallPlant', motionProfile: 'rigid', height: 0.14, weight: 1.5, conform: true, build: createTundraReindeerLichenClump },
  // Biome 11: Glacier (formations, crystals & rime snag)
  { id: 'glacier_penitentes_cluster', biome: 11, kind: 'ice', ice: true, motionProfile: 'rigid', height: 0.98, weight: 1.3, conform: false, build: createGlacierPenitentesCluster },
  { id: 'glacier_blue_serac_spur', biome: 11, kind: 'ice', ice: true, motionProfile: 'rigid', height: 1.24, weight: 1.1, conform: false, build: createGlacierBlueSeracSpur },
  { id: 'glacier_frost_crystal_rose', biome: 11, kind: 'ice', ice: true, motionProfile: 'rigid', height: 0.45, weight: 1.5, conform: true, build: createGlacierFrostCrystalRose },
  { id: 'glacier_pressure_ridge_heave', biome: 11, kind: 'ice', ice: true, motionProfile: 'rigid', height: 0.62, weight: 1.2, conform: false, build: createGlacierPressureRidgeHeave },
  { id: 'glacier_frozen_lichen_snag', biome: 11, kind: 'trunk', motionProfile: 'rigid', height: 1.04, weight: 0.7, conform: false, barkProfile: 'spruce', build: createGlacierFrozenLichenSnag },
];
