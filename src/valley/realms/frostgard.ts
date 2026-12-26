import { placed, plants, valley, type ValleyDefinition } from '../sketch';

/** Young firs with heavy, hanging shelves. */
const FIR = { crownWidth: 0.25, leafDroop: 0.6, leafSize: 0.95, leafDensity: 4.4, branches: 48, twigs: 5, rise: -0.05 } as const;

export const FROSTGARD: readonly ValleyDefinition[] = [
  valley('frostgard-pine-road', 'Pine road', 'Tall wind-worn pines along a sled road in the snow', 'winter', {
    seed: 4,
    land: { relief: 17, floorWidth: 24, meander: 3, roughness: 0.5, stream: 0 },
    planting: { treeDensity: 8, groves: 0.35, clearing: 8, shrubDensity: 0.35, understoryDensity: 2, grassCover: 0.8, backdrop: 0.6 },
    trees: [
      { species: 'wind_pine', weight: 2.4 },
      { species: 'fir', weight: 5, scale: 0.62, shape: FIR }
    ],
    shrubs: [{ species: 'spruce', weight: 3, scale: 0.24, shape: { twigs: 5, branches: 40, leafSize: 0.8, leafDensity: 4 } }],
    understory: plants(['taiga_labrador_tea_bush', 3, 'edge']),
    placed: placed('tree', ['wind_pine', -4.6, 43.5, 1, 0.4, 0], ['wind_pine', -1.9, 40.5, 0.95, 2.4, 1], ['wind_pine', -0.2, 34, 0.9, 4, 2], ['wind_pine', 6.6, 41.5, 0.95, 1.3, 1], ['wind_pine', 7.6, 38.5, 1.05, 5.1, 0],
      ['fir', -2.6, 36, 0.5, 1, 1], ['fir', -6.5, 36.5, 0.62, 3, 0], ['fir', 8.6, 33, 0.6, 2, 0], ['fir', 10.5, 37, 0.62, 4, 1], ['fir', 5.6, 29, 0.55, 5, 2]),
    path: { width: 2.2, color: '#836a57', wear: 0.8 },
    grass: 'straw_reed',
    soil: ['#6b5a40', '#4b3d2e', '#5b4434']
  }, { realm: 'frostgard', light: 'snowfall', start: { x: 1.7, z: 52, yaw: -0.03, pitch: 0.16 } })
];
