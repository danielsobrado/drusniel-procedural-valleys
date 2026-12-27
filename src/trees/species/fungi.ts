import type { TreeSpeciesRow } from '../TreeShape';

const FUNGUS = { gnarl: 0.6, forks: 1, forkHeight: 0.5, branches: 4, branchAngle: 60, topAngle: 30, rise: 0, twigs: 0, twigLength: 0.3, weep: 0, leafDensity: 0, leafSize: 0.3, leafTurn: 0 } as const;

/** Growths of the deep. `shade` colours the cap, `light` is the light they give, `bark` the stem. */
export const FUNGI: readonly TreeSpeciesRow[] = [
  {
    id: 'lantern_cap',
    label: 'Lantern cap',
    description: 'A fungus as tall as a tree, with shining gills',
    group: 'crystal',
    form: 'umbrella',
    leaf: 'heather',
    bark: 'fungus',
    palette: { shade: '#1d3f4a', light: '#14c2c4', bark: '#24383a' },
    shape: { ...FUNGUS, height: 13, trunkRadius: 0.4, flare: 1.7, flutes: 6, fluteDepth: 0.7, stems: 1, young: 7, lean: 0.06, sweep: 1.45, crownBase: 0.72, crownWidth: 0.36, lopsided: 0.35, leafDroop: 0.4, tiers: 2, vines: 40, vineLength: 0.55 }
  },
  {
    id: 'veil_bell',
    label: 'Veil bell',
    description: 'A deep bell with a veil of bright threads',
    group: 'crystal',
    form: 'dome',
    leaf: 'heather',
    bark: 'fungus',
    palette: { shade: '#2a2258', light: '#6440ff', bark: '#2b2844' },
    shape: { ...FUNGUS, height: 8, trunkRadius: 0.21, flare: 1.5, flutes: 5, fluteDepth: 0.6, stems: 2, young: 5, lean: 0.09, sweep: 1.4, crownBase: 0.58, crownWidth: 0.23, lopsided: 0.4, leafDroop: 0.85, vines: 40, vineLength: 0.34 }
  },
  {
    id: 'ember_cup',
    label: 'Ember cup',
    description: 'Knee-high clusters that glow like coals',
    group: 'crystal',
    form: 'dome',
    leaf: 'heather',
    bark: 'fungus',
    palette: { shade: '#7a3414', light: '#ff8a2a', bark: '#6b4a36' },
    shape: { ...FUNGUS, height: 1.1, trunkRadius: 0.07, flare: 0.8, stems: 8, lean: 0.1, sweep: 0.6, crownBase: 0.68, crownWidth: 0.3, lopsided: 0.3, leafDroop: 0.35, vines: 0, vineLength: 0.2 }
  }
];
