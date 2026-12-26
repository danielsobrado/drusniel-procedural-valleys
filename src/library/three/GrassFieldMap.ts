import { LinearFilter, NoBlending, NoColorSpace, NodeMaterial, QuadMesh, RenderTarget, Vector2, type WebGPURenderer } from 'three/webgpu';
import type { GrassField } from './bladeMaterial';
import { texture, uniform, uv, vec4, type ShaderNode } from './tsl';

/** Metres between two texels at most; the finest octave of the tufts is 0.55 m wide. */
const TEXEL_METRES = 0.11;
const MOST_TEXELS = 2048;
/** Metres the viewer may walk before the map is drawn again round them. */
const SLACK = 14;

/**
 * What the ground says about the grass, drawn once for a square round the viewer.
 * Every blade asks the same questions at each of its vertices, so one look-up
 * takes the place of six noises there.
 */
export class GrassFieldMap {
  private readonly target: RenderTarget;
  private readonly quad: QuadMesh;
  private readonly corner = uniform(new Vector2());
  private readonly side = uniform(1);
  private drawn = '';
  private middle: readonly [number, number] = [Infinity, 0];

  /** `field` is drawn into the map; `at` gives it back. */
  public constructor(
    private readonly renderer: WebGPURenderer,
    field: (place: ShaderNode) => GrassField
  ) {
    this.target = new RenderTarget(4, 4, { depthBuffer: false, colorSpace: NoColorSpace, minFilter: LinearFilter, magFilter: LinearFilter });
    this.target.texture.name = 'grass-field';
    const material = new NodeMaterial();
    const { occupancy, lean, swell, patch } = field(this.corner.add(uv().mul(this.side)));
    material.fragmentNode = vec4(occupancy, lean, swell, patch);
    Object.assign(material, { name: 'grass-field', blending: NoBlending, depthTest: false, depthWrite: false });
    this.quad = new QuadMesh(material);
  }

  public at(place: ShaderNode): GrassField {
    const sample = texture(this.target.texture, place.sub(this.corner).div(this.side)).toVar();
    return { occupancy: sample.x, lean: sample.y, swell: sample.z, patch: sample.w };
  }

  /** Draw the map again if the viewer has left its middle or `key`, which stands for the settings, has changed. */
  public update(x: number, z: number, reach: number, key: string): void {
    const wanted = `${reach}:${key}`;
    if (wanted === this.drawn && Math.max(Math.abs(x - this.middle[0]), Math.abs(z - this.middle[1])) < SLACK) {
      return;
    }
    const side = 2 * (reach + SLACK + 5);
    const texels = Math.min(MOST_TEXELS, Math.ceil(side / TEXEL_METRES));
    const step = side / texels;
    // Texels stay on the same places, or the grass would stir each time the map moves.
    this.middle = [Math.round(x / step) * step, Math.round(z / step) * step];
    this.drawn = wanted;
    this.side.value = side;
    this.corner.value.set(this.middle[0] - side / 2, this.middle[1] - side / 2);
    this.target.setSize(texels, texels);
    const before = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.target);
    this.quad.render(this.renderer);
    this.renderer.setRenderTarget(before);
  }

  public dispose(): void {
    this.target.dispose();
    (this.quad.material as NodeMaterial).dispose();
  }
}
