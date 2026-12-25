import { hexColor as C, type Rgb } from '../../core/color';
import { acrossAxes, GOLDEN_ANGLE, lerp, rotateEuler, TAU, type Point, type Vec3 } from '../../core/math';
import { hashUnit } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import { addFlower, addHerbStem, addRosette, around, mixed, type Tones } from '../parts';
import { along, curve } from '../path';

/** Spines, ribs and pads. */

/** A bundle of spines from one areole. */
function addSpines(b: OrganicMeshBuilder, index: number, at: Point, out: Point, length: number, count: number, color: Rgb): void {
  if (!b.keepsSmall || !b.keeps(index)) {
    return;
  }
  const [side, up] = acrossAxes(out);
  for (let spine = 0; spine < count; spine += 1) {
    const turn = (spine / count) * TAU + index;
    const spread = spine === 0 ? 0 : 0.85;
    const reach = length * (0.75 + 0.4 * hashUnit(index, spine));
    const tip = [0, 1, 2].map((axis) => at[axis] + (out[axis] + (side[axis] * Math.cos(turn) + up[axis] * Math.sin(turn)) * spread) * reach);
    b.addSpike(at, tip, length * 0.045 * b.grown, color);
  }
}

export function createDesertPricklyPear(b: OrganicMeshBuilder): void {
  const tones: Tones = [C('#4b7040'), C('#93b565')];
  const pads: readonly { readonly foot: Point; readonly turn: Point; readonly size: number }[] = [
    { foot: [0, -0.02, 0], turn: [0.08, 0.2, 0.12], size: 0.15 },
    { foot: [0.03, 0.02, 0.05], turn: [0.45, 0.4, -0.2], size: 0.115 },
    { foot: [-0.06, 0.24, 0], turn: [-0.1, 0.6, 0.42], size: 0.125 },
    { foot: [0.04, 0.25, 0], turn: [0.15, -0.5, -0.42], size: 0.115 },
    { foot: [-0.17, 0.45, 0.02], turn: [0.12, 1, 0.24], size: 0.095 },
    { foot: [-0.2, 0.4, 0.04], turn: [0.3, 0.4, 0.85], size: 0.08 },
    { foot: [0.15, 0.43, -0.02], turn: [-0.15, -0.7, -0.2], size: 0.09 },
    { foot: [0.18, 0.38, 0], turn: [0.1, 0.2, -0.9], size: 0.075 }
  ];
  pads.forEach(({ foot, turn, size }, index) => {
    const onto = (p: Point): Vec3 => {
      const [x, y, z] = rotateEuler(p, turn);
      return [foot[0] + x, foot[1] + y, foot[2] + z];
    };
    const half = (v: number): number => size * Math.sin(Math.PI * Math.min(1, 0.1 + v * 0.9)) ** 0.62 * lerp(0.75, 1.05, v);
    b.addSurface({
      rows: 13, sides: 18,
      at: (round, v) => {
        const [c, s] = [Math.cos(round * TAU), Math.sin(round * TAU)];
        const bump = 1 + 0.05 * Math.sin(round * TAU * 6 + v * 17);
        const edge = Math.abs(c) ** 3;
        return { place: onto([half(v) * c, size * 2.15 * v, half(v) * 0.2 * s * bump]), color: mixed(tones, 0.2 + 0.5 * v, 0.92 + 0.12 * bump).lerp(C('#b06a5c'), edge * 0.28) };
      }
    });
    for (let spot = 0; spot < (b.keepsSmall ? 26 : 0); spot += 1) {
      const front = spot % 2 === 0 ? 1 : -1;
      const v = 0.14 + 0.8 * ((spot >> 1) / 13);
      const x = (((spot >> 1) * 0.618) % 1) * 1.5 - 0.75;
      const z = front * half(v) * 0.2 * Math.sqrt(1 - x * x);
      const at = onto([half(v) * x, size * 2.15 * v, z]);
      const out = rotateEuler([x * 0.3, 0.1, front], turn);
      b.addBlob({ center: at, radiusX: 0.0042, radiusY: 0.0042, radiusZ: 0.0042, rings: 3, sides: 5, ribAmp: 0, colorBase: C('#a5814a'), colorTop: C('#d9bd80') });
      addSpines(b, spot + index * 5, at, out, 0.03, 3, C('#e9dfc4'));
    }
    if (index > 3) {
      for (let fruit = 0; fruit < 3; fruit += 1) {
        const side = (fruit - 1) * 0.55;
        const place = onto([size * side * 0.75, size * (2.14 - Math.abs(side) * 0.32), 0]);
        const out = rotateEuler([side * 0.6, 1, 0], turn);
        b.addTube([place, [place[0] + out[0] * 0.02, place[1] + out[1] * 0.02, place[2] + out[2] * 0.02], [place[0] + out[0] * 0.044, place[1] + out[1] * 0.044, place[2] + out[2] * 0.044]], [0.009, 0.0155, 0.012], 8, { colorBase: C('#6f8c48'), colorTip: C('#b63f5a') });
        if (fruit === index % 3) {
          addFlower(b, { center: [place[0] + out[0] * 0.045, place[1] + out[1] * 0.045, place[2] + out[2] * 0.045], facing: out, radius: 0.036, petals: 10, width: 0.5, cup: 0.7, petal: [C('#e98a2c'), C('#f8d24a')], disc: { radius: 0.009, tones: [C('#d8a030'), C('#f8e890')], height: 1 } });
        }
      }
    }
  });
}

export function createDesertBarrelCactusCluster(b: OrganicMeshBuilder): void {
  const barrels = [{ x: 0, z: 0, radius: 0.19, height: 0.38, ribs: 19 }, { x: -0.25, z: 0.13, radius: 0.115, height: 0.21, ribs: 15 }, { x: 0.23, z: -0.13, radius: 0.13, height: 0.25, ribs: 16 }, { x: 0.12, z: 0.24, radius: 0.075, height: 0.12, ribs: 13 }];
  barrels.forEach(({ x, z, radius, height, ribs }, index) => {
    const outline = (v: number): number => radius * Math.sin(Math.PI * lerp(0.16, 0.97, v)) ** 0.55;
    b.addSurface({
      rows: 13, sides: ribs * 2,
      at: (round, v) => {
        const angle = round * TAU;
        const rib = 0.5 + 0.5 * Math.cos(angle * ribs);
        const out = outline(v) * (0.84 + 0.16 * rib);
        const crown = Math.max(0, v - 0.86) * 6;
        return { place: [x + Math.cos(angle) * out, height * v - 0.02 - crown * crown * 0.02, z + Math.sin(angle) * out], color: mixed([C('#34552f'), C('#7fa35c')], rib * 0.75 + v * 0.2).lerp(C('#e2d6a4'), Math.max(0, v - 0.9) * 6) };
      }
    });
    for (let spot = 0; spot < ribs * 6; spot += 1) {
      const angle = ((spot % ribs) / ribs) * TAU;
      const v = 0.12 + (Math.floor(spot / ribs) / 6) * 0.86;
      const out = around(angle, 1, v * 1.2 - 0.3);
      addSpines(b, spot + index, [x + Math.cos(angle) * outline(v), height * v - 0.02, z + Math.sin(angle) * outline(v)], out, radius * 0.2, 4, C('#e6c25c'));
    }
    const flowers = index === 3 ? 0 : 9 - index * 2;
    for (let flower = 0; flower < flowers; flower += 1) {
      const angle = (flower / flowers) * TAU;
      addFlower(b, { center: [x + Math.cos(angle) * radius * 0.42, height * 0.96, z + Math.sin(angle) * radius * 0.42], facing: around(angle, 0.45, 1), radius: 0.03, petals: 9, width: 0.45, cup: 0.8, petal: [C('#d8702a'), C('#f7d045')], disc: { radius: 0.007, tones: [C('#c8502a'), C('#f0b040')], height: 1 } });
    }
  });
}

/** An arm of cholla: knobbly joints in a spiral under pale spines. */
function addChollaJoint(b: OrganicMeshBuilder, seed: number, points: readonly Point[], radii: readonly number[], dead: number): void {
  const path = curve(points);
  const tones: Tones = [C('#4d6340'), C('#a0ac72')];
  b.addSurface({
    rows: 14, sides: 12,
    at: (round, v) => {
      const [side, up] = acrossAxes(path.heading(v));
      const angle = round * TAU;
      const knob = Math.max(0, Math.sin(angle * 4 + v * 14) * Math.sin(v * 30 - angle * 2));
      const radius = along(radii, v) * (0.82 + 0.4 * knob) * (v < 0.02 || v > 0.98 ? 0.35 : 1);
      const [x, y, z] = path.at(v);
      const [c, s] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
      return { place: [x + side[0] * c + up[0] * s, y + side[1] * c + up[1] * s, z + side[2] * c + up[2] * s], color: mixed(tones, knob * 0.9 + 0.1).lerp(C('#8c7a62'), dead * (1 - v)) };
    }
  });
  for (let spot = 0; spot < 22; spot += 1) {
    const v = (spot + 0.5) / 22;
    const [side, up] = acrossAxes(path.heading(v));
    const turn = spot * GOLDEN_ANGLE;
    const out = [0, 1, 2].map((axis) => side[axis] * Math.cos(turn) + up[axis] * Math.sin(turn));
    const [x, y, z] = path.at(v);
    const radius = along(radii, v);
    addSpines(b, spot + seed, [x + out[0] * radius, y + out[1] * radius, z + out[2] * radius], out, 0.034, 4, C('#e8dcb0'));
  }
}

export function createBadlandsChollaSkeleton(b: OrganicMeshBuilder): void {
  addChollaJoint(b, 1, [[0, -0.03, 0], [0.03, 0.18, 0], [0.01, 0.38, 0.03]], [0.045, 0.042, 0.034], 0.9);
  for (let arm = 0; arm < 8; arm += 1) {
    const yaw = arm * GOLDEN_ANGLE;
    const y = 0.2 + 0.025 * arm;
    const reach = lerp(0.2, 0.1, arm / 8);
    const elbow = around(yaw, reach, y + 0.09);
    const tip = around(yaw + 0.3, reach * 1.25, y + 0.26);
    addChollaJoint(b, arm * 7 + 2, [[0.015, y, 0.015], around(yaw, reach * 0.6, y + 0.03), elbow], [0.026, 0.031, 0.025], 0.3);
    addChollaJoint(b, arm * 7 + 3, [elbow, around(yaw + 0.15, reach * 1.2, y + 0.17), tip], [0.021, 0.028, 0.017], 0);
    addChollaJoint(b, arm * 7 + 4, [elbow, around(yaw - 0.35, reach * 1.35, y + 0.13), around(yaw - 0.55, reach * 1.5, y + 0.21)], [0.018, 0.024, 0.014], 0);
    if (arm % 2 === 0) {
      addFlower(b, { center: [tip[0], tip[1] + 0.008, tip[2]], facing: around(yaw, 0.4, 1), radius: 0.032, petals: 9, width: 0.45, cup: 0.6, petal: [C('#b8366c'), C('#ea78a4')], disc: { radius: 0.008, tones: [C('#d8a030'), C('#f8e890')], height: 1 } });
    }
  }
}

interface AgaveShape {
  readonly seed: number;
  readonly leaves: number;
  readonly length: number;
  readonly width: number;
  readonly tones: Tones;
  readonly stalk: number;
}

/** Thick toothed blades in a tight spiral, each with a dark thorn. */
function addAgave(b: OrganicMeshBuilder, { seed, leaves, length, width, tones, stalk }: AgaveShape): void {
  for (let index = 0; index < leaves; index += 1) {
    if (!b.keeps(index)) {
      continue;
    }
    const inner = index / leaves;
    const yaw = index * GOLDEN_ANGLE;
    const pitch = lerp(0.12, 1.35, inner ** 0.85) + (hashUnit(seed, index) - 0.5) * 0.1;
    const size = length * lerp(1, 0.6, inner) * (0.9 + 0.2 * hashUnit(seed, index, 1));
    const wide = width * b.grown;
    const [fx, fz] = [Math.cos(yaw), Math.sin(yaw)];
    b.addSurface({
      rows: 8, sides: 8,
      at: (round, v) => {
        const angle = round * TAU;
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        const half = wide * 0.5 * Math.sin(Math.PI * lerp(0.28, 1, v ** 0.9)) ** 0.7 * (1 + 0.12 * Math.abs(c) * Math.sin(v * 44));
        const thick = wide * 0.2 * (1 - v * 0.75);
        const lift = s * thick + c * c * half * 0.55;
        const out = 0.03 + size * v * Math.cos(pitch) - lift * Math.sin(pitch);
        const y = 0.03 + inner * 0.06 + size * v * Math.sin(pitch) + lift * Math.cos(pitch) + size * 0.1 * v * v;
        const color = mixed(tones, 0.25 + 0.5 * v + 0.25 * Math.max(0, s)).lerp(C('#c9b277'), c ** 8 * 0.4).lerp(C('#46291f'), v > 0.93 ? 0.85 : 0);
        return { place: [fx * out - fz * c * half, y, fz * out + fx * c * half], color };
      }
    });
  }
  // The stalk that flowers once, with branches held out like plates.
  const wood: Tones = [C('#6f7d48'), C('#b89a5c')];
  addHerbStem(b, { seed, root: [0, 0.1, 0], tip: [0.02, stalk, 0.01], radius: 0.021, tones: wood });
  for (let branch = 0; branch < 11; branch += 1) {
    const yaw = branch * GOLDEN_ANGLE;
    const share = branch / 11;
    const y = lerp(stalk * 0.62, stalk * 0.98, share);
    const tip = around(yaw, lerp(0.15, 0.05, share), y + 0.05);
    b.addTube([[0.01, y, 0.005], around(yaw, lerp(0.09, 0.03, share), y + 0.015), tip], [0.007, 0.006, 0.004], 5, { colorBase: wood[0], colorTip: wood[1] });
    for (let bloom = 0; bloom < 7; bloom += 1) {
      const turn = bloom * GOLDEN_ANGLE;
      const spread = 0.024 * Math.sqrt(bloom / 7);
      b.addTube([tip, [tip[0] + Math.cos(turn) * spread, tip[1] + 0.02, tip[2] + Math.sin(turn) * spread], [tip[0] + Math.cos(turn) * spread * 1.5, tip[1] + 0.045, tip[2] + Math.sin(turn) * spread * 1.5]], [0.003, 0.0068, 0.005], 5, { colorBase: C('#c4a03c'), colorTip: C('#f4e08a') });
    }
  }
}

export const createDesertJoshuaAgave = (b: OrganicMeshBuilder): void => addAgave(b, { seed: 71, leaves: 34, length: 0.42, width: 0.066, tones: [C('#46664f'), C('#9ab49a')], stalk: 0.98 });
export const createBadlandsCenturyAgave = (b: OrganicMeshBuilder): void => addAgave(b, { seed: 72, leaves: 30, length: 0.47, width: 0.092, tones: [C('#43655f'), C('#94b6b0')], stalk: 0.99 });

export function createSavannaAloeCandelabra(b: OrganicMeshBuilder): void {
  addRosette(b, { seed: 73, center: [0, 0.03, 0], count: 27, leaf: { length: 0.38, width: 0.062, serration: 0.12, arch: -0.12 }, pitches: [0.12, 1.2], tones: [C('#41663f'), C('#9ab374')], segments: 6 });
  for (const [x, y, z] of [[0, 0.88, 0], [-0.13, 0.76, 0.07], [0.12, 0.72, -0.08], [0.05, 0.66, 0.14]]) {
    addHerbStem(b, { seed: 73, root: [0, 0.14, 0], tip: [x, y, z], radius: 0.011, tones: [C('#5c6e40'), C('#a8543a')] });
    // Tubes hang below, buds stand above.
    for (let bloom = 0; bloom < 44; bloom += 1) {
      const share = bloom / 44;
      const yaw = bloom * GOLDEN_ANGLE;
      const from = [x * lerp(0.9, 1, share), y - 0.2 * (1 - share), z * lerp(0.9, 1, share)];
      const drop = lerp(-0.024, 0.016, share);
      const out = lerp(0.03, 0.007, share ** 2);
      if (b.keeps(bloom)) {
        b.addTube([from, [from[0] + Math.cos(yaw) * out, from[1] + drop * 0.3, from[2] + Math.sin(yaw) * out], [from[0] + Math.cos(yaw) * out * 1.15, from[1] + drop, from[2] + Math.sin(yaw) * out * 1.15]], [0.003, 0.0065 * b.grown, 0.0042], 5, { colorBase: C('#d3431f'), colorTip: share < 0.45 ? C('#f8b23c') : C('#e8602c') });
      }
    }
  }
}
