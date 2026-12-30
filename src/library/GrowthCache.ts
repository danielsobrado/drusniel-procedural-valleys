import type { JobKind, VegetationJobs, VegetationResults } from './vegetationMessages';

/** Changes whenever the code that grows plants does, so nothing old is ever read. Set by the build. */
declare const __GROWTH_VERSION__: string;
/** The same, for the keys of a cache of the host's own. It does not change with every release. */
export const GROWTH_VERSION: string = __GROWTH_VERSION__;

const DATABASE = 'procedural-valleys-growth';
const RESULTS = 'results';
const USES = 'uses';

interface Use {
  readonly key: string;
  readonly bytes: number;
  readonly used: number;
}

/** Text that is the same for the same job, whatever the order of its keys, until the code that grows it changes. */
export function growthKey(kind: JobKind, job: unknown, version = GROWTH_VERSION): string {
  const sorted = (_: string, value: unknown): unknown =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value;
  return `${version}|${kind}|${JSON.stringify(job, sorted)}`;
}

const done = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('The growth cache failed.'));
  });

/**
 * Grown plants and land kept in the browser between visits. It is only ever a
 * short cut: when storage is missing, full or broken, plants are grown again.
 */
export class GrowthCache {
  private opening: Promise<IDBDatabase | null> | null = null;

  public constructor(private readonly mostBytes: number) {}

  public async read<Kind extends JobKind>(kind: Kind, job: VegetationJobs[Kind]): Promise<VegetationResults[Kind] | null> {
    const key = growthKey(kind, job);
    try {
      const database = await this.open();
      if (database === null) {
        return null;
      }
      const found = (await done(database.transaction(RESULTS).objectStore(RESULTS).get(key))) as VegetationResults[Kind] | undefined;
      if (found === undefined) {
        return null;
      }
      const uses = database.transaction(USES, 'readwrite').objectStore(USES);
      const use = (await done(uses.get(key))) as Use | undefined;
      if (use !== undefined) {
        uses.put({ ...use, used: Date.now() });
      }
      return found;
    } catch {
      return null;
    }
  }

  /** The result is copied before this returns its promise to the caller, so its buffers may be moved on. */
  public async write<Kind extends JobKind>(kind: Kind, job: VegetationJobs[Kind], result: VegetationResults[Kind], bytes: number): Promise<void> {
    if (bytes > this.mostBytes / 2) {
      return;
    }
    const database = await this.open();
    if (database === null) {
      return;
    }
    const key = growthKey(kind, job);
    const change = database.transaction([RESULTS, USES], 'readwrite', { durability: 'relaxed' });
    const [results, uses] = [change.objectStore(RESULTS), change.objectStore(USES)];
    results.put(result, key);
    uses.put({ key, bytes, used: Date.now() } satisfies Use);
    this.trim(results, uses);
  }

  /** Forget what was used longest ago, and everything older code has grown. */
  private trim(results: IDBObjectStore, uses: IDBObjectStore): void {
    const all = uses.getAll() as IDBRequest<Use[]>;
    all.onsuccess = () => {
      let total = 0;
      for (const { key, bytes } of all.result.sort((a, b) => b.used - a.used)) {
        const old = !key.startsWith(`${GROWTH_VERSION}|`);
        total += old ? 0 : bytes;
        if (old || total > this.mostBytes) {
          results.delete(key);
          uses.delete(key);
        }
      }
    };
  }

  private open(): Promise<IDBDatabase | null> {
    this.opening ??= new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(RESULTS);
        request.result.createObjectStore(USES, { keyPath: 'key' });
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => request.result.close();
        resolve(request.result);
      };
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    });
    return this.opening.catch(() => null);
  }
}
