import { hashUnit } from '../../core/random';
import type { PlacedPlant, ValleyLand } from '../ValleyRecipe';
import { ValleyTerrain } from '../ValleyTerrain';
import { placed, plants, valley, type ValleyDefinition } from '../sketch';

const SEED = 23;
const LAND: ValleyLand = { size: 180, relief: 36, floorWidth: 52, meander: 9, roughness: 0.6, stream: 9, streamDepth: 0.7, roof: 27 };
const river = new ValleyTerrain(LAND, SEED);
/** What lies at the water's edge, the commonest most often. */
const WASHED = ['umbrakor_rubble', 'stone_cobbles', 'umbrakor_rubble', 'stone_slab', 'umbrakor_sprouts', 'umbrakor_rubble', 'stone_boulder'] as const;

/** Stones and small growths along both banks. */
const banks = (from: number, to: number, step: number): PlacedPlant[] =>
  Array.from({ length: Math.floor((from - to) / step) * 2 }, (_, index): PlacedPlant => {
    const chance = (key: number): number => hashUnit(SEED, index, key, 87);
    const side = index % 2 === 0 ? 1 : -1;
    const z = from - (Math.floor(index / 2) + chance(1)) * step;
    const id = WASHED[Math.floor(chance(2) * WASHED.length)];
    const sprout = id === 'umbrakor_sprouts';
    const size = sprout ? 1.2 + 0.8 * chance(3) : id === 'stone_cobbles' ? 0.7 + 0.8 * chance(3) : 0.5 + 0.7 * chance(3);
    return { kind: 'plant', id, x: river.centre(z) + side * (LAND.stream * (sprout ? 0.62 : 0.44) + chance(4) ** 2 * 2.4), z, size, turn: chance(5) * Math.PI * 2 };
  });

/** Great fungi set by hand: x, z, size, turn and variant. */
const GIANTS = [
  ['lantern_cap', -9.5, 33, 1.05, 0.4, 0], ['lantern_cap', -6.4, 30.5, 0.74, 2.6, 2], ['lantern_cap', -12.2, 28.5, 0.86, 5.2, 1], ['lantern_cap', 9, 21, 1.15, 2, 2], ['lantern_cap', 6, 18.6, 0.78, 0.6, 1],
  ['veil_bell', 7.5, 38, 0.6, 1, 0], ['lantern_cap', -13, 12, 1.2, 4, 1], ['veil_bell', -7, 22, 0.9, 5, 1], ['lantern_cap', 4, -8, 1.2, 1.4, 0], ['lantern_cap', -16, 41, 0.9, 3, 2], ['veil_bell', 14, 30, 0.72, 2.6, 2]
] as const;

/** Undergrowth of the near half: what grows there, its share and its size. */
const GROWN = [['umbrakor_frond', 0.46, 1], ['umbrakor_moss_cushion', 0.68, 0.9], ['umbrakor_sprouts', 0.8, 1.5], ['umbrakor_drape', 0.9, 0.9], ['umbrakor_rubble', 1, 0.7]] as const;

/** Plants over both banks, densest along the river and round the feet of the giants. */
const undergrowth = (count: number): PlacedPlant[] =>
  Array.from({ length: count }, (_, index): PlacedPlant => {
    const chance = (key: number): number => hashUnit(SEED, index, key, 131);
    const place = chance(1);
    const z = 50 - 34 * chance(2) ** 1.35;
    const side = chance(3) < 0.5 ? -1 : 1;
    const pick = chance(4);
    const kind = GROWN.findIndex(([, share]) => pick <= share);
    const [id, , size] = GROWN[kind];
    const common = { kind: 'plant', id, size: size * (0.65 + 0.8 * chance(5) ** 1.6), turn: chance(6) * Math.PI * 2 } as const;
    if (place < 0.2) {
      const [, x, at, large] = GIANTS[Math.floor(chance(7) * GIANTS.length)];
      const [angle, out] = [chance(8) * Math.PI * 2, large * (0.7 + 1.5 * chance(9))];
      return { ...common, x: x + Math.cos(angle) * out, z: at + Math.sin(angle) * out };
    }
    const beside = place < 0.5 ? 0.5 + 2.6 * chance(7) ** 1.5 : 3 + 19 * chance(7);
    return { ...common, x: river.centre(z) + side * (LAND.stream * 0.5 + beside), z };
  }).filter(({ x, z }) => Math.hypot(x, z - 52) > 2.6);

/** What breaks the slopes: its kind, share and sizes. */
const SLOPES = [['plant', 'stone_crag', 0.2, 0.6, 1.7], ['plant', 'stone_slab', 0.34, 1, 2.2], ['plant', 'umbrakor_moss_cushion', 0.52, 0.9, 2.1], ['plant', 'umbrakor_frond', 0.82, 1.2, 2.3], ['shrub', 'lantern_cap', 0.96, 0.05, 0.2], ['shrub', 'ember_cup', 1, 0.6, 1]] as const;

/** Ledges of rock across both slopes, with moss, fronds and young fungi on and below them. */
const slopes = (ledges: number, each: number): PlacedPlant[] =>
  Array.from({ length: ledges * each }, (_, index): PlacedPlant => {
    const ledge = Math.floor(index / each);
    const of = (key: number): number => hashUnit(SEED, ledge, key, 173);
    const chance = (key: number): number => hashUnit(SEED, index, key, 179);
    const side = ledge % 2 === 0 ? -1 : 1;
    const middle = [10.5 + 23 * of(1), 43 - 42 * of(2)] as const;
    const along = (chance(1) - 0.5) * 9;
    // A ledge begins with rock; what follows may be anything.
    const pick = index % each < 2 ? chance(2) * 0.34 : chance(2);
    const [kind, id, , least, most] = SLOPES[SLOPES.findIndex(([, , share]) => pick <= share)];
    const z = middle[1] + along;
    return { kind, id, x: river.centre(z) + side * (middle[0] + along * (of(3) - 0.5) * 0.8 + (chance(3) - 0.5) * 2.2), z, size: least + (most - least) * chance(4) ** 1.7, turn: chance(5) * Math.PI * 2, variant: index % 2 };
  }).filter(({ x, z }) => Math.hypot(x, z - 52) > 7);

export const UMBRAKOR: readonly ValleyDefinition[] = [
  valley('umbrakor-fungus-deep', 'Fungus deep', 'Fungi as tall as trees by a dark river under the rock', 'summer', {
    seed: SEED,
    light: ['depths', 150, 64],
    land: LAND,
    planting: { treeDensity: 4.2, groves: 0.5, clearing: 15, shrubDensity: 3, understoryDensity: 12, grassCover: 0.95, backdrop: 0, stoneDensity: 9 },
    trees: [{ species: 'lantern_cap', weight: 4 }, { species: 'veil_bell', weight: 1, scale: 0.75 }],
    shrubs: [{ species: 'ember_cup', weight: 1.1 }, { species: 'veil_bell', weight: 0.8, scale: 0.11 }, { species: 'lantern_cap', weight: 3.2, scale: 0.08 }],
    understory: plants(['umbrakor_sprouts', 4, 'any', 1.7], ['umbrakor_moss_cushion', 4], ['umbrakor_frond', 3], ['umbrakor_rubble', 2]),
    stones: plants(['stone_boulder', 1.5], ['stone_slab', 1.5], ['umbrakor_rubble', 5], ['stone_cobbles', 6, 'water', 1.2]),
    placed: [
      ...banks(50, -10, 1.7),
      ...undergrowth(480),
      ...slopes(28, 8),
      ...placed('tree', ...GIANTS),
      ...placed('shrub', ['lantern_cap', -4.9, 45.4, 0.17, 1, 0], ['lantern_cap', -5.8, 44.6, 0.11, 3, 1], ['veil_bell', 8.6, 43.4, 0.24, 2, 1], ['ember_cup', 5.4, 46.2, 0.72, 1], ['ember_cup', 6.2, 44.2, 0.8, 3, 1], ['ember_cup', -6.4, 42.6, 0.9, 2]),
      ...placed('plant', ['stone_boulder', 7.4, 46.6, 1, 1], ['stone_crag', -8.4, 45.2, 1.1, 2.4], ['umbrakor_sprouts', -3.2, 46.6, 1.7, 1], ['umbrakor_sprouts', -4.6, 44.8, 2, 2], ['umbrakor_sprouts', -2.9, 43.4, 1.5, 3], ['umbrakor_sprouts', 4.3, 43.6, 1.8, 4], ['umbrakor_sprouts', -7.2, 41.5, 2, 5], ['floor_leaf_litter', 5.6, 45.9, 1.1, 1], ['floor_leaf_litter', 6.3, 44.5, 1, 2], ['floor_leaf_litter', -6.3, 42.9, 1, 3], ['umbrakor_rubble', -2.5, 45.2, 1, 1], ['umbrakor_rubble', 3.6, 45.4, 0.8, 2], ['umbrakor_rubble', 4.9, 43.6, 1.25, 1.1], ['umbrakor_rubble', 5.5, 42.5, 1, 0.4], ['umbrakor_rubble', 7.2, 41.2, 1.3, 2.2], ['stone_boulder', 4, 40.6, 0.95, 0.7], ['stone_cobbles', 4.9, 44.9, 1.1, 2], ['umbrakor_rubble', 1.2, 45.7, 0.8, 2.4], ['stone_cobbles', 1.2, 46.8, 1.2, 1.3], ['umbrakor_rubble', 0.8, 44, 1, 0.2], ['umbrakor_rubble', 0.2, 42.6, 1.1, 2.7], ['stone_boulder', -1.2, 40.8, 0.8, 1.9], ['stone_cobbles', -1.9, 44, 1.2, 1], ['stone_cobbles', 2.6, 42.8, 1.2, 2])
    ],
    grass: 'cave_moss',
    soil: ['#475550', '#2c3638', '#1b2124']
  }, { realm: 'umbrakor', wind: { strength: 0.12, gusts: 0.1 }, leaf: { flecks: 0 }, floor: { moss: 0.5, relief: 1.3 }, water: { woods: 1, murk: 0.6, mirror: 1.7, ripples: 0.45, margin: 0.5 }, start: { x: 0, z: 52, yaw: 0, pitch: 0.12 } })
];
