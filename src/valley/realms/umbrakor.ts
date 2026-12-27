import { placed, plants, valley, type ValleyDefinition } from '../sketch';

export const UMBRAKOR: readonly ValleyDefinition[] = [
  valley('umbrakor-fungus-deep', 'Fungus deep', 'Fungi as tall as trees by a dark river under the rock', 'summer', {
    seed: 23,
    light: ['depths', 150, 64],
    land: { relief: 36, floorWidth: 52, meander: 9, roughness: 0.6, stream: 9, streamDepth: 0.7, roof: 27 },
    planting: { treeDensity: 4.2, groves: 0.5, clearing: 15, shrubDensity: 3.2, understoryDensity: 13, grassCover: 0.95, backdrop: 0, stoneDensity: 9 },
    trees: [{ species: 'lantern_cap', weight: 2 }, { species: 'veil_bell', weight: 3 }],
    shrubs: [{ species: 'ember_cup', weight: 2.2 }, { species: 'veil_bell', weight: 2, scale: 0.13 }, { species: 'lantern_cap', weight: 2, scale: 0.08 }],
    understory: plants(['umbrakor_sprouts', 5, 'any', 1.7], ['floor_moss_cushions', 2.5], ['umbrakor_rubble', 2]),
    stones: plants(['stone_boulder', 1.5], ['stone_slab', 1.5], ['umbrakor_rubble', 5], ['stone_cobbles', 6, 'water', 1.2]),
    placed: [
      ...placed('tree', ['lantern_cap', -9.5, 33, 1.05, 0.4, 0], ['lantern_cap', 9, 21, 1.15, 2, 2], ['veil_bell', 7.5, 38, 0.8, 1, 0], ['lantern_cap', -13, 12, 1.2, 4, 1], ['veil_bell', -7, 22, 0.9, 5, 1], ['lantern_cap', 4, -8, 1.2, 1.4, 0], ['lantern_cap', -16, 41, 0.9, 3, 2], ['veil_bell', 14, 30, 1, 2.6, 2]),
      ...placed('shrub', ['ember_cup', 5.4, 46.2, 1, 1], ['ember_cup', 6.2, 44.2, 0.8, 3, 1], ['ember_cup', -6.4, 42.6, 0.9, 2]),
      ...placed('plant', ['stone_boulder', 7.4, 46.6, 1, 1], ['stone_crag', -8.4, 45.2, 1.1, 2.4], ['umbrakor_sprouts', -3.2, 46.6, 1.7, 1], ['umbrakor_sprouts', -4.6, 44.8, 2, 2], ['umbrakor_sprouts', -2.9, 43.4, 1.5, 3], ['umbrakor_sprouts', 4.3, 43.6, 1.8, 4], ['umbrakor_sprouts', -7.2, 41.5, 2, 5], ['umbrakor_rubble', -2.5, 45.2, 1, 1], ['umbrakor_rubble', 3.6, 45.4, 0.8, 2], ['stone_cobbles', -1.9, 44, 1.2, 1], ['stone_cobbles', 2.6, 42.8, 1.2, 2])
    ],
    grass: 'cave_moss',
    soil: ['#475550', '#2c3638', '#1b2124']
  }, { realm: 'umbrakor', wind: { strength: 0.12, gusts: 0.1 }, leaf: { flecks: 0 }, floor: { moss: 0.5, relief: 0.9 }, water: { woods: 1, murk: 0.6, mirror: 1.7, ripples: 0.45, margin: 0.5 }, start: { x: 0, z: 52, yaw: 0, pitch: 0.12 } })
];
