import { placed, plants, strewn, trees, valley, type ValleyDefinition } from '../sketch';

export const ELENORIA: readonly ValleyDefinition[] = [
  valley('elenoria-eternal-woods', 'Eternal Woods', 'Ivy-clad giants over leaf litter, with low sun in a gap', 'summer', {
    seed: 43,
    light: ['ancient', -164, 21, 0.2, 0.2, 1],
    land: { relief: 6, floorWidth: 80, meander: 0, roughness: 0.5, stream: 0, step: 2.3, stepAt: 43 },
    planting: { treeDensity: 2.4, groves: 0.2, clearing: 26, shrubDensity: 0.9, understoryDensity: 8, grassCover: 0.12, backdrop: 0.7, stoneDensity: 0 },
    trees: [{ species: 'shade_beech', weight: 4, shape: { crownBase: 0.12, leafDensity: 6, massing: 0.8, massSize: 0.145, massShade: 0.75 } }],
    shrubs: trees(['thicket', 1]),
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
        ['shade_beech', -0.7, 35.4, 0.3, 0.6, 1], ['shade_beech', 1.6, 24, 0.9, 2, 1], ['shade_beech', 4, 14, 1.1, 3.1, 0], ['shade_beech', -1.5, 8, 0.7, 4, 2], ['eternal_oak', -7, 2, 0.5, 0.3, 1], ['eternal_oak', -15, 0, 0.62, 1, 0], ['shade_beech', -10.5, 10, 0.5, 5, 2], ['shade_beech', -4.4, 15, 0.42, 2, 0], ['shade_beech', -20, 2, 1.1, 4.6, 2], ['eternal_oak', -26, 20, 1, 4, 0], ['eternal_oak', -16, 32, 0.9, 2, 0], ['eternal_oak', 22, 22, 1, 5, 0], ['shade_beech', -3, -12, 1.3, 2.3, 2]),
      ...placed('shrub',
        ['thicket', -0.6, 38.6, 0.69, 0.4], ['thicket', 0.7, 38.2, 0.78, 2, 1], ['thicket', 2, 39.4, 0.5, 2, 1], ['thicket', 4.6, 39.6, 0.6, 3.7], ['thicket', 6.4, 39.2, 0.8, 5.1],
        // Dark masses against the glow on the left, far enough back to leave the near ground its sun.
        ['thicket', -7.6, 27.4, 1.5, 1], ['thicket', -5, 26, 1.3, 3, 1], ['thicket', -9.6, 27, 1.7, 4, 1],
        // The brow of the bank, closed all along, keeps the sun from its face.
        ...strewn('thicket', 10, [-10, 1], [32, 35.5], [0.75, 1.05], 5), ...strewn('thicket', 5, [-8, 7], [36.5, 39.5], [0.4, 0.65], 7), ...strewn('thicket', 7, [0, 11], [28, 33], [1.5, 2.1], 8), ...strewn('thicket', 4, [0.8, 6.8], [33.6, 35.8], [0.7, 1], 9)),
      ...placed('plant',
        // Low growth on the face of the bank, close enough to hide its soil.
        ...strewn('fern_lady', 6, [-6, 7], [36.5, 42], [0.5, 0.85], 11), ...strewn('floor_round_leaf_carpet', 3, [-5, 5], [40, 42.6], [1.4, 1.9], 12), ...strewn('fern_lady', 12, [-5, 6], [38.4, 40.6], [0.4, 0.7], 13),
        // What gathers at the foot of the boulder.
        ['fern_lady', 2.3, 40.4, 0.5, 1], ['fern_lady', 3, 40.7, 0.6, 2], ['fern_lady', 3.7, 40.6, 0.5, 3], ['fern_lady', 4.4, 40.2, 0.65, 5], ['fern_lady', 1.9, 39.9, 0.55, 0.6],
        ['fern_lady', -3.2, 43.2, 0.6, 4.1], ['floor_round_leaf_carpet', -3.1, 43.9, 1.8, 1],
        // The near corner: creepers whose edge frays into the leaves, and leaves in heaps with earth between.
        ...strewn('floor_round_leaf_carpet', 10, [-1.45, 0.05], [49.3, 50.2], [1.9, 2.4], 21), ['floor_round_leaf_carpet', 0.4, 50, 1.5, 5.3], ['floor_round_leaf_carpet', -0.5, 48.9, 1.3, 1.3],
        ...strewn('floor_leaf_drift', 12, [0.2, 2], [48.2, 50.6], [0.95, 1.35], 22), ...strewn('floor_leaf_drift', 5, [-1.9, -0.8], [46.6, 47.3], [1, 1.5], 23), ...strewn('floor_leaf_drift', 3, [0.3, 0.9], [45.9, 46.4], [1, 1.4], 24), ...strewn('floor_leaf_drift', 5, [1.6, 2.7], [45.4, 46.4], [1, 1.5], 25), ...strewn('floor_leaf_drift', 3, [-0.6, 0.6], [43.8, 44.6], [1.1, 1.5], 26),
        // Stones that lie deep in the earth.
        ['stone_boulder', 1.25, 46.7, 0.17, 1], ['stone_boulder', -1.2, 45.4, 0.2, 3], ['stone_boulder', 0.6, 44.7, 0.14, 5], ['floor_surface_roots', 2.7, 44.4, 1.2, 2.9],
        ['stone_boulder', 3.1, 39.4, 1.05, 0.7], ['stone_boulder', 1.5, 40.8, 0.4, 2.2], ['stone_boulder', -2.6, 38.6, 0.5, 1])
    ],
    grass: 'woodland',
    soil: ['#86725a', '#4a3e2e', '#5a4a38']
  }, {
    realm: 'elenoria', style: 'amber_wood', leaf: { transmission: 0.45, wet: 0.02, wrap: 0.12, flecks: 0.4, canopy: 0.8 }, floor: { litter: 0.4, moss: 0.45, relief: 0.2, crumbs: 1 },
    blades: { density: 20, shortHeight: 0.09, tallHeight: 0.32, width: 0.011 }, start: { x: 0, z: 52, yaw: 0, pitch: -0.085 }
  })
];
