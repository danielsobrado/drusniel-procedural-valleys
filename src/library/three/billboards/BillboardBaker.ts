import {
  Color,
  DoubleSide,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoBlending,
  NoColorSpace,
  NodeMaterial,
  OrthographicCamera,
  QuadMesh,
  RenderTarget,
  Scene,
  Vector3,
  type BufferGeometry,
  type Texture,
  type WebGPURenderer
} from 'three/webgpu';
import { LEAF_ALPHA_TEST } from '../../../surfaces/leaves';
import { MOSS_PICTURE } from '../../../trees/foliageMesh';
import type { TreeSpecies } from '../../../trees/TreeShape';
import type { VegetationEnvironment } from '../environment';
import { leafHolds, TWIG_TONE } from '../leafColour';
import { onPad, padHolds, PAD_BRIGHT } from '../looks/snow';
import type { SurfaceTextures } from '../textures';
import { attribute, bool, Discard, dot, float, Fn, instanceIndex, max, mix, normalGeometry, normalize, positionGeometry, select, texture, uniform, uv, varying, vec2, vec3, vec4, type ShaderNode } from '../tsl';
import { frameAxes, frameDirection, FRAME_FILL, frameHeight, type TreeBounds } from './frames';

export interface BillboardOptions {
  /** Views along one side of the atlas; its square is how many a tree has. */
  readonly views?: number;
  /** Pixels along one side of a view. */
  readonly texels?: number;
}

/** What has to be pictured again when the leaves of a tree fall. */
export interface BillboardSource {
  readonly species: TreeSpecies;
  readonly wood: BufferGeometry;
  readonly foliage: BufferGeometry | null;
  readonly middle: readonly [number, number, number];
  readonly radius: number;
  readonly half: number;
}

export interface BillboardAtlas {
  readonly texture: Texture;
  readonly views: number;
  readonly bytes: number;
  /** Fallen leaves in the picture, 0..1. */
  bare: number;
  draw(): void;
  dispose(): void;
}

/** Drawn at twice the size and shrunk, or thin twigs would come and go. */
const OVERSAMPLE = 2;
/** Brightness of hanging moss against the bark. */
const MOSS_BRIGHT = 0.8;

/**
 * Pictures a tree from all round into one texture. The left half holds normal,
 * light from the sky and cover, the right half age, tone, brightness and wood:
 * what the leaf shader needs, not a finished colour. So seasons, snow, tints and
 * sunlight reach far trees without a new picture; only falling leaves need one.
 */
export class BillboardBaker {
  public readonly views: number;
  public readonly texels: number;
  /** Whether the renderer can smooth the edges of billboards. */
  public readonly softEdges: boolean;

  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera();
  private readonly grid = uniform(6);
  private readonly bounds = { middle: uniform(new Vector3()), radius: uniform(1), half: uniform(1) };
  private readonly nearIsOne: ShaderNode;
  private readonly wood: { readonly material: NodeMaterial; readonly picture: ShaderNode };
  private readonly leaves: { readonly material: NodeMaterial; readonly picture: ShaderNode; readonly falls: ShaderNode };
  private readonly large: RenderTarget;
  private readonly shrink: QuadMesh;

  public constructor(
    private readonly renderer: WebGPURenderer,
    private readonly environment: VegetationEnvironment,
    private readonly textures: SurfaceTextures,
    { views = 6, texels = 96 }: BillboardOptions = {}
  ) {
    this.views = Math.max(2, Math.round(views));
    this.texels = texels;
    this.softEdges = renderer.alpha === false && renderer.samples > 0;
    this.grid.value = this.views;
    this.nearIsOne = uniform(renderer.reversedDepthBuffer ? 1 : 0);
    // Any picture will do until the first tree brings its own.
    this.wood = this.createWood(textures.bark('beech').albedo);
    this.leaves = this.createLeaves(textures.leaves('oak'));
    this.large = this.createTarget(OVERSAMPLE, false);
    const material = new NodeMaterial();
    material.fragmentNode = texture(this.large.texture, uv());
    Object.assign(material, { blending: NoBlending, depthTest: false, depthWrite: false });
    this.shrink = new QuadMesh(material);
  }

  public bake(source: BillboardSource): BillboardAtlas {
    const target = this.createTarget(1, true);
    const atlas: BillboardAtlas = {
      texture: target.texture,
      views: this.views,
      bytes: Math.round(target.width * target.height * 4 * (4 / 3)),
      bare: -1,
      draw: () => {
        atlas.bare = this.environment.bare.value;
        this.draw(source, target);
      },
      dispose: () => target.dispose()
    };
    atlas.draw();
    return atlas;
  }

  public dispose(): void {
    this.large.dispose();
    this.wood.material.dispose();
    this.leaves.material.dispose();
    (this.shrink.material as NodeMaterial).dispose();
  }

  private draw({ species, wood, foliage, middle, radius, half }: BillboardSource, target: RenderTarget): void {
    const { renderer } = this;
    const before = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new Color() as never).clone(), alpha: renderer.getClearAlpha(), autoClear: renderer.autoClear };
    this.bounds.middle.value.set(...middle);
    this.bounds.radius.value = radius;
    this.bounds.half.value = half;
    this.wood.picture.value = this.textures.bark(species.bark).albedo;
    this.leaves.picture.value = this.textures.leaves(species.leaf);
    this.leaves.falls.value = species.palette.autumn === undefined ? 0 : 1;
    const meshes = [this.repeat(wood, this.wood.material), ...(foliage === null ? [] : [this.repeat(foliage, this.leaves.material)])];
    this.scene.add(...meshes);
    renderer.autoClear = true;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(this.large);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(target);
    this.shrink.render(renderer);
    renderer.setRenderTarget(before.target);
    renderer.setClearColor(before.color, before.alpha);
    renderer.autoClear = before.autoClear;
    this.scene.remove(...meshes);
    // Only the wrapper goes; its buffers belong to the tree.
    meshes.forEach(({ geometry }) => geometry.dispose());
  }

  /** The tree once for each view and each half, all in one draw. */
  private repeat(geometry: BufferGeometry, material: NodeMaterial): Mesh {
    const repeated = new InstancedBufferGeometry();
    for (const name of ['position', 'normal', 'uv', 'color']) {
      repeated.setAttribute(name, geometry.getAttribute(name).clone());
    }
    repeated.setIndex(geometry.getIndex()?.clone() ?? null);
    repeated.instanceCount = this.views * this.views * 2;
    const mesh = new Mesh(repeated, material);
    mesh.frustumCulled = false;
    return mesh;
  }

  private createTarget(scale: number, small: boolean): RenderTarget {
    const side = this.views * this.texels * scale;
    const target = new RenderTarget(side * 2, side, { depthBuffer: !small, generateMipmaps: small, colorSpace: NoColorSpace });
    target.texture.name = 'tree-billboard';
    target.texture.magFilter = LinearFilter;
    target.texture.minFilter = small ? LinearMipmapLinearFilter : LinearFilter;
    return target;
  }

  private createWood(albedo: Texture): BillboardBaker['wood'] {
    const picture = texture(albedo, uv());
    const baked = attribute('color', 'vec3');
    // The same bark as on the mesh, but only how bright it is; its tint comes later.
    const bright = dot(picture.rgb.mul(picture.rgb), vec3(0.3, 0.59, 0.11)).mul(3.1).mul(baked.y.mul(0.24).add(0.88));
    const material = this.createMaterial(bool(true), { skyLight: baked.x, age: float(0), tone: baked.z, bright: bright.mul(0.5), wood: float(1) });
    return { material, picture };
  }

  private createLeaves(leaves: Texture): BillboardBaker['leaves'] {
    const picture = texture(leaves, uv());
    const isMoss = uv().x.greaterThan(MOSS_PICTURE - 0.5).and(uv().x.lessThan(MOSS_PICTURE + 1.5));
    const threads = texture(this.textures.leaves('beard'), uv().sub(vec2(MOSS_PICTURE, 0)));
    const falls = uniform(1);
    const baked = attribute('color', 'vec3');
    const isPad = onPad();
    const kept = select(isPad, padHolds(this.environment, false), select(isMoss, threads.a, picture.a).greaterThan(LEAF_ALPHA_TEST)).and(falls.lessThan(0.5).or(isMoss).or(isPad).or(leafHolds(this.environment, baked.y)));
    const material = this.createMaterial(kept, {
      skyLight: baked.x,
      age: baked.y,
      tone: select(isMoss, float(0), picture.g),
      bright: select(isPad, float(PAD_BRIGHT), select(isMoss, threads.r.mul(MOSS_BRIGHT), mix(picture.r, float(TWIG_TONE / 2), picture.b))),
      // Gray like bark, whose colour it takes from afar.
      wood: select(isPad, float(0), select(isMoss, float(1), picture.b))
    });
    return { material, picture, falls };
  }

  private createMaterial(kept: ShaderNode, { skyLight, age, tone, bright, wood }: Record<'skyLight' | 'age' | 'tone' | 'bright' | 'wood', ShaderNode>): NodeMaterial {
    const { grid, bounds, nearIsOne } = this;
    const material = new NodeMaterial();
    Object.assign(material, { side: DoubleSide, blending: NoBlending });
    const cells = grid.mul(grid);
    const index = float(instanceIndex);
    const half = index.div(cells).floor();
    const cell = index.sub(half.mul(cells));
    const row = cell.div(grid).add(1e-4).floor();
    const place = vec2(cell.sub(row.mul(grid)), row);
    const direction = varying(frameDirection(place, grid));
    const { right, up } = frameAxes(frameDirection(place, grid));
    const from = positionGeometry.sub(bounds.middle);
    const x = dot(from, right).div(bounds.radius).mul(FRAME_FILL);
    const y = dot(from, up).div(frameHeight(bounds as TreeBounds, frameDirection(place, grid))).mul(FRAME_FILL);
    const depth = dot(from, frameDirection(place, grid)).div(bounds.radius.add(bounds.half)).mul(0.49);
    material.vertexNode = vec4(
      half.mul(grid).add(place.x).add(x.mul(0.5).add(0.5)).div(grid).sub(1),
      float(1).sub(place.y.add(float(0.5).sub(y.mul(0.5))).div(grid).mul(2)),
      select(nearIsOne.greaterThan(0.5), depth.add(0.5), float(0.5).sub(depth)),
      1
    );
    const part = varying(half);
    material.fragmentNode = Fn(() => {
      Discard(kept.not());
      const axes = frameAxes(normalize(direction));
      const facing = vec3(dot(normalGeometry, axes.right), dot(normalGeometry, axes.up), max(dot(normalGeometry, direction), 0.05));
      const normal = normalize(facing);
      return select(part.lessThan(0.5), vec4(normal.x.mul(0.5).add(0.5), normal.y.mul(0.5).add(0.5), skyLight, 1), vec4(age, tone, bright, wood).clamp());
    })();
    return material;
  }
}
