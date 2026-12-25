import type { JobKind, VegetationJobs, VegetationReply, VegetationResults } from './vegetationMessages';

interface Waiting {
  resolve(result: VegetationResults[JobKind]): void;
  reject(error: Error): void;
}

/** Grows plants in a worker, so the page keeps moving. */
export class VegetationBuilder {
  private readonly waiting = new Map<number, Waiting>();
  private next = 0;

  /** `worker` runs the package's `worker` entry. */
  public constructor(private readonly worker: Worker) {
    worker.addEventListener('message', ({ data }: MessageEvent<VegetationReply>) => {
      const job = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      if ('error' in data) {
        job?.reject(new Error(data.error));
      } else {
        job?.resolve(data.result);
      }
    });
    worker.addEventListener('error', (event) => this.fail(new Error(event.message || 'The vegetation worker stopped.')));
  }

  public build<Kind extends JobKind>(kind: Kind, job: VegetationJobs[Kind]): Promise<VegetationResults[Kind]> {
    const id = this.next;
    this.next += 1;
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve: resolve as Waiting['resolve'], reject });
      this.worker.postMessage({ id, kind, job });
    });
  }

  public dispose(): void {
    this.worker.terminate();
    this.fail(new Error('The vegetation builder was disposed.'));
  }

  private fail(error: Error): void {
    this.waiting.forEach(({ reject }) => reject(error));
    this.waiting.clear();
  }
}
