import { LightingModel, MeshStandardNodeMaterial, type PhysicalLightingModel } from 'three/webgpu';
import { diffuseColor, float, normalView, positionViewDirection, pow, type ShaderNode } from './tsl';

export interface LeafLightNodes {
  /** How far light wraps past the edge of the shape, 0..1. */
  readonly wrap: ShaderNode;
  /** Sun let through, as a colour multiple. */
  readonly transmission: ShaderNode;
  /** Share of the sky that reaches this point. */
  readonly sky: ShaderNode;
  /** Share of the sun that baked shade leaves; the shadow map does the rest. */
  readonly sun: ShaderNode;
  /** Strength of the waxy highlight. */
  readonly gloss: ShaderNode;
}

const INV_PI = 1 / Math.PI;

/**
 * Light on leaves and blades: wrapped diffuse, sun through the leaf, and a soft
 * highlight. Each kind of occlusion is applied exactly once, here. Trees, plants
 * and grass use the same model, so none of them stands out from the others.
 */
class LeafLightingModel extends LightingModel {
  public constructor(private readonly nodes: LeafLightNodes) {
    super();
  }

  public direct({ lightDirection, lightColor, reflectedLight }: ShaderNode): void {
    const { wrap, transmission, sun, gloss } = this.nodes;
    const facing = normalView.dot(lightDirection);
    const wrapped = facing.add(wrap).div(wrap.add(1)).clamp();
    const lit = wrapped.mul(wrapped.mul(0.35).add(0.65));
    const against = positionViewDirection.negate().dot(lightDirection).clamp();
    const through = pow(against, 3.5).mul(1.6).add(facing.negate().clamp().mul(0.35)).mul(transmission);
    reflectedLight.directDiffuse.addAssign(diffuseColor.rgb.mul(lightColor).mul(lit.add(through)).mul(sun).mul(INV_PI));
    const half = lightDirection.add(positionViewDirection).normalize();
    const shine = pow(normalView.dot(half).clamp(), 22).mul(facing.clamp()).mul(gloss).mul(sun);
    reflectedLight.directSpecular.addAssign(lightColor.mul(shine).mul(INV_PI));
  }

  public indirect(builder: ShaderNode): void {
    const { irradiance, iblIrradiance, ambientOcclusion, reflectedLight } = builder.context;
    const sky = iblIrradiance === undefined ? irradiance : irradiance.add(iblIrradiance);
    reflectedLight.indirectDiffuse.addAssign(
      diffuseColor.rgb.mul(sky).mul(this.nodes.sky).mul(ambientOcclusion ?? float(1)).mul(INV_PI)
    );
  }
}

export class FoliageMaterial extends MeshStandardNodeMaterial {
  public leafLight: LeafLightNodes = {
    wrap: float(0.4),
    transmission: float(0.6),
    sky: float(1),
    sun: float(1),
    gloss: float(0.2)
  };

  public override setupLightingModel(): PhysicalLightingModel {
    // The renderer only calls what every lighting model has.
    return new LeafLightingModel(this.leafLight) as LightingModel as PhysicalLightingModel;
  }
}
