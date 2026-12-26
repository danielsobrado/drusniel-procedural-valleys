export interface BarkProfile {
  /** Plates round the trunk and up it, per repeat. */
  readonly plates: readonly [number, number];
  readonly warp: number;
  readonly fissureWidth: number;
  readonly fissureDepth: number;
  readonly plateRoundness: number;
  readonly micro: number;
  readonly verticalCracks: number;
  readonly lenticels: number;
  /** Linear colours in the cracks and on the plates. */
  readonly deep: readonly [number, number, number];
  readonly high: readonly [number, number, number];
  readonly mottle: number;
  readonly roughness: number;
  readonly roughnessVariation: number;
  readonly normalStrength: number;
}

export interface BarkPixels {
  readonly profile: string;
  readonly resolution: number;
  /** Square root of linear colour, and height in alpha. */
  readonly albedoHeight: Uint8Array;
  /** Tangent normal X and Y, roughness, height. */
  readonly normalRoughness: Uint8Array;
}

export interface BarkOptions {
  readonly profile?: string;
  readonly seed?: number;
  readonly resolution?: number;
}

const BARK_RESOLUTION = 256;

const BASE_BARK_PROFILES = {
  spruce: {
    plates: [16, 4],
    warp: 0.5,
    fissureWidth: 0.34,
    fissureDepth: 0.85,
    plateRoundness: 0.25,
    micro: 0.3,
    verticalCracks: 0.55,
    lenticels: 0,
    deep: [0.045, 0.032, 0.026],
    high: [0.21, 0.155, 0.115],
    mottle: 0.25,
    roughness: 0.92,
    roughnessVariation: 0.07,
    normalStrength: 2.6,
  },
  pine: {
    plates: [9, 13],
    warp: 0.35,
    fissureWidth: 0.42,
    fissureDepth: 1,
    plateRoundness: 0.55,
    micro: 0.22,
    verticalCracks: 0.1,
    lenticels: 0,
    deep: [0.05, 0.027, 0.016],
    high: [0.21, 0.138, 0.09],
    mottle: 0.35,
    roughness: 0.88,
    roughnessVariation: 0.1,
    normalStrength: 3,
  },
  beech: {
    plates: [5, 5],
    warp: 0.6,
    fissureWidth: 0.85,
    fissureDepth: 0.12,
    plateRoundness: 0.1,
    micro: 0.12,
    verticalCracks: 0,
    lenticels: 0,
    deep: [0.16, 0.15, 0.135],
    high: [0.3, 0.285, 0.25],
    mottle: 0.5,
    roughness: 0.78,
    roughnessVariation: 0.08,
    normalStrength: 0.9,
  },
  birch: {
    plates: [4, 3],
    warp: 0.3,
    fissureWidth: 0.9,
    fissureDepth: 0.06,
    plateRoundness: 0.05,
    micro: 0.1,
    verticalCracks: 0,
    lenticels: 1,
    deep: [0.46, 0.44, 0.42],
    high: [0.8, 0.79, 0.76],
    mottle: 0.22,
    roughness: 0.62,
    roughnessVariation: 0.18,
    normalStrength: 0.7,
  },
  karst_gnarl: {
    plates: [9, 3],
    warp: 1.4,
    fissureWidth: 0.5,
    fissureDepth: 0.9,
    plateRoundness: 0.3,
    micro: 0.34,
    verticalCracks: 0.3,
    lenticels: 0,
    deep: [0.05, 0.043, 0.036],
    high: [0.205, 0.18, 0.15],
    mottle: 0.3,
    roughness: 0.93,
    roughnessVariation: 0.05,
    normalStrength: 2.8,
  },
  snag: {
    plates: [11, 2],
    warp: 0.4,
    fissureWidth: 0.3,
    fissureDepth: 0.7,
    plateRoundness: 0.15,
    micro: 0.26,
    verticalCracks: 0.8,
    lenticels: 0,
    deep: [0.07, 0.065, 0.06],
    high: [0.26, 0.25, 0.23],
    mottle: 0.2,
    roughness: 0.9,
    roughnessVariation: 0.06,
    normalStrength: 2.2,
  },
  // Long pale ribs that run up the trunk side by side.
  ribbed: {
    plates: [19, 1],
    warp: 0.55,
    fissureWidth: 0.42,
    fissureDepth: 1,
    plateRoundness: 0.35,
    micro: 0.32,
    verticalCracks: 0.25,
    lenticels: 0,
    deep: [0.075, 0.062, 0.052],
    high: [0.3, 0.272, 0.24],
    mottle: 0.35,
    roughness: 0.93,
    roughnessVariation: 0.05,
    normalStrength: 3.2,
  },
  // Dark glass with growth lines along it.
  crystal: {
    plates: [6, 1],
    warp: 0.25,
    fissureWidth: 0.2,
    fissureDepth: 0.3,
    plateRoundness: 0.1,
    micro: 0.1,
    verticalCracks: 0.15,
    lenticels: 0,
    deep: [0.05, 0.05, 0.06],
    high: [0.16, 0.16, 0.18],
    mottle: 0.5,
    roughness: 0.3,
    roughnessVariation: 0.2,
    normalStrength: 0.8,
  },
  // Swamp giants: long stringy ridges, wet and dark, the plates furred green-grey.
  swamp: {
    plates: [13, 2],
    warp: 0.9,
    fissureWidth: 0.38,
    fissureDepth: 0.95,
    plateRoundness: 0.35,
    micro: 0.3,
    verticalCracks: 0.7,
    lenticels: 0,
    deep: [0.02, 0.021, 0.016],
    high: [0.1, 0.098, 0.074],
    mottle: 0.4,
    roughness: 0.7,
    roughnessVariation: 0.15,
    normalStrength: 3,
  },
} satisfies Record<string, BarkProfile>;

export const BARK_PROFILES: Readonly<Record<string, BarkProfile>> = {
  ...BASE_BARK_PROFILES,
  // Rings left by old fronds.
  palm: {
    ...BASE_BARK_PROFILES.beech,
    plates: [2, 12],
    warp: 0.25,
    fissureWidth: 0.4,
    fissureDepth: 0.8,
    micro: 0.25,
    normalStrength: 2,
    deep: [0.2, 0.19, 0.17],
    high: [0.4, 0.38, 0.34],
  },
};

const MAX_CACHED_BARK_PIXELS = 16;
const barkPixelsCache = new Map<string, BarkPixels>();
const worleyOut = { nearest: 0, edge: 0 };

function clamp01(value: number): number {
  return value < 0 ? 0 : (value > 1 ? 1 : value);
}

function toByte(value: number): number {
  return Math.round(clamp01(value) * 255);
}

function hash2(x: number, y: number, seed: number): number {
  let hash = Math.imul(x | 0, 374761393)
    ^ Math.imul(y | 0, 668265263)
    ^ Math.imul(seed | 0, 2246822519);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  hash ^= hash >>> 16;
  return (hash >>> 0) / 4294967296;
}

function wrap(value: number, period: number): number {
  const m = value % period;
  return m < 0 ? m + period : m;
}

function periodicValueNoise2(x: number, y: number, period: number, seed: number): number {
  const safePeriod = period > 1 ? Math.round(period) : 1;
  const integerX = Math.floor(x);
  const integerY = Math.floor(y);
  const fractionX = x - integerX;
  const fractionY = y - integerY;
  const blendX = fractionX * fractionX * (3 - 2 * fractionX);
  const blendY = fractionY * fractionY * (3 - 2 * fractionY);
  const x0 = wrap(integerX, safePeriod);
  const x1 = x0 + 1 === safePeriod ? 0 : x0 + 1;
  const y0 = wrap(integerY, safePeriod);
  const y1 = y0 + 1 === safePeriod ? 0 : y0 + 1;
  const h00 = hash2(x0, y0, seed);
  const h10 = hash2(x1, y0, seed);
  const h01 = hash2(x0, y1, seed);
  const h11 = hash2(x1, y1, seed);
  const bottom = h00 + (h10 - h00) * blendX;
  const top = h01 + (h11 - h01) * blendX;
  return bottom + (top - bottom) * blendY;
}

function periodicFbm(x: number, y: number, octaves: number, period: number, seed: number): number {
  let sum = 0;
  let amplitude = 0.5;
  let scale = 1;
  for (let octave = 0; octave < octaves; octave += 1) {
    sum += periodicValueNoise2(
      x * scale,
      y * scale,
      period * scale,
      seed + octave * 7,
    ) * amplitude;
    amplitude *= 0.5;
    scale *= 2;
  }
  return sum;
}

function periodicWorleyEdge(x: number, y: number, periodX: number, periodY: number, seed: number): typeof worleyOut {
  const safePeriodX = periodX > 1 ? Math.round(periodX) : 1;
  const safePeriodY = periodY > 1 ? Math.round(periodY) : 1;
  const integerX = Math.floor(x);
  const integerY = Math.floor(y);
  const fractionX = x - integerX;
  const fractionY = y - integerY;
  let nearest = Number.POSITIVE_INFINITY;
  let second = Number.POSITIVE_INFINITY;
  const seedY = seed ^ 0x9e3779b9;

  for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
    const wy = wrap(integerY + offsetY, safePeriodY);
    for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
      const wx = wrap(integerX + offsetX, safePeriodX);
      const pointX = hash2(wx, wy, seed);
      const pointY = hash2(wx + 19, wy - 37, seedY);
      const deltaX = offsetX + pointX - fractionX;
      const deltaY = offsetY + pointY - fractionY;
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
      if (distance < nearest) {
        second = nearest;
        nearest = distance;
      } else if (distance < second && distance > nearest + 1e-5) {
        second = distance;
      }
    }
  }

  worleyOut.nearest = clamp01(nearest * Math.SQRT1_2);
  worleyOut.edge = clamp01((second - nearest) * Math.SQRT1_2);
  return worleyOut;
}

function samplePeriodicRow(heightGrid: Float32Array, resolution: number, xFloat: number, rowOffset: number): number {
  const ix = Math.floor(xFloat);
  const fx = xFloat - ix;
  const x0 = wrap(ix, resolution);
  const x1 = x0 + 1 === resolution ? 0 : x0 + 1;
  return heightGrid[rowOffset + x0] + (heightGrid[rowOffset + x1] - heightGrid[rowOffset + x0]) * fx;
}

function samplePeriodicCol(heightGrid: Float32Array, resolution: number, x: number, yFloat: number): number {
  const iy = Math.floor(yFloat);
  const fy = yFloat - iy;
  const y0 = wrap(iy, resolution);
  const y1 = y0 + 1 === resolution ? 0 : y0 + 1;
  const h0 = heightGrid[y0 * resolution + x];
  const h1 = heightGrid[y1 * resolution + x];
  return h0 + (h1 - h0) * fy;
}

function barkHeight(profile: BarkProfile, u: number, v: number, seed: number): number {
  const warpX = (periodicFbm(u * 6, v * 6, 2, 6, seed + 31) - 0.5)
    * profile.warp * 0.12;
  const warpY = (periodicFbm(u * 6, v * 6, 2, 6, seed + 67) - 0.5)
    * profile.warp * 0.12;
  const warpedU = u + warpX;
  const warpedV = v + warpY;
  const plate = periodicWorleyEdge(
    warpedU * profile.plates[0],
    warpedV * profile.plates[1],
    profile.plates[0],
    profile.plates[1],
    seed,
  );
  const fissure = clamp01(plate.edge / Math.max(profile.fissureWidth, 0.0001));
  let height = Math.pow(fissure, 0.65) * profile.fissureDepth
    + plate.nearest * profile.plateRoundness;

  if (profile.verticalCracks > 0) {
    const lanes = Math.max(1, Math.round(profile.plates[0] * 0.5));
    const phase = warpedU * lanes
      + periodicFbm(warpedU * 3, warpedV * 3, 2, 3, seed + 5) * 1.4;
    const crack = Math.abs((phase - Math.floor(phase)) - 0.5) * 2;
    height *= Math.pow(clamp01(crack / 0.22), 0.5) * profile.verticalCracks
      + (1 - profile.verticalCracks);
  }

  return height + (
    periodicFbm(u * 24, v * 24, 3, 24, seed + 91) - 0.5
  ) * profile.micro;
}

/**
 * Pixels of a bark that repeats without seams:
 * sqrt-encoded albedo + height, then tangent normal XY + roughness + raw height.
 */
export function createProceduralBarkPixels({
  profile: profileId = 'spruce',
  seed = 83,
  resolution = BARK_RESOLUTION,
}: BarkOptions = {}): BarkPixels {
  const profile = BARK_PROFILES[profileId];
  if (!profile) {
    throw new Error(`Unknown procedural bark profile: ${profileId}.`);
  }
  if (!Number.isInteger(resolution) || resolution < 4) {
    throw new Error(`Procedural bark resolution must be an integer of at least 4.`);
  }

  const cacheKey = `${profileId}:${seed}:${resolution}`;
  const cached = barkPixelsCache.get(cacheKey);
  if (cached) return cached;

  const totalPixels = resolution * resolution;
  const heightGrid = new Float32Array(totalPixels);
  const invRes = 1 / resolution;
  for (let y = 0; y < resolution; y += 1) {
    const v = (y + 0.5) * invRes;
    const rowOffset = y * resolution;
    for (let x = 0; x < resolution; x += 1) {
      heightGrid[rowOffset + x] = barkHeight(profile, (x + 0.5) * invRes, v, seed);
    }
  }

  const albedoHeight = new Uint8Array(totalPixels * 4);
  const normalRoughness = new Uint8Array(totalPixels * 4);
  const derivativeTexels = 1.6;

  for (let y = 0; y < resolution; y += 1) {
    const v = (y + 0.5) * invRes;
    const rowOffset = y * resolution;
    for (let x = 0; x < resolution; x += 1) {
      const u = (x + 0.5) * invRes;
      const height = heightGrid[rowOffset + x];
      const heightX0 = samplePeriodicRow(heightGrid, resolution, x - derivativeTexels, rowOffset);
      const heightX1 = samplePeriodicRow(heightGrid, resolution, x + derivativeTexels, rowOffset);
      const heightY0 = samplePeriodicCol(heightGrid, resolution, x, y - derivativeTexels);
      const heightY1 = samplePeriodicCol(heightGrid, resolution, x, y + derivativeTexels);
      const normalX = (heightX0 - heightX1) * profile.normalStrength * 0.5;
      const normalY = (heightY0 - heightY1) * profile.normalStrength * 0.5;
      const inverseLength = 1 / Math.max(Math.sqrt(normalX * normalX + normalY * normalY + 1), 0.0001);
      const normalizedHeight = clamp01(height);
      const mottle = (
        periodicValueNoise2(u * 2, v * 2, 2, seed + 201) - 0.5
      ) * profile.mottle;
      const mottleScale = 1 + mottle;
      let red = (
        profile.deep[0] + (profile.high[0] - profile.deep[0]) * normalizedHeight
      ) * mottleScale;
      let green = (
        profile.deep[1] + (profile.high[1] - profile.deep[1]) * normalizedHeight
      ) * mottleScale;
      let blue = (
        profile.deep[2] + (profile.high[2] - profile.deep[2]) * normalizedHeight
      ) * mottleScale;

      if (profile.lenticels > 0) {
        const lenticel = 1 - clamp01(
          (periodicWorleyEdge(u * 5, v * 24, 5, 24, seed + 77).nearest - 0.1) / 0.12,
        );
        red += (0.045 - red) * lenticel * 0.85;
        green += (0.04 - green) * lenticel * 0.85;
        blue += (0.038 - blue) * lenticel * 0.85;
      }

      const roughness = clamp01(
        profile.roughness
          + (height - 0.5) * profile.roughnessVariation * 2,
      );
      const offset = (rowOffset + x) * 4;
      albedoHeight[offset] = toByte(Math.sqrt(clamp01(red)));
      albedoHeight[offset + 1] = toByte(Math.sqrt(clamp01(green)));
      albedoHeight[offset + 2] = toByte(Math.sqrt(clamp01(blue)));
      albedoHeight[offset + 3] = toByte(normalizedHeight * 0.7 + 0.3);
      normalRoughness[offset] = toByte(normalX * inverseLength * 0.5 + 0.5);
      normalRoughness[offset + 1] = toByte(normalY * inverseLength * 0.5 + 0.5);
      normalRoughness[offset + 2] = toByte(Math.max(0.3, roughness));
      normalRoughness[offset + 3] = toByte(normalizedHeight);
    }
  }

  const result = {
    profile: profileId,
    seed,
    resolution,
    albedoHeight,
    normalRoughness,
  };
  if (barkPixelsCache.size >= MAX_CACHED_BARK_PIXELS) {
    barkPixelsCache.delete(barkPixelsCache.keys().next().value ?? '');
  }
  barkPixelsCache.set(cacheKey, result);
  return result;
}
