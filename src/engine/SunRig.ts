import { Color, DirectionalLight, HemisphereLight, Vector3, type Camera, type Scene } from 'three/webgpu';
import type { LightState } from '../app/ProjectState';
import { LAB_CONFIG } from '../config/labConfig';
import { valleyHaze } from '../library/three/air/valleyHaze';
import { receiveCrownShadows } from '../library/three/crownShadow';
import type { VegetationEnvironment } from '../library/three/environment';
import { uniform } from '../library/three/tsl';
import { SkyDome } from './SkyDome';

const DISTANCE = 160;

/** Sun, sky light, haze and the shadows that follow what is looked at. */
export class SunRig {
  public readonly sky: SkyDome;
  public readonly sun = new DirectionalLight();
  private readonly fill = new HemisphereLight();
  private readonly air = { density: uniform(0.004), warm: uniform(new Color()), cool: uniform(new Color()), glow: uniform(0), glowColor: uniform(new Color()) };
  private readonly direction = new Vector3(0, 1, 0);
  private readonly centre = new Vector3(Infinity, 0, 0);
  private reach = 0;
  private frame = 0;
  private every = 1;

  public constructor(scene: Scene, private readonly environment: VegetationEnvironment) {
    this.sky = new SkyDome(environment);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.radius = 2.2;
    this.sun.shadow.autoUpdate = false;
    receiveCrownShadows(this.sun);
    scene.fogNode = valleyHaze(environment, this.air);
    scene.add(this.sky.mesh, this.sun, this.sun.target, this.fill);
  }

  /** Metres beyond which less than half a percent of anything shows through the haze. */
  public get hazeReach(): number {
    return this.air.density.value > 0 ? Math.sqrt(-Math.log(0.005)) / this.air.density.value : 0;
  }

  /** Shadow detail: texels of the map, and how many frames share one. */
  public setQuality(texels: number, every: number): void {
    this.every = every;
    if (this.sun.shadow.mapSize.x !== texels) {
      this.sun.shadow.mapSize.set(texels, texels);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
  }

  public configure({ preset, azimuth, elevation, intensity, fill, haze, glow, clouds }: LightState): void {
    const tone = LAB_CONFIG.lights[preset];
    const [turn, height] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180];
    this.direction.set(Math.cos(height) * Math.sin(turn), Math.sin(height), Math.cos(height) * Math.cos(turn));
    this.environment.sunDirection.value.copy(this.direction);
    this.sun.color.set(tone.sun);
    this.sun.intensity = tone.sunPower * intensity;
    this.fill.color.set(tone.zenith).lerp(new Color(tone.horizon), 0.3);
    this.fill.groundColor.set(tone.bounce);
    this.fill.intensity = tone.fillPower * fill;
    const horizon = new Color(tone.horizon);
    const light = new Color(tone.glow);
    this.air.warm.value.copy(horizon).lerp(light, 0.18);
    this.air.cool.value.copy(tone.air === undefined ? horizon.lerp(new Color(tone.zenith), 0.42).multiplyScalar(0.86) : new Color(tone.air));
    this.air.glow.value = glow;
    this.air.glowColor.value.copy(light);
    this.air.density.value = haze * 0.012;
    this.environment.haze.value = haze;
    this.sky.configure(tone, this.direction, clouds);
    this.environment.skyHorizon.value.set(tone.horizon);
    this.environment.skyZenith.value.set(tone.zenith);
    this.centre.setX(Infinity);
  }

  /** Keep a square of shadow `reach` metres wide each way round a place. */
  public follow(place: Vector3, reach: number, camera: Camera, seconds: number): void {
    this.sky.update(camera.position, seconds);
    const texel = (reach * 2) / this.sun.shadow.mapSize.x;
    if (reach !== this.reach) {
      this.reach = reach;
      Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: DISTANCE * 2.4 });
      this.sun.shadow.camera.updateProjectionMatrix();
      this.centre.setX(Infinity);
    }
    // Moving in whole steps keeps shadow edges from crawling.
    if (this.centre.distanceTo(place) > Math.max(texel * 8, reach * 0.06)) {
      this.centre.copy(place);
      this.environment.setShadowArea(place, reach);
      this.sun.target.position.copy(place);
      this.sun.target.updateMatrixWorld();
      this.sun.position.copy(place).addScaledVector(this.direction, DISTANCE);
      this.sun.updateMatrixWorld();
      this.sun.shadow.needsUpdate = true;
    }
    this.frame += 1;
    if (this.frame % this.every === 0) {
      this.sun.shadow.needsUpdate = true;
    }
  }
}
