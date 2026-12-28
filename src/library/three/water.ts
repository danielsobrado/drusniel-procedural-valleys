import { BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardNodeMaterial, PlaneGeometry } from 'three/webgpu';
import type { VegetationEnvironment } from './environment';
import type { GroundNodes } from './ground';
import { northernLights } from './air/northernSky';
import { HILL_REACH } from '../../valley/hills';
import type { ValleyLand } from '../../valley/ValleyRecipe';
import { darkIce } from './looks/ice';
import { breakersAt } from './looks/breakers';
import { foamAt, swellAt } from './looks/swell';
import { LOOK_VALUES } from './looks/values';
import { cameraPosition, exp, float, Fn, If, length, max, mix, normalize, oneMinus, positionLocal, positionWorld, pow, smoothstep, transformNormalToView, uniform, vec2, vec3, vec4, type ShaderNode } from './tsl';

/** What silt and leaves take out of a stream's mirror, blue most of all. */
const MURK = vec3(0.86, 0.88, 0.78);

const TONES = { shallow: '#38351f', deep: '#0e1713', peatShallow: '#2b2614', peatDeep: '#0b0c08', weed: '#b4bb6c', weedShade: '#66743c', seaShallow: '#59665f', seaDeep: '#1b272b', foam: '#eef1ee' } as const;

/** Steps through the northern lights that water shows, and how much softer they are there. */
const AURORA = { steps: 8, soften: 2 } as const;

/** Points across and along an open sea and an inlet, the width that parts the two, and how much closer they lie near by. */
const SHEET = { open: { columns: 60, rows: 92 }, inlet: { columns: 30, rows: 48 }, from: 300, across: 1.7, along: 1.8 } as const;

/** Where in the noise the drifts of duckweed begin. */
const DRIFT_ORIGIN = 97;

/** Metres of water ahead that make it open, so that its far bank stands low. */
const OPEN_METRES = 7;

/** Sky in the direction of a mirrored ray. */
const skyIn = (environment: VegetationEnvironment, ray: ShaderNode): ShaderNode =>
  mix(environment.skyHorizon, environment.skyZenith, pow(ray.y.clamp(), 0.55)).add(northernLights(environment, ray, AURORA.steps, AURORA.soften));

/**
 * What a still stream mirrors: the dark of its banks and woods low down, and sky
 * above them. Along the valley, which runs with z, and over open water the sky comes down lower.
 */
function mirrored(environment: VegetationEnvironment, towards: ShaderNode, open: ShaderNode): ShaderNode {
  const { skyHorizon, groundTone, noise } = environment;
  const flat = length(towards.xz).max(0.001);
  const along = smoothstep(0.86, 1, towards.z.abs().div(flat));
  const crowns = noise(vec2(towards.x.div(flat).mul(9), towards.z.div(flat).mul(9))).sub(0.5).mul(0.22);
  const skyline = mix(float(0.36), float(0.09), max(along, open.mul(0.85))).add(crowns.mul(oneMinus(open.mul(0.6))));
  const sky = skyIn(environment, towards);
  const woods = groundTone.mul(vec3(0.5, 0.62, 0.42)).mul(skyHorizon.y.add(0.25)).add(skyHorizon.mul(0.035));
  return mix(woods, sky, smoothstep(skyline.sub(0.16), skyline.add(0.24), towards.y));
}

/** Shining caps in water: soft pools of their light, drawn out towards the eye and broken by ripples. */
function capsInWater(environment: VegetationEnvironment, ground: GroundNodes, place: ShaderNode, way: ShaderNode, climb: ShaderNode): ShaderNode {
  const { noise, glowMap } = environment;
  const { steps, first, growth, haze } = LOOK_VALUES.mirror;
  const { seat, soft, spread, broken, narrow, fine } = LOOK_VALUES.capMirror;
  return Fn(() => {
    const light = vec3(0).toVar();
    If(glowMap.lit.greaterThan(0), () => {
      // Ripples are drawn no finer than the eye can part them at their distance.
      const metres = place.sub(cameraPosition.xz).length().toVar();
      const drift = environment.time.mul(0.36);
      const waves = ([across, along]: readonly [number, number]): ShaderNode => noise(vec2(place.x.mul(across), place.y.sub(drift).mul(along)));
      const close = waves(fine[0]).mul(0.5).add(waves(fine[1]).mul(0.5));
      const ripple = mix(mix(close, waves(fine[2]), smoothstep(5, 11, metres)), waves(fine[3]), smoothstep(14, 26, metres)).toVar();
      for (let step = 0, reach = first; step < steps; step += 1, reach *= growth) {
        const walked = ripple.sub(0.5).mul(broken).add(1).mul(reach).toVar();
        const spot = place.add(way.mul(walked)).toVar();
        const top = (ground.canopy?.(spot) ?? vec2(0, 0)).y.toVar();
        const off = climb.mul(walked).sub(top.mul(seat)).div(top.mul(soft).add(reach * spread));
        light.addAssign(environment.glowAt(vec3(spot.x, 0, spot.y)).mul(exp(off.mul(off).negate())).mul(smoothstep(-0.5, 5, top)).mul(Math.exp(-reach / haze) / (1 + step * 0.25)));
      }
      // Columns under the caps stand out from what the whole cavern sheds on the water, broken where a ripple turns away.
      light.mulAssign(light.length().mul(narrow).clamp(0.12, 0.95).mul(smoothstep(0.34, 0.64, ripple).mul(1.35).add(0.14)));
    });
    return light;
  })();
}

/**
 * What a mirrored ray meets of banks and woods: the light of fungi there (xyz), how much of the sky they hide (w of
 * the first), and how much of that lies far off in the haze. The ray walks over the maps of the ground and its
 * crowns, so nothing is drawn a second time. Low rays pass below crowns, between the trunks.
 */
function standingWoods(environment: VegetationEnvironment, ground: GroundNodes, place: ShaderNode, level: number, ray: ShaderNode): { readonly glow: ShaderNode; readonly hidden: ShaderNode; readonly far: ShaderNode } {
  const { noise } = environment;
  const { steps, first, growth, crownFrom, trunks, haze } = LOOK_VALUES.mirror;
  const flat = length(ray.xz).max(0.05);
  const way = ray.xz.div(flat).toVar();
  const climb = ray.y.max(0).div(flat).toVar();
  // Rims of crowns and trunks belong to the direction, not to the water.
  const ragged = noise(way.mul(9)).mul(0.5).add(noise(way.mul(31)).mul(0.3)).add(0.55).toVar();
  const trunk = mix(smoothstep(0.54, 0.64, noise(way.mul(trunks))), float(0.3), environment.glowMap.lit).toVar();
  let open: ShaderNode = float(1);
  let far: ShaderNode = float(0);
  for (let step = 0, reach = first; step < steps; step += 1, reach *= growth) {
    const spot = place.add(way.mul(reach)).toVar();
    const crown = ground.canopy?.(spot) ?? vec2(0, 0);
    const bank = ground.height(spot).sub(level);
    const height = climb.mul(reach);
    const wood = smoothstep(-0.15, 0.15, crown.y.mul(ragged).sub(height).div(crown.y.max(0.5))).mul(smoothstep(1, 3, crown.y))
      .mul(mix(trunk, float(0.92), smoothstep(crownFrom * 0.6, crownFrom, height.div(crown.y.max(0.5)))));
    const met = max(wood, smoothstep(environment.water.ice.mul(-0.22 * reach), environment.water.ice.mul(0.22 * reach).add(0.3), bank.sub(height))).mul(open).toVar();
    far = far.add(met.mul(1 - Math.exp(-reach / haze)));
    open = open.mul(oneMinus(met.div(open.max(1e-3)))).toVar();
  }
  return { glow: capsInWater(environment, ground, place, way, climb), hidden: oneMinus(open), far };
}

/** Sky with the trunks, crowns and banks of the maps before it. */
function mirroredWoods(environment: VegetationEnvironment, ground: GroundNodes, place: ShaderNode, level: number, ray: ShaderNode): ShaderNode {
  const { skyHorizon, groundTone } = environment;
  const sky = skyIn(environment, ray);
  const land = groundTone.mul(0.4).add(vec3(...LOOK_VALUES.mirror.tone).mul(0.22)).mul(skyHorizon.add(0.25));
  const met = standingWoods(environment, ground, place, level, ray);
  const [hidden, far] = [met.hidden.toVar(), met.far.toVar()];
  return sky.mul(oneMinus(hidden)).add(land.mul(hidden.sub(far))).add(skyHorizon.mul(far).mul(0.75)).add(met.glow.mul(LOOK_VALUES.glow.mirror));
}

/** A sheet to the horizon whose points lie close together near the shore, where waves are seen as shapes. */
function seaSheet({ size, sea = 0, shore = 0, stream }: ValleyLand, reach: number): BufferGeometry {
  const { across, along } = SHEET;
  const { columns, rows } = sea < SHEET.from ? SHEET.inlet : SHEET.open;
  const half = Math.min(sea / 2 + 40, size / 2 + HILL_REACH);
  const [from, to] = [stream > 0 ? reach / 2 : Math.min(reach / 2, shore + 45), -reach / 2 - HILL_REACH];
  const positions: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row += 1) {
    const z = from + (to - from) * (row / rows) ** along;
    for (let column = 0; column <= columns; column += 1) {
      const side = (column / columns) * 2 - 1;
      positions.push(Math.sign(side) * Math.abs(side) ** across * half, 0, z);
      if (row < rows && column < columns) {
        const at = row * (columns + 1) + column;
        indices.push(at, at + 1, at + columns + 1, at + 1, at + columns + 2, at + columns + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(Float32Array.from(positions, (_, index) => (index % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * A sheet of slow water, clear at its edge and dark where it is deep. Depth comes from the ground map, so no copy of
 * the scene is made. `VegetationEnvironment.setWater` turns it into a black bog with duckweed and mirrored trunks, or into
 * dark ice. With the land of a `sea` it reaches the horizon and carries swell, crests and surf.
 */
export function createWater(environment: VegetationEnvironment, ground: GroundNodes, level: number, reach: number, width: number, sea?: ValleyLand): Mesh {
  const material = new MeshStandardNodeMaterial({ roughness: 0.08, metalness: 0, transparent: true, depthWrite: false });
  material.name = 'valley-water';
  const { noise, water } = environment;
  const place = positionWorld.xz;
  const still = float(level).sub(ground.height(place)).toVar();
  const rolling = (p: ShaderNode): ShaderNode => swellAt(environment, p, still).x.add(breakersAt(environment, p, still).x);
  const rows = sea === undefined ? null : breakersAt(environment, place, still).toVar();
  const waves = rows === null ? null : swellAt(environment, place, still).add(vec2(rows.x, 0)).toVar();
  const depth = waves === null ? still : still.add(waves.x).toVar();
  const away = place.sub(cameraPosition.xz).length().toVar();
  // Bog water has hardly any current.
  const flow = environment.time.mul(0.42).mul(oneMinus(water.murk.mul(0.9)));
  const near = oneMinus(smoothstep(10, 60, away));
  const wave = (p: ShaderNode): ShaderNode =>
    noise(vec2(p.x.mul(1.7), p.y.mul(0.9).sub(flow))).add(noise(vec2(p.x.mul(4.2).add(7), p.y.mul(2.6).sub(flow.mul(1.7)))).mul(0.45));
  const here = wave(place).toVar();
  const step = 0.09;
  const lapping = vec2(here.sub(wave(place.add(vec2(step, 0)))), here.sub(wave(place.add(vec2(0, step))))).mul(0.017 / step).mul(near.mul(0.8).add(0.2)).mul(water.ripples).mul(oneMinus(water.ice.mul(0.94)));
  const slope = waves === null ? lapping : lapping.mul(water.swell.mul(4).add(1)).add(vec2(waves.x.sub(rolling(place.add(vec2(0.4, 0)))), waves.x.sub(rolling(place.add(vec2(0, 0.4))))).div(0.4));
  const tone = (value: string): ShaderNode => uniform(new Color(value));
  const shallow = mix(tone(sea === undefined ? TONES.shallow : TONES.seaShallow), tone(TONES.peatShallow), water.murk);
  const deep = mix(tone(sea === undefined ? TONES.deep : TONES.seaDeep), tone(TONES.peatDeep), water.murk);
  // Light comes through the thin tops of waves.
  const body = mix(shallow, deep, smoothstep(0.02, sea === undefined ? 0.34 : 1.6, depth).mul(waves === null ? float(1) : oneMinus(smoothstep(0.35, 0.95, waves.y).mul(water.swell.clamp()).mul(0.7))));
  // Dark ice with snow on it, and the thin rime of streams in winter where there is none.
  const frozen = Fn(() => {
    const seen = vec4(0).toVar();
    If(water.ice.greaterThan(0), () => {
      seen.assign(darkIce(environment, place, away, still));
    });
    return seen;
  })().toVar();
  const snowed = frozen.w.mul(water.ice).toVar();
  const foam = waves === null || rows === null ? float(0) : foamAt(environment, place, depth, waves.y, away).max(rows.y).toVar();
  const ice = smoothstep(0.55, 0.9, environment.snow).mul(oneMinus(water.ice)).mul(smoothstep(0.3, 0.55, here.mul(0.35).add(oneMinus(smoothstep(0, 0.5, depth)).mul(0.4)).add(0.15)));
  // Duckweed drifts into wide rafts whose rims break up into single plants.
  const speck = noise(place.mul(38)).mul(0.55).add(noise(place.mul(97).add(3.7)).mul(0.45)).toVar();
  const drawn = place.add(DRIFT_ORIGIN).add(vec2(noise(place.mul(0.21)), noise(place.mul(0.21).add(17))).mul(5)).toVar();
  const raft = noise(drawn.mul(vec2(0.085, 0.19))).mul(0.46).add(noise(drawn.mul(vec2(0.36, 0.85)).add(5.3)).mul(0.34)).add(noise(place.mul(vec2(1.5, 2.6))).mul(0.17)).add(noise(place.mul(7.7)).mul(0.13)).add(speck.mul(0.1)).add(oneMinus(smoothstep(0, 0.4, depth)).mul(0.06));
  const cut = mix(float(0.86), float(0.36), water.duckweed);
  const weed = smoothstep(cut, cut.add(0.05), raft).mul(smoothstep(0, 0.02, water.duckweed)).toVar();
  const weedTone = mix(tone(TONES.weedShade), tone(TONES.weed), mix(float(0.5), speck, near).mul(0.7).add(noise(place.mul(1.3)).mul(0.6)).sub(0.12).clamp());
  const open = mix(mix(body, vec3(0.42, 0.52, 0.6).mul(here.mul(0.3).add(0.7)), ice.mul(0.85)), weedTone, weed);
  const sheet = mix(mix(open, frozen.xyz, water.ice), environment.snowColor.mul(here.mul(0.25).add(noise(place.mul(vec2(0.35, 0.9))).mul(0.35)).add(0.62)), snowed);
  material.colorNode = mix(sheet, tone(TONES.foam), foam);
  const normal = normalize(vec3(slope.x, 1, slope.y)).toVar();
  const towards = positionWorld.sub(cameraPosition).normalize().toVar();
  const facing = towards.dot(normal).negate().clamp();
  const rim = pow(oneMinus(facing), 4.2).mul(0.92).add(0.035).mul(oneMinus(ice.mul(0.8))).mul(water.mirror).clamp().toVar();
  const seen = towards.add(normal.mul(facing.mul(2))).toVar();
  const beyond = place.add(seen.xz.div(length(seen.xz).max(0.001)).mul(OPEN_METRES));
  const openAhead = sea === undefined ? smoothstep(-1.1, 0.35, float(level).sub(ground.height(beyond))) : float(1);
  const image = Fn(() => {
    const picture = mirrored(environment, seen, openAhead).toVar();
    If(water.woods.greaterThan(0), () => {
      picture.assign(mix(picture, mirroredWoods(environment, ground, place, level, seen), water.woods));
    });
    return picture;
  })();
  // Under a cavern's bank the water is dark.
  const banked = mix(float(1), smoothstep(0.03, 0.34, depth), environment.glowMap.lit);
  material.emissiveNode = image.mul(banked).mul(MURK).mul(rim).mul(oneMinus(weed)).mul(oneMinus(snowed)).mul(oneMinus(foam)).add(environment.skyHorizon.mul(foam).mul(0.45));
  // Its bed shows through at the edge, so there is no line where it begins.
  const clear = mix(float(0.3), float(0.97), smoothstep(0.02, mix(float(0.42), float(0.22), water.murk), depth));
  material.opacityNode = smoothstep(0, 0.07, depth).mul(mix(clear.add(rim), float(0.95), max(ice, weed)).max(water.ice).max(foam)).clamp();
  material.roughnessNode = mix(mix(sea === undefined ? float(0.15) : mix(float(0.34), float(0.15), water.ice), float(0.4), ice), float(0.95), max(max(weed, foam), snowed));
  material.normalNode = transformNormalToView(normalize(normal.add(vec3(speck.sub(0.5), 0, noise(place.mul(38).add(9)).sub(0.5)).mul(weed).mul(0.4))));
  // Light scatters in murky water, and shadows on it are soft.
  material.receivedShadowNode = ((shadow: ShaderNode): ShaderNode => mix(shadow, float(1), water.murk.mul(0.65))) as never;
  environment.features.shade(material, () => undefined);
  if (waves !== null) {
    material.positionNode = positionLocal.add(vec3(0, waves.x, 0));
  }
  const mesh = new Mesh(sea === undefined ? new PlaneGeometry(width, reach).rotateX(-Math.PI / 2) : seaSheet(sea, reach), material);
  mesh.name = 'valley-water';
  mesh.position.y = level;
  mesh.frustumCulled = sea === undefined;
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  return mesh;
}
