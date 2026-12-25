/** Outline of a grass blade. */
export const BLADE_SHAPES = ['slender', 'reed', 'broadleaf', 'lance', 'strap'] as const;
export type BladeShape = (typeof BLADE_SHAPES)[number];

/** The numbers that shape a stand of grass. Lengths are metres, the rest shares. */
export interface BladeSettings {
  /** Height of the shortest and tallest patches. */
  readonly shortHeight: number;
  readonly tallHeight: number;
  readonly width: number;
  /** Stems on a square metre close to the viewer. */
  readonly density: number;
  /** Size of the swells where the grass grows tall. */
  readonly patchMeters: number;
  /** Resting bend of a blade. */
  readonly bend: number;
  /** How far blades of one tuft spread apart. */
  readonly splay: number;
  readonly twist: number;
  /** How strongly stems gather into tufts, and lean together in them. */
  readonly tufts: number;
  readonly lean: number;
  /** Taller crowns in the middle of a tuft. */
  readonly mounds: number;
  /** Bare ground between tufts of short grass. */
  readonly gaps: number;
  /** Share of stems that carry a seed head, and how far they stand out. */
  readonly seedHeads: number;
  readonly seedHeight: number;
  /** Difference in brightness from blade to blade. */
  readonly variety: number;
  /** Brightness at the root. */
  readonly rootLight: number;
  /** Straw patches. */
  readonly dryPatches: number;
}

export interface BladePalette {
  readonly base: string;
  readonly tip: string;
  readonly dry: string;
}

/** One kind of grassland. */
export interface GrassDefinition {
  readonly id: string;
  readonly label: string;
  /** Azgaar biome. */
  readonly biome: number;
  readonly shape: BladeShape;
  readonly palette: BladePalette;
  readonly settings: BladeSettings;
}
