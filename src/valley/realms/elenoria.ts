import { placed, plants, strewn, trees, valley, type ValleyDefinition } from '../sketch';

export const ELENORIA: readonly ValleyDefinition[] = [
  valley('elenoria-eternal-woods', 'Eternal Woods', 'Ivy-clad giants over leaf litter, with low sun in a gap', 'summer', {
    seed: 43,
    light: ['ancient', -164, 21, 0.2, 0.2, 1],
    land: { relief: 6, floorWidth: 80, meander: 0, roughness: 0.5, stream: 0, step: 2.3, stepAt: 43 },
    planting: { treeDensity: 3.4, groves: 0.2, clearing: 26, shrubDensity: 0.9, understoryDensity: 10, grassCover: 0.3, backdrop: 0.7, stoneDensity: 0 },
    trees: [...trees(['eternal_oak', 1]), { species: 'shade_beech', weight: 4, shape: { crownBase: 0.12, leafDensity: 6, massing: 0.8, massSize: 0.145, massShade: 0.75 } }],
    shrubs: trees(['thicket', 5], ['shade_holly', 2]),
    understory: plants(
      ['floor_round_leaf_carpet', 3, undefined, 1.25], ['floor_leaf_drift', 14], ['fern_lady', 3, 'shade']
    ),
    placed: [
      ...placed('tree',
        // The dark mass on the right, whose crowns hang down to the bank.
        ['shade_beech', 5.2, 34.6, 0.95, 2, 2], ['eternal_oak', 9.6, 36.6, 0.86, 0.4, 0], ['shade_beech', 7.6, 34.6, 0.95, 4.4, 1], ['shade_beech', 3.4, 31.6, 0.9, 1, 0], ['shade_beech', 7, 27, 1.15, 2.2, 1], ['shade_beech', 11, 29, 1.2, 0, 2],
        // Young ones below them, in leaf from the soil on.
        ['shade_beech', 3.3, 37.2, 0.42, 1.2, 0], ['shade_beech', 5.7, 38, 0.46, 3.4, 1], ['shade_beech', 1.9, 34.4, 0.5, 5, 2], ['shade_beech', 4.2, 32.8, 0.62, 0.4, 1], ['shade_beech', 8, 36, 0.6, 2.6, 0], ['shade_beech', 6.9, 32, 0.7, 4, 2],
        // A sapling, and hazy crowns below the sun, which leave its light a way to the near ground.
        ['shade_beech', -0.7, 35.4, 0.3, 0.6, 1], ['shade_beech', 1.6, 24, 0.9, 2, 1], ['shade_beech', 4, 14, 1.1, 3.1, 0], ['shade_beech', -1.5, 8, 1, 4, 1], ['shade_beech', -7, 0, 1, 0.3, 1], ['shade_beech', -13, -4, 1.1, 1, 0], ['shade_beech', -20, 2, 1.1, 4.6, 2], ['eternal_oak', -26, 20, 1, 4, 1], ['shade_beech', -3, -12, 1.3, 2.3, 2]),
      ...placed('shrub',
        ['shade_holly', -0.6, 38.6, 0.66, 0.4], ['shade_holly', 0.7, 38.2, 0.74, 2, 1], ['thicket', 2, 39.4, 0.5, 2, 1], ['thicket', 4.6, 39.6, 0.6, 3.7], ['thicket', 6.4, 39.2, 0.8, 5.1],
        // Dark points against the glow on the left.
        ['shade_holly', -7.4, 31.2, 2.1, 1], ['shade_holly', -5.7, 30.2, 1.7, 3, 1], ['shade_holly', -9.2, 30.5, 2.3, 4], ['thicket', -6.6, 32.4, 1.3, 2],
        // The brow of the bank, closed all along, keeps the sun from its face.
        ...strewn('thicket', 14, [-10, 1], [32.5, 36], [0.8, 1.15], 5), ...strewn('shade_holly', 6, [-9, 2], [33, 36.5], [0.6, 0.9], 6), ...strewn('thicket', 9, [-8, 7], [36.5, 39.5], [0.4, 0.65], 7), ...strewn('thicket', 9, [0, 11], [28, 33], [1.5, 2.1], 8), ...strewn('thicket', 6, [0.8, 6.8], [33.6, 35.8], [0.7, 1], 9)),
      ...placed('plant',
        // Low growth on the face of the bank, close enough to hide its soil.
        ...strewn('fern_lady', 18, [-6, 7], [36.5, 42], [0.5, 0.85], 11), ...strewn('floor_round_leaf_carpet', 12, [-6, 6.5], [38, 42.6], [1.3, 2], 12),
        ['fern_lady', -3.2, 43.2, 0.6, 4.1], ['floor_round_leaf_carpet', -3, 43.8, 1.8, 1], ['floor_round_leaf_carpet', -3.5, 44.4, 1.7, 2],
        // The near corner: creepers whose edge frays into the leaves, and leaves in heaps with earth between.
        ...strewn('floor_round_leaf_carpet', 12, [-1.5, 0.3], [49, 50.3], [1.5, 2.1], 21), ['floor_round_leaf_carpet', 0.55, 50, 1.3, 5.3], ['floor_round_leaf_carpet', -0.1, 48.7, 1.1, 1.3], ['floor_round_leaf_carpet', -1.6, 48.4, 1.2, 2.3],
        ...strewn('floor_leaf_drift', 11, [0.3, 2], [48.3, 50.6], [1.2, 2.1], 22), ...strewn('floor_leaf_drift', 9, [-2.6, -0.2], [46.3, 47.3], [1, 1.5], 23), ...strewn('floor_leaf_drift', 5, [1.6, 3.4], [46.2, 47.4], [1, 1.5], 24), ...strewn('floor_leaf_drift', 8, [-2.5, 3.6], [43.6, 45.2], [1, 1.5], 25),
        ['floor_surface_roots', 4.6, 42.6, 1.5, 2.9],
        ['stone_boulder', 3.1, 39.4, 1.05, 0.7], ['stone_boulder', 1.5, 40.8, 0.4, 2.2], ['stone_slab', -2.6, 38.6, 0.8, 1])
    ],
    grass: 'woodland',
    soil: ['#86725a', '#4a3e2e', '#5a4a38']
  }, {
    realm: 'elenoria', style: 'amber_wood', leaf: { transmission: 0.45, wet: 0.03, wrap: 0.12, flecks: 0.4, canopy: 0.8 }, floor: { litter: 0.3, moss: 0.45, relief: 0.2, crumbs: 1 },
    blades: { density: 24, shortHeight: 0.09, tallHeight: 0.32, width: 0.011 }, start: { x: 0, z: 52, yaw: 0, pitch: -0.085 }
  })
];
