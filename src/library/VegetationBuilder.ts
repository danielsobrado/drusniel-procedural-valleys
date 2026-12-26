import { layerJob, type ValleyMeshes } from './buildValley';
import type { ValleyRecipe } from '../valley/ValleyRecipe';
import type { JobKind, VegetationJobs, VegetationReply, VegetationResults } from './vegetationMessages';

interface Waiting {
  readonly hand: Hand;
  resolve(result: VegetationResults[JobKind]): void;
  reject(error: Error): void;
}

/** A worker and the number of jobs it has. */
interface Hand {
  readonly worker: Worker;
  jobs: number;
}

export interface BuilderOptions {
  /** Bytes of grown plants to keep in the browser between visits; 0, the default, keeps none. */
  readonly cacheBytes?: number;
}

export interface BuilderJobs extends VegetationJobs {
  readonly valley: { readonly recipe: ValleyRecipe };
}

export interface BuilderResults extends VegetationResults {
  readonly valley: ValleyMeshes;
}

/** Grows plants in workers, so the page keeps moving. Several share the plants of a valley. */
export class VegetationBuilder {
  private readonly waiting = new Map<number, Waiting>();
  private readonly hands: readonly Hand[];
  private readonly cacheBytes: number;
  private next = 0;

  /** Each worker runs the package's `worker` entry. */
  public constructor(workers: Worker | readonly Worker[], { cacheBytes = 0 }: BuilderOptions = {}) {
    this.cacheBytes = cacheBytes;
    this.hands = (Array.isArray(workers) ? (workers as readonly Worker[]) : [workers as Worker]).map((worker) => ({ worker, jobs: 0 }));
    if (this.hands.length === 0) {
      throw new Error('A vegetation builder needs at least one worker.');
    }
    this.hands.forEach((hand) => this.listen(hand));
  }

  public build<Kind extends keyof BuilderJobs>(kind: Kind, job: BuilderJobs[Kind]): Promise<BuilderResults[Kind]> {
    const result: Promise<BuilderResults[keyof BuilderResults]> = kind === 'valley' ? this.growValley(job as BuilderJobs['valley']) : this.send(kind as JobKind, job as VegetationJobs[JobKind]);
    return result as Promise<BuilderResults[Kind]>;
  }

  public dispose(): void {
    this.hands.forEach(({ worker }) => worker.terminate());
    this.fail(new Error('The vegetation builder was disposed.'));
  }

  private async growValley({ recipe }: BuilderJobs['valley']): Promise<ValleyMeshes> {
    const valley = await this.send('land', { recipe });
    const layers = await Promise.all(
      valley.placements.map(async (placements) => {
        const task = layerJob(placements, recipe);
        const { levels } = task.job;
        return task.kind === 'tree' ? { placements, levels, tree: await this.send('tree', task.job) } : { placements, levels, plant: await this.send('plant', task.job) };
      })
    );
    return { valley, layers };
  }

  private send<Kind extends JobKind>(kind: Kind, job: VegetationJobs[Kind]): Promise<VegetationResults[Kind]> {
    const id = this.next;
    this.next += 1;
    const hand = this.hands.reduce((free, other) => (other.jobs < free.jobs ? other : free));
    hand.jobs += 1;
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { hand, resolve: resolve as Waiting['resolve'], reject });
      hand.worker.postMessage({ id, kind, job, cacheBytes: this.cacheBytes });
    });
  }

  private listen(hand: Hand): void {
    hand.worker.addEventListener('message', ({ data }: MessageEvent<VegetationReply>) => {
      const job = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      hand.jobs = Math.max(0, hand.jobs - 1);
      if ('error' in data) {
        job?.reject(new Error(data.error));
      } else {
        job?.resolve(data.result);
      }
    });
    hand.worker.addEventListener('error', (event) => this.fail(new Error(event.message || 'A vegetation worker stopped.'), hand));
  }

  /** Give up the jobs of one worker, or of all. */
  private fail(error: Error, only?: Hand): void {
    for (const [id, { hand, reject }] of this.waiting) {
      if (only === undefined || hand === only) {
        this.waiting.delete(id);
        hand.jobs = 0;
        reject(error);
      }
    }
  }
}
