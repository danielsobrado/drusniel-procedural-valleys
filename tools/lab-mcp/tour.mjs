import { readFile, mkdir, readdir, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { randomInt } from 'node:crypto';
import { cutPicture, joinPictures, layOut, measureFrame } from './inPage.mjs';

/** Named places a player would stand at, read anew each time so they can be edited while the server runs. */
export async function readViews(folder, names) {
  const views = JSON.parse(await readFile(join(folder, 'views.json'), 'utf8'));
  const wanted = names ?? Object.keys(views);
  const unknown = wanted.filter((name) => views[name] === undefined);
  if (unknown.length > 0) {
    throw new Error(`There is no view called ${unknown.join(', ')}. Views: ${Object.keys(views).join(', ')}.`);
  }
  return wanted.map((name) => {
    const { id, kind = 'scene', mode, settings, camera } = views[name];
    return { name, wanted: { show: { kind, id }, mode, settings, camera } };
  });
}

/** Go round the views; those of one scene follow each other, so that it is grown once. `shots` holds what an interrupted tour has already seen. */
export async function takeTour(tab, views, { settings, measure, size, show, shots = new Map() }) {
  const order = [...views].sort((a, b) => a.wanted.show.id.localeCompare(b.wanted.show.id));
  for (const { name, wanted } of order.filter((view) => !shots.has(view.name))) {
    const { picture, facts } = await show(tab, { ...wanted, settings: { ...wanted.settings, ...settings } }, size);
    shots.set(name, { picture, facts, ms: measure ? await tab.evaluate(measureFrame, 3) : null });
  }
  return new Map(views.map(({ name }) => [name, shots.get(name)]));
}

/** One picture of a whole tour; with an earlier one, pairs of before and after. */
export async function sheetOf(tab, tour, before) {
  const cells = [];
  const lines = [];
  for (const [name, { picture, facts, ms }] of tour) {
    const old = before?.get(name);
    if (old !== undefined) {
      const { changed } = await tab.evaluate(joinPictures, [old.picture, picture]);
      cells.push({ label: `${name}, before`, data: old.picture });
      lines.push(`${name}: ${changed ?? '?'}% changed${ms === null ? '' : `, ${old.ms?.toFixed(1) ?? '?'} to ${ms.toFixed(1)} ms`}, ${old.facts.drawCalls} to ${facts.drawCalls} calls, ${millions(old)} to ${millions({ facts })} M triangles`);
    } else {
      lines.push(`${name}: ${ms === null ? '' : `${ms.toFixed(1)} ms, `}${facts.drawCalls} calls, ${millions({ facts })} M triangles`);
    }
    cells.push({ label: name, data: picture });
  }
  const columns = before === undefined ? (cells.length < 5 ? 2 : 3) : cells.length > 8 ? 4 : 2;
  return { data: await tab.evaluate(layOut, { cells, columns, width: Math.floor(1920 / columns) }), lines };
}

const millions = ({ facts }) => (facts.triangles / 1e6).toFixed(2);

/**
 * Our views among pictures of others in a random order, all cut alike and without
 * names, so that a critic cannot tell whose they are. The answers go to a file
 * beside the folder, not in it.
 */
export async function makeLineup(tab, tour, references, out, take) {
  const found = (await readdir(references)).filter((name) => /\.(jpe?g|png)$/i.test(name)).map((name) => join(references, name));
  const entries = [...tour].map(([name, { picture }]) => ({ from: `ours: ${name}`, data: picture, type: 'jpeg' }));
  for (const file of shuffle(found).slice(0, take)) {
    entries.push({ from: basename(file), data: (await readFile(file)).toString('base64'), type: /png$/i.test(file) ? 'png' : 'jpeg' });
  }
  await mkdir(out);
  const answers = {};
  for (const [index, { from, data, type }] of shuffle(entries).entries()) {
    const name = `picture-${String(index + 1).padStart(2, '0')}.jpg`;
    await writeFile(join(out, name), Buffer.from(await tab.evaluate(cutPicture, { data, type, width: 1000, height: 562 }), 'base64'), { flag: 'wx' });
    answers[name] = from;
  }
  const key = `${resolve(out)}-answers.json`;
  await writeFile(key, JSON.stringify(answers, null, 2), { flag: 'wx' });
  return { count: entries.length, key };
}

function shuffle(list) {
  const mixed = [...list];
  for (let last = mixed.length - 1; last > 0; last -= 1) {
    const other = randomInt(last + 1);
    [mixed[last], mixed[other]] = [mixed[other], mixed[last]];
  }
  return mixed;
}
