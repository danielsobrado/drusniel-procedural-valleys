// Renders the pictures of the library shelves with the Lab itself, without a window.
//   node scripts/render-thumbnails.mjs [--only kind-id,...] [--sheet file.png] [--size 320] [--url http://...] [--part 1/3] [--out folder]
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const option = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? fallback : process.argv[at + 1];
};
const only = option('only', '').split(',').filter(Boolean);
const sheet = option('sheet');
const size = Number(option('size', '320'));
const mode = option('mode');
const [part, parts] = option('part', '1/1').split('/').map(Number);
const [width, height] = option('view', '640x640').split('x').map(Number);

// Its own server, which must not reload pages when files change during the run.
const port = Number(option("port", "5189")) + part;
const server =
  option('url') === undefined
    ? await createServer({ root, server: { port, strictPort: true, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' })
    : null;
await server?.listen();
const url = option('url', `http://127.0.0.1:${port}/`);
const browser = await chromium.launch({ channel: option('channel', 'msedge'), args: ['--enable-unsafe-webgpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('console', (message) => message.type() === 'error' && console.error(message.text()));
  page.on('pageerror', (error) => console.error(error.message));
  await page.goto(url);
  await page.waitForFunction(() => window.valleyLab !== undefined, undefined, { timeout: 60_000 });
  const names = await page.evaluate(() =>
    [...document.querySelectorAll('.tile')].map(({ dataset }) => ({ kind: dataset.kind, id: dataset.id }))
  );
  const wanted = names.filter(({ kind, id }) => only.length === 0 || only.includes(`${kind}-${id}`)).filter((_, index) => index % parts === part - 1);
  await page.addStyleTag({ content: '.app-shell > :not(.viewport), .viewport > :not(canvas) { display: none !important } .viewport { position: fixed !important; inset: 0 }' });
  await page.waitForTimeout(300);
  const pictures = [];
  for (const { kind, id } of wanted) {
    const data = await page.evaluate(
      async ({ kind, id, size, mode }) => {
        const lab = window.valleyLab;
        lab.stage.setInsets({ top: 0, right: 0, bottom: 0, left: 0 });
        await lab.pose({ kind, id }, mode);
        await new Promise((done) => setTimeout(done, 220));
        const picture = await createImageBitmap(await lab.stage.snapshot(size * 2));
        const canvas = document.createElement('canvas');
        const scale = size / Math.max(picture.width, picture.height);
        canvas.width = picture.width * scale;
        canvas.height = picture.height * scale;
        const context = canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(picture, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/webp', 0.82);
      },
      { kind, id, size, mode }
    );
    pictures.push({ name: `${kind}-${id}`, data });
  }
  if (sheet === undefined) {
    const folder = resolve(root, option('out', 'public/thumbnails'));
    await mkdir(folder, { recursive: true });
    await Promise.all(pictures.map(({ name, data }) => writeFile(resolve(folder, `${name}.webp`), Buffer.from(data.split(',')[1], 'base64'))));
  } else {
    const board = await browser.newPage({ viewport: { width: Math.min(pictures.length, Number(option('columns', '6'))) * (size + 4), height: 200 } });
    await board.setContent(
      `<body style="margin:0;background:#111;display:flex;flex-wrap:wrap;gap:4px;font:12px sans-serif;color:#fff">${pictures
        .map(({ name, data }) => `<div style="position:relative"><img src="${data}" style="display:block"><b style="position:absolute;left:4px;top:3px;text-shadow:0 0 3px #000">${name}</b></div>`)
        .join('')}</body>`
    );
    await board.screenshot({ path: sheet, fullPage: true });
  }
  console.log(`${pictures.length} pictures`);
} finally {
  await browser.close();
  await server?.close();
}
