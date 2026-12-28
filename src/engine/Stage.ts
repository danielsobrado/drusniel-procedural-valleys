import { ACESFilmicToneMapping, Box3, MathUtils, Object3D, PCFShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGPURenderer } from 'three/webgpu';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CameraView, LightState, StyleState } from '../app/ProjectState';
import { LAB_CONFIG, type QualityLevel } from '../config/labConfig';
import type { VegetationEnvironment } from '../library/three/environment';
import { CameraRig } from './CameraRig';
import { FrameGovernor } from './FrameGovernor';
import { ScenePicture } from '../library/three/air/ScenePicture';
import { LIGHTS } from '../library/three/air/lights';
import { SunRig } from '../library/three/air/SunRig';
import { WalkMode } from './WalkMode';

export interface ViewInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface FrameStats {
  readonly fps: number;
  readonly frameMs: number;
  readonly drawCalls: number;
  readonly triangles: number;
}

const FAR = 1500;
const STATS_MS = 500;

/** Renderer, camera, light and the frame loop. What stands on it comes from outside. */
export class Stage {
  public readonly scene = new Scene();
  public readonly camera = new PerspectiveCamera(42, 1, 0.05, FAR);
  public readonly rig: CameraRig;
  public readonly walk: WalkMode;
  public readonly sun: SunRig;
  public turntable = false;
  public onFrame: ((camera: PerspectiveCamera, seconds: number) => void) | null = null;
  /** After each frame, for what is laid over the picture. */
  public onDrawn: ((camera: PerspectiveCamera) => void) | null = null;
  public onStats: ((stats: FrameStats) => void) | null = null;
  /** Called once when even the lowest resolution stays slow. */
  public onStrain: (() => void) | null = null;
  /** Metres round the target that get shadows. */
  public shadowReach = 12;
  /** Keep the resolution whatever the frame rate, so costs can be compared. */
  public steady = false;
  private resting = false;
  /** Keeps the orbit camera above the ground. */
  public groundAt: ((x: number, z: number) => number) | null = null;

  /** Draw a new shadow map only every few frames, as the quality says. */
  public shadowRest = true;

  private readonly renderer: WebGPURenderer;
  private readonly picture: ScenePicture;
  private readonly controls: OrbitControls;
  private readonly governor = new FrameGovernor(LAB_CONFIG.governor);
  private quality: QualityLevel = LAB_CONFIG.quality.high;
  private insets: ViewInsets = { top: 0, right: 0, bottom: 0, left: 0 };
  private last = 0;
  private running = false;
  /** Drawing waits while this is above 0. */
  private held = 0;
  private lastRatio = 0;
  private stats = { at: 0, frames: 0 };
  private shift = false;

  public constructor(private readonly host: HTMLElement, knob: HTMLElement, private readonly environment: VegetationEnvironment, forceWebGL: boolean) {
    this.renderer = new WebGPURenderer({ antialias: true, alpha: false, forceWebGL, powerPreference: 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    const { domElement } = this.renderer;
    domElement.className = 'lab-canvas';
    host.prepend(domElement);
    this.controls = new OrbitControls(this.camera, domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.09, minDistance: 0.25, maxDistance: 900, maxPolarAngle: Math.PI * 0.53, zoomToCursor: false });
    this.rig = new CameraRig(this.camera, this.controls);
    this.walk = new WalkMode(this.camera, domElement, knob);
    this.sun = new SunRig(this.scene, environment);
    this.picture = new ScenePicture(this.renderer, environment, this.sun.sun);
    // A frame is several drawings; its counts are kept until the next one begins.
    this.renderer.info.autoReset = false;
    new ResizeObserver(() => this.resize()).observe(host);
    window.addEventListener('keydown', (event) => (this.shift = event.shiftKey));
    window.addEventListener('keyup', (event) => (this.shift = event.shiftKey));
    document.addEventListener('visibilitychange', () => this.governor.restart());
  }

  /** For what has to draw pictures of its own. */
  public get drawer(): WebGPURenderer {
    return this.renderer;
  }

  public get isWebGPU(): boolean {
    return (this.renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true;
  }

  public async start(): Promise<void> {
    await this.renderer.init();
    this.resize();
    this.running = true;
    await this.renderer.setAnimationLoop((time: number) => this.tick(time));
  }

  public setQuality(quality: QualityLevel): void {
    this.quality = quality;
    this.sun.setQuality(quality.shadowTexels, quality.shadowEvery);
    this.governor.restart();
    this.resize();
  }

  public setLight(light: LightState, style: StyleState): void {
    this.sun.configure({ ...light, haze: light.haze * style.haze });
    const { shadow, light: bright } = LAB_CONFIG.styles[style.id];
    this.picture.setStyle({ ...style, shadow, light: bright });
    this.picture.shafts.strength = light.rays;
    this.picture.shafts.contrast = light.shafts;
    this.picture.shafts.glow = light.glow;
    this.picture.shafts.blur = light.blur;
    this.renderer.toneMappingExposure = LIGHTS[light.preset].exposure * light.exposure;
  }

  /** Shift the picture so the subject stays in the middle of what panels leave free. */
  public setInsets(insets: ViewInsets): void {
    this.insets = insets;
    this.resize();
  }

  /** A view that shows a box from the front, a little above. */
  public viewOf(box: Box3, closeness = 1, from: readonly [number, number, number] = [0.62, 0.2, 1]): CameraView {
    const size = box.getSize(new Vector3());
    const centre = box.getCenter(new Vector3());
    const free = this.freeAspect();
    const tangent = Math.tan(MathUtils.degToRad(this.camera.fov / 2));
    const across = Math.max(size.x, size.z);
    const distance = (Math.max(size.y / 2, across / 2 / free) / tangent + size.z * 0.3) * 1.04 * closeness;
    const direction = new Vector3(...from).normalize();
    return { position: centre.clone().addScaledVector(direction, distance).toArray(), target: centre.toArray() };
  }

  public setWalking(walking: boolean): void {
    this.controls.enabled = !walking;
    this.camera.fov = walking ? 62 : 42;
    this.camera.updateProjectionMatrix();
  }

  /** Draw once at a set size and return the picture. */
  public async snapshot(longEdge: number): Promise<Blob> {
    const { clientWidth, clientHeight } = this.host;
    const ratio = longEdge / Math.max(clientWidth, clientHeight);
    this.running = false;
    try {
      this.camera.clearViewOffset();
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(clientWidth, clientHeight, false);
      // The light may have changed since the last frame.
      this.aimSun(0);
      this.onFrame?.(this.camera, 0);
      this.picture.draw(this.scene, this.camera);
      return await new Promise((resolve, reject) =>
        this.renderer.domElement.toBlob((blob) => (blob === null ? reject(new Error('The picture could not be made.')) : resolve(blob)), 'image/png')
      );
    } finally {
      this.lastRatio = 0;
      this.running = true;
      this.resize();
    }
  }

  /**
   * Make the shaders of what a group holds before it is first drawn, one child after another: the renderer cannot be stopped within
   * one, so that is as long as it takes to give up. Children it did not come to get theirs when they are drawn.
   */
  public async compile(group: Object3D, signal: AbortSignal): Promise<void> {
    for (const child of [...group.children]) {
      signal.throwIfAborted();
      try {
        await this.picture.compile(child, this.camera, this.scene);
      } catch (cause) {
        const part = child.name || child.children[0]?.name || child.type;
        throw new Error(`No shaders for "${part}" with ${this.isWebGPU ? 'WebGPU' : 'WebGL 2'}: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
      }
    }
    signal.throwIfAborted();
  }

  private get scale(): number {
    return this.steady ? 1 : this.governor.scale;
  }

  private freeAspect(): number {
    const { top, right, bottom, left } = this.insets;
    const width = Math.max(80, this.host.clientWidth - left - right);
    const height = Math.max(80, this.host.clientHeight - top - bottom);
    // The lens spans the whole height, so a covered part makes the free one smaller.
    return Math.min(width / this.host.clientHeight, (height / this.host.clientHeight) * 1.6);
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (width === 0 || height === 0) {
      return;
    }
    const ratio = Math.min(window.devicePixelRatio, this.quality.pixelRatio) * this.scale;
    this.lastRatio = this.scale;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    const { top, right, bottom, left } = this.insets;
    this.camera.setViewOffset(width, height, (right - left) / 2, (bottom - top) / 2, width, height);
    this.camera.updateProjectionMatrix();
  }

  /** Height of the picture on the page, for levels chosen by size on screen. */
  public get height(): number {
    return this.host.clientHeight;
  }

  /**
   * Milliseconds a frame takes when the screen does not hold it back: frames are
   * drawn one after another, and the time ends when the graphics card is done.
   */
  public async measure(frames = 24): Promise<number> {
    this.running = false;
    try {
      await this.finish();
      const start = performance.now();
      for (let frame = 0; frame < frames; frame += 1) {
        this.draw(1 / 60);
      }
      await this.finish();
      return (performance.now() - start) / frames;
    } finally {
      this.running = true;
      this.resume();
    }
  }

  /** Make the shaders of everything on stage while the last picture stays, so the page does not hang. */
  public async renewShaders(): Promise<void> {
    this.held += 1;
    try {
      await this.picture.compile(this.scene, this.camera, this.scene);
    } finally {
      this.held -= 1;
      this.resume();
    }
  }

  /** Stop drawing while nobody looks. Pictures and measurements are still made when asked for. */
  public rest(still: boolean): void {
    this.resting = still;
    this.resume();
  }

  /** Time spent holding the picture is not a slow frame. */
  private resume(): void {
    this.last = performance.now();
    this.stats = { at: this.last, frames: 0 };
  }

  private async finish(): Promise<void> {
    const { device, gl } = this.renderer.backend as unknown as { device?: { queue: { onSubmittedWorkDone(): Promise<unknown> } }; gl?: WebGL2RenderingContext };
    gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    await device?.queue.onSubmittedWorkDone();
  }

  private tick(time: number): void {
    if (!this.running || this.resting || this.held > 0) {
      return;
    }
    const elapsed = time - this.last;
    this.last = time;
    this.draw(Math.min(0.1, elapsed / 1000));
    if (!this.steady && this.governor.sample(elapsed)) {
      this.onStrain?.();
    }
    if (this.scale !== this.lastRatio) {
      this.resize();
    }
    this.report(time);
  }

  private draw(seconds: number): void {
    this.environment.update(seconds);
    if (this.walk.active) {
      this.walk.update(seconds, this.shift);
    } else {
      this.controls.autoRotate = this.turntable;
      this.controls.update(seconds);
      const floor = this.groundAt?.(this.camera.position.x, this.camera.position.z);
      if (floor !== undefined && this.camera.position.y < floor + 0.18) {
        this.camera.position.y = floor + 0.18;
      }
    }
    this.camera.updateMatrixWorld();
    this.aimSun(seconds);
    this.renderer.info.reset();
    this.onFrame?.(this.camera, seconds);
    this.picture.draw(this.scene, this.camera);
    this.onDrawn?.(this.camera);
  }

  private aimSun(seconds: number): void {
    const focus = this.walk.active ? this.walk.feet : this.controls.target;
    this.sun.setQuality(this.quality.shadowTexels, this.shadowRest ? this.quality.shadowEvery : 1);
    this.sun.follow(focus, this.shadowReach, this.camera, seconds);
  }

  private report(time: number): void {
    this.stats.frames += 1;
    const span = time - this.stats.at;
    if (span < STATS_MS) {
      return;
    }
    const { drawCalls, triangles } = this.renderer.info.render;
    this.onStats?.({ fps: (this.stats.frames * 1000) / span, frameMs: span / this.stats.frames, drawCalls, triangles });
    this.stats = { at: time, frames: 0 };
  }
}
