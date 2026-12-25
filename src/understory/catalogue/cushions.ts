import { hexColor as C } from '../../core/color';
import { GOLDEN_ANGLE, lerp, TAU } from '../../core/math';
import { hashUnit } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import { addCushion, addFlorets, addFlower, addHerbStem, addRosette, around, mixed, onCushion, type CushionShape, type Tones } from '../parts';

/** Low mounds and mats: cushion plants, mosses, lichens. */

const berries = (b: OrganicMeshBuilder, shape: CushionShape, count: number, size: number, tones: Tones, lift = 0): void => {
  for (let index = 0; index < count; index += 1) {
    const { place } = onCushion(shape, index * 3 + 1, count * 3 + 2);
    b.addBlob({ center: [place[0], place[1] + size * 0.6 + lift, place[2]], radiusX: size, radiusY: size, radiusZ: size, rings: 4, sides: 7, ribAmp: 0, colorBase: tones[0], colorTop: tones[1] });
  }
};

export function createSteppeCushionBuckwheat(b: OrganicMeshBuilder): void {
  const mound: CushionShape = { seed: 41, radius: 0.27, height: 0.12, leaves: 190, leaf: { length: 0.042, width: 0.019 }, tones: [C('#5b6c48'), C('#a9b58e')] };
  addCushion(b, mound);
  for (let index = 0; index < 13; index += 1) {
    const { place } = onCushion(mound, index, 15);
    const tip = [place[0] * 1.2, place[1] + 0.1 + 0.05 * hashUnit(41, index), place[2] * 1.2];
    addHerbStem(b, { seed: index, root: place, tip, radius: 0.004, tones: [C('#84946e'), C('#a8794e')] });
    addFlorets(b, { seed: 410 + index, center: tip, radius: 0.028, height: 0.017, count: 13, size: 0.009, tones: [C('#d2742c'), C('#f3cf45')] });
  }
}

export function createTundraArcticWillowMat(b: OrganicMeshBuilder): void {
  const mat: CushionShape = { seed: 42, radius: 0.3, height: 0.07, leaves: 170, leaf: { length: 0.055, width: 0.034 }, tones: [C('#4a6838'), C('#93ad66')] };
  addCushion(b, mat);
  for (let index = 0; index < 7; index += 1) {
    const yaw = index * GOLDEN_ANGLE;
    b.addTube([around(yaw, 0.04, 0.03), around(yaw + 0.3, 0.17, 0.045), around(yaw + 0.2, 0.33, 0.012)], [0.012, 0.009, 0.005], 5, { colorBase: C('#6b4a38'), colorTip: C('#94705a') });
  }
  for (let index = 0; index < 13; index += 1) {
    const { place } = onCushion(mat, index, 16);
    const height = 0.05 + 0.03 * hashUnit(42, index);
    b.addTube([place, [place[0], place[1] + height, place[2]]], [0.004, 0.003], 4, { colorBase: C('#8a6a4a') });
    b.addBlob({ center: [place[0], place[1] + height + 0.018, place[2]], radiusX: 0.011, radiusY: 0.026, radiusZ: 0.011, rings: 6, sides: 8, ribAmp: 0.22, ribFreq: 6, colorBase: C('#b8564a'), colorTop: C('#efe6c8') });
  }
}

export function createTundraCrowberryCushion(b: OrganicMeshBuilder): void {
  const mounds: CushionShape[] = [[0, 0, 0.21, 0.105, 150], [-0.17, 0.11, 0.14, 0.075, 70], [0.17, -0.1, 0.13, 0.075, 65]].map(([x, z, radius, height, leaves], index) => ({ seed: 43 + index, radius, height, leaves, center: [x, 0, z], leaf: { length: 0.036, width: 0.0095 }, tones: [C('#33502a'), C('#87914a')] }));
  mounds.forEach((mound, index) => {
    addCushion(b, mound);
    berries(b, mound, index === 0 ? 12 : 5, 0.0095, [C('#17131f'), C('#4d4166')]);
  });
}

/** Cup lichens in branching tufts, pale at the tips. */
export function createTundraReindeerLichenClump(b: OrganicMeshBuilder): void {
  const [base, tip] = [C('#7d8a72'), C('#eceedd')];
  for (let tuft = 0; tuft < 17; tuft += 1) {
    const root = around(tuft * GOLDEN_ANGLE, 0.22 * Math.sqrt(tuft / 17), -0.005);
    const size = lerp(0.075, 0.045, tuft / 17) * (0.8 + 0.4 * hashUnit(44, tuft));
    b.addBlob({ center: [root[0], size * 0.35, root[2]], radiusX: size * 0.55, radiusY: size * 0.42, radiusZ: size * 0.55, rings: 4, sides: 9, ribAmp: 0.2, colorBase: base.clone().multiplyScalar(0.7), colorTop: base });
    for (let arm = 0; arm < 13; arm += 1) {
      const yaw = arm * GOLDEN_ANGLE + tuft;
      const out = Math.sqrt((arm + 0.5) / 13);
      const at = (angle: number, share: number): number[] => [root[0] + Math.cos(angle) * size * out * share, size * share * (1.35 - 0.6 * out), root[2] + Math.sin(angle) * size * out * share];
      const fork = at(yaw, 0.75);
      b.addTube([at(yaw, 0.2), fork, at(yaw + 0.35, 1.25)], [0.0046, 0.004, 0.0018], 4, { colorBase: base, colorTip: tip });
      if (!b.keepsSmall) {
        continue;
      }
      b.addTube([fork, at(yaw - 0.5, 1.2)], [0.0034, 0.0013], 4, { colorBase: mixed([base, tip], 0.5), colorTip: tip });
    }
  }
}

export function buildMossCushions(b: OrganicMeshBuilder): void {
  for (let index = 0; index < 8; index += 1) {
    const [x, , z] = around(index * GOLDEN_ANGLE, 0.36 * Math.sqrt(index / 8));
    const radius = lerp(0.19, 0.1, index / 8);
    addCushion(b, { seed: 45 + index, radius, height: radius * 0.42, leaves: Math.round(radius * 620), center: [x, 0, z], leaf: { length: 0.03, width: 0.011 }, tones: index % 3 === 1 ? [C('#4a5a24'), C('#a9b04a')] : [C('#36561f'), C('#86a83c')] });
  }
}

export function createWetlandSundewSphagnumPad(b: OrganicMeshBuilder): void {
  const pad: CushionShape = { seed: 53, radius: 0.27, height: 0.09, leaves: 200, leaf: { length: 0.034, width: 0.016 }, tones: [C('#6d8038'), C('#c4bd62')] };
  addCushion(b, pad);
  for (const [x, z, y] of [[0, 0, 0.1], [-0.13, 0.08, 0.085], [0.12, -0.08, 0.085], [0.06, 0.15, 0.07]]) {
    for (let index = 0; index < 9; index += 1) {
      const yaw = index * GOLDEN_ANGLE + x * 9;
      const lift = 0.25 + 0.5 * hashUnit(53, index);
      const end = [x + Math.cos(yaw) * 0.06, y + 0.06 * lift, z + Math.sin(yaw) * 0.06];
      b.addTube([[x, y, z], end], [0.0028, 0.0022], 3, { colorBase: C('#8aa04a'), colorTip: C('#c8503c'), capEnd: false });
      b.addBlob({ center: end, radiusX: 0.0135, radiusY: 0.005, radiusZ: 0.0135, rings: 3, sides: 8, ribAmp: 0.1, colorBase: C('#a93a34'), colorTop: C('#df4a42') });
      // Sticky hairs with a bead of dew each.
      for (let hair = 0; hair < 6; hair += 1) {
        if (b.keepsSmall && b.keeps(hair + index)) {
          const turn = (hair / 6) * TAU;
          const drop = [end[0] + Math.cos(turn) * 0.018, end[1] + 0.011, end[2] + Math.sin(turn) * 0.018];
          b.addSpike([end[0] + Math.cos(turn) * 0.008, end[1] + 0.003, end[2] + Math.sin(turn) * 0.008], drop, 0.0009, C('#d04a48'));
          b.addBlob({ center: drop, radiusX: 0.0024, radiusY: 0.0024, radiusZ: 0.0024, rings: 3, sides: 4, ribAmp: 0, colorBase: C('#ef8f8a'), colorTop: C('#ffe4e0') });
        }
      }
    }
    addHerbStem(b, { seed: 5, root: [x, y, z], tip: [x + 0.015, y + 0.15, z + 0.01], radius: 0.0032, tones: [C('#a4503e'), C('#b8684c')] });
    addFlower(b, { center: [x + 0.015, y + 0.152, z + 0.01], radius: 0.02, petals: 5, width: 0.6, cup: 0.3, petal: [C('#efe0e4'), C('#fdf8f8')], disc: { radius: 0.005, tones: [C('#c9b84a'), C('#eadf78')] } });
  }
}

export function createCoastalSamphireTuft(b: OrganicMeshBuilder): void {
  const green: Tones = [C('#4f7c44'), C('#93b85c')];
  for (let stem = 0; stem < 19; stem += 1) {
    const yaw = stem * GOLDEN_ANGLE;
    const lean = Math.sqrt(stem / 19);
    const height = lerp(0.3, 0.15, lean) * (0.85 + 0.3 * hashUnit(54, stem));
    const red = hashUnit(54, stem, 1) * 0.8;
    const joint = (t: number): number[] => [Math.cos(yaw) * (0.02 + lean * 0.17 * t), height * t, Math.sin(yaw) * (0.02 + lean * 0.17 * t)];
    // Fleshy beads, one on the next, with pairs of side shoots.
    const beads = (at: (t: number) => number[], count: number, size: number): void => {
      if (!b.keepsSmall) {
        b.addTube([at(0), at(1)], [size, size * 0.8], 4, { colorBase: green[0], colorTip: mixed(green, 1).lerp(C('#c4513f'), red) });
        return;
      }
      for (let bead = 0; bead < count; bead += 1) {
        const [from, to] = [at(bead / count), at((bead + 1) / count)];
        const color = mixed(green, bead / count).lerp(C('#c4513f'), red * (bead / count) ** 2);
        b.addTube([from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2], to], [size * 0.72, size, size * 0.82], 6, { colorBase: color, colorTip: color.clone().multiplyScalar(1.12) });
      }
    };
    beads(joint, 6, 0.0095);
    for (let side = 0; side < 4; side += 1) {
      const from = joint(0.34 + side * 0.15);
      const turn = yaw + side * 1.6 + 0.8;
      beads((t) => [from[0] + Math.cos(turn) * 0.035 * t, from[1] + height * 0.26 * t, from[2] + Math.sin(turn) * 0.035 * t], 3, 0.0068);
    }
  }
}

export function createFarmCloverHayPatch(b: OrganicMeshBuilder): void {
  for (let index = 0; index < 34; index += 1) {
    const root = around(index * GOLDEN_ANGLE, 0.24 * Math.sqrt(index / 34), 0);
    const height = lerp(0.14, 0.07, index / 34) * (0.8 + 0.4 * hashUnit(55, index));
    const tip = [root[0] * 1.25, height, root[2] * 1.25];
    b.addTube([root, tip], [0.0018, 0.0013], 3, { colorBase: C('#527c38'), capEnd: false });
    for (let leaf = 0; leaf < 3; leaf += 1) {
      b.addSculptedLeaf({ origin: tip, yaw: index + (leaf / 3) * TAU, pitch: 0.12 + 0.25 * hashUnit(55, index, leaf), length: 0.05, width: 0.042, arch: 0.004, cup: 0.003, segments: 4, colorBase: C('#3f6c2c'), colorTip: C('#7fab52') });
    }
  }
  for (let index = 0; index < 9; index += 1) {
    const root = around(index * GOLDEN_ANGLE + 1, 0.2 * Math.sqrt((index + 0.3) / 9), 0);
    const tip = [root[0] * 1.2, 0.17 + 0.05 * hashUnit(56, index), root[2] * 1.2];
    addHerbStem(b, { seed: index, root, tip, radius: 0.0026, tones: [C('#527c38'), C('#7ba04c')], leaves: 2, leaf: { length: 0.04, width: 0.024 } });
    addFlorets(b, { seed: 560 + index, center: tip, radius: 0.015, height: 0.021, count: 34, size: 0.0052, tones: [C('#b0407c'), C('#f0b4cc')] });
  }
}

/** Broad ribbed leaves flat on the ground, with seed spikes. */
export function createRoadPlantainWheel(b: OrganicMeshBuilder): void {
  addRosette(b, { seed: 57, count: 19, leaf: { length: 0.2, width: 0.088, arch: 0.18 }, pitches: [0.08, 0.95], tones: [C('#3f662c'), C('#86aa54')], segments: 7 });
  for (let index = 0; index < 8; index += 1) {
    const yaw = index * GOLDEN_ANGLE;
    const tip = around(yaw, 0.07 + 0.04 * hashUnit(57, index), 0.2 + 0.07 * hashUnit(57, index, 1));
    addHerbStem(b, { seed: index, root: [0, 0.01, 0], tip, radius: 0.004, tones: [C('#6e8a48'), C('#8a9a58')] });
    b.addTube([[tip[0] * 0.8, tip[1] * 0.72, tip[2] * 0.8], [tip[0] * 0.94, tip[1] * 0.9, tip[2] * 0.94], [tip[0] * 1.02, tip[1] * 1.12, tip[2] * 1.02]], [0.0046, 0.0056, 0.002], 8, { colorBase: C('#7d7a48'), colorTip: C('#a08a58'), fluteCount: 5, fluteDepth: 0.2, twist: 9 });
  }
}
