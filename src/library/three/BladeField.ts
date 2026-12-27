import { Group, type WebGPURenderer } from 'three/webgpu';
import { PLUME_COLORS, type BladePalette, type BladeSettings, type BladeShape } from '../../blades/BladeSettings';
import { findGrass } from '../../blades/grasses';
import { OUTLINE_CODES } from '../../blades/silhouette';
import { createPlumeTemplate, PLUME, PLUME_DETAILS, simplerPlume } from '../../blades/plume';
import { createEarTemplate, createStandTemplate, EAR, EAR_DETAILS, STAND } from '../../blades/ears';
import { createBladeTemplate, drawnStems, TILE_SIZE, type BladeReach } from '../../blades/stems';
import { createBladeMaterial, grassField, MAX_PRESSES, type BladeMaterial } from './bladeMaterial';
import { createEarMaterial, createStandMaterial } from './earMaterial';
import type { VegetationEnvironment } from './environment';
import type { FoliageMaterial } from './FoliageMaterial';
import { GrassFieldMap } from './GrassFieldMap';
import { flatGround, type GroundNodes } from './ground';
import { createPlumeMaterial } from './plumeMaterial';
import { TileLayer } from './TileLayer';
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

/** Where tiles of each detail begin, and their share of a blade's joints. */
const DETAILS = [
  { from: 0, share: 1 },
  { from: 2, share: 0.75 },
  { from: 7, share: 0.5 },
  { from: 20, share: 0.3 }
] as const;

/** What a tile is grown from; any other setting is only a number of the shaders. */
const GROWING = ['density', 'joints', 'plumes', 'ears'] as const;

const DEFAULT_REACH: BladeReach = { near: 8, far: 66 };

/**
 * Grass round the viewer. Tiles share one set of stems and one material, and
 * only their number of stems changes with distance, so walking costs no
 * geometry, no uploads and no worker.
 */
export class BladeField {
  public readonly object = new Group();

  private readonly blades: BladeMaterial;
  private readonly tiles: TileLayer;
  /** Made with the first plume. */
  private plumes: TileLayer | null = null;
  private plumeMaterial: FoliageMaterial | null = null;
  /** Made with the first ear. */
  private ears: TileLayer | null = null;
  private earMaterial: FoliageMaterial | null = null;
  /** Strips that stand for single stems far off. */
  private stands: TileLayer | null = null;
  private standMaterial: FoliageMaterial | null = null;
  private readonly extent: readonly [number, number];
  private readonly heights: readonly [number, number];
  private readonly heightsNear: BladeFieldOptions['heightsNear'];
  private readonly map: GrassFieldMap | null;
  private readonly patches: { value: number };
  private readonly ground: GroundNodes;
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
    this.ground = options.ground ?? flatGround();
    this.blades = createBladeMaterial(environment, this.ground, {
      settings: this.settings,
      palette: options.palette ?? grass.palette,
      shape: options.shape ?? grass.shape,
      reach: this.shown
    }, this.map);
    this.tiles = new TileLayer(this.object, 'blade-tile', this.blades.material);
    this.blades.uniforms.bladesTo.value = this.bladesTo;
    this.grow();
  }

  /** The reach asked for, as far as this grass makes use of it. */
  private get shown(): BladeReach {
    const { near, far } = this.reach;
    return { near, far: far * this.settings.reach };
  }

  /** Metres single blades reach; far grain is drawn by the strip. */
  private get bladesTo(): number {
    const { near, far } = this.shown;
    return this.settings.ears > 0 ? Math.min(far, near * STAND.from[1] * 1.15) : far;
  }

  /** Stems drawn at the moment. */
  public get stemCount(): number {
    return this.tiles.drawn + (this.plumes?.drawn ?? 0) + (this.ears?.drawn ?? 0) + (this.stands?.drawn ?? 0);
  }

  /** Metres its tall patches reach. */
  public get height(): number {
    return this.settings.tallHeight;
  }

  /** How far its height and colour change from patch to patch. */
  public get patchwork(): number {
    return this.settings.patchwork;
  }

  /** How strongly gusts comb it. */
  public get waves(): number {
    return this.settings.waves;
  }

  /** Change the grass while it stands. Only another number or shape of stems costs more than a few numbers. */
  public configure({ settings = {}, palette, shape, reach }: Pick<BladeFieldOptions, 'settings' | 'palette' | 'shape' | 'reach'>): void {
    const { uniforms } = this.blades;
    const before = this.settings;
    this.settings = { ...this.settings, ...settings };
    this.reach = { ...this.reach, ...reach };
    for (const [key, value] of Object.entries(settings) as [keyof BladeSettings, number][]) {
      uniforms.settings[key].value = value;
    }
    uniforms.near.value = this.shown.near;
    uniforms.far.value = this.shown.far;
    uniforms.bladesTo.value = this.bladesTo;
    if (shape !== undefined) {
      uniforms.outline.value = OUTLINE_CODES[shape];
    }
    if (palette !== undefined) {
      uniforms.base.value.set(palette.base);
      uniforms.tip.value.set(palette.tip);
      uniforms.dry.value.set(palette.dry);
      for (const key of ['stem', 'plume', 'plumeAged'] as const) {
        uniforms[key].value.set(palette[key] ?? PLUME_COLORS[key]);
      }
    }
    if (GROWING.some((key) => this.settings[key] !== before[key])) {
      this.grow();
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
    const { far } = this.shown;
    this.blades.uniforms.focus.value.set(x, z);
    if (this.environment.features.has('grassField')) {
      this.patches.value = this.settings.patchMeters;
      this.map?.update(x, z, far, String(this.settings.patchMeters));
    }
    const wanted = new Set<string>();
    const near = new Set<string>();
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
        if (nearest <= this.bladesTo) {
          near.add(key);
        }
        this.place(key, i, j, nearest);
      }
    }
    this.tiles.keep(near);
    this.plumes?.keep(wanted);
    this.ears?.keep(near);
    this.stands?.keep(wanted);
  }

  public dispose(): void {
    this.tiles.clear();
    this.plumes?.clear();
    this.plumeMaterial?.dispose();
    this.ears?.clear();
    this.earMaterial?.dispose();
    this.stands?.clear();
    this.standMaterial?.dispose();
    this.blades.material.dispose();
    this.map?.dispose();
    this.object.removeFromParent();
  }

  private grow(): void {
    const { density, joints, plumes, ears } = this.settings;
    const stems = density * TILE_SIZE * TILE_SIZE;
    const details = DETAILS.map(({ from, share }) => ({ from, ...createBladeTemplate(Math.max(2, Math.round(joints * share))) }));
    this.tiles.grow(details, Math.max(1, Math.round(stems)));
    if (plumes > 0) {
      this.plumeMaterial ??= createPlumeMaterial(this.environment, this.ground, this.blades.uniforms, this.map);
      this.plumes ??= new TileLayer(this.object, 'plume-tile', this.plumeMaterial);
      this.plumes.grow(PLUME_DETAILS.map((detail) => ({ from: detail.from, ...createPlumeTemplate(simplerPlume(detail, joints)) })), Math.max(1, Math.round(stems * plumes)));
    } else {
      this.plumes?.clear();
    }
    if (ears > 0) {
      this.earMaterial ??= createEarMaterial(this.environment, this.ground, this.blades.uniforms);
      this.ears ??= new TileLayer(this.object, 'ear-tile', this.earMaterial);
      this.ears.grow(EAR_DETAILS.map((detail) => ({ from: detail.from, ...createEarTemplate(detail) })), Math.max(1, Math.round(stems * ears)));
      const { tallHeight, seedHeight, earLength } = this.settings;
      this.standMaterial ??= createStandMaterial(this.environment, this.ground, this.blades.uniforms, (earLength * 0.95) / ((tallHeight * seedHeight + earLength * 0.7) * STAND.tall));
      this.stands ??= new TileLayer(this.object, 'stand-tile', this.standMaterial);
      this.stands.grow([{ from: 0, ...createStandTemplate() }], Math.round(STAND.dense * TILE_SIZE * TILE_SIZE));
    } else {
      this.ears?.clear();
      this.stands?.clear();
    }
  }

  private place(key: string, i: number, j: number, distance: number): void {
    const [x, z] = [i * TILE_SIZE, j * TILE_SIZE];
    // Bounds follow the ground of one tile, or of the whole field while tiles need not be told apart.
    const tight = this.heightsNear !== undefined && this.environment.features.has('grassCulling');
    const heights = tight && this.heightsNear !== undefined ? this.heightsNear(x, z, TILE_SIZE / 2) : this.heights;
    const { tallHeight, seedHeight, plumes, plumeLength, ears, earLength } = this.settings;
    const tall = Math.max(1.5, tallHeight * seedHeight);
    const single = distance <= this.bladesTo;
    if (single) {
      this.tiles.place(key, x, z, distance, drawnStems(this.tiles.count, distance, this.shown), heights, tall);
    }
    if (plumes > 0) {
      const reach = { near: this.reach.near * PLUME.nearShare, far: this.shown.far };
      this.plumes?.place(key, x, z, distance, drawnStems(this.plumes.count, distance, reach, PLUME.thinning), heights, tall + plumeLength * PLUME.largest);
    }
    if (ears > 0 && distance + TILE_SIZE * 1.5 > this.reach.near * STAND.from[0]) {
      this.stands?.place(key, x, z, distance, this.stands.count, heights, tall + earLength);
    }
    if (ears > 0 && single) {
      const reach = { near: this.reach.near * EAR.nearShare, far: this.shown.far };
      this.ears?.place(key, x, z, distance, drawnStems(this.ears.count, distance, reach, EAR.thinning), heights, tall + earLength * EAR.largest);
    }
  }
}
