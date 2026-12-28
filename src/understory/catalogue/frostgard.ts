import { hexColor } from '../../core/color';
import { lerp, TAU, type Point } from '../../core/math';
import { hashUnit } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';
import type { PlantDefinition } from './PlantDefinition';

const STEM = [hexColor('#6a5233'), hexColor('#a88a5e')] as const;
const HEAD = [hexColor('#f1e4de'), hexColor('#c9b1a4')] as const;

/** One way a tuft of straw has weathered the winter. */
interface Straw {
  readonly key: number;
  readonly stems: number;
  readonly blades: number;
  /** Metres of its foot, and of its shortest and longest stems. */
  readonly foot: number;
  readonly reach: readonly [number, number];
  /** Angle from upright of its middle and outer stems, and the bend over a stem. */
  readonly lean: readonly [number, number];
  readonly bend: number;
  /** How far all stems follow one direction. */
  readonly swept: number;
  /** Share of the stems that still carry a head, and the length of one. */
  readonly headed: number;
  readonly head: number;
}

/** Hairs in one head. */
const HAIRS = 30;
/** Makes up for the shade hairs bake on each other. */
const HEAD_LIGHT = 2.2;

const createStraw = ({ key, stems, blades, foot, reach, lean, bend, swept, headed, head }: Straw) => (b: OrganicMeshBuilder): void => {
  const heading = hashUnit(key, 1) * TAU;
  const turned = (yaw: number): number => heading + (((yaw - heading + Math.PI * 5) % TAU) - Math.PI) * (1 - swept);
  for (let blade = 0; blade < blades; blade += 1) {
    const chance = (salt: number): number => hashUnit(key, blade, salt, 311);
    const yaw = chance(1) * TAU;
    const out = foot * Math.sqrt(chance(2));
    b.addSculptedLeaf({
      origin: [Math.cos(yaw) * out, 0, Math.sin(yaw) * out], yaw: turned(yaw + chance(3) - 0.5), pitch: Math.PI / 2 - lerp(lean[0], lean[1] * 1.25, chance(4)), length: lerp(0.35, 0.8, chance(5)) * reach[1], width: 0.0065, arch: 0.008, segments: 2,
      colorBase: STEM[0], colorTip: STEM[1].clone().multiplyScalar(lerp(0.75, 1.1, chance(6)))
    });
  }
  for (let stem = 0; stem < stems; stem += 1) {
    if (!b.keepsSmall && stem % 3 > 0) {
      continue;
    }
    const chance = (salt: number): number => hashUnit(key, stem, salt, 313);
    const away = Math.sqrt((stem + 0.5) / stems);
    const round = stem * 2.399963 + chance(1) * 1.2;
    const yaw = turned(round);
    const long = lerp(reach[0], reach[1], chance(2)) * lerp(1, 0.8, away);
    const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
    let place: Point = [Math.cos(round) * foot * away, 0, Math.sin(round) * foot * away];
    let angle = lerp(lean[0], lean[1], away * 0.6 + chance(3) * 0.4);
    const points = [place];
    for (let piece = 0; piece < 3; piece += 1) {
      place = [place[0] + (Math.sin(angle) * cos * long) / 3, place[1] + (Math.cos(angle) * long) / 3, place[2] + (Math.sin(angle) * sin * long) / 3];
      angle += (bend / 3) * lerp(0.5, 1.5, chance(4));
      points.push(place);
    }
    const tone = lerp(0.78, 1.1, chance(5));
    b.addTube(points, b.keepsSmall ? lerp(0.0022, 0.0034, chance(6)) : 0.0046, 3, { colorBase: STEM[0], colorTip: STEM[1].clone().multiplyScalar(tone), capEnd: false });
    if (chance(7) > headed) {
      continue;
    }
    // Hairs of a soft dome that nods over the end of its stem: the middle ones stand, those at the rim hang.
    const size = head * lerp(0.6, 1.25, chance(8));
    for (let hair = 0; hair < HAIRS; hair += 1) {
      if (!b.keeps(hair)) {
        continue;
      }
      const own = (salt: number): number => hashUnit(key * 64 + stem, hair, salt, 317);
      const out = Math.sqrt((hair + own(1)) / HAIRS);
      const turn = hair * 2.399963 + own(2);
      const [dx, dz] = [Math.cos(turn) * out, Math.sin(turn) * out];
      const from: Point = [place[0] + cos * size * 0.25 + dx * size * 0.36, place[1] + size * (0.2 - 0.24 * out * out), place[2] + sin * size * 0.25 + dz * size * 0.36];
      const long = size * lerp(0.26, 0.48, own(3));
      const fall = lerp(0.5, -1.2, out ** 1.5) + (own(4) - 0.5) * 0.5;
      const shade = HEAD_LIGHT * tone * lerp(0.8, 1.12, own(5));
      b.addSpike(from, [from[0] + (dx * 0.8 + cos * 0.35) * long, from[1] + fall * long, from[2] + (dz * 0.8 + sin * 0.35) * long], size * 0.029 * b.grown, HEAD[0].clone().multiplyScalar(shade), HEAD[1].clone().multiplyScalar(shade));
    }
  }
};

const HEATH = [hexColor('#4a2f16'), hexColor('#c98a42')] as const;
const HEATH_BLADES = 130;

/** A low mat of russet grass that the snow has pressed down one way and the wind has cleared. */
function createHeath(b: OrganicMeshBuilder): void {
  for (let blade = 0; blade < HEATH_BLADES; blade += 1) {
    if (!b.keeps(blade)) {
      continue;
    }
    const chance = (salt: number): number => hashUnit(blade, salt, 347);
    const round = blade * 2.399963;
    const away = Math.sqrt((blade + chance(1)) / HEATH_BLADES);
    const tuft = 0.7 + 0.3 * Math.sin(round * 3 + away * 9);
    b.addSculptedLeaf({
      origin: [Math.cos(round) * away * 0.5, -0.02, Math.sin(round) * away * 0.42], yaw: 0.6 + (chance(2) - 0.5) * 2.6, pitch: lerp(1.25, 0.35, away * 0.6 + chance(3) * 0.4), length: lerp(0.2, 0.42, chance(4)) * tuft, width: 0.011, arch: 0.05, segments: 2,
      colorBase: HEATH[0], colorTip: HEATH[1].clone().multiplyScalar(lerp(0.6, 1.15, chance(5)))
    });
  }
}

const BARK = [hexColor('#46372f'), hexColor('#77635a')] as const;
const TWIGS = 9;

/** Bare twigs, some that stand through the snow and some that fell on it, with cones between. */
function createBareTwigs(b: OrganicMeshBuilder): void {
  for (let twig = 0; twig < TWIGS; twig += 1) {
    const chance = (salt: number): number => hashUnit(twig, salt, 331);
    const fallen = twig % 3 === 0;
    const yaw = chance(1) * TAU;
    const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
    const long = lerp(0.18, 0.46, chance(2));
    const [x, z] = [(chance(3) - 0.5) * 0.9, (chance(4) - 0.5) * 0.9];
    const rise = fallen ? 0.04 : long * lerp(0.6, 0.95, chance(5));
    const out = fallen ? long : long * 0.45;
    const at = (t: number): Point => [x + cos * out * t, 0.012 + rise * t ** 0.8, z + sin * out * t + Math.sin(t * 5 + twig) * 0.02];
    b.addTube([at(0), at(0.5), at(1)], [0.0052, 0.0042, 0.003], 3, { colorBase: BARK[0], colorTip: BARK[1], capEnd: false });
    for (let side = 0; side < 4; side += 1) {
      const t = lerp(0.3, 0.9, (side + chance(6 + side)) / 4);
      const [px, py, pz] = at(t);
      const turn = yaw + (side % 2 === 0 ? 0.8 : -0.8);
      const reach = long * 0.42 * (1.1 - t * 0.5);
      b.addSpike([px, py, pz], [px + Math.cos(turn) * reach * 0.7, py + (fallen ? 0.02 : reach * 0.75), pz + Math.sin(turn) * reach * 0.7], 0.0024, BARK[0], BARK[1]);
    }
    if (fallen) {
      b.addBlob({ center: [x - cos * 0.12, 0.02, z + sin * 0.15], radiusX: 0.034, radiusY: 0.02, radiusZ: 0.021, rings: 3, sides: 6, colorBase: BARK[0], colorTop: BARK[1] });
    }
  }
}

export const FROSTGARD_FLORA: readonly PlantDefinition[] = [
  { id: 'frostgard_straw_tussock', biome: 9, kind: 'understory', motionProfile: 'grass-tuft', height: 0.55, weight: 1, conform: false, build: createStraw({ key: 1, stems: 28, blades: 30, foot: 0.2, reach: [0.24, 0.62], lean: [0.02, 0.42], bend: 1.2, swept: 0.3, headed: 0.95, head: 0.155 }) },
  { id: 'frostgard_leaning_straw', biome: 9, kind: 'understory', motionProfile: 'grass-tuft', height: 0.4, weight: 1, conform: false, build: createStraw({ key: 2, stems: 18, blades: 18, foot: 0.16, reach: [0.2, 0.55], lean: [0.2, 0.8], bend: 1.1, swept: 0.6, headed: 0.8, head: 0.13 }) },
  { id: 'frostgard_fallen_straw', biome: 9, kind: 'smallPlant', motionProfile: 'grass-tuft', height: 0.16, weight: 1, conform: true, build: createStraw({ key: 3, stems: 12, blades: 20, foot: 0.18, reach: [0.2, 0.5], lean: [0.9, 1.45], bend: 0.35, swept: 0.75, headed: 0.12, head: 0.06 }) },
  { id: 'frostgard_bare_twigs', biome: 9, kind: 'smallPlant', motionProfile: 'rigid', height: 0.34, weight: 1, conform: true, build: createBareTwigs },
  { id: 'frostgard_heath', biome: 9, kind: 'smallPlant', motionProfile: 'grass-tuft', height: 0.26, weight: 1, conform: true, build: createHeath }
];
