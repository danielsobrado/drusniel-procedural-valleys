import { layerJob, type ValleyMeshes } from './buildValley';
import type { ValleyRecipe } from '../valley/ValleyRecipe';
import type { JobKind, VegetationJobs, VegetationReply, VegetationResults } from './vegetationMessages';

interface Waiting {
  readonly hand: Hand;
  resolve(result: VegetationResults[JobKind]): void;
  reject(error: Error): void;
}

/** A worker, the end of listening to it, and the number of jobs it has. */
interface Hand {
  readonly worker: Worker;
  readonly heard: AbortController;
  jobs: number;
}

export interface BuilderOptions {
  /** Bytes of grown plants to keep in the browser between visits; 0, the default, keeps none. */
  readonly cacheBytes?: number;
}

export interface BuildOptions {
  /** Gives the build up: it is rejected with the signal's reason, and what is not begun yet is left undone. */
  readonly signal?: AbortSignal;
}

export interface BuilderJobs extends VegetationJobs {
  readonly valley: { readonly recipe: ValleyRecipe };
}

export interface BuilderResults extends VegetationResults {
  readonly valley: ValleyMeshes;
}

/** A worker cannot be stopped within a job, so its result is waited for no longer. */
function unlessAborted<Result>(result: Promise<Result>, signal: AbortSignal): Promise<Result> {
  return new Promise((resolve, reject) => {
    const stop = (): void => reject(signal.reason as Error);
    signal.addEventListener('abort', stop, { once: true });
    result.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
  });
}

/** Grows plants in workers, so the page keeps moving. Several share the plants of a valley. */
export class VegetationBuilder {
  private readonly waiting = new Map<number, Waiting>();
  /** Workers still fit for work. */
  private hands: readonly Hand[];
  /** Why no worker is left. */
  private ending: Error | null = null;
  private readonly cacheBytes: number;
  private next = 0;

  /** Each worker runs the package's `worker` entry. */
  public constructor(workers: Worker | readonly Worker[], { cacheBytes = 0 }: BuilderOptions = {}) {
    this.cacheBytes = cacheBytes;
    this.hands = (Array.isArray(workers) ? (workers as readonly Worker[]) : [workers as Worker]).map((worker) => ({ worker, heard: new AbortController(), jobs: 0 }));
    if (this.hands.length === 0) {
      throw new Error('A vegetation builder needs at least one worker.');
    }
    this.hands.forEach((hand) => this.listen(hand));
  }

  /** No worker is left, so every build fails: make another builder, with new workers. */
  public get stopped(): boolean {
    return this.hands.length === 0;
  }

  public build<Kind extends keyof BuilderJobs>(kind: Kind, job: BuilderJobs[Kind], { signal }: BuildOptions = {}): Promise<BuilderResults[Kind]> {
    if (signal?.aborted === true) {
      return Promise.reject(signal.reason as Error);
    }
    const result: Promise<BuilderResults[keyof BuilderResults]> = kind === 'valley' ? this.growValley(job as BuilderJobs['valley'], signal) : this.send(kind as JobKind, job as VegetationJobs[JobKind]);
    return (signal === undefined ? result : unlessAborted(result, signal)) as Promise<BuilderResults[Kind]>;
  }

  public dispose(): void {
    this.retire(this.hands, new Error('The vegetation builder was disposed.'));
  }

  private async growValley({ recipe }: BuilderJobs['valley'], signal?: AbortSignal): Promise<ValleyMeshes> {
    const valley = await this.send('land', { recipe });
    signal?.throwIfAborted();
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
    if (this.stopped) {
      return Promise.reject(this.ending ?? new Error('No vegetation worker is left.'));
    }
    const id = this.next;
    this.next += 1;
    const hand = this.hands.reduce((free, other) => (other.jobs < free.jobs ? other : free));
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { hand, resolve: resolve as Waiting['resolve'], reject });
      hand.jobs += 1;
      try {
        hand.worker.postMessage({ id, kind, job, cacheBytes: this.cacheBytes });
      } catch (error) {
        // The job could not be copied; the worker never saw it and is fit for others.
        this.settle(id, hand)?.reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  private listen(hand: Hand): void {
    const { worker, heard } = hand;
    const { signal } = heard;
    worker.addEventListener(
      'message',
      ({ data }: MessageEvent<VegetationReply>) => {
        const job = this.settle(data.id, hand);
        if ('error' in data) {
          job?.reject(new Error(data.error));
        } else {
          job?.resolve(data.result);
        }
      },
      { signal }
    );
    worker.addEventListener('error', (event) => this.retire([hand], new Error(event.message || 'A vegetation worker stopped.')), { signal });
    // Such a reply does not tell which job it was for.
    worker.addEventListener('messageerror', () => this.retire([hand], new Error('A reply of a vegetation worker could not be read.')), { signal });
  }

  /** Take a job off a worker, once: nothing for a job that is not the worker's, or no longer. */
  private settle(id: number, hand: Hand): Waiting | null {
    const job = this.waiting.get(id);
    if (job?.hand !== hand) {
      return null;
    }
    this.waiting.delete(id);
    hand.jobs -= 1;
    return job;
  }

  /** Stop workers for good and give up their jobs. */
  private retire(leaving: readonly Hand[], error: Error): void {
    this.hands = this.hands.filter((hand) => !leaving.includes(hand));
    if (this.stopped) {
      this.ending ??= error;
    }
    for (const hand of leaving) {
      hand.heard.abort();
      hand.worker.terminate();
    }
    for (const [id, { hand }] of this.waiting) {
      if (leaving.includes(hand)) {
        this.settle(id, hand)?.reject(error);
      }
    }
  }
}
