import { smoothstep } from '../core/math';
import { computeNormals, type PlantMesh } from '../core/mesh';

type Attribute = 'positions' | 'uvs' | 'colors' | 'motion';
const SIZES: Readonly<Record<Attribute, number>> = { positions: 3, uvs: 2, colors: 3, motion: 4 };
const NAMES = Object.keys(SIZES) as Attribute[];

/** Points closer than this are one point, whichever leaf or tube they belong to. */
const WELD = 1e-4;
const MAX_PASSES = 6;

/** One exact number for a lattice point up to 65 536 steps from the origin. */
const latticeKey = (x: number, y: number, z: number): number =>
  ((x + 65536) * 131072 + (y + 65536)) * 131072 + (z + 65536);

const pairKey = (a: number, b: number): number => (a < b ? a * 0x4000000 + b : b * 0x4000000 + a);

/** Number every vertex by its place, so seams split and move together. */
function weld(positions: ArrayLike<number>): { ids: Uint32Array; count: number } {
  const ids = new Uint32Array(positions.length / 3);
  const seen = new Map<number, number>();
  for (let vertex = 0; vertex < ids.length; vertex += 1) {
    const at = vertex * 3;
    const key = latticeKey(
      Math.round(positions[at] / WELD),
      Math.round(positions[at + 1] / WELD),
      Math.round(positions[at + 2] / WELD)
    );
    let id = seen.get(key);
    if (id === undefined) {
      id = seen.size;
      seen.set(key, id);
    }
    ids[vertex] = id;
  }
  return { ids, count: seen.size };
}

function doubleArea(p: readonly number[], a: number, b: number, c: number): number {
  const [i, j, k] = [a * 3, b * 3, c * 3];
  const ux = p[j] - p[i];
  const uy = p[j + 1] - p[i + 1];
  const uz = p[j + 2] - p[i + 2];
  const vx = p[k] - p[i];
  const vy = p[k + 1] - p[i + 1];
  const vz = p[k + 2] - p[i + 2];
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
}

/**
 * Splits the largest triangles until there are about `target`. An edge splits on
 * both its sides or on neither, so no cracks or T-junctions open.
 */
export function subdivide(mesh: PlantMesh, target: number): PlantMesh {
  if (mesh.indices.length === 0 || mesh.indices.length / 3 >= target) {
    return mesh;
  }
  const lists = Object.fromEntries(NAMES.map((name) => [name, Array.from(mesh[name])])) as Record<Attribute, number[]>;
  let indices = Array.from(mesh.indices);
  for (let pass = 0; pass < MAX_PASSES && indices.length / 3 < target; pass += 1) {
    const { ids } = weld(lists.positions);
    const count = indices.length / 3;
    const areas = Array.from({ length: count }, (_, t) => ({
      t,
      area: doubleArea(lists.positions, indices[t * 3], indices[t * 3 + 1], indices[t * 3 + 2])
    })).sort((a, b) => b.area - a.area || a.t - b.t);
    const marked = new Set<number>();
    const picks = Math.min(count, Math.ceil((target - count) / 3) + 1);
    for (let pick = 0; pick < picks; pick += 1) {
      const at = areas[pick].t * 3;
      const [a, b, c] = [ids[indices[at]], ids[indices[at + 1]], ids[indices[at + 2]]];
      marked.add(pairKey(a, b)).add(pairKey(b, c)).add(pairKey(c, a));
    }
    const middles = new Map<number, number>();
    const middle = (a: number, b: number): number => {
      const key = pairKey(a, b);
      let vertex = middles.get(key);
      if (vertex === undefined) {
        vertex = lists.positions.length / 3;
        for (const name of NAMES) {
          const size = SIZES[name];
          for (let part = 0; part < size; part += 1) {
            lists[name].push((lists[name][a * size + part] + lists[name][b * size + part]) / 2);
          }
        }
        middles.set(key, vertex);
      }
      return vertex;
    };
    const next: number[] = [];
    for (let t = 0; t < count; t += 1) {
      const v = [indices[t * 3], indices[t * 3 + 1], indices[t * 3 + 2]];
      const split = v.map((vertex, side) => marked.has(pairKey(ids[vertex], ids[v[(side + 1) % 3]])));
      const splits = Number(split[0]) + Number(split[1]) + Number(split[2]);
      if (splits === 0) {
        next.push(...v);
      } else if (splits === 3) {
        const [ab, bc, ca] = [middle(v[0], v[1]), middle(v[1], v[2]), middle(v[2], v[0])];
        next.push(v[0], ab, ca, ab, v[1], bc, ca, bc, v[2], ab, bc, ca);
      } else if (splits === 1) {
        const from = split.indexOf(true);
        const [a, b, c] = [v[from], v[(from + 1) % 3], v[(from + 2) % 3]];
        const m = middle(a, b);
        next.push(a, m, c, m, b, c);
      } else {
        const from = (split.indexOf(false) + 2) % 3;
        const [a, b, c] = [v[from], v[(from + 1) % 3], v[(from + 2) % 3]];
        const [ab, ca] = [middle(a, b), middle(c, a)];
        next.push(a, ab, ca, ab, b, c, ab, c, ca);
      }
    }
    indices = next;
  }
  const positions = Float32Array.from(lists.positions);
  const packed = Uint32Array.from(indices);
  return {
    positions,
    normals: computeNormals(positions, packed),
    uvs: Float32Array.from(lists.uvs),
    colors: Float32Array.from(lists.colors),
    motion: Float32Array.from(lists.motion),
    indices: packed
  };
}

function relief(x: number, y: number, z: number, seed: number, frequency: number): number {
  const s = seed * 0.173;
  const wide =
    Math.sin(x * frequency + y * frequency * 0.67 + z * frequency * 0.53 + s) *
    Math.cos(y * frequency * 1.13 - z * frequency * 0.89 + s * 0.6);
  const middle = Math.sin(x * frequency * 2.11 - z * frequency * 1.77 + y * frequency * 1.37 + s * 1.4) * 0.45;
  const fine = Math.cos(y * frequency * 3.43 + x * frequency * 2.91 + z * frequency * 2.57 - s * 1.1) * 0.22;
  return (wide + middle + fine) / 1.67;
}

/** Pushes the surface in and out by millimetres, the same on both sides of a seam. */
export function addRelief(mesh: PlantMesh, amplitude: number, frequency: number, seed: number): PlantMesh {
  const { ids, count } = weld(mesh.positions);
  const normals = new Float32Array(count * 3);
  for (let vertex = 0; vertex < ids.length; vertex += 1) {
    for (let axis = 0; axis < 3; axis += 1) {
      normals[ids[vertex] * 3 + axis] += mesh.normals[vertex * 3 + axis];
    }
  }
  const positions = new Float32Array(mesh.positions);
  for (let vertex = 0; vertex < ids.length; vertex += 1) {
    const at = vertex * 3;
    const from = ids[vertex] * 3;
    const size = Math.hypot(normals[from], normals[from + 1], normals[from + 2]);
    if (size < 1e-5) {
      continue;
    }
    const [x, y, z] = [mesh.positions[at], mesh.positions[at + 1], mesh.positions[at + 2]];
    // Quantised so that welded points read the same noise.
    const push =
      (relief(Math.round(x / WELD) * WELD, Math.round(y / WELD) * WELD, Math.round(z / WELD) * WELD, seed, frequency) *
        amplitude *
        smoothstep(-0.06, 0.14, y)) /
      size;
    positions[at] += normals[from] * push;
    positions[at + 1] += normals[from + 1] * push;
    positions[at + 2] += normals[from + 2] * push;
  }
  return { ...mesh, positions, normals: computeNormals(positions, mesh.indices) };
}

const CELL = 0.14;
const REACH = 0.33;
const FULL_SHADE = 9;

/**
 * Darkens colours where the plant meets the soil and where its own parts crowd
 * together, once per plant, so no renderer has to find that shade every frame.
 */
export function bakeOcclusion(mesh: PlantMesh, strength = 0.42, darkest = 0.36): PlantMesh {
  const { positions, normals } = mesh;
  const cells = new Map<number, number[]>();
  const seen = new Set<number>();
  for (let at = 0; at < positions.length; at += 3) {
    const [x, y, z] = [positions[at], positions[at + 1], positions[at + 2]];
    const place = latticeKey(Math.round(x * 20), Math.round(y * 20), Math.round(z * 20));
    if (seen.has(place)) {
      continue;
    }
    seen.add(place);
    const key = latticeKey(Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL));
    const cell = cells.get(key);
    if (cell === undefined) {
      cells.set(key, [x, y, z]);
    } else {
      cell.push(x, y, z);
    }
  }
  const colors = new Float32Array(mesh.colors);
  for (let at = 0; at < positions.length; at += 3) {
    const [x, y, z] = [positions[at], positions[at + 1], positions[at + 2]];
    const [nx, ny, nz] = [normals[at], normals[at + 1], normals[at + 2]];
    const [cx, cy, cz] = [Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL)];
    let crowd = 0;
    for (let step = 0; step < 27 && crowd < FULL_SHADE; step += 1) {
      const cell = cells.get(latticeKey(cx + (step % 3) - 1, cy + (Math.floor(step / 3) % 3) - 1, cz + Math.floor(step / 9) - 1));
      if (cell === undefined) {
        continue;
      }
      for (let other = 0; other < cell.length; other += 3) {
        const dx = cell[other] - x;
        const dy = cell[other + 1] - y;
        const dz = cell[other + 2] - z;
        const facing = dx * nx + dy * ny + dz * nz;
        if (facing <= 0) {
          continue;
        }
        const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (distance > 0.035 && distance < REACH && facing > distance * 0.15) {
          crowd += (facing / distance) * (1 - distance / REACH);
        }
      }
    }
    const soil = 0.56 + 0.44 * smoothstep(-0.04, 0.36, y);
    const sky = 0.88 + 0.12 * Math.max(-0.2, ny);
    const cavity = 1 - strength * Math.min(1, crowd / FULL_SHADE);
    const shade = Math.max(darkest, soil * sky * cavity);
    colors[at] *= shade;
    colors[at + 1] *= shade;
    colors[at + 2] *= shade;
  }
  return { ...mesh, colors };
}
