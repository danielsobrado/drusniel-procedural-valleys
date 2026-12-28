/**
 * Strengths of the world builder's vegetation light (`foliageCalibration`,
 * `foliageLighting`, `crownLighting`, `vegetationResponse` and `barkGrade` of its
 * `editor.config.yaml`), fitted where noted to the light of this library, which
 * has no separate exposure for leaves.
 */
export const LOOK_VALUES = {
  /** Offsets from 1 at the foot and the top of a crown, and the tone of its core. */
  crownTone: { foot: [-0.14, -0.08, -0.06], top: [0.04, 0.03, -0.04], strength: 2.5, core: [0.84, 0.92, 0.93] },
  colourPatches: { tree: 0.07, crown: 0.12, spray: 0.1, near: 18, far: 50 },
  groundTint: { metres: 0.16, share: 0.45 },
  softTurn: { wrap: 0.54, gain: 1.65 },
  /** `gain` fits it to the transmission slider, whose 0.75 the world builder does not have. */
  leafThickness: { leaf: 0.48, needle: 0.76, absorption: 1.65, gain: 2.1, young: 1.08, dry: 0.82, wet: 0.88, needleShare: 0.9 },
  rimGlow: { strength: 0.28, gain: 2.1 },
  skyFill: { gradient: 0.44, core: [0.86, 0.96, 1.02], bounce: 0.55 },
  /** Leaf, cluster and crown share of the normal at each level of detail, and on a billboard. */
  crownNormals: { rows: [[0.55, 0.35, 0.1], [0.4, 0.38, 0.22], [0.2, 0.42, 0.38], [0.05, 0.35, 0.6]], billboard: 0.6 },
  leafShadows: { through: 0.15 },
  /** Share of the sun a crown gap lets through, and where in the noise gaps begin. */
  sunFlecks: { through: 0.85, metres: 1.5, threshold: 0.56, swayMetres: 0.22, branchHz: 0.23 },
  /** Metres a foot moves at most to follow the slope, and that it goes deeper. */
  footSlope: { most: 1.6, bury: 0.05 },
  /** Metres wood is wet above water, how unevenly, and what is left of its colour. */
  waterline: { metres: 0.42, uneven: 0.3, dark: [0.3, 0.29, 0.26] },
  /** How much darker the ground is at a foot, how much of the grass goes. */
  footShade: { ground: 0.5, blades: 0.4, thinned: 0.8 },
  /** Soil on the foot of a trunk: metres it climbs, how unevenly, its share, and the shade above it. */
  footSoil: { metres: 0.36, uneven: 0.3, share: 0.68, shade: 0.3, shadeMetres: 0.55 },
  /** Share of the sky that dense crowns take from what grows below them, more of it down among the stems, the metres over which that ends, and the share of the sun they take beyond the shadow map. */
  canopyShade: { sky: 0.5, sunk: 0.35, reach: 0.7, far: 0.85 },
  /** Lines on leaves of the understory: half widths against the leaf, how much lighter they are, and the metres where they end; patches of wax on a metre. */
  veins: { midrib: 0.045, side: 0.05, blade: 0.3, tone: 0.65, near: 3, far: 11, gloss: 0.42, patches: 7 },
  /** Fallen leaves: metres to where they are only a tone, and their share in the open against that below crowns. Tufts of moss on a metre, how far the picture of the leaves is pushed about, and hollows: how many on a metre, the step that measures their slope, and their depth in metres. Crumbs: how many on a metre along x and z, the step that measures their slope, their height and the metres where they end; where in the noise one begins and is whole, the tint of leaves among them, the tone between and on them, and the tint of dry moss. */
  floor: { fade: [18, 40], open: 0.72, tufts: 23, stray: { rate: 0.13, share: 0.55 }, hollow: { rate: 0.85, step: 0.12, depth: 0.55 }, crumb: { rows: [[2.3, 2.3, 0.06, 0.05, 20], [7.1, 7.1, 0.025, 0.018, 12], [23, 23, 0.008, 0.006, 6]], edge: [0.4, 0.74], leaves: [0.78, 0.7, 0.72], dark: 0.6, light: 1.14, moss: [0.62, 0.52, 0.5] } },
  /** Trees and banks in water: steps along the mirrored ray, the first in metres and how they grow; the share of a tree's height where crowns begin, trunks round the horizon, metres of haze, and their tone. */
  mirror: { steps: 8, first: 2.5, growth: 1.7, crownFrom: 0.36, trunks: 26, haze: 34, tone: [0.2, 0.26, 0.17] },
  /** Light of fungi on wet ground beside water: its strength, and the least of it seen from above. */
  wetGlow: { strength: 0.35, least: 0.08 },
  /** Caps of fungi in water: the share of their height where they shine, how softly that ends against it and against the metres to them, and how far ripples break it, how much weak light sinks against strong, and ripples on a metre across and along, from the closest to the farthest. */
  capMirror: { seat: 0.72, soft: 0.42, spread: 0.1, broken: 0.5, narrow: 1.2, fine: [[2.6, 27], [6.5, 61], [1.9, 9.5], [1.1, 3.6]] },
  /** `share` is of the reach of the shadow map, and limits the metres. */
  shadowEdge: { metres: 0.3, breakup: 3.4, share: 0.012 },
  /** Metres of a heap and share of its crumbs, the line above which leaves are covered without and in full snow, the softness of its edge, and the metres a trunk is blown white from its foot. */
  snow: { metres: 1.15, crumbs: 0.3, leaf: [1.25, 0.1], edge: 0.16, blown: 6.5 },
  /** Snow blown on bark: how patchy it lies, how much sooner it fills furrows than ridges, the line above which it holds, the softness of its edge, its tone in a furrow, and the metres a drift climbs a foot. */
  barkSnow: { rows: [2.5, 0.8, 0.4, 0.15], hollow: 0.48, bank: 0.42 },
  /** Pads of snow on boughs: how ragged their rim is, its crumbs on a metre and how needles fray it, how dark their hollows and their thin rims are, their colour in deep shade, the rime on needles beside them, and the share of loose loads that stays there. */
  snowPads: { rim: 1.5, crumbs: 2.6, fray: 1.1, lumps: 0.3, thin: 0.45, shade: [0.4, 0.41, 0.44], frost: 0.95, loads: 0.8 },
  /** Trodden snow: where it begins and gives way to mud, its colour against clean snow, that of mud against the path's own, and the depth of ruts with the metres they are measured over. */
  slush: { wet: [0.56, 0.5, 0.46], mud: 0.85, edge: [0.24, 0.38], depth: 0.07, step: 0.09 },
  /** Fallen needles on snow, more of them below crowns, and the shade at the foot of what stands in it. */
  snowFloor: { specks: { metre: [47, 38], line: [0.9, 0.95], canopy: 0.2, color: [0.09, 0.075, 0.06], share: 0.5 }, shade: 0.28 },
  crownEdges: { outer: 0.28, sideways: 0.34, near: 26, far: 62 },
  airLight: { near: 38, far: 260, strength: 0.26 },
  leafSheen: { needle: 0.06, wet: 0.55, darken: 0.28 },
  barkGrade: { contrast: 0.5, pivot: 0.2, saturation: 0.82, strength: 0.8 },
  rays: {
    /**
     * Light walked for `reach` metres; `height` is how fast air thins above the ground, `clearAir` its haze on a
     * clear day, and `even` the share of lit air that looks like plain haze; `narrow` holds both for shafts that stand apart.
     */
    wood: { strength: 0.008, clearAir: 0.35, steps: 14, reach: 110, height: 26, forward: 5, sideways: 0.06, even: 0.3, narrow: { even: 0.72, forward: 13 } },
    /** Rays round the sun: how far it shines, their fall, and the angles where a high sun ends them. Rays that stand apart fall off within `near`. */
    round: { strength: 0.34, near: 0.3, radius: 0.45, decay: 0.8, margin: 0.35, facing: 0.12, lowSun: 35, highSun: 55 }
  },
  /** Haze in steps: where in a step it begins to thicken, and the share of it that goes by steps. */
  hazeLayers: { rise: 0.45, share: 0.85 },
  /** Light of a low sun in the haze before far things, the metres it needs to build up, how narrow it stands round the sun, and what spills over the picture. */
  sunGlow: { haze: 0.75, metres: 20, narrow: 16, spill: 0.04, radius: 0.36 },
  /** Blur of an open lens: samples, its widest radius against the picture's height, the metres over which it sets in, and its share at the sharpest. */
  lens: { taps: 14, radius: 0.0065, far: [6, 26], near: [0.6, 1.8], least: 0.13 },
  /** Gap and rounded lip of a plate and its greatest slope, against its size; difference in tone; where in the noise sand drifts begin and close; metres where plates fade. */
  crust: { gap: 0.045, bevel: 0.1, tilt: 0.5, tone: 0.5, sand: [0.5, 0.62], reach: [45, 110] },
  /**
   * Curtains of northern light: colours of hem and crown, how far they rise against the height of their hem, how deep
   * they fold, the width of a sheet, their drift, and the heights above the horizon where they fade in.
   */
  aurora: { hem: [0.1, 1, 0.42], crown: [0.5, 0.16, 0.95], tall: 0.85, fold: 3, width: 0.042, drift: 0.012, strength: 9.5, low: [0.02, 0.16] },
  /**
   * One ribbon of northern light: bearings from -z and heights above the horizon that its hem passes, in degrees, with
   * its strength and how high it reaches there. Colours of its hem, of its veil and of the glow low in the sky beside it, with
   * the bearing, height and width of that glow; the height of the bright band and of the veil in radians, how sharp the hem is, rays on a radian, and its drift.
   */
  auroraRibbon: {
    course: [
      [-170, 34, 0, 1], [-125, 40, 0.3, 1.2], [-85, 41, 0.6, 1.3], [-55, 36, 0.85, 1.3], [-36, 30, 1, 1.2], [-22, 25.5, 1, 1.05], [-9, 21.8, 1, 0.85], [1, 18.8, 1.05, 0.65], [7, 15.6, 1.15, 0.5], [8.6, 12.4, 1.25, 0.42],
      [5.6, 10, 1.15, 0.4], [1.6, 9.6, 1, 0.42], [-1.6, 10.4, 0.8, 0.45], [-2.8, 8.4, 0.9, 0.5], [-0.8, 6.8, 0.95, 0.5], [-3.2, 5.8, 0.95, 0.55], [-6, 6.6, 0.8, 0.6], [-7.4, 8.6, 0.6, 0.6], [-9.2, 7.6, 0.6, 0.6], [-11.4, 9.4, 0.3, 0.6], [-15, 12, 0, 0.6]
    ],
    hem: [0.05, 0.95, 0.09], veil: [0.02, 0.5, 0.17], dusk: [0.34, 0.19, 0.02], duskAt: [4, 2.5, 15, 3.4],
    band: 0.05, tall: 0.24, sharp: [-0.005, 0.01], rays: [34, 110], drift: 0.02, strength: 0.72
  },
  /**
   * Broken rock: its layers as turns on a metre along and up a wall, metres of depth and place in the noise; how strongly
   * they turn the light and the step that measures them, near by and for each metre to them; the facing where snow begins to lie, how softly that ends, and how far hollows keep
   * it, and where in the noise wind has bared level ground; dark and pale tones, turns on a metre of its bands, and scales in the crust of level snow with the step that measures them.
   */
  crags: {
    layers: [[0.11, 0.07, 0.55, 3.1], [0.27, 0.3, 0.26, 11.7], [0.8, 0.95, 0.13, 23.9], [2.6, 2.9, 0.05, 41.3]], depth: 3.2, step: [0.22, 0.006], line: 0.55, soft: 0.13, lee: 0.45, bare: [0.6, 0.68],
    tones: [[0.018, 0.018, 0.021], [0.1, 0.088, 0.078]], bands: [0.23, 1.1], crust: [[0.35, 0.8, 0.5], [1.5, 3.1, 0.1], [6.2, 11, 0.016]], crustStep: 0.07
  },
  /** Cells of sky along a radius that hold a star each at most, its size in one, the share that do, and their light. */
  stars: { cells: 110, radius: 0.1, share: 0.3, strength: 1.5 },
  /** Colours of clear and of clouded ice and of its cracks, metres across its large, small and least plates, half the width of a crack, share of clouded ice, where in the noise snow drifts begin and close, the depth of water that is snowed over at the shore, how far frost feathers out before a drift, metres below the surface where walls of cracks are seen with their light, and bubbles on a metre with their size. */
  ice: { deep: [0.012, 0.03, 0.042], pale: [0.09, 0.17, 0.21], crack: [0.42, 0.55, 0.6], plates: [7.5, 2.3, 0.75], line: 0.022, veil: 0.7, drifts: [0.62, 0.66], rim: 0.3, frost: 0.07, sunk: [[0.07, 0.34], [0.18, 0.2], [0.34, 0.12]], bubbles: [8, 0.26] },
  /** Waves of a sea: metres from crest to crest, metres high, and their turn from the common course; how pointed crests are, how far they turn inshore, and the depth where they are at full height. */
  swell: { waves: [[34, 1.5, 0], [21, 0.75, 0.35], [9.5, 0.26, -0.5], [4.3, 0.1, 0.8]], sharp: 2.3, inshore: 0.7, shoal: 1.9 },
  /** Where crests break, the share of streaks between them, and surf: lines for each metre of depth, their pace, and the depths where they rise and where the last of them washes the sand. */
  foam: { breaks: [0.5, 0.66], streaks: 0.3, surf: { lines: 1.5, pace: 0.22, from: 2.3, wash: 0.35 } },
  /** Rock by the sea: dark, middle and pale stone, warm and rose beds; metres above the water it is wet for sure and at most, how unevenly, what is left of its colour, its roughness and the weed at the waterline; metres of its relief; its finest step in metres and against the distance, and the metres where grain fades; turf and lichen on it and the metres above the water where they begin and are whole. */
  seaRock: { tones: ['#34383f', '#7b7b85', '#bcb5ae', '#a67a4c', '#96605a'], wet: { low: 1, high: 3.4, uneven: 3, dark: 0.66, rough: 0.55, weed: '#1c1f16' }, relief: 0.34, reach: { least: 0.05, pixel: 0.0016, grain: [12, 45] }, turf: { from: 3, to: 6.5, dark: '#30371c', light: '#808044' } },
  /** Breakers: metres from one to the next, how many of them pass in a second, their height in metres, the share of one that is its steep face, the depths where they begin and are whole with the z to seaward where they fade, and how far their rows bend. */
  breakers: { metres: 11.5, pace: 0.16, tall: 1.5, face: 0.2, reach: [0.15, 1.7, 45, 110], bend: [22, 5] },
  /** Torn storm cloud: how far its streaks turn from the light in radians, noise along and across them, how far they are bent, how flat the layer lies, the thickness where light comes through and where none does, where in the noise the second hue sets in, and showers below it. */
  tornSky: { turn: 0.42, stretch: [0.7, 2.3], warp: 1.1, flat: 0.17, thin: [0.29, 0.57], blushFrom: [0.42, 0.62], light: 0.43, showers: { wide: 3.1, fine: 34, slant: 0.7, high: 0.3, dark: 0.26 } },
  /** Puddles: where in the noise one begins, how soft its rim is, how much sooner a worn path fills, the tone of its bed, what soaked soil keeps of its colour and its roughness, and the metres above the water between which a beach dries. */
  puddles: { from: 0.655, soft: 0.03, path: 0.09, tone: [0.016, 0.017, 0.018], damp: 0.62, rough: 0.78, shore: [0.2, 0.75] },
  /** Drops the wind drives past the eye: how many, the metres they fill, their length and width, metres they fall for each one sideways, how much of them is seen, that of the clouds, and their pace; clouds of spray over the surf: how many, their metres across and how long one lasts. */
  /** `sparse` is the share of the drops that fall below some detail. */
  spray: { drops: 5200, sparse: { below: 0.5, share: 0.2 }, box: [22, 11, 22], streak: [0.95, 0.0042], fall: 1.15, faint: 0.17, veil: 0.22, pace: 9, clouds: 60, cloud: [9, 21], seconds: 6 },
  /** Gusts in tall grain: the gust at which its tone stays as it is, and how far crest and trough differ. */
  gustWaves: { rest: 0.3, depth: 0.95 },
  /** Fields on far hills: their turn, width of a hedge between two, colours of pasture, stubble, ploughed earth and hedge, where in chance each begins, and metres over which they set in. */
  fields: { turn: 0.42, hedge: 3.2, pasture: [0.2, 0.33, 0.08], stubble: [0.72, 0.56, 0.24], plough: [0.3, 0.19, 0.1], line: [0.05, 0.085, 0.03], shares: [0.42, 0.7, 0.86], sets: 14 },
  /**
   * Light of fungi: cells of its map across the land, how many cap radii it reaches, its strength, the share of a cap's height that spreads its light, the height above
   * which it fades and over how many metres; brightness of gills, of spots on a cap and of its skin, and of the air round it.
   */
  glow: { cells: 192, reach: 3.6, strength: 2.3, high: 0.42, below: 9, fades: 9, pale: 0.12, gills: 2.5, spots: 0.3, skin: 0.02, halo: 0.1, mirror: 0.8 },
  /** Gills of a fungus: long blades round a cap, how thin they are and their mean tone, light between them, what is left of it at the rim and how evenly it falls off, how far blades waver in radians; light that seeps through a cap in fibres, and along the outline of its flesh; metres of moss round a foot. */
  gills: { folds: 168, thin: 1.5, mean: 0.36, gaps: 0.2, rim: 0.3, fall: 0.9, waver: 0.035, streaks: 0.17, sheen: 0.38, collar: 0.9 },
  /** Motes: how many, the metres they fill, their size and pace. */
  spores: { count: 520, box: [26, 9, 26], size: 0.035, pace: 0.35 },
  /** Lights of small fungi on a cavern's roof: how many, metres across the fields they gather in and where in the noise one begins, how far they hang, their size, how much longer than wide they are, their least size against the metres to them, and the share of large ones with their size. */
  roofLights: { count: 5600, field: 17, from: [0.44, 0.62], hang: 4.5, size: [0.03, 0.11], long: 2.6, large: 0.05, wide: [0.18, 0.5], least: 0.0036 },
  /** Rock over a cavern: its dark and pale tones, the metres of its masses and of its breaks, the depth of both, and the share of its height that counts against light from below. */
  cavernRock: { shine: 0.55, tones: [[0.012, 0.017, 0.02], [0.075, 0.09, 0.095]], metres: [5.5, 1.5, 0.42], depth: 1.5 },
  /** A cart road: where in its wear ruts begin, their tone, the contrast of crumbs beside them, how many of the pebbles lie there, the share of straw with its tone and where in the noise a stalk begins; depth of ruts and of clods in metres. */
  road: { rut: [0.6, 0.8], packed: [0.6, 0.55, 0.5], crumbs: 0.55, stones: 0.48, straw: 0.85, strawTone: [0.78, 0.58, 0.26], strawLine: [0.735, 0.785], relief: [0.09, 0.035] },
  /** Shadows of clouds: metres of a cloud, their pace against the wind, and where in the noise one begins and is whole. */
  cloudShade: { metres: 60, pace: 5, edge: [0.5, 0.6] },
  /** Heaped clouds in rows: height of their base in radians, their greatest height, how many places for one stand round the sky and the share that is taken; the tones of base and top, the softness of their edges, and how ragged they are. */
  cumulus: { rows: [[0.29, 0.26, 8, 0.7], [0.12, 0.17, 13, 0.85], [0.055, 0.065, 27, 0.8]], base: 0.6, top: 1.35, soft: 0.16, ragged: 0.4 },
  /** Share of the sky in a crystal seen from the front, and what a flat angle adds. */
  facets: { straight: 0.07, glancing: 0.6 },
  barkRelief: { depth: 0.025, near: 4, far: 14 }
} as const;
