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
    palette: { shade: '#2c5a66', light: '#1fd6bd', bark: '#8fb0ac' },
    shape: { ...FUNGUS, height: 13, trunkRadius: 0.62, flare: 1.1, stems: 1, lean: 0.06, sweep: 0.5, crownBase: 0.76, crownWidth: 0.4, lopsided: 0.35, leafDroop: 0.3, tiers: 2, vines: 24, vineLength: 0.16 }
  },
  {
    id: 'veil_bell',
    label: 'Veil bell',
    description: 'A deep bell with a veil of bright threads',
    group: 'crystal',
    form: 'dome',
    leaf: 'heather',
    bark: 'fungus',
    palette: { shade: '#3b3070', light: '#6a50ff', bark: '#9a94c0' },
    shape: { ...FUNGUS, height: 8, trunkRadius: 0.3, flare: 0.9, stems: 2, lean: 0.09, sweep: 0.8, crownBase: 0.58, crownWidth: 0.23, lopsided: 0.4, leafDroop: 0.85, vines: 44, vineLength: 0.34 }
  },
  {
    id: 'ember_cup',
    label: 'Ember cup',
    description: 'Knee-high clusters that glow like coals',
    group: 'crystal',
    form: 'dome',
    leaf: 'heather',
    bark: 'fungus',
    palette: { shade: '#7a3d1c', light: '#ff9a3c', bark: '#caa184' },
    shape: { ...FUNGUS, height: 1.1, trunkRadius: 0.07, flare: 0.8, stems: 8, lean: 0.1, sweep: 0.6, crownBase: 0.68, crownWidth: 0.3, lopsided: 0.3, leafDroop: 0.35, vines: 0, vineLength: 0.2 }
  }
];
