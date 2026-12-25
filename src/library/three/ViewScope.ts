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
}

/** Where the camera is and what it sees, worked out once for all layers. */
export class ViewScope implements DetailSettings {
  public readonly place = new Vector3();
  public readonly frustum = new Frustum();
  public detail = 1;
  public billboards = true;
  public billboardReach = 1;
  public blend = 0.12;
  /** Metres round the view where plants still cast their shadow into it. */
  public shadowMargin = 6;
  /** Middle and reach of the shadow map, as in `VegetationEnvironment.shadowArea`; reach 0 if not known. */
  public shadowArea = new Vector4(0, 0, 0, 0);

  private readonly matrix = new Matrix4();

  public read(camera: Camera): this {
    camera.updateMatrixWorld();
    this.place.setFromMatrixPosition(camera.matrixWorld);
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.matrix, camera.coordinateSystem, camera.reversedDepth);
    return this;
  }
}
