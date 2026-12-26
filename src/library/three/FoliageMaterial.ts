import { LightingModel, MeshStandardNodeMaterial, type PhysicalLightingModel } from 'three/webgpu';
import { LOOK_VALUES } from './looks/values';
import { diffuseColor, exp, float, max, mix, normalView, normalWorld, oneMinus, positionViewDirection, pow, vec3, type ShaderNode } from './tsl';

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
  /** Parts that features add; what is missing is not compiled in. */
  readonly extra?: LeafLightExtras;
}

export interface LeafLightExtras {
  /** Half-Lambert wrap in place of the plain one. */
  readonly softTurn?: boolean;
  /** Depth of leaf the sun has to cross, and its share for this kind of leaf. */
  readonly thickness?: { readonly depth: number; readonly share: ShaderNode };
  /** Strength of the light that grazes the rim of a crown against the sun. */
  readonly rim?: ShaderNode;
  /** Sky from above, and light the ground throws up, as its colour. */
  readonly skyFill?: { readonly ground: ShaderNode };
  /** Highlight of wet leaves and needles. */
  readonly sheen?: ShaderNode;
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
    const { sun, gloss, extra } = this.nodes;
    const facing = normalView.dot(lightDirection).toVar();
    const against = positionViewDirection.negate().dot(lightDirection).clamp().toVar();
    const lit = this.surface(facing);
    const through = this.through(facing, against);
    reflectedLight.directDiffuse.addAssign(diffuseColor.rgb.mul(lightColor).mul(lit.add(through)).mul(sun).mul(INV_PI));
    const half = lightDirection.add(positionViewDirection).normalize();
    // Waxy leaves mirror little of what falls on them head-on and much of what grazes them.
    const glancing = pow(oneMinus(positionViewDirection.dot(half).clamp()), 5).mul(0.75).add(0.25);
    const shine = pow(normalView.dot(half).clamp(), 22).mul(facing.clamp()).mul(glancing).mul(gloss).mul(sun);
    reflectedLight.directSpecular.addAssign(lightColor.mul(shine).mul(INV_PI));
    if (extra?.rim !== undefined) {
      const grazing = oneMinus(normalView.dot(positionViewDirection).abs().clamp());
      const glow = pow(grazing, 1.8).mul(pow(against, 1.5)).mul(extra.rim);
      reflectedLight.directDiffuse.addAssign(diffuseColor.rgb.mul(lightColor).mul(glow).mul(sun).mul(INV_PI));
    }
    if (extra?.sheen !== undefined) {
      const glint = pow(normalView.dot(half).abs().clamp(), 48).mul(extra.sheen).mul(sun);
      reflectedLight.directSpecular.addAssign(lightColor.mul(glint).mul(INV_PI));
    }
  }

  /** Sun on the side of a leaf that faces it, softly past its edge. */
  private surface(facing: ShaderNode): ShaderNode {
    const { wrap, extra } = this.nodes;
    if (extra?.softTurn === true) {
      const { gain } = LOOK_VALUES.softTurn;
      const straight = facing.clamp();
      const half = pow(facing.mul(0.5).add(0.5).clamp(), 1.4);
      return straight.add(max(half.sub(straight), 0).mul(wrap.mul(LOOK_VALUES.softTurn.wrap / 0.45)).mul(gain));
    }
    const wrapped = facing.add(wrap).div(wrap.add(1)).clamp();
    return wrapped.mul(wrapped.mul(0.35).add(0.65));
  }

  /** Sun that comes through a leaf. */
  private through(facing: ShaderNode, against: ShaderNode): ShaderNode {
    const { transmission, sky, extra } = this.nodes;
    if (extra?.thickness === undefined) {
      return pow(against, 3.5).mul(1.6).add(facing.negate().clamp().mul(0.35)).mul(transmission);
    }
    const { depth, share } = extra.thickness;
    // The flatter the sun meets a leaf, the more of it there is to cross.
    const kept = exp(float(-depth * LOOK_VALUES.leafThickness.absorption).div(facing.abs().mul(0.35).add(0.65)));
    const back = facing.negate().clamp();
    return kept.mul(back.mul(0.55).add(pow(against, 1.5).mul(sky).mul(0.65))).mul(share).mul(LOOK_VALUES.leafThickness.gain).mul(transmission);
  }

  public indirect(builder: ShaderNode): void {
    const { irradiance, iblIrradiance, ambientOcclusion, reflectedLight } = builder.context;
    const plain = iblIrradiance === undefined ? irradiance : irradiance.add(iblIrradiance);
    const sky = this.filled(plain);
    reflectedLight.indirectDiffuse.addAssign(
      diffuseColor.rgb.mul(sky).mul(this.nodes.sky).mul(ambientOcclusion ?? float(1)).mul(INV_PI)
    );
  }

  private filled(sky: ShaderNode): ShaderNode {
    const fill = this.nodes.extra?.skyFill;
    if (fill === undefined) {
      return sky;
    }
    const { gradient, core, bounce } = LOOK_VALUES.skyFill;
    const { sky: open } = this.nodes;
    const under = pow(normalWorld.y.negate().clamp(), 1.6).mul(mix(float(0.35), float(1), open));
    return sky
      .mul(normalWorld.y.mul(gradient).add(1))
      .mul(mix(vec3(...core), vec3(1), open))
      .add(sky.mul(fill.ground).mul(under).mul(bounce * 4));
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
