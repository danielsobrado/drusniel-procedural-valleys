import { placed, plants, trees, valley, type ValleyDefinition } from '../sketch';

export const ELENORIA: readonly ValleyDefinition[] = [
  valley('elenoria-eternal-woods', 'Eternal Woods', 'Ivy-clad giants over leaf litter, with low sun in a gap', 'summer', {
    seed: 43,
    light: ['ancient', -164, 21, 0.4, 1.3, 1],
    land: { relief: 6, floorWidth: 80, meander: 0, roughness: 0.5, stream: 0, step: 2.3, stepAt: 43 },
    planting: { treeDensity: 7, groves: 0.2, clearing: 26, shrubDensity: 2.6, understoryDensity: 44, grassCover: 0.3, backdrop: 0.7, stoneDensity: 0 },
    trees: trees(['eternal_oak', 3], ['shade_beech', 4]),
    shrubs: trees(['thicket', 5], ['shade_holly', 2]),
    understory: plants(
      ['floor_round_leaf_carpet', 3, undefined, 1.25], ['floor_leaf_drift', 14], ['fern_lady', 3, 'shade']
    ),
    placed: [
      ...placed('tree',
        // The dark mass on the right, whose crowns hang down to the bank.
        ['shade_beech', 5.4, 37.4, 0.92, 2, 2], ['eternal_oak', 9.4, 36.4, 0.86, 0.4, 0], ['shade_beech', 3.6, 32.6, 0.95, 4.4, 1], ['eternal_oak', 6.4, 27, 1, 2.2, 1], ['shade_beech', 8.4, 30, 1.1, 1, 0],
        // A sapling, and hazy crowns below the sun, which leave its light a way to the near ground.
        ['shade_beech', -0.7, 34.4, 0.34, 0.6, 1], ['shade_beech', 1.6, 24, 0.9, 2, 1], ['shade_beech', 4, 14, 1.1, 3.1, 0], ['shade_beech', -1.5, 8, 1, 4, 1], ['shade_beech', -7, 0, 1, 0.3, 1], ['shade_beech', -13, -4, 1.1, 1, 0], ['shade_beech', -20, 2, 1.1, 4.6, 2], ['eternal_oak', -26, 20, 1, 4, 1], ['shade_beech', -3, -12, 1.3, 2.3, 2]),
      ...placed('shrub',
        ['shade_holly', -0.4, 39.2, 0.62, 0.4], ['shade_holly', 0.9, 38.6, 0.72, 2, 1], ['shade_holly', 0.2, 37.2, 0.6, 4.1, 1], ['thicket', 1.8, 39.6, 0.6, 2, 1], ['thicket', 3.4, 39.4, 0.75, 3.7], ['thicket', 2.4, 37.4, 0.95, 2.9], ['thicket', 4.4, 38.2, 0.9, 1.2, 1], ['thicket', 5.9, 38.8, 0.9, 5.1], ['thicket', 7, 38, 1.1, 0.2, 1],
        ['thicket', 4.4, 35.4, 1.2, 0.2, 1], ['shade_holly', 2, 34.6, 1.3, 4.2], ['thicket', 0.2, 33.4, 0.8, 1, 1], ['shade_holly', 6.6, 35, 1.5, 2.2, 1],
        ['thicket', -4.8, 39.6, 0.5, 0.8, 1], ['thicket', -6.6, 38, 0.8, 2.2], ['shade_holly', -5.4, 36.4, 0.7, 2.6, 1], ['thicket', -3.4, 36.6, 0.55, 4], ['thicket', -2.4, 34.6, 0.6, 1.2],
        ['thicket', -4.6, 33, 0.8, 3.3, 1], ['thicket', -7.6, 33, 1.1, 5.2], ['thicket', -10, 31, 1.2, 2.2, 1], ['thicket', -1.4, 31, 0.8, 4.4, 1], ['thicket', -6, 29, 1.2, 4.4, 1], ['thicket', -3, 28, 1.1, 0.4]),
      ...placed('plant',
        ['fern_lady', 2.9, 42.4, 0.7, 0.5], ['fern_lady', 3.8, 41.6, 0.85, 2], ['fern_lady', 4.8, 41, 0.8, 4.9], ['fern_lady', 0.9, 41.2, 0.6, 1.6], ['fern_lady', -1.4, 41, 0.6, 5], ['fern_lady', -2.4, 40.2, 0.7, 0.3], ['fern_lady', -3.4, 42.6, 0.7, 4.1], ['fern_lady', 1.6, 40, 0.75, 1.2], ['fern_lady', -4.4, 41.6, 0.75, 3.4], ['fern_lady', 3, 40, 0.8, 2.2], ['fern_lady', 0.2, 42, 0.45, 0.2],
        ['wetland_sedge_tussock', -3, 43.6, 0.55, 1], ['wetland_sedge_tussock', -3.7, 43.2, 0.6, 3], ['wetland_sedge_tussock', 1.8, 42.2, 0.45, 2], ['wetland_sedge_tussock', 3.9, 42.6, 0.5, 4], ['wetland_sedge_tussock', -1, 42, 0.4, 5],
        ['floor_round_leaf_carpet', -0.75, 49.6, 2.34, 0.3], ['floor_round_leaf_carpet', -0.2, 49.75, 2.21, 1.7], ['floor_round_leaf_carpet', -0.55, 49.95, 2.08, 2.9], ['floor_round_leaf_carpet', -1.15, 49.2, 2.21, 4.1], ['floor_round_leaf_carpet', 0.1, 49.95, 1.89, 5.3],
        ['floor_round_leaf_carpet', -1, 49.85, 2.08, 0.9], ['floor_round_leaf_carpet', -0.5, 49.1, 1.95, 3.4],
        ['floor_leaf_drift', 0.75, 49.6, 1.2, 0.4], ['floor_leaf_drift', 0.2, 48.6, 1.2, 2.4], ['floor_leaf_drift', 1.4, 48.4, 1.3, 3.9], ['floor_leaf_drift', -0.7, 47.7, 1.2, 5.1], ['floor_leaf_drift', 0.9, 47, 1.3, 1.2], ['floor_leaf_drift', 1.1, 50.1, 1.1, 2],
        ['floor_leaf_drift', 2.2, 47, 1.3, 3], ['floor_leaf_drift', 0.1, 45.8, 1.5, 4.6], ['floor_leaf_drift', 1.6, 45.4, 1.5, 5.8], ['floor_leaf_drift', -1, 44.4, 1.6, 2.9], ['floor_leaf_drift', 0.6, 43.4, 1.7, 0.2],
        ['floor_surface_roots', 4.6, 42.6, 1.5, 2.9],
        ['stone_boulder', 2.9, 38.4, 1.2, 0.7], ['stone_boulder', 1.6, 40.6, 0.5, 2.2], ['stone_slab', -2.6, 38.6, 0.8, 1])
    ],
    grass: 'woodland',
    soil: ['#7a6650', '#544636', '#5a4a38']
  }, {
    realm: 'elenoria', style: 'amber_wood', leaf: { transmission: 0.4, wrap: 0.12, flecks: 1, canopy: 0.8 }, floor: { litter: 0.6, moss: 0.4, relief: 0.5 },
    blades: { density: 40, shortHeight: 0.09, tallHeight: 0.32, width: 0.011 }, start: { x: 0, z: 52, yaw: 0, pitch: -0.085 }
  })
];
