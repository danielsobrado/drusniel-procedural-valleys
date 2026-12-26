import {
  Group,
  InstancedBufferAttribute,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Sphere,
  Vector3,
  type BufferGeometry,
  type Material
} from 'three/webgpu';
import { PLACEMENT_STRIDE } from '../../valley/ValleyRecipe';
import { BILLBOARD_PLACE } from './billboards/billboardMaterial';
import { CrownCasters } from './CrownCasters';
import { sortIntoCells, type PlacementCell, type SortedPlacements } from './placementCells';
import type { Footing } from '../../valley/GroundMap';
import { INSTANCE_FOOTING, INSTANCE_SOIL } from './looks/feet';
import { INSTANCE_SEED } from './plantMotion';
import type { ViewScope } from './ViewScope';

/** Something drawn with one material, such as the leaves of a tree. */
export interface LayerPart {
  readonly geometry: BufferGeometry;
  readonly material: Material;
  readonly castShadow: boolean;
  /** Its shadow can be thrown by `LayerOptions.silhouette` instead. */
  readonly outlined?: boolean;
}

export interface LayerLevel {
  readonly parts: readonly LayerPart[];
  /** Metres from the camera where a level begins, for a plant of size 1. */
  readonly from: number;
  /** Level of detail its mesh was made at, 0 the closest; billboards are 4. */
  readonly detail: number;
  /** Drawn as a picture that turns to the viewer. */
  readonly billboard?: boolean;
}

export interface LayerOptions {
  readonly name: string;
  readonly levels: readonly LayerLevel[];
  /** Metres beyond which nothing is drawn, for a plant of size 1. */
  readonly far: number;
  /** Fade between levels; the material must follow `isDrawn`. */
  readonly fades?: boolean;
  /** Metres of a plant of size 1 that follow the slope below it. */
  readonly foot?: number;
  /** One simple body that throws the shadow of a whole plant, whatever its level. */
  readonly silhouette?: LayerPart;
  /** Metres beyond which the silhouette throws none, for a plant of size 1; no limit when left out. */
  readonly silhouetteTo?: number;
  /** Called when the layer is disposed, for what only it uses. */
  readonly onDispose?: () => void;
}

/** What one level of a layer draws at the moment. */
export interface LevelLoad {
  readonly detail: number;
  readonly plants: number;
  /** Triangles of one plant. */
  readonly triangles: number;
}

interface LevelMeshes {
  readonly meshes: readonly InstancedMesh[];
  readonly matrices: InstancedBufferAttribute;
  readonly seeds: InstancedBufferAttribute;
  readonly places: InstancedBufferAttribute | null;
  /** What `looks/feet.ts` reads; pictures have none. */
  readonly footings: InstancedInterleavedBuffer | null;
}

interface Step {
  readonly level: number;
  readonly from: number;
}

/** A level that does not fade is only given up this share of its distance after it was reached. */
const HYSTERESIS = 0.07;
/** Share of the last distance over which plants shrink into the ground. */
const SHRINK = 0.15;
const NONE = 255;
/** Numbers of a plant about its ground. */
const FOOTING_STRIDE = 8;
const UP = new Vector3(0, 1, 0);
const EMPTY: SortedPlacements = { items: new Float32Array(0), order: new Uint32Array(0), cells: [] };

/** Many plants of one shape, each drawn at the level of detail its distance needs. */
export class VegetationLayer {
  public readonly object = new Group();
  /**
   * Draw plants at this level, whatever their distance; a list gives each plant
   * its own, with null for by distance.
   */
  public fixedLevel: number | null | readonly (number | null)[] = null;

  /** Set when the shadow map has drawn the leaves; `ShadowTurns` waits for it. */
  public leavesDrawn = false;

  private readonly options: LayerOptions;
  private readonly sphere = new Sphere();
  private readonly bounds = new Sphere();
  private meshes: LevelMeshes[] = [];
  private casters: CrownCasters | null = null;
  /** Whether silhouettes throw the shadows at the moment. */
  private simple = false;
  private placed = EMPTY;
  /** Cells in the order they are drawn. */
  private walk: { readonly cell: PlacementCell; distance: number }[] = [];
  private matrices = new Float32Array(0);
  private footings = new Float32Array(0);
  private chosen = new Uint8Array(0);
  private filled: number[] = [];
  /** Levels with a plant near enough to the shadow map to be drawn into it. */
  private shading: boolean[] = [];

  public constructor(options: LayerOptions) {
    this.options = options;
    this.object.name = options.name;
    options.levels.forEach(({ parts, billboard }) =>
      parts.forEach(({ geometry }) => {
        if (billboard !== true && geometry.boundingSphere !== null && geometry.boundingSphere.radius > 0) {
          this.bounds.union(geometry.boundingSphere);
        }
      })
    );
  }

  public get count(): number {
    return this.placed.order.length;
  }

  public get levels(): readonly LayerLevel[] {
    return this.options.levels;
  }

  /** Metres round one plant of size 1. */
  public get extent(): Readonly<Sphere> {
    return this.bounds;
  }

  /** Plants and triangles of each level since the last `update`. */
  public get load(): LevelLoad[] {
    return this.levels.map(({ detail, parts }, level) => ({
      detail,
      plants: this.filled[level] ?? 0,
      triangles: parts.reduce((sum, { geometry }) => sum + (geometry.getIndex()?.count ?? 0) / 3, 0)
    }));
  }

  /** Replace every plant; `items` holds `PLACEMENT_STRIDE` numbers for each. `ground` tells what they stand on. */
  public setPlacements(source: Float32Array, ground?: (x: number, z: number) => Footing): void {
    this.placed = sortIntoCells(source, this.bounds);
    this.walk = this.placed.cells.map((cell) => ({ cell, distance: 0 }));
    const { count } = this;
    const { items } = this.placed;
    this.matrices = new Float32Array(count * 16);
    this.footings = new Float32Array(count * FOOTING_STRIDE);
    this.chosen = new Uint8Array(count).fill(NONE);
    const matrix = new Matrix4();
    const turn = new Quaternion();
    const lean = new Quaternion();
    const place = new Vector3();
    const size = new Vector3();
    const up = new Vector3();
    for (let index = 0; index < count; index += 1) {
      const at = index * PLACEMENT_STRIDE;
      up.set(items[at + 7], 1, items[at + 8]).normalize();
      lean.setFromUnitVectors(UP, up).multiply(turn.setFromAxisAngle(UP, items[at + 3]));
      matrix.compose(place.fromArray(items, at), lean, size.setScalar(items[at + 4]));
      matrix.toArray(this.matrices, index * 16);
      const footing = ground?.(place.x, place.z);
      // What a plant leans with the slope already it does not follow a second time.
      const [slopeX, slopeZ] = footing === undefined ? [0, 0] : [footing.slope[0] + items[at + 7], footing.slope[1] + items[at + 8]];
      this.footings.set([slopeX, slopeZ, slopeX * place.x + slopeZ * place.z, this.options.foot ?? 0.3, ...(footing?.color ?? [-1, 0, 0]), footing?.shade ?? 0], index * FOOTING_STRIDE);
    }
    this.createMeshes(count);
  }

  /** Sort the plants into levels for a view. */
  public update(view: ViewScope): void {
    this.filled = this.meshes.map(() => 0);
    this.shading = this.meshes.map(() => false);
    const waits = !view.crownShadows && view.turns?.has(this) === false;
    this.simple = this.casters !== null && (view.crownShadows || waits);
    this.casters?.begin();
    const steps = this.stepsFor(view);
    this.walk.forEach((entry) => (entry.distance = entry.cell.sphere.center.distanceTo(view.place)));
    if (view.nearFirst) {
      this.walk.sort((a, b) => a.distance - b.distance);
    }
    for (const { cell: { start, end, sphere, largest }, distance } of this.walk) {
      if (this.fixedLevel === null) {
        const nearest = distance - sphere.radius;
        this.sphere.copy(sphere).radius += view.shadowMargin;
        if (nearest > this.reachOf(view, largest) || (view.viewCulling && !view.frustum.intersectsSphere(this.sphere))) {
          continue;
        }
      }
      for (let index = start; index < end; index += 1) {
        this.place(index, view, steps);
      }
    }
    this.casters?.end();
    if (waits && this.casters?.mesh.visible === true) {
      view.turns?.ask(this);
    }
    this.meshes.forEach(({ meshes, matrices, seeds, places, footings }, level) => {
      const count = this.filled[level];
      meshes.forEach((mesh, part) => {
        mesh.count = count;
        mesh.visible = count > 0;
        mesh.castShadow = this.casts(this.levels[level].parts[part], this.simple) && this.shading[level];
      });
      if (count > 0) {
        for (const attribute of [matrices, seeds, places]) {
          if (attribute !== null) {
            attribute.clearUpdateRanges();
            attribute.addUpdateRange(0, count * attribute.itemSize);
            attribute.needsUpdate = true;
          }
        }
        if (footings !== null) {
          footings.clearUpdateRanges();
          footings.addUpdateRange(0, count * FOOTING_STRIDE);
          footings.needsUpdate = true;
        }
      }
    });
  }

  /** Frees the meshes and geometries; materials belong to whoever made them. */
  public dispose(): void {
    this.clearMeshes();
    this.levels.forEach(({ parts }) => parts.forEach(({ geometry }) => geometry.dispose()));
    this.options.silhouette?.geometry.dispose();
    this.options.onDispose?.();
    this.object.removeFromParent();
  }

  private casts({ castShadow, outlined }: LayerPart, simply: boolean): boolean {
    return castShadow && !(simply && outlined === true);
  }

  /** Metres within which a plant of a size is drawn at all. */
  private reachOf({ reach, hazeReach }: ViewScope, size: number): number {
    const own = this.options.far * size * reach;
    return hazeReach > 0 ? Math.min(own, hazeReach) : own;
  }

  /** Levels in use and where they begin. A billboard that comes early hides the meshes behind it. */
  private stepsFor({ billboards, billboardReach }: ViewScope): Step[] {
    const steps: Step[] = [];
    this.levels.forEach(({ from, billboard }, level) => {
      if (billboard === true && !billboards) {
        return;
      }
      const begins = billboard === true ? from * billboardReach : from;
      while (steps.length > 1 && steps[steps.length - 1].from >= begins) {
        steps.pop();
      }
      steps.push({ level, from: steps.length === 0 ? 0 : begins });
    });
    return steps;
  }

  private place(index: number, view: ViewScope, steps: readonly Step[]): void {
    const { place, frustum, reach, shadowMargin, shadowArea, blend, viewCulling, shadowSkip } = view;
    const { items, order } = this.placed;
    const fixed = typeof this.fixedLevel === 'number' ? this.fixedLevel : this.fixedLevel?.[order[index]] ?? null;
    if (fixed !== null) {
      this.write(index, Math.min(fixed, this.levels.length - 1), 1, 1, true);
      if (this.simple) {
        this.casters?.add(this.matrices, index);
      }
      return;
    }
    const at = index * PLACEMENT_STRIDE;
    const [x, y, z] = [items[at], items[at + 1], items[at + 2]];
    const size = items[at + 4];
    const { far, fades, silhouetteTo = Infinity } = this.options;
    const metres = Math.hypot(x - place.x, y - place.y, z - place.z);
    const distance = metres / (size * reach);
    const { center, radius } = this.bounds;
    this.sphere.center.set(x + center.x * size, y + center.y * size, z + center.z * size);
    this.sphere.radius = radius * size * 1.3 + shadowMargin;
    if (metres > this.reachOf(view, size) || (viewCulling && !frustum.intersectsSphere(this.sphere))) {
      this.chosen[index] = NONE;
      return;
    }
    // The map is a square across the light, so its corners reach farther than its sides.
    const shades = !shadowSkip || shadowArea.w === 0 || Math.hypot(x - shadowArea.x, y - shadowArea.y, z - shadowArea.z) < shadowArea.w * 1.5 + this.sphere.radius;
    if (shades && this.simple && distance < silhouetteTo) {
      this.casters?.add(this.matrices, index);
    }
    const shrink = Math.min(1, (far - distance) / (far * SHRINK));
    if (fades === true) {
      let step = 0;
      while (step + 1 < steps.length && distance >= steps[step + 1].from) {
        step += 1;
      }
      const next = steps[step + 1];
      const share = next === undefined || blend <= 0 ? 0 : (distance - next.from * (1 - blend)) / (next.from * blend);
      if (share > 0.01 && share < 0.99) {
        this.write(index, steps[step].level, -share, shrink, shades);
        this.write(index, next.level, share, shrink, shades);
      } else {
        this.write(index, share >= 0.99 ? next.level : steps[step].level, 1, shrink, shades);
      }
      return;
    }
    const before = this.chosen[index];
    let chosen = 0;
    steps.forEach(({ from, level }) => {
      const edge = from * (before === NONE ? 1 : before >= level ? 1 - HYSTERESIS : 1 + HYSTERESIS);
      chosen = distance >= edge ? level : chosen;
    });
    this.chosen[index] = chosen;
    this.write(index, chosen, 1, shrink, shades);
  }

  private write(index: number, level: number, fade: number, scale: number, shades: boolean): void {
    const { matrices, seeds, places, footings } = this.meshes[level];
    const { items } = this.placed;
    const slot = this.filled[level];
    this.filled[level] += 1;
    this.shading[level] ||= shades;
    const target = matrices.array as Float32Array;
    target.set(this.matrices.subarray(index * 16, index * 16 + 16), slot * 16);
    if (scale < 1) {
      for (let entry = 0; entry < 12; entry += 1) {
        target[slot * 16 + entry] *= scale;
      }
    }
    (footings?.array as Float32Array | undefined)?.set(this.footings.subarray(index * FOOTING_STRIDE, (index + 1) * FOOTING_STRIDE), slot * FOOTING_STRIDE);
    const at = index * PLACEMENT_STRIDE;
    seeds.setXYZW(slot, items[at + 5], items[at + 6], fade, places === null ? this.levels[level].detail : items[at + 3]);
    places?.setXYZW(slot, items[at], items[at + 1], items[at + 2], items[at + 4] * scale);
  }

  private createMeshes(count: number): void {
    this.clearMeshes();
    if (count === 0) {
      return;
    }
    const { silhouette } = this.options;
    if (silhouette !== undefined) {
      this.casters = new CrownCasters(silhouette, count);
      this.object.add(this.casters.mesh);
    }
    this.meshes = this.levels.map(({ parts, billboard }) => {
      const matrices = new InstancedBufferAttribute(new Float32Array(count * 16), 16);
      const seeds = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
      const places = billboard === true ? new InstancedBufferAttribute(new Float32Array(count * 4), 4) : null;
      const footings = billboard === true ? null : new InstancedInterleavedBuffer(new Float32Array(count * FOOTING_STRIDE), FOOTING_STRIDE);
      const meshes = parts.map(({ geometry, material, castShadow, outlined }) => {
        geometry.setAttribute(INSTANCE_SEED, seeds);
        if (places !== null) {
          geometry.setAttribute(BILLBOARD_PLACE, places);
        }
        if (footings !== null) {
          geometry.setAttribute(INSTANCE_FOOTING, new InterleavedBufferAttribute(footings, 4, 0));
          geometry.setAttribute(INSTANCE_SOIL, new InterleavedBufferAttribute(footings, 4, 4));
        }
        const mesh = new InstancedMesh(geometry, material, 0);
        mesh.instanceMatrix = matrices;
        mesh.name = this.object.name;
        mesh.castShadow = castShadow;
        if (outlined === true) {
          mesh.onAfterShadow = () => {
            this.leavesDrawn = true;
          };
        }
        // A picture faces the sun in the shadow map and the viewer on screen, so it would shade itself.
        mesh.receiveShadow = billboard !== true;
        mesh.frustumCulled = false;
        mesh.matrixAutoUpdate = false;
        return mesh;
      });
      this.object.add(...meshes);
      return { meshes, matrices, seeds, places, footings };
    });
  }

  private clearMeshes(): void {
    for (const { meshes } of this.meshes) {
      for (const mesh of meshes) {
        mesh.dispose();
        this.object.remove(mesh);
      }
    }
    this.meshes = [];
    this.casters?.dispose();
    this.casters = null;
  }
}
