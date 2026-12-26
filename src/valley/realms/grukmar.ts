import { placed, plants, trees, valley, type ValleyDefinition } from '../sketch';

export const GRUKMAR: readonly ValleyDefinition[] = [
  valley('grukmar-bog-marches', 'Bog Marches', 'Fluted giants under gray moss, in duckweed and fog', 'summer', {
    seed: 38,
    light: ['murk', -152, 17, 0.45, 0.9, 0.6],
    land: { relief: 3, floorWidth: 90, meander: 6, roughness: 0.35, stream: 52, streamDepth: 0.25 },
    planting: { treeDensity: 5, groves: 0.35, clearing: 6, shrubDensity: 0.3, understoryDensity: 40, grassCover: 0.9, backdrop: 1, stoneDensity: 0 },
    trees: [{ species: 'bog_cypress', weight: 6, habitat: 'mire' }, { species: 'dead', weight: 0.9, habitat: 'mire', shape: { moss: 0.7, mossLength: 0.16 } }, ...trees(['alder', 1.4])],
    shrubs: trees(['bush', 3], ['alder', 1, undefined, 0.35]),
    understory: plants(
      ['wetland_lily_pads', 4, 'mire', 1.1], ['wetland_sedge_tussock', 8, 'water'], ['wetland_cattails', 5, 'water'], ['fern_lady', 2, 'shade'], ['floor_fallen_log', 0.3, 'water']
    ),
    placed: [
      ...placed('tree', ['bog_cypress', 3.3, 37.6, 0.82, 0.4, 0], ['bog_cypress', -0.4, 29.5, 0.85, 2.2, 1], ['bog_cypress', -7.4, 35.5, 0.95, 1, 2], ['bog_cypress', -6.1, 33, 0.8, 4, 1], ['bog_cypress', 2.6, 24, 0.8, 3.3, 0], ['bog_cypress', -4.6, 18, 0.9, 5, 2], ['dead', 7.2, 28, 0.9, 1.4, 1], ['bog_cypress', 0.8, 11, 0.9, 1.9, 1], ['bog_cypress', 12.5, 36.5, 0.9, 2.8, 2], ['bog_cypress', 9.5, 24, 0.75, 0.7, 1]),
      ...placed('plant', ['wetland_lily_pads', 1.6, 47.2, 1.3, 0.4], ['wetland_lily_pads', 0.3, 46.4, 1.2, 1.9], ['wetland_lily_pads', 2.3, 45.6, 1.3, 3.1], ['wetland_lily_pads', 1, 44.6, 1.2, 4.4], ['wetland_lily_pads', -0.6, 44.9, 1, 5.5], ['wetland_lily_pads', 3, 43.6, 1.2, 0.8], ['wetland_lily_pads', 0.2, 48, 1, 2.6], ['wetland_lily_pads', 1.1, 48.9, 0.9, 1.1], ['wetland_lily_pads', 2, 46.4, 1.1, 5.1], ['wetland_lily_pads', 1.2, 45.7, 1, 0.2],
        ['wetland_sedge_tussock', -1.75, 48.3, 1.1, 0.4], ['wetland_cypress_knees', 1.5, 39.2, 1.1, 1], ['wetland_cypress_knees', 4.7, 39.9, 1, 3], ['wetland_cypress_knees', 2.6, 40.6, 0.7, 4.2], ['wetland_cypress_knees', 5.4, 38.4, 1.2, 5.2], ['wetland_cypress_knees', -5.2, 36.8, 1.1, 2], ['wetland_cypress_knees', -4.7, 33.6, 0.9, 0.4], ['wetland_cattails', -4.6, 41, 1.2, 1])
    ],
    grass: 'reedbed',
    soil: ['#3c3a24', '#2c2818', '#29251a']
  }, {
    realm: 'grukmar', style: 'deep_shade', leaf: { transmission: 0.45, wrap: 0.3, flecks: 0.4, canopy: 0.6 }, water: { margin: 0.4, ripples: 0.65, woods: 1, murk: 0.9, duckweed: 0.37, mirror: 1.6 }, floor: { litter: 0.4, moss: 0.45 },
    blades: { density: 20, tallHeight: 1.3, width: 0.045 }, start: { x: 0, z: 52, yaw: 0, pitch: 0.13 }
  })
];
