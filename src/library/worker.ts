import { generateTree } from '../trees/generateTree';
import { generatePlant } from '../understory/plants';
import { buildValley } from './buildValley';
import type { VegetationReply, VegetationRequest, VegetationResults } from './vegetationMessages';

const host = self as unknown as {
  onmessage: ((event: MessageEvent<VegetationRequest>) => void) | null;
  postMessage(reply: VegetationReply, transfer: Transferable[]): void;
};

function run(request: VegetationRequest): VegetationResults[keyof VegetationResults] {
  switch (request.kind) {
    case 'tree':
      return generateTree(request.job.recipe, request.job.levels);
    case 'plant':
      return request.job.levels.map((level) => generatePlant(request.job.id, level));
    case 'valley':
      return buildValley(request.job.recipe);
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

/** One reply per request, in order. */
host.onmessage = ({ data }) => {
  try {
    const result = run(data);
    host.postMessage({ id: data.id, result }, [...buffersIn(result)]);
  } catch (error) {
    host.postMessage({ id: data.id, error: error instanceof Error ? error.message : String(error) }, []);
  }
};
