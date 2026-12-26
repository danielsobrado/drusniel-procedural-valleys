import type { BladeSettings, GrassDefinition } from './BladeSettings';

/** The world builder's tuned meadow, which every other grass changes a few numbers of. */
export const MEADOW: BladeSettings = {
  shortHeight: 0.24,
  tallHeight: 0.82,
  width: 0.045,
  density: 230,
  patchMeters: 17,
  bend: 0.42,
  splay: 0.6,
  twist: 0.85,
  tufts: 0.3,
  lean: 0.37,
  mounds: 0.42,
  gaps: 0.5,
  islands: 0,
  reach: 1,
  seedHeads: 0.12,
  seedHeight: 1.3,
  variety: 0.34,
  rootLight: 0.5,
  dryPatches: 0.34,
  joints: 5,
  roll: 0,
  gloss: 0.12,
  plumes: 0,
  plumeLength: 0.42,
  plumeWidth: 0.75,
  plumeDroop: 1,
  plumeSoftness: 0.5,
  plumeTone: 0.15
};

const grass = (
  id: string,
  label: string,
  biome: number,
  shape: GrassDefinition['shape'],
  [base, tip, dry]: readonly [string, string, string],
  changes: Partial<BladeSettings>
): GrassDefinition => ({ id, label, biome, shape, palette: { base, tip, dry }, settings: { ...MEADOW, ...changes } });

const STRAW = '#8b8450';

export const GRASSES: readonly GrassDefinition[] = [
  grass('meadow', 'Meadow', 4, 'slender', ['#4b7430', '#a9bf66', STRAW], {}),
  grass('hay', 'Hay meadow', 4, 'slender', ['#6d7434', '#cdbd72', '#a4924e'], { shortHeight: 0.4, tallHeight: 1.05, seedHeads: 0.42, seedHeight: 1.22, dryPatches: 0.7, patchMeters: 11 }),
  grass('lawn', 'Grazed turf', 4, 'slender', ['#4a7a2f', '#94b757', STRAW], { shortHeight: 0.07, tallHeight: 0.15, width: 0.02, density: 230, seedHeads: 0.02, gaps: 0.2, mounds: 0.2, patchMeters: 9 }),
  grass('woodland', 'Woodland floor', 6, 'broadleaf', ['#41602c', '#93b06a', '#7a7040'], { shortHeight: 0.14, tallHeight: 0.42, width: 0.044, density: 90, patchMeters: 12, seedHeads: 0.03, gaps: 0.95, bend: 0.6, rootLight: 0.62 }),
  grass('jungle', 'Rainforest floor', 7, 'broadleaf', ['#2f6028', '#76a356', '#6b7440'], { shortHeight: 0.18, tallHeight: 0.58, width: 0.074, density: 70, patchMeters: 9, seedHeads: 0, bend: 0.72, dryPatches: 0.08 }),
  grass('taiga', 'Taiga', 9, 'slender', ['#35573a', '#7a9560', '#7c7650'], { shortHeight: 0.12, tallHeight: 0.34, width: 0.032, density: 110, patchMeters: 10, seedHeads: 0.05 }),
  grass('tundra', 'Tundra', 10, 'slender', ['#5c5f3a', '#a3a07a', '#94794a'], { shortHeight: 0.06, tallHeight: 0.17, width: 0.02, density: 130, patchMeters: 7, seedHeads: 0.08, seedHeight: 1.6, gaps: 1, dryPatches: 0.6 }),
  grass('savanna', 'Savanna', 3, 'slender', ['#7a5f36', '#d4b87c', '#9a7f4a'], { shortHeight: 0.3, tallHeight: 1, width: 0.04, density: 120, patchMeters: 8, seedHeads: 0.32, seedHeight: 1.18, tufts: 0.55, gaps: 1, bend: 0.5, dryPatches: 0.5 }),
  grass('steppe', 'Cold steppe', 2, 'slender', ['#66613c', '#b9ae80', '#a08c5a'], { shortHeight: 0.16, tallHeight: 0.46, width: 0.026, density: 120, patchMeters: 9, seedHeads: 0.18, tufts: 0.7, gaps: 1, dryPatches: 0.6 }),
  grass('reedbed', 'Reed bed', 12, 'reed', ['#3b5532', '#8b9a56', '#8e7e48'], { shortHeight: 0.4, tallHeight: 1.15, width: 0.034, density: 110, patchMeters: 5, seedHeads: 0.14, bend: 0.22, splay: 1.1, gaps: 0.6 }),
  grass('straw_reed', 'Straw reeds', 9, 'reed', ['#63553c', '#a08c66', '#97845c'], {
    shortHeight: 0.02, tallHeight: 0.52, width: 0.026, density: 95, joints: 3, patchMeters: 5, islands: 0.42, reach: 0.5, bend: 0.4, splay: 1, tufts: 0.85, gaps: 1, seedHeads: 0.05, dryPatches: 0.6,
    plumes: 0.14, plumeLength: 0.24, plumeWidth: 1.6, plumeDroop: 1.6, plumeSoftness: 0.8, plumeTone: 0.2
  }),
  grass('ash_grass', 'Ash grass', 1, 'slender', ['#77736a', '#c4bfb2', '#a39c8c'], {
    shortHeight: 0.05, tallHeight: 0.6, width: 0.022, density: 75, patchMeters: 6, bend: 1.1, splay: 0.5, tufts: 0.85, lean: 0.9, gaps: 1, islands: 0.35, reach: 0.7, seedHeads: 0.1, joints: 4, roll: 0.4, variety: 0.5
  }),
  grass('violet_grass', 'Violet grass', 1, 'slender', ['#3a1550', '#c64fb4', '#7a3f9a'], {
    shortHeight: 0.24, tallHeight: 0.7, width: 0.036, density: 115, patchMeters: 9, bend: 0.95, splay: 0.6, tufts: 0.5, lean: 0.75, gaps: 0.4, reach: 0.85, seedHeads: 0.03, joints: 5, roll: 0.5, gloss: 0.5, variety: 0.7, rootLight: 0.25, dryPatches: 0.3
  }),
  grass('silver_grass', 'Silver grass', 12, 'strap', ['#14260d', '#3a5722', '#7d5a2a'], {
    shortHeight: 1.25, tallHeight: 1.85, width: 0.11, density: 80, patchMeters: 9, bend: 1.65, splay: 0.35, twist: 0.5, tufts: 0.6, lean: 0.5, mounds: 0.4, gaps: 0,
    seedHeads: 0, seedHeight: 0.9, variety: 0.8, rootLight: 0.12, dryPatches: 0.12, joints: 8, roll: 0.8, gloss: 0.5, plumes: 0.045, plumeLength: 0.52, plumeWidth: 0.64, plumeTone: 0.05
  })
];

const BY_ID = new Map(GRASSES.map((entry) => [entry.id, entry]));

export const isGrassId = (id: string): boolean => BY_ID.has(id);

export function findGrass(id: string): GrassDefinition {
  const found = BY_ID.get(id);
  if (found === undefined) {
    throw new Error(`There is no grass called "${id}".`);
  }
  return found;
}
