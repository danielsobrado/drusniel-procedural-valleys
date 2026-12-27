import { hexColor as C, type Rgb } from '../../core/color';
import { GOLDEN_ANGLE, lerp, TAU, type Point, type Vec3 } from '../../core/math';
import { createRandom } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import { buildMossCushions } from './cushions';
import { createLeafDrift, createSurfaceRoots, createRoundLeafCarpet } from './floorCover';
import { buildFallenLog, buildMossyStump } from './stumps';
import type { PlantDefinition } from './PlantDefinition';

/** Plants and litter of the forest floor that more than one biome shares. */

const around = (angle: number, radius: number, height: number): Vec3 => [
  Math.cos(angle) * radius,
  height,
  Math.sin(angle) * radius
];

interface FernShape {
  readonly seed: number;
  readonly fronds: number;
  readonly length: number;
  readonly rise: number;
  readonly pairs: number;
  readonly leaflet: number;
  readonly base: Rgb;
  readonly tip: Rgb;
}

/** Arching fronds whose leaflets shorten towards the tip and hang a little. */
function addFern(b: OrganicMeshBuilder, { seed, fronds, length, rise, pairs, leaflet, base, tip }: FernShape): void {
  const random = createRandom(seed);
  const stem = C('#5d6a34');
  for (let frond = 0; frond < fronds; frond += 1) {
    const yaw = frond * GOLDEN_ANGLE + random() * 0.3;
    const reach = length * (0.72 + random() * 0.36);
    const lift = rise * (0.75 + random() * 0.45);
    const at = (t: number): Vec3 =>
      around(yaw + t * 0.12, 0.02 + reach * t ** 1.15, lift * Math.sin(t * 2.15) * (1 - 0.18 * t));
    b.addTube([at(0), at(0.3), at(0.62), at(0.98)], [0.008, 0.006, 0.004, 0.002], 4, { colorBase: stem, colorTip: tip });
    for (let pair = 0; pair < pairs; pair += 1) {
      const t = lerp(0.2, 0.97, pair / (pairs - 1));
      const size = leaflet * Math.sin(Math.min(1, (1 - t) * 1.35 + 0.1) * 1.5);
      const tone = 0.85 + random() * 0.3;
      for (const side of [-1, 1]) {
        b.addSculptedLeaf({
          origin: at(t),
          yaw: yaw + side * lerp(1.42, 0.75, t),
          pitch: lerp(0.18, -0.35, t),
          roll: side * 0.35,
          length: size,
          width: size * 0.34,
          arch: size * 0.12,
          segments: 3,
          colorBase: base.clone().multiplyScalar(tone),
          colorTip: tip.clone().multiplyScalar(tone)
        });
      }
    }
  }
}

function buildLadyFern(b: OrganicMeshBuilder): void {
  addFern(b, { seed: 2101, fronds: 11, length: 0.62, rise: 0.5, pairs: 13, leaflet: 0.15, base: C('#3f6d2c'), tip: C('#86ad48') });
}

function buildBracken(b: OrganicMeshBuilder): void {
  addFern(b, { seed: 2102, fronds: 7, length: 0.85, rise: 0.86, pairs: 11, leaflet: 0.27, base: C('#54702c'), tip: C('#a3ab4a') });
}

function buildBluebells(b: OrganicMeshBuilder): void {
  const random = createRandom(2103);
  const [stem, bud, petal] = [C('#4e7434'), C('#4452a8'), C('#7d86dc')];
  for (let plant = 0; plant < 6; plant += 1) {
    const root = around(plant * GOLDEN_ANGLE, 0.05 + 0.13 * Math.sqrt(plant / 6), 0);
    const yaw = random() * TAU;
    const height = 0.24 + random() * 0.09;
    const at = (t: number): Vec3 => [
      root[0] + Math.cos(yaw) * 0.09 * t ** 3,
      height * (t - 0.18 * t ** 4),
      root[2] + Math.sin(yaw) * 0.09 * t ** 3
    ];
    b.addTube([at(-0.08), at(0.45), at(0.8), at(1)], [0.0045, 0.004, 0.003, 0.002], 4, { colorBase: stem, colorTip: bud });
    for (let bell = 0; bell < 6; bell += 1) {
      b.addBell({
        origin: at(0.6 + bell * 0.08),
        yaw: yaw + Math.sin(bell * 2.4) * 0.9,
        size: 0.56 - bell * 0.04,
        color: (t, lip) => bud.clone().lerp(petal, lip ? 1 : t)
      });
    }
    for (let leaf = 0; leaf < 4; leaf += 1) {
      b.addSculptedLeaf({
        origin: root,
        yaw: leaf * GOLDEN_ANGLE + plant,
        pitch: 0.85 + random() * 0.35,
        length: 0.22,
        width: 0.02,
        arch: 0.07,
        segments: 4,
        colorBase: C('#3a6a30'),
        colorTip: C('#6d9a44')
      });
    }
  }
}

function buildCattails(b: OrganicMeshBuilder): void {
  const random = createRandom(2104);
  const [stem, head] = [C('#64803a'), C('#5a3820')];
  for (let reed = 0; reed < 7; reed += 1) {
    const root = around(reed * GOLDEN_ANGLE, 0.05 + 0.16 * Math.sqrt(reed / 7), -0.04);
    const height = 0.95 + random() * 0.45;
    const lean = 0.05 + random() * 0.08;
    const yaw = random() * TAU;
    const at = (t: number): Vec3 => [
      root[0] + Math.cos(yaw) * lean * t * t,
      height * t,
      root[2] + Math.sin(yaw) * lean * t * t
    ];
    b.addTube([at(-0.04), at(0.5), at(1)], [0.009, 0.007, 0.003], 4, { colorBase: stem, colorTip: C('#a59a58') });
    b.addTube([at(0.76), at(0.78), at(0.91), at(0.93)], [0.008, 0.021, 0.021, 0.008], 7, { colorBase: head, colorTip: head });
    for (let leaf = 0; leaf < 4; leaf += 1) {
      b.addSculptedLeaf({
        origin: root,
        yaw: yaw + leaf * GOLDEN_ANGLE,
        pitch: 1.2 + random() * 0.18,
        length: height * (0.75 + random() * 0.25),
        width: 0.026,
        arch: 0.2,
        segments: 6,
        colorBase: C('#48692f'),
        colorTip: C('#93a452')
      });
    }
  }
}

function buildToadstools(b: OrganicMeshBuilder): void {
  const random = createRandom(2105);
  const [stem, scarlet, tan] = [C('#efe6d0'), C('#c23a22'), C('#c48a4a')];
  for (let cap = 0; cap < 7; cap += 1) {
    const root = around(cap * GOLDEN_ANGLE, 0.16 * Math.sqrt(cap / 7), 0);
    const height = 0.06 + random() * 0.08;
    const radius = 0.028 + random() * 0.03;
    const top: Point = [root[0] + (random() - 0.5) * 0.03, height, root[2] + (random() - 0.5) * 0.03];
    const color = cap % 3 === 0 ? tan : scarlet;
    b.addTube([[root[0], -0.03, root[2]], top], [radius * 0.32, radius * 0.22], 6, { colorBase: stem, colorTip: stem });
    // Pale gills under a domed cap.
    b.addBlob({ center: top, radiusX: radius * 0.86, radiusY: radius * 0.2, radiusZ: radius * 0.86, rings: 4, sides: 12, ribAmp: 0, colorBase: stem });
    b.addBlob({
      center: [top[0], top[1] + radius * 0.2, top[2]],
      radiusX: radius,
      radiusY: radius * 0.5,
      radiusZ: radius,
      rings: 7,
      sides: 14,
      ribAmp: 0.015,
      colorBase: color.clone().multiplyScalar(0.8),
      colorTop: color
    });
  }
}

function buildLeafLitter(b: OrganicMeshBuilder): void {
  const random = createRandom(2106);
  const tones = ['#8a5a2c', '#a9743a', '#6d4526', '#b98f4c'].map(C);
  for (let leaf = 0; leaf < 46; leaf += 1) {
    const tone = tones[leaf % tones.length];
    b.addSculptedLeaf({
      origin: around(leaf * GOLDEN_ANGLE, 0.75 * Math.sqrt((leaf + 0.5) / 46), 0.012 + random() * 0.03),
      yaw: random() * TAU,
      pitch: (random() - 0.4) * 0.4,
      roll: (random() - 0.5) * 0.9,
      length: 0.1 + random() * 0.06,
      width: 0.055 + random() * 0.03,
      arch: 0.02,
      segments: 3,
      colorBase: tone,
      colorTip: tone.clone().multiplyScalar(0.8)
    });
  }
}

export const COMMON_FLORA: readonly PlantDefinition[] = [
  { id: 'fern_lady', biome: 6, kind: 'understory', motionProfile: 'fern-frond', height: 0.55, weight: 1.8, conform: false, build: buildLadyFern },
  { id: 'fern_bracken', biome: 6, kind: 'understory', motionProfile: 'fern-frond', height: 0.85, weight: 1.2, conform: false, build: buildBracken },
  { id: 'deciduous_bluebells', biome: 6, kind: 'blossom', motionProfile: 'flexible-stem', height: 0.3, weight: 1.8, conform: true, build: buildBluebells },
  { id: 'wetland_cattails', biome: 12, kind: 'understory', motionProfile: 'flexible-stem', height: 1.3, weight: 1.8, conform: false, build: buildCattails },
  { id: 'floor_toadstools', biome: 6, kind: 'floor', motionProfile: 'rigid', height: 0.16, weight: 0.8, conform: true, build: buildToadstools },
  { id: 'floor_leaf_litter', biome: 6, kind: 'floor', motionProfile: 'rigid', height: 0.06, weight: 1.6, conform: true, build: buildLeafLitter },
  { id: 'floor_fallen_log', biome: 6, kind: 'floor', motionProfile: 'rigid', height: 0.55, weight: 0.35, conform: true, barkProfile: 'beech', build: buildFallenLog },
  { id: 'floor_mossy_stump', biome: 6, kind: 'floor', motionProfile: 'rigid', height: 0.46, weight: 0.35, conform: false, barkProfile: 'beech', build: buildMossyStump },
  { id: 'floor_round_leaf_carpet', biome: 6, kind: 'smallPlant', motionProfile: 'grass-tuft', height: 0.3, weight: 1.4, conform: true, build: createRoundLeafCarpet },
  { id: 'floor_leaf_drift', biome: 6, kind: 'floor', motionProfile: 'fallen-leaf', height: 0.06, weight: 1.4, conform: true, build: createLeafDrift },
  { id: 'floor_surface_roots', biome: 6, kind: 'floor', motionProfile: 'rigid', height: 0.12, weight: 0.5, conform: true, build: createSurfaceRoots },
  { id: 'floor_moss_cushions', biome: 6, kind: 'floor', motionProfile: 'rigid', height: 0.08, weight: 0.8, conform: true, build: buildMossCushions }
];
