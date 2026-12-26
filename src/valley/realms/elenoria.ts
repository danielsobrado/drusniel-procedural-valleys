import { placed, plants, trees, valley, type ValleyDefinition } from '../sketch';

export const ELENORIA: readonly ValleyDefinition[] = [
  valley('elenoria-eternal-woods', 'Eternal Woods', 'Ivy-clad giants over leaf litter, with low sun in a gap', 'summer', {
    seed: 43,
    light: ['ancient', -164, 21, 0.55, 0.8],
    land: { relief: 6, floorWidth: 80, meander: 0, roughness: 0.5, stream: 0 },
    planting: { treeDensity: 6, groves: 0.2, clearing: 26, shrubDensity: 0.7, understoryDensity: 46, grassCover: 0.4, backdrop: 0.7, stoneDensity: 0 },
    trees: [...trees(['eternal_oak', 4]), { species: 'beech', weight: 2, scale: 1.15, shape: { leafDensity: 2.9, leafSize: 0.8, climbers: 0.3 } }],
    shrubs: [{ species: 'bush', weight: 4, shape: { leafDensity: 30, leafSize: 0.24, stems: 9, crownBase: 0 } }, ...trees(['juniper', 2, undefined, 0.6], ['beech', 1.5, undefined, 0.25])],
    understory: plants(
      ['floor_round_leaf_carpet', 3, undefined, 1.25], ['floor_leaf_drift', 9], ['fern_lady', 4, 'shade', 0.95], ['fern_bracken', 2, 'edge'],
      ['floor_moss_cushions', 4, 'shade'], ['floor_fallen_log', 0.25]
    ),
    placed: [
      ...placed('tree', ['eternal_oak', 5.1, 44.8, 1, 0.4, 0], ['eternal_oak', 2.8, 26.6, 1, 2.2, 1], ['beech', -10.8, 36.5, 1.1, 1, 0], ['eternal_oak', 9, 32, 1.05, 3.3, 2], ['beech', -2.4, 14, 1, 2, 1], ['eternal_oak', -21, 24, 1, 4, 1], ['beech', 0.6, 20, 0.45, 0.6, 1], ['beech', -11.6, 8.5, 1.32, 0.3, 1]),
      ...placed('shrub', ['juniper', 0.8, 40.8, 0.55, 0.4], ['juniper', 2, 39.8, 0.75, 2, 1], ['juniper', 3.6, 40.4, 0.62, 3.7], ['juniper', -0.7, 38.6, 0.5, 5, 1], ['juniper', 4.6, 38.2, 0.9, 1.2, 1], ['juniper', 3, 37, 0.95, 2.9], ['juniper', -5.8, 40.5, 0.5, 0.8, 1], ['beech', -6.4, 34.5, 1.1, 2.6]),
      ...placed('plant',
        ['fern_lady', 2.3, 44.3, 1.2, 0.5], ['fern_lady', 3.3, 45.2, 1.1, 2], ['fern_lady', 1.4, 43, 1.1, 3.6], ['fern_lady', 2.9, 42.6, 1.2, 4.9], ['fern_lady', -2.6, 45.6, 1, 1.6],
        ['floor_round_leaf_carpet', -0.75, 49.6, 2.34, 0.3], ['floor_round_leaf_carpet', -0.2, 49.75, 2.21, 1.7], ['floor_round_leaf_carpet', -0.55, 49.95, 2.08, 2.9], ['floor_round_leaf_carpet', -1.15, 49.2, 2.21, 4.1], ['floor_round_leaf_carpet', 0.1, 49.95, 1.89, 5.3],
        ['floor_round_leaf_carpet', -1, 49.85, 2.08, 0.9], ['floor_round_leaf_carpet', -0.5, 49.1, 1.95, 3.4],
        ['floor_leaf_drift', 0.75, 49.6, 1.2, 0.4], ['floor_leaf_drift', 0.2, 48.6, 1.2, 2.4], ['floor_leaf_drift', 1.4, 48.4, 1.3, 3.9], ['floor_leaf_drift', -0.7, 47.7, 1.2, 5.1], ['floor_leaf_drift', 0.9, 47, 1.3, 1.2], ['floor_leaf_drift', 1.1, 50.1, 1.1, 2])
    ],
    grass: 'woodland',
    soil: ['#4d4028', '#3a2d1c', '#3d3324']
  }, {
    realm: 'elenoria', leaf: { transmission: 0.2, wrap: 0.12, flecks: 1, canopy: 0.8 }, floor: { litter: 0.8, moss: 0.55 },
    blades: { density: 20, shortHeight: 0.08, tallHeight: 0.26, width: 0.02 }, start: { x: 0, z: 52, yaw: 0, pitch: -0.085 }
  })
];
