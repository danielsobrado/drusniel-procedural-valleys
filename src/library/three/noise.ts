import { DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RedFormat, RepeatWrapping, type Texture } from 'three/webgpu';
import { periodicNoise } from '../../core/noise';
import { cos, float, floor, Fn, fract, int, mix, sin, texture, uint, vec2, type ShaderNode } from './tsl';

function latticeTurn(x: ShaderNode, z: ShaderNode): ShaderNode {
  const first = uint(int(x)).mul(uint(0x9e3779b1)).bitXor(uint(int(z)).mul(uint(0x85ebca77))).toVar();
  const second = first.bitXor(first.shiftRight(uint(15))).mul(uint(0xc2b2ae3d)).toVar();
  return float(second.bitXor(second.shiftRight(uint(13))).bitAnd(uint(0xffff))).div(65536);
}

/** `gradientNoise` of core/noise.ts for the graphics card; the two must agree. */
export const noiseNode = Fn(([point]: ShaderNode[]) => {
  const cell = floor(point).toVar();
  const local = fract(point).toVar();
  const fade = local.mul(local).mul(float(3).sub(local.mul(2)));
  const corner = (x: number, z: number): ShaderNode => {
    const angle = latticeTurn(cell.x.add(x), cell.y.add(z)).mul(Math.PI * 2);
    const delta = local.sub(vec2(x, z));
    return cos(angle).mul(delta.x).add(sin(angle).mul(delta.y));
  };
  return mix(mix(corner(0, 0), corner(1, 0), fade.x), mix(corner(0, 1), corner(1, 1), fade.x), fade.y).add(0.5);
}).setLayout({ name: 'valleyNoise', type: 'float', inputs: [{ name: 'point', type: 'vec2' }] });

/** Cells of noise along one side of the picture before it repeats, and pixels of a cell. */
const PICTURE_CELLS = 128;
const PICTURE_TEXELS = 8;

let picture: Texture | null = null;

/** Noise drawn once and shared by every material; nothing is loaded for it. */
function noisePicture(): Texture {
  if (picture === null) {
    const side = PICTURE_CELLS * PICTURE_TEXELS;
    const data = Uint16Array.from(periodicNoise(PICTURE_CELLS, PICTURE_TEXELS), (value) => DataUtils.toHalfFloat(value));
    picture = new DataTexture(data, side, side, RedFormat, HalfFloatType);
    Object.assign(picture, {
      name: 'valley-noise',
      wrapS: RepeatWrapping,
      wrapT: RepeatWrapping,
      magFilter: LinearFilter,
      minFilter: LinearMipmapLinearFilter,
      generateMipmaps: true,
      anisotropy: 4,
      colorSpace: NoColorSpace,
      needsUpdate: true
    });
  }
  return picture;
}

/**
 * The same noise read from a picture: one look-up in place of four hashes and
 * eight sines and cosines. It repeats after 128 cells and does not match
 * `gradientNoise`, so it is for decoration, not for places both machines share.
 */
export const pictureNoiseNode = (point: ShaderNode): ShaderNode => texture(noisePicture(), point.div(PICTURE_CELLS)).r;

/** The same at its full detail, for places that jump from pixel to pixel. */
export const smoothNoiseNode = (point: ShaderNode): ShaderNode => texture(noisePicture(), point.div(PICTURE_CELLS)).level(0).r;
