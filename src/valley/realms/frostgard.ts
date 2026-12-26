import { placed, plants, valley, type ValleyDefinition } from '../sketch';

export const FROSTGARD: readonly ValleyDefinition[] = [
  valley('frostgard-pine-road', 'Pine road', 'Tall wind-worn pines along a sled road in the snow', 'winter', {
    seed: 4,
    land: { relief: 17, floorWidth: 26, meander: 7, roughness: 0.45, stream: 0 },
    planting: { treeDensity: 9, groves: 0.35, clearing: 9, shrubDensity: 0.5, understoryDensity: 5, grassCover: 0.7, backdrop: 0.7 },
    trees: [
      { species: 'wind_pine', weight: 3 },
      { species: 'fir', weight: 5, scale: 0.6, shape: { crownWidth: 0.25, leafDroop: 0.5, leafSize: 0.72, leafDensity: 5, branches: 60 } }
    ],
    shrubs: [{ species: 'spruce', weight: 3, scale: 0.24 }],
    understory: plants(['taiga_labrador_tea_bush', 3, 'edge'], ['taiga_pine_windfall_snag', 0.4]),
    placed: placed('tree', ['wind_pine', -5.4, 38, 1, 0.4, 0], ['wind_pine', -3, 34.5, 0.95, 2.4, 1], ['wind_pine', -1.6, 28, 0.85, 4, 2], ['wind_pine', 4.6, 34, 0.95, 1.3, 1], ['wind_pine', 6.3, 35.5, 1.05, 5.1, 0]),
    path: { width: 2.2, color: '#5b4434', wear: 1 },
    grass: 'straw_reed',
    soil: ['#6b5a40', '#4b3d2e', '#5b4434']
  }, { realm: 'frostgard', light: 'snowfall', start: { x: 0.4, z: 46, yaw: 0, pitch: 0.13 } })
];
