import { add, acrossAxes, along, clamp, cross, dot, lerp, normalize, scale, smoothstep, sub, TAU, type Vec3 } from '../core/math';
import { MeshWriter, computeNormals, type PlantMesh } from '../core/mesh';
import { hashUnit } from '../core/random';
import type { Limb } from './TreeSkeleton';
import type { TreeShape } from './TreeShape';

export interface WoodDetail {
  /** Sides of the thickest trunk; thinner wood gets fewer. */
  readonly sides: number;
  /** Highest order of limb that is drawn. */
  readonly orders: number;
  /** Keep every n-th ring. */
  readonly skip: number;
}

/** Metres of bark in one repeat of its picture. */
const BARK_METRES = 1.1;
const ROOTS = 5;
/** Metres of a flare's fall, in trunk radii. */
const FLARE_RADII = 3.2;
/** Rings a trunk keeps at any level, as far as it has them. */
const TRUNK_RINGS = 7;

function sidesFor(limb: Limb, { sides }: WoodDetail, thickest: number, flutes: number): number {
  if (limb.order >= 2) {
    return 3;
  }
  if (flutes > 0 && limb.order === 0 && limb.parentRadius === 0) {
    return Math.max(sides, Math.round(flutes * (sides >= 18 ? 5 : sides >= 8 ? 4 : 1.6)));
  }
  const share = Math.sqrt(limb.radii[0] / Math.max(thickest, 1e-4));
  return Math.max(3, Math.round(sides * clamp(share, 0.2, 1)));
}

/** Extra rings near the ground, where the roots curve out. */
function withFoot(limb: Limb, flare: number): Limb {
  if (limb.order !== 0 || limb.parentRadius > 0 || flare <= 0.05) {
    return limb;
  }
  const [foot, first] = limb.points;
  const extra = [0, 0.12, 0.28, 0.5].map((t) => along(foot, sub(first, foot), t));
  const radii = [0, 0.12, 0.28, 0.5].map((t) => lerp(limb.radii[0], limb.radii[1], t));
  return { ...limb, points: [...extra, ...limb.points.slice(1)], radii: [...radii, ...limb.radii.slice(1)] };
}

/** Repeats of the bark round a fluted trunk, whose skin is longer than its circle. */
const FLUTED_BARK = 3;
/** How far the ribs stand out of a fluted trunk, high above its flare. */
const FLUTE_DEPTH = 0.8;
/** Share of the light that furrows between the ribs lose. */
const FURROW_SHADE = 0.62;

/** Ribs of uneven size with narrow furrows between, 0..1. */
function fluted(angle: number, flutes: number, seed: number): number {
  const warped = angle * flutes + 1.1 * Math.sin(angle * 2 + seed) + 0.7 * Math.sin(angle * 3 - seed);
  const size = 0.72 + 0.28 * Math.sin(angle * 2 + seed * 1.7) * Math.cos(angle * 3 + seed);
  return size * Math.abs(Math.cos(warped / 2)) ** 0.75;
}

function writeLimb(writer: MeshWriter, source: Limb, shape: TreeShape, sides: number, skip: number, seed: number): void {
  const isTrunk = source.order === 0 && source.parentRadius === 0;
  const limb = withFoot(source, shape.flare);
  // A trunk of few rings keeps enough of them to stay a curve.
  const step = isTrunk ? Math.max(1, Math.min(skip, Math.floor(limb.points.length / TRUNK_RINGS))) : shape.crook > 0 && source.order <= 2 ? Math.min(skip, 2) : skip;
  const rows = limb.points.map((_, index) => index).filter((index) => (isTrunk && index < 4) || index % step === 0 || index === limb.points.length - 1);
  const start = writer.count;
  const repeats = Math.max(1, Math.round(((TAU * limb.radii[0]) / BARK_METRES) * (isTrunk && shape.flutes > 0 ? FLUTED_BARK : 1)));
  let [side] = acrossAxes(normalize(sub(limb.points[1], limb.points[0])));
  let travelled = 0;
  let previous = limb.points[0];
  for (const index of rows) {
    const place = limb.points[index];
    const course = normalize(sub(limb.points[Math.min(limb.points.length - 1, index + 1)], limb.points[Math.max(0, index - 1)]));
    // Rings lie level at the ground, so that wide roots do not tip out of it.
    const upright = isTrunk ? smoothstep(shape.trunkRadius * 4, shape.trunkRadius, place[1]) : 0;
    const heading = upright > 0 ? normalize([lerp(course[0], 0, upright), lerp(course[1], 1, upright), lerp(course[2], 0, upright)]) : course;
    // Carried along the limb, so its sides never twist.
    side = normalize(sub(side, scale(heading, dot(side, heading))));
    const up = cross(side, heading);
    travelled += Math.hypot(...sub(place, previous));
    previous = place;
    const t = index / (limb.points.length - 1);
    // A swelling where a limb leaves its parent.
    const collar = limb.parentRadius > 0 ? 1 + 0.45 * smoothstep(0.22, 0, t) : 1;
    const lift = clamp(place[1] / Math.max(0.01, shape.height));
    for (let corner = 0; corner <= sides; corner += 1) {
      const angle = ((corner % sides) / sides) * TAU;
      let radius = limb.radii[index] * collar;
      let lit = 1;
      if (isTrunk) {
        const above = Math.max(0, place[1]) / Math.max(shape.trunkRadius * FLARE_RADII * shape.flareHeight, 0.01);
        const root = shape.flutes > 0 ? fluted(angle, shape.flutes, seed) : 0.35 + 0.65 * Math.max(0, Math.cos(angle * ROOTS + seed % 7)) ** 1.6;
        radius *= 1 + shape.flare * root * Math.exp(-above * 2.6);
        if (shape.flutes > 0) {
          radius *= 1 + FLUTE_DEPTH * (root - 0.6) * Math.exp(-above * 0.55);
          lit = 1 - FURROW_SHADE * smoothstep(0.75, 0.1, root) * Math.exp(-above * 0.4);
        }
        radius *= 1 + 0.07 * shape.gnarl * Math.sin(angle * 3 + place[1] * 2.1 + seed);
      }
      const out: Vec3 = add(scale(side, Math.cos(angle)), scale(up, Math.sin(angle)));
      writer.positions.push(...along(place, out, radius));
      writer.normals.push(...out);
      writer.uvs.push((corner / sides) * repeats, travelled / BARK_METRES);
      // Light share, a tint of its own per limb, and moss on the shaded foot.
      const shade = lerp(0.55, 1, smoothstep(0, shape.trunkRadius * 2, place[1])) * (limb.order === 0 ? lit : lerp(0.62, 0.95, t));
      writer.colors.push(shade, hashUnit(seed, start, 3), smoothstep(1.4, 0, place[1]) * clamp(0.5 - out[2] * 0.5));
      writer.motion.push(lift ** 1.8, limb.order === 0 ? 0 : t * (limb.order === 1 ? 0.6 : 1) * lift, limb.phase, 0);
    }
  }
  const ring = sides + 1;
  for (let row = 0; row + 1 < rows.length; row += 1) {
    for (let corner = 0; corner < sides; corner += 1) {
      const a = start + row * ring + corner;
      writer.indices.push(a, a + ring, a + 1, a + 1, a + ring, a + ring + 1);
    }
  }
}

/** Normals of the real surface, joined again where a tube's seam lists a vertex twice. */
function surfaceNormals(mesh: PlantMesh): Float32Array {
  const normals = computeNormals(mesh.positions, mesh.indices);
  for (let at = 0; at < normals.length; at += 3) {
    // Tiny twigs can collapse; the outward guess is then better than nothing.
    if (normals[at] * mesh.normals[at] + normals[at + 1] * mesh.normals[at + 1] + normals[at + 2] * mesh.normals[at + 2] < 0.2) {
      normals.set(mesh.normals.subarray(at, at + 3), at);
    }
  }
  return normals;
}

export function buildWoodMesh(limbs: readonly Limb[], shape: TreeShape, detail: WoodDetail, seed: number): PlantMesh {
  const writer = new MeshWriter();
  const seams: (readonly [number, number, number])[] = [];
  for (const limb of limbs) {
    if (limb.order > detail.orders) {
      continue;
    }
    const sides = sidesFor(limb, detail, shape.trunkRadius, shape.flutes);
    const from = writer.count;
    writeLimb(writer, limb, shape, sides, detail.skip, seed);
    seams.push([from, writer.count, sides]);
  }
  const mesh = writer.finish();
  const normals = surfaceNormals(mesh);
  for (const [from, to, sides] of seams) {
    for (let first = from; first < to; first += sides + 1) {
      const last = first + sides;
      const joined = normalize([
        normals[first * 3] + normals[last * 3],
        normals[first * 3 + 1] + normals[last * 3 + 1],
        normals[first * 3 + 2] + normals[last * 3 + 2]
      ]);
      normals.set(joined, first * 3);
      normals.set(joined, last * 3);
    }
  }
  return { ...mesh, normals };
}
