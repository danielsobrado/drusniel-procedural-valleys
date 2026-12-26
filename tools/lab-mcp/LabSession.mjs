import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';

/** Minutes without a call after which the browser and the server are closed. */
const IDLE_MINUTES = 5;
/** Folders whose code grows plants and land; what the browser keeps of them is only good for one version. */
const GROWING = ['core', 'trees', 'understory', 'valley'];
const HIDE_PANELS = '.app-shell > :not(.viewport), .viewport > :not(canvas) { display: none !important } .viewport { position: fixed !important; inset: 0 }';

/** Stop the page from drawing while nobody asks, which would keep the graphics card busy, or let it go on. */
const rest = (tab, still) => tab?.evaluate((quiet) => window.valleyLab?.stage.rest(quiet), still).catch(() => undefined);

/**
 * The Lab in a browser without a window, kept open between calls and closed when
 * nobody asks for it. When a file of the project has changed, the page is loaded
 * anew before the next call, so every picture shows the code as it is.
 */
export class LabSession {
  #root;
  #open = null;
  #queue = Promise.resolve();
  #idle = null;
  #stale = false;
  #configStale = false;
  #growthStale = false;

  constructor(root) {
    this.#root = root;
  }

  /** Run `work` with the page. Calls wait for each other, as they share one stage. */
  use(work) {
    const turn = this.#queue.then(async () => {
      clearTimeout(this.#idle);
      try {
        const once = async () => {
          const page = await this.#page();
          page.problems.length = 0;
          await rest(page.tab, false);
          const result = await work(page.tab);
          return { result, problems: [...new Set(page.problems)] };
        };
        return await once().catch(async (error) => {
          // A computer short of memory ends the page, and Vite loads it anew when it finds a package late; a new one can go on.
          if (!/crashed|has been closed|context was destroyed/.test(error.message)) {
            throw error;
          }
          await this.close();
          return once();
        });
      } finally {
        await rest(this.#open?.tab, true);
        this.#idle = setTimeout(() => void this.close(), IDLE_MINUTES * 60_000);
      }
    });
    this.#queue = turn.catch(() => undefined);
    return turn;
  }

  async close() {
    clearTimeout(this.#idle);
    const open = this.#open;
    this.#open = null;
    await open?.browser.close().catch(() => undefined);
    await open?.server.close().catch(() => undefined);
    if (open?.profile) {
      await rm(open.profile, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined);
    }
  }

  async #page() {
    if (this.#open !== null && (this.#open.tab.isClosed() || this.#open.crashed || !this.#open.browser.browser()?.isConnected() || this.#growthStale)) {
      await this.close();
    }
    if (this.#open === null) {
      this.#growthStale = false;
      this.#open = await this.#start();
      this.#stale = true;
    }
    const open = this.#open;
    if (this.#stale) {
      this.#stale = false;
      open.problems.length = 0;
      if (this.#configStale) {
        this.#configStale = false;
        await promisify(execFile)(process.execPath, [resolve(this.#root, 'scripts/generate-lab-config.mjs')], { cwd: this.#root });
      }
      try {
        await open.tab.goto(open.url);
        await open.tab.waitForFunction(() => window.valleyLab !== undefined || document.querySelector('.fatal, vite-error-overlay') !== null);
        if (await open.tab.evaluate(() => window.valleyLab === undefined)) {
          throw new Error('it did not start');
        }
        await open.tab.evaluate(() => window.valleyLab.ready);
        await open.tab.addStyleTag({ content: HIDE_PANELS });
        await open.tab.evaluate(() => {
          const { stage } = window.valleyLab;
          stage.setInsets({ top: 0, right: 0, bottom: 0, left: 0 });
          // Shaders are made in small steps to keep a page alive. Nobody waits at this one, and all at once is three times as fast.
          stage.picture.compile = async () => undefined;
        });
      } catch (error) {
        this.#stale = true;
        throw new Error(`The Lab could not be opened: ${error.message}\n${open.problems.join('\n')}`);
      }
    }
    return open;
  }

  async #start() {
    // Standard output belongs to the protocol, so the server must not write there.
    const server = await createServer({ root: this.#root, logLevel: 'silent', clearScreen: false, server: { host: '127.0.0.1', port: 5391, strictPort: false, hmr: false } });
    await server.listen();
    const [folder, config, generated] = ['src', 'config', 'src/config/lab.generated.json'].map((name) => resolve(this.#root, name));
    server.watcher.on('all', (_, file) => {
      const path = resolve(file);
      if (path.startsWith(config) || (path.startsWith(folder) && path !== generated)) {
        this.#stale = true;
        this.#configStale ||= path.startsWith(config);
        this.#growthStale ||= GROWING.some((name) => path.startsWith(join(folder, name) + sep));
      }
    });
    let browser;
    const profile = await mkdtemp(join(tmpdir(), 'valley-lab-'));
    try {
      browser = await chromium.launchPersistentContext(profile, { viewport: { width: 1100, height: 700 }, channel: process.env.LAB_BROWSER ?? 'msedge', args: ['--enable-unsafe-webgpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
      const tab = browser.pages()[0] ?? (await browser.newPage());
      tab.setDefaultTimeout(60_000);
      const open = { server, browser, tab, profile, url: `${server.resolvedUrls.local[0]}?cache`, problems: [], crashed: false };
      tab.on('crash', () => (open.crashed = true));
      tab.on('pageerror', ({ message }) => open.problems.push(message.slice(0, 600)));
      tab.on('console', (message) => message.type() === 'error' && open.problems.push(message.text().slice(0, 600)));
      return open;
    } catch (error) {
      await browser?.close();
      await server.close();
      throw error;
    }
  }
}
