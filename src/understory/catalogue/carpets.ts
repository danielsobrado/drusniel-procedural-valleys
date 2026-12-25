import { hexColor as C } from '../../core/color';
import { GOLDEN_ANGLE, lerp, TAU, type Vec3 } from '../../core/math';
import { hashUnit } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import { addFlorets, addFlower, addHerbStem, addRosette, around, type Tones } from '../parts';

/** Patches of many small stems, and the tall stands of farm and mire. */

const scattered = (seed: number, index: number, count: number, spread: number): Vec3 =>
  around(index * GOLDEN_ANGLE + hashUnit(seed, index, 1) * 0.5, spread * Math.sqrt((index + 0.3) / count));

export function createFarmCornMaizeSheaf(b: OrganicMeshBuilder): void {
  const green: Tones = [C('#4a7230'), C('#9cb65c')];
  for (const [index, [x, z, height]] of [[0, 0, 1.12], [-0.17, 0.1, 0.98], [0.17, -0.08, 1.04], [-0.05, -0.18, 0.9], [0.1, 0.18, 0.94]].entries()) {
    const at = (t: number): Vec3 => [x * (1 + 0.15 * t), height * t, z * (1 + 0.15 * t)];
    for (let joint = 0; joint < 7; joint += 1) {
      const [from, to] = [joint / 7, (joint + 1) / 7];
      const thick = lerp(0.0165, 0.007, from);
      b.addTube([at(from), at((from + to) / 2), at(to)], [thick * 1.12, thick, thick * 0.98], 8, { colorBase: green[0], colorTip: C('#8aa254') });
    }
    // Leaves left and right in turn; each wraps the stalk, rises and falls over.
    for (let leaf = 0; leaf < 9; leaf += 1) {
      const t = 0.12 + leaf * 0.088;
      const size = 0.4 * Math.sin(Math.PI * lerp(0.35, 0.8, leaf / 9)) * (0.9 + 0.2 * hashUnit(121, index, leaf));
      b.addSculptedLeaf({ origin: at(t), yaw: index * 1.3 + leaf * Math.PI + (hashUnit(121, index, leaf, 1) - 0.5) * 0.8, pitch: lerp(0.42, 0.8, leaf / 9), length: size, width: 0.058, arch: size * 0.26, cup: 0.012, segments: 10, colorBase: green[0], colorTip: green[1] });
    }
    // A cob in its husk with silk at the end.
    const yaw = index * 2.2;
    const node = at(0.47);
    const point = (reach: number, rise: number): Vec3 => [node[0] + Math.cos(yaw) * reach, node[1] + rise, node[2] + Math.sin(yaw) * reach];
    b.addTube([point(0.008, 0), point(0.03, 0.05), point(0.045, 0.105), point(0.052, 0.14)], [0.01, 0.0215, 0.0185, 0.007], 9, { colorBase: C('#7d9a48'), colorTip: C('#c8cf86'), fluteCount: 5, fluteDepth: 0.06 });
    for (let husk = 0; husk < 4; husk += 1) {
      b.addSculptedLeaf({ origin: point(0.018, 0.01), yaw: yaw + (husk - 1.5) * 0.9, pitch: 1.12, length: 0.16, width: 0.032, arch: 0.012, segments: 5, colorBase: C('#6f9040'), colorTip: C('#c2cc84') });
    }
    for (let silk = 0; silk < 9; silk += 1) {
      b.addSculptedLeaf({ origin: point(0.05, 0.135), yaw: silk * GOLDEN_ANGLE, pitch: 0.6, length: 0.045, width: 0.0035, arch: 0.02, segments: 3, colorBase: C('#d8b868'), colorTip: C('#8c4a2c') });
    }
    for (let plume = 0; plume < 9; plume += 1) {
      const turn = plume * GOLDEN_ANGLE;
      const lean = plume === 0 ? 0.01 : 0.055 + 0.03 * hashUnit(121, plume);
      const top = at(1);
      const end: Vec3 = [top[0] + Math.cos(turn) * lean, height + 0.13 - lean * 0.4, top[2] + Math.sin(turn) * lean];
      b.addTube([top, [lerp(top[0], end[0], 0.45), height + 0.08, lerp(top[2], end[2], 0.45)], end], [0.0036, 0.0052, 0.0016], 5, { colorBase: C('#a89c50'), colorTip: C('#dcc27a') });
    }
  }
}

/** Jointed stems with whorls of thread-like branches. */
export function createTaigaHorsetailReedPatch(b: OrganicMeshBuilder): void {
  const green: Tones = [C('#3f6a34'), C('#8bb05a')];
  for (let stem = 0; stem < 9; stem += 1) {
    const root = scattered(122, stem, 9, 0.2);
    const height = 0.52 * (0.65 + 0.35 * hashUnit(122, stem, 2));
    const at = (t: number): Vec3 => [root[0] * (1 + 0.12 * t), height * t, root[2] * (1 + 0.12 * t)];
    b.addTube([at(-0.04), at(0.5), at(1)], [0.0052, 0.0046, 0.0016], 7, { colorBase: green[0], colorTip: green[1], fluteCount: 4, fluteDepth: 0.12 });
    for (let whorl = 0; whorl < 9; whorl += 1) {
      const t = 0.2 + whorl * 0.088;
      const node = at(t);
      b.addTube([at(t - 0.012), at(t + 0.006)], [0.0068, 0.0056], 7, { colorBase: C('#4a3a28'), colorTip: C('#8c8a50') });
      for (let branch = 0; branch < 10; branch += 1) {
        const yaw = (branch / 10) * TAU + whorl * 0.3;
        const reach = lerp(0.1, 0.03, whorl / 9) * (0.85 + 0.3 * hashUnit(122, stem, whorl, branch));
        b.addSculptedLeaf({ origin: node, yaw, pitch: 0.5, length: reach, width: 0.0042, arch: reach * 0.16, segments: 3, colorBase: green[0], colorTip: green[1] });
      }
    }
    if (stem % 4 === 1) {
      b.addTube([at(0.98), at(1.05), at(1.13)], [0.0052, 0.0085, 0.003], 8, { colorBase: C('#8a6a3c'), colorTip: C('#c8a868'), fluteCount: 5, fluteDepth: 0.2, twist: 6 });
    }
  }
}

export function createTemperateRainOxalisCarpet(b: OrganicMeshBuilder): void {
  for (let index = 0; index < 30; index += 1) {
    const root = scattered(123, index, 30, 0.24);
    const height = 0.06 + 0.05 * hashUnit(123, index, 2);
    const tip: Vec3 = [root[0] * 1.08, height, root[2] * 1.08];
    b.addTube([root, tip], [0.0016, 0.0012], 3, { colorBase: C('#8a6a48'), colorTip: C('#7ba058'), capEnd: false });
    const turn = hashUnit(123, index, 3) * TAU;
    // Three hearts, each of two halves that fold along the middle.
    for (let heart = 0; heart < 3; heart += 1) {
      for (const side of [-1, 1]) {
        b.addSculptedLeaf({ origin: tip, yaw: turn + (heart / 3) * TAU + side * 0.36, pitch: 0.02, roll: side * 0.28, length: 0.042, width: 0.03, arch: -0.004, segments: 4, colorBase: C('#3a6a2e'), colorTip: C('#84b058') });
      }
    }
  }
  for (let index = 0; index < 8; index += 1) {
    const root = scattered(124, index, 8, 0.2);
    const tip: Vec3 = [root[0], 0.125 + 0.03 * hashUnit(124, index), root[2]];
    addHerbStem(b, { seed: index, root, tip, radius: 0.0016, tones: [C('#8a6a48'), C('#9cae6c')] });
    addFlower(b, { center: tip, facing: around(index * GOLDEN_ANGLE, 0.5, 1), radius: 0.02, petals: 5, width: 0.72, cup: 0.6, petal: [C('#e8b8d0'), C('#fdf4f8')], disc: { radius: 0.0036, tones: [C('#c8c050'), C('#f0e480')], height: 1.4 } });
  }
}

export function createTemperateRainTrilliumTrio(b: OrganicMeshBuilder): void {
  for (let index = 0; index < 8; index += 1) {
    const root = scattered(125, index, 8, 0.2);
    const height = 0.17 + 0.07 * hashUnit(125, index, 2);
    const tip: Vec3 = [root[0] * 1.1, height, root[2] * 1.1];
    addHerbStem(b, { seed: index, root, tip, radius: 0.0042, tones: [C('#6a4a3c'), C('#6a8c48')] });
    const turn = hashUnit(125, index, 3) * TAU;
    for (let leaf = 0; leaf < 3; leaf += 1) {
      b.addSculptedLeaf({ origin: tip, yaw: turn + (leaf / 3) * TAU, pitch: 0.3, length: 0.125, width: 0.1, arch: 0.028, cup: 0.01, segments: 8, colorBase: C('#2f5e2a'), colorTip: C('#73a04e') });
    }
    const lean = around(turn + 0.6, 0.02, height + 0.045);
    const center: Vec3 = [tip[0] + lean[0], lean[1], tip[2] + lean[2]];
    b.addTube([tip, center], [0.0026, 0.0024], 4, { colorBase: C('#7c9a50') });
    const facing = around(turn + 0.6, 0.55, 1);
    addFlower(b, { center, facing, radius: 0.034, petals: 3, width: 0.36, cup: 0, turn: 1.05, petal: [C('#4d7a38'), C('#7fa455')] });
    addFlower(b, { center, facing, radius: 0.052, petals: 3, width: 0.72, cup: 0.42, petal: index % 4 === 3 ? [C('#d88aa8'), C('#f6d4de')] : [C('#e8ecd8'), C('#fffdfa')] });
    addFlorets(b, { seed: 1250 + index, center: [center[0], center[1] + 0.008, center[2]], radius: 0.007, height: 0.007, count: 7, size: 0.0032, tones: [C('#d8a42c'), C('#fae07a')] });
  }
}

export function createTaigaCloudberryMat(b: OrganicMeshBuilder): void {
  for (let index = 0; index < 17; index += 1) {
    const root = scattered(126, index, 17, 0.25);
    const height = 0.055 + 0.045 * hashUnit(126, index, 2);
    const tip: Vec3 = [root[0] * 1.08, height, root[2] * 1.08];
    b.addTube([root, tip], [0.0024, 0.0018], 4, { colorBase: C('#8a5a40'), colorTip: C('#8aa254') });
    // One round leaf with five shallow, toothed lobes.
    for (let lobe = 0; lobe < 5; lobe += 1) {
      b.addSculptedLeaf({ origin: tip, yaw: index * GOLDEN_ANGLE + (lobe - 2) * 0.82, pitch: 0.16, length: 0.062 * lerp(1, 0.78, Math.abs(lobe - 2) / 2), width: 0.054, arch: 0.006, serration: 0.14, segments: 6, colorBase: C('#42682f'), colorTip: hashUnit(126, index, 3) > 0.75 ? C('#b8803c') : C('#86a852') });
    }
  }
  for (let index = 0; index < 7; index += 1) {
    const root = scattered(127, index, 7, 0.18);
    const height = 0.125 + 0.03 * hashUnit(127, index);
    addHerbStem(b, { seed: index, root, tip: [root[0], height, root[2]], radius: 0.0024, tones: [C('#8a5a40'), C('#8aa254')] });
    // Few large beads, as the berry really has.
    for (let bead = 0; bead < 15; bead += 1) {
      const y = 1 - (2 * (bead + 0.5)) / 15;
      const [x, , z] = around(bead * GOLDEN_ANGLE, 0.0105 * Math.sqrt(1 - y * y));
      b.addBlob({ center: [root[0] + x, height + 0.012 + y * 0.0095, root[2] + z], radiusX: 0.0068, radiusY: 0.0066, radiusZ: 0.0068, rings: 4, sides: 6, ribAmp: 0, colorBase: C('#d8701c'), colorTop: C('#fbc050') });
    }
    addFlower(b, { center: [root[0], height, root[2]], facing: [0, -1, 0], radius: 0.022, petals: 5, width: 0.4, cup: 0.3, petal: [C('#7c5a34'), C('#a8503c')] });
  }
}

/** Threads that hang from one side of the stem, blown by the wind. */
export function createTundraCottonGrassTuft(b: OrganicMeshBuilder): void {
  addRosette(b, { seed: 128, count: 34, leaf: { length: 0.26, width: 0.0085, arch: 0.35 }, pitches: [0.6, 1.4], tones: [C('#4f6a34'), C('#b8a45c')] });
  for (let index = 0; index < 9; index += 1) {
    const root = scattered(128, index, 9, 0.04);
    const tip = scattered(129, index, 9, 0.15);
    const height = 0.27 + 0.09 * hashUnit(129, index, 2);
    const head: Vec3 = [tip[0], height, tip[2]];
    addHerbStem(b, { seed: index, root, tip: head, radius: 0.0028, tones: [C('#5d7038'), C('#a8945a')] });
    b.addBlob({ center: [head[0], head[1] - 0.006, head[2]], radiusX: 0.0125, radiusY: 0.015, radiusZ: 0.0125, rings: 4, sides: 8, ribAmp: 0.12, colorBase: C('#b8a888'), colorTop: C('#f2eee4') });
    for (let thread = 0; thread < 30; thread += 1) {
      const share = thread / 30;
      b.addSculptedLeaf({ origin: head, yaw: thread * GOLDEN_ANGLE, pitch: lerp(-0.9, 1.4, share), length: 0.034 + 0.012 * hashUnit(129, index, thread), width: 0.0075, arch: 0.011, segments: 3, colorBase: C('#e2dccc'), colorTip: C('#ffffff') });
    }
  }
}

export function createSavannaRedOatTussock(b: OrganicMeshBuilder): void {
  addRosette(b, { seed: 130, count: 62, leaf: { length: 0.4, width: 0.0125, arch: 0.42 }, pitches: [0.55, 1.45], tones: [C('#6f7236'), C('#d0ac62')], segments: 6 });
  for (let index = 0; index < 11; index += 1) {
    const tip = scattered(131, index, 11, 0.22);
    const height = 0.4 + 0.1 * hashUnit(131, index, 2);
    addHerbStem(b, { seed: index, root: [0, 0, 0], tip: [tip[0], height, tip[2]], radius: 0.0028, tones: [C('#8f8444'), C('#b87a44')] });
    // Red-brown spikelets nod from the top, each with a long bristle.
    for (let grain = 0; grain < 7; grain += 1) {
      const yaw = grain * GOLDEN_ANGLE + index;
      const from: Vec3 = [tip[0] * (1 - grain * 0.018), height - grain * 0.017, tip[2] * (1 - grain * 0.018)];
      b.addSculptedLeaf({ origin: from, yaw, pitch: -0.45, length: 0.046, width: 0.0125, arch: 0.012, segments: 3, colorBase: C('#8a3c24'), colorTip: C('#d08a54') });
      b.addSculptedLeaf({ origin: from, yaw: yaw + 0.3, pitch: 0.25, length: 0.062, width: 0.0022, arch: 0.012, segments: 2, colorBase: C('#8a3c24'), colorTip: C('#e0b878') });
    }
  }
}

export function createDeciduousWoodAnemonePatch(b: OrganicMeshBuilder): void {
  for (let index = 0; index < 15; index += 1) {
    const root = scattered(132, index, 15, 0.25);
    const height = 0.15 + 0.06 * hashUnit(132, index, 2);
    const turn = hashUnit(132, index, 3) * TAU;
    const node: Vec3 = [root[0] * 1.05, height * 0.6, root[2] * 1.05];
    b.addTube([root, node], [0.0024, 0.002], 4, { colorBase: C('#7a5a44'), colorTip: C('#6f9048') });
    // A whorl of three leaves, each cut into three.
    for (let leaf = 0; leaf < 3; leaf += 1) {
      for (let part = -1; part <= 1; part += 1) {
        b.addSculptedLeaf({ origin: node, yaw: turn + (leaf / 3) * TAU + part * 0.5, pitch: 0.25, length: part === 0 ? 0.08 : 0.064, width: 0.028, arch: 0.013, serration: 0.3, segments: 5, colorBase: C('#3c6a30'), colorTip: C('#7fa654') });
      }
    }
    if (index % 5 === 4) {
      continue;
    }
    const tip: Vec3 = [node[0] + Math.cos(turn) * 0.012, height, node[2] + Math.sin(turn) * 0.012];
    b.addTube([node, tip], [0.0018, 0.0015], 4, { colorBase: C('#6f9048'), colorTip: C('#8a7a50') });
    const facing = around(turn, 0.4, 1);
    addFlower(b, { center: tip, facing, radius: 0.032, petals: 7, width: 0.5, cup: 0.4, petal: [C('#f0dce6'), C('#ffffff')], disc: { radius: 0.0048, tones: [C('#8aa040'), C('#c8d060')], height: 1 } });
    addFlorets(b, { seed: 1320 + index, center: [tip[0], tip[1] + 0.004, tip[2]], radius: 0.0095, height: 0.004, count: 12, size: 0.0018, tones: [C('#e0b42c'), C('#fff08a')] });
  }
}
