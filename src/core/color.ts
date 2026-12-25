import { clamp, lerp } from './math';

const toLinear = (c: number): number => (c < 0.04045 ? c * 0.0773993808 : (c * 0.9478672986 + 0.0521327014) ** 2.4);
const toDisplay = (c: number): number => (c < 0.0031308 ? c * 12.92 : 1.055 * c ** 0.41666 - 0.055);

/** A colour in linear light, with the few operations plant code uses. */
export class Rgb {
  public constructor(
    public r = 0,
    public g = 0,
    public b = 0
  ) {}

  /** From `#rrggbb` as a designer writes it. */
  public static hex(value: string): Rgb {
    const bits = Number.parseInt(value.slice(1), 16);
    return new Rgb(
      toLinear(((bits >> 16) & 255) / 255),
      toLinear(((bits >> 8) & 255) / 255),
      toLinear((bits & 255) / 255)
    );
  }

  public clone(): Rgb {
    return new Rgb(this.r, this.g, this.b);
  }

  public copy({ r, g, b }: Rgb): this {
    this.r = r;
    this.g = g;
    this.b = b;
    return this;
  }

  public lerp({ r, g, b }: Rgb, share: number): this {
    this.r = lerp(this.r, r, share);
    this.g = lerp(this.g, g, share);
    this.b = lerp(this.b, b, share);
    return this;
  }

  public multiplyScalar(factor: number): this {
    this.r *= factor;
    this.g *= factor;
    this.b *= factor;
    return this;
  }

  public toHex(): string {
    const byte = (c: number): string =>
      Math.round(clamp(toDisplay(clamp(c))) * 255).toString(16).padStart(2, '0');
    return `#${byte(this.r)}${byte(this.g)}${byte(this.b)}`;
  }
}

export const hexColor = (value: string): Rgb => Rgb.hex(value);
