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
  /** How far height and colour change over patches of 5 to 15 m, some russet, some olive. */
  readonly patchwork: number;
  /** 0 lets grass grow everywhere, above that only islands of tall patches stay with free ground between. */
  readonly islands: number;
  /** Share of the distance grass is drawn at; low, sparse grass is lost long before. */
  readonly reach: number;
  /** Share of stems that carry a seed head, and how far they stand out. */
  readonly seedHeads: number;
  readonly seedHeight: number;
  /** Difference in brightness from blade to blade. */
  readonly variety: number;
  /** Brightness at the root. */
  readonly rootLight: number;
  /** Straw patches. */
  readonly dryPatches: number;
  /** Pieces a blade is bent from close to the viewer; far blades take fewer. */
  readonly joints: number;
  /** 0 lets blades face any way; at 1 a bent blade turns broadside and rolls over. */
  readonly roll: number;
  /** Waxy highlight of a blade. */
  readonly gloss: number;
  /** How strongly gusts comb the stand: lit crests and darker troughs that run over it, as far as it is seen. */
  readonly waves: number;
  /** Share of stems that carry a feathery plume above the blades. */
  readonly plumes: number;
  /** Metres from the foot of a plume to its longest thread's end. */
  readonly plumeLength: number;
  /** How wide the fan of threads opens, in radians. */
  readonly plumeWidth: number;
  /** How far the threads bow over, in radians. */
  readonly plumeDroop: number;
  /** 0 cuts threads sharply, 1 lets their hairs fade out. */
  readonly plumeSoftness: number;
  /** Fresh silver at 0, aged gold at 1. */
  readonly plumeTone: number;
  /** Share of stems that carry an ear of grain. */
  readonly ears: number;
  /** Metres from the foot of an ear to the ends of its awns. */
  readonly earLength: number;
  /** How far ripe ears hang over: 0 stands upright, 1 bends the heaviest right down. */
  readonly earNod: number;
  /** Strength of the awns, 0 for bare ears. */
  readonly awns: number;
}

export interface BladePalette {
  readonly base: string;
  readonly tip: string;
  readonly dry: string;
  /** Stems that carry plumes, and plumes when fresh and when aged. */
  readonly stem?: string;
  readonly plume?: string;
  readonly plumeAged?: string;
}

/** Colours of stems and plumes for a grass that names none. */
export const PLUME_COLORS = { stem: '#b8963e', plume: '#bfc1a4', plumeAged: '#c99a56' } as const;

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
