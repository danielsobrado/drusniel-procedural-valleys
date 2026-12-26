import { InstancedBufferAttribute, InstancedMesh } from 'three/webgpu';
import { CROWN_SHADOW_LAYER } from './crownShadow';
import type { LayerPart } from './VegetationLayer';

/** The shadow bodies of a layer: one draw for all trees near the shadow map, whatever their level. */
export class CrownCasters {
  public readonly mesh: InstancedMesh;
  private count = 0;

  public constructor({ geometry, material }: LayerPart, most: number) {
    this.mesh = new InstancedMesh(geometry, material, 0);
    this.mesh.instanceMatrix = new InstancedBufferAttribute(new Float32Array(most * 16), 16);
    this.mesh.name = 'crown-shadow';
    this.mesh.castShadow = true;
    this.mesh.layers.set(CROWN_SHADOW_LAYER);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
  }

  public begin(): void {
    this.count = 0;
  }

  /** Add one plant from the matrices of its layer. */
  public add(matrices: Float32Array, index: number): void {
    (this.mesh.instanceMatrix.array as Float32Array).set(matrices.subarray(index * 16, index * 16 + 16), this.count * 16);
    this.count += 1;
  }

  public end(): void {
    const { mesh, count } = this;
    mesh.count = count;
    mesh.visible = count > 0;
    if (count > 0) {
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, count * 16);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }
}
