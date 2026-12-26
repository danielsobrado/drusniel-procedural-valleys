import type { BladeSettings } from '../blades/BladeSettings';
import type { FloorSettings, WaterSettings } from './surfaceSettings';
import type { CrackedCrust, Habitat, PlacedPlant, PlantShare, TreeShare, ValleyLand, ValleyPath, ValleyPlanting, ValleyRecipe } from './ValleyRecipe';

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

export interface ValleyDefinition {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  /** Season and light the valley looks its best in. */
  readonly season: 'spring' | 'summer' | 'autumn' | 'winter';
  readonly recipe: ValleyRecipe;
  /** The realm of Drusniel it lies in; plain landscapes have none. */
  readonly realm?: RealmId;
  /** One of the Lab's lights; the season chooses when left out. */
  readonly light?: string;
  /** One of the picture styles, such as `grim`; the plain picture when left out. */
  readonly style?: string;
  /** Changes to the light in leaves and below them. */
  readonly leaf?: { readonly transmission?: number; readonly wrap?: number; readonly flecks?: number; readonly canopy?: number };
  /** Changes to the look of its water, and to what lies on its soil. */
  readonly water?: Partial<WaterSettings>;
  readonly floor?: Partial<FloorSettings>;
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
const PLANTING: ValleyPlanting = { treeDensity: 9, groves: 0.75, clearing: 26, shrubDensity: 0.8, understoryDensity: 16, grassCover: 1, backdrop: 0.8 };

type Row<T extends string> = readonly [T, number, Habitat?, number?];
export const trees = (...rows: Row<string>[]): TreeShare[] =>
  rows.map(([species, weight, habitat, scale]) => ({ species, weight, ...(habitat && { habitat }), ...(scale && { scale }) }));
export const plants = (...rows: Row<string>[]): PlantShare[] =>
  rows.map(([id, weight, habitat, scale]) => ({ id, weight, ...(habitat && { habitat }), ...(scale && { scale }) }));

type Spot = readonly [string, number, number, number?, number?, number?];
/** Rows of id, x, z, size, turn and variant. */
export const placed = (kind: PlacedPlant['kind'], ...rows: Spot[]): PlacedPlant[] =>
  rows.map(([id, x, z, size = 1, turn = 0, variant = 0]) => ({ kind, id, x, z, size, turn, variant }));

interface Sketch {
  readonly seed: number;
  readonly land?: Partial<ValleyLand>;
  readonly planting?: Partial<ValleyPlanting>;
  readonly trees: TreeShare[];
  readonly shrubs: TreeShare[];
  readonly understory: PlantShare[];
  readonly placed?: PlacedPlant[];
  readonly path?: ValleyPath;
  readonly crust?: CrackedCrust;
  readonly grass: string;
  readonly soil: readonly [string, string, string];
}

export const valley = (
  id: string,
  label: string,
  description: string,
  season: ValleyDefinition['season'],
  { seed, land, planting, soil: [open, shade, bank], ...rest }: Sketch,
  look: Pick<ValleyDefinition, 'realm' | 'light' | 'style' | 'leaf' | 'water' | 'floor' | 'blades' | 'start'> = {}
): ValleyDefinition => ({
  id,
  label,
  description,
  season,
  ...look,
  recipe: { seed, land: { ...LAND, ...land }, planting: { ...PLANTING, ...planting }, soil: { open, shade, bank }, ...rest }
});
