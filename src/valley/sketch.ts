import type { BladeSettings } from '../blades/BladeSettings';
import type { Habitat, PlacedPlant, PlantShare, TreeShare, ValleyLand, ValleyPlanting, ValleyRecipe } from './ValleyRecipe';

/** Realms of the world of Drusniel, in the order the Lab shows them. */
export const REALMS = {
  elenoria: 'Elenoria',
  frostgard: 'Frostgard',
  wyrmreach: 'Wyrmreach',
  grukmar: 'Grukmar',
  lumeshire: 'Lumeshire',
  contia: 'Contia',
  stonehold: 'Stonehold',
  umbrakor: "Umbra'kor"
} as const;

export type RealmId = keyof typeof REALMS;

/** Sun and sky a valley was composed for. */
export interface ValleyLight {
  /** One of the Lab's lights. */
  readonly preset: string;
  /** Degrees round from +z, and above the horizon. */
  readonly azimuth: number;
  readonly elevation: number;
  /** Light a low sun leaves in the air before it; none when left out. */
  readonly glow?: number;
}

export interface ValleyDefinition {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  /** Season and light the valley looks its best in. */
  readonly season: 'spring' | 'summer' | 'autumn' | 'winter';
  readonly recipe: ValleyRecipe;
  /** The realm of Drusniel it lies in; plain landscapes have none. */
  readonly realm?: RealmId;
  readonly light: ValleyLight;
  /** Changes to the light in leaves and below them. */
  readonly leaf?: { readonly transmission?: number; readonly flecks?: number };
  /** Changes to the grass of the recipe. */
  readonly blades?: Partial<BladeSettings>;
  /** Where a walk begins. Angles are radians; the middle of the valley when left out. */
  readonly start?: WalkStart;
}

export interface WalkStart {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch?: number;
}

const LAND: ValleyLand = { size: 180, relief: 26, floorWidth: 34, meander: 16, roughness: 0.5, stream: 5, streamDepth: 0.55 };
const PLANTING: ValleyPlanting = { treeDensity: 9, groves: 0.75, clearing: 26, shrubDensity: 1.7, understoryDensity: 24, grassCover: 1, backdrop: 0.8, stoneDensity: 3.5 };

type Row<T extends string> = readonly [T, number, Habitat?, number?];
export const trees = (...rows: Row<string>[]): TreeShare[] =>
  rows.map(([species, weight, habitat, scale]) => ({ species, weight, ...(habitat && { habitat }), ...(scale && { scale }) }));
export const plants = (...rows: Row<string>[]): PlantShare[] =>
  rows.map(([id, weight, habitat, scale]) => ({ id, weight, ...(habitat && { habitat }), ...(scale && { scale }) }));

type Spot = readonly [string, number, number, number?, number?, number?];
/** Rows of id, x, z, size, turn and variant. */
export const placed = (kind: PlacedPlant['kind'], ...rows: Spot[]): PlacedPlant[] =>
  rows.map(([id, x, z, size = 1, turn = 0, variant = 0]) => ({ kind, id, x, z, size, turn, variant }));

const STONES = plants(['stone_boulder', 4], ['stone_slab', 2.5], ['stone_crag', 1.2], ['stone_cobbles', 3]);

interface Sketch {
  readonly seed: number;
  readonly light: readonly [preset: string, azimuth: number, elevation: number, glow?: number];
  readonly land?: Partial<ValleyLand>;
  readonly planting?: Partial<ValleyPlanting>;
  readonly trees: TreeShare[];
  readonly shrubs: TreeShare[];
  readonly understory: PlantShare[];
  readonly stones?: PlantShare[];
  readonly placed?: PlacedPlant[];
  readonly grass: string;
  readonly soil: readonly [string, string, string];
}

export const valley = (
  id: string,
  label: string,
  description: string,
  season: ValleyDefinition['season'],
  { seed, light: [preset, azimuth, elevation, glow], land, planting, soil: [open, shade, bank], ...rest }: Sketch,
  look: Pick<ValleyDefinition, 'realm' | 'leaf' | 'blades' | 'start'> = {}
): ValleyDefinition => ({
  id,
  label,
  description,
  season,
  light: { preset, azimuth, elevation, ...(glow !== undefined && { glow }) },
  ...look,
  recipe: { stones: STONES, seed, land: { ...LAND, ...land }, planting: { ...PLANTING, ...planting }, soil: { open, shade, bank }, ...rest }
});
