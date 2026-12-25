import type { LeafKind } from '../surfaces/leaves';

/** Outline of a crown from its lowest branch to its top. */
export type CrownForm = 'round' | 'oval' | 'cone' | 'column' | 'umbrella' | 'vase' | 'dome' | 'tiered';

/** The numbers that shape a tree. Lengths are metres, angles degrees, the rest shares. */
export interface TreeShape {
  readonly height: number;
  /** Trunk radius at the foot, before the root flare. */
  readonly trunkRadius: number;
  /** How far roots spread from the trunk, in trunk radii. */
  readonly flare: number;
  /** Trunks from one stool. */
  readonly stems: number;
  /** Slow curve of the trunk. */
  readonly sweep: number;
  /** Knees and kinks in the wood. */
  readonly gnarl: number;
  /** Share of the height where the trunk divides, and into how many. 1 keeps one leader. */
  readonly forks: number;
  readonly forkHeight: number;
  /** Share of the height that stays bare. */
  readonly crownBase: number;
  /** Greatest crown radius, as a share of the height. */
  readonly crownWidth: number;
  /** How much one side outgrows the other. */
  readonly lopsided: number;
  readonly branches: number;
  /** Angle from the trunk of the lowest and the highest branches. */
  readonly branchAngle: number;
  readonly topAngle: number;
  /** Above 0 branches turn up towards the light, below 0 they hang. */
  readonly rise: number;
  readonly twigs: number;
  readonly twigLength: number;
  /** Length of the shoots that hang straight down, as a share of the height. */
  readonly weep: number;
  /** Sprays per metre of twig. */
  readonly leafDensity: number;
  /** Metres from foot to tip of a spray. */
  readonly leafSize: number;
  /** 0 lies flat like spruce, 1 turns every way. */
  readonly leafTurn: number;
  readonly leafDroop: number;
}

export type NumericShapeKey = keyof TreeShape;

export interface TreePalette {
  /** Leaves in shade and in light, as `#rrggbb`. */
  readonly shade: string;
  readonly light: string;
  /** Autumn colours; an evergreen has none. */
  readonly autumn?: readonly [string, string];
  /** Tint laid over the bark's own colours. */
  readonly bark: string;
}

export type SpeciesGroup = 'broadleaf' | 'conifer' | 'tropical' | 'dry' | 'shrub';

export interface TreeSpecies {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly group: SpeciesGroup;
  readonly form: CrownForm;
  readonly leaf: LeafKind;
  readonly bark: string;
  /** Fronds from one bud instead of branches. */
  readonly palm?: boolean;
  /** Branches in whorls, as conifers grow them. */
  readonly whorl?: number;
  readonly palette: TreePalette;
  readonly shape: TreeShape;
}
