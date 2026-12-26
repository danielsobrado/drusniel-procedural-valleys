import { placed, valley, type ValleyDefinition } from '../sketch';

/** Young firs with heavy, hanging shelves. */
const FIR = { crownWidth: 0.25, leafDroop: 0.6, leafSize: 1.05, leafDensity: 4.6, branches: 52, twigs: 5, rise: -0.05, snowLoad: 0.9 } as const;

export const FROSTGARD: readonly ValleyDefinition[] = [
  valley('frostgard-pine-road', 'Pine road', 'Tall wind-worn pines along a sled road in the snow', 'winter', {
    seed: 4,
    light: ['snowfall', -60, 48],
    land: { relief: 17, floorWidth: 24, meander: 3, roughness: 0.5, stream: 0, drifts: 0.42 },
    planting: { treeDensity: 10, groves: 0.35, clearing: 8, shrubDensity: 0.35, understoryDensity: 14, grassCover: 1, backdrop: 0.6, stoneDensity: 0, gathered: 1 },
    trees: [
      { species: 'wind_pine', weight: 2.4, shape: { snowLoad: 0.6 } },
      { species: 'fir', weight: 5, scale: 0.62, shape: FIR }
    ],
    shrubs: [{ species: 'spruce', weight: 3, scale: 0.24, shape: { twigs: 5, branches: 40, leafSize: 0.8, leafDensity: 4, snowLoad: 0.8 } }],
    understory: [{ id: 'frostgard_straw_tussock', weight: 1, habitat: 'verge', scale: 1.15 }],
    placed: [...placed('plant', ['frostgard_straw_tussock', -0.9, 48.6, 1.3, 0.3], ['frostgard_straw_tussock', -1.5, 48.1, 1.15, 2], ['frostgard_straw_tussock', -2.2, 48.7, 1.3, 4], ['frostgard_straw_tussock', -2.9, 48, 1.1, 1.2], ['frostgard_straw_tussock', -1.9, 47.2, 1.05, 5.2], ['frostgard_straw_tussock', -3.5, 48.5, 1.2, 3.1],
      ['frostgard_straw_tussock', 3.9, 48.4, 1.2, 0.8], ['frostgard_straw_tussock', 4.6, 47.8, 1.1, 2.9], ['frostgard_straw_tussock', 5.4, 48.3, 1.25, 4.4], ['frostgard_straw_tussock', 6.2, 47.6, 1.1, 1.7], ['frostgard_straw_tussock', 5, 46.8, 1, 5.9]),
      ...placed('tree', ['wind_pine', -4.6, 43.5, 1, 0.4, 0], ['wind_pine', -1.9, 40.5, 0.95, 2.4, 1], ['wind_pine', -0.2, 34, 0.9, 4, 2], ['wind_pine', 6, 41.5, 0.95, 1.3, 1], ['wind_pine', 9.4, 40.5, 1.05, 5.1, 0],
      ['fir', -2.6, 36, 0.5, 1, 1], ['fir', -6.8, 31, 0.66, 3, 0], ['fir', 8.6, 33, 0.6, 2, 0], ['fir', 10.5, 37, 0.62, 4, 1], ['fir', 5.6, 29, 0.55, 5, 2])],
    path: { width: 1.9, color: '#7d736b', wear: 0.85, depth: 0.3 },
    grass: 'straw_reed',
    soil: ['#6b5a40', '#4b3d2e', '#5b4434']
  }, { realm: 'frostgard', weather: { snowClumps: 0.6 }, leaf: { canopy: 0.6 }, blades: { plumes: 0, islands: 0, tufts: 0.6, density: 24, tallHeight: 0.26, width: 0.014, seedHeads: 0.12 }, start: { x: 1.7, z: 52, yaw: -0.03, pitch: 0.16 } })
];
