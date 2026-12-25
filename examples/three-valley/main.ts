import { ACESFilmicToneMapping, Color, DirectionalLight, Fog, HemisphereLight, PerspectiveCamera, Scene, Timer, WebGPURenderer } from 'three/webgpu';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { findValley, VegetationBuilder } from '@drusniel/procedural-valleys';
import { ValleyScene, VegetationKit } from '@drusniel/procedural-valleys/three';

const renderer = new WebGPURenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
await renderer.init();

const scene = new Scene();
scene.background = new Color('#b9cbd6');
scene.fog = new Fog('#b9cbd6', 40, 190);
scene.add(new HemisphereLight('#dbe9ff', '#5f6b46', 1.8));
const sun = new DirectionalLight('#fff1d8', 3.4);
sun.position.set(40, 55, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.05;
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 160 });
scene.add(sun);

const camera = new PerspectiveCamera(48, 1, 0.1, 400);
const controls = new OrbitControls(camera, renderer.domElement);

// Everything grows in a worker; the page only uploads the result.
const builder = new VegetationBuilder(
  new Worker(new URL('@drusniel/procedural-valleys/worker', import.meta.url), { type: 'module' })
);
const kit = new VegetationKit();
// Far trees become pictures of themselves.
kit.useBillboards(renderer);
kit.environment.setSeason('summer');
kit.environment.setWind({ strength: 0.7, bearing: 60 });

const { recipe } = findValley('oak-vale');
const valley = new ValleyScene(kit, await builder.build('valley', { recipe }), { surroundings: true });
scene.add(valley.object);

const eye = valley.heightAt(0, 34) + 6;
camera.position.set(0, eye, 34);
controls.target.set(0, eye - 3, 0);

function resize(): void {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();

const timer = new Timer();
renderer.setAnimationLoop((now) => {
  timer.update(now);
  controls.update();
  camera.updateMatrixWorld();
  kit.environment.update(timer.getDelta());
  kit.environment.setShadowArea(sun.target.position, 45);
  valley.update(camera);
  renderer.render(scene, camera);
});
document.body.dataset.ready = 'yes';
