import { hashUnit } from '../../core/random';
import { Headland } from '../headland';
import type { PlacedPlant } from '../ValleyRecipe';
import { placed, plants, trees, valley, type ValleyDefinition } from '../sketch';

const GRAY = { height: 8.5, trunkRadius: 0.66, stems: 8, crownWidth: 0.34, forkHeight: 0.52, lean: 0.14, gnarl: 0.6 } as const;
const BLACK = { height: 3.4, trunkRadius: 0.3, stems: 5, crownWidth: 0.26, forkHeight: 0.6, sweep: 0.6 } as const;

/** Something upright far out at sea, too straight for a rock. */
const WRONG = { height: 38, trunkRadius: 3.2, stems: 1, crownWidth: 0.1 } as const;

/** Crystals in rows that run up the valley, a little out of step, with a lane between two of them. */
function rows(lanes: readonly number[], from: number, to: number, step: number): PlacedPlant[] {
  return lanes.flatMap((lane, row) =>
    Array.from({ length: Math.floor((from - to) / step) }, (_, index): PlacedPlant => {
      const chance = (key: number): number => hashUnit(row, index, key);
      return {
        kind: 'tree', id: 'split_crystal', x: lane + (chance(1) - 0.5) * 1.1, z: from - (index + (row % 2) / 2 + (chance(2) - 0.5) * 0.4) * step,
        size: 0.55 + 0.7 * chance(3), turn: chance(4) * Math.PI * 2, variant: Math.floor(chance(5) * 3)
      };
    })
  );
}

const COAST = { sea: 460, shore: 33, bluff: 3.4, headland: 31, headlandWidth: 58, headlandFrom: -76, headlandTo: -10, headlandReach: 42 } as const;
const COAST_SEED = 27;

/** Scrub in the turf along the crest of the headland, bent low. */
const CREST_SCRUB: readonly PlacedPlant[] = Array.from({ length: 150 }, (_, index) => index).flatMap((index): PlacedPlant[] => {
  const chance = (key: number): number => hashUnit(COAST_SEED, index, key);
  const ridge = Headland.of(COAST, COAST_SEED);
  const [x, z] = ridge?.outward(6 + index * 0.5 + chance(1) * 3, 12 - chance(2) * 18) ?? [0, 0];
  const level = (dx: number, dz: number): number => ridge?.footing(x + dx, z + dz) ?? 0;
  if (Math.hypot(level(1, 0) - level(-1, 0), level(0, 1) - level(0, -1)) > 0.55) {
    return [];
  }
  return [{ kind: 'shrub', id: chance(3) > 0.3 ? 'salt_thorn' : 'heath', x, z, size: 0.45 + 0.75 * chance(4), turn: chance(5) * Math.PI * 2, variant: Math.floor(chance(6) * 2) }];
});

export const WYRMREACH: readonly ValleyDefinition[] = [
  valley('wyrmreach-gray-crust', 'Gray crust', 'Broken bone-gray plain with cloven crystals and dead trees', 'summer', {
    seed: 8,
    light: ['pale', 54, 21],
    land: { relief: 13, floorWidth: 60, meander: 18, roughness: 0.9, stream: 0 },
    planting: { treeDensity: 1.5, groves: 0.6, clearing: 10, shrubDensity: 0.5, understoryDensity: 5, grassCover: 0.6, backdrop: 0.5, stoneDensity: 0 },
    trees: [{ species: 'split_crystal', weight: 4, shape: GRAY }, ...trees(['dead', 2])],
    shrubs: [],
    understory: plants(['wyrmreach_crust_heave', 3]),
    placed: [
      ...placed('tree', ['split_crystal', -5.6, 33, 1.15, 0.6, 0], ['split_crystal', 9.5, 24, 1.35, 2.2, 1], ['split_crystal', -17, -1, 1.7, 4, 2], ['split_crystal', 3.4, 4, 1.3, 1, 0], ['split_crystal', 24, -62, 4.6, 0.4, 1], ['split_crystal', -30, -74, 6, 2.9, 2], ['split_crystal', -6, -84, 3.6, 5, 0], ['dead', 5.2, 36.5, 0.95, 1.2, 0], ['dead', -10.5, 27, 0.8, 3.4, 1]),
      ...placed('plant', ['wyrmreach_crust_heave', 2.6, 40.5, 1.1, 0.5], ['wyrmreach_crust_heave', -3.2, 38, 1.3, 2.2], ['wyrmreach_crust_heave', 1.2, 33, 1.4, 4], ['wyrmreach_crust_heave', -7.6, 40, 1, 1.4], ['wyrmreach_crust_heave', 7.5, 31, 1.5, 5.2])
    ],
    crust: { amount: 1, plate: 1.6 },
    grass: 'ash_grass',
    soil: ['#9a8f80', '#7a7064', '#857a6b']
  }, { realm: 'wyrmreach', style: 'grim', leaf: { canopy: 0.6 }, start: { x: 0, z: 46, yaw: 0, pitch: 0.08 } }),
  valley('wyrmreach-black-garden', 'Black garden', 'Rows of black crystal in violet, wind-bent grass', 'summer', {
    seed: 19,
    light: ['ember', -101, 10],
    land: { relief: 11, floorWidth: 50, meander: 6, roughness: 0.4, stream: 0 },
    planting: { treeDensity: 1.6, groves: 0.4, clearing: 16, shrubDensity: 0, understoryDensity: 0, grassCover: 1, backdrop: 0.5, stoneDensity: 0 },
    trees: [{ species: 'black_snag', weight: 4 }, { species: 'split_crystal', weight: 1, shape: BLACK }],
    shrubs: [],
    understory: [],
    placed: [
      ...placed('tree', ['black_snag', -5.4, 35, 1.05, 0.6, 0], ['black_snag', 10.5, 27, 1, 2.6, 1], ['black_snag', -13, 16, 1.15, 4.2, 2], ['black_snag', 4.5, 6, 1.1, 1.2, 0]),
      ...rows([-8.6, -3.4, 3.1, 8], 44, -20, 3.5)
    ],
    grass: 'violet_grass',
    soil: ['#2a1c30', '#1c1424', '#241a2a']
  }, { realm: 'wyrmreach', style: 'painted', leaf: { canopy: 0.6 }, start: { x: 0, z: 48, yaw: 0, pitch: 0.12 } }),
  valley('wyrmreach-storm-coast', 'Storm coast', 'Salt grass and leaning scrub on a headland before a storm sea', 'summer', {
    seed: COAST_SEED,
    light: ['gale', 160, 11, 0, 0.6],
    land: { relief: 7, floorWidth: 110, meander: 5, roughness: 0.6, stream: 0, ...COAST, rocks: 0.8 },
    planting: { treeDensity: 2, groves: 0.5, clearing: 8, shrubDensity: 2, understoryDensity: 3, grassCover: 1, backdrop: 0, stoneDensity: 0, swept: 0.75, sweptTo: 15 },
    trees: [{ species: 'salt_thorn', weight: 3, scale: 0.7 }, { species: 'split_crystal', weight: 0, shape: WRONG }],
    shrubs: [{ species: 'salt_thorn', weight: 3, scale: 0.4 }, { species: 'heath', weight: 2 }],
    understory: plants(['coastal_samphire_tuft', 1]),
    placed: [
      ...placed('tree', ['salt_thorn', -5, 44.4, 1.15, 0.4, 0], ['salt_thorn', -6.6, 42.6, 1.2, 3, 1], ['salt_thorn', -9.4, 39, 1.1, 4, 2], ['salt_thorn', -13, 35, 1, 1, 0], ['salt_thorn', 6.4, 40.6, 0.85, 2, 1], ['salt_thorn', 11, 38.5, 1, 5, 0], ['salt_thorn', 15, 35.5, 0.9, 1.5, 2], ['split_crystal', 56, -205, 1.9, 0.5, 0]),
      ...placed('shrub', ['salt_thorn', 4.2, 45.6, 0.42, 2, 1], ['salt_thorn', -3, 45.8, 0.36, 1], ['heath', 2.6, 46.2, 1.2, 1], ['heath', -3.6, 44.6, 1.2, 3, 1]),
      ...CREST_SCRUB
    ],
    path: { width: 1.5, color: '#5a5145', wear: 0.9, depth: 0.12, ridge: 0.35, puddles: 1 },
    grass: 'storm_tussock',
    soil: ['#4f493c', '#343028', '#45423b']
  }, { realm: 'wyrmreach', style: 'storm', wind: { bearing: 15, strength: 2.3, gusts: 0.7, speed: 1.5 }, water: { swell: 0.9, breakers: 1, foam: 0.7, spray: 1, ripples: 1.3 }, leaf: { transmission: 0.25, canopy: 0.4 }, start: { x: 0, z: 43, yaw: 0, pitch: 0.03 } })
];
