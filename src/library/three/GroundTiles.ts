import { BufferAttribute, BufferGeometry, Group, Mesh, Vector3, type Material } from 'three/webgpu';
import type { GroundMap } from '../../valley/GroundMap';
import { TILE_CELLS } from '../../valley/mapGrid';

/** Cells between the points of each level, and where it begins, in sides of a tile. */
const LEVELS = [
  { stride: 1, from: 0 },
  { stride: 2, from: 0.8 },
  { stride: 4, from: 2 },
  { stride: 8, from: 4.5 }
] as const;
/** Metres the edge of a tile hangs down, to cover the gap to a coarser neighbour. */
const SKIRT = 1.2;

interface Tile {
  readonly mesh: Mesh;
  readonly middle: Vector3;
  readonly geometries: readonly BufferGeometry[];
}

/** The ground in tiles that lose points with distance and are skipped out of view. */
export class GroundTiles {
  public readonly object = new Group();

  private readonly tiles: Tile[] = [];
  private readonly side: number;

  public constructor(map: GroundMap, material: Material) {
    const cells = Math.min(TILE_CELLS, map.resolution - 1);
    this.object.name = 'valley-ground';
    this.side = (map.size / (map.resolution - 1)) * cells;
    const indices = LEVELS.map(({ stride }) => tileIndex(cells, stride));
    for (let row = 0; row + 1 < map.rows; row += cells) {
      for (let column = 0; column + 1 < map.resolution; column += cells) {
        this.addTile(tilePoints(map, cells, column, row), indices, material);
      }
    }
  }

  /** Choose the level of each tile for a place. */
  public update(place: Vector3, detail: number): void {
    for (const { mesh, middle, geometries } of this.tiles) {
      const distance = middle.distanceTo(place) / (this.side * Math.max(0.3, detail));
      let level = 0;
      LEVELS.forEach(({ from }, index) => (level = distance >= from ? index : level));
      mesh.geometry = geometries[level];
    }
  }

  public dispose(): void {
    this.tiles.forEach(({ geometries }) => geometries.forEach((geometry) => geometry.dispose()));
  }

  private addTile({ positions, normals }: { positions: Float32Array; normals: Float32Array }, indices: readonly BufferAttribute[], material: Material): void {
    const [position, normal] = [new BufferAttribute(positions, 3), new BufferAttribute(normals, 3)];
    const geometries = indices.map((index) => {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', position);
      geometry.setAttribute('normal', normal);
      geometry.setIndex(index);
      return geometry;
    });
    geometries[0].computeBoundingSphere();
    geometries.forEach((geometry) => (geometry.boundingSphere = geometries[0].boundingSphere));
    const mesh = new Mesh(geometries[0], material);
    mesh.name = 'valley-ground';
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    this.object.add(mesh);
    this.tiles.push({ mesh, geometries, middle: geometries[0].boundingSphere?.center ?? new Vector3() });
  }
}

/** Points of a tile, then those of its border once more, lower down. */
function tilePoints({ size, resolution, originX, originZ, form }: GroundMap, cells: number, column: number, row: number): { positions: Float32Array; normals: Float32Array } {
  const side = cells + 1;
  const border = borderOf(cells);
  const positions = new Float32Array((side * side + border.length) * 3);
  const normals = new Float32Array(positions.length);
  const step = size / (resolution - 1);
  const put = (to: number, point: number, drop: number): void => {
    const [i, j] = [column + (point % side), row + Math.floor(point / side)];
    const at = (j * resolution + i) * 4;
    const [x, z] = [form[at + 2], form[at + 3]];
    const length = Math.hypot(x, 1, z);
    positions.set([originX + i * step, form[at] + form[at + 1] - drop, originZ + j * step], to * 3);
    normals.set([x / length, 1 / length, z / length], to * 3);
  };
  for (let point = 0; point < side * side; point += 1) {
    put(point, point, 0);
  }
  border.forEach((point, index) => put(side * side + index, point, SKIRT));
  return { positions, normals };
}

/** Points round a tile, against the clock as seen from above. */
function borderOf(cells: number): number[] {
  const side = cells + 1;
  const along = Array.from({ length: cells }, (_, index) => index);
  return [
    ...along.map((i) => i * side),
    ...along.map((i) => cells * side + i),
    ...along.map((i) => (cells - i) * side + cells),
    ...along.map((i) => cells - i)
  ];
}

function tileIndex(cells: number, stride: number): BufferAttribute {
  const side = cells + 1;
  const indices: number[] = [];
  for (let row = 0; row < cells; row += stride) {
    for (let column = 0; column < cells; column += stride) {
      const a = row * side + column;
      const c = a + stride * side;
      indices.push(a, c, a + stride, a + stride, c, c + stride);
    }
  }
  const border = borderOf(cells);
  for (let index = 0; index < border.length; index += stride) {
    const next = (index + stride) % border.length;
    const [a, b] = [border[index], border[next]];
    const [low, lowNext] = [side * side + index, side * side + next];
    indices.push(a, low, b, b, low, lowNext);
  }
  return new BufferAttribute(Uint16Array.from(indices), 1);
}
