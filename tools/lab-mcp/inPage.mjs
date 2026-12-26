// Functions that run inside the Lab's page. Each is sent there as text, so none may use anything outside itself.

/** Set the stage as asked: a starting point, settings by their id, and where the camera stands. */
export async function setStage({ show, mode, settings, camera, again }) {
  const lab = window.valleyLab;
  const { controlGroups } = await import('/src/ui/ParameterCatalog.ts');
  const { stage, director, state } = lab;
  Object.defineProperty(stage, 'steady', { get: () => true, set() {}, configurable: true });
  // Growing a scene is most of the wait, so one that stands with the same settings stays.
  const standing = JSON.stringify([show, mode, settings]);
  if (!again && window.standing !== standing) {
    window.standing = '';
    if (state.state.quality !== 'high') {
      state.update((draft) => (draft.quality = 'high'));
    }
    await lab.pose(show, mode);
  }
  const problems = [];
  for (const [id, value] of Object.entries(settings ?? {})) {
    const control = controlGroups(state.state).flatMap(({ controls }) => controls).find((one) => one.id === id);
    if (control === undefined) {
      problems.push(`There is no setting "${id}" here; lab_list shows them.`);
      continue;
    }
    const { type, range, options } = control;
    const kind = type === 'toggle' ? 'boolean' : range !== undefined ? 'number' : 'string';
    if (typeof value !== kind) {
      problems.push(`"${id}" wants a ${kind}.`);
    } else if (range !== undefined && (value < range.min || value > range.max)) {
      problems.push(`"${id}" goes from ${range.min} to ${range.max}.`);
    } else if (options !== undefined && !options.some((option) => option.id === value)) {
      problems.push(`"${id}" is one of ${options.map((option) => option.id).join(', ')}.`);
    } else {
      state.update((draft) => control.write(draft, value));
    }
  }
  if (problems.length > 0) {
    throw new Error(problems.join(' '));
  }
  await lab.render();
  window.standing = again ? '' : standing;
  if (camera !== undefined) {
    if (state.state.mode === 'walk') {
      throw new Error('In walk the camera belongs to the walker; use mode "valley" to place it.');
    }
    const place = ([x, y, z]) => [x, camera.aboveGround ? director.land.heightAt(x, z) + y : y, z];
    stage.rig.set({ position: place(camera.position), target: place(camera.target) });
  }
}

/** Hold the wind at one moment, so that two pictures differ only by what was changed. */
export function holdWind(hold) {
  const { environment } = window.valleyLab.director.kit;
  if (hold) {
    environment.time.value = 3;
    environment.update = () => {};
  } else {
    delete environment.update;
  }
}

/** Where the camera is and what the frame draws. */
export function readStage() {
  const { stage } = window.valleyLab;
  const { position, target } = stage.rig.view();
  const round = (values) => values.map((value) => Math.round(value * 100) / 100);
  const { drawCalls, triangles } = stage.renderer.info.render;
  return { camera: { position: round(position), target: round(target) }, drawCalls, triangles };
}

/** Best milliseconds a frame of several short runs. */
export async function measureFrame(runs) {
  const { stage } = window.valleyLab;
  let last = await stage.measure(10);
  for (let wait = 0; wait < 6; wait += 1) {
    const next = await stage.measure(10);
    const settled = Math.abs(next - last) < Math.max(0.4, last * 0.05);
    last = next;
    if (settled) {
      break;
    }
  }
  const times = [];
  for (let run = 0; run < runs; run += 1) {
    times.push(await stage.measure(12));
  }
  return Math.min(...times);
}

/** Names of starting points, or of settings with their values and ranges. */
export async function listNames({ what, search }) {
  const { controlGroups } = await import('/src/ui/ParameterCatalog.ts');
  const wanted = (search ?? '').toLowerCase();
  const matches = (text) => text.toLowerCase().includes(wanted);
  if (what !== 'settings') {
    const kind = { presets: 'preset', scenes: 'scene', species: 'species' }[what];
    return [...document.querySelectorAll('.tile')]
      .filter(({ dataset }) => dataset.kind === kind)
      .map((tile) => `${tile.dataset.id}: ${tile.textContent.trim().replace(/\s+/g, ' ')}`)
      .filter(matches);
  }
  const { state } = window.valleyLab.state;
  return controlGroups(state).flatMap(({ label, controls }) =>
    controls.map(({ id, label: own, range, options, read }) => {
      const limits = range !== undefined ? ` (${range.min} to ${range.max})` : options !== undefined ? ` (${options.map((option) => option.id).join(', ')})` : '';
      return `${id} = ${read(state)}${limits}: ${label}, ${own}`;
    })
  ).filter(matches);
}

/** Two pictures beside each other, and how much of them differs. */
export async function joinPictures([before, after]) {
  const [a, b] = await Promise.all([before, after].map(async (data) => createImageBitmap(await (await fetch(`data:image/jpeg;base64,${data}`)).blob())));
  const canvas = Object.assign(document.createElement('canvas'), { width: a.width + b.width + 6, height: Math.max(a.height, b.height) });
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(a, 0, 0);
  context.drawImage(b, a.width + 6, 0);
  let changed = null;
  if (a.width === b.width && a.height === b.height) {
    const [one, two] = [0, a.width + 6].map((x) => context.getImageData(x, 0, a.width, a.height).data);
    let count = 0;
    for (let at = 0; at < one.length; at += 4) {
      count += Math.abs(one[at] - two[at]) + Math.abs(one[at + 1] - two[at + 1]) + Math.abs(one[at + 2] - two[at + 2]) > 36 ? 1 : 0;
    }
    changed = Math.round((count / (one.length / 4)) * 1000) / 10;
  }
  return { data: canvas.toDataURL('image/jpeg', 0.86).split(',')[1], changed };
}

/** Values of some settings, to return to them. */
export async function readSettings(ids) {
  const { controlGroups } = await import('/src/ui/ParameterCatalog.ts');
  const { state } = window.valleyLab.state;
  const controls = controlGroups(state).flatMap((group) => group.controls);
  return Object.fromEntries(ids.map((id) => [id, controls.find((control) => control.id === id)?.read(state)]).filter(([, value]) => value !== undefined));
}

/** Pictures in rows, each with its name. */
export async function layOut({ cells, columns, width }) {
  const pictures = await Promise.all(cells.map(async ({ data }) => createImageBitmap(await (await fetch(`data:image/jpeg;base64,${data}`)).blob())));
  const height = Math.round((width * pictures[0].height) / pictures[0].width);
  const canvas = Object.assign(document.createElement('canvas'), { width: columns * width, height: Math.ceil(cells.length / columns) * height });
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.font = 'bold 15px sans-serif';
  cells.forEach(({ label }, index) => {
    const [x, y] = [(index % columns) * width, Math.floor(index / columns) * height];
    context.drawImage(pictures[index], x, y, width, height);
    context.fillStyle = '#000a';
    context.fillRect(x, y, context.measureText(label).width + 10, 21);
    context.fillStyle = '#fff';
    context.fillText(label, x + 5, y + 16);
  });
  return canvas.toDataURL('image/jpeg', 0.84).split(',')[1];
}

/** The middle of a picture at a set size, with nothing left of the file it came from. */
export async function cutPicture({ data, type, width, height }) {
  const picture = await createImageBitmap(await (await fetch(`data:image/${type};base64,${data}`)).blob());
  const scale = Math.max(width / picture.width, height / picture.height);
  const [w, h] = [picture.width * scale, picture.height * scale];
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(picture, (width - w) / 2, (height - h) / 2, w, h);
  return canvas.toDataURL('image/jpeg', 0.88).split(',')[1];
}
