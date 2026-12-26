// An MCP server that shows the Lab to an assistant: pictures, comparisons and frame times.
//   node tools/lab-mcp/server.mjs
import { writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { holdWind, joinPictures, listNames, measureFrame, readSettings, readStage, setStage } from './inPage.mjs';
import { LabSession } from './LabSession.mjs';
import { makeLineup, readViews, sheetOf, takeTour } from './tour.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const session = new LabSession(root);
/** Pictures kept by name, with what they show, to compare with later code. */
const kept = new Map();
const keptTours = new Map();

const point = z.array(z.number()).length(3);
const settings = z.record(z.string(), z.union([z.number(), z.string(), z.boolean()]));
const stage = {
  kind: z.enum(['preset', 'scene', 'species']).default('scene').describe('What `id` names; lab_list has them all'),
  id: z.string().default('oak-vale').describe('For example oak-vale (scene), autumn-maple (preset) or oak (species)'),
  mode: z.enum(['plant', 'grove', 'valley', 'walk', 'lab']).optional().describe('Leave out for its own; walk is a scene at eye height'),
  settings: settings.optional().describe('Values by setting id, such as {"light.rays": 1.5, "features.footShade": false}'),
  camera: z.object({ position: point, target: point, aboveGround: z.boolean().default(false).describe('Heights are metres above the ground there') }).optional().describe('Not in walk')
};
const size = {
  width: z.number().int().min(300).max(1920).default(1100),
  height: z.number().int().min(300).max(1200).default(700)
};

const request = ({ kind, id, mode, settings: values, camera }) => ({ show: { kind, id }, mode, settings: values, camera });
const text = (value) => ({ type: 'text', text: value });
const image = (data) => ({ type: 'image', data, mimeType: 'image/jpeg' });
const notes = (problems) => (problems.length === 0 ? [] : [text(`The page reported:\n${problems.join('\n')}`)]);

/** One picture with the wind held still, once shaders and levels have settled. */
async function shoot(tab) {
  await tab.evaluate(holdWind, true);
  await tab.waitForTimeout(600);
  const picture = (await tab.screenshot({ type: 'jpeg', quality: 88 })).toString('base64');
  await tab.evaluate(holdWind, false);
  return picture;
}

async function show(tab, wanted, { width, height }) {
  await tab.setViewportSize({ width, height });
  await tab.evaluate(setStage, wanted);
  return { picture: await shoot(tab), facts: await tab.evaluate(readStage) };
}

async function save(file, data) {
  if (file === undefined) {
    return [];
  }
  if (!isAbsolute(file) || !/\.jpe?g$/i.test(file)) {
    throw new Error('`file` has to be a full path that ends in .jpg.');
  }
  await writeFile(file, Buffer.from(data, 'base64'), { flag: 'wx' });
  return [text(`Saved ${file}`)];
}

const file = z.string().optional().describe('Also save it here: a full path to a new .jpg');
const server = new McpServer({ name: 'valley-lab', version: '1.0.0' });
const reads = { readOnlyHint: true, openWorldHint: false };

server.registerTool(
  'lab_list',
  {
    description: 'List what the Procedural Valley Lab can show: presets, scenes, species, or settings with their values and ranges. Settings are those of what is on stage.',
    inputSchema: { what: z.enum(['presets', 'scenes', 'species', 'settings']), search: z.string().optional().describe('Only lines with this text') },
    annotations: reads
  },
  async (wanted) => {
    const { result, problems } = await session.use((tab) => tab.evaluate(listNames, wanted));
    return { content: [text(result.join('\n') || 'Nothing matches.'), ...notes(problems)] };
  }
);

server.registerTool(
  'lab_picture',
  {
    description: 'Picture a plant, scene or preset of the Lab with the code as it is now. `keep` remembers the picture under a name, so lab_compare can show what a change to the code did.',
    inputSchema: { ...stage, ...size, keep: z.string().optional().describe('Name to remember it by until the server ends'), file }
  },
  async (input) => {
    const wanted = request(input);
    const { result, problems } = await session.use((tab) => show(tab, wanted, input));
    if (input.keep !== undefined) {
      kept.set(input.keep, { wanted, size: { width: input.width, height: input.height }, picture: result.picture });
    }
    return { content: [image(result.picture), text(JSON.stringify(result.facts)), ...(await save(input.file, result.picture)), ...notes(problems)] };
  }
);

server.registerTool(
  'lab_compare',
  {
    description: 'Two pictures side by side from the same place. With `kept`: a remembered picture on the left and the same view with the code of now on the right. Otherwise the view without `change` on the left and with it on the right.',
    inputSchema: { kept: z.string().optional().describe('Name given to lab_picture as `keep`'), ...stage, change: settings.optional().describe('Settings for the right picture'), ...size, file }
  },
  async (input) => {
    const before = input.kept === undefined ? null : kept.get(input.kept);
    if (before === undefined) {
      throw new Error(`No picture is kept as "${input.kept}". Kept: ${[...kept.keys()].join(', ') || 'none'}.`);
    }
    if (before === null && input.change === undefined) {
      throw new Error('Give `kept` or `change`.');
    }
    const { result, problems } = await session.use(async (tab) => {
      const first = before ?? (await show(tab, request(input), input));
      let second;
      if (before === null) {
        await tab.evaluate(setStage, { again: true, settings: input.change });
        second = { picture: await shoot(tab), facts: await tab.evaluate(readStage) };
      } else {
        second = await show(tab, { ...before.wanted, settings: { ...before.wanted.settings, ...input.change } }, before.size);
      }
      return { ...(await tab.evaluate(joinPictures, [first.picture, second.picture])), facts: second.facts };
    });
    const share = result.changed === null ? '' : ` ${result.changed}% of the pixels differ.`;
    return { content: [image(result.data), text(`Left: before. Right: after.${share} ${JSON.stringify(result.facts)}`), ...(await save(input.file, result.data)), ...notes(problems)] };
  }
);

server.registerTool(
  'lab_measure',
  {
    description: 'Milliseconds a frame takes. With `change`, the view without and with it in turn. Other programs that use the graphics card disturb it, so trust only differences larger than the spread.',
    inputSchema: { ...stage, change: settings.optional(), rounds: z.number().int().min(1).max(5).default(3), ...size }
  },
  async (input) => {
    const { result, problems } = await session.use(async (tab) => {
      await tab.setViewportSize({ width: input.width, height: input.height });
      await tab.evaluate(setStage, request(input));
      const before = [];
      const after = [];
      const change = input.change;
      const own = change === undefined ? {} : await tab.evaluate(readSettings, Object.keys(change));
      for (let round = 0; round < input.rounds; round += 1) {
        before.push(await tab.evaluate(measureFrame, 3));
        if (change !== undefined) {
          await tab.evaluate(setStage, { again: true, settings: change });
          after.push(await tab.evaluate(measureFrame, 3));
          await tab.evaluate(setStage, { again: true, settings: own });
        }
      }
      return { before, after, facts: await tab.evaluate(readStage) };
    });
    const line = (name, times) => `${name}: ${times.map((time) => time.toFixed(1)).join(', ')} ms`;
    const lines = input.change === undefined ? [line('Frame', result.before)] : [line('Without', result.before), line('With', result.after)];
    return { content: [text([...lines, JSON.stringify(result.facts)].join('\n')), ...notes(problems)] };
  }
);

const names = z.array(z.string()).min(1).optional().describe('Names from tools/lab-mcp/views.json; all of them when left out');
const tourSize = { width: 1000, height: 562 };

server.registerTool(
  'lab_tour',
  {
    description: 'The quickest way to judge a change: many views at player height, in one picture. `keep` remembers the tour; `against` shows a remembered one beside the code of now, view by view, with what changed and what it costs.',
    inputSchema: { views: names, settings: settings.optional().describe('Laid over the settings of every view'), measure: z.boolean().default(false).describe('Also time a frame of each view'), keep: z.string().optional(), against: z.string().optional(), file },
    annotations: { readOnlyHint: false, openWorldHint: false }
  },
  async (input) => {
    const before = input.against === undefined ? undefined : keptTours.get(input.against);
    if (input.against !== undefined && before === undefined) {
      throw new Error(`No tour is kept as "${input.against}". Kept: ${[...keptTours.keys()].join(', ') || 'none'}.`);
    }
    const views = await readViews(here, input.views);
    const shots = new Map();
    const { result, problems } = await session.use(async (tab) => {
      const tour = await takeTour(tab, views, { ...input, size: tourSize, show, shots });
      return { tour, ...(await sheetOf(tab, tour, before)) };
    });
    if (input.keep !== undefined) {
      keptTours.set(input.keep, result.tour);
    }
    return { content: [image(result.data), text(result.lines.join('\n')), ...(await save(input.file, result.data)), ...notes(problems)] };
  }
);

server.registerTool(
  'lab_lineup',
  {
    description: 'Prepare a blind critique: views of the Lab shuffled among pictures from a folder, cut to one size and without names. The answers are written beside the new folder; do not show them to the critics.',
    inputSchema: { views: names, references: z.string().describe('Full path of a folder with pictures to stand among'), take: z.number().int().min(1).max(30).default(10).describe('How many of them'), out: z.string().describe('Full path of the folder to make') }
  },
  async ({ views, references, take, out }) => {
    if (!isAbsolute(references) || !isAbsolute(out)) {
      throw new Error('`references` and `out` have to be full paths.');
    }
    const wanted = await readViews(here, views);
    const shots = new Map();
    const { result, problems } = await session.use(async (tab) => makeLineup(tab, await takeTour(tab, wanted, { size: tourSize, show, shots }), references, out, take));
    return { content: [text(`${result.count} pictures in ${out}. Answers: ${result.key}`), ...notes(problems)] };
  }
);

async function stop() {
  await session.close();
  process.exit(0);
}
process.stdin.on('end', stop);
process.stdin.on('close', stop);
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
await server.connect(new StdioServerTransport());
