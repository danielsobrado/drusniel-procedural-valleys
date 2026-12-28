import { Group, Object3D, PerspectiveCamera, Scene, type WebGPURenderer } from 'three/webgpu';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { projectFrom, type ProjectState } from '../src/app/ProjectState';
import { SceneDirector } from '../src/app/SceneDirector';
import { Stage } from '../src/engine/Stage';
import { buildValley, findValley, VegetationBuilder, type ValleyRecipe } from '../src/library';
import { ValleyScene } from '../src/library/three/ValleyScene';
import { ValleyWorld } from '../src/library/three/ValleyWorld';
import { VegetationKit } from '../src/library/three/VegetationKit';
import type { VegetationRequest } from '../src/library/vegetationMessages';
import { generatePlant } from '../src/understory/plants';

/** Ground, water and one kind of fern: enough to tell scenes apart, and quick to make. */
const { recipe: vale } = findValley('oak-vale');
const small: ValleyRecipe = { ...vale, understory: vale.understory.slice(0, 1), trees: [], shrubs: [] };
const grown = buildValley(small);
const wet = grown.valley.ground.water!;
const dry = { ...grown, valley: { ...grown.valley, ground: { ...grown.valley.ground, water: null } } };

/** Things begun and not yet ended. */
interface Task {
  readonly name: string;
  readonly signal: AbortSignal | undefined;
  done(result?: unknown): void;
  fail(error: Error): void;
}

const soon = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

const builds: Task[] = [];
const fakeBuilder = {
  stopped: false,
  build: (kind: string, job: { recipe?: { seed: number }; id?: string }, { signal }: { signal?: AbortSignal } = {}) =>
    new Promise((resolve, reject) => {
      signal?.addEventListener('abort', () => reject(signal.reason as Error));
      builds.push({ name: `${kind} ${job.id ?? job.recipe?.seed}`, signal, done: resolve, fail: reject });
    })
};
vi.mock('../src/app/createBuilder', () => ({ createBuilder: () => fakeBuilder }));

const last = (tasks: readonly Task[]): Task => tasks[tasks.length - 1];

function lab() {
  const compiles: Task[] = [];
  const scene = new Scene();
  const kit = new VegetationKit(undefined, 128);
  // Pictures of trees need a graphics card.
  kit.useBillboards = () => undefined;
  const stage = {
    scene,
    camera: new PerspectiveCamera(),
    height: 800,
    sun: { hazeReach: 0, sky: { mesh: {} } },
    walk: { active: false },
    setLight: () => undefined,
    setQuality: () => undefined,
    renewShaders: () => Promise.resolve(),
    compile: (object: Object3D, signal: AbortSignal) => new Promise<void>((resolve, reject) => compiles.push({ name: object.name, signal, done: () => resolve(), fail: reject }))
  };
  const director = new SceneDirector(stage as unknown as Stage, kit);
  const errors: unknown[] = [];
  director.onError = (error) => errors.push(error);
  const valleys = (): Object3D[] => scene.children.filter(({ name }) => name === 'valley');
  return { director, compiles, kit, errors, valleys, water: () => kit.environment.waterLevel.value as number };
}

const valley = (id: string, change: (state: ProjectState) => void = () => undefined): ProjectState => {
  const state = projectFrom({ kind: 'scene', id });
  state.mode = 'valley';
  change(state);
  return state;
};
const A = valley('oak-vale');
const B = valley('spruce-gorge');
const C = valley('acacia-plain');

/** Let what is asked for come on stage. */
async function settle({ compiles }: ReturnType<typeof lab>, result: unknown = grown): Promise<void> {
  await soon();
  last(builds).done(result);
  await soon();
  last(compiles).done();
}

beforeEach(() => {
  builds.length = 0;
});

describe('changing scenes in the Lab', () => {
  it('gives up a scene still being grown when another is asked for', async () => {
    const here = lab();
    void here.director.show(A);
    await settle(here);
    await soon();
    const [first] = here.valleys();
    const shown = here.director.show(B);
    await soon();
    void here.director.show(C);
    await soon();
    expect(builds[1].signal?.aborted).toBe(true);
    expect(here.compiles).toHaveLength(1);
    expect(here.valleys()).toEqual([first]);
    await settle(here);
    await shown;
    expect(here.valleys()).toHaveLength(1);
    expect(here.valleys()[0]).not.toBe(first);
    expect(here.errors).toEqual([]);
  });

  it('keeps the scene that stands when one goes back to it, also while shaders are made', async () => {
    const here = lab();
    void here.director.show(A);
    await settle(here, grown);
    await soon();
    const [first] = here.valleys();
    expect(here.water()).toBeCloseTo(wet);
    const disposed = vi.spyOn(ValleyScene.prototype, 'dispose');
    const shown = here.director.show(B);
    await soon();
    last(builds).done(dry);
    await soon();
    // The land that stands is the one walked on, and lights and water stay its own, until the swap.
    expect(here.compiles).toHaveLength(2);
    expect(here.water()).toBeCloseTo(wet);
    void here.director.show(A);
    expect(last(here.compiles).signal?.aborted).toBe(true);
    last(here.compiles).done();
    await shown;
    expect(here.valleys()).toEqual([first]);
    expect(here.water()).toBeCloseTo(wet);
    expect(builds).toHaveLength(2);
    expect(disposed).toHaveBeenCalledTimes(1);
    expect((disposed.mock.contexts[0] as ValleyScene).object).not.toBe(first);
    disposed.mockRestore();
    // What was given up is grown anew when it is wanted after all.
    void here.director.show(B);
    await settle(here, dry);
    await soon();
    expect(here.valleys()[0]).not.toBe(first);
    expect(here.water()).toBe(-1e4);
  });

  it('shows each finished step of a change to the same scene', async () => {
    const here = lab();
    void here.director.show(A);
    await settle(here);
    await soon();
    const [first] = here.valleys();
    const shown = here.director.show(valley('oak-vale', (state) => (state.valley.seed = 100)));
    await soon();
    void here.director.show(valley('oak-vale', (state) => (state.valley.seed = 101)));
    void here.director.show(valley('oak-vale', (state) => (state.valley.seed = 102)));
    expect(last(builds).signal?.aborted).toBe(false);
    await settle(here);
    await soon();
    const [second] = here.valleys();
    expect(second).not.toBe(first);
    await settle(here);
    await shown;
    expect(here.valleys()[0]).not.toBe(second);
    expect(builds.map(({ name }) => name).slice(1)).toEqual(['valley 100', 'valley 102']);
  });

  it('brings land and plant on stage together, and frees one when the other fails', async () => {
    const here = lab();
    const fern = projectFrom({ kind: 'scene', id: 'oak-vale' });
    Object.assign(fern, { mode: 'plant', subject: { ...fern.subject, kind: 'plant', id: small.understory[0].id } });
    const meshes = [0, 1, 2, 3].map((level) => generatePlant(small.understory[0].id, level));
    const made = vi.spyOn(here.kit, 'plantLayer');
    const stands: unknown[] = [];
    here.director.onStand = (stand) => stands.push(stand);
    const failed = here.director.show(fern);
    await soon();
    builds[1].done(meshes);
    await soon();
    const freed = vi.spyOn(made.mock.results[0].value as { dispose(): void }, 'dispose');
    builds[0].fail(new Error('no land'));
    await failed;
    expect(freed).toHaveBeenCalledTimes(1);
    expect(here.errors).toEqual([new Error('no land')]);
    expect(stands).toEqual([]);

    const shown = here.director.show(fern);
    await soon();
    builds[2].done(grown);
    builds[3].done(meshes);
    await soon();
    here.compiles[0].done();
    await soon();
    expect([here.valleys().length, stands.length]).toEqual([0, 0]);
    here.compiles[1].done();
    await shown;
    expect([here.valleys().length, stands.length]).toEqual([1, 1]);
  });

  it('keeps the scene that stands, and says so, when shaders cannot be made', async () => {
    const here = lab();
    void here.director.show(A);
    await settle(here);
    await soon();
    const [first] = here.valleys();
    const shown = here.director.show(B);
    await soon();
    last(builds).done(dry);
    await soon();
    last(here.compiles).fail(new Error('no shaders'));
    await shown;
    expect(here.errors).toEqual([new Error('no shaders')]);
    expect(here.valleys()).toEqual([first]);
    expect(here.water()).toBeCloseTo(wet);
    // It is not taken for shown, so it can be tried again.
    void here.director.show(B);
    await settle(here, dry);
    await soon();
    expect(here.valleys()[0]).not.toBe(first);
  });

  it('hears a wish made at the very end of the one before', async () => {
    const here = lab();
    let next: Promise<void> | null = null;
    here.director.onBusy = (busy) => {
      if (!busy && next === null) {
        next = here.director.show(B);
      }
    };
    void here.director.show(A);
    await settle(here);
    await soon();
    expect(builds).toHaveLength(2);
    await settle(here);
    await next;
    expect(here.valleys()).toHaveLength(1);
  });
});

describe('making shaders', () => {
  const group = new Group().add(...['ground', 'grass', 'water'].map((name) => Object.assign(new Object3D(), { name })));
  const compile = (one: (child: Object3D) => Promise<void>, signal: AbortSignal): Promise<void> =>
    Stage.prototype.compile.call({ isWebGPU: true, picture: { compile: one } } as unknown as Stage, group, signal);

  it('stops after the part it is at when they are no longer wanted', async () => {
    const end = new AbortController();
    const made: string[] = [];
    const work = compile(async ({ name }) => {
      made.push(name);
      if (name === 'grass') {
        end.abort();
      }
    }, end.signal);
    const error: unknown = await work.catch((reason: unknown) => reason);
    expect(end.signal.aborted).toBe(true);
    expect(error).toBe(end.signal.reason);
    expect(made).toEqual(['ground', 'grass']);
  });

  it('tells which part failed, and where', async () => {
    const work = compile(({ name }) => (name === 'water' ? Promise.reject(new Error('too many textures')) : Promise.resolve()), new AbortController().signal);
    await expect(work).rejects.toThrow('No shaders for "water" with WebGPU: too many textures');
  });
});

describe('changing valleys in a game', () => {
  it('opens only the last one asked for, and null for those before, even one that fails', async () => {
    const world = new ValleyWorld({ renderer: { shadowMap: {} } as unknown as WebGPURenderer, scene: new Scene(), builder: fakeBuilder as unknown as VegetationBuilder });
    const definition = { ...findValley('oak-vale'), start: { x: 0, z: 0, yaw: 0, pitch: 0 } };
    const [one, two] = [world.open(definition), world.open(definition)];
    expect(builds[0].signal?.aborted).toBe(true);
    await expect(one).resolves.toBeNull();
    builds[1].done(grown);
    const open = await two;
    expect(world.valley).toBe(open);
    const bad = world.open(definition);
    builds[2].fail(new Error('no land'));
    await expect(bad).rejects.toThrow('no land');
    expect(world.valley).toBe(open);
    const late = world.open(definition);
    world.dispose();
    await expect(late).resolves.toBeNull();
    expect(world.valley).toBeNull();
  });
});

describe('giving up a build', () => {
  it('rejects at once, grows no plants for it, and lets the worker finish what it does', async () => {
    const asked: VegetationRequest[] = [];
    const worker = Object.assign(new EventTarget(), { postMessage: (request: VegetationRequest) => asked.push(request), terminate: () => undefined });
    const reply = (id: number, result: unknown): boolean => worker.dispatchEvent(new MessageEvent('message', { data: { id, result } }));
    const builder = new VegetationBuilder(worker as unknown as Worker);
    const end = new AbortController();
    const given = builder.build('valley', { recipe: small }, { signal: end.signal });
    end.abort();
    await expect(given).rejects.toBe(end.signal.reason);
    await expect(builder.build('valley', { recipe: small }, { signal: end.signal })).rejects.toBe(end.signal.reason);
    reply(0, grown.valley);
    await soon();
    expect(asked).toHaveLength(1);
    const next = builder.build('plant', { id: small.understory[0].id, levels: [0] }, { signal: new AbortController().signal });
    reply(1, []);
    await expect(next).resolves.toEqual([]);
  });
});
