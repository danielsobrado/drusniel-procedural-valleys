#!/usr/bin/env python3
"""Capture the running Lab without its interface.
capture.py PORT OUT.png KIND ID [--mode plant|grove|valley|walk|lab] [--size 960x540] [--quality high]
  [--light NAME] [--season NAME] [--pos x,y,z --target x,y,z] [--fov DEG] [--js "code"]
KIND is preset, scene or species. The draw loop is stopped after loading, so only the wanted frame is drawn. Heights in --pos and --target count from the ground. --js runs with `lab`.
--gpu draws with the graphics card in an installed Edge, in place of software in Playwright's Chromium."""
import argparse, asyncio, base64, json, time
from playwright.async_api import async_playwright

p = argparse.ArgumentParser()
for name in ('port', 'out', 'kind', 'id'): p.add_argument(name)
for name in ('mode', 'pos', 'target', 'js', 'light', 'season'): p.add_argument('--' + name)
p.add_argument('--size', default='960x540'); p.add_argument('--quality', default='high'); p.add_argument('--fov', type=float); p.add_argument('--gpu', action='store_true')
a = p.parse_args()
w, h = map(int, a.size.split('x'))
load = max(1, w / 480)  # Scenes load in a small window; only the kept frame is drawn at full size.
point = lambda text: [float(v) for v in text.split(',')] if text else None
HIDE = '.app-shell > :not(.viewport), .viewport > :not(canvas) { display: none !important } .viewport { position: fixed !important; inset: 0 }'
SHOOT = """async (o) => {
  const lab = window.valleyLab, { stage, director, state } = lab;
  Object.defineProperty(stage, 'steady', { get: () => true, set() {}, configurable: true });
  stage.renderer.setAnimationLoop(null);
  stage.setInsets({ top: 0, right: 0, bottom: 0, left: 0 });
  state.update((d) => (d.quality = o.quality));
  await lab.pose({ kind: o.kind, id: o.id }, o.mode ?? undefined);
  if (o.js) { await new (Object.getPrototypeOf(async function () {}).constructor)('lab', o.js)(lab); await lab.render(); }
  director.kit.environment.time.value = 3;
  director.kit.environment.update = () => {};
  if (o.pos) {
    const at = ([x, y, z]) => [x, director.land.heightAt(x, z) + y, z];
    stage.rig.set({ position: at(o.pos), target: at(o.target) });
  }
  if (o.fov) { stage.camera.fov = o.fov; stage.camera.updateProjectionMatrix(); }
  await stage.snapshot(Math.max(o.w, o.h)); // The first frame settles levels and shadows.
  stage.renderer.info.reset();
  const blob = await stage.snapshot(Math.max(o.w, o.h));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = ''; for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  const { drawCalls, triangles } = stage.renderer.info.render;
  return { png: btoa(text), view: stage.rig.view(), drawCalls, triangles, backend: stage.renderer.backend.constructor.name };
}"""

async def main():
  async with async_playwright() as pw:
    browser = await pw.chromium.launch(channel='msedge', args=['--use-angle=d3d11', '--ignore-gpu-blocklist']) if a.gpu else await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    page = await browser.new_page(viewport={'width': round(w / load), 'height': round(h / load)}); page.set_default_timeout(600000)
    page.on('pageerror', lambda e: print('PAGEERROR', str(e)[:400]))
    page.on('console', lambda m: print('CONSOLE', m.text[:300]) if m.type == 'error' else None)
    begin = time.time()
    await page.goto(f'http://127.0.0.1:{a.port}/?webgl&cache')
    await page.wait_for_function('window.valleyLab !== undefined'); await page.evaluate('() => window.valleyLab.ready')
    await page.add_style_tag(content=HIDE)
    r = await page.evaluate(SHOOT, dict(vars(a), w=w, h=h, pos=point(a.pos), target=point(a.target)))
    open(a.out, 'wb').write(base64.b64decode(r.pop('png'))); r['seconds'] = round(time.time() - begin)
    print(a.out, json.dumps(r)); await browser.close()
asyncio.run(main())
