import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';

/** How a plant answers the wind. */
export type PlantMotion = 'rigid' | 'fallen-leaf' | 'woody-shrub' | 'flexible-stem' | 'grass-tuft' | 'broadleaf' | 'fern-frond';

export type PlantKind = 'trunk' | 'understory' | 'smallPlant' | 'blossom' | 'broadleaf' | 'ice' | 'floor' | 'stone';

/** One row of the plant catalogue. */
export interface PlantDefinition {
  readonly id: string;
  /** Azgaar biome (0 to 12), or a biome of the world builder's own. */
  readonly biome: number;
  readonly kind: PlantKind;
  readonly motionProfile: PlantMotion;
  /** Metres. */
  readonly height: number;
  /** How often it is picked among the plants of its biome. */
  readonly weight: number;
  /** Lies along the slope instead of standing upright. */
  readonly conform: boolean;
  readonly barkProfile?: string;
  readonly ice?: boolean;
  /** Lies on the surface of still water. */
  readonly floats?: boolean;
  readonly build: (builder: OrganicMeshBuilder) => void;
}
