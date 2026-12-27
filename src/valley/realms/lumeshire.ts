import { hashUnit } from '../../core/random';
import type { PlacedPlant, ValleyLand } from '../ValleyRecipe';
import { ValleyTerrain } from '../ValleyTerrain';
import { placed, plants, valley, type ValleyDefinition } from '../sketch';

const SEED = 31;
const LAND: ValleyLand = { size: 180, relief: 15, floorWidth: 64, meander: 13, roughness: 0.42, stream: 0, streamDepth: 0.4 };
const POPLAR = { crownWidth: 0.105, crownBase: 0.05, branches: 66, branchAngle: 19, topAngle: 6, twigs: 5, twigLength: 0.42, leafDensity: 14, leafSize: 0.36, lopsided: 0.4, gnarl: 0.45, sweep: 0.35, lean: 0.035 } as const;
const HEDGE = { height: 1.9, stems: 6, crownWidth: 0.62, crownBase: 0.02, leafSize: 0.34 } as const;

const road = new ValleyTerrain(LAND, SEED);

/** Trees in a row beside the road, `beside` metres from its middle. */
const avenue = (beside: number, from: number, to: number, step: number): PlacedPlant[] =>
  Array.from({ length: Math.floor((from - to) / step) }, (_, index): PlacedPlant => {
    const chance = (key: number): number => hashUnit(SEED, index, key, Math.round(beside));
    const z = from - (index + (chance(1) - 0.5) * 0.2) * step;
    return { kind: 'tree', id: 'poplar', x: road.centre(z) + beside + (chance(2) - 0.5) * 0.7, z, size: 0.5 + 0.42 * chance(3), turn: chance(4) * Math.PI * 2, variant: Math.floor(chance(5) * 3) };
  });

/** Flowers where a walk begins: metres beside the middle of the road, and z. */
const posy = (id: string, ...spots: (readonly [number, number, number])[]): PlacedPlant[] =>
  spots.map(([beside, z, size]): PlacedPlant => ({ kind: 'plant', id, x: road.centre(z) + beside, z, size, turn: z * 5 }));

/** Grass, stones and fallen straw along both edges of the road, thicker the nearer a walk begins. */
const verge = (count: number): PlacedPlant[] =>
  Array.from({ length: count }, (_, index): PlacedPlant => {
    const chance = (key: number): number => hashUnit(SEED, index, key, 211);
    const z = 50.5 - 46 * chance(1) ** 1.6;
    const pick = chance(2);
    const id = pick < 0.66 ? 'lumeshire_verge_grass' : pick < 0.86 ? 'stone_cobbles' : 'frostgard_fallen_straw';
    const out = id === 'stone_cobbles' ? 0.4 + 0.9 * chance(3) : 1.05 + 0.75 * chance(3);
    return { kind: 'plant', id, x: road.centre(z) + (chance(4) < 0.5 ? -out : out), z, size: id === 'stone_cobbles' ? 0.25 + 0.3 * chance(5) : 0.6 + 0.7 * chance(5), turn: chance(6) * Math.PI * 2 };
  });

/** A hedge between two fields. */
const hedge = ([x0, z0]: readonly [number, number], [x1, z1]: readonly [number, number], step = 2.6): PlacedPlant[] => {
  const count = Math.round(Math.hypot(x1 - x0, z1 - z0) / step);
  return Array.from({ length: count }, (_, index): PlacedPlant => {
    const chance = (key: number): number => hashUnit(SEED, index, key, Math.round(x0 * 3 + z0));
    const share = (index + chance(1) * 0.5) / count;
    return { kind: 'shrub', id: 'bush', x: x0 + (x1 - x0) * share + chance(2) - 0.5, z: z0 + (z1 - z0) * share + chance(3) - 0.5, size: 0.8 + 0.5 * chance(4), turn: chance(5) * Math.PI * 2, variant: Math.floor(chance(6) * 2) };
  });
};

export const LUMESHIRE: readonly ValleyDefinition[] = [
  valley('lumeshire-grain-march', 'Grain march', 'A road through ripe wheat, poplars and hedges under fair-weather clouds', 'summer', {
    seed: SEED,
    light: ['fair', 142, 21, 0.05, 0.3],
    land: LAND,
    planting: { treeDensity: 0.3, groves: 0.7, clearing: 60, shrubDensity: 0, understoryDensity: 26, grassCover: 1, backdrop: 1, stoneDensity: 0 },
    trees: [{ species: 'poplar', weight: 2, scale: 0.8, shape: POPLAR }, { species: 'oak', weight: 3, scale: 0.6 }],
    shrubs: [{ species: 'bush', weight: 1, shape: HEDGE }],
    understory: plants(['grassland_poppy_tuft', 5, 'verge', 1.5], ['farm_cornflower_tuft', 3.4, 'verge', 1.35], ['frostgard_fallen_straw', 3.5, 'verge', 1.3], ['lumeshire_verge_grass', 9, 'verge', 1.1], ['road_plantain_wheel', 2, 'verge'], ['grassland_yarrow_clump', 0.4, 'verge', 1.1]),
    placed: [
      ...avenue(5.6, 37, -84, 8.6), ...avenue(-6, 33, -84, 8.6),
      ...hedge([-88, 6], [-11, 14]), ...hedge([12, -14], [88, -4]), ...hedge([-88, -46], [-16, -38], 3), ...hedge([10, -52], [88, -60], 3),
      ...verge(95),
      ...posy('grassland_poppy_tuft', [2.1, 48.3, 1.6], [2.9, 48.7, 1.75], [-2, 45.4, 1.6], [2.1, 44.9, 1.6], [1.9, 40.8, 1.5], [-2, 38.5, 1.5]),
      ...posy('farm_cornflower_tuft', [1.75, 48.9, 1.4], [2.5, 47.6, 1.5], [-1.9, 43.6, 1.3], [1.8, 43.2, 1.4]),
      ...placed('plant', ['farm_windmill', 62, -34, 1.1, -0.9]),
      ...placed('tree', ['oak', -24, 15, 0.62, 1], ['oak', 38, -8, 0.7, 3, 1], ['oak', -52, -42, 0.75, 2, 2])
    ],
    path: { width: 2.5, color: '#c3a878', wear: 0.9, depth: 0.12, ridge: 0.6, loose: 0.85 },
    fields: 62,
    grass: 'wheat',
    soil: ['#9a7a45', '#7b6038', '#86693c']
  }, { realm: 'lumeshire', style: 'storybook', wind: { bearing: 160, strength: 0.95, gusts: 1.1, speed: 1 }, leaf: { flecks: 0, transmission: 1.1, canopy: 0.3 }, start: { x: road.centre(52), z: 52, yaw: 0, pitch: 0.03 } })
];
