import type { PlantMesh } from '../core/mesh';
import type { GeneratedTree, TreeRecipe } from '../trees/generateTree';
import type { GeneratedValley } from '../valley/generateValley';
import type { ValleyRecipe } from '../valley/ValleyRecipe';

/** What one worker grows in one go. A valley is its land and every plant that stands in it. */
export interface VegetationJobs {
  readonly tree: { readonly recipe: TreeRecipe; readonly levels: readonly number[] };
  readonly plant: { readonly id: string; readonly levels: readonly number[] };
  readonly land: { readonly recipe: ValleyRecipe };
}

export interface VegetationResults {
  readonly tree: GeneratedTree;
  readonly plant: readonly PlantMesh[];
  readonly land: GeneratedValley;
}

export type JobKind = keyof VegetationJobs;

export type VegetationRequest = {
  [Kind in JobKind]: {
    readonly id: number;
    readonly kind: Kind;
    readonly job: VegetationJobs[Kind];
    /** Bytes the worker may keep in the browser for the next time; 0 keeps nothing. */
    readonly cacheBytes: number;
  };
}[JobKind];

export type VegetationReply =
  | { readonly id: number; readonly result: VegetationResults[JobKind] }
  | { readonly id: number; readonly error: string };
