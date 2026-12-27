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
  /** How far the top stands beside the foot, as a share of the height. */
  readonly lean: number;
  /** Slow curve of the trunk. */
  readonly sweep: number;
  /** Knees and kinks in the wood. */
  readonly gnarl: number;
  /** Bends of leaders and boughs, first one way and then back; 0 leaves them to `gnarl`. */
  readonly crook: number;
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
  /** Storeys the boughs gather in, with open air between; 0 spreads them evenly. */
  readonly tiers: number;
  /** Share of the sprays gathered in cushions on the boughs; the others stand along the twigs. */
  readonly massing: number;
  /** Half the width of a cushion against the crown's radius, and its height against its width. */
  readonly massSize: number;
  readonly massHeight: number;
  /** How dark cushions are at their rim and underside: 0 leaves them to the light of the crown. */
  readonly massShade: number;
  /** 0 lets twigs grow all round a bough, 1 lays them out flat. */
  readonly plates: number;
  /** Bare dead boughs left on the trunk below the crown. */
  readonly deadwood: number;
  /** Leafy climbers on the trunk: 0 none, 1 hides most of the bark. */
  readonly climbers: number;
  /** Thin vines that hang from the boughs, and the length of the longest as a share of the height. */
  readonly vines: number;
  readonly vineLength: number;
  /** Curtains of gray moss on the boughs, and the length of the longest as a share of the height. */
  readonly moss: number;
  readonly mossLength: number;
  /** Share of the boughs that carry pads of snow in winter, and how large those are. */
  readonly snowLoad: number;
  /** Ribs that run up the foot of the trunk; 0 leaves plain roots. */
  readonly flutes: number;
  /** How far the ribs stand out above the flare, in trunk radii. */
  readonly fluteDepth: number;
  /** How high the root flare climbs, against that of a common tree. */
  readonly flareHeight: number;
  /** Small caps that crowd round the foot of a fungus. */
  readonly young: number;
}

/** Parts most trees do without. A species names only those it has. */
export const PLAIN_SHAPE = { lean: 0, crook: 0, deadwood: 0, tiers: 0, plates: 0, climbers: 0, vines: 0, vineLength: 0.3, moss: 0, mossLength: 0.14, snowLoad: 0, massing: 0, massSize: 0.3, massHeight: 0.5, massShade: 0.6, flutes: 0, fluteDepth: 0.8, flareHeight: 1, young: 0 } as const satisfies Partial<TreeShape>;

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

export type SpeciesGroup = 'broadleaf' | 'conifer' | 'tropical' | 'dry' | 'shrub' | 'crystal';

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

/** A row of the catalogue, whose shape may leave out what `PLAIN_SHAPE` has. */
export type TreeSpeciesRow = Omit<TreeSpecies, 'shape'> & { readonly shape: Omit<TreeShape, keyof typeof PLAIN_SHAPE> & Partial<TreeShape> };
