import type { PlantMesh } from '../core/mesh';
import type { GeneratedTree, TreeRecipe } from '../trees/generateTree';
import type { ValleyRecipe } from '../valley/ValleyRecipe';
import type { ValleyMeshes } from './buildValley';

export interface VegetationJobs {
  readonly tree: { readonly recipe: TreeRecipe; readonly levels: readonly number[] };
  readonly plant: { readonly id: string; readonly levels: readonly number[] };
  readonly valley: { readonly recipe: ValleyRecipe };
}

export interface VegetationResults {
  readonly tree: GeneratedTree;
  readonly plant: readonly PlantMesh[];
  readonly valley: ValleyMeshes;
}

export type JobKind = keyof VegetationJobs;

export type VegetationRequest = { [Kind in JobKind]: { readonly id: number; readonly kind: Kind; readonly job: VegetationJobs[Kind] } }[JobKind];

export type VegetationReply =
  | { readonly id: number; readonly result: VegetationResults[JobKind] }
  | { readonly id: number; readonly error: string };
