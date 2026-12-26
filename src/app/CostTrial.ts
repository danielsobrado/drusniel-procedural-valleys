import { LAB_CONFIG } from '../config/labConfig';
import type { Stage } from '../engine/Stage';
import { FEATURES, type FeatureId } from '../library/three/features';
import type { ProjectState } from './ProjectState';
import type { SceneDirector } from './SceneDirector';

export interface FeatureCost {
  readonly id: FeatureId;
  /** Milliseconds a frame takes longer with the feature on; below 0 it saves time. */
  readonly added: number;
}

export interface CostProgress {
  readonly costs: readonly FeatureCost[];
  /** Milliseconds of a frame with the project's own switches. */
  readonly frame: number;
  readonly left: number;
  /** Differences below this are lost in the noise of the measurement. */
  readonly noise: number;
}

const middle = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** Measures each feature by turning it over, against the project as it stands just before and after. */
export class CostTrial {
  public running = false;

  public constructor(
    private readonly stage: Stage,
    private readonly director: SceneDirector
  ) {}

  public stop(): void {
    this.running = false;
  }

  public async run(state: ProjectState, onProgress: (progress: CostProgress) => void, features: readonly FeatureId[] = FEATURES): Promise<void> {
    this.running = true;
    const costs: FeatureCost[] = [];
    const drift: number[] = [];
    try {
      let before = await this.time(state);
      const frames = [before];
      for (const [index, id] of features.entries()) {
        if (!this.running) {
          return;
        }
        const on = state.features[id];
        const other = await this.time({ ...state, features: { ...state.features, [id]: !on } });
        const after = await this.time(state);
        const own = (before + after) / 2;
        costs.push({ id, added: on ? own - other : other - own });
        drift.push(Math.abs(after - before));
        frames.push(after);
        before = after;
        onProgress({ costs, frame: middle(frames), left: features.length - index - 1, noise: middle(drift) });
      }
    } finally {
      this.running = false;
    }
  }

  private async time(state: ProjectState): Promise<number> {
    const { frames, rounds } = LAB_CONFIG.costTrial;
    await this.director.show(state);
    // The first frames still make shaders and buffers; wait until two readings agree.
    let last = await this.stage.measure(frames);
    for (let wait = 0; wait < 8; wait += 1) {
      const next = await this.stage.measure(frames);
      const settled = Math.abs(next - last) < Math.max(0.4, last * 0.06);
      last = next;
      if (settled) {
        break;
      }
    }
    const times: number[] = [last];
    for (let round = 0; round < rounds; round += 1) {
      times.push(await this.stage.measure(frames));
    }
    return Math.min(...times);
  }
}
