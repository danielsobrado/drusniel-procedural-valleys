import type { BladePalette, BladeSettings, GrassDefinition } from './BladeSettings';

/** The world builder's tuned meadow, which every other grass changes a few numbers of. */
export const MEADOW: BladeSettings = {
  shortHeight: 0.24,
  tallHeight: 0.82,
  width: 0.03,
  density: 260,
  patchMeters: 17,
  bend: 0.42,
  splay: 0.6,
  twist: 0.85,
  tufts: 0.3,
  lean: 0.37,
  mounds: 0.42,
  gaps: 0.32,
  patchwork: 1,
  islands: 0,
  reach: 1,
  seedHeads: 0.1,
  seedHeight: 1.3,
  variety: 0.34,
  rootLight: 0.4,
  dryPatches: 0.5,
  joints: 5,
  roll: 0,
  gloss: 0.12,
  waves: 0,
  plumes: 0,
  plumeLength: 0.42,
  plumeWidth: 0.75,
  plumeDroop: 1,
  plumeSoftness: 0.5,
  plumeTone: 0.15,
  ears: 0,
  earLength: 0.2,
  earNod: 0.6,
  awns: 1
};

const grass = (
  id: string,
  label: string,
  biome: number,
  shape: GrassDefinition['shape'],
  [base, tip, dry]: readonly [string, string, string],
  changes: Partial<BladeSettings>,
  heads: Partial<BladePalette> = {}
): GrassDefinition => ({ id, label, biome, shape, palette: { base, tip, dry, ...heads }, settings: { ...MEADOW, ...changes } });

const STRAW = '#93865a';
const GRAIN = { stem: '#c79a48', plume: '#e3b04e', plumeAged: '#f0cb7c' } as const;

export const GRASSES: readonly GrassDefinition[] = [
  grass('meadow', 'Meadow', 4, 'slender', ['#3b4c23', '#88904f', STRAW], {}),
  grass('hay', 'Hay meadow', 4, 'slender', ['#565a2e', '#b3a268', '#94834e'], { shortHeight: 0.4, tallHeight: 1.05, seedHeads: 0.42, seedHeight: 1.22, dryPatches: 0.7, patchMeters: 11 }),
  grass('lawn', 'Grazed turf', 4, 'slender', ['#3d5426', '#7c8c48', STRAW], { shortHeight: 0.07, tallHeight: 0.15, width: 0.02, density: 230, seedHeads: 0.02, gaps: 0.2, mounds: 0.2, patchMeters: 9 }),
  grass('woodland', 'Woodland floor', 6, 'broadleaf', ['#37472a', '#7d8a55', '#7a7040'], { shortHeight: 0.14, tallHeight: 0.42, width: 0.044, density: 90, patchMeters: 12, seedHeads: 0.03, gaps: 0.95, bend: 0.6, rootLight: 0.45 }),
  grass('jungle', 'Rainforest floor', 7, 'broadleaf', ['#2b4526', '#5f7c48', '#6b7440'], { shortHeight: 0.18, tallHeight: 0.58, width: 0.042, density: 150, patchMeters: 9, seedHeads: 0, bend: 0.72, dryPatches: 0.08 }),
  grass('taiga', 'Taiga', 9, 'slender', ['#35452c', '#75814f', '#7c7650'], { shortHeight: 0.12, tallHeight: 0.34, width: 0.024, density: 210, patchMeters: 10, seedHeads: 0.05 }),
  grass('tundra', 'Tundra', 10, 'slender', ['#5c5f3a', '#a3a07a', '#94794a'], { shortHeight: 0.06, tallHeight: 0.17, width: 0.02, density: 130, patchMeters: 7, seedHeads: 0.08, seedHeight: 1.6, gaps: 1, dryPatches: 0.6 }),
  grass('savanna', 'Savanna', 3, 'slender', ['#6a5532', '#c0a670', '#9a7f4a'], { shortHeight: 0.3, tallHeight: 1, width: 0.04, density: 120, patchMeters: 8, seedHeads: 0.32, seedHeight: 1.18, tufts: 0.55, gaps: 1, bend: 0.5, dryPatches: 0.5 }),
  grass('steppe', 'Cold steppe', 2, 'slender', ['#66613c', '#b9ae80', '#a08c5a'], { shortHeight: 0.16, tallHeight: 0.46, width: 0.026, density: 120, patchMeters: 9, seedHeads: 0.18, tufts: 0.7, gaps: 1, dryPatches: 0.6 }),
  grass('reedbed', 'Reed bed', 12, 'reed', ['#36462a', '#828750', '#8e7e48'], { shortHeight: 0.4, tallHeight: 1.15, width: 0.034, density: 110, patchMeters: 5, seedHeads: 0.14, bend: 0.22, splay: 1.1, gaps: 0.6 }),
  grass('straw_reed', 'Straw reeds', 9, 'reed', ['#63553c', '#a08c66', '#97845c'], {
    shortHeight: 0.02, tallHeight: 0.44, width: 0.034, density: 35, joints: 3, patchMeters: 5, patchwork: 0, islands: 0.36, reach: 0.36, bend: 0.4, splay: 1, tufts: 0.85, gaps: 1, seedHeads: 0.05, dryPatches: 0.6,
    plumes: 0.1, plumeLength: 0.34, plumeWidth: 1.6, plumeDroop: 2.3, plumeSoftness: 1, plumeTone: 0
  }),
  grass('ash_grass', 'Ash grass', 1, 'slender', ['#77736a', '#c4bfb2', '#a39c8c'], {
    shortHeight: 0.05, tallHeight: 0.6, width: 0.03, density: 75, patchMeters: 6, patchwork: 0, bend: 1.1, splay: 0.5, tufts: 0.85, lean: 0.9, gaps: 1, islands: 0.35, reach: 0.7, seedHeads: 0.1, joints: 4, roll: 0.4, variety: 0.5
  }),
  grass('violet_grass', 'Violet grass', 1, 'slender', ['#34186a', '#a850d8', '#e04ab4'], {
    shortHeight: 0.24, tallHeight: 0.7, width: 0.036, density: 95, patchMeters: 9, patchwork: 0, bend: 0.95, splay: 0.6, tufts: 0.5, lean: 0.75, gaps: 0.4, reach: 0.85, seedHeads: 0.03, joints: 5, roll: 0.5, gloss: 0.5, variety: 0.7, rootLight: 0.25, dryPatches: 0.75
  }),
  grass('wheat', 'Ripe wheat', 14, 'slender', ['#6b5222', '#c0913e', '#c39a4c'], {
    shortHeight: 0.5, tallHeight: 0.84, width: 0.037, density: 45, patchMeters: 14, patchwork: 0, bend: 0.75, splay: 0.6, twist: 0.7, tufts: 0, lean: 0.1, mounds: 0, gaps: 0,
    seedHeads: 0, seedHeight: 1.06, variety: 0.45, rootLight: 0.32, dryPatches: 0.15, reach: 0.78, joints: 5, gloss: 0.3, waves: 1, ears: 0.8, earLength: 0.25, earNod: 0.6
  }, GRAIN),
  grass('cave_moss', 'Pale moss', 11, 'slender', ['#3f5a4c', '#9cc4b0', '#8c9c8a'], {
    shortHeight: 0.09, tallHeight: 0.27, width: 0.034, density: 84, patchMeters: 4, patchwork: 0, bend: 0.8, splay: 1.2, tufts: 0.85, lean: 0.2, mounds: 0.9, gaps: 0.3, reach: 0.65, seedHeads: 0.08, seedHeight: 1.8, joints: 3, dryPatches: 0.1
  }),
  grass('salt_grass', 'Salt grass', 0, 'slender', ['#5f5a42', '#c2b891', '#a89a74'], {
    shortHeight: 0.18, tallHeight: 0.6, width: 0.034, density: 74, patchMeters: 8, patchwork: 0.35, bend: 1, splay: 0.4, tufts: 0.7, lean: 0.9, gaps: 0.6, seedHeads: 0.08, joints: 6, reach: 0.85, roll: 0.4, gloss: 0.2, variety: 0.5, dryPatches: 0.6
  }),
  grass('storm_tussock', 'Storm tussock', 0, 'slender', ['#34371f', '#89865a', '#86663c'], {
    shortHeight: 0.07, tallHeight: 0.74, width: 0.034, density: 58, patchMeters: 5, patchwork: 0.9, bend: 0.75, splay: 0.6, twist: 0.7, tufts: 0.96, lean: 0.9, mounds: 0.8, gaps: 0.8, seedHeads: 0.16, seedHeight: 1.3, joints: 5, reach: 0.75, roll: 0.3, gloss: 0.15, variety: 0.9, dryPatches: 0.75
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
