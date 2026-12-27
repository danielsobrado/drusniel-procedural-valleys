import {
  Fn as $Fn,
  If as $If,
  abs as $abs,
  atan as $atan,
  attribute as $attribute,
  cameraPosition as $cameraPosition,
  cameraViewMatrix as $cameraViewMatrix,
  clamp as $clamp,
  color as $color,
  cos as $cos,
  cross as $cross,
  diffuseColor as $diffuseColor,
  dot as $dot,
  exp as $exp,
  float as $float,
  floor as $floor,
  fract as $fract,
  instanceIndex as $instanceIndex,
  length as $length,
  log as $log,
  int as $int,
  max as $max,
  uint as $uint,
  min as $min,
  mix as $mix,
  normalLocal as $normalLocal,
  normalMap as $normalMap,
  normalView as $normalView,
  normalViewGeometry as $normalViewGeometry,
  normalWorldGeometry as $normalWorldGeometry,
  normalize as $normalize,
  oneMinus as $oneMinus,
  positionGeometry as $positionGeometry,
  positionLocal as $positionLocal,
  positionView as $positionView,
  positionViewDirection as $positionViewDirection,
  positionWorld as $positionWorld,
  positionWorldDirection as $positionWorldDirection,
  pow as $pow,
  select as $select,
  sin as $sin,
  smoothstep as $smoothstep,
  sqrt as $sqrt,
  step as $step,
  texture as $texture,
  transformNormalToView as $transformNormalToView,
  uniform as $uniform,
  uniformArray as $uniformArray,
  uv as $uv,
  varying as $varying,
  varyingProperty as $varyingProperty,
  vec2 as $vec2,
  vec3 as $vec3,
  vec4 as $vec4,
  modelWorldMatrix as $modelWorldMatrix,
  fog as $fog,
  densityFogFactor as $densityFogFactor,
  Discard as $Discard,
  fwidth as $fwidth,
  normalGeometry as $normalGeometry,
  screenCoordinate as $screenCoordinate,
  modelWorldMatrixInverse as $modelWorldMatrixInverse,
  bool as $bool,
  sign as $sign,
  dFdx as $dFdx,
  dFdy as $dFdy,
  normalWorld as $normalWorld,
  parallaxDirection as $parallaxDirection,
  frontFacing as $frontFacing,
  getViewPosition as $getViewPosition,
  interleavedGradientNoise as $interleavedGradientNoise,
  Loop as $Loop,
  screenUV as $screenUV
} from 'three/tsl';

/**
 * A node of a shader graph. The published types follow every swizzle and overload
 * of the shading language, which costs far more than it catches in graphs this
 * size, so the graphs here are untyped inside and typed where the library is called.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ShaderNode = any;
type NodeFunction = (...values: ShaderNode[]) => ShaderNode;

export const Fn: NodeFunction = $Fn;
export const If: NodeFunction = $If;
export const abs: NodeFunction = $abs;
export const atan: NodeFunction = $atan;
export const attribute: NodeFunction = $attribute;
export const cameraPosition: ShaderNode = $cameraPosition;
export const cameraViewMatrix: ShaderNode = $cameraViewMatrix;
export const clamp: NodeFunction = $clamp;
export const color: NodeFunction = $color;
export const cos: NodeFunction = $cos;
export const cross: NodeFunction = $cross;
export const diffuseColor: ShaderNode = $diffuseColor;
export const dot: NodeFunction = $dot;
export const exp: NodeFunction = $exp;
export const float: NodeFunction = $float;
export const floor: NodeFunction = $floor;
export const fract: NodeFunction = $fract;
export const instanceIndex: ShaderNode = $instanceIndex;
export const length: NodeFunction = $length;
export const log: NodeFunction = $log;
export const max: NodeFunction = $max;
export const min: NodeFunction = $min;
export const mix: NodeFunction = $mix;
export const normalLocal: ShaderNode = $normalLocal;
export const normalMap: NodeFunction = $normalMap;
export const normalView: ShaderNode = $normalView;
export const normalViewGeometry: ShaderNode = $normalViewGeometry;
export const normalWorldGeometry: ShaderNode = $normalWorldGeometry;
export const normalize: NodeFunction = $normalize;
export const oneMinus: NodeFunction = $oneMinus;
export const positionGeometry: ShaderNode = $positionGeometry;
export const positionLocal: ShaderNode = $positionLocal;
export const positionView: ShaderNode = $positionView;
export const positionViewDirection: ShaderNode = $positionViewDirection;
export const positionWorld: ShaderNode = $positionWorld;
export const positionWorldDirection: ShaderNode = $positionWorldDirection;
export const pow: NodeFunction = $pow;
export const select: NodeFunction = $select;
export const sin: NodeFunction = $sin;
export const smoothstep: NodeFunction = $smoothstep;
export const sqrt: NodeFunction = $sqrt;
export const step: NodeFunction = $step;
export const texture: NodeFunction = $texture;
export const transformNormalToView: NodeFunction = $transformNormalToView;
export const uniform: NodeFunction = $uniform;
export const uniformArray: NodeFunction = $uniformArray;
export const uv: NodeFunction = $uv;
export const varying: NodeFunction = $varying;
export const varyingProperty: NodeFunction = $varyingProperty;
export const vec2: NodeFunction = $vec2;
export const vec3: NodeFunction = $vec3;
export const vec4: NodeFunction = $vec4;
export const modelWorldMatrix: ShaderNode = $modelWorldMatrix;
export const fog: NodeFunction = $fog;
export const densityFogFactor: NodeFunction = $densityFogFactor as NodeFunction;
export const frontFacing: ShaderNode = $frontFacing;
export const int: NodeFunction = $int;
export const uint: NodeFunction = $uint;
export const Discard: NodeFunction = $Discard;
export const fwidth: NodeFunction = $fwidth;
export const normalGeometry: ShaderNode = $normalGeometry;
export const screenCoordinate: ShaderNode = $screenCoordinate;
export const modelWorldMatrixInverse: ShaderNode = $modelWorldMatrixInverse;
export const bool: NodeFunction = $bool;
export const normalWorld: ShaderNode = $normalWorld;
export const parallaxDirection: ShaderNode = $parallaxDirection;
export const dFdx: NodeFunction = $dFdx;
export const dFdy: NodeFunction = $dFdy;
export const sign: NodeFunction = $sign;
export const getViewPosition: NodeFunction = $getViewPosition;
export const interleavedGradientNoise: NodeFunction = $interleavedGradientNoise as NodeFunction;
export const Loop: NodeFunction = $Loop;
export const screenUV: ShaderNode = $screenUV;
