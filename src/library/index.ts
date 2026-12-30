export { BLADE_SHAPES, type BladePalette, type BladeSettings, type BladeShape, type GrassDefinition } from '../blades/BladeSettings';
export { findGrass, GRASSES, isGrassId, MEADOW } from '../blades/grasses';
export { bladeSilhouette, OUTLINE_CODES, SILHOUETTE, type Outline } from '../blades/silhouette';
export { createPlumePixels, createPlumeTemplate, PLUME, PLUME_DETAILS, simplerPlume, type PlumeDetail, type PlumePixels, type PlumeTemplate } from '../blades/plume';
export { soilShade, standHeight, TUFT_FIELD, tuftOccupancy } from '../blades/stand';
export {
  createBladeTemplate,
  createStems,
  drawnStems,
  keptShare,
  TILE_SIZE,
  type BladeReach,
  type BladeTemplate,
  type StemData
} from '../blades/stems';
export { measureMesh, meshBuffers, type MeshMetrics, type PlantMesh } from '../core/mesh';
export { BARK_PROFILES, createProceduralBarkPixels } from '../surfaces/bark';
export { createGroundPixels, GROUND_PICTURE_METERS, type GroundPixels } from '../surfaces/ground';
export { createLeafPixels, LEAF_ALPHA_TEST, LEAF_KINDS, type LeafKind } from '../surfaces/leaves';
export {
  generateTree,
  resolveTreeShape,
  shapeAtAge,
  TREE_LEVELS,
  type GeneratedTree,
  type TreeLevel,
  type TreeRecipe
} from '../trees/generateTree';
export { findSpecies, isTreeId, TREE_SPECIES } from '../trees/species';
export type { CrownForm, SpeciesGroup, TreePalette, TreeShape, TreeSpecies } from '../trees/TreeShape';
export {
  findPlant,
  generatePlant,
  isPlantId,
  PLANT_LEVELS,
  plantLabel,
  PLANTS,
  type PlantDefinition,
  type PlantKind,
  type PlantMotion
} from '../understory/plants';
export { generateValley, GROUND_RESOLUTION, type GeneratedValley } from '../valley/generateValley';
export type { PathMap } from '../valley/path';
export type { CanopyMap } from '../valley/canopyMap';
export type { ContactMap } from '../valley/contactMap';
export { footingAt, groundHeight, groundRange, type Footing, type GroundMap } from '../valley/GroundMap';
export {
  PLACEMENT_STRIDE,
  type CrackedCrust,
  type Habitat,
  type Placements,
  type PlantShare,
  type TreeShare,
  type ValleyLand,
  type ValleyPath,
  type ValleyPlanting,
  type ValleyRecipe
} from '../valley/ValleyRecipe';
export { findValley, REALMS, VALLEYS, type RealmId, type ValleyDefinition, type ValleyLight, type WalkStart } from '../valley/valleys';
export { buildValley, type ValleyLayer, type ValleyMeshes } from './buildValley';
export { ColliderMap, valleyColliders, type Collider } from './colliders';
export { PLAIN_FLOOR, PLAIN_WATER, type FloorSettings, type WaterSettings } from '../valley/surfaceSettings';
export { walkStart } from '../valley/walkStart';
export { GROWTH_VERSION, growthKey } from './GrowthCache';
export { VegetationBuilder, type BuilderJobs, type BuilderOptions, type BuildOptions, type BuilderResults } from './VegetationBuilder';
export type { JobKind, VegetationReply, VegetationRequest, VegetationResults } from './vegetationMessages';
