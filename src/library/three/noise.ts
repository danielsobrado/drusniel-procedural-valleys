import { cos, float, floor, Fn, fract, int, mix, sin, uint, vec2, type ShaderNode } from './tsl';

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
