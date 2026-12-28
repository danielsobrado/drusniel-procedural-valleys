import { BILLBOARD_TEXELS, BILLBOARD_VIEWS, grassState, lightState, seasonState, startingPoint, styleState, type ProjectState, type TrialLayout } from '../app/ProjectState';
import { GRASSES } from '../blades/grasses';
import { INTERFACE_CONFIG, settingLabel, type InspectorTab } from '../config/interfaceConfig';
import { featureDefaults, FEATURE_TEXTS, LAB_CONFIG, rangeOf, type ControlRange, type LeafPaletteId, type LightId, type RangeSection, type StyleId } from '../config/labConfig';
import { AIR_FEATURES, LOOK_FEATURES, SAVING_FEATURES, type FeatureId } from '../library/three/features';
import type { SeasonName } from '../library/three/environment';

export type ControlValue = number | string | boolean;

export interface ControlOption {
  readonly id: string;
  readonly label: string;
  /** CSS colour or gradient shown beside the label. */
  readonly swatch?: string;
}

interface ControlBase<T extends ControlValue> {
  readonly id: string;
  readonly label: string;
  readonly read: (state: ProjectState) => T;
  readonly write: (draft: ProjectState, value: T) => void;
  /** Left alone by Randomise. */
  readonly fixed?: boolean;
}

export interface RangeControl extends ControlBase<number> {
  readonly type: 'range' | 'number';
  readonly range: ControlRange;
}

export interface ChoiceControl extends ControlBase<string> {
  readonly type: 'select' | 'chips' | 'swatches';
  readonly options: readonly ControlOption[];
}

export interface ToggleControl extends ControlBase<boolean> {
  readonly type: 'toggle';
  /** Longer explanation, shown on hover. */
  readonly hint?: string;
}

export type Control = RangeControl | ChoiceControl | ToggleControl;

export interface ControlGroup {
  readonly id: string;
  readonly tab: InspectorTab;
  readonly label: string;
  readonly note?: string;
  readonly controls: readonly Control[];
}

type NumberPart = { [key: string]: number };

function range(section: RangeSection, key: string, extra: Partial<Pick<RangeControl, 'fixed' | 'type'>> = {}): RangeControl {
  const part = (state: ProjectState): NumberPart => state[section] as unknown as NumberPart;
  return {
    id: `${section}.${key}`,
    type: 'range',
    label: settingLabel(section, key),
    range: rangeOf(section, key),
    read: (state) => part(state)[key],
    write: (draft, value) => {
      part(draft)[key] = value;
      if (section === 'season') {
        draft.season.name = 'own';
      }
    },
    ...extra
  };
}

const ranges = (section: RangeSection, keys: readonly string[], fixed = false): RangeControl[] =>
  keys.map((key) => range(section, key, fixed ? { fixed } : {}));

const gradient = (from: string, to: string): string => `linear-gradient(135deg, ${from}, ${to})`;

const LEAF_PALETTE: ChoiceControl = {
  id: 'leafPalette',
  type: 'swatches',
  label: 'Leaf colour',
  options: [
    { id: 'own', label: "Species' own", swatch: 'conic-gradient(#3f7a2c, #a5c94f, #e6c44e, #a2543c, #3f7a2c)' },
    ...Object.entries(LAB_CONFIG.leafPalettes).map(([id, { label, shade, light }]) => ({ id, label, swatch: gradient(shade, light) }))
  ],
  read: ({ leafPalette }) => leafPalette,
  write: (draft, value) => {
    draft.leafPalette = value as LeafPaletteId | 'own';
  }
};

const GRASS: ChoiceControl = {
  id: 'grass.id',
  type: 'swatches',
  label: 'Kind of grass',
  options: GRASSES.map(({ id, label, palette }) => ({ id, label, swatch: gradient(palette.base, palette.tip) })),
  read: ({ grass }) => grass.id,
  write: (draft, value) => {
    draft.grass = grassState(value);
    if (draft.subject.kind === 'grass') {
      draft.subject.id = value;
    }
  }
};

const SEASON: ChoiceControl = {
  id: 'season.name',
  type: 'chips',
  label: 'Season',
  options: Object.entries(INTERFACE_CONFIG.seasons).map(([id, label]) => ({ id, label })),
  read: ({ season }) => season.name,
  write: (draft, value) => {
    draft.season = seasonState(value as SeasonName);
  }
};

const LIGHT: ChoiceControl = {
  id: 'light.preset',
  type: 'swatches',
  label: 'Time of day',
  options: Object.entries(LAB_CONFIG.lights).map(([id, { label, zenith, horizon }]) => ({ id, label, swatch: `linear-gradient(${zenith}, ${horizon})` })),
  read: ({ light }) => light.preset,
  write: (draft, value) => {
    draft.light = lightState(value as LightId);
  }
};

const STYLE: ChoiceControl = {
  id: 'style.id',
  type: 'chips',
  label: 'Style',
  options: Object.entries(LAB_CONFIG.styles).map(([id, { label }]) => ({ id, label })),
  read: ({ style }) => style.id,
  write: (draft, value) => {
    draft.style = styleState(value as StyleId);
  }
};

const LEVEL: ChoiceControl = {
  id: 'view.level',
  type: 'chips',
  label: 'Level of detail',
  fixed: true,
  options: [
    { id: 'auto', label: 'By distance' },
    ...INTERFACE_CONFIG.levels.map((label, index) => ({ id: String(index), label }))
  ],
  read: ({ view }) => view.level,
  write: (draft, value) => {
    draft.view.level = value as ProjectState['view']['level'];
  }
};

const QUALITY: ChoiceControl = {
  id: 'quality',
  type: 'chips',
  label: 'Quality',
  fixed: true,
  options: [{ id: 'auto', label: 'Automatic' }, ...Object.entries(LAB_CONFIG.quality).map(([id, { label }]) => ({ id, label }))],
  read: ({ quality }) => quality,
  write: (draft, value) => {
    draft.quality = value as ProjectState['quality'];
  }
};

const LAYOUT: ChoiceControl = {
  id: 'trial.layout',
  type: 'chips',
  label: 'Set out',
  fixed: true,
  options: [
    { id: 'levels', label: 'Each level' },
    { id: 'distance', label: 'Pairs by distance' },
    { id: 'forest', label: 'Forest' }
  ],
  read: ({ trial }) => trial.layout,
  write: (draft, value) => {
    draft.trial.layout = value as TrialLayout;
  }
};

const pictureChoice = <Key extends 'views' | 'texels'>(key: Key, label: string, ids: readonly ProjectState['detail'][Key][], name: (id: string) => string): ChoiceControl => ({
  id: `detail.${key}`,
  type: 'chips',
  label,
  fixed: true,
  options: ids.map((id) => ({ id, label: name(id) })),
  read: ({ detail }) => detail[key],
  write: (draft, value) => {
    draft.detail[key] = value as ProjectState['detail'][Key];
  }
});

const detailToggle = (key: 'billboards' | 'tint', label: string): ToggleControl => ({
  id: `detail.${key}`,
  type: 'toggle',
  label,
  fixed: true,
  read: ({ detail }) => detail[key],
  write: (draft, value) => {
    draft.detail[key] = value;
  }
});

const viewToggle = (key: 'figure' | 'wireframe' | 'turntable', label: string): ToggleControl => ({
  id: `view.${key}`,
  type: 'toggle',
  label,
  fixed: true,
  read: ({ view }) => view[key],
  write: (draft, value) => {
    draft.view[key] = value;
  }
});

const seedOf = (section: RangeSection): RangeControl => range(section, 'seed', { type: 'number' });

const TREE_GROUPS: readonly ControlGroup[] = [
  { id: 'individual', tab: 'plant', label: 'This tree', controls: [seedOf('subject'), range('subject', 'age')] },
  { id: 'trunk', tab: 'plant', label: 'Trunk', controls: ranges('shape', ['height', 'trunkRadius', 'flare', 'flareHeight', 'flutes', 'fluteDepth', 'stems', 'young', 'lean', 'sweep', 'gnarl', 'crook', 'forks', 'forkHeight']) },
  { id: 'crown', tab: 'plant', label: 'Crown', controls: ranges('shape', ['crownBase', 'crownWidth', 'lopsided', 'tiers', 'plates']) },
  { id: 'branches', tab: 'plant', label: 'Branches', controls: ranges('shape', ['branches', 'branchAngle', 'topAngle', 'rise', 'twigs', 'twigLength', 'weep', 'deadwood']) },
  { id: 'climbers', tab: 'plant', label: 'Climbers and moss', controls: ranges('shape', ['climbers', 'vines', 'vineLength', 'moss', 'mossLength', 'snowLoad']) },
  { id: 'sprays', tab: 'leaves', label: 'Leaf sprays', controls: ranges('shape', ['leafDensity', 'leafSize', 'leafTurn', 'leafDroop', 'massing', 'massSize', 'massHeight', 'massShade']) },
  { id: 'colour', tab: 'leaves', label: 'Leaf colour', controls: [LEAF_PALETTE] }
];

const LEAF_LIGHT: ControlGroup = {
  id: 'leaf-light',
  tab: 'leaves',
  label: 'Light on leaves',
  note: 'Trees, plants and grass share this light.',
  controls: ranges('leaf', ['transmission', 'wrap', 'occlusion', 'wet', 'flecks', 'canopy', 'glow', 'gills', 'pools'], true)
};

const COMMON: readonly ControlGroup[] = [
  { id: 'grass-kind', tab: 'grass', label: 'Kind', controls: [GRASS] },
  { id: 'stand', tab: 'grass', label: 'Stand', controls: ranges('grass', ['shortHeight', 'tallHeight', 'density', 'patchMeters', 'patchwork', 'islands', 'dryPatches', 'reach']) },
  { id: 'blade', tab: 'grass', label: 'Blade', controls: ranges('grass', ['width', 'bend', 'twist', 'joints', 'roll', 'gloss', 'waves', 'variety', 'rootLight']) },
  { id: 'tufts', tab: 'grass', label: 'Tufts and seed heads', controls: ranges('grass', ['tufts', 'lean', 'splay', 'mounds', 'gaps', 'seedHeads', 'seedHeight']) },
  { id: 'plumes', tab: 'grass', label: 'Plumes', controls: ranges('grass', ['plumes', 'plumeLength', 'plumeWidth', 'plumeDroop', 'plumeSoftness', 'plumeTone']) },
  { id: 'ears', tab: 'grass', label: 'Ears of grain', controls: ranges('grass', ['ears', 'earLength', 'earNod', 'awns']) },
  { id: 'season', tab: 'season', label: 'Season', controls: [SEASON, ...ranges('season', ['autumn', 'bare', 'spring', 'dry', 'snow', 'snowClumps'])] },
  { id: 'wind', tab: 'season', label: 'Wind', controls: ranges('wind', ['strength', 'gusts', 'speed', 'bearing']) },
  { id: 'sky', tab: 'light', label: 'Time of day', controls: [LIGHT] },
  { id: 'sun', tab: 'light', label: 'Sun', controls: ranges('light', ['azimuth', 'elevation', 'intensity']) },
  { id: 'air', tab: 'light', label: 'Sky and air', controls: ranges('light', ['fill', 'clouds', 'cumulus', 'cloudShade', 'spores', 'glints', 'stars', 'aurora', 'ribbon', 'haze', 'glow', 'rays', 'shafts', 'blur', 'exposure']) },
  { id: 'style', tab: 'light', label: 'Picture style', controls: [STYLE, ...ranges('style', ['saturation', 'contrast', 'tint', 'steps', 'lift', 'haze'])] }
];

const FLOOR: ControlGroup = { id: 'floor', tab: 'scene', label: 'Forest floor', controls: ranges('floor', ['litter', 'moss', 'relief', 'crumbs'], true) };

const GROVE: ControlGroup = {
  id: 'grove',
  tab: 'scene',
  label: 'Grove',
  controls: [seedOf('grove'), ...ranges('grove', ['treeDensity', 'groves', 'shrubDensity', 'understoryDensity', 'relief'])]
};

const PLOT: ControlGroup = { id: 'plot', tab: 'scene', label: 'Ground', controls: ranges('plot', ['relief', 'floorWidth', 'roughness']) };

const VALLEY: readonly ControlGroup[] = [
  { id: 'land', tab: 'scene', label: 'Land', controls: [seedOf('valley'), range('land', 'length', { fixed: true }), ...ranges('land', ['relief', 'floorWidth', 'meander', 'roughness', 'stream', 'streamDepth', 'drifts', 'crags', 'roof', 'sea', 'peaks', 'shore', 'bluff', 'headland', 'headlandWidth', 'headlandFrom', 'headlandTo', 'headlandReach', 'rocks', 'step', 'stepAt'])] },
  { id: 'water', tab: 'scene', label: 'Water', controls: ranges('water', ['margin', 'ripples', 'mirror', 'woods', 'murk', 'duckweed', 'ice', 'swell', 'breakers', 'foam', 'spray'], true) },
  { id: 'planting', tab: 'scene', label: 'Planting', controls: ranges('planting', ['treeDensity', 'groves', 'clearing', 'shrubDensity', 'understoryDensity', 'grassCover', 'gathered', 'swept', 'sweptTo', 'backdrop', 'stoneDensity']) },
  { id: 'surface', tab: 'scene', label: 'Path and crust', controls: ranges('surface', ['pathWidth', 'pathWear', 'pathDepth', 'pathRidge', 'pathLoose', 'pathPuddles', 'crust', 'crustPlate', 'fields']) }
];

const VIEW: ControlGroup = {
  id: 'view',
  tab: 'scene',
  label: 'View',
  controls: [QUALITY, LEVEL, viewToggle('figure', 'Person for scale'), viewToggle('turntable', 'Turntable'), viewToggle('wireframe', 'Wireframe')]
};

const DETAIL: ControlGroup = {
  id: 'detail',
  tab: 'scene',
  label: 'Detail and billboards',
  controls: [
    detailToggle('tint', 'Colour by level'),
    ...ranges('detail', ['reach', 'blend'], true),
    detailToggle('billboards', 'Billboards for far trees'),
    ...ranges('detail', ['billboardFrom'], true),
    pictureChoice('views', 'Views of a tree', BILLBOARD_VIEWS, (id) => String(Number(id) ** 2)),
    pictureChoice('texels', 'Pixels of a view', BILLBOARD_TEXELS, (id) => (id === 'auto' ? 'By quality' : id))
  ]
};

const featureToggle = (id: FeatureId): ToggleControl => ({
  id: `features.${id}`,
  type: 'toggle',
  label: FEATURE_TEXTS[id].label,
  hint: FEATURE_TEXTS[id].note,
  fixed: true,
  read: ({ features }) => features[id],
  write: (draft, value) => {
    draft.features[id] = value;
  }
});

/** All switches of a group at once. */
const featureSet = (id: string, ids: readonly FeatureId[]): ChoiceControl => ({
  id: `features.${id}`,
  type: 'chips',
  label: 'All of them',
  fixed: true,
  options: [
    { id: 'configured', label: 'As configured' },
    { id: 'on', label: 'On' },
    { id: 'off', label: 'Off' }
  ],
  read: ({ features }) => {
    const start = featureDefaults();
    return ids.every((one) => features[one] === start[one]) ? 'configured' : ids.every((one) => features[one]) ? 'on' : ids.every((one) => !features[one]) ? 'off' : 'own';
  },
  write: (draft, value) => {
    const start = featureDefaults();
    ids.forEach((one) => (draft.features[one] = value === 'configured' ? start[one] : value === 'on'));
  }
});

const LIGHT_FEATURES: readonly FeatureId[] = [...AIR_FEATURES, ...LOOK_FEATURES];

const LOOKS: ControlGroup = {
  id: 'looks',
  tab: 'light',
  label: 'Light and crown features',
  note: 'From the world builder. One that is off is not compiled in, so its cost goes too.',
  controls: [featureSet('looks', LIGHT_FEATURES), ...LIGHT_FEATURES.map(featureToggle)]
};

const SAVINGS: ControlGroup = {
  id: 'savings',
  tab: 'scene',
  label: 'Performance features',
  note: 'Billboards and the fade between levels are under Detail. The gauge button measures what each switch costs or saves.',
  controls: [featureSet('savings', SAVING_FEATURES), ...SAVING_FEATURES.map(featureToggle)]
};

const trialGroup = ({ trial }: ProjectState): ControlGroup => ({
  id: 'trial',
  tab: 'scene',
  label: 'Lab',
  note: 'Compare how each level looks and what it costs. The picture keeps its resolution here, so frame times can be compared.',
  controls: [LAYOUT, ...(trial.layout === 'forest' ? ranges('trial', ['count', 'spacing'], true) : [])]
});

const isValley = ({ mode }: ProjectState): boolean => mode === 'valley' || mode === 'walk';

/** Every group that applies to what is on stage, in display order. */
export function controlGroups(state: ProjectState): readonly ControlGroup[] {
  const plant: ControlGroup = {
    id: 'individual',
    tab: 'plant',
    label: 'This plant',
    note: state.subject.kind === 'grass' ? 'Its settings are in the Grass tab.' : 'Understory plants keep the shape of their catalogue. Season, wind and light still act on them.',
    controls: []
  };
  const own = isValley(state)
    ? [{ ...TREE_GROUPS[0], note: 'The valley grows its own mix. This tree is on stage in Plant and Grove.' }, ...TREE_GROUPS.slice(1)]
    : state.subject.kind === 'tree'
      ? TREE_GROUPS
      : [plant];
  const shown = isValley(state) && state.subject.kind !== 'tree' ? [plant] : own;
  return [...shown, LEAF_LIGHT, ...COMMON, LOOKS, ...(isValley(state) ? VALLEY : state.mode === 'grove' ? [GROVE] : state.mode === 'lab' ? [trialGroup(state)] : state.subject.kind === 'grass' ? [PLOT] : []), FLOOR, SAVINGS, DETAIL, VIEW];
}

export const isChanged = (state: ProjectState, control: Control): boolean => control.read(state) !== control.read(startingPoint(state));

export const isGroupChanged = (state: ProjectState, { controls }: ControlGroup): boolean => controls.some((control) => isChanged(state, control));
