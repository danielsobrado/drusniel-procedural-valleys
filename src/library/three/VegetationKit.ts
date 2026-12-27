import { generateTree, type GeneratedTree, type TreeRecipe } from '../../trees/generateTree';
import type { TreeSpecies } from '../../trees/TreeShape';
import { findPlant, generatePlant } from '../../understory/plants';
import type { PlantMesh } from '../../core/mesh';
import type { Footing } from '../../valley/GroundMap';
import { PLACEMENT_STRIDE } from '../../valley/ValleyRecipe';
import { Box3, type BufferGeometry, type Material, type MeshStandardNodeMaterial, type WebGPURenderer } from 'three/webgpu';
import { BillboardBaker, type BillboardAtlas, type BillboardOptions, type BillboardSource } from './billboards/BillboardBaker';
import { billboardGeometry, createBillboardMaterial } from './billboards/billboardMaterial';
import { VegetationEnvironment } from './environment';
import { toGeometry } from './geometry';
import { crownShadowGeometry, crownShadowMaterial } from './crownShadow';
import { silhouetteGeometry } from './silhouette';
import { isFineLeaf } from '../../surfaces/leaves';
import { followCrownNormals } from './looks/crownNormals';
import { createPlantMaterial, createTreeMaterials, TREE_BEND, type TreeMaterials } from './materials';
import { createStoneMaterial } from './stoneMaterial';
import { SurfaceTextures } from './textures';
import { VegetationLayer, type LayerLevel, type LayerPart } from './VegetationLayer';

/** One plant at the origin. */
export const singlePlacement = (size = 1, turn = 0, tint = 0.5): Float32Array => {
  const item = new Float32Array(PLACEMENT_STRIDE);
  item.set([0, 0, 0, turn, size, 0.3, tint]);
  return item;
};

/** Distances where the levels of a tree begin, in heights of the tree. */
const TREE_REACH = [0, 2.4, 5.6, 12] as const;
/** Undergrowth throws shadows up to the level of detail before this one. */
const PLANT_SHADOWS = 2;
const PLANT_REACH = [0, 1.6, 9, 22] as const;
/** Metres a tree's levels never begin before, so shrubs keep their leaves. */
const TREE_LEAST = [0, 7, 18, 40] as const;
/** Metres they begin at the latest: from there on even a giant's sprays are small. */
const TREE_MOST = [0, 21, 60, 140] as const;
/** Where a billboard replaces the last mesh, in heights of the tree and in metres. */
export const BILLBOARD_REACH = 15;
const BILLBOARD_LEAST = 60;
/** The same for shrubs of fine leaves, whose gaps a small picture would fill. */
const FINE_SHRUB_LEAST = 82;
export const BILLBOARD_DETAIL = 4;

type PlantSkin = 'plant' | 'ice' | 'stone';

export interface LayerChoice {
  /** Levels of detail to hold, from the closest view; all four by default. */
  readonly levels?: readonly number[];
}

/**
 * Makes trees and plants that share their wind, season, textures and shaders.
 * A scene needs one kit; it frees what it made when it is disposed.
 */
export class VegetationKit {
  public readonly textures: SurfaceTextures;
  private readonly trees = new Map<string, TreeMaterials>();
  private readonly plants = new Map<PlantSkin, MeshStandardNodeMaterial>();
  /** Shadow bodies of trees that keep their leaves, and of those that shed them. */
  private readonly shadows = new Map<boolean, Material>();
  private readonly atlases = new Set<BillboardAtlas>();
  private baker: BillboardBaker | null = null;
  private drawer: WebGPURenderer | null = null;

  public constructor(
    public readonly environment = new VegetationEnvironment(),
    textureSize: 128 | 256 | 512 = 256
  ) {
    this.textures = new SurfaceTextures(textureSize);
  }

  /**
   * Draw far trees as pictures. Call it once the renderer is ready and before
   * trees are made; those that stand already keep what they have.
   */
  public useBillboards(renderer: WebGPURenderer, options: BillboardOptions = {}): void {
    this.drawer = renderer;
    this.baker?.dispose();
    this.baker = new BillboardBaker(renderer, this.environment, this.textures, options);
  }

  /** What draws pictures for the kit, once `useBillboards` has told. */
  public get renderer(): WebGPURenderer | null {
    return this.drawer;
  }

  /** Bytes of all billboard pictures. */
  public get billboardBytes(): number {
    return [...this.atlases].reduce((sum, { bytes }) => sum + bytes, 0);
  }

  /**
   * Picture trees again whose leaves have fallen or grown, a few at a time. Call
   * it every frame; it costs nothing while the season stays.
   */
  public refreshBillboards(most = 2): void {
    const bare = this.environment.bare.value;
    let left = most;
    for (const atlas of this.atlases) {
      if (left > 0 && Math.abs(atlas.bare - bare) > 0.01) {
        atlas.draw();
        left -= 1;
      }
    }
  }

  /** Layer of one tree shape. Without placements it holds a single tree at the origin. */
  public createTree(recipe: TreeRecipe, choice: LayerChoice = {}, placements = singlePlacement()): VegetationLayer {
    const levels = choice.levels ?? [0, 1, 2, 3];
    return this.treeLayer(generateTree(recipe, levels), levels, placements);
  }

  /** The same from a tree grown elsewhere, such as in a worker. */
  public treeLayer(
    tree: GeneratedTree,
    levels: readonly number[] = [0, 1, 2, 3],
    placements = singlePlacement(),
    ground?: (x: number, z: number) => Footing
  ): VegetationLayer {
    const { species, shape } = tree;
    const { wood, foliage, setCrown, wearMoss, wearSnow } = this.treeMaterials(species);
    if (shape.moss > 0) {
      wearMoss();
    }
    if (shape.snowLoad > 0) {
      wearSnow(shape.snowLoad);
    }
    let leaves: BufferGeometry | null = null;
    const meshes = tree.levels.map((level, index): LayerLevel => {
      const detail = levels[index];
      const parts: LayerPart[] = [{ geometry: toGeometry(level.wood, `${species.id}-wood-${detail}`, shape.height), material: wood, castShadow: true, outlined: true }];
      if (level.foliage.indices.length > 0) {
        const geometry = toGeometry(level.foliage, `${species.id}-leaves-${detail}`, shape.height);
        followCrownNormals(this.environment, geometry, detail);
        leaves ??= geometry;
        parts.push({ geometry, material: foliage, castShadow: true, outlined: true });
      }
      return { parts, detail, from: index === 0 ? 0 : Math.min(TREE_MOST[detail], Math.max(TREE_LEAST[detail], TREE_REACH[detail] * shape.height)) };
    });
    const crown = leaves as BufferGeometry | null;
    setCrown(crown?.boundingBox?.min.y ?? 0, crown?.boundingBox?.max.y ?? shape.height);
    // Cushions of leaves down to the soil shade more than the thin stems within.
    const hidesWood = crown !== null && species.group === 'shrub' && shape.massing > 0;
    const picture = this.billboardLevel(tree, meshes);
    const layer = new VegetationLayer({
      name: species.id,
      far: 4000,
      fades: true,
      foot: 0.4 + shape.height * 0.06,
      levels: picture === null ? meshes : [...meshes, picture.level],
      silhouette: {
        geometry: silhouetteGeometry(species.id, hidesWood ? [] : [meshes[meshes.length - 1].parts[0].geometry], crown === null ? null : crownShadowGeometry(crown, species.id)),
        material: this.shadowMaterial(species.palette.autumn !== undefined),
        castShadow: true
      },
      ...(picture !== null && { onDispose: picture.dispose })
    });
    layer.setPlacements(placements, ground);
    return layer;
  }

  /** Layer of one plant of the catalogue. */
  public createPlant(id: string, choice: LayerChoice = {}, placements = singlePlacement()): VegetationLayer {
    const levels = choice.levels ?? [0, 1, 2, 3];
    return this.plantLayer(id, levels.map((level) => generatePlant(id, level)), levels, placements);
  }

  public plantLayer(id: string, meshes: readonly PlantMesh[], levels: readonly number[], placements = singlePlacement(), ground?: (x: number, z: number) => Footing): VegetationLayer {
    const { height, kind, floats = false } = findPlant(id);
    const material = this.plantMaterial(kind === 'ice' || kind === 'stone' ? kind : 'plant');
    const steps = meshes.map((mesh, index): LayerLevel => ({
      parts: [{ geometry: toGeometry(mesh, `${id}-${levels[index]}`, height), material, castShadow: levels[index] < PLANT_SHADOWS && !floats, outlined: true }],
      detail: levels[index],
      from: index === 0 ? 0 : PLANT_REACH[levels[index]] * Math.max(0.7, Math.sqrt(height))
    }));
    // A stone shades its own faces, so its shadow keeps closer to its shape.
    const outline = steps[Math.min(steps.length - 1, kind === 'stone' ? 2 : 3)];
    const layer = new VegetationLayer({
      name: id,
      far: 24 + height * 30,
      foot: floats ? 0 : Math.max(0.12, height * 0.55),
      levels: steps,
      ...(!floats && {
        silhouette: { geometry: silhouetteGeometry(id, [outline.parts[0].geometry]), material: this.shadowMaterial(false), castShadow: true },
        silhouetteTo: steps.find(({ detail }) => detail >= PLANT_SHADOWS)?.from
      })
    });
    layer.setPlacements(placements, ground);
    return layer;
  }

  /** The materials of a tree, to recolour it while it stands. */
  public treeMaterials(species: TreeSpecies): TreeMaterials {
    const known = this.trees.get(species.id);
    if (known !== undefined) {
      return known;
    }
    const made = createTreeMaterials(species, this.textures, this.environment);
    this.trees.set(species.id, made);
    return made;
  }

  public dispose(): void {
    this.trees.forEach((materials) => materials.dispose());
    this.plants.forEach((material) => material.dispose());
    this.shadows.forEach((material) => material.dispose());
    this.shadows.clear();
    this.trees.clear();
    this.plants.clear();
    this.baker?.dispose();
    this.baker = null;
    this.textures.dispose();
  }

  private billboardLevel({ species, shape }: GeneratedTree, meshes: readonly LayerLevel[]): { level: LayerLevel; dispose(): void } | null {
    // The second level has every limb that shows from afar.
    const model = meshes.find(({ detail }) => detail === 1) ?? meshes[0];
    if (this.baker === null || model === undefined) {
      return null;
    }
    const [wood, leaves] = model.parts.map(({ geometry }) => geometry);
    const source: BillboardSource = { species, wood, foliage: leaves ?? null, ...boundTree([wood, ...(leaves === undefined ? [] : [leaves])]) };
    const atlas = this.baker.bake(source);
    this.atlases.add(atlas);
    // Pictures hold the normals of the mesh, so they follow it.
    let looks = this.environment.features.has('crownNormals');
    this.environment.features.follow(leaves ?? wood, () => {
      const now = this.environment.features.has('crownNormals');
      atlas.bare = now === looks ? atlas.bare : -1;
      looks = now;
    });
    const material = createBillboardMaterial(this.environment, this.treeMaterials(species).palette, source, atlas, {
      bend: TREE_BEND[species.group === 'shrub' ? 'shrub' : 'tree'] * shape.height,
      softEdges: this.baker.softEdges,
      ...(shape.snowLoad > 0 && { rime: this.treeMaterials(species).rime })
    });
    return {
      level: {
        parts: [{ geometry: billboardGeometry(source), material, castShadow: true, outlined: true }],
        from: Math.max(species.group === 'shrub' && isFineLeaf(species.leaf) ? FINE_SHRUB_LEAST : BILLBOARD_LEAST, BILLBOARD_REACH * shape.height),
        detail: BILLBOARD_DETAIL,
        billboard: true
      },
      dispose: () => {
        this.atlases.delete(atlas);
        atlas.dispose();
        material.dispose();
      }
    };
  }

  private shadowMaterial(sheds: boolean): Material {
    const known = this.shadows.get(sheds) ?? crownShadowMaterial(this.environment, sheds);
    this.shadows.set(sheds, known);
    return known;
  }

  private plantMaterial(skin: PlantSkin): MeshStandardNodeMaterial {
    const known = this.plants.get(skin) ?? (skin === 'stone' ? createStoneMaterial(this.environment) : createPlantMaterial(this.environment, skin === 'ice'));
    this.plants.set(skin, known);
    return known;
  }
}

/** The upright cylinder round a tree. */
function boundTree(geometries: readonly BufferGeometry[]): Pick<BillboardSource, 'middle' | 'radius' | 'half'> {
  const box = geometries.reduce((all, { boundingBox }) => (boundingBox === null ? all : all.union(boundingBox)), new Box3());
  const [x, z] = [(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2];
  let radius = 0;
  for (const geometry of geometries) {
    const { array } = geometry.getAttribute('position');
    for (let at = 0; at < array.length; at += 3) {
      radius = Math.max(radius, Math.hypot(array[at] - x, array[at + 2] - z));
    }
  }
  return { middle: [x, (box.min.y + box.max.y) / 2, z], radius, half: (box.max.y - box.min.y) / 2 };
}
