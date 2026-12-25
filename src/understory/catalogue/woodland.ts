import { hexColor as C, type Rgb } from '../../core/color';
import { GOLDEN_ANGLE, type Point, type Vec3 } from '../../core/math';
import { createRandom, type Random } from '../../core/random';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';

const BARK = C('#68483c');
const FOLIAGE = C('#365e32');
const NEW_LEAF = C('#8fb749');
const PINK = C('#ea7fad');
const CREAM = C('#fff1bd');
const BERRY = C('#422242');
const BUD = C('#b54582');

function offset([x, y, z]: Point, angle: number, radius: number, rise: number): Vec3 {
  return [x + Math.cos(angle) * radius, y + rise, z + Math.sin(angle) * radius];
}

interface Rosette {
  readonly count: number;
  readonly length: number;
  readonly width: number;
  readonly pitch: number;
  readonly serration?: number;
}

function rosette(
  mesh: OrganicMeshBuilder,
  rng: Random,
  origin: Point,
  { count, length, width, pitch, serration = 0 }: Rosette
): void {
  const phase = rng() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const size = length * (0.78 + rng() * 0.39);
    mesh.addSculptedLeaf({
      origin, yaw: phase + i * GOLDEN_ANGLE, pitch: pitch + rng() * 0.62,
      length: size, width: width * size / length, arch: size * 0.22, cup: width * 0.12,
      roll: (rng() - 0.5) * 0.68, serration, segments: 6,
      colorBase: FOLIAGE, colorTip: NEW_LEAF.clone().multiplyScalar(0.52 + rng() * 0.6),
    });
  }
}

export function createDeciduousBrambleArch(mesh: OrganicMeshBuilder): void {
  const rng = createRandom(602);
  for (let i = 0; i < 8; i++) {
    const yaw = i * GOLDEN_ANGLE;
    const reach = 0.29 + rng() * 0.26;
    const height = 0.21 + rng() * 0.17;
    const points: Vec3[] = [];
    const radii: number[] = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      const node = offset([0, -0.02, 0], yaw + t * 0.38, reach * t, height * Math.sin(t * Math.PI * 0.88));
      points.push(node);
      radii.push(0.012 - t * 0.009);
      if (!k) continue;
      rosette(mesh, rng, node, { count: 4, length: 0.126, width: 0.071, pitch: -0.18, serration: 0.16 });
      if (k === 4) {
        for (let j = 0; j < 4; j++) {
          mesh.addBlob({
            center: offset(node, j * GOLDEN_ANGLE, 0.013, -0.009 * j),
            radiusX: 0.016, radiusY: 0.022, radiusZ: 0.016, rings: 3, sides: 6, colorBase: BERRY, colorTop: BUD,
          });
        }
      }
    }
    mesh.addTube(points, radii, 5, { colorBase: BARK, colorTip: FOLIAGE });
  }
}

export function createDeciduousRhododendronClump(mesh: OrganicMeshBuilder): void {
  const rng = createRandom(603);
  for (let i = 0; i < 10; i++) {
    const yaw = i * GOLDEN_ANGLE;
    const reach = 0.1 + 0.22 * Math.sqrt(i / 9);
    const height = 0.56 - 0.028 * i + rng() * 0.08;
    const base = offset([0, -0.025, 0], yaw, 0.065, 0);
    const branch = offset(base, yaw + 0.23, reach * 0.63, height * 0.52);
    const tip = offset(base, yaw, reach, height);
    mesh.addTube([base, branch, tip], [0.019, 0.013, 0.006], 6, { colorBase: BARK, colorTip: FOLIAGE });
    rosette(mesh, rng, branch, { count: 8, length: 0.19, width: 0.078, pitch: -0.31 });
    rosette(mesh, rng, tip, { count: 9, length: 0.18, width: 0.072, pitch: -0.24 });
    if (i % 3 === 1) continue;
    for (let j = 0; j < 6; j++) {
      const angle = yaw + j * GOLDEN_ANGLE;
      const center = offset(tip, angle, j * 0.013, 0.093 - j * 0.009);
      mesh.addTube([tip, center], [0.005, 0.003], 4, { colorBase: FOLIAGE, colorTip: BUD });
      mesh.addBlossom({
        center, radius: 0.043 + rng() * 0.013, petals: 5, cupDepth: 0.025,
        tilt: [Math.sin(angle) * 0.86, 0, -Math.cos(angle) * 0.86],
        colorPetal: PINK.clone().lerp(BUD, rng() * 0.65), colorCore: CREAM,
      });
    }
  }
}

function bellColor(share: number, lip: boolean): Rgb {
  return BUD.clone().lerp(PINK, share).lerp(CREAM, lip ? 0.46 : 0);
}

export function createDeciduousFoxgloveSpire(mesh: OrganicMeshBuilder): void {
  const rng = createRandom(604);
  for (let i = 0; i < 3; i++) {
    const base = offset([0, 0.014, 0], i * GOLDEN_ANGLE, 0.072, 0);
    const height = 0.74 - i * 0.115;
    const stem = (t: number): Vec3 => offset(base, i * GOLDEN_ANGLE + t * 0.55, 0.094 * t, height * t);
    mesh.addTube([stem(-0.06), stem(0.33), stem(0.68), stem(1)], [0.012, 0.009, 0.006, 0.003], 6,
      { colorBase: FOLIAGE, colorTip: NEW_LEAF });
    rosette(mesh, rng, base, { count: 10, length: 0.225, width: 0.083, pitch: 0.04, serration: 0.08 });
    rosette(mesh, rng, stem(0.19), { count: 6, length: 0.136, width: 0.059, pitch: 0.16 });
    for (let k = 0; k < 15; k++) {
      const t = k / 15;
      const node = stem(0.39 + 0.61 * t);
      const yaw = 1.48 + Math.sin(k * GOLDEN_ANGLE) * 1.33 + i * 0.56;
      mesh.addBell({ origin: node, yaw, size: 1.18 - t * t * 0.76, color: bellColor });
    }
    mesh.addBlob({ center: stem(1), radiusX: 0.012, radiusY: 0.022, radiusZ: 0.012, colorBase: FOLIAGE, colorTop: PINK });
  }
}
