import { BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Sphere, type WebGPURenderer } from 'three/webgpu';
import type { BladePalette, BladeSettings, BladeShape } from '../../blades/BladeSettings';
import { findGrass } from '../../blades/grasses';
import { OUTLINE_CODES } from '../../blades/silhouette';
import { createBladeTemplate, createStems, drawnStems, TILE_SIZE, type BladeReach } from '../../blades/stems';
import { createBladeMaterial, grassField, MAX_PRESSES, type BladeMaterial } from './bladeMaterial';
import type { VegetationEnvironment } from './environment';
import { GrassFieldMap } from './GrassFieldMap';
import { flatGround, type GroundNodes } from './ground';
import { uniform } from './tsl';

export interface BladeFieldOptions {
  /** A grass of the library; `settings`, `palette` and `shape` change it. */
  readonly grass?: string;
  readonly settings?: Partial<BladeSettings>;
  readonly palette?: BladePalette;
  readonly shape?: BladeShape;
  readonly ground?: GroundNodes;
  /** Lowest and highest ground, so hidden tiles can be skipped. */
  readonly heights?: readonly [number, number];
  /** Lowest and highest ground within `reach` metres of a place, to skip tiles more closely. */
  readonly heightsNear?: (x: number, z: number, reach: number) => readonly [number, number];
  /** Lets the field keep a map of its tufts, which saves most of the work on a blade. */
  readonly renderer?: WebGPURenderer | null;
  readonly reach?: Partial<BladeReach>;
  /** Limits the field to a rectangle round the origin: metres from its middle along x and z. */
  readonly extent?: readonly [number, number];
}

export interface Press {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
}

/** Segments of a blade in near, middle and far tiles, and where each begins. */
const DETAILS = [
  { from: 0, segments: 5 },
  { from: 7, segments: 3 },
  { from: 20, segments: 2 }
] as const;

interface Tile {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  readonly detail: number;
  /** Whether its bounds follow the ground below it. */
  tight: boolean | null;
}

const DEFAULT_REACH: BladeReach = { near: 8, far: 66 };

/**
 * Grass round the viewer. Tiles share one set of stems and one material, and
 * only their number of stems changes with distance, so walking costs no
 * geometry, no uploads and no worker.
 */
export class BladeField {
  public readonly object = new Group();

  private readonly blades: BladeMaterial;
  private readonly free: Tile[][] = DETAILS.map(() => []);
  private readonly shown = new Map<string, Tile>();
  private readonly extent: readonly [number, number];
  private readonly heights: readonly [number, number];
  private readonly heightsNear: BladeFieldOptions['heightsNear'];
  private readonly map: GrassFieldMap | null;
  private readonly patches: { value: number };
  private stems: { stem: InstancedBufferAttribute; facing: InstancedBufferAttribute; count: number };
  private templates: readonly { position: BufferAttribute; index: BufferAttribute }[];
  private settings: BladeSettings;
  private reach: BladeReach;

  public constructor(private readonly environment: VegetationEnvironment, options: BladeFieldOptions = {}) {
    const grass = findGrass(options.grass ?? 'meadow');
    this.settings = { ...grass.settings, ...options.settings };
    this.reach = { ...DEFAULT_REACH, ...options.reach };
    this.extent = options.extent ?? [Infinity, Infinity];
    this.heights = options.heights ?? [0, 0];
    this.heightsNear = options.heightsNear;
    this.object.name = 'blade-field';
    const patches = uniform(this.settings.patchMeters);
    this.map = options.renderer == null ? null : new GrassFieldMap(options.renderer, (place) => grassField(place, patches));
    this.patches = patches;
    this.blades = createBladeMaterial(environment, options.ground ?? flatGround(), {
      settings: this.settings,
      palette: options.palette ?? grass.palette,
      shape: options.shape ?? grass.shape,
      reach: this.reach
    }, this.map);
    this.templates = DETAILS.map(({ segments }) => {
      const { positions, indices } = createBladeTemplate(segments);
      return { position: new BufferAttribute(positions, 3), index: new BufferAttribute(indices, 1) };
    });
    this.stems = this.growStems();
  }

  /** Stems drawn at the moment. */
  public get stemCount(): number {
    let sum = 0;
    this.shown.forEach(({ mesh }) => {
      sum += mesh.geometry.instanceCount;
    });
    return sum;
  }

  /** Change the grass while it stands. Only a new density costs more than a few numbers. */
  public configure({ settings = {}, palette, shape, reach }: Pick<BladeFieldOptions, 'settings' | 'palette' | 'shape' | 'reach'>): void {
    const { uniforms } = this.blades;
    const { density } = this.settings;
    this.settings = { ...this.settings, ...settings };
    this.reach = { ...this.reach, ...reach };
    for (const [key, value] of Object.entries(settings) as [keyof BladeSettings, number][]) {
      uniforms.settings[key].value = value;
    }
    uniforms.near.value = this.reach.near;
    uniforms.far.value = this.reach.far;
    if (shape !== undefined) {
      uniforms.outline.value = OUTLINE_CODES[shape];
    }
    if (palette !== undefined) {
      uniforms.base.value.set(palette.base);
      uniforms.tip.value.set(palette.tip);
      uniforms.dry.value.set(palette.dry);
    }
    if (this.settings.density !== density) {
      this.clearTiles();
      this.stems = this.growStems();
    }
  }

  /** Lay the grass down under feet; an empty list lets it stand again. */
  public setPresses(presses: readonly Press[]): void {
    this.blades.uniforms.presses.forEach((slot, index) => {
      const press = presses[index];
      slot.set(press?.x ?? 0, press?.y ?? 0, press?.z ?? 0, press?.radius ?? 0);
    });
    if (presses.length > MAX_PRESSES) {
      throw new Error(`Only ${MAX_PRESSES} places can be pressed at once.`);
    }
  }

  /** Bring the tiles round a viewer. Call it every frame; it is cheap when nothing moved. */
  public update({ x, z }: { readonly x: number; readonly z: number }): void {
    const { far } = this.reach;
    this.blades.uniforms.focus.value.set(x, z);
    if (this.environment.features.has('grassField')) {
      this.patches.value = this.settings.patchMeters;
      this.map?.update(x, z, far, String(this.settings.patchMeters));
    }
    const wanted = new Set<string>();
    const [column, row] = [Math.round(x / TILE_SIZE), Math.round(z / TILE_SIZE)];
    const rings = Math.ceil(far / TILE_SIZE) + 1;
    const [lastColumn, lastRow] = this.extent.map((metres) => Math.floor((metres + TILE_SIZE / 2 - 0.01) / TILE_SIZE));
    for (let i = Math.max(-lastColumn, column - rings); i <= Math.min(lastColumn, column + rings); i += 1) {
      for (let j = Math.max(-lastRow, row - rings); j <= Math.min(lastRow, row + rings); j += 1) {
        const nearest = Math.hypot(
          Math.max(0, Math.abs(i * TILE_SIZE - x) - TILE_SIZE / 2),
          Math.max(0, Math.abs(j * TILE_SIZE - z) - TILE_SIZE / 2)
        );
        if (nearest > far) {
          continue;
        }
        const key = `${i}:${j}`;
        wanted.add(key);
        this.place(key, i, j, nearest);
      }
    }
    for (const [key, tile] of this.shown) {
      if (!wanted.has(key)) {
        this.release(key, tile);
      }
    }
  }

  public dispose(): void {
    this.clearTiles();
    this.blades.material.dispose();
    this.map?.dispose();
    this.object.removeFromParent();
  }

  private growStems(): BladeField['stems'] {
    const count = Math.max(1, Math.round(this.settings.density * TILE_SIZE * TILE_SIZE));
    const { stems, facings } = createStems(count);
    return { stem: new InstancedBufferAttribute(stems, 4), facing: new InstancedBufferAttribute(facings, 2), count };
  }

  private place(key: string, i: number, j: number, distance: number): void {
    const wanted = DETAILS.reduce((best, { from }, index) => (distance >= from ? index : best), 0);
    let tile = this.shown.get(key);
    if (tile !== undefined && tile.detail !== wanted) {
      this.release(key, tile);
      tile = undefined;
    }
    if (tile === undefined) {
      tile = this.free[wanted].pop() ?? this.createTile(wanted);
      tile.mesh.position.set(i * TILE_SIZE, 0, j * TILE_SIZE);
      tile.mesh.updateMatrix();
      tile.mesh.visible = true;
      tile.tight = null;
      this.shown.set(key, tile);
    }
    this.bound(tile, i * TILE_SIZE, j * TILE_SIZE);
    tile.mesh.geometry.instanceCount = drawnStems(this.stems.count, distance, this.reach);
  }

  /** Bounds round the ground of one tile, or of the whole field while the tiles need not be told apart. */
  private bound(tile: Tile, x: number, z: number): void {
    const tight = this.heightsNear !== undefined && this.environment.features.has('grassCulling');
    if (tile.tight === tight) {
      return;
    }
    tile.tight = tight;
    const [low, high] = tight && this.heightsNear !== undefined ? this.heightsNear(x, z, TILE_SIZE / 2) : this.heights;
    const sphere = (tile.mesh.geometry.boundingSphere ??= new Sphere());
    sphere.center.set(0, (low + high) / 2, 0);
    sphere.radius = Math.hypot(TILE_SIZE * 0.75, (high - low) / 2 + 1.5);
  }

  private release(key: string, tile: Tile): void {
    tile.mesh.visible = false;
    this.shown.delete(key);
    this.free[tile.detail].push(tile);
  }

  private createTile(detail: number): Tile {
    const geometry = new InstancedBufferGeometry();
    const { position, index } = this.templates[detail];
    geometry.setAttribute('position', position);
    geometry.setIndex(index);
    geometry.setAttribute('stem', this.stems.stem);
    geometry.setAttribute('facing', this.stems.facing);
    const mesh = new Mesh(geometry, this.blades.material);
    mesh.name = 'blade-tile';
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    this.object.add(mesh);
    return { mesh, detail, tight: null };
  }

  private clearTiles(): void {
    for (const { mesh } of [...this.shown.values(), ...this.free.flat()]) {
      this.object.remove(mesh);
      mesh.geometry.dispose();
    }
    this.shown.clear();
    this.free.forEach((tiles) => tiles.splice(0));
  }
}
