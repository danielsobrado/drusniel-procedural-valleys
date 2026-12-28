import { clamp, fract, lerp, smoothstep, TAU, type Vec3 } from '../core/math';
import { fractalNoise, gradientNoise } from '../core/noise';
import { createRandom, hashUnit, seedFrom } from '../core/random';
import type { ValleyLand } from './ValleyRecipe';
import type { ValleyTerrain } from './ValleyTerrain';

/** Height of the crest along the ridge against its greatest: shoulders, a saddle, and a knoll at the point. */
const CREST = [1, 1.03, 0.94, 0.9, 0.66, 0.6, 0.37, 0.45, 0.4, 0.27] as const;

/** Lone stacks off the point: metres beyond it and aside, half their width, and their height against the ridge. */
const STACKS = [[13, 3, 5.4, 0.36], [22.5, -1.5, 3.1, 0.2], [28, 4, 2.2, 0.09]] as const;

/** Share of the half width where the face begins and ends and where its foot lies; the share of the height each part falls. */
const FACE = { from: 0.36, to: 0.82, foot: 1.12, top: 0.16, face: 0.7 } as const;

/** Metres of a bed of rock, how far beds tilt along and across the ridge, and how sharply ledges stand out. */
export const BEDS = { metres: 3.4, along: 0.3, across: -0.16, ledge: 0.8 } as const;

/** Metres between gullies in the face, and their depth. */
const GULLIES = { metres: 9, depth: 3.4 } as const;

/** Metres round a place whose lowest rock the ground below follows. */
const RECESS = 1.3;
const AROUND = [[RECESS, 0], [-RECESS, 0], [0, RECESS], [0, -RECESS]] as const;

/** How the land has it, with those that leave parts out. */
type HeadlandLand = Pick<ValleyLand, 'headland' | 'headlandWidth' | 'headlandFrom' | 'headlandTo' | 'headlandReach' | 'shore' | 'sea'>;

/** A ridge of tilted rock that runs from the land out into the sea, with stacks off its point. */
export class Headland {
  public readonly length: number;
  public readonly halfWidth: number;
  private readonly root: readonly [number, number];
  private readonly course: readonly [number, number];
  private readonly shift: number;

  private constructor(private readonly tall: number, { headlandWidth = 50, headlandFrom = -90, headlandTo = -20, headlandReach = 50, shore = 0 }: HeadlandLand, seed: number) {
    const [dx, dz] = [headlandTo - headlandFrom, -headlandReach];
    this.length = Math.max(1, Math.hypot(dx, dz));
    this.halfWidth = headlandWidth / 2;
    this.root = [headlandFrom, shore];
    this.course = [dx / this.length, dz / this.length];
    this.shift = hashUnit(seed, 71) * 300;
  }

  /** The headland of a land by the sea; null where there is none. */
  public static of(land: HeadlandLand, seed: number): Headland | null {
    return (land.headland ?? 0) > 0 && (land.sea ?? 0) > 0 ? new Headland(land.headland as number, land, seed) : null;
  }

  /** Metres along the ridge from its root and square to it, for a place in the world. */
  public inward(x: number, z: number): readonly [number, number] {
    const [dx, dz] = [x - this.root[0], z - this.root[1]];
    return [dx * this.course[0] + dz * this.course[1], dz * this.course[0] - dx * this.course[1]];
  }

  public outward(along: number, across: number): readonly [number, number] {
    const [cx, cz] = this.course;
    return [this.root[0] + along * cx - across * cz, this.root[1] + along * cz + across * cx];
  }

  /** Height of its rock at a place; far below the sea where it does not reach. */
  public height(x: number, z: number): number {
    const [along, across] = this.inward(x, z);
    if (along > this.length + 50 || Math.abs(across) > this.halfWidth * 2.2) {
      return -60;
    }
    const [u, v] = [along + this.shift, across - this.shift];
    const bay = (gradientNoise(u * 0.05, v * 0.05) - 0.5) * 15 + (gradientNoise(u * 0.17, v * 0.17) - 0.5) * 5;
    const share = clamp(along / this.length);
    const beyond = along - share * this.length;
    const half = this.halfWidth * lerp(1, 0.6, share);
    const ridge = this.rock((Math.hypot(across + bay * 0.8, beyond) + bay * 0.25) / half, half, this.crest(share), along, across);
    return STACKS.reduce((most, [out, aside, wide, high]) => {
      const away = Math.hypot(along - this.length - out, across - aside);
      return away > wide * 2 ? most : Math.max(most, this.rock((away + bay * 0.14) / wide, wide, this.tall * high, along, across));
    }, ridge);
  }

  /** Ground below the rock: it keeps under the face and out of the gullies, however coarsely it is drawn. */
  public footing(x: number, z: number): number {
    const here = this.height(x, z);
    return here <= -60 ? here : Math.min(here, ...AROUND.map(([dx, dz]) => this.height(x + dx, z + dz)));
  }

  private crest(share: number): number {
    const place = share * (CREST.length - 1);
    const index = Math.min(CREST.length - 2, Math.floor(place));
    return this.tall * lerp(CREST[index], CREST[index + 1], smoothstep(0, 1, place - index));
  }

  /** A mass whose face breaks off in ledges and gullies; `out` is 1 at its foot. */
  private rock(out: number, half: number, tall: number, along: number, across: number): number {
    if (out > 1.8) {
      return -60;
    }
    const [u, v] = [along + this.shift, across - this.shift];
    const face = smoothstep(FACE.from - 0.1, FACE.from + 0.12, out);
    const fall = FACE.top * smoothstep(0, FACE.from, out) + FACE.face * smoothstep(FACE.from, FACE.to, out) ** 0.85 + (1 - FACE.top - FACE.face) * smoothstep(FACE.to, FACE.foot, out);
    const smooth = tall * (1 - fall) - Math.max(0, out - FACE.foot) * half * 0.9;
    const cleft = Math.abs(gradientNoise(u / GULLIES.metres + v * 0.03, v * 0.035) - 0.5) * 2;
    const gully = (1 - smoothstep(0, 0.3, cleft)) * GULLIES.depth * Math.min(1, tall / 12) * face * (1 - smoothstep(FACE.to, FACE.foot, out));
    const rough = smooth - gully + fractalNoise(u * 0.13, v * 0.13, 3) * 2.6 * Math.min(1, tall / 10);
    const bed = (rough + along * BEDS.along + across * BEDS.across + fractalNoise(u * 0.05, v * 0.05, 2) * 5) / BEDS.metres;
    const part = fract(bed);
    return rough + BEDS.metres * (smoothstep(0.12, 0.62, part) - part) * BEDS.ledge * (0.18 + 0.82 * face) + fractalNoise(u * 0.7, v * 0.7, 2) * 0.55;
  }
}

/** A block that broke off a cliff. Lengths are metres. */
export interface ShoreRock {
  readonly center: Vec3;
  /** Half its extent along x, y and z before it is turned. */
  readonly size: Vec3;
  readonly turn: number;
  readonly seed: number;
}

/** Tries on 1000 square metres of shore, heights in which blocks lie, metres of their groups and beside a path, and the size of those that gather rubble. */
const BLOCKS = { tries: 190, deepest: -1.5, highest: 1.5, group: 11, path: 3.4, rubble: 1.1 } as const;

/** Blocks that lie in groups along the shore and thick below the headland. They follow from the land, so nothing has to store them. */
export function shoreRocks(terrain: ValleyTerrain, seed: number): ShoreRock[] {
  const { rocks = 0, sea = 0, shore = 0, size } = terrain.land;
  if (rocks <= 0 || sea <= 0) {
    return [];
  }
  const random = createRandom(seedFrom('shore-rocks', seed));
  const [halfX, from, to] = [size / 2, shore + 12, shore - 75];
  const found: ShoreRock[] = [];
  const tries = Math.round(((size * (from - to)) / 1000) * BLOCKS.tries * rocks);
  for (let index = 0; index < tries; index += 1) {
    const [x, z, chance, large, turn, flat] = [(random() * 2 - 1) * halfX, lerp(from, to, random()), random(), random(), random(), random()];
    const y = terrain.height(x, z);
    if (y < BLOCKS.deepest || y > BLOCKS.highest) {
      continue;
    }
    const cliff = terrain.headland === null ? 0 : smoothstep(-3.5, -0.5, terrain.headland.height(x, z));
    const group = smoothstep(0.5, 0.64, gradientNoise(x / BLOCKS.group + 5.1, z / BLOCKS.group - 3.7));
    if (chance > Math.max(cliff * 0.9, group * 0.55) || (cliff < 0.5 && Math.abs(x - terrain.centre(z)) < BLOCKS.path)) {
      continue;
    }
    const metres = lerp(0.45, 2.7, large ** 3) * (cliff > 0.5 ? 1.15 : 0.85);
    if (found.some(({ center, size: own }) => Math.hypot(center[0] - x, center[2] - z) < (metres + own[0]) * 0.62)) {
      continue;
    }
    found.push({ center: [x, y + metres * 0.14, z], size: [metres, metres * lerp(0.42, 0.8, flat), metres * lerp(0.6, 0.95, 1 - flat)], turn: turn * TAU, seed: index });
    // What broke off a large block lies against it.
    const pieces = metres < BLOCKS.rubble ? 0 : 3 + Math.floor(random() * 4);
    for (let piece = 0; piece < pieces; piece += 1) {
      const [round, own, out] = [random() * TAU, metres * lerp(0.16, 0.5, random() ** 1.6), metres * lerp(0.85, 1.3, random())];
      const [px, pz] = [x + Math.cos(round) * out, z + Math.sin(round) * out];
      found.push({ center: [px, terrain.height(px, pz) + own * 0.2, pz], size: [own, own * 0.62, own * 0.8], turn: random() * TAU, seed: index * 11 + piece });
    }
  }
  return found;
}
