import { placed, strewn, valley, type ValleyDefinition } from '../sketch';

/** Young firs with heavy, hanging shelves. */
const FIR = { crownWidth: 0.2, leafDroop: 0.55, leafSize: 0.7, leafDensity: 8.5, branches: 60, twigs: 5, rise: -0.05, snowLoad: 0.9, massing: 0.95, massSize: 0.3, massHeight: 0.3, massShade: 0.4 } as const;

/** Dwarf birch as winter leaves it: a fan of fine bare twigs. */
const DWARF = { height: 1.15, stems: 10, branches: 44, twigs: 8, twigLength: 0.5, sweep: 0.9, leafDensity: 0 } as const;

export const FROSTGARD: readonly ValleyDefinition[] = [
  valley('frostgard-pine-road', 'Pine road', 'Tall wind-worn pines along a sled road in the snow', 'winter', {
    seed: 4,
    light: ['snowfall', -60, 48],
    land: { relief: 17, floorWidth: 15, meander: 3, roughness: 0.5, stream: 0, drifts: 0.5 },
    planting: { treeDensity: 17, groves: 0.3, clearing: 9, shrubDensity: 0.35, understoryDensity: 72, grassCover: 1, backdrop: 0.6, stoneDensity: 0, gathered: 1 },
    trees: [
      { species: 'wind_pine', weight: 2.4, shape: { snowLoad: 0.95 } },
      { species: 'fir', weight: 5, scale: 0.62, shape: FIR }
    ],
    shrubs: [{ species: 'spruce', weight: 3, scale: 0.24, shape: { twigs: 5, branches: 40, leafSize: 0.8, leafDensity: 4, snowLoad: 0.8 } }],
    understory: [{ id: 'frostgard_straw_tussock', weight: 5, habitat: 'verge' }, { id: 'frostgard_leaning_straw', weight: 3, habitat: 'verge' }, { id: 'frostgard_fallen_straw', weight: 2, habitat: 'verge' }, { id: 'frostgard_bare_twigs', weight: 0.7, habitat: 'verge' }],
    placed: [...placed('plant', ['frostgard_straw_tussock', -1.4, 48.3, 1.1, 0.3], ['frostgard_straw_tussock', -1.85, 48, 0.85, 2], ['frostgard_leaning_straw', -0.8, 48.5, 1.1, 4], ['frostgard_straw_tussock', -2.6, 47.6, 1.2, 1.2], ['frostgard_leaning_straw', -2.2, 47.1, 0.9, 5.2], ['frostgard_fallen_straw', -0.9, 46.6, 1.2, 3.1], ['frostgard_fallen_straw', -3.4, 46, 1.4, 0.7], ['frostgard_straw_tussock', -0.5, 47.8, 0.95, 3.3], ['frostgard_leaning_straw', -1.3, 47.2, 1.15, 1.9], ['frostgard_straw_tussock', -3.3, 47.2, 1, 5], ['frostgard_straw_tussock', -1.1, 47.5, 1.15, 0.9], ['frostgard_straw_tussock', -2.2, 48.2, 1, 2.6], ['frostgard_straw_tussock', -0.3, 48.6, 0.8, 5.5], ['frostgard_leaning_straw', -2.9, 46.6, 1.2, 0.2],
      ['frostgard_bare_twigs', -3.6, 44.9, 1, 1], ['frostgard_bare_twigs', 5.2, 43.4, 1.1, 2],
      ['frostgard_leaning_straw', 4.4, 48.1, 1, 0.8], ['frostgard_straw_tussock', 5, 47.7, 1.15, 2.9], ['frostgard_straw_tussock', 5.5, 47.9, 0.8, 4.4], ['frostgard_straw_tussock', 4.7, 48.4, 0.9, 1.3], ['frostgard_leaning_straw', 5.9, 47.2, 1.2, 3.6], ['frostgard_fallen_straw', 4.1, 46.6, 1.3, 1.7], ['frostgard_leaning_straw', 6.4, 46.8, 1.1, 5.9]),
      ...placed('tree', ['wind_pine', -4.6, 43.5, 1, 0.4, 0], ['wind_pine', -1.9, 40.5, 0.95, 2.4, 1], ['wind_pine', -0.2, 34, 0.9, 4, 2], ['wind_pine', 6, 41.5, 0.95, 1.3, 1], ['wind_pine', 9.4, 40.5, 1.05, 5.1, 0],
      ['fir', -2.6, 36, 0.5, 1, 1], ['fir', -6.8, 31, 0.66, 3, 0], ['fir', 8.6, 33, 0.6, 2, 0], ['fir', 10.5, 37, 0.62, 4, 1], ['fir', 5.6, 29, 0.55, 5, 2])],
    path: { width: 1.4, color: '#7d736b', wear: 0.85, depth: 0.24, ridge: 0.95 },
    grass: 'straw_reed',
    soil: ['#6b5a40', '#4b3d2e', '#5b4434']
  }, { realm: 'frostgard', weather: { snowClumps: 0.6 }, leaf: { canopy: 0.6 }, blades: { plumes: 0.08, plumeLength: 0.24, plumeWidth: 1.5, plumeDroop: 2.5, bend: 1.4, islands: 0, tufts: 0.6, density: 20, tallHeight: 0.42, width: 0.012, seedHeads: 0.1 }, start: { x: 1.7, z: 52, yaw: -0.03, pitch: 0.16 } }),
  valley('frostgard-fjord', 'Frozen fjord', 'A frozen river runs out to a fjord under northern lights', 'winter', {
    seed: 11,
    light: ['boreal', 48, 30],
    land: { relief: 52, floorWidth: 26, meander: 5, roughness: 0.5, stream: 15, streamDepth: 0.6, drifts: 0.35, crags: 1, sea: 150, peaks: 46, shore: 8 },
    planting: { treeDensity: 3.4, groves: 1, clearing: 24, shrubDensity: 1.2, understoryDensity: 22, grassCover: 0, backdrop: 0.1, stoneDensity: 1.2 },
    trees: [{ species: 'fir', weight: 5, scale: 0.6, shape: FIR }],
    shrubs: [{ species: 'dwarf_birch', weight: 5, scale: 1.3, shape: DWARF }, { species: 'spruce', weight: 1, scale: 0.2, shape: { twigs: 5, branches: 40, leafSize: 0.8, leafDensity: 4, snowLoad: 0.8 } }],
    understory: [{ id: 'frostgard_bare_twigs', weight: 2 }, { id: 'frostgard_straw_tussock', weight: 3, habitat: 'water' }, { id: 'frostgard_leaning_straw', weight: 2, habitat: 'water' }],
    placed: [
      ...placed('plant', ...strewn('frostgard_straw_tussock', 40, [-6.6, -3.9], [40.5, 47], [0.6, 1], 5), ...strewn('frostgard_leaning_straw', 28, [-6.6, -3.9], [40, 47], [0.75, 1.15], 6), ...strewn('frostgard_fallen_straw', 18, [-6.4, -4], [42, 47], [0.9, 1.4], 7),
        ...strewn('frostgard_heath', 56, [-6.6, -4], [41.5, 47.2], [0.9, 1.6], 11), ...strewn('frostgard_heath', 50, [-6.5, -3.4], [23, 38], [1.2, 2.2], 12), ...strewn('frostgard_heath', 34, [6.4, 10], [28, 43], [1.1, 2], 13),
        ...strewn('frostgard_straw_tussock', 16, [6.4, 10], [34, 44], [0.7, 1.2], 8), ...strewn('frostgard_leaning_straw', 40, [-7, -3.4], [24, 38], [1, 1.6], 10), ...strewn('frostgard_leaning_straw', 14, [6.2, 10], [35, 46], [0.8, 1.3], 9)),
      ...placed('tree', ['fir', -13.5, 33, 0.66, 0.4, 0], ['fir', -11.4, 30.6, 0.5, 2, 1], ['fir', -14.6, 29, 0.74, 5, 2], ['fir', -12.4, 26.6, 0.58, 3, 0], ['fir', 13, 24, 0.6, 1.2, 2], ['fir', 15.4, 25.6, 0.74, 4, 0], ['fir', 12.2, 20.6, 0.42, 2.6, 1], ['fir', 14.8, 20.8, 0.64, 0.3, 1]),
      ...placed('plant', ['stone_crag', -3.6, 43.6, 0.6, 0.6], ['stone_slab', -2.7, 42.6, 0.8, 2.2], ['stone_crag', -2.3, 38.6, 0.85, 4], ['stone_slab', -1, 37.6, 1, 1.1], ['stone_crag', 5.8, 40.6, 0.9, 2.4], ['stone_boulder', 4.7, 39.2, 0.95, 0.8], ['stone_boulder', 6.4, 37.4, 1.1, 3.3]),
      ...placed('shrub', ['dwarf_birch', 5.9, 47.4, 1.7, 0.4], ['dwarf_birch', 6.2, 45.9, 1.6, 2.2, 1], ['dwarf_birch', -5.2, 45, 1.5, 4], ['dwarf_birch', -6.2, 46.4, 1.3, 1, 1], ['dwarf_birch', 7.4, 43, 1.6, 1, 1])
    ],
    grass: 'straw_reed',
    soil: ['#8a6334', '#5e4a30', '#35302b']
  }, { realm: 'frostgard', weather: { snow: 0.6, snowClumps: 0.3 }, wind: { strength: 0.15, gusts: 0.2 }, water: { ice: 1, woods: 0.45, mirror: 1.3 }, leaf: { canopy: 0.4 }, start: { x: -2, z: 52.6, yaw: -0.03, pitch: 0.2 } })
];
