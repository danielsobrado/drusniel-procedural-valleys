import type { WalkStart } from './sketch';
import type { ValleyRecipe } from './ValleyRecipe';
import { ValleyTerrain } from './ValleyTerrain';

/** A place to begin a walk: beside the stream, looking up the valley. */
export function walkStart({ land, seed }: Pick<ValleyRecipe, 'land' | 'seed'>): WalkStart {
  const terrain = new ValleyTerrain(land, seed);
  const z = (land.length ?? land.size) / 2 - 42;
  const x = terrain.centre(z) + land.stream * 0.5 + 5;
  return { x, z, yaw: Math.atan2(-(terrain.centre(z - 30) + 2 - x), 30) };
}
