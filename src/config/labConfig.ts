import type { SkyColors } from '../engine/SkyDome';
import type { GovernorSettings } from '../engine/FrameGovernor';
import type { AirFeature, FeatureChoice, FeatureId, LookFeature, SavingFeature } from '../library/three/features';
import type { PictureStyle } from '../library/three/air/pictureStyle';
import data from './lab.generated.json';

export interface ControlRange {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly default: number;
}

export interface LightTone extends SkyColors {
  readonly label: string;
  readonly sun: string;
  readonly sunPower: number;
  readonly bounce: string;
  /** Colour of the haze; the horizon's when left out. */
  readonly air?: string;
  readonly fillPower: number;
  readonly exposure: number;
  readonly azimuth: number;
  readonly elevation: number;
  readonly haze: number;
  readonly clouds: number;
  /** Glow round a low sun, and light through the wood; the sliders' own defaults when left out. */
  readonly sunGlow?: number;
  readonly rays?: number;
}

export interface QualityLevel {
  readonly label: string;
  readonly pixelRatio: number;
  /** How far tree and plant details reach. */
  readonly detail: number;
  readonly grassNear: number;
  readonly grassFar: number;
  readonly grassDensity: number;
  /** Most joints a blade may have. */
  readonly grassJoints: number;
  readonly shadowTexels: number;
  /** Frames that share one shadow map. */
  readonly shadowEvery: number;
  /** Pixels along one side of each view of a billboard. */
  readonly billboardTexels: number;
}

export const RANGE_SECTIONS = ['subject', 'shape', 'grass', 'plot', 'grove', 'valley', 'land', 'planting', 'surface', 'detail', 'trial', 'season', 'wind', 'light', 'style', 'leaf', 'water', 'floor'] as const;
export type RangeSection = (typeof RANGE_SECTIONS)[number];

type Data = typeof data;

export interface FeatureText {
  /** Whether a new project starts with it. */
  readonly on: boolean;
  readonly label: string;
  readonly note: string;
}
export type LightId = keyof Data['lights'];
export type QualityId = keyof Data['quality'];
export type StyleId = keyof Data['styles'];
export type LeafPaletteId = keyof Data['leafPalettes'];

interface LabConfig extends Record<RangeSection, Readonly<Record<string, ControlRange>>> {
  readonly app: Data['app'];
  readonly lights: Readonly<Record<LightId, LightTone>>;
  readonly styles: Readonly<Record<StyleId, PictureStyle & { readonly label: string }>>;
  readonly quality: Readonly<Record<QualityId, QualityLevel>>;
  readonly leafPalettes: Data['leafPalettes'];
  readonly governor: GovernorSettings;
  readonly growth: { readonly workers: number; readonly cacheMegabytes: number };
  readonly costTrial: { readonly frames: number; readonly rounds: number };
  readonly features: { readonly looks: Readonly<Record<LookFeature, FeatureText>>; readonly air: Readonly<Record<AirFeature, FeatureText>>; readonly savings: Readonly<Record<SavingFeature, FeatureText>> };
}

export const LAB_CONFIG: LabConfig = data;

export const FEATURE_TEXTS: Readonly<Record<FeatureId, FeatureText>> = { ...LAB_CONFIG.features.looks, ...LAB_CONFIG.features.air, ...LAB_CONFIG.features.savings };

/** What `config/lab.yaml` switches on. */
export const featureDefaults = (): FeatureChoice => Object.fromEntries(Object.entries(FEATURE_TEXTS).map(([id, { on }]) => [id, on])) as unknown as FeatureChoice;

export const rangeOf = (section: RangeSection, key: string): ControlRange => LAB_CONFIG[section][key];

export function snapToRange(value: number, { min, max, step }: ControlRange): number {
  const snapped = min + Math.round((value - min) / step) * step;
  return Number(Math.min(max, Math.max(min, snapped)).toFixed(6));
}

export function formatValue(value: number, { step }: ControlRange): string {
  const decimals = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step) - 1e-9));
  return value.toFixed(decimals);
}
