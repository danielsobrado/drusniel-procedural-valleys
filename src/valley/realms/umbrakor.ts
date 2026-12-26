import { placed, plants, valley, type ValleyDefinition } from '../sketch';

export const UMBRAKOR: readonly ValleyDefinition[] = [
  valley('umbrakor-fungus-deep', 'Fungus deep', 'Fungi as tall as trees by a dark river under the rock', 'summer', {
    seed: 23,
    light: ['depths', 150, 64],
    land: { relief: 36, floorWidth: 52, meander: 9, roughness: 0.6, stream: 9, streamDepth: 0.7, roof: 27 },
    planting: { treeDensity: 4.2, groves: 0.5, clearing: 15, shrubDensity: 2.4, understoryDensity: 5, grassCover: 0.95, backdrop: 0, stoneDensity: 4 },
    trees: [{ species: 'lantern_cap', weight: 2 }, { species: 'veil_bell', weight: 3 }],
    shrubs: [{ species: 'ember_cup', weight: 2.2 }, { species: 'veil_bell', weight: 2, scale: 0.13 }, { species: 'lantern_cap', weight: 2, scale: 0.08 }],
    understory: plants(['stone_cobbles', 1]),
    placed: [
      ...placed('tree', ['lantern_cap', -9.5, 33, 1.05, 0.4, 0], ['lantern_cap', 9, 21, 1.15, 2, 2], ['veil_bell', 7.5, 38, 0.8, 1, 0], ['lantern_cap', -13, 12, 1.2, 4, 1], ['veil_bell', -7, 22, 0.9, 5, 1], ['lantern_cap', 4, -8, 1.2, 1.4, 0], ['lantern_cap', -16, 41, 0.9, 3, 2], ['veil_bell', 14, 30, 1, 2.6, 2]),
      ...placed('shrub', ['ember_cup', 5.4, 46.2, 1, 1], ['ember_cup', 6.2, 44.2, 0.8, 3, 1], ['ember_cup', -6.4, 42.6, 0.9, 2]),
      ...placed('plant', ['stone_boulder', 7.4, 46.6, 1, 1], ['stone_crag', -8.4, 45.2, 1.1, 2.4])
    ],
    grass: 'cave_moss',
    soil: ['#4a5250', '#30373a', '#23292c']
  }, { realm: 'umbrakor', wind: { strength: 0.12, gusts: 0.1 }, leaf: { flecks: 0 }, water: { woods: 1, murk: 0.6, mirror: 1.7, ripples: 0.45, margin: 0.5 }, start: { x: 0, z: 52, yaw: 0, pitch: 0.12 } })
];
