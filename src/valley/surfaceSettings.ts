/** Look of still and flowing water. Lengths are metres, the rest shares. */
export interface WaterSettings {
  /** Height above the water up to which the bank is wet. */
  readonly margin: number;
  readonly ripples: number;
  /** Strength of what the water mirrors. */
  readonly mirror: number;
  /** 0 is a clear stream, 1 black bog water. */
  readonly murk: number;
  /** Share of the surface below a skin of duckweed. */
  readonly duckweed: number;
}

/** What lies and grows on the soil between the plants. */
export interface FloorSettings {
  /** Fallen leaves, mostly below crowns. */
  readonly litter: number;
  /** Moss on soil, roots and the feet of trunks. */
  readonly moss: number;
}

export const PLAIN_WATER: WaterSettings = { margin: 0.22, ripples: 1, mirror: 1, murk: 0.15, duckweed: 0 };
export const PLAIN_FLOOR: FloorSettings = { litter: 0.35, moss: 0.15 };
