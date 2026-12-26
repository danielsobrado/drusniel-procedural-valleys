import { LAB_CONFIG } from '../config/labConfig';
import { VegetationBuilder } from '../library/VegetationBuilder';

/**
 * Workers for growing plants, as many as `config/lab.yaml` allows and the device
 * has cores for. `?nocache` in the address grows everything anew.
 */
export function createBuilder(): VegetationBuilder {
  const { workers, cacheMegabytes } = LAB_CONFIG.growth;
  const query = new URLSearchParams(window.location.search);
  // While the code is being worked on, plants of a moment ago would hide its changes.
  const cached = query.has('cache') || (!query.has('nocache') && !import.meta.env.DEV);
  const count = Math.max(1, Math.min(workers, (navigator.hardwareConcurrency || 2) - 1));
  const hands = Array.from({ length: count }, () => new Worker(new URL('../library/worker.ts', import.meta.url), { type: 'module' }));
  return new VegetationBuilder(hands, { cacheBytes: cached ? cacheMegabytes * 1024 * 1024 : 0 });
}
