import data from '../../../config/lights.generated.json';
import type { SkyColors } from './SkyDome';

/** Colours and strengths of sun, sky and air at one time of day. */
export interface LightTone extends SkyColors {
  readonly label: string;
  readonly sun: string;
  readonly sunPower: number;
  readonly bounce: string;
  /** Light of the sky on the land; mixed from the sky's colours when left out. */
  readonly ambient?: string;
  /** Colour of the haze; mixed from the sky when left out. */
  readonly air?: string;
  /** 0 leaves the first metres clear and far ridges standing in the haze; 1 is fog of one colour from the eye on. */
  readonly fog?: number;
  /** Metres of a step in which haze thickens; even without. */
  readonly layers?: number;
  readonly fillPower: number;
  readonly exposure: number;
  /** Degrees round from +z, and above the horizon. */
  readonly azimuth: number;
  readonly elevation: number;
  readonly haze: number;
  readonly clouds: number;
  /** Northern lights and stars; none when left out. */
  readonly aurora?: number;
  /** 0 folds them in many curtains, 1 gathers them in one curling ribbon. */
  readonly ribbon?: number;
  readonly stars?: number;
  /** Heaped clouds, and how much of the sun their shadows take from the land. */
  readonly cumulus?: number;
  readonly cloudShade?: number;
  /** Motes that drift in the air. */
  readonly spores?: number;
  /** Small lights on the roof of a cavern. */
  readonly glints?: number;
  /** 0 for a light too faint to throw shadows. */
  readonly shadows?: number;
}

/** The lights scenes name in `ValleyLight.preset`. */
export const LIGHTS: Readonly<Record<string, LightTone>> = data;

export function findLight(id: string): LightTone {
  const found = LIGHTS[id];
  if (found === undefined) {
    throw new Error(`There is no light called "${id}".`);
  }
  return found;
}
