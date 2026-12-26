import type { TreeSpeciesRow } from '../TreeShape';

export const CRYSTALS: readonly TreeSpeciesRow[] = [
  {
    id: 'split_crystal',
    label: 'Split crystal',
    description: 'Tall dark shards with cloven tips',
    group: 'crystal',
    form: 'column',
    leaf: 'heather',
    bark: 'crystal',
    palette: { shade: '#1c1a22', light: '#3b3744', bark: '#3d3a48' },
    shape: {
      height: 7,
      trunkRadius: 0.55,
      flare: 1.4,
      stems: 6,
      lean: 0.08,
      sweep: 0.25,
      gnarl: 0.35,
      forks: 2,
      forkHeight: 0.62,
      crownBase: 0,
      crownWidth: 0.22,
      lopsided: 0,
      branches: 4,
      branchAngle: 60,
      topAngle: 30,
      rise: 0,
      twigs: 0,
      twigLength: 0.3,
      weep: 0,
      leafDensity: 0,
      leafSize: 0.3,
      leafTurn: 0,
      leafDroop: 0
    }
  }
];
