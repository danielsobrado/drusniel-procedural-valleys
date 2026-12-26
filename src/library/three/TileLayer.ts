import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Sphere, type Group, type Material } from 'three/webgpu';
import { createStems, TILE_SIZE } from '../../blades/stems';

export interface TileDetail {
  /** Metres from which it is good enough. */
  readonly from: number;
  readonly positions: Float32Array;
  readonly indices: Uint16Array;
}

interface Tile {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  readonly detail: number;
  /** Range of heights its bounds were made for. */
  bounds: string;
}

/**
 * Square tiles of one kind of stem. They share stems, shapes and material; a
 * tile only has a place, a detail and a number of stems.
 */
export class TileLayer {
  private readonly shown = new Map<string, Tile>();
  private free: Tile[][] = [];
  private shapes: readonly { from: number; position: BufferAttribute; index: BufferAttribute }[] = [];
  private stems: { stem: InstancedBufferAttribute; facing: InstancedBufferAttribute; count: number } | null = null;

  public constructor(
    private readonly parent: Group,
    private readonly name: string,
    private readonly material: Material
  ) {}

  /** Stems of a full tile. */
  public get count(): number {
    return this.stems?.count ?? 0;
  }

  /** Stems drawn at the moment. */
  public get drawn(): number {
    let sum = 0;
    this.shown.forEach(({ mesh }) => {
      sum += mesh.geometry.instanceCount;
    });
    return sum;
  }

  /** Begin again with other shapes, or another number of stems. */
  public grow(details: readonly TileDetail[], count: number): void {
    this.clear();
    this.shapes = details.map(({ from, positions, indices }) => ({ from, position: new BufferAttribute(positions, 3), index: new BufferAttribute(indices, 1) }));
    this.free = details.map(() => []);
    const { stems, facings } = createStems(count);
    this.stems = { stem: new InstancedBufferAttribute(stems, 4), facing: new InstancedBufferAttribute(facings, 2), count };
  }

  /** Show a tile whose nearest corner lies at a distance, with its first `count` stems. */
  public place(key: string, x: number, z: number, distance: number, count: number, [low, high]: readonly [number, number], tall: number): void {
    const wanted = this.shapes.reduce((best, { from }, index) => (distance >= from ? index : best), 0);
    let tile = this.shown.get(key);
    if (tile !== undefined && tile.detail !== wanted) {
      this.release(key, tile);
      tile = undefined;
    }
    if (tile === undefined) {
      tile = this.free[wanted].pop() ?? this.createTile(wanted);
      tile.mesh.position.set(x, 0, z);
      tile.mesh.updateMatrix();
      tile.mesh.visible = true;
      this.shown.set(key, tile);
    }
    const bounds = `${low}:${high}:${tall}`;
    if (tile.bounds !== bounds) {
      tile.bounds = bounds;
      const sphere = (tile.mesh.geometry.boundingSphere ??= new Sphere());
      sphere.center.set(0, (low + high) / 2, 0);
      sphere.radius = Math.hypot(TILE_SIZE * 0.75, (high - low) / 2 + tall);
    }
    tile.mesh.geometry.instanceCount = count;
  }

  /** Put away every tile that is not wanted. */
  public keep(wanted: ReadonlySet<string>): void {
    for (const [key, tile] of this.shown) {
      if (!wanted.has(key)) {
        this.release(key, tile);
      }
    }
  }

  public clear(): void {
    for (const { mesh } of [...this.shown.values(), ...this.free.flat()]) {
      this.parent.remove(mesh);
      mesh.geometry.dispose();
    }
    this.shown.clear();
    this.free.forEach((tiles) => tiles.splice(0));
  }

  private release(key: string, tile: Tile): void {
    tile.mesh.visible = false;
    this.shown.delete(key);
    this.free[tile.detail].push(tile);
  }

  private createTile(detail: number): Tile {
    const { stems } = this;
    if (stems === null) {
      throw new Error('A layer of tiles has to grow before it is placed.');
    }
    const geometry = new InstancedBufferGeometry();
    const { position, index } = this.shapes[detail];
    geometry.setAttribute('position', position);
    geometry.setIndex(index);
    geometry.setAttribute('stem', stems.stem);
    geometry.setAttribute('facing', stems.facing);
    const mesh = new Mesh(geometry, this.material);
    mesh.name = this.name;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    this.parent.add(mesh);
    return { mesh, detail, bounds: '' };
  }
}
