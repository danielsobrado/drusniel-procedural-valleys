import { Rgb } from '../core/color';
import { acrossAxes, clamp, fract, normalize, rotateEuler, sub, TAU, type Point, type Vec3 } from '../core/math';
import { computeNormals, type PlantMesh } from '../core/mesh';
import { along, curve } from './path';
import { addRelief, bakeOcclusion, subdivide } from './refine';

export interface TubeOptions {
  readonly colorBase: Rgb;
  readonly colorTip?: Rgb;
  readonly fluteCount?: number;
  readonly fluteDepth?: number;
  readonly twist?: number;
  readonly capStart?: boolean;
  readonly capEnd?: boolean;
}

export interface LeafOptions {
  readonly origin?: Point;
  readonly yaw?: number;
  readonly pitch?: number;
  readonly roll?: number;
  readonly length?: number;
  readonly width?: number;
  readonly arch?: number;
  readonly cup?: number;
  readonly segments?: number;
  readonly serration?: number;
  readonly colorBase: Rgb;
  readonly colorTip?: Rgb;
}

/** Rows of corners between one side vein and the next, as shares of the way. Close to the vein, so that it stays thin. */
const VEIN_ROWS = [0, 0.2, 0.6] as const;

export interface VeinedLeafOptions {
  readonly origin: Point;
  readonly yaw: number;
  /** Rise of the midrib at its foot, and how far it bends down until the tip, in radians. */
  readonly pitch: number;
  readonly bend: number;
  readonly roll?: number;
  readonly length: number;
  readonly width: number;
  /** Width of the foot against the widest part: 0 is a lance, 0.8 a heart. */
  readonly heart?: number;
  /** Side veins on each half, and how deep the leaf folds between them, as a share of its width. */
  readonly veins: number;
  readonly pleat?: number;
  /** Waves along the edge, and how far the edges hang, as shares of the width. */
  readonly ruffle?: number;
  readonly sag?: number;
  readonly colorBase: Rgb;
  readonly colorTip: Rgb;
  readonly colorVein: Rgb;
}

export interface BlossomOptions {
  readonly center?: Point;
  readonly radius?: number;
  readonly petals?: number;
  readonly tilt?: Point;
  readonly colorPetal: Rgb;
  readonly colorCore: Rgb;
  readonly cupDepth?: number;
}

export interface CollarOptions {
  readonly center?: Point;
  readonly radius?: number;
  readonly height?: number;
  readonly sides?: number;
  readonly colorBase: Rgb;
  readonly colorTop?: Rgb;
}

export interface BlobOptions {
  readonly center?: Point;
  readonly radiusX?: number;
  readonly radiusY?: number;
  readonly radiusZ?: number;
  readonly rings?: number;
  readonly sides?: number;
  readonly ribAmp?: number;
  readonly ribFreq?: number;
  readonly phase?: number;
  readonly tilt?: Point;
  readonly colorBase: Rgb;
  readonly colorTop?: Rgb;
}

export interface BellOptions {
  readonly origin: Point;
  readonly yaw: number;
  /** 1 is a foxglove bell, 7 cm long. */
  readonly size: number;
  /** Colour by share of the length, and at the points of the lip. */
  readonly color: (share: number, lip: boolean) => Rgb;
}

export interface SlabOptions {
  readonly center: Point;
  readonly size: number;
  readonly thickness: number;
  readonly tilt: Point;
  readonly outline: readonly (readonly [number, number])[];
  readonly color: Rgb;
  readonly edge: Rgb;
}

export interface PrismOptions {
  readonly base?: Point;
  readonly height?: number;
  readonly radiusX?: number;
  readonly radiusZ?: number;
  readonly sides?: number;
  readonly tiers?: number;
  readonly tilt?: Point;
  readonly colorBase: Rgb;
  readonly colorTip?: Rgb;
  readonly taper?: number;
}

export interface SurfaceOptions {
  readonly rows: number;
  readonly sides: number;
  /** The skin at a share round it and a share along it. */
  readonly at: (round: number, along: number) => { readonly place: Point; readonly color: Rgb };
}

/** How finely a plant is meshed; the design does not change, only its triangles. */
export interface MeshDetail {
  /** Share of the authored rings, sides and leaf segments. */
  readonly rings: number;
  /** Share of the leaves kept; those left grow to cover for the rest. */
  readonly leaves: number;
  /** Seen from a hand's breadth: rounder curves and every hair. */
  readonly portrait: boolean;
}

const WHOLE: MeshDetail = { rings: 1, leaves: 1, portrait: false };
/** Triangles a rough skin needs. */
const ROUGH_TRIANGLES = 15200;
/** Metres of radius below which a stem is a mere line from a few steps away. */
const THIN = 0.0045;
/** Metres of radius below which a berry needs few corners. */
const TINY = 0.014;
/** Step that spreads the leaves that are left out evenly over the plant. */
const GOLDEN_SHARE = 0.6180339887;

/**
 * Builds plants from stems, leaves, blossoms and mounds, ported from the world
 * builder. It differs in three ways: it holds plain arrays instead of Three.js
 * objects, records how every vertex moves in the wind, and can build the same
 * plant with fewer triangles for distant views.
 */
export class OrganicMeshBuilder {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly uvs: number[] = [];
  private readonly motion: number[] = [];
  private readonly indices: number[] = [];
  private leafCount = 0;
  private flutter = 0;
  private phase = 0;

  public constructor(private readonly detail: MeshDetail = WHOLE) {}

  private get vertexCount(): number {
    return this.positions.length / 3;
  }

  private rounds(count: number, fewest: number): number {
    return Math.min(count, Math.max(fewest, Math.round(count * this.detail.rings)));
  }

  /** Up close, curves need more corners than plants were drawn with. */
  private get finer(): number {
    return this.detail.portrait ? 1.7 : 1;
  }

  /** Whether the n-th of many small parts is still there at this level. */
  public keeps(index: number): boolean {
    return this.detail.leaves >= 1 || fract((index + 1) * GOLDEN_SHARE) <= this.detail.leaves;
  }

  /** Whether parts of a few millimetres are still worth drawing one by one. */
  public get keepsSmall(): boolean {
    return this.detail.leaves >= 0.5;
  }

  /** How much larger the parts that stay have to be. */
  public get grown(): number {
    return this.detail.leaves < 1 ? this.detail.leaves ** -0.35 : 1;
  }

  private vertex([x, y, z]: Point, color: Rgb, u = 0, v = 0): number {
    this.positions.push(x, y, z);
    this.colors.push(color.r, color.g, color.b);
    this.uvs.push(u, v);
    this.motion.push(0, 0, this.phase, this.flutter);
    return this.vertexCount - 1;
  }

  private tri(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }

  private quad(a: number, b: number, c: number, d: number): void {
    this.indices.push(a, b, c, a, c, d);
  }

  private connectGrid(first: number, rows: number, sides: number): void {
    for (let row = 0; row + 1 < rows; row += 1) {
      for (let side = 0; side < sides; side += 1) {
        const next = (side + 1) % sides;
        const a = first + row * sides + side;
        const b = first + row * sides + next;
        this.indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
  }

  /** A fluted stem, root, cane or gnarled trunk along waypoints. */
  public addTube(
    waypoints: readonly Point[],
    waypointRadii: readonly number[] | number,
    authoredSides: number,
    { colorBase, colorTip = colorBase, fluteCount = 0, fluteDepth = 0, twist = 0, capStart = false, capEnd = true }: TubeOptions
  ): void {
    const widest = typeof waypointRadii === 'number' ? waypointRadii : Math.max(...waypointRadii);
    const thin = widest < THIN;
    if (thin && this.detail.leaves < 0.5) {
      return;
    }
    const portrait = this.detail.portrait;
    const sides = thin && !portrait ? 3 : this.rounds(Math.round(authoredSides * this.finer), 3);
    const start = this.vertexCount;
    const steps = waypoints.length < 3 || this.detail.rings < 1 ? 1 : portrait ? (thin ? 2 : 3) : thin ? 1 : 2;
    const rows = (waypoints.length - 1) * steps + 1;
    const path = curve(waypoints);
    const points = steps === 1 ? waypoints : Array.from({ length: rows }, (_, row) => path.at(row / (rows - 1)));
    const radii = steps === 1 || typeof waypointRadii === 'number' ? waypointRadii : points.map((_, row) => along(waypointRadii, row / (rows - 1)));
    const flutes = sides >= fluteCount * 1.5 ? fluteDepth : 0;
    const color = new Rgb();
    this.phase = fract(points[rows - 1][0] * 3.7 + points[rows - 1][2] * 5.3);
    for (let row = 0; row < rows; row += 1) {
      const t = rows > 1 ? row / (rows - 1) : 0;
      const place = points[row];
      const [across, up] = acrossAxes(normalize(sub(points[Math.min(rows - 1, row + 1)], points[Math.max(0, row - 1)])));
      const base = typeof radii === 'number' ? radii * (1 - t * 0.4) : radii[row];
      color.copy(colorBase).lerp(colorTip, t);
      for (let side = 0; side < sides; side += 1) {
        const angle = (side / sides) * TAU;
        const radius = base * (1 + flutes * Math.sin(angle * fluteCount + t * twist));
        const c = Math.cos(angle) * radius;
        const s = Math.sin(angle) * radius;
        this.vertex(
          [place[0] + across[0] * c + up[0] * s, place[1] + across[1] * c + up[1] * s, place[2] + across[2] * c + up[2] * s],
          color,
          side / sides,
          t
        );
      }
    }
    this.connectGrid(start, rows, sides);
    if (capStart) {
      const centre = this.vertex(points[0], colorBase, 0.5, 0.5);
      for (let side = 0; side < sides; side += 1) {
        this.tri(centre, start + side, start + ((side + 1) % sides));
      }
    }
    if (capEnd) {
      const last = start + (rows - 1) * sides;
      const centre = this.vertex(points[rows - 1], colorTip, 0.5, 0.5);
      for (let side = 0; side < sides; side += 1) {
        this.tri(centre, last + ((side + 1) % sides), last + side);
      }
    }
  }

  /** A spine or thorn: three faces that meet in a point. */
  public addSpike(from: Point, to: Point, radius: number, color: Rgb, tip = color): void {
    const [side, up] = acrossAxes(normalize(sub(to, from)));
    this.phase = fract(from[0] * 3.7 + from[2] * 5.3);
    const point = this.vertex(to, tip, 0.5, 1);
    const foot = [0, 1, 2].map((corner) => {
      const c = Math.cos((corner / 3) * TAU) * radius;
      const s = Math.sin((corner / 3) * TAU) * radius;
      return this.vertex([from[0] + side[0] * c + up[0] * s, from[1] + side[1] * c + up[1] * s, from[2] + side[2] * c + up[2] * s], color);
    });
    foot.forEach((corner, index) => this.tri(corner, point, foot[(index + 1) % 3]));
  }

  /** Any closed skin along a line: bark, the ribs of a cactus, a broken stump. */
  public addSurface({ rows: authoredRows, sides: authoredSides, at }: SurfaceOptions): void {
    const finer = this.detail.portrait ? 2.4 : 1;
    const rows = this.rounds(Math.round(authoredRows * finer), 4);
    const sides = this.rounds(Math.round(authoredSides * finer), 5);
    const start = this.vertexCount;
    for (let row = 0; row < rows; row += 1) {
      for (let side = 0; side < sides; side += 1) {
        const { place, color } = at(side / sides, row / (rows - 1));
        if (row + side === 0) {
          this.phase = fract(place[0] * 3.7 + place[2] * 5.3);
        }
        this.vertex(place, color, side / sides, row / (rows - 1));
      }
    }
    this.connectGrid(start, rows, sides);
  }

  /** A double-curved leaf with a creased midrib, laid from `origin` along yaw and pitch. */
  public addSculptedLeaf({
    origin = [0, 0, 0],
    yaw = 0,
    pitch = 0.35,
    roll = 0,
    length = 0.35,
    width = 0.14,
    arch = length * 0.2,
    cup = width * 0.18,
    segments: authored = 6,
    serration = 0,
    colorBase,
    colorTip = colorBase
  }: LeafOptions): void {
    const { leaves } = this.detail;
    this.leafCount += 1;
    if (leaves < 1 && fract(this.leafCount * GOLDEN_SHARE) > leaves) {
      return;
    }
    const grown = leaves < 1 ? leaves ** -0.35 : 1;
    const segments = this.rounds(Math.round(authored * this.finer), 2);
    const [cy, sy, cp, sp, cr, sr] = [yaw, pitch, roll].flatMap((angle) => [Math.cos(angle), Math.sin(angle)]);
    const place = (x: number, y: number, z: number): Vec3 => {
      const ry = y * cr - z * sr;
      const rz = y * sr + z * cr;
      const px = x * cp - ry * sp;
      return [origin[0] + px * cy - rz * sy, origin[1] + x * sp + ry * cp, origin[2] + px * sy + rz * cy];
    };
    const color = new Rgb();
    const rib = new Rgb();
    const first = this.vertexCount;
    this.phase = fract(yaw * 0.731 + origin[1] * 2.3 + this.leafCount * GOLDEN_SHARE);
    if (!this.keepsSmall) {
      // A speck of colour: one diamond.
      // Slender leaves stay so: grown wide, a reed would turn into an agave.
      const [reach, half] = [length * Math.min(grown, 1.15), width * (width < length * 0.08 ? 0.8 : grown) * 0.5];
      const middle = color.copy(colorBase).lerp(colorTip, 0.5).clone();
      this.flutter = 0.5;
      this.vertex(place(0, 0, 0), colorBase, 0.5, 0);
      this.vertex(place(reach * 0.45, arch * 0.7, -half), middle, 0, 0.45);
      this.vertex(place(reach, arch * -0.65, 0), colorTip, 0.5, 1);
      this.vertex(place(reach * 0.45, arch * 0.7, half), middle, 1, 0.45);
      this.quad(first, first + 3, first + 2, first + 1);
      this.flutter = 0;
      return;
    }
    for (let row = 0; row <= segments; row += 1) {
      const t = row / segments;
      const reach = t * length * grown;
      const drop = arch * (Math.sin(t * Math.PI) - t * t * 0.65);
      // sin(π) is a hair below zero, which a fractional power cannot take.
      const profile = Math.max(0, Math.sin(t ** 0.95 * Math.PI)) ** 0.72;
      const toothed = serration > 0 && row > 0 && row < segments;
      const tooth = toothed ? 1 + (row % 2 === 0 ? serration : -serration * 0.5) : 1;
      const half = width * grown * 0.5 * (0.035 + 0.965 * profile) * tooth;
      const crease = Math.min(cup, width * 0.16) * profile;
      const curl = half * Math.sin(yaw + t * Math.PI) * 0.16;
      this.flutter = t;
      color.copy(colorBase).lerp(colorTip, t);
      this.vertex(place(reach, drop + crease - curl, -half), color, 0, t);
      this.vertex(place(reach, drop, 0), rib.copy(color).multiplyScalar(1.12), 0.5, t);
      this.vertex(place(reach, drop + crease + curl, half), color, 1, t);
      if (row > 0) {
        const previous = first + (row - 1) * 3;
        this.quad(previous, previous + 1, previous + 4, previous + 3);
        this.quad(previous + 1, previous + 2, previous + 5, previous + 4);
      }
    }
    this.flutter = 0;
  }

  /**
   * A large leaf with a pale midrib and side veins. Rows of corners follow the
   * veins, so colour and folds need no picture. Their v counts the veins.
   */
  public addVeinedLeaf({ origin, yaw, pitch, bend, roll = 0, length, width, heart = 0, veins: authored, pleat = 0.035, ruffle = 0.05, sag = 0.12, colorBase, colorTip, colorVein }: VeinedLeafOptions): void {
    const veins = this.rounds(Math.round(authored * this.finer), 2);
    const [parts, halves] = this.detail.portrait ? [VEIN_ROWS, 4] : this.detail.rings >= 1 ? [VEIN_ROWS, 3] : this.detail.rings >= 0.5 ? [VEIN_ROWS, 1] : [VEIN_ROWS.slice(0, 1), 1];
    const rows = veins * parts.length;
    const columns = halves * 2 + 1;
    const first = this.vertexCount;
    const [cy, sy, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(roll), Math.sin(roll)];
    this.phase = fract(yaw * 0.731 + origin[1] * 2.3 + first * GOLDEN_SHARE);
    const color = new Rgb();
    let [out, up, before] = [0, 0, 0];
    for (let row = 0; row <= rows; row += 1) {
      const part = row % parts.length;
      const t = (Math.floor(row / parts.length) + parts[part]) / veins;
      const slope = pitch - bend * t ** 1.3;
      out += Math.cos(slope) * length * (t - before);
      up += Math.sin(slope) * length * (t - before);
      before = t;
      const lance = Math.sin(Math.PI * Math.min(1, t * 0.965 + 0.03)) ** 0.8;
      const heartShape = Math.sqrt(Math.max(0, 1 - t ** 1.7)) * (0.82 + 0.18 * Math.sin(Math.PI * Math.min(1, t * 1.8)));
      const half = Math.max(0.004, (lance + (heartShape - lance) * heart) * width * 0.5);
      const onVein = part === 0;
      for (let column = 0; column < columns; column += 1) {
        const s = column / halves - 1;
        const away = Math.abs(s);
        // Lobes of a heart reach back past the stalk; veins run forward to the tip.
        const ahead = half * away * (0.55 - heart * 1.25 * (1 - t) ** 2);
        const fold = (onVein ? -1 : part === 1 ? 0.2 : 1) * pleat * width * Math.min(1, away * 2.2) * (1 - t * 0.6);
        const wave = Math.sin(t * veins * 2.1 + Math.sign(s) * 1.3 + yaw * 3) * ruffle * width * away ** 2.5;
        const lift = fold + wave - sag * half * 2 * away ** 1.7 + (column === halves ? -0.02 * width : 0);
        const across = s * half;
        const level = across * cr - lift * sr;
        const rise = across * sr + lift * cr;
        const forward = out + ahead * Math.cos(slope) - rise * Math.sin(slope);
        this.flutter = 0.25 * t + 0.35 * away;
        color.copy(colorBase).lerp(colorTip, 0.15 + 0.55 * t + 0.3 * away);
        if (column === halves || (onVein && away < 0.99)) {
          color.lerp(colorVein, column === halves ? 0.22 : 0.2 * (1 - away * 0.5));
        } else {
          color.multiplyScalar(onVein ? 1 : part === 1 ? 0.84 : 0.94);
        }
        this.vertex([origin[0] + forward * cy - level * sy, origin[1] + up + ahead * Math.sin(slope) + rise * Math.cos(slope), origin[2] + forward * sy + level * cy], color, column / (columns - 1), t * veins);
      }
    }
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column + 1 < columns; column += 1) {
        const a = first + row * columns + column;
        this.quad(a, a + 1, a + columns + 1, a + columns);
      }
    }
    this.flutter = 0;
  }

  /** Rounded petals with a cupped base and a raised centre. */
  public addBlossom({
    center = [0, 0.3, 0],
    radius = 0.08,
    petals = 6,
    tilt = [0, 0, 0],
    colorPetal,
    colorCore,
    cupDepth = 0.024
  }: BlossomOptions): void {
    const place = (x: number, y: number, z: number): Vec3 => {
      const [tx, ty, tz] = rotateEuler([x, y, z], tilt);
      return [center[0] + tx, center[1] + ty, center[2] + tz];
    };
    this.phase = fract(center[0] * 9.1 + center[2] * 4.7);
    this.flutter = 0.35;
    const ring = (angle: number, distance: number, height: number, color: Rgb, u = 0.5): number =>
      this.vertex(place(Math.cos(angle) * radius * distance, cupDepth * height, Math.sin(angle) * radius * distance), color, u, distance);
    const apex = this.vertex(place(0, cupDepth * 0.72, 0), colorCore.clone().multiplyScalar(1.15), 0.5, 0.5);
    const spread = Math.PI / petals;
    if (this.detail.rings < 1) {
      const rim = Array.from({ length: petals * 2 }, (_, corner) =>
        ring(corner * spread, corner % 2 === 0 ? 0.97 : 0.62, corner % 2 === 0 ? 1 : 0.6, colorPetal)
      );
      rim.forEach((corner, index) => this.tri(apex, rim[(index + 1) % rim.length], corner));
      this.flutter = 0;
      return;
    }
    const outer: number[] = [];
    const inner: number[] = [];
    const innerColor = colorCore.clone().multiplyScalar(0.9);
    for (let petal = 0; petal < petals; petal += 1) {
      const angle = petal * spread * 2;
      outer.push(ring(angle, 0.28, 0, colorCore));
      inner.push(ring(angle + spread, 0.22, 0.42, innerColor));
    }
    for (let petal = 0; petal < petals; petal += 1) {
      const next = (petal + 1) % petals;
      const angle = petal * spread * 2;
      const shaded = (share: number): Rgb => colorPetal.clone().multiplyScalar(share);
      this.tri(apex, inner[next], inner[petal]);
      this.quad(outer[petal], inner[petal], inner[next], outer[next]);
      const left = ring(angle - spread, 0.72, 0.68, shaded(0.96), 0);
      const right = ring(angle + spread, 0.72, 0.68, shaded(0.96), 1);
      const tipLeft = ring(angle - spread * 0.52, 0.97, 1, shaded(1.14), 0.22);
      const tipRight = ring(angle + spread * 0.52, 0.97, 1, shaded(1.14), 0.78);
      const middle = ring(angle, 0.79, 0.45, shaded(1.04));
      this.quad(outer[petal], right, middle, left);
      this.quad(middle, right, tipRight, tipLeft);
      this.tri(middle, tipLeft, left);
      this.tri(outer[petal], outer[next], right);
    }
    this.flutter = 0;
  }

  /** A nodding bell, open at a scalloped lip. */
  public addBell({ origin, yaw, size, color }: BellOptions): void {
    const rings = [0.006, 0.021, 0.024, 0.026];
    const sides = this.rounds(10, 4);
    const first = this.vertexCount;
    this.phase = fract(yaw * 0.3 + origin[1] * 2.1);
    this.flutter = 0.3;
    rings.forEach((radius, ring) => {
      const t = ring / (rings.length - 1);
      const reach = t * 0.07 * size;
      for (let side = 0; side < sides; side += 1) {
        const angle = (side / sides) * TAU;
        const lip = ring === rings.length - 1 && side % 2 === 1;
        const out = reach + (lip ? 0.008 * size : 0);
        const across = Math.cos(angle) * radius * size;
        this.vertex(
          [
            origin[0] + Math.cos(yaw) * out - Math.sin(yaw) * across,
            origin[1] - t * t * 0.036 * size + Math.sin(angle) * radius * size - (lip ? 0.008 * size : 0),
            origin[2] + Math.sin(yaw) * out + Math.cos(yaw) * across
          ],
          color(t, lip),
          side / sides,
          t
        );
      }
    });
    this.connectGrid(first, rings.length, sides);
    this.flutter = 0;
  }

  /** A skirt of soil, moss or snow that beds the plant into the ground. */
  public addRootCollar({
    center = [0, 0, 0],
    radius = 0.24,
    height = 0.065,
    sides = 10,
    colorBase,
    colorTop = colorBase
  }: CollarOptions): void {
    this.addBlob({
      center: [center[0], center[1] - height * 0.25, center[2]],
      radiusX: radius,
      radiusY: height,
      radiusZ: radius,
      rings: 4,
      sides,
      ribAmp: 0.16,
      colorBase,
      colorTop
    });
  }

  /** A mound, cushion or berry: a sphere grid with ribs. */
  public addBlob({
    center = [0, 0, 0],
    radiusX = 0.2,
    radiusY = 0.14,
    radiusZ = 0.2,
    rings: authoredRings = 5,
    sides: authoredSides = 10,
    ribAmp = 0.08,
    ribFreq = 5,
    phase = 0,
    tilt = [0, 0, 0],
    colorBase,
    colorTop = colorBase
  }: BlobOptions): void {
    const place = (x: number, y: number, z: number): Vec3 => {
      const [tx, ty, tz] = rotateEuler([x, y, z], tilt);
      return [center[0] + tx, center[1] + ty, center[2] + tz];
    };
    // Up close a mound needs more corners than it was drawn with.
    const tiny = Math.max(radiusX, radiusY, radiusZ) < TINY;
    const portrait = this.detail.portrait;
    const finer = portrait ? (tiny ? 1.4 : 2.2) : this.detail.rings >= 1 && !tiny ? 1.4 : 1;
    const rings = tiny && !portrait ? 3 : this.rounds(Math.round(authoredRings * finer), 3);
    const sides = tiny && !portrait ? 4 : this.rounds(Math.round(authoredSides * finer), 4);
    this.phase = fract(center[0] * 6.1 + center[2] * 3.3);
    const south = this.vertex(place(0, -radiusY, 0), colorBase, 0.5, 0);
    const color = new Rgb();
    for (let ring = 1; ring < rings; ring += 1) {
      const v = ring / rings;
      const lift = (v - 0.5) * Math.PI;
      color.copy(colorBase).lerp(colorTop, v);
      for (let side = 0; side < sides; side += 1) {
        const angle = (side / sides) * TAU;
        const reach = Math.cos(lift) * (1 + ribAmp * Math.sin(angle * ribFreq + phase + v * 2));
        this.vertex(
          place(reach * Math.cos(angle) * radiusX, Math.sin(lift) * radiusY, reach * Math.sin(angle) * radiusZ),
          color,
          side / sides,
          v
        );
      }
    }
    const north = this.vertex(place(0, radiusY, 0), colorTop, 0.5, 1);
    this.connectGrid(south + 1, rings - 1, sides);
    const last = south + 1 + (rings - 2) * sides;
    for (let side = 0; side < sides; side += 1) {
      const next = (side + 1) % sides;
      this.tri(south, south + 1 + side, south + 1 + next);
      this.tri(north, last + next, last + side);
    }
  }

  /** A flat slab with sharp edges; `outline` gives its corners round the middle as shares of `size`. */
  public addSlab({ center, size, thickness, tilt, outline, color, edge }: SlabOptions): void {
    const place = (x: number, y: number, z: number): Vec3 => {
      const [tx, ty, tz] = rotateEuler([x, y, z], tilt);
      return [center[0] + tx, center[1] + ty, center[2] + tz];
    };
    const ring = (y: number, share: number): Vec3[] => outline.map(([x, z]) => place(x * size * share, y, z * size * share));
    const [upper, rim, lower] = [ring(thickness, 0.94), ring(thickness * 0.8, 1), ring(0, 0.9)];
    const facet = (corners: readonly Vec3[], tone: Rgb): void => {
      const start = this.vertexCount;
      corners.forEach((corner, index) => this.vertex(corner, tone, index / corners.length, 0.5));
      for (let index = 2; index < corners.length; index += 1) {
        this.tri(start, start + index, start + index - 1);
      }
    };
    const middle = place(0, thickness * 0.97, 0);
    outline.forEach((_, side) => {
      const next = (side + 1) % outline.length;
      facet([upper[side], upper[next], middle], color.clone().multiplyScalar(0.86 + 0.28 * fract(side * 0.618 + size * 7)));
      facet([upper[side], upper[next], rim[next], rim[side]], color);
      facet([rim[side], rim[next], lower[next], lower[side]], edge);
    });
  }

  /** A crystal, cactus paddle or shard of ice along an upright taper. */
  public addFacetedPrism({
    base = [0, 0, 0],
    height = 0.6,
    radiusX = 0.14,
    radiusZ = 0.14,
    sides = 6,
    tiers = 4,
    tilt = [0, 0, 0],
    colorBase,
    colorTip = colorBase,
    taper = 0.8
  }: PrismOptions): void {
    const place = (x: number, y: number, z: number): Vec3 => {
      const [tx, ty, tz] = rotateEuler([x, y, z], tilt);
      return [base[0] + tx, base[1] + ty, base[2] + tz];
    };
    const start = this.vertexCount;
    const color = new Rgb();
    for (let tier = 0; tier < tiers; tier += 1) {
      const t = tier / (tiers - 1);
      const size = Math.max(0.08, 1 - taper * t ** 1.4);
      color.copy(colorBase).lerp(colorTip, t);
      for (let side = 0; side < sides; side += 1) {
        const angle = (side / sides) * TAU;
        const reach = size * (1 + 0.08 * Math.sin(angle * 3 + tier));
        this.vertex(place(Math.cos(angle) * radiusX * reach, t * height, Math.sin(angle) * radiusZ * reach), color, side / sides, t);
      }
    }
    this.connectGrid(start, tiers, sides);
    const apex = this.vertex(place(0, height * 1.04, 0), colorTip, 0.5, 1);
    const top = start + (tiers - 1) * sides;
    for (let side = 0; side < sides; side += 1) {
      this.tri(apex, top + ((side + 1) % sides), top + side);
    }
  }

  /**
   * Finish the plant. `flex` scales how far its top bends in the wind; `rough`
   * gives large solid shapes, such as ice, an uneven skin in portraits. It would
   * swallow thin stems.
   */
  public build(flex = 1, rough = false): PlantMesh {
    let top = 0;
    for (let at = 1; at < this.positions.length; at += 3) {
      top = Math.max(top, this.positions[at]);
    }
    for (let vertex = 0; vertex < this.vertexCount; vertex += 1) {
      const share = clamp(this.positions[vertex * 3 + 1] / Math.max(top, 1e-3));
      this.motion[vertex * 4] = share ** 1.6 * flex;
      this.motion[vertex * 4 + 1] = share * this.motion[vertex * 4 + 3] * flex;
      this.motion[vertex * 4 + 3] *= flex;
    }
    const positions = Float32Array.from(this.positions);
    const indices = Uint32Array.from(this.indices);
    let mesh: PlantMesh = {
      positions,
      normals: computeNormals(positions, indices),
      uvs: Float32Array.from(this.uvs),
      colors: Float32Array.from(this.colors),
      motion: Float32Array.from(this.motion),
      indices
    };
    if (rough && this.detail.portrait) {
      const seed = Math.abs(Math.round((positions[0] ?? 1) * 89 + (positions.length % 97))) + 5;
      mesh = addRelief(subdivide(mesh, ROUGH_TRIANGLES), 0.0045, 11, seed);
    }
    return bakeOcclusion(mesh);
  }
}
