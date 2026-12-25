import type { Rgb } from '../core/color';
import { acrossAxes, clamp, cross, dot, GOLDEN_ANGLE, lerp, normalize, smoothstep, TAU, type Point, type Vec3 } from '../core/math';
import { gradientNoise } from '../core/noise';
import { hashUnit } from '../core/random';
import type { OrganicMeshBuilder } from './OrganicMeshBuilder';
import { along, curve } from './path';

/** Parts that several plants share: bark, shrubs, cushions, flower heads, fronds. */

/** A colour deep down or at the foot, and one on top or at the tip. */
export type Tones = readonly [Rgb, Rgb];

export const around = (angle: number, radius: number, height = 0): Vec3 => [Math.cos(angle) * radius, height, Math.sin(angle) * radius];
export const mixed = ([from, to]: Tones, share: number, light = 1): Rgb => from.clone().lerp(to, clamp(share)).multiplyScalar(light);

export interface BarkShape {
  readonly seed: number;
  readonly points: readonly Point[];
  readonly radii: readonly number[];
  readonly bark: Tones;
  /** Furrows round the trunk and how deep they cut, as a share of its radius. */
  readonly ridges?: number;
  readonly depth?: number;
  /** Turns of the grain from foot to top. */
  readonly twist?: number;
  /** A torn top: length of its splinters in radii, and the wood inside. */
  readonly torn?: number;
  readonly heart?: Rgb;
  readonly moss?: { readonly tones: Tones; readonly amount: number };
  readonly rows?: number;
  readonly sides?: number;
}

/** A trunk, root or log with furrowed bark, and a torn end when it is broken. */
export function addBark(
  b: OrganicMeshBuilder,
  { seed, points, radii, bark, ridges = 9, depth = 0.16, twist = 0, torn = 0, heart, moss, rows = 18, sides = 20 }: BarkShape
): void {
  const path = curve(points);
  // The last share of the skin turns in over the rim and down into the wood.
  const rim = heart === undefined ? 1 : 0.84;
  const offset = seed * 7.31;
  // One reference for the whole trunk; a new one at each bend would wring it.
  const [first, last] = [points[0], points[points.length - 1]];
  const lying = Math.abs(last[1] - first[1]) < 0.7 * Math.hypot(last[0] - first[0], last[2] - first[2]);
  const reference: Vec3 = lying ? [0, 1, 0] : [1, 0, 0];
  b.addSurface({
    rows,
    sides,
    at: (round, v) => {
      const t = Math.min(1, v / rim);
      const inside = rim < 1 ? clamp((v - rim) / (1 - rim)) : 0;
      const angle = round * TAU;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const heading = path.heading(t);
      const side = normalize(cross(reference, heading));
      const up = cross(side, heading);
      const warp = gradientNoise(c * 1.1 + offset, s * 1.1 + t * 3.1) * 1.6;
      const furrow = Math.abs(Math.sin(angle * ridges * 0.5 + twist * t * TAU + warp)) ** 0.55;
      const lump = gradientNoise(c * 0.9 + t * 2.3 + offset, s * 0.9 - offset);
      const radius = along(radii, t) * (1 + depth * (furrow - 0.7) + lump * 0.16) * (1 - inside * 0.86);
      const splinter = torn * along(radii, 1) * smoothstep(0.8, 1, t) * (Math.abs(Math.sin(angle * 2.5 + offset)) ** 2 + 0.5 * Math.abs(Math.sin(angle * 5.5 + offset * 3))) * (1 - inside);
      const rise = splinter - inside * along(radii, 1) * (0.25 + torn * 0.5);
      const [x, y, z] = path.at(t);
      const place: Vec3 = [
        x + (side[0] * c + up[0] * s) * radius + heading[0] * rise,
        y + (side[1] * c + up[1] * s) * radius + heading[1] * rise,
        z + (side[2] * c + up[2] * s) * radius + heading[2] * rise
      ];
      const grain = 0.94 + 0.5 * gradientNoise(angle * 5 + offset, t * 7 + c * 2) + 0.35 * gradientNoise(c * 9 + offset, s * 9 + t * 26);
      const color = mixed(bark, furrow * 0.7 + 0.3 * grain - 0.12, grain * lerp(0.42, 1.04, furrow));
      if (moss !== undefined && inside === 0) {
        // Moss keeps to the foot, to one side, and to whatever faces the sky.
        const sky = up[1] * s + side[1] * c;
        const grows = moss.amount * (0.75 * (1 - t) + 0.45 * s + Math.max(0, sky) * 1.2) + gradientNoise(c * 1.7 - offset, s * 1.7 + t * 4) * 1.1 + gradientNoise(c * 7 + offset, s * 7 - t * 17) * 0.55 - 0.12;
        const tuft = 0.5 + gradientNoise(c * 11 - offset, s * 11 + t * 31);
        color.lerp(mixed(moss.tones, tuft * 0.9, 0.62 + 0.4 * tuft), 0.92 * smoothstep(0.52, 0.7, grows));
      }
      if (heart !== undefined && inside > 0) {
        const ring = 0.8 + 0.22 * Math.sin(inside * 24);
        color.lerp(heart.clone().multiplyScalar(ring * lerp(1.05, torn > 0 ? 0.55 : 0.95, inside)), smoothstep(0, 0.2, inside));
      }
      return { place, color };
    }
  });
}

export interface RootShape {
  readonly seed: number;
  readonly count: number;
  /** Radius of the trunk they leave, how far they run, and how thick they start. */
  readonly from: number;
  readonly reach: number;
  readonly radius: number;
  readonly height?: number;
  readonly bark: Tones;
  readonly moss?: BarkShape['moss'];
}

/** Roots that leave a trunk at uneven angles, wander, and dive. */
export function addRoots(b: OrganicMeshBuilder, { seed, count, from, reach, radius, height = 0.12, bark, moss }: RootShape): void {
  for (let root = 0; root < count; root += 1) {
    const random = (key: number): number => hashUnit(seed, root, key);
    const angle = ((root + 0.6 * random(1)) / count) * TAU;
    const run = reach * (0.65 + 0.6 * random(2));
    const bend = (random(3) - 0.5) * 0.9;
    addBark(b, {
      seed: seed + root,
      points: [around(angle, from * 0.45, height), around(angle, from + run * 0.16, height * 0.3), around(angle + bend * 0.5, from + run * 0.55, -radius * 0.12), around(angle + bend, from + run, -radius * 0.75)],
      radii: [radius * 1.25, radius * 0.8, radius * 0.52, radius * 0.3],
      bark,
      ridges: 5,
      depth: 0.12,
      rows: 8,
      sides: 9,
      ...(moss && { moss })
    });
  }
}

export interface LeafShape {
  readonly length: number;
  readonly width: number;
  readonly serration?: number;
  readonly arch?: number;
  /** Rise from the twig, in radians. */
  readonly pitch?: number;
}

export interface TwigEnd {
  readonly tip: Vec3;
  readonly yaw: number;
  readonly index: number;
  readonly random: (key: number) => number;
}

export interface ShrubShape {
  readonly seed: number;
  readonly stems: number;
  readonly height: number;
  readonly spread: number;
  readonly thickness: number;
  /** Twigs on each stem and leaves on each twig. */
  readonly twigs: number;
  readonly leaves: number;
  readonly twigLength?: number;
  readonly leaf: LeafShape;
  readonly wood: Tones;
  readonly foliage: Tones;
  /** Share of the stem that stays bare. */
  readonly bare?: number;
  readonly foot?: Vec3;
  /** What sits at the end of a twig: a flower, a berry. */
  readonly end?: (end: TwigEnd) => void;
}

/** A bush of stems that fork into twigs, with leaves all along the twigs. */
export function addShrub(b: OrganicMeshBuilder, shape: ShrubShape): void {
  const { seed, stems, height, spread, thickness: stout, twigs, leaves, twigLength = 0.42, leaf, wood, foliage, bare = 0.3, foot = [0, 0, 0], end } = shape;
  const thickness = stout * 0.62;
  for (let stem = 0; stem < stems; stem += 1) {
    const own = (key: number): number => hashUnit(seed, stem, key);
    const lean = Math.sqrt((stem + 0.35) / stems);
    const yaw = stem * GOLDEN_ANGLE + own(1) * 0.7;
    const top = height * (1 - 0.34 * lean * lean) * (0.86 + 0.2 * own(2));
    const point = (angle: number, out: number, up: number): Vec3 => [foot[0] + Math.cos(angle) * out, foot[1] + up, foot[2] + Math.sin(angle) * out];
    const route = [
      point(yaw, thickness * 1.2, -0.03),
      point(yaw + (own(3) - 0.5) * 0.7, spread * lean * 0.38, top * 0.42),
      point(yaw + (own(4) - 0.5) * 0.5, spread * lean * 0.76, top * 0.76),
      point(yaw, spread * lean * 0.94, top)
    ];
    b.addTube(route, [thickness, thickness * 0.72, thickness * 0.46, thickness * 0.2], 5, { colorBase: wood[0], colorTip: wood[1] });
    const path = curve(route);
    for (let twig = 0; twig < twigs; twig += 1) {
      const random = (key: number): number => hashUnit(seed, stem, twig, key);
      const share = twigs > 1 ? twig / (twigs - 1) : 1;
      const from = path.at(lerp(bare, 0.98, share));
      const heading = yaw + twig * GOLDEN_ANGLE + random(1) * 0.8;
      const run = height * twigLength * lerp(1, 0.55, share) * (0.75 + 0.5 * random(2));
      const climb = lerp(0.35, 1.05, share) + (random(3) - 0.5) * 0.4;
      const at = (t: number): Vec3 => [
        from[0] + Math.cos(heading) * Math.cos(climb) * run * t,
        Math.max(0.01, from[1] + run * (Math.sin(climb) * t + 0.12 * t * t)),
        from[2] + Math.sin(heading) * Math.cos(climb) * run * t
      ];
      b.addTube([from, at(0.5), at(1)], [thickness * 0.34, thickness * 0.22, thickness * 0.1], 3, { colorBase: wood[1], colorTip: foliage[0], capEnd: false });
      for (let blade = 0; blade < leaves; blade += 1) {
        const roll = (key: number): number => hashUnit(seed, stem, twig, blade, key);
        const t = lerp(0.12, 1, (blade + 0.5) / leaves);
        const size = 0.78 + 0.42 * roll(1);
        // Leaves inside the bush get less light and never bleach.
        const light = 0.72 + 0.4 * clamp(at(t)[1] / height) * (0.7 + 0.5 * roll(2));
        b.addSculptedLeaf({
          origin: at(t),
          yaw: heading + (blade % 2 === 0 ? 1 : -1) * lerp(1.25, 0.3, t) + (roll(3) - 0.5) * 0.7,
          pitch: (leaf.pitch ?? 0.35) + (roll(4) - 0.5) * 0.7,
          roll: (roll(5) - 0.5) * 0.9,
          length: leaf.length * size,
          width: leaf.width * size,
          arch: leaf.length * (leaf.arch ?? 0.14),
          cup: leaf.width * 0.14,
          segments: 3,
          serration: leaf.serration ?? 0,
          colorBase: mixed(foliage, 0, light),
          colorTip: mixed(foliage, 0.6 + 0.4 * roll(6), light)
        });
      }
      end?.({ tip: at(1), yaw: heading, index: stem * twigs + twig, random });
    }
  }
}

export interface CushionShape {
  readonly seed: number;
  readonly radius: number;
  readonly height: number;
  readonly leaves: number;
  readonly leaf: LeafShape;
  readonly tones: Tones;
  readonly center?: Vec3;
}

/** Height of a cushion above its middle, and the way its surface faces. */
export function onCushion({ seed, radius, height, center = [0, 0, 0] }: Omit<CushionShape, 'leaves' | 'leaf' | 'tones'>, index: number, count: number): { place: Vec3; yaw: number; share: number } {
  // Even over the dome, sides included, not over the ground below it.
  const top = 1 - ((index + 0.5) / count) ** 0.8;
  const share = Math.sqrt(1 - top * top);
  const yaw = index * GOLDEN_ANGLE + hashUnit(seed, index, 1) * 0.5;
  const edge = radius * (1 + 0.22 * gradientNoise(Math.cos(yaw) * 1.4 + seed, Math.sin(yaw) * 1.4));
  const bump = 1 + 0.35 * gradientNoise(Math.cos(yaw) * share * 3 + seed, Math.sin(yaw) * share * 3 - seed);
  const [x, y, z] = around(yaw, edge * share, height * top * bump);
  return { place: [center[0] + x, center[1] + y, center[2] + z], yaw, share };
}

/** A low mound of small shoots that hide the soil below them. */
export function addCushion(b: OrganicMeshBuilder, shape: CushionShape): void {
  const { seed, radius, height, leaves, leaf, tones, center = [0, 0, 0] } = shape;
  b.addBlob({ center: [center[0], center[1] - height * 0.12, center[2]], radiusX: radius * 0.86, radiusY: height * 0.8, radiusZ: radius * 0.86, rings: 5, sides: 12, ribAmp: 0.05, colorBase: mixed(tones, 0, 0.4), colorTop: mixed(tones, 0.2, 0.55) });
  for (let index = 0; index < leaves; index += 1) {
    const { place, yaw, share } = onCushion(shape, index, leaves);
    const random = (key: number): number => hashUnit(seed, index, key);
    const size = 1.35 + 0.8 * random(2);
    b.addSculptedLeaf({
      origin: [place[0] * 0.97 + center[0] * 0.03, place[1] - leaf.length * 0.3, place[2] * 0.97 + center[2] * 0.03],
      yaw: yaw + (random(3) - 0.5) * 2.2,
      pitch: lerp(1.3, 0.95, share) + (random(4) - 0.5) * 0.9,
      roll: random(5) - 0.5,
      length: leaf.length * size,
      width: leaf.width * size,
      arch: leaf.length * (leaf.arch ?? 0.1),
      cup: leaf.width * 0.12,
      segments: 2,
      colorBase: mixed(tones, 0.15, 0.95),
      colorTip: mixed(tones, 0.45 + 0.55 * random(6), 1.1 + 0.45 * random(7))
    });
  }
}

export interface FlowerShape {
  readonly center: Point;
  /** Where the flower looks. */
  readonly facing?: Point;
  readonly radius: number;
  readonly petals: number;
  readonly width?: number;
  /** 0 lies flat, above 0 closes to a cup, below 0 hangs back. */
  readonly cup?: number;
  readonly petal: Tones;
  readonly disc?: { readonly radius: number; readonly tones: Tones; readonly height?: number };
  readonly turn?: number;
}

/** A flower of separate petals round a disc, facing any way. */
export function addFlower(b: OrganicMeshBuilder, { center, facing = [0, 1, 0], radius, petals, width = 0.42, cup = 0.15, petal, disc, turn = 0 }: FlowerShape): void {
  const face = normalize(facing);
  const [side, up] = acrossAxes(face);
  const inner = disc === undefined ? 0.04 : (disc.radius / radius) * 0.75;
  for (let index = 0; index < petals; index += 1) {
    const angle = turn + (index / petals) * TAU;
    const lift = cup + (index % 2) * 0.08;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const out: Vec3 = [side[0] * c + up[0] * s, side[1] * c + up[1] * s, side[2] * c + up[2] * s];
    const way = normalize([out[0] + face[0] * lift, out[1] + face[1] * lift, out[2] + face[2] * lift]);
    const over = cross(cross(way, face), way);
    const yaw = Math.atan2(way[2], way[0]);
    const pitch = Math.asin(clamp(way[1], -1, 1));
    // Roll that turns the petal's upper side to where the flower faces.
    const roll = Math.atan2(dot(over, [-Math.sin(yaw), 0, Math.cos(yaw)]), dot(over, [-Math.sin(pitch) * Math.cos(yaw), Math.cos(pitch), -Math.sin(pitch) * Math.sin(yaw)]));
    b.addSculptedLeaf({
      origin: [center[0] + out[0] * radius * inner, center[1] + out[1] * radius * inner, center[2] + out[2] * radius * inner],
      yaw,
      pitch,
      roll,
      length: radius * (1 - inner) * (index % 2 === 0 ? 1 : 0.92),
      width: radius * width,
      arch: radius * 0.08,
      cup: radius * 0.05,
      segments: 3,
      colorBase: petal[0],
      colorTip: petal[1]
    });
  }
  if (disc !== undefined) {
    const { radius: size, tones, height = 0.45 } = disc;
    b.addSurface({
      rows: 5,
      sides: 9,
      at: (round, v) => {
        const angle = round * TAU;
        const out = Math.cos(v * Math.PI * 0.5) * size;
        const rise = Math.sin(v * Math.PI * 0.5) * size * height;
        const [c, s] = [Math.cos(angle) * out, Math.sin(angle) * out];
        return {
          place: [center[0] + side[0] * c + up[0] * s + face[0] * rise, center[1] + side[1] * c + up[1] * s + face[1] * rise, center[2] + side[2] * c + up[2] * s + face[2] * rise],
          color: mixed(tones, v)
        };
      }
    });
  }
}

export interface FloretShape {
  readonly seed: number;
  readonly center: Point;
  readonly radius: number;
  readonly height: number;
  readonly count: number;
  readonly size: number;
  readonly tones: Tones;
  /** Colour of the rays that carry the florets; without it they sit close. */
  readonly rays?: Rgb;
}

/** Many tiny flowers in one head: an umbel, a clover, a plume. */
export function addFlorets(b: OrganicMeshBuilder, { seed, center, radius, height, count, size, tones, rays }: FloretShape): void {
  if (!b.keepsSmall) {
    b.addBlob({ center, radiusX: radius, radiusY: Math.max(height, size), radiusZ: radius, rings: 3, sides: 5, ribAmp: 0.1, colorBase: tones[0], colorTop: tones[1] });
    return;
  }
  for (let index = 0; index < count; index += 1) {
    if (!b.keeps(index)) {
      continue;
    }
    const share = Math.sqrt((index + 0.5) / count);
    const [x, y, z] = around(index * GOLDEN_ANGLE, radius * share, height * Math.sqrt(Math.max(0, 1 - share * share)));
    const place: Vec3 = [center[0] + x, center[1] + y, center[2] + z];
    const own = size * b.grown * (0.8 + 0.4 * hashUnit(seed, index, 1));
    if (rays !== undefined && index % 3 === 0) {
      b.addTube([[center[0], center[1] - radius * 0.7, center[2]], place], [size * 0.16, size * 0.1], 3, { colorBase: rays, capEnd: false });
    }
    b.addBlob({ center: place, radiusX: own, radiusY: own * 0.72, radiusZ: own, rings: 3, sides: 5, ribAmp: 0.18, phase: index, colorBase: tones[0], colorTop: mixed(tones, 0.55 + 0.45 * hashUnit(seed, index, 2)) });
  }
}

export interface FrondShape {
  readonly origin: Point;
  readonly yaw: number;
  readonly length: number;
  readonly rise: number;
  readonly droop: number;
  readonly pairs: number;
  readonly leaflet: number;
  /** Width of a leaflet as a share of its length. */
  readonly narrow: number;
  readonly stem: Rgb;
  readonly tones: Tones;
}

/** An arching stalk with leaflets on both sides, as tree ferns and cycads carry. */
export function addFrond(b: OrganicMeshBuilder, { origin, yaw, length, rise, droop, pairs, leaflet, narrow, stem, tones }: FrondShape): void {
  const at = (t: number): Vec3 => [origin[0] + Math.cos(yaw) * length * t * (1 - 0.12 * t), origin[1] + rise * t - droop * t * t, origin[2] + Math.sin(yaw) * length * t * (1 - 0.12 * t)];
  b.addTube([at(0), at(0.35), at(0.7), at(1)], [length * 0.013, length * 0.01, length * 0.006, length * 0.002], 4, { colorBase: stem, colorTip: tones[0] });
  for (let pair = 0; pair < pairs; pair += 1) {
    const t = lerp(0.14, 0.98, pair / (pairs - 1));
    const size = leaflet * Math.sin(Math.min(1, (1 - t) * 1.5 + 0.12) * 1.5) * lerp(0.7, 1, smoothstep(0, 0.35, t));
    for (const side of [-1, 1]) {
      b.addSculptedLeaf({
        origin: at(t),
        yaw: yaw + side * lerp(1.4, 0.65, t),
        pitch: lerp(0.25, -0.45, t),
        roll: side * 0.4,
        length: size,
        width: size * narrow,
        arch: size * 0.1,
        segments: 2,
        colorBase: tones[0],
        colorTip: mixed(tones, 0.7 + 0.3 * t)
      });
    }
  }
}

export interface HerbStem {
  readonly seed: number;
  readonly root: Point;
  readonly tip: Point;
  readonly radius: number;
  readonly tones: Tones;
  /** Leaves up the stem, smaller towards the top. */
  readonly leaves?: number;
  readonly leaf?: LeafShape;
}

/** A soft stem that curves up to a flower, with leaves on it. */
export function addHerbStem(b: OrganicMeshBuilder, { seed, root, tip, radius, tones, leaves = 0, leaf }: HerbStem): void {
  const route: Vec3[] = [
    [root[0], root[1] - 0.02, root[2]],
    [lerp(root[0], tip[0], 0.2), lerp(root[1], tip[1], 0.45), lerp(root[2], tip[2], 0.2)],
    [lerp(root[0], tip[0], 0.62), lerp(root[1], tip[1], 0.82), lerp(root[2], tip[2], 0.62)],
    [tip[0], tip[1], tip[2]]
  ];
  b.addTube(route, [radius, radius * 0.85, radius * 0.65, radius * 0.5], 5, { colorBase: tones[0], colorTip: tones[1] });
  const path = curve(route);
  for (let index = 0; leaf !== undefined && index < leaves; index += 1) {
    const t = lerp(0.12, 0.8, index / Math.max(1, leaves - 1));
    const size = lerp(1, 0.45, t) * (0.85 + 0.3 * hashUnit(seed, index, 1));
    b.addSculptedLeaf({
      origin: path.at(t),
      yaw: index * GOLDEN_ANGLE + seed,
      pitch: (leaf.pitch ?? 0.5) + (hashUnit(seed, index, 2) - 0.5) * 0.4,
      length: leaf.length * size,
      width: leaf.width * size,
      arch: leaf.length * (leaf.arch ?? 0.2),
      cup: leaf.width * 0.14,
      serration: leaf.serration ?? 0,
      segments: 4,
      colorBase: tones[0],
      colorTip: tones[1]
    });
  }
}

export interface RosetteShape {
  readonly seed: number;
  readonly center?: Vec3;
  readonly count: number;
  readonly leaf: LeafShape;
  /** Pitch of the outermost and the innermost leaves. */
  readonly pitches: readonly [number, number];
  readonly tones: Tones;
  readonly segments?: number;
}

/** Leaves in a spiral from one crown, flat outside and upright inside. */
export function addRosette(b: OrganicMeshBuilder, { seed, center = [0, 0.01, 0], count, leaf, pitches, tones, segments = 5 }: RosetteShape): void {
  for (let index = 0; index < count; index += 1) {
    const random = (key: number): number => hashUnit(seed, index, key);
    const inner = index / Math.max(1, count - 1);
    const size = lerp(1, 0.62, inner) * (0.85 + 0.3 * random(1));
    b.addSculptedLeaf({
      origin: [center[0], center[1] + inner * leaf.width * 0.35, center[2]],
      yaw: index * GOLDEN_ANGLE + (random(2) - 0.5) * 0.3,
      pitch: lerp(pitches[0], pitches[1], inner) + (random(3) - 0.5) * 0.16,
      roll: (random(4) - 0.5) * 0.3,
      length: leaf.length * size,
      width: leaf.width * (0.9 + 0.2 * random(5)),
      arch: leaf.length * (leaf.arch ?? 0.15),
      cup: leaf.width * 0.2,
      serration: leaf.serration ?? 0,
      segments,
      colorBase: mixed(tones, 0, 0.85 + 0.25 * random(6)),
      colorTip: mixed(tones, 0.75 + 0.25 * random(7), 0.9 + 0.2 * random(6))
    });
  }
}
