/** Look of still and flowing water. Lengths are metres, the rest shares. */
export interface WaterSettings {
  /** Height above the water up to which the bank is wet. */
  readonly margin: number;
  readonly ripples: number;
  /** Strength of what the water mirrors. */
  readonly mirror: number;
  /** Trunks and crowns in the mirror, read from the maps of the land; 0 leaves the dark of the banks. */
  readonly woods: number;
  /** 0 is a clear stream, 1 black bog water. */
  readonly murk: number;
  /** Share of the surface below a skin of duckweed. */
  readonly duckweed: number;
  /** 0 is open water, 1 a sheet of dark cracked ice with snow blown over it. */
  readonly ice: number;
  /** Height of the waves on a sea, against a rough day; streams have none. */
  readonly swell: number;
  /** Rows of breakers with steep faces that come in to the shore of a sea. */
  readonly breakers: number;
  /** White crests on the swell and surf along its shore. */
  readonly foam: number;
  /** Spray and rain the wind drives over a sea's shore. */
  readonly spray: number;
}

/** What lies and grows on the soil between the plants. */
export interface FloorSettings {
  /** A heap of fallen leaves, deepest below crowns, over what lies there anyway. */
  readonly litter: number;
  /** Moss on soil, roots and the feet of trunks. */
  readonly moss: number;
  /** Hollows and swells a step wide, where leaves gather and light rakes over the rims. */
  readonly relief: number;
  /** Crumbs and small shelves of dry earth, which rake a low sun; moss keeps to the hollows between them. */
  readonly crumbs: number;
}

export const PLAIN_WATER: WaterSettings = { margin: 0.22, ripples: 1, mirror: 1, woods: 0, murk: 0, duckweed: 0, ice: 0, swell: 0, breakers: 0, foam: 0, spray: 0 };
export const PLAIN_FLOOR: FloorSettings = { litter: 0, moss: 0, relief: 0, crumbs: 0 };
