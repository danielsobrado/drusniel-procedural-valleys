import { Color } from 'three/webgpu';
import type { TreeSpecies } from '../../trees/TreeShape';
import type { VegetationEnvironment } from './environment';
import type { LeafLightExtras, LeafLightNodes } from './FoliageMaterial';
import { crownTone, colourPatches, wetLeaf } from './looks/tone';
import { LOOK_VALUES } from './looks/values';
import { float, fract, mix, oneMinus, positionWorld, smoothstep, uniform, vec3, type ShaderNode } from './tsl';

/** Colours of a species. Meshes and billboards share them, so both change together. */
export interface LeafPalette {
  readonly shade: ShaderNode;
  readonly light: ShaderNode;
  readonly bark: ShaderNode;
  /** The two autumn colours, or null for evergreens. */
  readonly autumn: readonly [ShaderNode, ShaderNode] | null;
}

/** What a mesh or a billboard knows about a leaf. All are shares. */
export interface LeafTraits {
  readonly skyLight: ShaderNode;
  /** Tone of the leaf in the picture of its spray. */
  readonly leafTone: ShaderNode;
  readonly age: ShaderNode;
  /** Tint of the whole tree. */
  readonly own: ShaderNode;
}

/** Twigs inside a spray, against the bark of the trunk. */
export const TWIG_TONE = 0.42;

const tint = (value: string): ShaderNode => uniform(new Color(value));

export const MOSS = vec3(...new Color('#4d6428').toArray());

export function leafPalette({ palette: { shade, light, bark, autumn } }: TreeSpecies): LeafPalette {
  return { shade: tint(shade), light: tint(light), bark: tint(bark), autumn: autumn === undefined ? null : [tint(autumn[0]), tint(autumn[1])] };
}

export const leafKindOf = ({ group }: TreeSpecies): LeafKind => (group === 'conifer' ? 'needle' : 'leaf');

export const glossOf = ({ leaf }: TreeSpecies): number => (leaf === 'tropical' ? 0.2 : 0.12);

/** Leaf colour for the season, before the leaf's own light and dark. */
export function leafColour({ shade, light, autumn }: LeafPalette, environment: VegetationEnvironment, { skyLight, leafTone, age, own }: LeafTraits): ShaderNode {
  // Young leaves at the outside are lighter; each leaf, spray and tree differs a little.
  const value = skyLight.mul(0.62).add(leafTone.mul(0.34)).add(age.mul(0.2)).add(own.sub(0.5).mul(0.24)).sub(0.12).clamp();
  let leaf = mix(shade, light, value);
  leaf = leaf.mul(mix(vec3(0.93, 1.02, 1.05), vec3(1.09, 1, 0.86), leafTone.mul(0.5).add(own.mul(0.5))));
  leaf = mix(leaf, light.mul(vec3(1.08, 1.12, 0.72)), environment.spring.mul(0.35));
  if (autumn === null) {
    return leaf;
  }
  const turned = mix(autumn[0], autumn[1], value.mul(0.7).add(age.mul(0.4)).clamp());
  const when = own.mul(0.5).add(age.mul(0.2)).add(oneMinus(skyLight).mul(0.25));
  return mix(leaf, turned, smoothstep(when, when.add(0.4), environment.autumn.mul(1.35)));
}

/** Whether a leaf still hangs; each falls at its own moment. */
export const leafHolds = (environment: VegetationEnvironment, age: ShaderNode): ShaderNode =>
  fract(age.mul(7.13)).mul(0.96).add(0.03).greaterThan(environment.bare);

/** Snow on what faces the sky, breaking up at its edge. */
export function snowCover(environment: VegetationEnvironment, up: ShaderNode, detail: ShaderNode, softness = 0.35, reach = 1.25): ShaderNode {
  const line = oneMinus(environment.snow.mul(reach));
  return smoothstep(line, line.add(softness), up.mul(0.5).add(0.5).mul(0.8).add(detail.mul(0.3))).mul(smoothstep(0, 0.08, environment.snow));
}

/** Snow lies in loads on whole boughs; a leaf's own tone only frays their edges. */
export const leafSnow = (environment: VegetationEnvironment, up: ShaderNode, leafTone: ShaderNode, skyLight: ShaderNode): ShaderNode =>
  snowCover(environment, up, environment.noise(positionWorld.xz.mul(1.3).add(positionWorld.y.mul(1.9))).mul(1.5).sub(0.3).add(leafTone.mul(0.3)), 0.16, 0.5).mul(smoothstep(0.3, 0.8, skyLight.add(leafTone.mul(0.3)))).mul(0.82);

/** Colour that features lay over a leaf; `height` is its share of the crown. */
export function gradeLeaf(environment: VegetationEnvironment, color: ShaderNode, height: ShaderNode, skyLight: ShaderNode): ShaderNode {
  const { features } = environment;
  let graded = color;
  if (features.has('crownTone')) {
    graded = crownTone(graded, height, skyLight);
  }
  if (features.has('colourPatches')) {
    graded = colourPatches(environment, graded);
  }
  return features.has('leafSheen') ? wetLeaf(environment, graded) : graded;
}

export type LeafKind = 'leaf' | 'needle' | 'plant';

/** The parts of the leaf light that features switch on. `outer` is 1 at the outside of a crown. */
export function lightExtras(environment: VegetationEnvironment, kind: LeafKind, outer: ShaderNode, leafy: ShaderNode): LeafLightExtras {
  const { features } = environment;
  const { leaf, needle, young, dry, wet, needleShare } = LOOK_VALUES.leafThickness;
  // Fresh leaves let more light through, dry and wet ones less.
  const season = mix(float(1), float(young), environment.spring).mul(mix(float(1), float(dry), environment.autumn)).mul(mix(float(1), float(wet), environment.wet));
  return {
    ...(features.has('softTurn') && { softTurn: true }),
    ...(features.has('leafThickness') && { thickness: { depth: kind === 'needle' ? needle : leaf, share: season.mul(kind === 'needle' ? needleShare : 1) } }),
    ...(features.has('rimGlow') && { rim: outer.mul(leafy).mul(LOOK_VALUES.rimGlow.strength * LOOK_VALUES.rimGlow.gain) }),
    ...(features.has('skyFill') && { skyFill: { ground: environment.groundTone } }),
    ...(features.has('leafSheen') && { sheen: environment.wet.mul(LOOK_VALUES.leafSheen.wet).add(kind === 'needle' ? LOOK_VALUES.leafSheen.needle : 0).mul(leafy).mul(4) })
  };
}

interface CrownLook {
  readonly kind: LeafKind;
  readonly skyLight: ShaderNode;
  readonly leafy: ShaderNode;
  readonly gloss: number;
  /** 1 where no shadow map shades the crown, which then has to do it itself. */
  readonly unshaded: ShaderNode;
}

/** Light in a crown: dim inside, shining through at the rim. */
export function crownLight(environment: VegetationEnvironment, { kind, skyLight, leafy, gloss, unshaded }: CrownLook): LeafLightNodes {
  const sky = mix(float(1), skyLight, environment.occlusion);
  return {
    wrap: environment.wrap,
    transmission: environment.transmission.mul(leafy).mul(vec3(1.15, 1.1, 0.62)),
    sky,
    sun: mix(float(0.55), float(1), smoothstep(0.1, 0.55, sky)).mul(mix(float(1), smoothstep(0.15, 0.95, skyLight).mul(0.72).add(0.2), unshaded)),
    gloss: float(gloss),
    extra: lightExtras(environment, kind, smoothstep(0.2, 0.8, skyLight), leafy)
  };
}
