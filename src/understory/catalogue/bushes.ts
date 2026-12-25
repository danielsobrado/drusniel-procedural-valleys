import { hexColor as C } from '../../core/color';
import { GOLDEN_ANGLE, lerp } from '../../core/math';
import { hashUnit } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import { addFlorets, addFlower, addShrub, around, type Tones, type TwigEnd } from '../parts';

/** Woody bushes, one table row's worth of numbers each. */

const lifted = ({ tip }: TwigEnd, height: number): [number, number, number] => [tip[0], tip[1] + height, tip[2]];

/** Berries in a bunch round a twig. */
function addBerries(b: OrganicMeshBuilder, { tip, index }: TwigEnd, count: number, size: number, tones: Tones, drop: number): void {
  for (let berry = 0; berry < count; berry += 1) {
    if (!b.keeps(berry + index)) {
      continue;
    }
    const [x, , z] = around(berry * GOLDEN_ANGLE, size * 1.3);
    b.addBlob({ center: [tip[0] + x, tip[1] - drop * (berry / count), tip[2] + z], radiusX: size, radiusY: size * 1.1, radiusZ: size, rings: 4, sides: 6, ribAmp: 0, colorBase: tones[0], colorTop: tones[1] });
  }
}

export function createCoastalSeaBuckthorn(b: OrganicMeshBuilder): void {
  addShrub(b, {
    seed: 81, stems: 7, height: 0.6, spread: 0.42, thickness: 0.02, twigs: 6, leaves: 15, leaf: { length: 0.095, width: 0.019, pitch: 0.5 }, wood: [C('#54463a'), C('#8d7c68')], foliage: [C('#57785a'), C('#adc0a0')],
    end: (end) => end.random(11) < 0.50 && addBerries(b, { ...end, tip: lifted(end, -0.02) }, 8, 0.0095, [C('#d9601a'), C('#ffa53a')], 0.06)
  });
}

export function createDesertCreosoteScrub(b: OrganicMeshBuilder): void {
  addShrub(b, {
    seed: 82, stems: 10, height: 0.66, spread: 0.42, thickness: 0.012, twigs: 6, leaves: 12, bare: 0.3, leaf: { length: 0.05, width: 0.025 }, wood: [C('#3d322a'), C('#7a6854')], foliage: [C('#55662f'), C('#a3a84e')],
    end: (end) => end.random(11) < 0.25 && addFlower(b, { center: end.tip, facing: around(end.yaw, 0.5, 1), radius: 0.017, petals: 5, width: 0.5, petal: [C('#d8a020'), C('#f6d94a')], disc: { radius: 0.005, tones: [C('#b07a24'), C('#e8c050')] } })
  });
}

export function createSteppeBigSagebrush(b: OrganicMeshBuilder): void {
  addShrub(b, {
    seed: 83, stems: 9, height: 0.52, spread: 0.36, thickness: 0.02, twigs: 6, leaves: 14, leaf: { length: 0.07, width: 0.021, pitch: 0.65 }, wood: [C('#54483e'), C('#94887a')], foliage: [C('#6a7f70'), C('#bccab4')],
    end: ({ tip, index, random }) => {
      if (index % 3 === 0) {
        const top = [tip[0], tip[1] + 0.09 + 0.05 * random(9), tip[2]];
        b.addTube([tip, top], [0.0035, 0.002], 3, { colorBase: C('#8fa08c'), colorTip: C('#c0b880') });
        for (let bud = 0; bud < 7; bud += 1) {
          const [x, , z] = around(bud * GOLDEN_ANGLE, 0.007);
          b.addBlob({ center: [tip[0] + x, lerp(tip[1] + 0.02, top[1], bud / 7), tip[2] + z], radiusX: 0.0052, radiusY: 0.0068, radiusZ: 0.0052, rings: 3, sides: 4, ribAmp: 0, colorBase: C('#97a386'), colorTop: C('#d4c878') });
        }
      }
    }
  });
}

/** Leafless green rods in bundles, jointed like horsetail. */
export function createSteppeEphedraJointfir(b: OrganicMeshBuilder): void {
  const rod: Tones = [C('#56763f'), C('#a4ba68')];
  addShrub(b, {
    seed: 84, stems: 9, height: 0.36, spread: 0.24, thickness: 0.013, twigs: 3, leaves: 0, leaf: { length: 0, width: 0 }, wood: [C('#54453a'), C('#7f7048')], foliage: rod,
    end: ({ tip, yaw, index, random }) => {
      for (let shoot = 0; shoot < 6; shoot += 1) {
        const turn = yaw + (shoot - 2.5) * 0.42;
        const lean = 0.05 + 0.05 * hashUnit(84, index, shoot);
        const rise = 0.13 + 0.09 * hashUnit(84, index, shoot, 1);
        const at = (t: number): number[] => [tip[0] + Math.cos(turn) * lean * t, tip[1] + rise * t, tip[2] + Math.sin(turn) * lean * t];
        b.addTube([at(-0.1), at(0.5), at(1)], [0.0048, 0.0036, 0.0016], 5, { colorBase: rod[0], colorTip: rod[1] });
        for (const joint of b.keepsSmall ? [0.3, 0.62] : []) {
          b.addBlob({ center: at(joint), radiusX: 0.0055, radiusY: 0.004, radiusZ: 0.0055, rings: 3, sides: 5, ribAmp: 0, colorBase: C('#6d5a3a'), colorTop: C('#9c8a54') });
        }
        if (shoot === 2 && random(8) > 0.55) {
          b.addBlob({ center: at(0.64), radiusX: 0.0095, radiusY: 0.013, radiusZ: 0.0095, rings: 4, sides: 6, ribAmp: 0.12, colorBase: C('#b8862c'), colorTop: C('#ecd05c') });
        }
      }
    }
  });
}

export function createSteppeRabbitbrushClump(b: OrganicMeshBuilder): void {
  addShrub(b, {
    seed: 85, stems: 15, height: 0.5, spread: 0.32, thickness: 0.009, twigs: 3, leaves: 11, bare: 0.4, twigLength: 0.36, leaf: { length: 0.075, width: 0.01, pitch: 0.7 }, wood: [C('#6a6a4c'), C('#a3ac82')], foliage: [C('#66785a'), C('#aebd8c')],
    end: (end) => addFlorets(b, { seed: 850 + end.index, center: end.tip, radius: 0.034, height: 0.024, count: 13, size: 0.0085, tones: [C('#c98a1c'), C('#fbd63c')], rays: C('#8c9c58') })
  });
}

export function createSavannaWaitABitThorn(b: OrganicMeshBuilder): void {
  addShrub(b, {
    seed: 86, stems: 8, height: 0.58, spread: 0.48, thickness: 0.021, twigs: 6, leaves: 14, twigLength: 0.4, leaf: { length: 0.058, width: 0.028 }, wood: [C('#4c3b2e'), C('#8d745a')], foliage: [C('#476a32'), C('#93b25a')],
    end: ({ tip, yaw, index }) => {
      for (let thorn = 0; thorn < 4; thorn += 1) {
        const at = [tip[0] - Math.cos(yaw) * thorn * 0.032, tip[1] - thorn * 0.026, tip[2] - Math.sin(yaw) * thorn * 0.032];
        const turn = yaw + (thorn % 2 ? 1.5 : -1.5);
        b.addTube([at, [at[0] + Math.cos(turn) * 0.012, at[1] + 0.002, at[2] + Math.sin(turn) * 0.012], [at[0] + Math.cos(turn) * 0.018, at[1] - 0.01, at[2] + Math.sin(turn) * 0.018]], [0.0034, 0.0022, 0.0004], 4, { colorBase: C('#8a6a50'), colorTip: C('#e0d0b0') });
      }
      if (index % 4 === 0) {
        addFlorets(b, { seed: 860 + index, center: tip, radius: 0.013, height: 0.013, count: 9, size: 0.005, tones: [C('#d8c88c'), C('#fbf3d0')] });
      }
    }
  });
}

/** White flowers that turn to pink feathered plumes. */
export function createBadlandsApachePlumeShrub(b: OrganicMeshBuilder): void {
  addShrub(b, {
    seed: 87, stems: 9, height: 0.56, spread: 0.34, thickness: 0.011, twigs: 5, leaves: 12, leaf: { length: 0.05, width: 0.02, serration: 0.3 }, wood: [C('#8a7a68'), C('#c4b8a4')], foliage: [C('#526b3a'), C('#94a868')],
    end: ({ tip, yaw, index }) => {
      if (index % 3 === 0) {
        addFlower(b, { center: tip, facing: around(yaw, 0.4, 1), radius: 0.03, petals: 5, width: 0.72, cup: 0.25, petal: [C('#f2ead6'), C('#fffdf6')], disc: { radius: 0.009, tones: [C('#c89a30'), C('#f0d870')] } });
        return;
      }
      for (let plume = 0; plume < 13; plume += 1) {
        const turn = plume * GOLDEN_ANGLE;
        b.addSculptedLeaf({ origin: tip, yaw: turn, pitch: lerp(0.35, 1.45, plume / 13), length: 0.05, width: 0.0085, arch: 0.012, segments: 3, colorBase: C('#a8506a'), colorTip: C('#f3c4cc') });
      }
    }
  });
}

export function createGrasslandGorseThicket(b: OrganicMeshBuilder): void {
  addShrub(b, {
    seed: 88, stems: 9, height: 0.54, spread: 0.36, thickness: 0.017, twigs: 6, leaves: 14, bare: 0.2, leaf: { length: 0.036, width: 0.005, pitch: 0.5, arch: 0 }, wood: [C('#4c4632'), C('#5f7a3c')], foliage: [C('#33582a'), C('#7d9c4c')],
    end: ({ tip, yaw, index }) => {
      for (let pea = 0; pea < (index % 4 === 3 ? 0 : 8); pea += 1) {
        const turn = yaw + pea * GOLDEN_ANGLE;
        const at = [tip[0] - Math.cos(yaw) * pea * 0.011, tip[1] - pea * 0.013, tip[2] - Math.sin(yaw) * pea * 0.011];
        b.addBlossom({ center: at, radius: 0.0135, petals: 4, tilt: [Math.sin(turn) * 0.9, 0, -Math.cos(turn) * 0.9], colorPetal: C('#f7cb1e'), colorCore: C('#e09a14'), cupDepth: 0.011 });
      }
    }
  });
}

export function createTaigaLabradorTeaBush(b: OrganicMeshBuilder): void {
  addShrub(b, {
    seed: 89, stems: 10, height: 0.42, spread: 0.3, thickness: 0.011, twigs: 4, leaves: 10, leaf: { length: 0.066, width: 0.016, pitch: 0.05, arch: 0.24 }, wood: [C('#5a4434'), C('#a06a44')], foliage: [C('#2f5230'), C('#6d9050')],
    end: (end) => end.random(11) < 0.50 && addFlorets(b, { seed: 890 + end.index, center: lifted(end, 0.028), radius: 0.03, height: 0.026, count: 17, size: 0.0085, tones: [C('#dcd8bc'), C('#fffdf4')], rays: C('#9caa68') })
  });
}

export function createTaigaLingonberryTussock(b: OrganicMeshBuilder): void {
  addShrub(b, {
    seed: 90, stems: 17, height: 0.17, spread: 0.25, thickness: 0.0055, twigs: 3, leaves: 8, bare: 0.2, leaf: { length: 0.029, width: 0.017 }, wood: [C('#5a4030'), C('#7d6a44')], foliage: [C('#2c5228'), C('#6b9448')],
    end: (end) => end.random(11) < 0.33 && addBerries(b, end, 5, 0.0085, [C('#a81c26'), C('#ee4a48')], 0.02)
  });
}

export function createSeasonalLantanaBush(b: OrganicMeshBuilder): void {
  addShrub(b, {
    seed: 91, stems: 9, height: 0.44, spread: 0.34, thickness: 0.013, twigs: 5, leaves: 8, leaf: { length: 0.074, width: 0.042, serration: 0.16 }, wood: [C('#54452f'), C('#7d8148')], foliage: [C('#3a642c'), C('#82a84e')],
    // Flower heads open from the rim: old ones pink outside, new ones yellow within.
    end: (end) => {
      if (end.random(11) < 0.55) {
        const center = lifted(end, 0.02);
        addFlorets(b, { seed: 910 + end.index, center, radius: 0.026, height: 0.008, count: 14, size: 0.009, tones: [C('#d8401f'), C('#f58a34')] });
        addFlorets(b, { seed: 950 + end.index, center: [center[0], center[1] + 0.007, center[2]], radius: 0.013, height: 0.007, count: 6, size: 0.008, tones: [C('#eda52a'), C('#fde060')] });
      }
    }
  });
}

export function createTemperateRainSalalThicket(b: OrganicMeshBuilder): void {
  addShrub(b, {
    seed: 92, stems: 10, height: 0.44, spread: 0.36, thickness: 0.011, twigs: 4, leaves: 8, leaf: { length: 0.092, width: 0.055, pitch: 0.2, serration: 0.05 }, wood: [C('#5b3f30'), C('#8f6a48')], foliage: [C('#264c24'), C('#6a9848')],
    end: ({ tip, yaw, index }) => {
      for (let bell = 0; index % 3 === 0 && bell < 6; bell += 1) {
        const out = 0.012 + bell * 0.013;
        b.addBell({ origin: [tip[0] + Math.cos(yaw) * out, tip[1] + 0.012 - bell * 0.003, tip[2] + Math.sin(yaw) * out], yaw: yaw + (bell % 2 ? 0.8 : -0.8), size: 0.26, color: (share, lip) => C('#e58fa6').lerp(C('#fff2f0'), lip ? 0.5 : share) });
      }
    }
  });
}

export function createWetlandBogMyrtleClump(b: OrganicMeshBuilder): void {
  addShrub(b, {
    seed: 93, stems: 12, height: 0.52, spread: 0.3, thickness: 0.011, twigs: 5, leaves: 11, leaf: { length: 0.068, width: 0.026, pitch: 0.55, serration: 0.1 }, wood: [C('#5a3a2c'), C('#925c40')], foliage: [C('#4a6a3c'), C('#9bb572')],
    end: ({ tip, yaw, index }) => {
      for (let catkin = 0; index % 2 === 0 && catkin < 4; catkin += 1) {
        const at = [tip[0] - Math.cos(yaw) * catkin * 0.016, tip[1] - catkin * 0.02, tip[2] - Math.sin(yaw) * catkin * 0.016];
        b.addBlob({ center: at, radiusX: 0.0068, radiusY: 0.014, radiusZ: 0.0068, rings: 5, sides: 6, ribAmp: 0.2, ribFreq: 5, colorBase: C('#a25a2c'), colorTop: C('#e0a450') });
      }
    }
  });
}

/** Birch flattened by the wind, creeping along the ground. */
export function createTundraKrummholzBirch(b: OrganicMeshBuilder): void {
  const bark: Tones = [C('#5d4c42'), C('#b3a69a')];
  b.addTube([[-0.4, -0.04, 0], [-0.22, 0.05, 0.03], [0, 0.1, -0.02], [0.2, 0.13, -0.05], [0.42, 0.2, 0.03]], [0.075, 0.062, 0.048, 0.034, 0.014], 10, { colorBase: bark[0], colorTip: bark[1], fluteCount: 4, fluteDepth: 0.14, twist: 2 });
  for (const [x, y, z, seed] of [[-0.2, 0.05, 0.03, 1], [0, 0.09, -0.02, 2], [0.2, 0.12, -0.04, 3], [0.38, 0.17, 0.02, 4]]) {
    addShrub(b, { seed: 94 + seed, stems: 5, height: 0.2, spread: 0.2, thickness: 0.011, twigs: 4, leaves: 7, leaf: { length: 0.036, width: 0.031, serration: 0.2 }, wood: bark, foliage: [C('#587230'), C('#b3a63e')], foot: [x, y, z] });
  }
}
