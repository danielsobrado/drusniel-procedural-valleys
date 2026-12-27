import { hexColor as C } from '../../core/color';
import { GOLDEN_ANGLE, lerp, TAU, type Vec3 } from '../../core/math';
import { hashUnit } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import { addFlower, addRosette, around, mixed, type Tones } from '../parts';

/** Plants that close over the floor of woods and the water of bogs. */

/** Creeping stems with pairs of small, round, waxy leaves and a few pale flowers. */
export function createRoundLeafCarpet(b: OrganicMeshBuilder): void {
  const green: Tones = [C('#1c3216'), C('#75904a')];
  const stemTones: Tones = [C('#5c5a30'), C('#8a9c50')];
  const stems = 24;
  for (let stem = 0; stem < stems; stem += 1) {
    const own = (key: number): number => hashUnit(141, stem, key);
    const share = Math.sqrt((stem + 0.4) / stems);
    const yaw = stem * GOLDEN_ANGLE + own(1) * 0.6;
    const root = around(yaw, 0.3 * share);
    const height = lerp(0.24, 0.1, share * share) * (0.75 + 0.5 * own(2));
    const lean = yaw + (own(3) - 0.5) * 1.6;
    const run = lerp(0.03, 0.12, share) * (0.6 + 0.8 * own(4));
    const at = (t: number): Vec3 => [root[0] + Math.cos(lean) * run * t * t, height * (t - 0.12 * t * t) - 0.01, root[2] + Math.sin(lean) * run * t * t];
    b.addTube([at(0), at(0.55), at(1)], [0.0034, 0.0028, 0.0018], 3, { colorBase: stemTones[0], colorTip: stemTones[1], capEnd: false });
    const pairs = 3;
    for (let pair = 0; pair < pairs; pair += 1) {
      const t = lerp(0.4, 1, pair / (pairs - 1));
      const turn = lean + pair * (Math.PI / 2) + own(5) * 0.5;
      for (const side of [0, 1]) {
        const random = (key: number): number => hashUnit(142, stem, pair * 2 + side, key);
        const length = lerp(0.084, 0.06, pair / (pairs - 1)) * (0.68 + 0.6 * random(1));
        const light = lerp(0.42, 1.15, t) * (0.85 + 0.3 * random(2));
        // A leaf here and there has begun to turn.
        const aged = random(3) > 0.9 ? C(random(8) > 0.5 ? '#b8a05c' : '#a87e50') : green[1];
        b.addSculptedLeaf({
          origin: at(t), yaw: turn + side * Math.PI + (random(4) - 0.5) * 0.5, pitch: lerp(0.05, 0.6, pair / pairs) + (random(5) - 0.5) * 0.7, roll: (random(6) - 0.5) * 0.8,
          length, width: length * lerp(0.62, 0.84, random(9)), arch: length * lerp(0.08, 0.2, random(10)), cup: length * 0.1, segments: 5, colorBase: mixed([green[0], aged], 0.25, light), colorTip: mixed([green[0], aged], 0.62 + 0.38 * random(7), light)
        });
      }
    }
  }
  for (let flower = 0; flower < 2; flower += 1) {
    const [x, , z] = around(flower * 1.9 + 0.7, 0.1 + 0.05 * flower);
    const top = 0.23 + 0.04 * hashUnit(143, flower);
    b.addTube([[x * 0.8, 0, z * 0.8], [x * 0.92, top * 0.6, z * 0.92], [x, top, z]], [0.0018, 0.0015, 0.0012], 3, { colorBase: stemTones[0], colorTip: C('#8a6a80'), capEnd: false });
    addFlower(b, { center: [x, top, z], facing: around(flower * 2.3, 0.8, 0.8), radius: 0.013, petals: 5, width: 0.66, cup: 0.35, petal: [C('#a070b4'), C('#dcc4e6')], disc: { radius: 0.0036, tones: [C('#c8b050'), C('#f0e080')] } });
  }
}

/** Dry leaves heaped by the wind: domed or rolled along their midrib, their ends on the soil over their own shade. */
export function createLeafDrift(b: OrganicMeshBuilder): void {
  const tones = ['#75533f', '#97745a', '#54402f', '#ab8e72', '#63503f', '#86694e', '#43342a', '#8a7a58'].map(C);
  const shade = C('#241b14');
  const leaves = 50;
  for (let leaf = 0; leaf < leaves; leaf += 1) {
    const random = (key: number): number => hashUnit(144, leaf, key);
    const tone = tones[leaf % tones.length];
    const share = (leaf + 0.5) / leaves;
    const length = lerp(0.038, 0.095, random(1) ** 1.5);
    const width = length * lerp(0.42, 0.68, random(7));
    const yaw = random(4) * TAU;
    // The heap is close in its middle and frays outwards.
    const [x, , z] = around(leaf * GOLDEN_ANGLE + random(2) * 0.9, 0.5 * share ** 0.62);
    const arch = length * lerp(0.01, 0.13, random(8));
    // The tip hangs below the foot by as much as the leaf is domed.
    const lift = 0.007 + arch * 0.65 + 0.03 * (1 - share) * random(3);
    if (b.keepsSmall) {
      b.addSculptedLeaf({ origin: [x + 0.008, 0.006, z + 0.01], yaw, pitch: 0, length: length * 1.04, width: width * 1.2, arch: 0, cup: 0, segments: 2, colorBase: shade });
    }
    b.addSculptedLeaf({
      origin: [x, lift, z], yaw, pitch: random(5) * (b.keepsSmall ? 0.16 : 0.04), roll: (random(6) - 0.5) * (b.keepsSmall ? 0.5 : 0.1), length, width, arch: b.keepsSmall ? arch : arch * 0.3, cup: width * lerp(0.03, 0.2, random(9)),
      serration: random(10) > 0.6 ? 0.16 : 0, segments: 5, colorBase: tone.clone().multiplyScalar(0.6 + 0.35 * random(12)), colorTip: tone.clone().multiplyScalar(0.75 + 0.6 * random(11))
    });
  }
}

/** Roots of a large tree that break the surface, wander, fork and go under again. */
export function createSurfaceRoots(b: OrganicMeshBuilder): void {
  const bark: Tones = [C('#3a2e22'), C('#7a6a52')];
  const roots = 5;
  for (let root = 0; root < roots; root += 1) {
    const own = (...keys: readonly number[]): number => hashUnit(148, root, ...keys);
    const wander = (from: Vec3, start: number, reach: number, radius: number, key: number): readonly Vec3[] => {
      const joints = 8;
      const points: Vec3[] = [from];
      let yaw = start;
      for (let joint = 1; joint <= joints; joint += 1) {
        const [x, , z] = points[joint - 1];
        yaw += (own(key, joint) - 0.5) * 1.1;
        const rise = joint === joints ? -radius * 1.6 : radius * lerp(0.35, -0.5, joint / joints) + (own(key, joint, 2) - 0.5) * radius * 0.9;
        points.push([x + (Math.cos(yaw) * reach) / joints, rise, z + (Math.sin(yaw) * reach) / joints]);
      }
      b.addTube(points, points.map((_, joint) => radius * lerp(1, 0.28, joint / joints)), 7, { colorBase: bark[0].clone().lerp(bark[1], own(key, 3)), colorTip: bark[1], fluteCount: 3, fluteDepth: 0.16 });
      return points;
    };
    const yaw = (root / roots) * 1.9 - 0.95 + (own(1) - 0.5) * 0.4;
    const along = wander([-0.7, 0.02, (root - 2) * 0.16], yaw, lerp(1.2, 2.2, own(2)), lerp(0.045, 0.085, own(3)), 10);
    wander(along[3], yaw + (own(4) > 0.5 ? 0.9 : -0.9), 0.8, 0.034, 20);
  }
}

/** Round pads with a notch, flat on the water, some with a rim that lifts, and one white flower. */
export function createLilyPads(b: OrganicMeshBuilder): void {
  const pads = 26;
  for (let pad = 0; pad < pads; pad += 1) {
    const random = (key: number): number => hashUnit(145, pad, key);
    const [x, , z] = around(pad * GOLDEN_ANGLE + random(1) * 1.3, 0.74 * ((pad + 0.4) / pads) ** 0.7);
    const radius = lerp(0.04, 0.105, random(2) ** 1.4);
    const [turn, lift] = [random(3) * TAU, random(4) > 0.8 ? 0.01 : 0.002];
    const tone = mixed([C('#6f9440'), C('#e0e690')], random(5), 1.9 + 1.1 * random(6));
    const rim = random(7) > 0.82 ? C('#a07a40').multiplyScalar(2) : tone.clone().multiplyScalar(1.5);
    b.addSurface({
      rows: 2,
      sides: 14,
      at: (round, v) => {
        // The first and the last side meet in the notch.
        const open = Math.min(round, 1 - round) * 14;
        const reach = radius * v * (open < 0.5 ? 0.12 : 1) * (1 + 0.04 * Math.sin(round * 40 + pad));
        const angle = turn - round * TAU;
        return { place: [x + Math.cos(angle) * reach, 0.014 + lift * v ** 4 * (0.5 + 0.5 * Math.sin(angle * 2)), z + Math.sin(angle) * reach], color: tone.clone().multiplyScalar(0.8).lerp(rim, v ** 4 * 0.85) };
      }
    });
  }
  addFlower(b, { center: [0.16, 0.035, 0.12], radius: 0.06, petals: 9, width: 0.42, cup: 0.7, petal: [C('#e8dcc8'), C('#fffaf0')], disc: { radius: 0.014, tones: [C('#d8a42c'), C('#f4d860')] } });
}

/** A tussock of long, thin, arching blades, green above and straw below. */
export function createSedgeTussock(b: OrganicMeshBuilder): void {
  addRosette(b, { seed: 146, count: 46, leaf: { length: 0.62, width: 0.013, arch: 0.42 }, pitches: [0.25, 1.1], tones: [C('#6a6234'), C('#a3955a')], segments: 5 });
  addRosette(b, { seed: 147, count: 58, leaf: { length: 0.92, width: 0.012, arch: 0.4 }, pitches: [0.75, 1.5], tones: [C('#3c4a20'), C('#8c9a4c')], segments: 6 });
}
