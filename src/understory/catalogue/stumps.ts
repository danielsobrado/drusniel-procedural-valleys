import { hexColor as C } from '../../core/color';
import { GOLDEN_ANGLE, lerp, TAU, type Vec3 } from '../../core/math';
import { hashUnit } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import { addBark, addRoots, addRosette, addShrub, around, onCushion, type BarkShape, type LeafShape, type Tones } from '../parts';

/** Dead wood and short trunks: snags, stumps, knees, pollards. */

const MOSS: Tones = [C('#33491f'), C('#74883a')];
const LICHEN: Tones = [C('#7d8a6c'), C('#b9c4a0')];

interface Snag {
  readonly seed: number;
  readonly bark: Tones;
  readonly heart: ReturnType<typeof C>;
  readonly trunk: readonly Vec3[];
  readonly radii: readonly number[];
  readonly limbs?: readonly { readonly points: readonly Vec3[]; readonly radius: number }[];
  readonly roots?: { readonly count: number; readonly reach: number; readonly radius: number; readonly height?: number };
  readonly ridges?: number;
  readonly depth?: number;
  readonly twist?: number;
  readonly torn?: number;
  readonly moss?: BarkShape['moss'];
}

/** A standing trunk with torn ends, broken limbs and roots. */
function addSnag(b: OrganicMeshBuilder, { seed, bark, heart, trunk, radii, limbs = [], roots, ridges = 9, depth = 0.18, twist = 0, torn = 1.3, moss }: Snag): void {
  const shared = { bark, heart, depth, twist, ...(moss && { moss }) };
  addBark(b, { ...shared, seed, points: trunk, radii, ridges, torn, rows: 22, sides: 22 });
  limbs.forEach(({ points, radius }, index) =>
    addBark(b, { ...shared, seed: seed + 11 * (index + 1), points, radii: [radius, radius * 0.72, radius * 0.5, radius * 0.36].slice(0, Math.max(3, points.length)), ridges: 5, torn: 1.8, rows: 10, sides: 10 })
  );
  if (roots !== undefined) {
    addRoots(b, { seed: seed + 97, from: radii[0], bark, ...roots, ...(moss && { moss }) });
  }
}

/** Shelf fungi up one side of a trunk. */
function addBrackets(b: OrganicMeshBuilder, seed: number, count: number, radius: number, from: number, to: number, side: number): void {
  for (let index = 0; index < count; index += 1) {
    const yaw = side + (hashUnit(seed, index, 1) - 0.5) * 1.3;
    const size = 0.035 + 0.035 * hashUnit(seed, index, 2);
    b.addBlob({
      center: around(yaw, radius + size * 0.35, lerp(from, to, (index + 0.5) / count)),
      radiusX: size, radiusY: size * 0.3, radiusZ: size, rings: 4, sides: 9, ribAmp: 0.08, colorBase: C('#d9c4a0'), colorTop: C('#8a5a38')
    });
  }
}

export function createCoastalDriftwoodSnag(b: OrganicMeshBuilder): void {
  addSnag(b, {
    seed: 11, bark: [C('#6d655a'), C('#c9c1b2')], heart: C('#bfb09a'),
    trunk: [[-0.08, -0.08, 0.04], [0, 0.28, 0], [0.14, 0.62, -0.06], [0.28, 0.94, 0.08], [0.34, 1.1, 0.14]],
    radii: [0.18, 0.13, 0.105, 0.075, 0.045],
    limbs: [
      { points: [[0.12, 0.55, -0.05], [0.02, 0.76, -0.22], [-0.14, 0.96, -0.32]], radius: 0.055 },
      { points: [[0.2, 0.78, 0], [0.34, 0.84, -0.12], [0.44, 0.96, -0.16]], radius: 0.036 },
      { points: [[0.04, 0.36, 0.04], [0.02, 0.44, 0.2], [0.1, 0.54, 0.3]], radius: 0.04 }
    ],
    roots: { count: 7, reach: 0.42, radius: 0.062 }, ridges: 11, depth: 0.14, twist: 0.7, torn: 1.6
  });
  for (let index = 0; index < 12; index += 1) {
    const yaw = index * GOLDEN_ANGLE;
    b.addFacetedPrism({ base: [Math.cos(yaw) * 0.15 - 0.05, 0.02 + 0.1 * hashUnit(11, index), Math.sin(yaw) * 0.15 + 0.03], height: 0.03, radiusX: 0.018, radiusZ: 0.018, sides: 6, tiers: 2, taper: 0.5, colorBase: C('#8d877a'), colorTip: C('#e2ddd0') });
  }
}

export function createDesertPetrifiedTrunk(b: OrganicMeshBuilder): void {
  addSnag(b, {
    seed: 12, bark: [C('#7d4f3a'), C('#d3bb98')], heart: C('#b0563a'),
    trunk: [[0, -0.08, 0], [0.03, 0.14, -0.01], [0.05, 0.36, -0.03], [-0.03, 0.62, 0.04], [-0.12, 0.92, 0.07]],
    radii: [0.24, 0.19, 0.165, 0.14, 0.12],
    limbs: [
      { points: [[-0.02, 0.52, 0.02], [0.12, 0.66, -0.08], [0.24, 0.78, -0.16]], radius: 0.075 },
      { points: [[0.02, 0.36, 0], [-0.14, 0.46, 0.14], [-0.22, 0.56, 0.2]], radius: 0.06 }
    ],
    roots: { count: 6, reach: 0.34, radius: 0.075 }, ridges: 13, depth: 0.12, twist: 0.35, torn: 0.35
  });
  // Drums that broke off and lie in the sand, growth rings showing.
  for (const [x, z, yaw, size] of [[0.42, 0.2, 0.5, 0.1], [-0.36, -0.28, 2.1, 0.08], [0.2, -0.42, 1.2, 0.06]]) {
    const [dx, dz] = [Math.cos(yaw) * size * 0.8, Math.sin(yaw) * size * 0.8];
    addBark(b, { seed: 40 + size * 100, points: [[x - dx, size * 0.7, z - dz], [x, size * 0.72, z], [x + dx, size * 0.7, z + dz]], radii: [size, size, size * 0.96], bark: [C('#7d4f3a'), C('#cdb18c')], heart: C('#c07a4c'), ridges: 11, torn: 0.1, rows: 12, sides: 16 });
  }
}

export function createSteppeTwistedJuniperSnag(b: OrganicMeshBuilder): void {
  const bark: Tones = [C('#73543c'), C('#beb0a0')];
  addSnag(b, {
    seed: 13, bark, heart: C('#b8895a'),
    trunk: [[0, -0.07, 0], [-0.05, 0.16, 0.03], [-0.08, 0.34, 0.06], [0.06, 0.56, 0.12], [-0.05, 0.76, 0.04], [-0.2, 0.98, -0.08]],
    radii: [0.18, 0.14, 0.12, 0.098, 0.075, 0.035],
    limbs: [
      { points: [[0.04, 0.5, 0.08], [0.16, 0.62, 0.16], [0.28, 0.66, 0.23], [0.42, 0.76, 0.27]], radius: 0.06 },
      { points: [[-0.04, 0.68, 0.04], [-0.2, 0.74, -0.14], [-0.34, 0.86, -0.22]], radius: 0.042 },
      { points: [[-0.08, 0.32, 0.04], [-0.24, 0.42, 0.1], [-0.32, 0.56, 0.08]], radius: 0.04 }
    ],
    roots: { count: 7, reach: 0.4, radius: 0.06 }, ridges: 8, depth: 0.26, twist: 1.5, torn: 2
  });
  // One strip of bark still lives and feeds a few sprigs.
  addShrub(b, { seed: 131, stems: 3, height: 0.2, spread: 0.13, thickness: 0.012, twigs: 4, leaves: 9, leaf: { length: 0.05, width: 0.012, pitch: 0.6 }, wood: bark, foliage: [C('#3f5a3c'), C('#7d9668')], foot: [0.36, 0.7, 0.25] });
}

export function createSavannaTermiteStump(b: OrganicMeshBuilder): void {
  const earth: Tones = [C('#7c4a30'), C('#c08a60')];
  addSnag(b, {
    seed: 14, bark: [C('#574231'), C('#a08362')], heart: C('#8c6a48'),
    trunk: [[-0.1, -0.07, 0], [-0.11, 0.2, 0.02], [-0.14, 0.44, 0.05], [-0.2, 0.72, 0.08], [-0.28, 0.98, 0.02]],
    radii: [0.15, 0.12, 0.1, 0.075, 0.05],
    limbs: [{ points: [[-0.17, 0.6, 0.06], [-0.32, 0.7, 0.16], [-0.42, 0.84, 0.18]], radius: 0.042 }]
  });
  // Spires of baked earth that merged as they grew.
  for (const [x, z, height, radius] of [[0.14, -0.02, 1.12, 0.2], [0.28, 0.14, 0.72, 0.13], [0.02, -0.2, 0.62, 0.12], [0.3, -0.16, 0.5, 0.11], [-0.16, 0.2, 0.36, 0.1], [0.12, 0.26, 0.42, 0.1]]) {
    addBark(b, { seed: 60 + height * 10, points: [[x, -0.07, z], [x * 0.96, height * 0.4, z * 0.96], [x * 0.88 + 0.012, height * 0.75, z * 0.88], [x * 0.84, height, z * 0.84]], radii: [radius, radius * 0.72, radius * 0.42, radius * 0.12], bark: earth, ridges: 6, depth: 0.22, rows: 14, sides: 14 });
  }
  for (let index = 0; index < 8; index += 1) {
    const yaw = index * GOLDEN_ANGLE;
    b.addBlob({ center: [0.1 + Math.cos(yaw) * 0.38, 0.005, Math.sin(yaw) * 0.36], radiusX: 0.05, radiusY: 0.025, radiusZ: 0.045, rings: 3, sides: 6, ribAmp: 0.15, phase: index, colorBase: earth[0], colorTop: earth[1] });
  }
}

export function createSavannaBaobabSapling(b: OrganicMeshBuilder): void {
  const bark: Tones = [C('#6e5747'), C('#b09a82')];
  addBark(b, { seed: 15, points: [[0, -0.06, 0], [0, 0.18, 0], [0.02, 0.44, 0], [0, 0.68, 0.01], [0.01, 0.78, 0.01]], radii: [0.21, 0.2, 0.17, 0.1, 0.05], bark, ridges: 7, depth: 0.1, rows: 20, sides: 20 });
  addRoots(b, { seed: 151, count: 6, from: 0.18, reach: 0.22, radius: 0.06, height: 0.08, bark });
  addShrub(b, { seed: 152, stems: 6, height: 0.34, spread: 0.36, thickness: 0.032, twigs: 4, leaves: 7, bare: 0.45, leaf: { length: 0.1, width: 0.034, pitch: 0.15 }, wood: bark, foliage: [C('#4c6c30'), C('#8bb055')], foot: [0, 0.64, 0.01] });
}

export function createBadlandsBrittlebushSnag(b: OrganicMeshBuilder): void {
  const bark: Tones = [C('#7a4c38'), C('#cbb9a0')];
  addSnag(b, {
    seed: 16, bark, heart: C('#a5714e'),
    trunk: [[0, -0.07, 0], [0.05, 0.18, -0.03], [0.07, 0.38, -0.02], [-0.06, 0.62, 0.06], [0.04, 0.86, 0.12], [0.14, 1.02, 0.07]],
    radii: [0.17, 0.13, 0.11, 0.085, 0.06, 0.03],
    limbs: [
      { points: [[-0.05, 0.5, 0.05], [-0.18, 0.64, -0.06], [-0.3, 0.78, -0.14]], radius: 0.05 },
      { points: [[0.05, 0.34, -0.02], [0.24, 0.48, 0.14], [0.34, 0.64, 0.2]], radius: 0.046 },
      { points: [[0, 0.76, 0.1], [-0.08, 0.86, 0.24], [-0.06, 0.96, 0.3]], radius: 0.03 }
    ],
    roots: { count: 7, reach: 0.36, radius: 0.055 }, ridges: 8, depth: 0.22, twist: 1.2, torn: 2
  });
  addShrub(b, { seed: 161, stems: 6, height: 0.2, spread: 0.18, thickness: 0.01, twigs: 3, leaves: 7, leaf: { length: 0.07, width: 0.026 }, wood: bark, foliage: [C('#71806a'), C('#b3bd9e')], foot: [0.22, 0, 0.16] });
}

export function createTaigaPineWindfallSnag(b: OrganicMeshBuilder): void {
  const bark: Tones = [C('#46352a'), C('#94715a')];
  addSnag(b, {
    seed: 17, bark, heart: C('#c59862'),
    trunk: [[0, -0.08, 0], [0.04, 0.26, -0.02], [0.06, 0.56, -0.01], [-0.02, 0.88, 0.03], [-0.08, 1.16, 0.06]],
    radii: [0.21, 0.165, 0.14, 0.12, 0.1],
    limbs: [[0.44, 0.3, 0.12], [0.62, -0.28, -0.14], [0.8, 0.22, -0.22], [0.96, -0.24, 0.2], [0.72, 0.05, 0.3]].map(([y, x, z]) => ({ points: [[x * 0.12, y, z * 0.12] as Vec3, [x * 0.75, y - 0.03, z * 0.75] as Vec3, [x * 1.35, y + 0.05, z * 1.35] as Vec3], radius: 0.034 })),
    roots: { count: 7, reach: 0.36, radius: 0.075 }, ridges: 11, depth: 0.2, torn: 2.2, moss: { tones: LICHEN, amount: 0.40 }
  });
  addBrackets(b, 17, 6, 0.13, 0.3, 0.85, 2.2);
}

export function createGlacierFrozenLichenSnag(b: OrganicMeshBuilder): void {
  addSnag(b, {
    seed: 18, bark: [C('#4a4340'), C('#8f8a86')], heart: C('#9b8b78'),
    trunk: [[0, -0.08, 0], [-0.03, 0.18, 0.01], [-0.04, 0.42, 0.02], [0.07, 0.74, -0.04], [0.12, 0.98, 0.02]],
    radii: [0.17, 0.14, 0.12, 0.085, 0.05],
    limbs: [
      { points: [[0.05, 0.6, -0.02], [0.18, 0.7, -0.12], [0.32, 0.84, -0.2]], radius: 0.05 },
      { points: [[-0.03, 0.44, 0.02], [-0.2, 0.56, 0.14], [-0.32, 0.7, 0.2]], radius: 0.042 }
    ],
    ridges: 9, depth: 0.2, twist: 0.5, torn: 1.8, moss: { tones: [C('#b9cede'), C('#f1f8fd')], amount: 1.05 }
  });
  for (let index = 0; index < 7; index += 1) {
    const yaw = index * GOLDEN_ANGLE + 0.3;
    b.addFacetedPrism({ base: around(yaw, 0.15 + 0.05 * (index % 2), -0.06), height: 0.22 + 0.28 * hashUnit(18, index), radiusX: 0.07, radiusZ: 0.06, sides: 6, tiers: 4, tilt: [Math.sin(yaw) * 0.25, yaw, -Math.cos(yaw) * 0.25], taper: 0.75, colorBase: C('#689ec4'), colorTip: C('#e4f1fa') });
  }
  // Icicles under the limbs.
  for (const [x, y, z, size] of [[0.2, 0.68, -0.13, 0.11], [0.27, 0.75, -0.17, 0.08], [-0.17, 0.51, 0.12, 0.1], [-0.25, 0.6, 0.17, 0.07]]) {
    b.addTube([[x, y, z], [x, y - size * 0.5, z], [x, y - size, z]], [0.011, 0.007, 0.001], 6, { colorBase: C('#c6def0'), colorTip: C('#eef8ff') });
  }
}

const HAWTHORN: LeafShape = { length: 0.062, width: 0.036, serration: 0.22 };

export function createGrasslandHawthornStump(b: OrganicMeshBuilder): void {
  const bark: Tones = [C('#4c3a2e'), C('#8c7461')];
  addSnag(b, {
    seed: 19, bark, heart: C('#b58a5c'),
    trunk: [[0, -0.07, 0], [0.04, 0.16, 0.02], [0.02, 0.34, 0], [-0.02, 0.5, -0.03]],
    radii: [0.2, 0.15, 0.13, 0.115], torn: 0.9, moss: { tones: MOSS, amount: 0.50 },
    roots: { count: 6, reach: 0.26, radius: 0.06 }
  });
  addShrub(b, {
    seed: 191, stems: 6, height: 0.5, spread: 0.36, thickness: 0.02, twigs: 5, leaves: 7, leaf: HAWTHORN, wood: bark, foliage: [C('#416a2c'), C('#82ad52')], foot: [0, 0.34, 0],
    end: ({ tip, index }) => {
      if (index % 3 === 0) {
        b.addBlossom({ center: tip, radius: 0.026, petals: 5, tilt: [0.3, index, 0.2], colorPetal: C('#f7f2ea'), colorCore: C('#dc8a80'), cupDepth: 0.008 });
      }
    }
  });
}

export function createDeciduousCoppiceStool(b: OrganicMeshBuilder): void {
  const bark: Tones = [C('#4a3c30'), C('#8d7862')];
  const moss = { tones: MOSS, amount: 0.65 };
  addBark(b, { seed: 20, points: [[0, -0.06, 0], [0, 0.06, 0], [0.01, 0.16, 0]], radii: [0.28, 0.24, 0.2], bark, heart: C('#93744e'), moss, ridges: 9, depth: 0.24, torn: 0.35, rows: 14, sides: 22 });
  // Old cuts, one sawn face each.
  for (let index = 0; index < 4; index += 1) {
    const yaw = index * GOLDEN_ANGLE + 0.7;
    addBark(b, { seed: 201 + index, points: [around(yaw, 0.1, 0.04), around(yaw, 0.15, 0.16), around(yaw, 0.18, 0.25)], radii: [0.075, 0.062, 0.056], bark, heart: C('#b99667'), moss, ridges: 5, torn: 0.05, rows: 9, sides: 11 });
  }
  addShrub(b, { seed: 202, stems: 9, height: 0.88, spread: 0.36, thickness: 0.024, twigs: 5, leaves: 6, bare: 0.42, twigLength: 0.26, leaf: { length: 0.095, width: 0.056, serration: 0.12 }, wood: [bark[0], C('#8f7f5e')], foliage: [C('#43702c'), C('#8db752')], foot: [0, 0.1, 0] });
}

export function createRoadMilestoneStump(b: OrganicMeshBuilder): void {
  const wood: Tones = [C('#54453a'), C('#a39683')];
  addBark(b, { seed: 21, points: [[0, -0.07, 0], [0.005, 0.24, 0], [-0.005, 0.5, 0], [0.01, 0.74, 0.01]], radii: [0.15, 0.14, 0.132, 0.126], bark: wood, heart: C('#a68f6c'), moss: { tones: MOSS, amount: 0.36 }, ridges: 15, depth: 0.08, torn: 0.12, rows: 22, sides: 24 });
  // An iron band with its ring, and stones packed round the foot.
  const band = Array.from({ length: 13 }, (_, step) => around((step / 12) * TAU, 0.141, 0.6));
  b.addTube(band, 0.011, 5, { colorBase: C('#4d4038'), colorTip: C('#6b5648'), capEnd: false });
  b.addTube(Array.from({ length: 9 }, (_, step) => [0.158, 0.55 + Math.cos((step / 8) * TAU) * 0.042, Math.sin((step / 8) * TAU) * 0.042]), 0.006, 5, { colorBase: C('#5d4a3e'), capEnd: false });
  for (let index = 0; index < 11; index += 1) {
    const size = 0.04 + 0.035 * hashUnit(21, index, 1);
    b.addFacetedPrism({ base: around(index * TAU / 11, 0.19 + 0.04 * hashUnit(21, index, 2), -0.03), height: size * 1.5, radiusX: size, radiusZ: size * 0.85, sides: 6, tiers: 3, tilt: [0.2 * (hashUnit(21, index, 3) - 0.5), index, 0.2], taper: 0.4, colorBase: C('#6c675e'), colorTip: C('#a29c8f') });
  }
  addShrub(b, { seed: 211, stems: 7, height: 0.34, spread: 0.12, thickness: 0.006, twigs: 4, leaves: 5, bare: 0.15, twigLength: 0.2, leaf: { length: 0.075, width: 0.04, serration: 0.26 }, wood: [C('#5b6a36'), C('#6f8a44')], foliage: [C('#3f682c'), C('#7ba24c')], foot: [0.2, 0, 0.15] });
  addRosette(b, { seed: 212, center: [-0.2, 0.01, -0.12], count: 9, leaf: { length: 0.16, width: 0.05 }, pitches: [0.2, 0.9], tones: [C('#4a6e34'), C('#7ba04c')] });
}

export function createFarmPollardWillowStump(b: OrganicMeshBuilder): void {
  const bark: Tones = [C('#463a30'), C('#93806a')];
  const moss = { tones: MOSS, amount: 0.43 };
  addBark(b, { seed: 22, points: [[0, -0.06, 0], [0.01, 0.2, 0], [-0.01, 0.42, 0.01], [0, 0.62, 0], [0, 0.76, 0]], radii: [0.23, 0.18, 0.17, 0.215, 0.2], bark, heart: C('#6a5440'), moss, ridges: 10, depth: 0.26, twist: 0.2, torn: 0.3, rows: 24, sides: 24 });
  addRoots(b, { seed: 221, count: 6, from: 0.2, reach: 0.24, radius: 0.07, bark, moss });
  // Knuckles left by years of cutting.
  for (let index = 0; index < 9; index += 1) {
    const yaw = index * GOLDEN_ANGLE;
    b.addBlob({ center: around(yaw, 0.18, 0.7 + 0.06 * hashUnit(22, index, 1)), radiusX: 0.062, radiusY: 0.055, radiusZ: 0.062, rings: 4, sides: 8, ribAmp: 0.18, phase: index, colorBase: bark[0], colorTop: bark[1] });
  }
  addShrub(b, { seed: 222, stems: 18, height: 0.62, spread: 0.36, thickness: 0.011, twigs: 4, leaves: 7, bare: 0.3, twigLength: 0.28, leaf: { length: 0.1, width: 0.019, pitch: 0.1, arch: 0.3 }, wood: [C('#8f7a36'), C('#c0a048')], foliage: [C('#56803a'), C('#a0c06c')], foot: [0, 0.7, 0] });
}

export function createSeasonalTeakStump(b: OrganicMeshBuilder): void {
  const bark: Tones = [C('#54402f'), C('#a58c6c')];
  addBark(b, { seed: 23, points: [[0, -0.08, 0], [0, 0.14, 0], [0.01, 0.36, 0], [0.02, 0.6, 0.01]], radii: [0.27, 0.2, 0.175, 0.165], bark, heart: C('#bf9058'), ridges: 9, depth: 0.2, torn: 0.16, rows: 24, sides: 26, moss: { tones: MOSS, amount: 0.25 } });
  addRoots(b, { seed: 231, count: 7, from: 0.2, reach: 0.34, radius: 0.09, height: 0.18, bark });
  // Big coppice leaves from the rim.
  addShrub(b, { seed: 232, stems: 5, height: 0.34, spread: 0.24, thickness: 0.014, twigs: 2, leaves: 4, bare: 0.5, leaf: { length: 0.19, width: 0.115, pitch: 0.3, arch: 0.24 }, wood: [bark[0], C('#7f8a48')], foliage: [C('#47702c'), C('#93b758')], foot: [0.06, 0.5, 0.05] });
  addBrackets(b, 23, 5, 0.18, 0.18, 0.45, 3.6);
}

export function createRainforestButtressSnag(b: OrganicMeshBuilder): void {
  const bark: Tones = [C('#3c3028'), C('#83705a')];
  const moss = { tones: MOSS, amount: 0.68 };
  addSnag(b, { seed: 24, bark, heart: C('#8a6a46'), trunk: [[0, -0.08, 0], [0.02, 0.26, -0.01], [0.04, 0.58, -0.02], [-0.02, 0.94, 0.03], [0.02, 1.18, 0.02]], radii: [0.2, 0.165, 0.145, 0.125, 0.11], ridges: 7, torn: 1.6, moss, limbs: [{ points: [[0, 0.84, 0.03], [-0.18, 0.94, 0.1], [-0.28, 1.08, 0.12]], radius: 0.05 }] });
  // Buttresses: thin walls of wood that run down and out.
  for (let index = 0; index < 6; index += 1) {
    const yaw = (index / 6) * TAU + 0.5 * hashUnit(24, index);
    const reach = 0.42 + 0.16 * hashUnit(24, index, 2);
    const [ax, az] = [-Math.sin(yaw), Math.cos(yaw)];
    b.addSurface({
      rows: 10, sides: 12,
      at: (round, v) => {
        const angle = round * TAU;
        const top = 0.52 * (1 - v) ** 1.7 + 0.03;
        const out = 0.1 + reach * v;
        const thick = lerp(0.045, 0.02, v) * (0.8 + 0.3 * Math.abs(Math.sin(angle * 3)));
        const bend = Math.sin(v * 2.2) * 0.07 * (hashUnit(24, index, 3) - 0.5) * 2;
        const across = Math.cos(angle) * thick + bend;
        const y = -0.05 + (top + 0.05) * (0.5 + 0.5 * Math.sin(angle));
        const mossy = Math.max(0, Math.sin(angle)) * (0.5 + 0.5 * Math.sin(v * 9 + index));
        return { place: [Math.cos(yaw) * out + ax * across, y, Math.sin(yaw) * out + az * across], color: bark[0].clone().lerp(bark[1], 0.3 + 0.4 * Math.abs(Math.sin(angle * 2 + v * 5))).lerp(MOSS[1], mossy * 0.75) };
      }
    });
  }
  const vine = (t: number): Vec3 => around(t * TAU * 1.9, 0.2 - t * 0.055, t * 1.05);
  b.addTube(Array.from({ length: 14 }, (_, step) => vine(step / 13)), Array.from({ length: 14 }, (_, step) => 0.016 - step * 0.0008), 6, { colorBase: C('#5a4c34'), colorTip: C('#6f8d44') });
  for (let index = 0; index < 26; index += 1) {
    const t = 0.08 + (index / 26) * 0.92;
    b.addSculptedLeaf({ origin: vine(t), yaw: t * TAU * 1.9 + (index % 2 ? 0.7 : -0.7), pitch: 0.1 - 0.5 * hashUnit(24, index, 5), length: 0.1 + 0.05 * hashUnit(24, index, 6), width: 0.075, arch: 0.03, segments: 4, colorBase: C('#3c6c2a'), colorTip: C('#88b551') });
  }
}

export function createTemperateRainNurseStump(b: OrganicMeshBuilder): void {
  const bark: Tones = [C('#3f3026'), C('#8a6a4e')];
  const moss = { tones: MOSS, amount: 0.61 };
  addBark(b, { seed: 25, points: [[0, -0.08, 0], [0.01, 0.16, 0], [0.02, 0.4, 0], [0, 0.68, -0.02]], radii: [0.28, 0.215, 0.185, 0.17], bark, heart: C('#7a4c32'), moss, ridges: 10, depth: 0.24, torn: 0.9, rows: 24, sides: 24 });
  addRoots(b, { seed: 251, count: 7, from: 0.22, reach: 0.34, radius: 0.085, height: 0.16, bark, moss });
  addShrub(b, { seed: 252, stems: 6, height: 0.44, spread: 0.24, thickness: 0.009, twigs: 5, leaves: 8, bare: 0.25, leaf: { length: 0.042, width: 0.022 }, wood: [C('#5a6b34'), C('#7c9444')], foliage: [C('#43742e'), C('#8dbd55')], foot: [0, 0.62, -0.02] });
  for (let index = 0; index < 26; index += 1) {
    const { place, yaw } = onCushion({ seed: 25, radius: 0.13, height: 0.06, center: [0, 0.66, -0.02] }, index, 26);
    b.addSculptedLeaf({ origin: place, yaw, pitch: 0.7, length: 0.04, width: 0.02, segments: 2, colorBase: MOSS[0], colorTip: MOSS[1] });
  }
}

export function createWetlandCypressKnees(b: OrganicMeshBuilder): void {
  const bark: Tones = [C('#4a382c'), C('#a08268')];
  [[0, 0, 0.62, 0.16], [-0.22, 0.14, 0.46, 0.11], [0.24, -0.1, 0.5, 0.12], [-0.14, -0.24, 0.38, 0.095], [0.18, 0.22, 0.34, 0.09], [-0.3, -0.05, 0.28, 0.08], [0.05, 0.3, 0.22, 0.07], [0.36, 0.1, 0.2, 0.065]].forEach(([x, z, height, radius], index) => {
    const lean = (hashUnit(26, index, 1) - 0.5) * 0.12;
    addBark(b, { seed: 26 + index, points: [[x, -0.1, z], [x + lean * 0.2, height * 0.32, z], [x + lean * 0.7, height * 0.72, z + lean * 0.4], [x + lean, height * 0.94, z + lean * 0.5], [x + lean, height, z + lean * 0.5]], radii: [radius * 1.35, radius * 0.8, radius * 0.5, radius * 0.36, radius * 0.08], bark, ridges: 8, depth: 0.24, rows: 18, sides: 16, moss: { tones: MOSS, amount: 0.45 } });
  });
}

/** A felled trunk on the forest floor; `amount` of moss along its top. */
export function buildFallenLog(b: OrganicMeshBuilder): void {
  const bark: Tones = [C('#43342a'), C('#8c7158')];
  const moss = { tones: MOSS, amount: 0.45 };
  addBark(b, { seed: 27, points: [[-1.15, 0.13, 0.05], [-0.6, 0.15, -0.03], [0, 0.15, 0.04], [0.62, 0.14, 0], [1.1, 0.12, -0.06]], radii: [0.2, 0.185, 0.175, 0.16, 0.15], bark, heart: C('#b08a58'), moss, ridges: 11, depth: 0.15, twist: 0.15, torn: 0.5, rows: 32, sides: 22 });
  b.addBlob({ center: [-1.145, 0.13, 0.05], radiusX: 0.02, radiusY: 0.175, radiusZ: 0.175, rings: 5, sides: 16, ribAmp: 0.04, colorBase: C('#8f6d44'), colorTop: C('#b8935f') });
  addBark(b, { seed: 28, points: [[0.35, 0.2, 0.02], [0.45, 0.42, 0.1], [0.62, 0.55, 0.13]], radii: [0.06, 0.04, 0.026], bark, heart: C('#b08a58'), ridges: 5, torn: 1.6, rows: 9, sides: 9 });
  addBark(b, { seed: 29, points: [[-0.5, 0.2, -0.02], [-0.58, 0.3, -0.14], [-0.62, 0.36, -0.22]], radii: [0.05, 0.036, 0.028], bark, heart: C('#b08a58'), ridges: 5, torn: 1.4, rows: 9, sides: 9 });
  for (let index = 0; index < 5; index += 1) {
    b.addBlob({ center: [-0.2 + index * 0.13, 0.13 + 0.06 * hashUnit(27, index), 0.2], radiusX: 0.05, radiusY: 0.014, radiusZ: 0.045, rings: 4, sides: 9, ribAmp: 0.08, colorBase: C('#e2d2b4'), colorTop: C('#94613c') });
  }
}

export function buildMossyStump(b: OrganicMeshBuilder): void {
  const bark: Tones = [C('#43332a'), C('#8a6e54')];
  const moss = { tones: MOSS, amount: 0.61 };
  addBark(b, { seed: 30, points: [[0, -0.08, 0], [0, 0.1, 0], [0.01, 0.26, 0], [0.02, 0.4, 0.01]], radii: [0.36, 0.265, 0.23, 0.22], bark, heart: C('#b08c5a'), moss, ridges: 11, depth: 0.2, torn: 0.3, rows: 24, sides: 26 });
  addRoots(b, { seed: 301, count: 8, from: 0.27, reach: 0.34, radius: 0.085, height: 0.13, bark, moss });
  addBrackets(b, 30, 4, 0.24, 0.12, 0.3, 1);
}
