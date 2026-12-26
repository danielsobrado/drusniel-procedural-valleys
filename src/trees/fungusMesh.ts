import { add, along, clamp, cross, GOLDEN_ANGLE, lerp, normalize, scale, smoothstep, TAU, type Vec3 } from '../core/math';
import { computeNormals, MeshWriter, type PlantMesh } from '../core/mesh';
import { hashUnit } from '../core/random';
import type { TreeShape, TreeSpecies } from './TreeShape';

/** Added to u on a cap, so that a shader can tell its skin from the stem's. */
export const CAP_PICTURE = 4;

export const isFungus = ({ bark }: Pick<TreeSpecies, 'bark'>): boolean => bark === 'fungus';

interface FungusDetail {
  readonly sides: number;
  readonly stem: number;
  /** Rings of the cap above its rim, and below it. */
  readonly dome: number;
  readonly gills: number;
  /** Share of threads and of smaller fungi that stay. */
  readonly keep: number;
}

const DETAILS: readonly FungusDetail[] = [
  { sides: 32, stem: 10, dome: 8, gills: 4, keep: 1 },
  { sides: 26, stem: 6, dome: 6, gills: 3, keep: 0.75 },
  { sides: 12, stem: 4, dome: 4, gills: 2, keep: 0.4 },
  { sides: 8, stem: 3, dome: 3, gills: 1, keep: 0.15 }
];

interface Body {
  readonly foot: Vec3;
  readonly heading: Vec3;
  readonly height: number;
  readonly radius: number;
  readonly cap: number;
  readonly threads: number;
  readonly key: number;
}

/** One skin of rings; `at` gives a place, and shade, tint and glow. */
function writeSkin(writer: MeshWriter, rows: number, sides: number, picture: number, at: (angle: number, row: number, side: number) => { place: Vec3; tones: Vec3 }, bend: (place: Vec3) => number): void {
  const start = writer.count;
  for (let row = 0; row <= rows; row += 1) {
    for (let side = 0; side <= sides; side += 1) {
      const { place, tones } = at((side / sides) * TAU, row / rows, side % sides);
      writer.positions.push(...place);
      writer.uvs.push(picture + (side / sides) * 2, (row / rows) * 2);
      writer.colors.push(...tones);
      writer.motion.push(bend(place), 0, 0, 0);
    }
  }
  const across = sides + 1;
  for (let row = 0; row < rows; row += 1) {
    for (let side = 0; side < sides; side += 1) {
      const a = start + row * across + side;
      // Skins of a cap and of threads are written from the top down, a stem from its foot up.
      writer.indices.push(...(picture === 0 ? [a, a + across, a + 1, a + 1, a + across, a + across + 1] : [a, a + 1, a + across, a + 1, a + across + 1, a + across]));
    }
  }
}

function writeBody(writer: MeshWriter, { foot, heading, height, radius, cap, threads, key }: Body, shape: TreeShape, detail: FungusDetail, seed: number): void {
  const draw = (...keys: readonly number[]): number => hashUnit(seed, 720, key, ...keys);
  const { crownBase, leafDroop, sweep, gnarl, flare, lopsided } = shape;
  const turn = draw(1) * TAU;
  const bowTo: Vec3 = [Math.cos(turn), 0, Math.sin(turn)];
  const deep = height * (1 - crownBase);
  const middle = (t: number): Vec3 => along(along(foot, heading, height * t), bowTo, Math.sin(t * Math.PI) * sweep * height * 0.12);
  const bend = (place: Vec3): number => clamp(place[1] / Math.max(shape.height, 0.01)) ** 1.8;
  const seat = 1 - (1 - crownBase) * 0.45;
  writeSkin(writer, detail.stem, detail.sides, 0, (angle, t) => {
    const swell = 1 + flare * (1 - t) ** 7 + 0.35 * smoothstep(0.82, 1, t) + (draw(2, Math.round(t * 6)) - 0.5) * gnarl * 0.3;
    const rib = 1 + Math.cos(angle * 7 + draw(3) * TAU) * 0.06 * (1 - t);
    const out = radius * lerp(1, 0.62, t) * swell * rib;
    const centre = middle(t * seat);
    return { place: [centre[0] + Math.cos(angle) * out, centre[1], centre[2] + Math.sin(angle) * out], tones: [lerp(0.5, 1, smoothstep(0, 0.25, t)), draw(4), 0.16 * t ** 3] };
  }, bend);

  // The cap leans a little and its rim is never a true circle.
  const up = normalize(add(heading, scale(bowTo, lopsided * 0.45)));
  const right = normalize(cross(up, [0.01, 0, 1]));
  const ahead = cross(right, up);
  const top = middle(1);
  const waves = [3, 5, 8].map((count, index) => ({ count, shift: draw(5, index) * TAU, size: gnarl * [0.07, 0.05, 0.03][index] }));
  const rimAt = (angle: number): number => cap * waves.reduce((sum, { count, shift, size }) => sum + Math.cos(angle * count + shift) * size, 1);
  const onCap = (angle: number, out: number, down: number): Vec3 => add(top, add(scale(up, -down), add(scale(right, Math.cos(angle) * out), scale(ahead, Math.sin(angle) * out))));
  const droop = (share: number, angle: number): number => leafDroop * cap * 0.55 * share ** 4 * (1 + 0.5 * Math.cos(angle * 5 + draw(6) * TAU) * gnarl);
  const domeAt = (angle: number, share: number): Vec3 => onCap(angle, rimAt(angle) * Math.sin(share * Math.PI * 0.5), deep * (1 - Math.cos(share * Math.PI * 0.5)) * 0.8 + droop(share, angle));
  writeSkin(writer, detail.dome, detail.sides, CAP_PICTURE, (angle, share) => ({ place: domeAt(angle, share), tones: [lerp(0.8, 1, share), draw(7), 0.1 + 0.9 * smoothstep(0.86, 1, share)] }), bend);
  // Gills from the rim back to the stem: every other fold is bright.
  writeSkin(writer, detail.gills, detail.sides, CAP_PICTURE, (angle, share, side) => {
    const rim = domeAt(angle, 1);
    const inner = middle(seat);
    const lift = Math.sin(share * Math.PI * 0.5) * deep * 0.32;
    const fold = side % 2 === 0 ? 0 : cap * 0.03 * Math.sin(share * Math.PI);
    return { place: [lerp(rim[0], inner[0], share * 0.96), lerp(rim[1], inner[1], share) + lift * (1 - share) - fold, lerp(rim[2], inner[2], share * 0.96)], tones: [0.9, draw(8), (side % 2 === 0 ? 1 : 0.55) * lerp(1, 0.55, share)] };
  }, bend);

  const count = Math.round(threads * detail.keep);
  for (let thread = 0; thread < count; thread += 1) {
    const angle = thread * GOLDEN_ANGLE + draw(9, thread);
    const inside = 0.42 + 0.58 * Math.sqrt(draw(10, thread));
    const rim = domeAt(angle, 1);
    const centre = middle(seat);
    const from: Vec3 = [lerp(centre[0], rim[0], inside), lerp(centre[1], rim[1], inside) + deep * 0.1, lerp(centre[2], rim[2], inside)];
    const length = Math.min(from[1] * 0.8, shape.vineLength * height * (0.35 + 0.65 * draw(11, thread)));
    const thick = Math.max(0.012, cap * 0.006);
    writeSkin(writer, 2, 3, CAP_PICTURE, (at, share) => {
      const bead = share > 0.9 ? 2.4 : 1 - share * 0.5;
      return { place: [from[0] + Math.cos(at) * thick * bead, from[1] - length * share, from[2] + Math.sin(at) * thick * bead], tones: [1, 0.5, 0.35 + 0.65 * share] };
    }, bend);
  }
}

/**
 * A fungus from the numbers of a tree. The cap takes the height above `crownBase` and is `crownWidth` wide; `leafDroop`
 * hangs its rim and `lopsided` tilts it, `vines` threads of `vineLength` hang from its gills, `tiers` smaller caps sit on
 * the stem and `stems` counts the fungi of one foot. Colours hold shade, tint and glow.
 */
export function buildFungusMesh(shape: TreeShape, seed: number, level: number): PlantMesh {
  const detail = DETAILS[Math.min(DETAILS.length - 1, Math.max(0, level))];
  const { height, trunkRadius, crownWidth, lean, stems, tiers, vines } = shape;
  const draw = (...keys: readonly number[]): number => hashUnit(seed, 721, ...keys);
  const writer = new MeshWriter();
  const turn = draw(1) * TAU;
  const heading = normalize([Math.cos(turn) * lean, 1, Math.sin(turn) * lean]);
  const foot: Vec3 = [0, -trunkRadius * 0.4, 0];
  writeBody(writer, { foot, heading, height, radius: trunkRadius, cap: crownWidth * height, threads: vines, key: 0 }, shape, detail, seed);
  for (let tier = 0; tier < Math.round(tiers); tier += 1) {
    const angle = turn + 2 + tier * GOLDEN_ANGLE;
    const rise = height * (0.28 + 0.36 * (tier / Math.max(1, tiers)));
    const out: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
    writeBody(writer, { foot: add(along(foot, heading, rise), scale(out, trunkRadius * 0.3)), heading: normalize([out[0] * 0.9, 1, out[2] * 0.9]), height: height * 0.16, radius: trunkRadius * 0.3, cap: crownWidth * height * (0.24 + 0.12 * draw(2, tier)), threads: 0, key: 20 + tier }, shape, detail, seed);
  }
  const others = Math.round((Math.round(stems) - 1) * Math.max(detail.keep, 0.3));
  for (let stem = 0; stem < others; stem += 1) {
    const angle = turn + stem * GOLDEN_ANGLE + draw(3, stem) * 0.6;
    const share = 0.25 + 0.5 * draw(4, stem);
    const away = trunkRadius * 1.4 + crownWidth * height * (0.35 + 0.75 * draw(5, stem));
    writeBody(writer, { foot: [Math.cos(angle) * away, -trunkRadius * 0.3, Math.sin(angle) * away], heading: normalize([Math.cos(angle) * 0.18, 1, Math.sin(angle) * 0.18]), height: height * share, radius: trunkRadius * lerp(0.35, 0.8, share), cap: crownWidth * height * share, threads: vines * 0.3, key: 40 + stem }, shape, detail, seed);
  }
  const mesh = writer.finish();
  return { ...mesh, normals: computeNormals(mesh.positions, mesh.indices) };
}
