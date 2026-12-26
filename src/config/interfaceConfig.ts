import data from './interface.generated.json';
import type { RangeSection } from './labConfig';
import presets from './presets.generated.json';

export type InspectorTab = 'plant' | 'leaves' | 'grass' | 'season' | 'light' | 'scene';

interface InterfaceConfig {
  readonly starter: string;
  readonly limits: { readonly snapshotLongEdge: number; readonly shareLink: number; readonly cameraViews: number; readonly randomSpread: number };
  readonly tabs: readonly { readonly id: InspectorTab; readonly label: string }[];
  readonly labels: Readonly<Record<string, Readonly<Record<string, string>>>>;
  readonly levels: readonly string[];
  readonly seasons: Readonly<Record<string, string>>;
  readonly groups: Readonly<Record<string, string>>;
  readonly understory: readonly { readonly label: string; readonly starts: readonly string[] }[];
  readonly help: readonly { readonly title: string; readonly rows: readonly (readonly string[])[] }[];
}

export const INTERFACE_CONFIG = data as unknown as InterfaceConfig;

export interface LabPreset {
  readonly id: string;
  readonly label: string;
  readonly note: string;
  readonly tags: readonly string[];
  /** A tree, an understory plant or a grass. */
  readonly subject: string;
  readonly mode?: string;
  /** What the Lab mode sets out. */
  readonly layout?: string;
  readonly seed?: number;
  readonly age?: number;
  readonly shape?: Readonly<Record<string, number>>;
  readonly leaves?: string;
  readonly grass?: string;
  readonly season?: string;
  readonly light?: string;
  readonly wind?: number;
  readonly haze?: number;
  /** Values of single settings, by section. */
  readonly set?: Readonly<Partial<Record<RangeSection, Readonly<Record<string, number>>>>>;
  /** Where the camera starts; heights count from the ground. */
  readonly view?: { readonly position: readonly number[]; readonly target: readonly number[] };
}

export const LAB_PRESETS = presets.presets as readonly LabPreset[];

export function humanise(key: string): string {
  const words = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const settingLabel = (section: string, key: string): string => INTERFACE_CONFIG.labels[section]?.[key] ?? humanise(key);
