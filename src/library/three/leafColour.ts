import { Color } from 'three/webgpu';
import type { TreeSpecies } from '../../trees/TreeShape';
import type { VegetationEnvironment } from './environment';
import type { LeafLightNodes } from './FoliageMaterial';
import { float, fract, mix, oneMinus, smoothstep, uniform, vec3, type ShaderNode } from './tsl';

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

export const glossOf = ({ leaf }: TreeSpecies): number => (leaf === 'tropical' ? 0.5 : 0.16);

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

export const leafSnow = (environment: VegetationEnvironment, up: ShaderNode, leafTone: ShaderNode, skyLight: ShaderNode): ShaderNode =>
  snowCover(environment, up, leafTone, 0.45, 0.72).mul(smoothstep(0.3, 0.8, skyLight.add(leafTone.mul(0.3)))).mul(0.82);

interface CrownLook {
  readonly skyLight: ShaderNode;
  readonly leafy: ShaderNode;
  readonly gloss: number;
  /** 1 where no shadow map shades the crown, which then has to do it itself. */
  readonly unshaded: ShaderNode;
}

/** Light in a crown: dim inside, shining through at the rim. */
export function crownLight(environment: VegetationEnvironment, { skyLight, leafy, gloss, unshaded }: CrownLook): LeafLightNodes {
  const sky = mix(float(1), skyLight, environment.occlusion);
  return {
    wrap: environment.wrap,
    transmission: environment.transmission.mul(leafy).mul(vec3(1.15, 1.1, 0.62)),
    sky,
    sun: mix(float(0.55), float(1), smoothstep(0.1, 0.55, sky)).mul(mix(float(1), smoothstep(0.15, 0.95, skyLight).mul(0.72).add(0.2), unshaded)),
    gloss: float(gloss)
  };
}
