import { ACESFilmicToneMapping, PerspectiveCamera, Scene, Timer, WebGPURenderer } from 'three/webgpu';
import { VALLEYS, VegetationBuilder } from '@drusniel/procedural-valleys';
import { ValleyWorld } from '@drusniel/procedural-valleys/three';

const EYE = 1.66;
const [WALK, RUN] = [2.6, 6.2];
const HELP = 'WASD or arrows walk, Shift runs, drag looks round';

const renderer = new WebGPURenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.toneMapping = ACESFilmicToneMapping;
document.body.append(renderer.domElement);
await renderer.init();

const scene = new Scene();
const camera = new PerspectiveCamera(58, 1, 0.1, 2000);
// Everything grows in workers, which keep it in the browser for the next visit.
const hire = (): Worker => new Worker(new URL('@drusniel/procedural-valleys/worker', import.meta.url), { type: 'module' });
const builder = new VegetationBuilder([hire(), hire()], { cacheBytes: 256 * 1024 * 1024 });
const world = new ValleyWorld({ renderer, scene, builder });

const walker = { x: 0, z: 0, yaw: 0, pitch: 0 };
const held = new Set<string>();
const note = document.querySelector<HTMLElement>('#note')!;
const choice = document.querySelector<HTMLSelectElement>('#scenes')!;
choice.append(...VALLEYS.map(({ id, label }) => new Option(label, id)));

/** Change to a scene. The one before stays until the new one has grown. */
async function enter(id: string): Promise<void> {
  note.textContent = 'Growing …';
  const valley = await world.open(id);
  if (valley === null) {
    return; // Another was chosen meanwhile.
  }
  Object.assign(walker, { pitch: 0 }, valley.start);
  note.textContent = HELP;
  document.body.dataset.ready = id;
}

function resize(): void {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}

addEventListener('resize', resize);
addEventListener('keydown', ({ code }) => held.add(code));
addEventListener('keyup', ({ code }) => held.delete(code));
addEventListener('blur', () => held.clear());
renderer.domElement.addEventListener('pointermove', ({ buttons, movementX, movementY }) => {
  if (buttons > 0) {
    walker.yaw -= movementX * 0.004;
    walker.pitch = Math.max(-1.3, Math.min(1.3, walker.pitch - movementY * 0.004));
  }
});
choice.addEventListener('change', () => {
  choice.blur();
  void enter(choice.value);
});

const down = (...codes: string[]): number => (codes.some((code) => held.has(code)) ? 1 : 0);
const timer = new Timer();
renderer.setAnimationLoop((now) => {
  timer.update(now);
  const seconds = Math.min(0.1, timer.getDelta());
  const side = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft');
  const ahead = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown');
  const step = ((held.has('ShiftLeft') ? RUN : WALK) * seconds) / Math.max(1, Math.hypot(side, ahead));
  const [sin, cos] = [Math.sin(walker.yaw), Math.cos(walker.yaw)];
  // The world keeps walkers out of trunks and stones, and tells how high they stand.
  const { x, y, z } = world.walk(walker.x + (cos * side - sin * ahead) * step, walker.z - (sin * side + cos * ahead) * step);
  Object.assign(walker, { x, z });
  camera.position.set(x, y + EYE, z);
  camera.rotation.set(walker.pitch, walker.yaw, 0, 'YXZ');
  world.update(camera, seconds, camera.position, [{ x, y, z, radius: 0.55 }]);
  renderer.render(scene, camera);
});

resize();
await enter(choice.value);
