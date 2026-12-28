import { describe, expect, it } from 'vitest';
import { gradientNoise, periodicNoise } from '../src/core/noise';
import { buildValley, findValley, footingAt, generateValley, groundHeight, groundRange, VegetationBuilder, type ValleyRecipe } from '../src/library';
import { GrowthCache, growthKey } from '../src/library/GrowthCache';
import type { VegetationRequest } from '../src/library/vegetationMessages';
import { generateTree } from '../src/trees/generateTree';
import { generatePlant } from '../src/understory/plants';

const { recipe } = findValley('oak-vale');
const small: ValleyRecipe = { ...recipe, understory: recipe.understory.slice(0, 2), trees: recipe.trees.slice(0, 1), shrubs: [] };

/** Does a worker's jobs on the spot. */
class HandWorker extends EventTarget {
  public jobs = 0;
  public stopped = false;

  public postMessage(request: VegetationRequest): void {
    this.jobs += 1;
    queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data: this.answer(request) })));
  }

  public terminate(): void {
    this.stopped = true;
  }

  private answer(request: VegetationRequest): unknown {
    const { id } = request;
    try {
      switch (request.kind) {
        case 'tree':
          return { id, result: generateTree(request.job.recipe, request.job.levels) };
        case 'plant':
          return { id, result: request.job.levels.map((level) => generatePlant(request.job.id, level)) };
        case 'land':
          return { id, result: generateValley(request.job.recipe) };
      }
    } catch (error) {
      return { id, error: (error as Error).message };
    }
  }
}

/** Millions of numbers are compared by their bytes. */
const digest = (value: unknown): string =>
  JSON.stringify(value, (_, part: unknown) =>
    ArrayBuffer.isView(part) ? [part.byteLength, new Uint8Array(part.buffer, part.byteOffset, part.byteLength).reduce((sum, byte) => (Math.imul(sum, 31) + byte) | 0, 7)] : part
  );

const builderWith = (hands: readonly HandWorker[]): VegetationBuilder => new VegetationBuilder(hands as unknown as readonly Worker[]);

describe('growing in several workers', () => {
  it('makes the same valley as growing it in one go, and shares the work', async () => {
    const hands = [new HandWorker(), new HandWorker(), new HandWorker()];
    expect(digest(await builderWith(hands).build('valley', { recipe: small }))).toBe(digest(buildValley(small)));
    hands.forEach(({ jobs }) => expect(jobs).toBeGreaterThan(0));
  });

  it('passes errors on and goes on working', async () => {
    const builder = builderWith([new HandWorker()]);
    await expect(builder.build('plant', { id: 'no such plant', levels: [0] })).rejects.toThrow();
    await expect(builder.build('tree', { recipe: { species: 'birch', seed: 1 }, levels: [3] })).resolves.toBeDefined();
  });

  it('gives up only the jobs of a worker that stops', async () => {
    const [bad, good] = [new HandWorker(), new HandWorker()];
    bad.postMessage = () => undefined;
    const builder = builderWith([bad, good]);
    const lost = builder.build('plant', { id: small.understory[0].id, levels: [0] });
    const kept = builder.build('plant', { id: small.understory[0].id, levels: [0] });
    bad.dispatchEvent(new Event('error'));
    await expect(lost).rejects.toThrow();
    await expect(kept).resolves.toHaveLength(1);
    builder.dispose();
    expect(bad.stopped && good.stopped).toBe(true);
  });

  /** Keeps its jobs until told to answer. */
  class SlowWorker extends HandWorker {
    public readonly asked: VegetationRequest[] = [];

    public override postMessage(request: VegetationRequest): void {
      this.jobs += 1;
      this.asked.push(request);
    }

    public reply(id: number): void {
      this.dispatchEvent(new MessageEvent('message', { data: { id, result: [] } }));
    }
  }

  const fern = { id: small.understory[0].id, levels: [0] };

  it.each(['error', 'messageerror'])('sends nothing more to a worker after its %s', async (event) => {
    const [bad, good] = [new SlowWorker(), new SlowWorker()];
    const builder = builderWith([bad, good]);
    const lost = builder.build('plant', fern);
    bad.dispatchEvent(new Event(event));
    await expect(lost).rejects.toThrow();
    expect(bad.stopped).toBe(true);
    const kept = [builder.build('plant', fern), builder.build('plant', fern)];
    expect([bad.jobs, good.jobs]).toEqual([1, 2]);
    expect(builder.stopped).toBe(false);
    good.asked.forEach(({ id }) => good.reply(id));
    await expect(Promise.all(kept)).resolves.toHaveLength(2);
  });

  it('rejects at once when no worker is left', async () => {
    const only = new SlowWorker();
    const builder = builderWith([only]);
    only.dispatchEvent(new Event('error'));
    expect(builder.stopped).toBe(true);
    await expect(builder.build('plant', fern)).rejects.toThrow('A vegetation worker stopped.');
    expect(only.jobs).toBe(0);
  });

  it('rejects what is asked before and after it is disposed', async () => {
    const only = new SlowWorker();
    const builder = builderWith([only]);
    const before = builder.build('plant', fern);
    builder.dispose();
    await expect(before).rejects.toThrow('disposed');
    await expect(builder.build('valley', { recipe: small })).rejects.toThrow('disposed');
    expect(only.jobs).toBe(1);
  });

  it('keeps a worker, and no trace of the job, when a job cannot be sent', async () => {
    const [first, second] = [new SlowWorker(), new SlowWorker()];
    const builder = builderWith([first, second]);
    const post = first.postMessage.bind(first);
    first.postMessage = () => {
      throw new Error('could not be cloned');
    };
    await expect(builder.build('plant', fern)).rejects.toThrow('could not be cloned');
    first.postMessage = post;
    const next = builder.build('plant', fern);
    expect([first.jobs, second.jobs]).toEqual([1, 0]);
    first.reply(first.asked[0].id);
    await expect(next).resolves.toEqual([]);
  });

  it('counts a job once, and only for the worker that has it', async () => {
    const [first, second] = [new SlowWorker(), new SlowWorker()];
    const builder = builderWith([first, second]);
    const builds = [0, 1, 2].map(() => builder.build('plant', fern));
    const [done, held] = first.asked;
    first.reply(done.id);
    first.reply(done.id);
    second.reply(held.id);
    // One job each: the next goes to the first, the one after to the second.
    builds.push(builder.build('plant', fern), builder.build('plant', fern));
    expect([first.jobs, second.jobs]).toEqual([3, 2]);
    [first, second].forEach((worker) => worker.asked.forEach(({ id }) => worker.reply(id)));
    await expect(Promise.all(builds)).resolves.toHaveLength(5);
  });
});

describe('the growth cache', () => {
  it('knows a job by what it asks for, and by the code that does it', () => {
    const job = { recipe: { species: 'oak', seed: 3 }, levels: [0, 1] };
    expect(growthKey('tree', job, 'a')).toBe(growthKey('tree', { levels: [0, 1], recipe: { seed: 3, species: 'oak' } }, 'a'));
    const others = [growthKey('tree', job, 'b'), growthKey('plant', job, 'a'), growthKey('tree', { ...job, levels: [1, 0] }, 'a')];
    expect(new Set([growthKey('tree', job, 'a'), ...others]).size).toBe(4);
    expect(growthKey('tree', job)).toMatch(/^[0-9a-f]{12}\|tree\|/);
  });

  it('does no harm where the browser keeps nothing', async () => {
    const cache = new GrowthCache(1e6);
    const job = { id: 'fern', levels: [0] };
    await expect(cache.write('plant', job, [], 10)).resolves.toBeUndefined();
    await expect(cache.read('plant', job)).resolves.toBeNull();
  });
});

describe('where plants meet the ground', () => {
  const { ground, placements, contacts } = generateValley(recipe);
  const contactAt = (x: number, z: number): readonly [number, number] => {
    const column = Math.floor(((x - ground.originX) / ground.size) * contacts.columns);
    const row = Math.floor(((z - ground.originZ) / ground.length) * contacts.rows);
    const at = (row * contacts.columns + column) * 2;
    return [contacts.values[at], contacts.values[at + 1]];
  };

  it('is shaded and littered below every tree, and mostly bare of both elsewhere', () => {
    for (const { kind, items } of placements) {
      for (let at = 0; kind === 'tree' && at < items.length; at += 9) {
        if (Math.abs(items[at]) < ground.size / 2 - 1 && Math.abs(items[at + 2]) < ground.length / 2 - 1) {
          const [shade, litter] = contactAt(items[at], items[at + 2]);
          expect(shade).toBeGreaterThan(120);
          expect(litter).toBeGreaterThan(120);
        }
      }
    }
    const clear = contacts.values.filter((value, index) => index % 2 === 0 && value === 0).length;
    expect(clear / (contacts.values.length / 2)).toBeGreaterThan(0.5);
  });

  it('has the slope of the ground there', () => {
    for (const [x, z] of [[10, 20], [-40, 5], [55, -60]]) {
      const { slope, color } = footingAt(ground, x, z);
      expect(slope[0]).toBeCloseTo((groundHeight(ground, x + 1, z) - groundHeight(ground, x - 1, z)) / 2, 0);
      expect(slope[1]).toBeCloseTo((groundHeight(ground, x, z + 1) - groundHeight(ground, x, z - 1)) / 2, 0);
      expect(color.every((part) => part >= 0 && part <= 1)).toBe(true);
    }
  });

  it('lies within the range told for its surroundings', () => {
    const [low, high] = groundRange(ground, 0, 0, 20);
    for (let x = -14; x <= 14; x += 2) {
      for (let z = -14; z <= 14; z += 2) {
        expect(groundHeight(ground, x, z)).toBeGreaterThanOrEqual(low - 1e-3);
        expect(groundHeight(ground, x, z)).toBeLessThanOrEqual(high + 1e-3);
      }
    }
  });
});

it('keeps the exact noise in a picture that repeats without a seam', () => {
  const noise = periodicNoise(8, 8);
  const texels = Math.sqrt(noise.length);
  expect(texels).toBe(64);
  for (const [column, row] of [[3, 5], [20, 41], [50, 12]]) {
    expect(noise[row * texels + column]).toBeCloseTo(gradientNoise((column + 0.5) / 8, (row + 0.5) / 8), 5);
  }
  const step = (a: number, b: number): number => Math.abs(noise[a] - noise[b]);
  let inside = 0;
  let across = 0;
  for (let row = 0; row < texels; row += 1) {
    across = Math.max(across, step(row * texels, row * texels + texels - 1));
    for (let column = 1; column < texels; column += 1) {
      inside = Math.max(inside, step(row * texels + column, row * texels + column - 1));
    }
  }
  expect(across).toBeLessThanOrEqual(inside * 1.2);
});
