import type { ShadowTurns } from './ShadowTurns';
import type { VegetationLayer } from './VegetationLayer';
import { Frustum, Matrix4, Vector3, Vector4, type Camera } from 'three/webgpu';

/** What a scene spends on distance. */
export interface DetailSettings {
  /** Above 1 details reach farther, below 1 they end sooner. */
  detail: number;
  /** Draw far trees as pictures, where the kit makes them. */
  billboards: boolean;
  /** Where billboards take over, against their own distance: 0.5 is half as far. */
  billboardReach: number;
  /** Share of a distance over which one level fades into the next; 0 switches at once. */
  blend: number;
  /** Leave out cells of plants outside the view. */
  viewCulling: boolean;
  /** Keep plants whose shadow cannot fall into the shadow map out of it. */
  shadowSkip: boolean;
  /** Trees throw the shadow of one simple body instead of every leaf. */
  crownShadows: boolean;
  /** Draw what is near first and the ground and sky last, so hidden pixels are not shaded. */
  nearFirst: boolean;
  /**
   * Height of the picture in pixels, to choose levels by their size on screen: a
   * wide lens or a small screen then needs less. 0 goes by distance alone.
   */
  screenHeight: number;
  /** Metres beyond which haze hides everything; 0 is never. */
  hazeReach: number;
}

/** Pixels a metre fills at one metre distance, for which the distances of the levels are made. */
const REFERENCE_PIXELS = 1042;

/** Where the camera is and what it sees, worked out once for all layers. */
export class ViewScope implements DetailSettings {
  public readonly place = new Vector3();
  public readonly frustum = new Frustum();
  public detail = 1;
  public billboards = true;
  public billboardReach = 1;
  public blend = 0.06;
  public viewCulling = true;
  public shadowSkip = true;
  public crownShadows = false;
  public nearFirst = true;
  public screenHeight = 0;
  public hazeReach = 0;
  /** `detail` for the lens and the screen. */
  public reach = 1;
  /** Metres round the view where plants still cast their shadow into it. */
  public shadowMargin = 6;
  /** Middle and reach of the shadow map, as in `VegetationEnvironment.shadowArea`; reach 0 if not known. */
  public shadowArea = new Vector4(0, 0, 0, 0);

  /** Spreads the switch to shadows of leaves over frames; without it all layers switch at once. */
  public turns: ShadowTurns<VegetationLayer> | null = null;

  private readonly matrix = new Matrix4();

  public read(camera: Camera): this {
    camera.updateMatrixWorld();
    const pixels = (this.screenHeight * camera.projectionMatrix.elements[5]) / 2;
    this.reach = this.detail * (this.screenHeight > 0 ? Math.min(2, Math.max(0.3, pixels / REFERENCE_PIXELS)) : 1);
    this.place.setFromMatrixPosition(camera.matrixWorld);
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.matrix, camera.coordinateSystem, camera.reversedDepth);
    return this;
  }
}
