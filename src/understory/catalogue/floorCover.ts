import { hexColor as C } from '../../core/color';
import { GOLDEN_ANGLE, lerp, TAU, type Vec3 } from '../../core/math';
import { hashUnit } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import { addFlower, addRosette, around, mixed, type Tones } from '../parts';

/** Plants that close over the floor of woods and the water of bogs. */

/** Creeping stems with pairs of small, round, waxy leaves and a few pale flowers. */
export function createRoundLeafCarpet(b: OrganicMeshBuilder): void {
  const green: Tones = [C('#2c4a1c'), C('#7f9a45')];
  const stemTones: Tones = [C('#6a4a34'), C('#7c8a48')];
  const stems = 34;
  for (let stem = 0; stem < stems; stem += 1) {
    const own = (key: number): number => hashUnit(141, stem, key);
    const share = Math.sqrt((stem + 0.4) / stems);
    const yaw = stem * GOLDEN_ANGLE + own(1) * 0.6;
    const root = around(yaw, 0.3 * share);
    const height = lerp(0.24, 0.1, share * share) * (0.75 + 0.5 * own(2));
    const lean = yaw + (own(3) - 0.5) * 1.6;
    const run = lerp(0.03, 0.12, share) * (0.6 + 0.8 * own(4));
    const at = (t: number): Vec3 => [root[0] + Math.cos(lean) * run * t * t, height * (t - 0.12 * t * t) - 0.01, root[2] + Math.sin(lean) * run * t * t];
    b.addTube([at(0), at(0.5), at(1)], [0.0028, 0.0022, 0.0014], 3, { colorBase: stemTones[0], colorTip: stemTones[1], capEnd: false });
    const pairs = 4;
    for (let pair = 0; pair < pairs; pair += 1) {
      const t = lerp(0.42, 1, pair / (pairs - 1));
      const turn = lean + pair * (Math.PI / 2) + own(5) * 0.5;
      for (const side of [0, 1]) {
        const random = (key: number): number => hashUnit(142, stem, pair * 2 + side, key);
        const length = lerp(0.066, 0.05, pair / (pairs - 1)) * (0.8 + 0.45 * random(1));
        const light = lerp(0.62, 1.12, t) * (0.85 + 0.3 * random(2));
        // A leaf here and there has begun to turn.
        const aged = random(3) > 0.9 ? C('#a8954a') : green[1];
        b.addSculptedLeaf({
          origin: at(t), yaw: turn + side * Math.PI + (random(4) - 0.5) * 0.5, pitch: lerp(0.05, 0.6, pair / pairs) + (random(5) - 0.5) * 0.7, roll: (random(6) - 0.5) * 0.8,
          length, width: length * 0.66, arch: length * 0.16, cup: length * 0.09, segments: 5, colorBase: mixed([green[0], aged], 0.25, light), colorTip: mixed([green[0], aged], 0.62 + 0.38 * random(7), light)
        });
      }
    }
  }
  for (let flower = 0; flower < 4; flower += 1) {
    const [x, , z] = around(flower * 1.9 + 0.7, 0.1 + 0.05 * flower);
    const top = 0.27 + 0.05 * hashUnit(143, flower);
    b.addTube([[x * 0.8, 0, z * 0.8], [x * 0.92, top * 0.6, z * 0.92], [x, top, z]], [0.0018, 0.0015, 0.0012], 3, { colorBase: stemTones[0], colorTip: C('#8a6a80'), capEnd: false });
    addFlower(b, { center: [x, top, z], facing: around(flower * 2.3, 0.8, 0.8), radius: 0.022, petals: 5, width: 0.62, cup: 0.35, petal: [C('#a070b4'), C('#dcc4e6')], disc: { radius: 0.0036, tones: [C('#c8b050'), C('#f0e080')] } });
  }
}

/** Dry leaves that curl up from the soil, so that the floor has an uneven skin. */
export function createLeafDrift(b: OrganicMeshBuilder): void {
  const tones = ['#7a5230', '#96683a', '#5d4028', '#a67c48', '#6b4a30', '#8a7048'].map(C);
  const leaves = 64;
  for (let leaf = 0; leaf < leaves; leaf += 1) {
    const random = (key: number): number => hashUnit(144, leaf, key);
    const tone = tones[leaf % tones.length];
    const length = lerp(0.06, 0.125, random(1));
    b.addSculptedLeaf({
      origin: around(leaf * GOLDEN_ANGLE + random(2) * 0.4, 0.62 * Math.sqrt((leaf + 0.5) / leaves), 0.006 + 0.022 * random(3)),
      yaw: random(4) * TAU, pitch: (random(5) - 0.35) * 0.5, roll: (random(6) - 0.5) * 0.9, length, width: length * lerp(0.42, 0.66, random(7)), arch: length * lerp(-0.12, 0.3, random(8)), cup: length * lerp(0.02, 0.12, random(9)),
      serration: random(10) > 0.6 ? 0.22 : 0, segments: 4, colorBase: tone.clone().multiplyScalar(0.85), colorTip: tone.clone().multiplyScalar(0.8 + 0.45 * random(11))
    });
  }
}

/** Round pads with a notch, flat on the water, some with a rim that lifts, and one white flower. */
export function createLilyPads(b: OrganicMeshBuilder): void {
  const pads = 11;
  for (let pad = 0; pad < pads; pad += 1) {
    const random = (key: number): number => hashUnit(145, pad, key);
    const [x, , z] = around(pad * GOLDEN_ANGLE + random(1) * 0.7, 0.72 * Math.sqrt((pad + 0.2) / pads));
    const radius = lerp(0.075, 0.17, random(2));
    const [turn, lift] = [random(3) * TAU, random(4) > 0.72 ? 0.035 : 0.004];
    const tone = mixed([C('#3f5a22'), C('#8fa044')], random(5), 0.8 + 0.4 * random(6));
    const rim = random(7) > 0.75 ? C('#8a6434') : tone.clone().multiplyScalar(1.2);
    b.addSurface({
      rows: 4,
      sides: 16,
      at: (round, v) => {
        // The first and the last side meet in the notch.
        const open = Math.min(round, 1 - round) * 16;
        const reach = radius * v * (open < 0.5 ? 0.12 : 1) * (1 + 0.04 * Math.sin(round * 40 + pad));
        const angle = turn + round * TAU;
        return { place: [x + Math.cos(angle) * reach, 0.006 + lift * v ** 4 * (0.5 + 0.5 * Math.sin(angle * 2)), z + Math.sin(angle) * reach], color: tone.clone().lerp(rim, v ** 5 * 0.7) };
      }
    });
  }
  addFlower(b, { center: [0.16, 0.035, 0.12], radius: 0.06, petals: 12, width: 0.36, cup: 0.7, petal: [C('#e8dcc8'), C('#fffaf0')], disc: { radius: 0.014, tones: [C('#d8a42c'), C('#f4d860')] } });
}

/** A tussock of long, thin, arching blades, green above and straw below. */
export function createSedgeTussock(b: OrganicMeshBuilder): void {
  addRosette(b, { seed: 146, count: 46, leaf: { length: 0.62, width: 0.013, arch: 0.42 }, pitches: [0.25, 1.1], tones: [C('#6a6234'), C('#a3955a')], segments: 5 });
  addRosette(b, { seed: 147, count: 58, leaf: { length: 0.92, width: 0.012, arch: 0.4 }, pitches: [0.75, 1.5], tones: [C('#3c4a20'), C('#8c9a4c')], segments: 6 });
}
