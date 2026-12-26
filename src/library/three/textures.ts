import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
  type Texture
} from 'three/webgpu';
import { BARK_PICTURE, createProceduralBarkPixels } from '../../surfaces/bark';
import { createGroundPixels } from '../../surfaces/ground';
import { createLitterPixels } from '../../surfaces/litter';
import { createLeafPixels, FINE_PICTURE, type LeafKind } from '../../surfaces/leaves';

function pixels(data: Uint8Array, size: number, name: string): DataTexture {
  const texture = new DataTexture(data as Uint8Array<ArrayBuffer>, size, size, RGBAFormat, UnsignedByteType);
  texture.name = name;
  texture.colorSpace = NoColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** Textures drawn on first use and shared by every tree that needs them. */
export class SurfaceTextures {
  private readonly made = new Map<string, Texture>();

  public constructor(private readonly size: 128 | 256 | 512 = 256) {}

  public leaves(kind: LeafKind): Texture {
    return this.keep(`leaves-${kind}`, (name) => {
      const { levels, size } = createLeafPixels(kind, this.size * (FINE_PICTURE[kind] ?? 1));
      const texture = pixels(levels[0], size, name);
      texture.mipmaps = levels.map((data, level) => ({
        data: data as Uint8Array<ArrayBuffer>,
        width: size >> level,
        height: size >> level
      }));
      texture.generateMipmaps = false;
      return texture;
    });
  }

  public bark(profile: string): { readonly albedo: Texture; readonly normal: Texture } {
    const make = (part: 'albedoHeight' | 'normalRoughness') => (name: string): Texture => {
      const bark = createProceduralBarkPixels({ profile, resolution: Math.min(256, this.size) * (BARK_PICTURE[profile]?.fine ?? 1) });
      const texture = pixels(bark[part], bark.resolution, name);
      texture.wrapS = RepeatWrapping;
      texture.wrapT = RepeatWrapping;
      texture.generateMipmaps = true;
      return texture;
    };
    return {
      albedo: this.keep(`bark-${profile}`, make('albedoHeight')),
      normal: this.keep(`bark-${profile}-normal`, make('normalRoughness'))
    };
  }

  /** Litter and pebbles; see `GroundPixels`. */
  public ground(): Texture {
    return this.keep('ground', (name) => {
      const { data, size } = createGroundPixels();
      const texture = pixels(data, size, name);
      Object.assign(texture, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true });
      return texture;
    });
  }

  /** Fallen leaves on the ground: colour and order, and slope and shade. */
  public litter(): { readonly albedo: Texture; readonly form: Texture } {
    let drawn: ReturnType<typeof createLitterPixels> | null = null;
    const make = (part: 'albedoOrder' | 'slopeShade') => (name: string): Texture => {
      drawn ??= createLitterPixels(this.size * 4);
      const made = pixels(drawn[part], drawn.size, name);
      return Object.assign(made, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true });
    };
    return { albedo: this.keep('litter', make('albedoOrder')), form: this.keep('litter-form', make('slopeShade')) };
  }

  public dispose(): void {
    this.made.forEach((texture) => texture.dispose());
    this.made.clear();
  }

  private keep(name: string, make: (name: string) => Texture): Texture {
    const known = this.made.get(name);
    if (known !== undefined) {
      return known;
    }
    const texture = make(name);
    this.made.set(name, texture);
    return texture;
  }
}
