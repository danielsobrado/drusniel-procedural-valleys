import { placed, plants, trees, valley, type ValleyDefinition } from '../sketch';

export const ELENORIA: readonly ValleyDefinition[] = [
  valley('elenoria-eternal-woods', 'Eternal Woods', 'Ivy-clad giants over leaf litter, with low sun in a gap', 'summer', {
    seed: 43,
    light: ['ancient', -164, 21, 0.4, 1.3, 1],
    land: { relief: 6, floorWidth: 80, meander: 0, roughness: 0.5, stream: 0 },
    planting: { treeDensity: 6, groves: 0.2, clearing: 26, shrubDensity: 1.8, understoryDensity: 56, grassCover: 0.3, backdrop: 1, stoneDensity: 0 },
    trees: trees(['eternal_oak', 4], ['shade_beech', 2.4]),
    shrubs: [{ species: 'thicket', weight: 5 }, ...trees(['thicket', 3, 'edge', 0.6], ['shade_beech', 1.4, undefined, 0.3])],
    understory: plants(
      ['floor_round_leaf_carpet', 3, undefined, 1.25], ['floor_leaf_drift', 14]
    ),
    placed: [
      ...placed('tree', ['eternal_oak', 9.4, 37.6, 0.9, 0.4, 0], ['eternal_oak', 4.6, 26.6, 1, 2.2, 1], ['shade_beech', -12.4, 36, 1.2, 1, 0], ['eternal_oak', 9, 32, 1.05, 3.3, 2], ['shade_beech', -1.4, 12, 1, 2, 1], ['eternal_oak', -27, 24, 1, 4, 1], ['shade_beech', 0.6, 27, 0.72, 0.6, 1], ['shade_beech', -3.2, 21, 0.62, 2.6, 2], ['shade_beech', 1.2, 17, 1.05, 4.4], ['shade_beech', -17, 4, 1.32, 0.3, 1], ['shade_beech', 5.6, 36.2, 0.95, 2, 2]),
      ...placed('shrub', ['thicket', 0.5, 41, 0.5, 0.4], ['thicket', 1.7, 40.1, 0.7, 2, 1], ['thicket', 3.1, 39.4, 0.9, 3.7], ['thicket', -0.6, 38.8, 0.42, 5, 1], ['thicket', 4.5, 38.6, 1.1, 1.2, 1], ['thicket', 2.4, 37, 1.15, 2.9], ['thicket', 5.9, 38, 1.2, 5.1],
        ['thicket', 4.2, 35.6, 1.4, 0.2, 1], ['thicket', 1, 34.6, 1, 4.2], ['thicket', -5.8, 40.2, 0.5, 0.8, 1], ['thicket', -7, 38.4, 0.8, 2.2], ['thicket', -6.4, 33.5, 1, 2.6, 1], ['thicket', -8.6, 34.6, 1.2, 4],
        ['thicket', -3, 33, 0.6, 1.2], ['thicket', -4.6, 30, 0.9, 3.3, 1], ['thicket', -1.2, 28.5, 0.8, 5.2], ['thicket', -7.6, 28, 1.1, 0.9], ['thicket', 1.8, 29.5, 1.1, 2.2, 1], ['thicket', -3.4, 24, 1.1, 4.4, 1], ['thicket', -10.4, 25, 1.4, 2], ['thicket', 0.4, 23, 1.2, 0.3]),
      ...placed('plant',
        ['fern_lady', 3.4, 45, 0.85, 0.5], ['fern_lady', 4, 44.2, 1, 2], ['fern_lady', 2.9, 43.7, 0.7, 3.6], ['fern_lady', 4.7, 45.1, 0.8, 4.9], ['fern_lady', -3, 45.4, 0.75, 1.6], ['fern_lady', -3.7, 44.6, 0.95, 3], ['fern_lady', -3.2, 43.6, 0.7, 5], ['fern_lady', -3.4, 37.9, 1, 0.3], ['fern_lady', -4.9, 38.1, 1.1, 2.4], ['fern_lady', -5.7, 37.6, 0.9, 4.1], ['fern_lady', 2.9, 41.7, 0.75, 1.2], ['fern_lady', 2.3, 41.1, 0.9, 3.4], ['fern_lady', 4.6, 41, 0.9, 5.2],
        ['floor_round_leaf_carpet', -0.75, 49.6, 2.34, 0.3], ['floor_round_leaf_carpet', -0.2, 49.75, 2.21, 1.7], ['floor_round_leaf_carpet', -0.55, 49.95, 2.08, 2.9], ['floor_round_leaf_carpet', -1.15, 49.2, 2.21, 4.1], ['floor_round_leaf_carpet', 0.1, 49.95, 1.89, 5.3],
        ['floor_round_leaf_carpet', -1, 49.85, 2.08, 0.9], ['floor_round_leaf_carpet', -0.5, 49.1, 1.95, 3.4],
        ['floor_leaf_drift', 0.75, 49.6, 1.2, 0.4], ['floor_leaf_drift', 0.2, 48.6, 1.2, 2.4], ['floor_leaf_drift', 1.4, 48.4, 1.3, 3.9], ['floor_leaf_drift', -0.7, 47.7, 1.2, 5.1], ['floor_leaf_drift', 0.9, 47, 1.3, 1.2], ['floor_leaf_drift', 1.1, 50.1, 1.1, 2],
        ['floor_leaf_drift', -1.6, 46.6, 1.4, 0.8], ['floor_leaf_drift', 2.2, 47, 1.3, 3], ['floor_leaf_drift', 0.1, 45.8, 1.5, 4.6], ['floor_leaf_drift', -2.6, 48, 1.2, 1.7], ['floor_leaf_drift', 1.6, 45.4, 1.5, 5.8], ['floor_leaf_drift', -1, 44.4, 1.6, 2.9], ['floor_leaf_drift', 0.6, 43.4, 1.7, 0.2],
        ['floor_surface_roots', 2.6, 46.6, 1.1, 2.7], ['floor_surface_roots', -1.4, 44.2, 1.2, 0.5], ['floor_surface_roots', 4.6, 42.6, 1.5, 2.9],
        ['floor_fallen_log', -4.4, 37.2, 1.1, 0.5], ['stone_boulder', 3.7, 41.2, 0.85, 0.7], ['stone_boulder', -3.4, 42.4, 0.5, 2.2], ['stone_cobbles', 1.7, 42.5, 0.8, 1], ['stone_cobbles', -1.9, 45.4, 0.6, 4])
    ],
    grass: 'woodland',
    soil: ['#4d4028', '#3a2d1c', '#3d3324']
  }, {
    realm: 'elenoria', style: 'deep_shade', leaf: { transmission: 0.2, wrap: 0.12, flecks: 1, canopy: 0.8 }, floor: { litter: 1, moss: 0.5, relief: 0.5 },
    blades: { density: 40, shortHeight: 0.09, tallHeight: 0.32, width: 0.011 }, start: { x: 0, z: 52, yaw: 0, pitch: -0.085 }
  })
];
