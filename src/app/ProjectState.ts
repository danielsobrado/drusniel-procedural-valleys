import type { BladeSettings } from '../blades/BladeSettings';
import { findGrass, isGrassId } from '../blades/grasses';
import { featureDefaults, LAB_CONFIG, snapToRange, type LeafPaletteId, type LightId, type QualityId, type RangeSection, type StyleId } from '../config/labConfig';
import { INTERFACE_CONFIG, LAB_PRESETS } from '../config/interfaceConfig';
import type { FeatureChoice, FeatureId } from '../library/three/features';
import { SEASONS, type LeafLightSettings, type SeasonName, type SeasonSettings, type WindSettings } from '../library/three/environment';
import { findSpecies, isTreeId } from '../trees/species';
import type { TreeShape } from '../trees/TreeShape';
import { isPlantId } from '../understory/plants';
import type { FloorSettings, WaterSettings } from '../valley/surfaceSettings';
import type { ValleyLand, ValleyPlanting } from '../valley/ValleyRecipe';
import { findValley, VALLEYS } from '../valley/valleys';
import { COMMON_RIDGE } from '../valley/path';

export const LAB_MODES = ['plant', 'grove', 'valley', 'walk', 'lab'] as const;
export type LabMode = (typeof LAB_MODES)[number];
/** What the Lab mode sets out: each level, pairs down a road, or a forest. */
export const TRIAL_LAYOUTS = ['levels', 'distance', 'forest'] as const;
export type TrialLayout = (typeof TRIAL_LAYOUTS)[number];
export const VIEW_LEVELS = ['auto', '0', '1', '2', '3', '4'] as const;
export const BILLBOARD_VIEWS = ['4', '6', '8', '10'] as const;
export const BILLBOARD_TEXELS = ['auto', '64', '96', '128', '192'] as const;

export interface CameraView {
  readonly position: readonly number[];
  readonly target: readonly number[];
}

export interface LightState {
  preset: LightId;
  azimuth: number;
  elevation: number;
  intensity: number;
  fill: number;
  haze: number;
  clouds: number;
  /** Northern lights and stars, 0 for none. */
  aurora: number;
  /** 0 folds them in many curtains, 1 gathers them in one curling ribbon. */
  ribbon: number;
  stars: number;
  /** Heaped clouds, and the share of the sun that their shadows take. */
  cumulus: number;
  cloudShade: number;
  spores: number;
  glints: number;
  rays: number;
  /** 0 lights the whole air of a wood, 1 leaves shafts with shade between. */
  shafts: number;
  /** Light that spills over what stands before a low sun. */
  glow: number;
  /** Blur of the lens before and behind the middle distance. */
  blur: number;
  exposure: number;
}

export interface StyleState {
  id: StyleId;
  saturation: number;
  contrast: number;
  /** How far shadows and lights lean to the hues of the style. */
  tint: number;
  /** Soft bands of light, 0 for none. */
  steps: number;
  /** Light the lens leaves in the darkest parts. */
  lift: number;
  /** Share of the light's haze. */
  haze: number;
}

/** What a project started from; its values are what "reset" returns to. */
export interface ProjectOrigin {
  kind: 'preset' | 'scene' | 'species';
  id: string;
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

export interface ProjectState {
  version: 1;
  origin: ProjectOrigin;
  mode: LabMode;
  subject: { kind: 'tree' | 'plant' | 'grass'; id: string; seed: number; age: number };
  shape: Mutable<TreeShape>;
  leafPalette: LeafPaletteId | 'own';
  grass: { id: string } & Mutable<BladeSettings>;
  /** Ground a grass on stage stands on. */
  plot: { relief: number; floorWidth: number; roughness: number };
  grove: { seed: number; treeDensity: number; groves: number; understoryDensity: number; shrubDensity: number; relief: number };
  valley: { id: string; seed: number };
  land: Mutable<Required<Omit<ValleyLand, 'size'>>>;
  planting: Mutable<Required<ValleyPlanting>>;
  /** Path and crust of the ground. */
  surface: { pathWidth: number; pathWear: number; pathDepth: number; pathRidge: number; pathLoose: number; pathPuddles: number; crust: number; crustPlate: number; fields: number };
  detail: {
    reach: number;
    billboards: boolean;
    billboardFrom: number;
    blend: number;
    tint: boolean;
    views: (typeof BILLBOARD_VIEWS)[number];
    texels: (typeof BILLBOARD_TEXELS)[number];
  };
  trial: { layout: TrialLayout; count: number; spacing: number };
  season: { name: SeasonName | 'own' } & Mutable<SeasonSettings>;
  wind: Mutable<WindSettings>;
  light: LightState;
  style: StyleState;
  leaf: Mutable<LeafLightSettings>;
  water: Mutable<WaterSettings>;
  floor: Mutable<FloorSettings>;
  features: Mutable<FeatureChoice>;
  view: { level: (typeof VIEW_LEVELS)[number]; turntable: boolean; wireframe: boolean; figure: boolean };
  quality: QualityId | 'auto';
  views: CameraView[];
}

const defaults = (section: RangeSection): Record<string, number> =>
  Object.fromEntries(Object.entries(LAB_CONFIG[section]).map(([key, range]) => [key, range.default]));

export const lightState = (preset: LightId): LightState => {
  const { azimuth, elevation, haze, clouds, aurora = 0, ribbon = 0, stars = 0, cumulus = 0, cloudShade = 0, spores = 0, glints = 0 } = LAB_CONFIG.lights[preset];
  return { ...(defaults('light') as unknown as LightState), preset, azimuth, elevation, haze, clouds, aurora, ribbon, stars, cumulus, cloudShade, spores, glints };
};

export const styleState = (id: StyleId): StyleState => {
  const { saturation, contrast, tint, steps, lift = 0, haze } = LAB_CONFIG.styles[id];
  return { id, saturation, contrast, tint, steps, lift, haze };
};

const grassState = (id: string): ProjectState['grass'] => ({ id, ...findGrass(id).settings });
const seasonState = (name: SeasonName): ProjectState['season'] => ({ name, ...SEASONS[name] });

function valleyParts(id: string): Pick<ProjectState, 'valley' | 'land' | 'planting' | 'surface'> {
  const { recipe } = findValley(id);
  const { size, length = size, ...land } = recipe.land;
  const surface = defaults('surface') as unknown as ProjectState['surface'];
  if (recipe.path !== undefined) {
    Object.assign(surface, { pathWidth: recipe.path.width, pathWear: recipe.path.wear, pathDepth: recipe.path.depth ?? 0, pathRidge: recipe.path.ridge ?? COMMON_RIDGE, pathLoose: recipe.path.loose ?? 0, pathPuddles: recipe.path.puddles ?? 0 });
  }
  if (recipe.crust !== undefined) {
    Object.assign(surface, { crust: recipe.crust.amount, crustPlate: recipe.crust.plate });
  }
  surface.fields = recipe.fields ?? 0;
  return { valley: { id, seed: recipe.seed }, land: { drifts: 0, crags: 0, roof: 0, sea: 0, peaks: 0, shore: 0, bluff: 0, headland: 0, headlandWidth: 0, headlandFrom: 0, headlandTo: 0, headlandReach: 0, rocks: 0, step: 0, stepAt: 0, ...land, length }, planting: { backdrop: 0, stoneDensity: 0, gathered: 0, swept: 0, sweptTo: 0, ...recipe.planting }, surface };
}

function subjectKind(id: string): ProjectState['subject']['kind'] | null {
  return isTreeId(id) ? 'tree' : isPlantId(id) ? 'plant' : isGrassId(id) ? 'grass' : null;
}

/** Bring another tree, plant or grass on stage, with its own shape. */
export function setSubject(state: ProjectState, id: string, seed = state.subject.seed, age = 1): void {
  const kind = subjectKind(id);
  if (kind === null) {
    throw new Error(`Nothing in the library is called "${id}".`);
  }
  state.subject = { kind, id, seed, age };
  state.leafPalette = 'own';
  if (kind === 'tree') {
    state.shape = { ...findSpecies(id).shape };
  } else if (kind === 'grass') {
    state.grass = grassState(id);
  }
}

function baseProject(): ProjectState {
  return {
    version: 1,
    origin: { kind: 'species', id: 'oak' },
    mode: 'plant',
    subject: { kind: 'tree', id: 'oak', seed: 3, age: 1 },
    shape: { ...findSpecies('oak').shape },
    leafPalette: 'own',
    grass: grassState('meadow'),
    plot: defaults('plot') as unknown as ProjectState['plot'],
    grove: defaults('grove') as unknown as ProjectState['grove'],
    ...valleyParts('oak-vale'),
    detail: { ...(defaults('detail') as Pick<ProjectState['detail'], 'reach' | 'billboardFrom' | 'blend'>), billboards: true, tint: false, views: '6', texels: 'auto' },
    trial: { layout: 'levels', ...(defaults('trial') as { count: number; spacing: number }) },
    season: seasonState('summer'),
    wind: defaults('wind') as unknown as ProjectState['wind'],
    light: lightState('morning'),
    style: styleState('realistic'),
    leaf: defaults('leaf') as unknown as ProjectState['leaf'],
    water: defaults('water') as unknown as ProjectState['water'],
    floor: defaults('floor') as unknown as ProjectState['floor'],
    features: { ...featureDefaults() },
    view: { level: 'auto', turntable: false, wireframe: false, figure: false },
    quality: 'auto',
    views: []
  };
}

/** The untouched project of a preset, a scene or a single species. */
export function projectFrom(origin: ProjectOrigin): ProjectState {
  const state = baseProject();
  state.origin = { ...origin };
  if (origin.kind === 'scene') {
    const { season, recipe, light: { preset, ...sun }, style, leaf, water, floor, weather, wind, blades } = findValley(origin.id);
    Object.assign(state, valleyParts(origin.id), {
      mode: 'valley', season: { ...seasonState(season), ...weather }, light: { ...lightState(preset as LightId), ...sun }, style: styleState((style as StyleId | undefined) ?? 'realistic')
    });
    Object.assign(state.leaf, leaf);
    Object.assign(state.water, water);
    Object.assign(state.wind, wind);
    Object.assign(state.floor, floor);
    setSubject(state, recipe.trees[0].species);
    state.grass = { ...grassState(recipe.grass), ...blades };
    return state;
  }
  if (origin.kind === 'species') {
    setSubject(state, origin.id);
    if (state.subject.kind === 'plant') {
      // Small plants would drown in a meadow.
      state.grass = grassState('lawn');
    }
    return state;
  }
  const preset = LAB_PRESETS.find(({ id }) => id === origin.id);
  if (preset === undefined) {
    throw new Error(`There is no preset called "${origin.id}".`);
  }
  if (preset.grass !== undefined) {
    state.grass = grassState(preset.grass);
  }
  setSubject(state, preset.subject, preset.seed, preset.age);
  Object.assign(state.shape, preset.shape);
  state.mode = (preset.mode as LabMode | undefined) ?? 'plant';
  state.leafPalette = (preset.leaves as LeafPaletteId | undefined) ?? 'own';
  state.season = seasonState((preset.season as SeasonName | undefined) ?? 'summer');
  state.light = lightState((preset.light as LightId | undefined) ?? 'morning');
  state.trial.layout = (preset.layout as TrialLayout | undefined) ?? 'levels';
  state.light.haze = preset.haze ?? state.light.haze;
  state.wind.strength = preset.wind ?? state.wind.strength;
  for (const [section, values] of Object.entries(preset.set ?? {}) as [RangeSection, Record<string, number>][]) {
    Object.assign(state[section], values);
  }
  return state;
}

export const starterProject = (): ProjectState => projectFrom({ kind: 'preset', id: INTERFACE_CONFIG.starter });

let known: { key: string; project: ProjectState } | null = null;

/** Values the project had before anyone changed them. A subject or scene chosen since brings its own. */
export function startingPoint(state: ProjectState): ProjectState {
  const key = JSON.stringify([state.origin, state.subject.id, state.valley.id, state.grass.id, state.season.name, state.light.preset, state.style.id]);
  if (known?.key !== key) {
    const project = projectFrom(state.origin);
    if (project.subject.id !== state.subject.id) {
      setSubject(project, state.subject.id);
    }
    if (project.valley.id !== state.valley.id) {
      Object.assign(project, valleyParts(state.valley.id));
    }
    if (project.grass.id !== state.grass.id) {
      project.grass = grassState(state.grass.id);
    }
    if (state.season.name !== 'own' && project.season.name !== state.season.name) {
      project.season = seasonState(state.season.name);
    }
    if (project.light.preset !== state.light.preset) {
      project.light = lightState(state.light.preset);
    }
    if (project.style.id !== state.style.id) {
      project.style = styleState(state.style.id);
    }
    known = { key, project };
  }
  return known.project;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

export const isCameraView = (value: unknown): value is CameraView =>
  isRecord(value) &&
  [value.position, value.target].every((point) => Array.isArray(point) && point.length === 3 && point.every((entry) => Number.isFinite(entry)));

/** Numbers of a section, kept inside their ranges; anything else falls back. */
function numbers<T extends object>(section: RangeSection, raw: unknown, base: T): T {
  const source = isRecord(raw) ? raw : {};
  const result = { ...base } as Record<string, unknown>;
  for (const [key, range] of Object.entries(LAB_CONFIG[section])) {
    const value = source[key];
    if (typeof value === 'number' && Number.isFinite(value) && key in result) {
      result[key] = snapToRange(value, range);
    }
  }
  return result as T;
}

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

const flag = (value: unknown): boolean => value === true;

const switches = (source: Record<string, unknown>, start: FeatureChoice): Mutable<FeatureChoice> =>
  Object.fromEntries(Object.entries(start).map(([id, on]) => [id, typeof source[id] === 'boolean' ? source[id] : on])) as Record<FeatureId, boolean>;

/** A complete project from anything a file, link or old autosave holds. */
export function normalizeProject(raw: unknown): ProjectState {
  const source = isRecord(raw) ? raw : {};
  const part = (key: string): Record<string, unknown> => (isRecord(source[key]) ? (source[key] as Record<string, unknown>) : {});
  let project: ProjectState;
  try {
    project = projectFrom(part('origin') as unknown as ProjectOrigin);
  } catch {
    project = starterProject();
  }
  const subject = part('subject');
  if (typeof subject.id === 'string' && subjectKind(subject.id) !== null && subject.id !== project.subject.id) {
    setSubject(project, subject.id);
  }
  const { id: valleyId } = part('valley');
  if (VALLEYS.some(({ id }) => id === valleyId) && valleyId !== project.valley.id) {
    Object.assign(project, valleyParts(valleyId as string));
  }
  const { id: grassId } = part('grass');
  if (typeof grassId === 'string' && isGrassId(grassId)) {
    project.grass = grassState(grassId);
  }
  const view = part('view');
  const detail = part('detail');
  return {
    ...project,
    mode: oneOf(source.mode, LAB_MODES, project.mode),
    subject: numbers('subject', subject, project.subject),
    shape: numbers('shape', source.shape, project.shape),
    leafPalette: oneOf(source.leafPalette, ['own', ...(Object.keys(LAB_CONFIG.leafPalettes) as LeafPaletteId[])], project.leafPalette),
    grass: numbers('grass', source.grass, project.grass),
    plot: numbers('plot', source.plot, project.plot),
    grove: numbers('grove', source.grove, project.grove),
    valley: numbers('valley', source.valley, project.valley),
    land: numbers('land', source.land, project.land),
    planting: numbers('planting', source.planting, project.planting),
    surface: numbers('surface', source.surface, project.surface),
    detail: {
      ...numbers('detail', detail, project.detail),
      billboards: detail.billboards !== false,
      tint: flag(detail.tint),
      views: oneOf(detail.views, BILLBOARD_VIEWS, project.detail.views),
      texels: oneOf(detail.texels, BILLBOARD_TEXELS, project.detail.texels)
    },
    trial: { ...numbers('trial', source.trial, project.trial), layout: oneOf(part('trial').layout, TRIAL_LAYOUTS, project.trial.layout) },
    season: { ...numbers('season', source.season, project.season), name: oneOf(part('season').name, ['own', ...(Object.keys(SEASONS) as SeasonName[])], project.season.name) },
    wind: numbers('wind', source.wind, project.wind),
    light: { ...numbers('light', source.light, project.light), preset: oneOf(part('light').preset, Object.keys(LAB_CONFIG.lights) as LightId[], project.light.preset) },
    style: { ...numbers('style', source.style, project.style), id: oneOf(part('style').id, Object.keys(LAB_CONFIG.styles) as StyleId[], project.style.id) },
    leaf: numbers('leaf', source.leaf, project.leaf),
    water: numbers('water', source.water, project.water),
    floor: numbers('floor', source.floor, project.floor),
    features: switches(part('features'), project.features),
    view: {
      level: oneOf(view.level, VIEW_LEVELS, 'auto'),
      turntable: flag(view.turntable),
      wireframe: flag(view.wireframe),
      figure: flag(view.figure)
    },
    quality: oneOf(source.quality, ['auto', ...(Object.keys(LAB_CONFIG.quality) as QualityId[])], 'auto'),
    views: (Array.isArray(source.views) ? source.views : []).filter(isCameraView).slice(0, INTERFACE_CONFIG.limits.cameraViews)
  };
}

export { grassState, seasonState };
