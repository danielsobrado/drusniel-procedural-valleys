import type { SkyColors } from '../engine/SkyDome';
import type { GovernorSettings } from '../engine/FrameGovernor';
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
  readonly fillPower: number;
  readonly exposure: number;
  readonly azimuth: number;
  readonly elevation: number;
  readonly haze: number;
  readonly clouds: number;
}

export interface QualityLevel {
  readonly label: string;
  readonly pixelRatio: number;
  /** How far tree and plant details reach. */
  readonly detail: number;
  readonly grassNear: number;
  readonly grassFar: number;
  readonly grassDensity: number;
  readonly shadowTexels: number;
  /** Frames that share one shadow map. */
  readonly shadowEvery: number;
  /** Pixels along one side of each view of a billboard. */
  readonly billboardTexels: number;
}

export const RANGE_SECTIONS = ['subject', 'shape', 'grass', 'grove', 'valley', 'land', 'planting', 'detail', 'trial', 'season', 'wind', 'light', 'leaf'] as const;
export type RangeSection = (typeof RANGE_SECTIONS)[number];

type Data = typeof data;
export type LightId = keyof Data['lights'];
export type QualityId = keyof Data['quality'];
export type LeafPaletteId = keyof Data['leafPalettes'];

interface LabConfig extends Record<RangeSection, Readonly<Record<string, ControlRange>>> {
  readonly app: Data['app'];
  readonly lights: Readonly<Record<LightId, LightTone>>;
  readonly quality: Readonly<Record<QualityId, QualityLevel>>;
  readonly leafPalettes: Data['leafPalettes'];
  readonly governor: GovernorSettings;
}

export const LAB_CONFIG: LabConfig = data;

export const rangeOf = (section: RangeSection, key: string): ControlRange => LAB_CONFIG[section][key];

export function snapToRange(value: number, { min, max, step }: ControlRange): number {
  const snapped = min + Math.round((value - min) / step) * step;
  return Number(Math.min(max, Math.max(min, snapped)).toFixed(6));
}

export function formatValue(value: number, { step }: ControlRange): string {
  const decimals = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step) - 1e-9));
  return value.toFixed(decimals);
}
