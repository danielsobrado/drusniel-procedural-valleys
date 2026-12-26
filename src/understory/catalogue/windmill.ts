import { hexColor as C } from '../../core/color';
import type { Vec3 } from '../../core/math';
import type { OrganicMeshBuilder } from '../OrganicMeshBuilder';

const LIME = [C('#b9b09c'), C('#e6dfcf')] as const;
const SLATE = [C('#4a5058'), C('#6d757e')] as const;
const OAK = C('#3b2c20');
const CLOTH = C('#e8dfc8');

/** A tower mill for far hills: pale lime walls, a slate cap and four sails of cloth on dark oak. */
export function createFarmWindmill(b: OrganicMeshBuilder): void {
  b.addTube([[0, -0.6, 0], [0, 3, 0], [0, 8, 0]], [2.7, 2.3, 1.75], 12, { colorBase: LIME[0], colorTip: LIME[1] });
  b.addTube([[0, 7.9, 0], [0, 8.4, 0], [0, 10.2, 0]], [2.05, 1.95, 0.12], 12, { colorBase: SLATE[0], colorTip: SLATE[1] });
  b.addTube([[0, 8.8, 0], [0, 8.8, 2.7]], [0.24, 0.2], 6, { colorBase: OAK });
  for (const [x, y] of [[-0.45, 0.2], [0.2, 4.2]]) {
    b.addSlab({ center: [x + 0.2, y, 2.62 - y * 0.13], size: y < 1 ? 1 : 0.45, thickness: 0.12, tilt: [Math.PI / 2, 0, 0], outline: [[-0.5, -1.9], [0.5, -1.9], [0.5, 0], [-0.5, 0]], color: OAK, edge: OAK });
  }
  for (let sail = 0; sail < 4; sail += 1) {
    const turn = 0.42 + (sail / 4) * Math.PI * 2;
    const at = (out: number, side: number): Vec3 => [Math.cos(turn) * out - Math.sin(turn) * side, 8.8 + Math.sin(turn) * out + Math.cos(turn) * side, 2.75];
    b.addTube([at(0, 0), at(5.4, 0)], [0.13, 0.07], 4, { colorBase: OAK });
    b.addSlab({ center: at(3.2, 0.62), size: 1, thickness: 0.05, tilt: [Math.PI / 2, 0, turn], outline: [[-2.1, -0.55], [2.1, -0.55], [2.1, 0.55], [-2.1, 0.55]], color: CLOTH, edge: OAK });
  }
}
