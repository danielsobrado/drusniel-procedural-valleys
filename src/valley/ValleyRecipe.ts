import type { TreeShape } from '../trees/TreeShape';

/** Where a plant likes to stand. `water` is the bank, `mire` the shallow water itself, `verge` the side of a path and the foot of a tree. */
export type Habitat = 'shade' | 'light' | 'water' | 'mire' | 'verge' | 'edge' | 'any';

/** A share of a mix, e.g. three oaks to one birch. */
export interface TreeShare {
  readonly species: string;
  readonly weight: number;
  /** Size of a typical tree; single ones differ round it. */
  readonly scale?: number;
  readonly habitat?: Habitat;
  /** Changes to the species' own shape. */
  readonly shape?: Partial<TreeShape>;
  readonly age?: number;
}

export interface PlantShare {
  readonly id: string;
  readonly weight: number;
  readonly habitat?: Habitat;
  readonly scale?: number;
}

/** Numbers of the land. Lengths are metres, the rest shares. */
export interface ValleyLand {
  /** Width of the ground, across the valley. */
  readonly size: number;
  /** Length of the ground along the valley; as long as it is wide by default. Rounded to whole tiles of ground. */
  readonly length?: number;
  /** Height of the valley sides. */
  readonly relief: number;
  /** Width of the level floor. */
  readonly floorWidth: number;
  /** How far the valley winds from side to side. */
  readonly meander: number;
  /** Small hills and hollows. */
  readonly roughness: number;
  /** Width of the stream, 0 for none. */
  readonly stream: number;
  readonly streamDepth: number;
  /** Metres that snow or sand is blown up into long mounds, and against trunks; none by default. */
  readonly drifts?: number;
  /** How far frost has broken the sides into ribs, ledges and bare rock, 0..1; none by default. */
  readonly crags?: number;
  /** Height of the rock over a cavern, 0 for the open sky. */
  readonly roof?: number;
  /** Width of the sea at the far end of the valley, 0 for none: tens of metres make an inlet, more than the land is wide an open coast. */
  readonly sea?: number;
  /** Height of the mountains on its far side; none by default. */
  readonly peaks?: number;
  /** z of its shore. */
  readonly shore?: number;
  /** Metres the land climbs behind the shore. */
  readonly bluff?: number;
  /** Height of a rocky headland that runs from the shore out into the sea, 0 for none. */
  readonly headland?: number;
  readonly headlandWidth?: number;
  /** x of its root at the shore and of its point, and metres the point lies out at sea. */
  readonly headlandFrom?: number;
  readonly headlandTo?: number;
  readonly headlandReach?: number;
  /** Blocks of rock that lie along the shore, 0..1; none by default. */
  readonly rocks?: number;
  /** Metres the land steps up across the valley, 0 for none, and z of the foot of that step. */
  readonly step?: number;
  readonly stepAt?: number;
}

export interface ValleyPlanting {
  /** Trees on 1000 square metres of the densest wood. */
  readonly treeDensity: number;
  /** 0 spreads trees evenly, 1 gathers them in groves with open ground between. */
  readonly groves: number;
  /** Open ground kept along the middle of the valley. */
  readonly clearing: number;
  /** Young trees and shrubs for each tree. */
  readonly shrubDensity: number;
  /** Understory plants on 100 square metres. */
  readonly understoryDensity: number;
  readonly grassCover: number;
  /** Woods on the hills round the valley, against those in it; none by default. */
  readonly backdrop?: number;
  /** Groups of stones on 1000 square metres; none by default. */
  readonly stoneDensity?: number;
  /** 0 lets grass grow anywhere, 1 only beside the path and round trunks. */
  readonly gathered?: number;
  /** How far trees and shrubs lean the same way: metres sideways for each metre up; none by default. */
  readonly swept?: number;
  /** Degrees they lean towards, from east round to south as the wind has it. */
  readonly sweptTo?: number;
}

/** A plant set by hand. It takes its place before the others find theirs. */
export interface PlacedPlant {
  readonly kind: 'tree' | 'shrub' | 'plant';
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly size?: number;
  /** Radians. */
  readonly turn?: number;
  readonly variant?: number;
}

/** A trodden way along the valley: in its middle, or beside the stream. */
export interface ValleyPath {
  /** Metres. */
  readonly width: number;
  readonly color: string;
  /** 0 is a trace in the grass, 1 bare earth that sheds grass and snow. */
  readonly wear: number;
  /** Metres it lies below its banks; level with them when left out. */
  readonly depth?: number;
  /** How much of its middle stays unworn between two ruts, 0..1. */
  readonly ridge?: number;
  /** Stones, clods and straw that lie on it, 0..1; none when left out. */
  readonly loose?: number;
  /** Rain that stands in its hollows and beside it, 0..1; none when left out. */
  readonly puddles?: number;
}

/** Ground broken into plates. */
export interface CrackedCrust {
  /** 0 is whole ground, 1 plates with deep gaps that stand at different tilts. */
  readonly amount: number;
  /** Metres across a plate. */
  readonly plate: number;
}

export interface ValleyRecipe {
  readonly seed: number;
  readonly land: ValleyLand;
  readonly planting: ValleyPlanting;
  readonly trees: readonly TreeShare[];
  readonly shrubs: readonly TreeShare[];
  readonly understory: readonly PlantShare[];
  /** Stones, by their ids in the plant catalogue. */
  readonly stones?: readonly PlantShare[];
  readonly placed?: readonly PlacedPlant[];
  readonly path?: ValleyPath;
  readonly crust?: CrackedCrust;
  /** Metres across the fields that lie on the hills round the valley; plain land when left out. */
  readonly fields?: number;
  readonly grass: string;
  /** Soil in the open and in the shade, and the colour of wet banks. */
  readonly soil: { readonly open: string; readonly shade: string; readonly bank: string };
}

/** Numbers per placed plant: x, y, z, turn, size, phase, tint, and lean along x and z. */
export const PLACEMENT_STRIDE = 9;

/** All plants of one kind and shape. */
export interface Placements {
  readonly kind: 'tree' | 'shrub' | 'plant';
  readonly id: string;
  /** Which of the kind's shapes, for trees and shrubs. */
  readonly variant: number;
  readonly items: Float32Array;
}
