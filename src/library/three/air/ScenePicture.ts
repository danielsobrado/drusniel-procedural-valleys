import { DepthTexture, HalfFloatType, RenderPipeline, RenderTarget, Vector2, type DirectionalLight, type Object3D, type PerspectiveCamera, type Scene, type WebGPURenderer } from 'three/webgpu';
import { SunShafts, withShafts } from './SunShafts';
import { isPlainStyle, StyleGrade, type PictureStyle } from './pictureStyle';
import type { VegetationEnvironment } from '../environment';

/**
 * The scene drawn into a picture of its own, which sun rays and a style are then laid over.
 * The renderer makes such a picture anyway to turn light into colours, so this
 * takes its place and does not come on top.
 */
export class ScenePicture {
  public readonly shafts: SunShafts;
  private readonly target: RenderTarget;
  private readonly output: RenderPipeline;
  /** The same with a style, made when one is first asked for. */
  private styled: RenderPipeline | null = null;
  private readonly grade = new StyleGrade();
  private plain = true;
  private readonly size = new Vector2();

  public constructor(
    private readonly renderer: WebGPURenderer,
    environment: VegetationEnvironment,
    sun: DirectionalLight
  ) {
    this.target = new RenderTarget(1, 1, { type: HalfFloatType, samples: renderer.samples, depthTexture: new DepthTexture(1, 1) });
    this.target.texture.name = 'scene-picture';
    this.shafts = new SunShafts(environment, { picture: this.target.texture, depth: this.target.depthTexture as DepthTexture, sun });
    this.output = new RenderPipeline(renderer, withShafts(this.target.texture, this.shafts));
  }

  /** Lay a style over the picture. The plain one leaves the extra shader out. */
  public setStyle(style: PictureStyle): void {
    this.plain = isPlainStyle(style);
    this.grade.configure(style);
    if (!this.plain) {
      this.styled ??= new RenderPipeline(this.renderer, this.grade.apply(withShafts(this.target.texture, this.shafts)));
    }
  }

  public draw(scene: Scene, camera: PerspectiveCamera): void {
    const { renderer, target } = this;
    renderer.getDrawingBufferSize(this.size);
    target.setSize(this.size.x, this.size.y);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    this.shafts.update(renderer, camera, this.size.x, this.size.y);
    (this.plain || this.styled === null ? this.output : this.styled).render();
  }

  /** Make the shaders of an object as this picture needs them. */
  public async compile(object: Object3D, camera: PerspectiveCamera, scene: Scene): Promise<void> {
    this.renderer.setRenderTarget(this.target);
    // The renderer notes the target before it first waits.
    const made = this.renderer.compileAsync(object, camera, scene);
    this.renderer.setRenderTarget(null);
    await made;
  }

  public dispose(): void {
    this.shafts.dispose();
    this.output.dispose();
    this.styled?.dispose();
    this.target.dispose();
  }
}
