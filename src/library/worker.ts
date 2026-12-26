import { generateTree } from '../trees/generateTree';
import { generatePlant } from '../understory/plants';
import { generateValley } from '../valley/generateValley';
import { GrowthCache } from './GrowthCache';
import type { VegetationReply, VegetationRequest, VegetationResults } from './vegetationMessages';

const host = self as unknown as {
  onmessage: ((event: MessageEvent<VegetationRequest>) => void) | null;
  postMessage(reply: VegetationReply, transfer: Transferable[]): void;
};

let cache: { readonly bytes: number; readonly store: GrowthCache } | null = null;

function cacheOf(bytes: number): GrowthCache | null {
  if (bytes <= 0) {
    return null;
  }
  if (cache?.bytes !== bytes) {
    cache = { bytes, store: new GrowthCache(bytes) };
  }
  return cache.store;
}

function run(request: VegetationRequest): VegetationResults[keyof VegetationResults] {
  switch (request.kind) {
    case 'tree':
      return generateTree(request.job.recipe, request.job.levels);
    case 'plant':
      return request.job.levels.map((level) => generatePlant(request.job.id, level));
    case 'land':
      return generateValley(request.job.recipe);
  }
}

/** Every buffer inside a result, so they move instead of being copied. */
function buffersIn(value: unknown, found = new Set<ArrayBuffer>()): Set<ArrayBuffer> {
  if (ArrayBuffer.isView(value)) {
    found.add(value.buffer as ArrayBuffer);
  } else if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach((entry) => buffersIn(entry, found));
  }
  return found;
}

async function answer(request: VegetationRequest): Promise<void> {
  const store = cacheOf(request.cacheBytes);
  const known = await store?.read(request.kind, request.job);
  const result = known ?? run(request);
  const buffers = [...buffersIn(result)];
  if (store !== null && known == null) {
    const bytes = buffers.reduce((sum, { byteLength }) => sum + byteLength, 0);
    // Written first: sending the result takes its buffers away.
    await store.write(request.kind, request.job as never, result as never, bytes).catch(() => undefined);
  }
  host.postMessage({ id: request.id, result }, buffers);
}

/** One reply per request; those found in the cache may come first. */
host.onmessage = ({ data }) => {
  answer(data).catch((error: unknown) => host.postMessage({ id: data.id, error: error instanceof Error ? error.message : String(error) }, []));
};
