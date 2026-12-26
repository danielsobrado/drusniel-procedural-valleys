import { placed, plants, trees, valley, type ValleyDefinition } from '../sketch';

const ANCIENT = { height: 21, trunkRadius: 1.05, flare: 1.9, flareHeight: 1.1, crownBase: 0.3, crownWidth: 0.46, forkHeight: 0.36, climbers: 0.75, moss: 0.12, mossLength: 0.04, leafDensity: 5, leafSize: 0.7 } as const;

export const ELENORIA: readonly ValleyDefinition[] = [
  valley('elenoria-eternal-woods', 'Eternal Woods', 'Ivy-clad giants over leaf litter, with low sun in a gap', 'summer', {
    seed: 41,
    land: { relief: 6, floorWidth: 80, meander: 0, roughness: 0.5, stream: 0 },
    planting: { treeDensity: 8, groves: 0.2, clearing: 12, shrubDensity: 0.7, understoryDensity: 46, grassCover: 0.4, backdrop: 0.7 },
    trees: [{ species: 'ancient_oak', weight: 4, shape: ANCIENT }, ...trees(['beech', 3, undefined, 1.15], ['ash', 1])],
    shrubs: trees(['hazel', 3, undefined, 0.8], ['bush', 3], ['beech', 2, undefined, 0.25]),
    understory: plants(
      ['floor_round_leaf_carpet', 7, undefined, 1.25], ['floor_leaf_drift', 9], ['fern_lady', 6, 'shade', 1.1], ['fern_bracken', 2, 'edge'], ['deciduous_wood_anemone_patch', 1.5, 'shade'],
      ['floor_moss_cushions', 3, 'shade'], ['floor_mossy_stump', 0.4], ['floor_fallen_log', 0.4]
    ),
    placed: [
      ...placed('tree', ['ancient_oak', 5.4, 42.5, 1, 0.4, 0], ['ancient_oak', 2.6, 29, 0.95, 2.2, 1], ['beech', -7.4, 40, 1.1, 1, 0], ['ancient_oak', 9, 32, 1.05, 3.3, 2], ['beech', -2.4, 14, 1, 2, 1], ['ancient_oak', -14, 22, 1, 4, 1], ['beech', 0.6, 20, 0.45, 0.6, 1]),
      ...placed('plant',
        ['floor_round_leaf_carpet', -0.75, 49.6, 1.8, 0.3], ['floor_round_leaf_carpet', -0.2, 49.75, 1.7, 1.7], ['floor_round_leaf_carpet', -0.55, 49.95, 1.6, 2.9], ['floor_round_leaf_carpet', -1.15, 49.2, 1.7, 4.1], ['floor_round_leaf_carpet', 0.1, 49.95, 1.45, 5.3],
        ['floor_round_leaf_carpet', -1, 49.85, 1.6, 0.9], ['floor_round_leaf_carpet', -0.5, 49.1, 1.5, 3.4],
        ['floor_leaf_drift', 0.75, 49.6, 1.2, 0.4], ['floor_leaf_drift', 0.2, 48.6, 1.2, 2.4], ['floor_leaf_drift', 1.4, 48.4, 1.3, 3.9], ['floor_leaf_drift', -0.7, 47.7, 1.2, 5.1], ['floor_leaf_drift', 0.9, 47, 1.3, 1.2], ['floor_leaf_drift', 1.1, 50.1, 1.1, 2])
    ],
    grass: 'woodland',
    soil: ['#4d4028', '#3a2d1c', '#3d3324']
  }, {
    realm: 'elenoria', light: 'ancient', leaf: { transmission: 1.1, flecks: 0.6, canopy: 0.7 }, floor: { litter: 0.8, moss: 0.42 },
    blades: { density: 45, shortHeight: 0.08, tallHeight: 0.26, width: 0.02 }, start: { x: 0, z: 52, yaw: 0, pitch: -0.085 }
  })
];
