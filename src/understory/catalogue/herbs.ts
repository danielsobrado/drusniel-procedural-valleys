import { hexColor as C } from '../../core/color';
import { GOLDEN_ANGLE, lerp, TAU, type Vec3 } from '../../core/math';
import { hashUnit } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import { addFlorets, addFlower, addFrond, addHerbStem, addRosette, around, mixed, type Tones } from '../parts';

/** Soft-stemmed flowers and big-leaved plants. */

/** Foot and head of the n-th stem of a tuft. */
function stemOf(seed: number, index: number, count: number, spread: number, height: number): { root: Vec3; tip: Vec3; yaw: number; tall: number } {
  const lean = Math.sqrt((index + 0.4) / count);
  const yaw = index * GOLDEN_ANGLE + hashUnit(seed, index, 1) * 0.6;
  const tall = height * lerp(1, 0.72, lean) * (0.9 + 0.2 * hashUnit(seed, index, 2));
  return { root: around(yaw, spread * lean * 0.25, 0.01), tip: around(yaw, spread * lean, tall), yaw, tall };
}

export function createCoastalSeaHolly(b: OrganicMeshBuilder): void {
  const leaf: Tones = [C('#456a68'), C('#a9c4c0')];
  addRosette(b, { seed: 101, count: 13, leaf: { length: 0.2, width: 0.11, serration: 0.34 }, pitches: [0.15, 0.7], tones: leaf });
  for (let index = 0; index < 8; index += 1) {
    const { root, tip, yaw } = stemOf(101, index, 8, 0.17, 0.44);
    addHerbStem(b, { seed: index, root, tip, radius: 0.0065, tones: [C('#5e8480'), C('#6a80c0')], leaves: 4, leaf: { length: 0.09, width: 0.05, serration: 0.34 } });
    // A ruff of spiny bracts below a cone of tiny flowers.
    for (let bract = 0; bract < 11; bract += 1) {
      b.addSculptedLeaf({ origin: tip, yaw: yaw + (bract / 11) * TAU, pitch: 0.12 + 0.2 * (bract % 2), length: 0.056, width: 0.016, arch: 0.004, serration: 0.4, segments: 4, colorBase: C('#5d74b8'), colorTip: C('#b4cfd8') });
    }
    b.addBlob({ center: [tip[0], tip[1] + 0.022, tip[2]], radiusX: 0.019, radiusY: 0.026, radiusZ: 0.019, rings: 5, sides: 9, ribAmp: 0.1, colorBase: C('#4158a0'), colorTop: C('#7f98dc') });
    addFlorets(b, { seed: 1010 + index, center: [tip[0], tip[1] + 0.012, tip[2]], radius: 0.021, height: 0.037, count: 24, size: 0.0045, tones: [C('#4a64b4'), C('#b8caf4')] });
  }
}

export function createGrasslandYarrowClump(b: OrganicMeshBuilder): void {
  // Feather leaves, cut almost to threads.
  for (let index = 0; index < 13; index += 1) {
    const yaw = index * GOLDEN_ANGLE;
    addFrond(b, { origin: around(yaw, 0.015, 0.01), yaw, length: 0.17 + 0.05 * hashUnit(102, index), rise: lerp(0.06, 0.2, index / 13), droop: 0.05, pairs: 9, leaflet: 0.026, narrow: 0.2, stem: C('#5b7c3e'), tones: [C('#44682f'), C('#86a85c')] });
  }
  for (let index = 0; index < 8; index += 1) {
    const { root, tip } = stemOf(102, index, 8, 0.17, 0.45);
    addHerbStem(b, { seed: index, root, tip, radius: 0.0048, tones: [C('#567a3a'), C('#8a9c5c')], leaves: 5, leaf: { length: 0.055, width: 0.011, serration: 0.45, pitch: 0.7 } });
    addFlorets(b, { seed: 1020 + index, center: tip, radius: 0.05, height: 0.012, count: 52, size: 0.0062, tones: index % 3 === 1 ? [C('#c86a8a'), C('#f3b8c8')] : [C('#d8cfa8'), C('#fffbee')], rays: C('#7f9450') });
  }
}

export function createGrasslandThistleRosette(b: OrganicMeshBuilder): void {
  const leaf: Tones = [C('#3f6238'), C('#8fae74')];
  addRosette(b, { seed: 103, count: 13, leaf: { length: 0.27, width: 0.08, serration: 0.42 }, pitches: [0.12, 0.7], tones: leaf, segments: 8 });
  for (let index = 0; index < 5; index += 1) {
    const { root, tip } = stemOf(103, index, 5, 0.15, 0.47);
    addHerbStem(b, { seed: index, root, tip, radius: 0.009, tones: leaf, leaves: 5, leaf: { length: 0.11, width: 0.036, serration: 0.42, pitch: 0.65 } });
    b.addBlob({ center: [tip[0], tip[1] + 0.014, tip[2]], radiusX: 0.024, radiusY: 0.024, radiusZ: 0.024, rings: 6, sides: 12, ribAmp: 0.12, ribFreq: 6, colorBase: C('#3f5c34'), colorTop: C('#7d9466') });
    for (let scale = 0; scale < 22; scale += 1) {
      const share = scale / 22;
      b.addSculptedLeaf({ origin: [tip[0], tip[1] + 0.004 + share * 0.02, tip[2]], yaw: scale * GOLDEN_ANGLE, pitch: lerp(0, 0.9, share), length: 0.036, width: 0.008, arch: -0.004, segments: 2, colorBase: C('#4d6c3e'), colorTip: C('#b9c49c') });
    }
    for (let thread = 0; thread < 40; thread += 1) {
      const share = Math.sqrt(thread / 40);
      b.addSculptedLeaf({ origin: [tip[0], tip[1] + 0.03, tip[2]], yaw: thread * GOLDEN_ANGLE, pitch: lerp(1.5, 0.55, share), length: 0.042, width: 0.0042, arch: 0.004, segments: 2, colorBase: C('#8a2c80'), colorTip: C('#dc78cc') });
    }
  }
}

export function createGrasslandPoppyTuft(b: OrganicMeshBuilder): void {
  for (let index = 0; index < 13; index += 1) {
    const yaw = index * GOLDEN_ANGLE;
    b.addSculptedLeaf({ origin: around(yaw, 0.01, 0.01), yaw, pitch: lerp(0.25, 1, index / 13), length: 0.19 + 0.05 * hashUnit(104, index), width: 0.052, arch: 0.05, serration: 0.5, segments: 8, colorBase: C('#44693a'), colorTip: C('#86a868') });
  }
  for (let index = 0; index < 9; index += 1) {
    const { root, tip, yaw } = stemOf(104, index, 9, 0.2, 0.42);
    addHerbStem(b, { seed: index, root, tip, radius: 0.0038, tones: [C('#4b7136'), C('#7c9c58')] });
    if (index % 4 === 3) {
      // A nodding bud, still closed.
      b.addTube([tip, [tip[0] + Math.cos(yaw) * 0.02, tip[1] + 0.012, tip[2] + Math.sin(yaw) * 0.02], [tip[0] + Math.cos(yaw) * 0.034, tip[1] - 0.012, tip[2] + Math.sin(yaw) * 0.034]], [0.0028, 0.0025, 0.0025], 4, { colorBase: C('#7c9c58') });
      b.addBlob({ center: [tip[0] + Math.cos(yaw) * 0.036, tip[1] - 0.028, tip[2] + Math.sin(yaw) * 0.036], radiusX: 0.0115, radiusY: 0.019, radiusZ: 0.0115, rings: 5, sides: 8, ribAmp: 0.05, colorBase: C('#5a7c40'), colorTop: C('#86a45e') });
      continue;
    }
    const facing = around(yaw, 0.45 * hashUnit(104, index, 5), 1);
    const red: Tones = [C('#8c1614'), C('#ea3a24')];
    addFlower(b, { center: tip, facing, radius: 0.056, petals: 4, width: 1.15, cup: 0.85, petal: red, turn: index });
    addFlower(b, { center: tip, facing, radius: 0.052, petals: 4, width: 1.05, cup: 1.5, petal: red, turn: index + 0.8, disc: { radius: 0.011, tones: [C('#5c6e3c'), C('#94a060')], height: 1.3 } });
    addFlorets(b, { seed: 1040 + index, center: [tip[0], tip[1] + 0.006, tip[2]], radius: 0.018, height: 0.006, count: 14, size: 0.003, tones: [C('#17121c'), C('#3a3040')] });
  }
}

export function createBadlandsMarigoldTuft(b: OrganicMeshBuilder): void {
  const felt: Tones = [C('#677e64'), C('#b6c4a4')];
  addRosette(b, { seed: 105, count: 26, leaf: { length: 0.13, width: 0.03, serration: 0.2 }, pitches: [0.15, 1], tones: felt });
  for (let index = 0; index < 11; index += 1) {
    const { root, tip, yaw } = stemOf(105, index, 11, 0.18, 0.32);
    addHerbStem(b, { seed: index, root, tip, radius: 0.0038, tones: felt, leaves: 2, leaf: { length: 0.05, width: 0.012 } });
    const facing = around(yaw, 0.35, 1);
    addFlower(b, { center: tip, facing, radius: 0.04, petals: 13, width: 0.32, cup: 0.02, petal: [C('#e09a14'), C('#fcd235')] });
    addFlower(b, { center: tip, facing, radius: 0.031, petals: 11, width: 0.32, cup: 0.35, turn: 0.2, petal: [C('#e8a51a'), C('#fbcb2c')], disc: { radius: 0.0125, tones: [C('#c27a16'), C('#eeb02c')], height: 0.6 } });
  }
}

export function createRoadChicoryStalk(b: OrganicMeshBuilder): void {
  const green: Tones = [C('#47693a'), C('#86a262')];
  addRosette(b, { seed: 106, count: 13, leaf: { length: 0.19, width: 0.052, serration: 0.36 }, pitches: [0.1, 0.7], tones: green, segments: 7 });
  for (let index = 0; index < 5; index += 1) {
    const { root, tip, yaw } = stemOf(106, index, 5, 0.19, 0.56);
    addHerbStem(b, { seed: index, root, tip, radius: 0.0062, tones: green, leaves: 5, leaf: { length: 0.06, width: 0.015, pitch: 0.8 } });
    for (let bloom = 0; bloom < 5; bloom += 1) {
      const share = 0.42 + bloom * 0.145;
      const turn = yaw + bloom * GOLDEN_ANGLE;
      const node: Vec3 = [lerp(root[0], tip[0], share ** 1.6), tip[1] * lerp(share, 1, 0.12), lerp(root[2], tip[2], share ** 1.6)];
      const center: Vec3 = bloom === 4 ? tip : [node[0] + Math.cos(turn) * 0.036, node[1] + 0.024, node[2] + Math.sin(turn) * 0.036];
      if (bloom !== 4) {
        b.addTube([node, center], [0.0035, 0.003], 4, { colorBase: green[1], capEnd: false });
      }
      const facing = around(turn, 0.9, 0.7);
      if ((bloom + index) % 4 === 3) {
        b.addBlob({ center, radiusX: 0.0075, radiusY: 0.013, radiusZ: 0.0075, rings: 4, sides: 6, ribAmp: 0.1, colorBase: green[0], colorTop: C('#6a86c8') });
      } else {
        addFlower(b, { center, facing, radius: 0.034, petals: 16, width: 0.26, cup: 0.06, petal: [C('#c3d2f6'), C('#5a80e0')], disc: { radius: 0.0062, tones: [C('#3c50a8'), C('#8fa4e8')], height: 0.8 } });
      }
    }
  }
}

export function createFarmCornflowerTuft(b: OrganicMeshBuilder): void {
  const green: Tones = [C('#5c7460'), C('#9db094')];
  for (let index = 0; index < 8; index += 1) {
    const { root, tip, yaw } = stemOf(131, index, 8, 0.2, 0.56);
    addHerbStem(b, { seed: index, root, tip, radius: 0.0036, tones: green, leaves: 4, leaf: { length: 0.09, width: 0.009, pitch: 0.9 } });
    const facing = around(yaw, 0.5 * hashUnit(131, index), 1);
    b.addBlob({ center: [tip[0], tip[1] - 0.008, tip[2]], radiusX: 0.009, radiusY: 0.013, radiusZ: 0.009, rings: 4, sides: 6, ribAmp: 0.1, colorBase: green[0], colorTop: green[1] });
    addFlower(b, { center: tip, facing, radius: 0.036, petals: 9, width: 0.42, cup: 0.4, petal: [C('#1c36b8'), C('#4a78f0')] });
    addFlower(b, { center: tip, facing, radius: 0.021, petals: 8, width: 0.4, cup: 1.1, turn: 0.4, petal: [C('#3a2a9c'), C('#6a5ae0')], disc: { radius: 0.006, tones: [C('#2c1c6c'), C('#7858c8')], height: 1.2 } });
  }
}

export function createRoadMulleinSpire(b: OrganicMeshBuilder): void {
  const felt: Tones = [C('#667e5a'), C('#bccaa4')];
  addRosette(b, { seed: 107, count: 19, leaf: { length: 0.26, width: 0.095, arch: 0.24 }, pitches: [0.1, 0.95], tones: felt, segments: 6 });
  addHerbStem(b, { seed: 107, root: [0, 0.02, 0], tip: [0.02, 0.98, 0.01], radius: 0.019, tones: felt, leaves: 11, leaf: { length: 0.17, width: 0.058, pitch: 0.75 } });
  for (let index = 0; index < 96; index += 1) {
    const share = index / 96;
    const yaw = index * GOLDEN_ANGLE;
    const at: Vec3 = [0.02 * share + Math.cos(yaw) * 0.018, 0.5 + share * 0.47, 0.01 + Math.sin(yaw) * 0.018];
    // Buds everywhere; only some are open on any one day.
    if (b.keeps(index)) {
      b.addBlob({ center: at, radiusX: 0.0088 * b.grown, radiusY: 0.0088, radiusZ: 0.0088 * b.grown, rings: 3, sides: 5, ribAmp: 0.1, colorBase: felt[0], colorTop: C('#c6cc8c') });
    }
    if (hashUnit(107, index) > 0.62 + share * 0.3) {
      addFlower(b, { center: [at[0] + Math.cos(yaw) * 0.01, at[1], at[2] + Math.sin(yaw) * 0.01], facing: around(yaw, 1, 0.25), radius: 0.022, petals: 5, width: 0.78, cup: 0.1, petal: [C('#e4b424'), C('#fbe558')], disc: { radius: 0.005, tones: [C('#d07a24'), C('#e8a03c')], height: 1 } });
    }
  }
}

export function createFarmSunflowerTrio(b: OrganicMeshBuilder): void {
  const green: Tones = [C('#47702e'), C('#8cab55')];
  for (const [x, z, height, size, yaw] of [[0, 0, 1.02, 0.135, 0.2], [-0.19, 0.12, 0.82, 0.115, 0.9], [0.18, -0.1, 0.74, 0.1, -0.6]]) {
    const tip: Vec3 = [x * 1.15 + Math.cos(yaw) * 0.03, height, z * 1.15 + Math.sin(yaw) * 0.03];
    const facing: Vec3 = [Math.cos(yaw), 0.42, Math.sin(yaw)];
    addHerbStem(b, { seed: height * 10, root: [x, 0, z], tip, radius: 0.017, tones: green, leaves: 9, leaf: { length: 0.21, width: 0.135, pitch: 0.35, arch: 0.35, serration: 0.1 } });
    const center: Vec3 = [tip[0] + facing[0] * 0.02, tip[1] + 0.01, tip[2] + facing[2] * 0.02];
    addFlower(b, { center: tip, facing, radius: size * 0.72, petals: 14, width: 0.3, cup: 0.15, petal: green });
    addFlower(b, { center, facing, radius: size, petals: 21, width: 0.24, cup: 0.05, petal: [C('#dd9414'), C('#fccb28')] });
    addFlower(b, { center, facing, radius: size * 0.9, petals: 19, width: 0.24, cup: 0.32, turn: 0.15, petal: [C('#dd9414'), C('#fdd53a')], disc: { radius: size * 0.47, tones: [C('#5c4020'), C('#2a1c14')], height: 0.3 } });
    // Seeds in the crossing spirals of a real head.
    const [ax, az] = [-Math.sin(yaw), Math.cos(yaw)];
    const norm = Math.hypot(facing[0], facing[1], facing[2]);
    const n = facing.map((value) => value / norm);
    const up = [n[1] * az, n[2] * ax - n[0] * az, -n[1] * ax];
    for (let seed = 0; seed < 90; seed += 1) {
      if (!b.keeps(seed)) {
        continue;
      }
      const share = Math.sqrt((seed + 0.5) / 90);
      const [c, s] = [Math.cos(seed * GOLDEN_ANGLE) * share * size * 0.46, Math.sin(seed * GOLDEN_ANGLE) * share * size * 0.46];
      const rise = size * 0.14 * Math.sqrt(1 - share * share * 0.96);
      const dot = size * 0.032 * b.grown;
      b.addBlob({ center: [center[0] + ax * c + up[0] * s + n[0] * rise, center[1] + up[1] * s + n[1] * rise, center[2] + az * c + up[2] * s + n[2] * rise], radiusX: dot, radiusY: dot, radiusZ: dot, rings: 3, sides: 4, ribAmp: 0, colorBase: C('#4a3018'), colorTop: mixed([C('#6b5426'), C('#c8902c')], share ** 3) });
    }
  }
}

/** Upright trumpets with a lid, veined red. */
export function createWetlandPitcherPlantCluster(b: OrganicMeshBuilder): void {
  for (let index = 0; index < 11; index += 1) {
    const { tip, yaw, tall } = stemOf(108, index, 11, 0.2, 0.4);
    const lean = Math.hypot(tip[0], tip[2]);
    const size = tall / 0.4;
    b.addSurface({
      rows: 16, sides: 14,
      at: (round, v) => {
        const angle = round * TAU;
        // The skin turns in at the lip and runs back down the throat.
        const t = v < 0.8 ? v / 0.8 : 1 - (v - 0.8) * 2;
        const inside = v >= 0.8;
        const wide = size * (lerp(0.006, 0.025, t ** 1.5) + (t > 0.93 ? (t - 0.93) * 0.16 : 0)) * (inside ? 0.86 : 1);
        const out = lean * t ** 1.8;
        const vein = Math.max(0, Math.sin(angle * 7 + Math.sin(t * 9))) ** 3 * t ** 1.5;
        const color = mixed([C('#4d7434'), C('#b4c266')], t).lerp(C('#a02338'), Math.min(1, vein * 0.9 + Math.max(0, t - 0.8) * 1.6)).multiplyScalar(inside ? 0.6 : 1);
        const wing = Math.cos(angle) < -0.95 ? 1.35 : 1;
        return { place: [Math.cos(yaw) * out + Math.cos(angle + yaw) * wide * wing, tall * t, Math.sin(yaw) * out + Math.sin(angle + yaw) * wide * wing], color };
      }
    });
    b.addSculptedLeaf({ origin: [tip[0] - Math.cos(yaw) * 0.03 * size, tall * 0.995, tip[2] - Math.sin(yaw) * 0.03 * size], yaw, pitch: 0.55, length: 0.074 * size, width: 0.06 * size, arch: 0.026, cup: 0.014, segments: 6, colorBase: C('#a8303f'), colorTip: C('#d8a45c') });
  }
  for (const [x, z, height] of [[0.04, 0.02, 0.48], [-0.06, 0.05, 0.43]]) {
    addHerbStem(b, { seed: 3, root: [0, 0, 0], tip: [x, height, z], radius: 0.005, tones: [C('#5d8038'), C('#8c4a40')] });
    addFlower(b, { center: [x, height, z], facing: [0.3, -1, 0.2], radius: 0.048, petals: 5, width: 0.62, cup: 0.8, petal: [C('#7c1c30'), C('#c84a50')], disc: { radius: 0.021, tones: [C('#a8b050'), C('#dcd880')], height: 0.6 } });
    addFlower(b, { center: [x, height + 0.004, z], facing: [-0.1, 1, 0], radius: 0.03, petals: 5, width: 0.6, cup: -0.2, petal: [C('#7c8a40'), C('#a85048')] });
  }
}

export function createWetlandSkunkCabbageRosette(b: OrganicMeshBuilder): void {
  addRosette(b, { seed: 109, count: 15, leaf: { length: 0.42, width: 0.2, arch: 0.3 }, pitches: [0.35, 1.15], tones: [C('#356a2a'), C('#92bb50')], segments: 9 });
  // A hood folded round the flower spike.
  for (const [x, z, height, turn] of [[0.12, 0.1, 0.21, 0.6], [-0.13, 0.07, 0.17, 2.4]]) {
    b.addSurface({
      rows: 14, sides: 16,
      at: (round, v) => {
        const angle = round * TAU;
        const open = Math.max(0, Math.cos(angle)) ** 3;
        const wide = 0.056 * Math.sin(Math.PI * lerp(0.2, 0.985, v)) ** 0.75;
        const twist = turn + v * 0.7;
        const dent = 1 - open * 0.75 * Math.sin(Math.PI * Math.min(1, v * 1.15)) ** 0.8;
        const streak = Math.max(0, Math.sin(angle * 9 + v * 6)) ** 2;
        return { place: [x + Math.cos(angle + twist) * wide * dent + 0.03 * v * v * Math.cos(turn), height * v, z + Math.sin(angle + twist) * wide * dent + 0.03 * v * v * Math.sin(turn)], color: mixed([C('#5a2038'), C('#a4506a')], v).lerp(C('#b9b25c'), streak * 0.5).multiplyScalar(1 - open * 0.55) };
      }
    });
    addFlorets(b, { seed: 1090, center: [x + Math.cos(turn) * 0.026, height * 0.3, z + Math.sin(turn) * 0.026], radius: 0.02, height: 0.042, count: 26, size: 0.0055, tones: [C('#b89a48'), C('#efe19a')] });
  }
}

/** Broad blades from one crown, as bananas and their kin carry them. */
function addPaddles(b: OrganicMeshBuilder, seed: number, count: number, height: number, spread: number, length: number, width: number, tones: Tones): void {
  for (let index = 0; index < count; index += 1) {
    const { root, tip, yaw } = stemOf(seed, index, count, spread, height);
    addHerbStem(b, { seed: index, root, tip, radius: 0.0085, tones });
    b.addSculptedLeaf({ origin: tip, yaw, pitch: lerp(0.95, 0.35, index / count), roll: (hashUnit(seed, index, 7) - 0.5) * 0.7, length: length * (0.85 + 0.3 * hashUnit(seed, index, 8)), width, arch: length * 0.34, cup: width * 0.18, segments: 9, colorBase: tones[0], colorTip: tones[1] });
  }
}

export function createSeasonalHeliconiaCluster(b: OrganicMeshBuilder): void {
  addPaddles(b, 110, 13, 0.32, 0.2, 0.38, 0.12, [C('#2f6428'), C('#7eb04a')]);
  for (let index = 0; index < 4; index += 1) {
    const { root, tip, yaw } = stemOf(111, index, 4, 0.15, 0.62);
    addHerbStem(b, { seed: index, root, tip, radius: 0.0085, tones: [C('#4c7c34'), C('#b8382c')] });
    // Boat-shaped bracts left and right of a zigzag stem.
    for (let bract = 0; bract < 7; bract += 1) {
      const side = bract % 2 === 0 ? 0 : Math.PI;
      const from: Vec3 = [tip[0] + Math.cos(yaw + side) * 0.004, tip[1] - 0.12 + bract * 0.034, tip[2] + Math.sin(yaw + side) * 0.004];
      const size = lerp(0.13, 0.06, bract / 7);
      for (const roll of [-1, 1]) {
        b.addSculptedLeaf({ origin: from, yaw: yaw + side, pitch: 0.42 + bract * 0.05, roll: roll * 1.15, length: size, width: size * 0.34, arch: -size * 0.12, cup: size * 0.05, segments: 6, colorBase: C('#cc2a22'), colorTip: C('#f4c02c') });
      }
    }
  }
}

export function createRainforestBirdOfParadise(b: OrganicMeshBuilder): void {
  addPaddles(b, 112, 15, 0.42, 0.24, 0.32, 0.12, [C('#315f34'), C('#7da468')]);
  for (const [x, z, height, yaw] of [[-0.16, 0.05, 0.72, 2.6], [0.15, 0.08, 0.66, 0.4], [0.02, -0.16, 0.6, 4.4]]) {
    const head: Vec3 = [x, height, z];
    const out = (reach: number, rise: number): Vec3 => [x + Math.cos(yaw) * reach, height + rise, z + Math.sin(yaw) * reach];
    addHerbStem(b, { seed: 4, root: [x * 0.2, 0, z * 0.2], tip: head, radius: 0.0095, tones: [C('#476f3c'), C('#7a9458')] });
    // The beak, then sails of orange and one blue arrow.
    b.addTube([out(-0.015, -0.012), out(0.05, 0.006), out(0.13, 0.016), out(0.2, 0.022)], [0.01, 0.0165, 0.0115, 0.0015], 8, { colorBase: C('#5d7a44'), colorTip: C('#c0485a') });
    for (let sail = 0; sail < 6; sail += 1) {
      b.addSculptedLeaf({ origin: out(0.02 + sail * 0.008, 0.008), yaw: yaw + (hashUnit(112, sail) - 0.5) * 0.7, pitch: 1.6 - sail * 0.17, roll: (sail % 2 ? 1 : -1) * 0.8, length: 0.13, width: 0.031, arch: -0.012, segments: 6, colorBase: C('#df5a14'), colorTip: C('#fba52c') });
    }
    b.addSculptedLeaf({ origin: out(0.035, 0.01), yaw, pitch: 0.75, length: 0.11, width: 0.018, segments: 5, colorBase: C('#2c3c9c'), colorTip: C('#5a78dc') });
  }
}

export function createRainforestMonsteraPatch(b: OrganicMeshBuilder): void {
  const tones: Tones = [C('#234f24'), C('#5f9a45')];
  for (let index = 0; index < 13; index += 1) {
    const { root, tip, yaw } = stemOf(113, index, 13, 0.27, 0.46);
    addHerbStem(b, { seed: index, root, tip, radius: 0.007, tones });
    // A heart cut into fingers: a wide strip along the rib, then lobes from it.
    const size = 0.27 * (0.8 + 0.4 * hashUnit(113, index, 4));
    const pitch = -0.25 - 0.3 * hashUnit(113, index, 5);
    b.addSculptedLeaf({ origin: tip, yaw, pitch, length: size, width: size * 0.42, arch: size * 0.12, cup: size * 0.03, segments: 6, colorBase: tones[0], colorTip: tones[1] });
    for (let lobe = 0; lobe < 6; lobe += 1) {
      const t = lobe / 6;
      const along = size * t * 0.86;
      const origin: Vec3 = [tip[0] + Math.cos(yaw) * along * Math.cos(pitch), tip[1] + along * Math.sin(pitch) + size * 0.12 * Math.sin(Math.PI * t) - 0.001, tip[2] + Math.sin(yaw) * along * Math.cos(pitch)];
      for (const side of [-1, 1]) {
        b.addSculptedLeaf({ origin, yaw: yaw + side * lerp(1.95, 0.5, t), pitch: pitch * 0.35 + 0.05, length: size * lerp(0.56, 0.42, Math.abs(t - 0.25) * 1.6), width: size * 0.19, arch: size * 0.07, segments: 5, colorBase: tones[0], colorTip: tones[1] });
      }
    }
  }
  addHerbStem(b, { seed: 2, root: [0, 0, 0], tip: [0.05, 0.39, -0.02], radius: 0.007, tones: [C('#4d7a38'), C('#a8b878')] });
  // A hood that opens towards the light, behind the spike it shelters.
  b.addTube([[0.05, 0.39, -0.02], [0.052, 0.45, -0.02], [0.054, 0.5, -0.02]], [0.013, 0.015, 0.006], 9, { colorBase: C('#c9a83c'), colorTip: C('#e8d07a'), fluteCount: 6, fluteDepth: 0.12, twist: 8 });
  b.addVeinedLeaf({ origin: [0.03, 0.385, -0.02], yaw: 0, pitch: 1.9, bend: 1.15, length: 0.17, width: 0.12, heart: 0.5, veins: 4, pleat: 0.012, ruffle: 0.04, sag: 0.42, colorBase: C('#8fa85c'), colorTip: C('#d9d8b4'), colorVein: C('#a3b070') });
}

export function createRainforestBromeliadEpiphyte(b: OrganicMeshBuilder): void {
  addRosette(b, { seed: 114, center: [0, 0.03, 0], count: 27, leaf: { length: 0.36, width: 0.052, arch: 0.38, serration: 0.05 }, pitches: [0.35, 1.25], tones: [C('#386a2c'), C('#8cb854')], segments: 8 });
  for (let bract = 0; bract < 30; bract += 1) {
    const share = bract / 30;
    b.addSculptedLeaf({ origin: [0, 0.12 + share * 0.2, 0], yaw: bract * GOLDEN_ANGLE, pitch: lerp(0.45, 1.3, share), length: lerp(0.11, 0.055, share), width: 0.03, arch: 0.012, cup: 0.007, segments: 4, colorBase: C('#c41e34'), colorTip: share > 0.7 ? C('#fbc13c') : C('#f0503a') });
  }
}

export function createSeasonalBambooCulmClump(b: OrganicMeshBuilder): void {
  for (let index = 0; index < 10; index += 1) {
    const { root, tip, yaw, tall } = stemOf(115, index, 10, 0.3, 1.1);
    const at = (t: number): Vec3 => [lerp(root[0], tip[0], t * t), tall * t, lerp(root[2], tip[2], t * t)];
    const thick = lerp(0.017, 0.011, index / 10);
    const cane = mixed([C('#5a7c34'), C('#c0ba58')], hashUnit(115, index, 3));
    for (let joint = 0; joint < 8; joint += 1) {
      const [from, to] = [joint / 8, (joint + 1) / 8];
      const radius = thick * lerp(1, 0.45, from);
      b.addTube([at(from), at((from + to) / 2), at(to)], [radius * 1.14, radius * 0.96, radius * 1.02], 8, { colorBase: cane.clone().multiplyScalar(0.78), colorTip: cane, capEnd: joint === 7 });
      if (joint < 3) {
        continue;
      }
      for (let twig = 0; twig < 2; twig += 1) {
        const turn = yaw + joint * Math.PI + twig * 1.1;
        const node = at(to);
        const reach = 0.13 + 0.05 * hashUnit(115, index, joint, twig);
        const end: Vec3 = [node[0] + Math.cos(turn) * reach, node[1] + 0.05, node[2] + Math.sin(turn) * reach];
        b.addTube([node, end], [0.0032, 0.0018], 3, { colorBase: cane, capEnd: false });
        for (let leaf = 0; leaf < 5; leaf += 1) {
          const share = 0.45 + leaf * 0.14;
          b.addSculptedLeaf({ origin: [lerp(node[0], end[0], share), lerp(node[1], end[1], share), lerp(node[2], end[2], share)], yaw: turn + (leaf % 2 ? 0.65 : -0.65), pitch: -0.15 - 0.3 * hashUnit(115, joint, leaf), length: 0.11, width: 0.0155, arch: 0.02, segments: 3, colorBase: C('#426c2c'), colorTip: C('#93b856') });
        }
      }
    }
  }
}

export function createSeasonalCycadCrown(b: OrganicMeshBuilder): void {
  // Old leaf bases plate the trunk in spirals.
  b.addTube([[0, -0.04, 0], [0, 0.18, 0], [0, 0.36, 0]], [0.105, 0.1, 0.085], 12, { colorBase: C('#3f3026'), colorTip: C('#5c4836') });
  for (let index = 0; index < 90; index += 1) {
    const share = index / 90;
    b.addSculptedLeaf({ origin: around(index * GOLDEN_ANGLE, 0.088, share * 0.36), yaw: index * GOLDEN_ANGLE, pitch: 0.95, length: 0.06, width: 0.04, arch: 0.004, cup: 0.01, segments: 2, colorBase: C('#4d3a2c'), colorTip: C('#a08664') });
  }
  for (let index = 0; index < 23; index += 1) {
    const inner = index / 23;
    addFrond(b, { origin: around(index * GOLDEN_ANGLE, 0.03, 0.36), yaw: index * GOLDEN_ANGLE, length: lerp(0.6, 0.34, inner), rise: lerp(0.24, 0.52, inner), droop: lerp(0.34, 0.2, inner), pairs: 19, leaflet: 0.125, narrow: 0.085, stem: C('#7c8a48'), tones: [C('#2f5c2a'), C('#7fa84c')] });
  }
  b.addTube([[0, 0.36, 0], [0, 0.44, 0], [0, 0.53, 0]], [0.038, 0.046, 0.012], 12, { colorBase: C('#8a5c2c'), colorTip: C('#d49a48'), fluteCount: 8, fluteDepth: 0.2, twist: 7 });
}

export function createRainforestTreeFern(b: OrganicMeshBuilder): void {
  b.addTube([[0, -0.06, 0], [0.02, 0.22, 0], [0.03, 0.46, 0.01], [0, 0.72, 0.02]], [0.11, 0.075, 0.065, 0.06], 12, { colorBase: C('#2f241c'), colorTip: C('#54402e') });
  for (let index = 0; index < 100; index += 1) {
    const share = index / 100;
    b.addSculptedLeaf({ origin: [0.028 * Math.sin(share * 3) + Math.cos(index * GOLDEN_ANGLE) * 0.064, share * 0.7, Math.sin(index * GOLDEN_ANGLE) * 0.064 + 0.01], yaw: index * GOLDEN_ANGLE, pitch: -1.1, length: 0.085, width: 0.014, arch: -0.008, segments: 2, colorBase: C('#33261c'), colorTip: C('#7d6044') });
  }
  for (let index = 0; index < 17; index += 1) {
    const inner = index / 17;
    addFrond(b, { origin: around(index * GOLDEN_ANGLE, 0.03, 0.7), yaw: index * GOLDEN_ANGLE, length: lerp(0.72, 0.42, inner), rise: lerp(0.3, 0.56, inner), droop: lerp(0.46, 0.24, inner), pairs: 21, leaflet: 0.16, narrow: 0.2, stem: C('#5f4a30'), tones: [C('#2f6228'), C('#86b84c')] });
  }
  // Young fronds still rolled up.
  for (let index = 0; index < 3; index += 1) {
    const yaw = index * 2.1;
    const turns = Array.from({ length: 12 }, (_, step): Vec3 => {
      const angle = 1.4 - step * 0.62;
      const size = 0.034 * (1 - step / 13);
      return step < 2 ? around(yaw, 0.02 + step * 0.012, 0.74 + step * 0.09) : around(yaw, 0.034 + (1 - Math.cos(angle)) * size, 0.88 + Math.sin(angle) * size);
    });
    b.addTube(turns, turns.map((_, step) => 0.0085 * (1 - step / 15)), 6, { colorBase: C('#5a4530'), colorTip: C('#8fa850') });
  }
}

export function createTemperateRainDevilsClub(b: OrganicMeshBuilder): void {
  const cane: Tones = [C('#5b5238'), C('#a39468')];
  for (const [x, z, height] of [[0, 0, 0.82], [-0.13, 0.1, 0.7], [0.14, -0.08, 0.62], [0.05, 0.16, 0.5]]) {
    const tip: Vec3 = [x * 1.3, height, z * 1.3];
    addHerbStem(b, { seed: height * 10, root: [x, 0, z], tip, radius: 0.014, tones: cane });
    for (let thorn = 0; thorn < 46; thorn += 1) {
      if (b.keeps(thorn)) {
        const share = 0.04 + (thorn / 46) * 0.92;
        const [sx, , sz] = around(thorn * GOLDEN_ANGLE, 1);
        const at: Vec3 = [x * lerp(1, 1.3, share ** 1.6), height * share, z * lerp(1, 1.3, share ** 1.6)];
        b.addSpike(at, [at[0] + sx * 0.026, at[1] + 0.003, at[2] + sz * 0.026], 0.0022, C('#c8b47c'));
      }
    }
    for (let leaf = 0; leaf < 6; leaf += 1) {
      const yaw = leaf * GOLDEN_ANGLE + x * 5;
      const from: Vec3 = [tip[0], height * (0.99 - leaf * 0.055), tip[2]];
      const hub: Vec3 = [from[0] + Math.cos(yaw) * 0.12, from[1] + 0.05, from[2] + Math.sin(yaw) * 0.12];
      b.addTube([from, hub], [0.0052, 0.004], 5, { colorBase: C('#8a9c50') });
      // A maple-like hand: seven toothed lobes from one point.
      for (let lobe = 0; lobe < 7; lobe += 1) {
        const turn = (lobe - 3) * 0.62;
        b.addSculptedLeaf({ origin: hub, yaw: yaw + turn, pitch: -0.08 - 0.05 * Math.abs(lobe - 3), length: 0.175 * lerp(1, 0.6, Math.abs(lobe - 3) / 3), width: 0.095, arch: 0.02, serration: 0.24, segments: 5, colorBase: C('#386428'), colorTip: C('#84ad4c') });
      }
    }
    for (let berry = 0; berry < 34; berry += 1) {
      const share = berry / 34;
      const [ox, , oz] = around(berry * GOLDEN_ANGLE, 0.026 * (1 - share * 0.75));
      if (b.keeps(berry)) {
        b.addBlob({ center: [tip[0] + ox, height + 0.02 + share * 0.12, tip[2] + oz], radiusX: 0.0088 * b.grown, radiusY: 0.0088, radiusZ: 0.0088 * b.grown, rings: 4, sides: 6, ribAmp: 0, colorBase: C('#a81a1c'), colorTop: C('#f0503c') });
      }
    }
  }
}

/** Heart-shaped blades a metre long that hang from arching stalks. */
export function createRainforestElephantEar(b: OrganicMeshBuilder): void {
  const count = 9;
  for (let index = 0; index < count; index += 1) {
    const random = (key: number): number => hashUnit(116, index, key);
    const inner = index / (count - 1);
    const yaw = index * GOLDEN_ANGLE + (random(1) - 0.5) * 0.5;
    const rise = lerp(0.55, 1.5, inner) * (0.9 + 0.2 * random(2));
    const run = lerp(0.62, 0.2, inner);
    const size = lerp(0.98, 0.74, inner) * (0.85 + 0.25 * random(3));
    const tip = around(yaw, run, rise);
    b.addTube([around(yaw, 0.03, -0.03), around(yaw, run * 0.32, rise * 0.7), tip], [0.03, 0.019, 0.011], 5, { colorBase: C('#3f5a2c'), colorTip: C('#7d9a52') });
    const light = 0.8 + 0.35 * inner;
    b.addVeinedLeaf({
      origin: tip, yaw, pitch: lerp(-0.1, 0.35, inner), bend: lerp(0.95, 1.25, random(4)), roll: (random(5) - 0.5) * 0.5, length: size, width: size * 0.86, heart: 0.85, veins: 5, pleat: 0.022, ruffle: 0.07, sag: 0.1,
      colorBase: C('#1f4a1e').multiplyScalar(light), colorTip: C('#356c33').multiplyScalar(light), colorVein: C('#7ba064').multiplyScalar(light)
    });
  }
}

/** A nest of broad, wavy blades that rise from one crown and bow outwards. */
export function createRainforestNestFern(b: OrganicMeshBuilder): void {
  const count = 15;
  for (let index = 0; index < count; index += 1) {
    const random = (key: number): number => hashUnit(117, index, key);
    const inner = index / (count - 1);
    const yaw = index * GOLDEN_ANGLE + (random(1) - 0.5) * 0.4;
    const light = 0.78 + 0.35 * inner;
    b.addVeinedLeaf({
      origin: around(yaw, 0.05, 0.02), yaw, pitch: lerp(0.62, 1.42, inner) + (random(2) - 0.5) * 0.16, bend: lerp(1.35, 0.75, inner) * (0.8 + 0.5 * random(3)), roll: (random(4) - 0.5) * 0.4,
      length: lerp(1.35, 1.15, inner) * (0.85 + 0.25 * random(5)), width: 0.36 * (0.85 + 0.3 * random(6)), veins: 7, pleat: 0.045, ruffle: 0.13, sag: -0.1,
      colorBase: C('#1d4a22').multiplyScalar(light), colorTip: C('#3a7033').multiplyScalar(light), colorVein: C('#789c58').multiplyScalar(light)
    });
  }
}

/** Stiff upright swords with a pale edge. */
export function createRainforestSwordLily(b: OrganicMeshBuilder): void {
  for (let index = 0; index < 17; index += 1) {
    const random = (key: number): number => hashUnit(118, index, key);
    const inner = index / 16;
    const yaw = index * GOLDEN_ANGLE;
    b.addSculptedLeaf({ origin: around(yaw, 0.05 * (1 - inner), -0.02), yaw, pitch: lerp(0.75, 1.5, inner) + (random(1) - 0.5) * 0.2, roll: random(2) - 0.5, length: lerp(0.8, 1.2, random(3)), width: 0.075, arch: lerp(0.22, 0.03, inner), cup: 0.02, segments: 6, colorBase: C('#24481f'), colorTip: C('#6f9148') });
  }
}

/** Low arching leaves of two shapes that close over the soil. */
export function createRainforestUndergrowth(b: OrganicMeshBuilder): void {
  for (let index = 0; index < 30; index += 1) {
    const random = (key: number): number => hashUnit(119, index, key);
    const yaw = index * GOLDEN_ANGLE + random(1) * 0.8;
    const out = 0.5 * Math.sqrt((index + 0.3) / 30);
    const light = 0.8 + 0.4 * random(2);
    const broad = index % 4 === 0;
    b.addSculptedLeaf({
      origin: around(yaw, out, 0), yaw: yaw + (random(3) - 0.5) * 1.6, pitch: lerp(1.2, 0.55, random(4)), roll: (random(5) - 0.5) * 0.6, length: broad ? 0.3 : lerp(0.34, 0.56, random(6)), width: broad ? 0.17 : 0.062, arch: broad ? 0.07 : 0.15, cup: 0.014, segments: broad ? 3 : 4,
      colorBase: C('#1d3f1a').multiplyScalar(light), colorTip: C('#437636').multiplyScalar(light)
    });
  }
}
