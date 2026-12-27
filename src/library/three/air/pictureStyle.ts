import { Color, Vector3 } from 'three/webgpu';
import { styles } from '../../../config/lab.generated.json';
import { dot, exp, float, floor, Fn, fract, log, max, mix, oneMinus, pow, smoothstep, uniform, vec3, vec4, type ShaderNode } from '../tsl';

/** A few numbers laid over the finished picture and its haze. */
export interface PictureStyle {
  readonly saturation: number;
  readonly contrast: number;
  /** Hues that dark and bright parts lean to, as `#rrggbb`, and how far. */
  readonly shadow: string;
  readonly light: string;
  readonly tint: number;
  /** Soft bands of light, 0 for none. */
  readonly steps: number;
  /** Light the lens leaves in the darkest parts, in the hue of `shadow`; none when left out. */
  readonly lift?: number;
  /** Factor for the density of your fog. The picture cannot apply it, as haze belongs to the scene. */
  readonly haze: number;
}

/** The styles of the Lab, by the names scenes give in `style`. */
export const PICTURE_STYLES: Readonly<Record<string, PictureStyle>> = styles;

export function findStyle(id: string): PictureStyle {
  const found = PICTURE_STYLES[id];
  if (found === undefined) {
    throw new Error(`There is no picture style called "${id}".`);
  }
  return found;
}

/** Whether a style leaves every pixel alone. */
export const isPlainStyle = ({ saturation, contrast, tint, steps, lift = 0 }: PictureStyle): boolean => saturation === 1 && contrast === 1 && tint === 0 && steps === 0 && lift === 0;

const LUMA = [0.2126, 0.7152, 0.0722] as const;
/** Linear light that contrast turns about. */
const PIVOT = 0.18;
/** Share of a band that eases into the next. */
const EASE = 0.55;
/** Doublings of light that share the bands, counted down from white. */
const STOPS = 7;

/** A hue at the brightness of white, so that a tint moves colour and not light. */
function hueOf(value: string, target: Vector3): void {
  const { r, g, b } = new Color(value);
  target.set(r, g, b).divideScalar(Math.max(1e-3, r * LUMA[0] + g * LUMA[1] + b * LUMA[2]));
}

/** Changes a picture in linear light, before tone mapping. */
export class StyleGrade {
  private readonly saturation = uniform(1);
  private readonly contrast = uniform(1);
  private readonly shadow = uniform(new Vector3(1, 1, 1));
  private readonly light = uniform(new Vector3(1, 1, 1));
  private readonly tint = uniform(0);
  private readonly steps = uniform(0);
  private readonly lift = uniform(0);

  public configure({ saturation, contrast, shadow, light, tint, steps, lift = 0 }: PictureStyle): void {
    this.saturation.value = saturation;
    this.contrast.value = contrast;
    hueOf(shadow, this.shadow.value);
    hueOf(light, this.light.value);
    this.tint.value = tint;
    this.steps.value = steps;
    this.lift.value = lift;
  }

  /** A node for the picture as this style shows it, such as one from `withShafts`. */
  public apply(picture: ShaderNode): ShaderNode {
    const { saturation, contrast, shadow, light, tint, steps, lift } = this;
    return Fn(() => {
      const seen = max(picture.rgb, vec3(0)).toVar();
      const luma = max(dot(seen, vec3(...LUMA)), 1e-4).toVar();
      const bands = max(steps, 1);
      const place = log(luma).div(Math.LN2).add(STOPS).div(STOPS).mul(bands).toVar();
      const banded = floor(place).add(smoothstep(0.5 - EASE / 2, 0.5 + EASE / 2, fract(place))).div(bands).mul(STOPS).sub(STOPS).mul(Math.LN2);
      const lit = mix(luma, exp(banded), smoothstep(0, 1, steps)).toVar();
      const graded = pow(lit.div(PIVOT), contrast).mul(PIVOT);
      const hue = mix(vec3(1), mix(shadow, light, smoothstep(0.02, 0.6, lit)), tint);
      const color = mix(vec3(luma), seen, saturation).max(0).div(luma);
      return vec4(color.mul(hue).mul(graded).mul(oneMinus(lift)).add(shadow.mul(lift)), float(1));
    })();
  }
}
