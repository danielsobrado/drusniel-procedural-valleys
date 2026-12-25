# Using the library

```text
@drusniel/procedural-valleys
        +-- .         recipes in, typed arrays out; no three.js, no DOM
        +-- ./three   instanced layers, grass, materials, seasons and wind
        +-- ./worker  the same generators off the main thread
```

The same recipe always gives the same result.

## Requirements

`./three` uses three.js node materials, so it needs `WebGPURenderer` (`three/webgpu`), version 0.187 or later. That
renderer also draws them on WebGL 2. `WebGLRenderer` cannot. The other entries need nothing.

## One tree

```ts
import { VegetationKit, ViewScope } from '@drusniel/procedural-valleys/three';

const kit = new VegetationKit();
const view = new ViewScope();
const oak = kit.createTree({ species: 'oak', seed: 3, age: 1, shape: { height: 14 } });
scene.add(oak.object);

// Every frame, or whenever the camera has moved
oak.update(view.read(camera));
```

`shape` changes any number of the species. `TREE_SPECIES` lists them all with their own values. `kit.createPlant(id)`
does the same for understory plants, which `PLANTS` lists.

Pass placements to plant many at once with one draw call for each part and level:

```ts
// x, y, z, turn, size, phase, tint, leanX, leanZ for each plant
const places = new Float32Array(count * PLACEMENT_STRIDE);
const birches = kit.createTree({ species: 'birch', seed: 5 }, {}, places);
```

A layer sorts its plants into levels of detail, and drops those outside the view, each time `update` runs.

## Levels, billboards and long maps

```ts
const renderer = new WebGPURenderer({ antialias: true, alpha: false });
await renderer.init();
kit.useBillboards(renderer, { views: 6, texels: 96 }); // before the first tree
```

Trees made after that get a last level of two triangles. The kit draws each tree once from `views` x `views` directions
and blends the nearest three. The pictures hold shape and shade, not colour, so season, snow, wind and light work on
them as on the meshes. Only a change of `bare` draws them again: `ValleyScene` does that by itself, otherwise call
`kit.refreshBillboards()` before each frame.

- **Memory:** 3.4 MB for each tree shape with the settings above; `kit.billboardBytes` has the sum.
- **Edges:** they are smooth with an opaque canvas (`alpha: false`) and multisampling, and cut hard otherwise.
- **Light:** `kit.environment.setShadowArea(place, reach)` says where your shadow map lies. Crowns beyond it then shade
  themselves, and trees too far away for it are left out of the shadow pass.

A `ViewScope` holds what to spend, and `valley.setDetail` sets the same for a scene:

| Setting | Does |
|---|---|
| `detail` | Above 1 details reach farther, below 1 they end sooner |
| `billboards` | Off keeps the light mesh to the end |
| `billboardReach` | Where billboards begin, against their own distance; 0.5 is half as far |
| `blend` | Share of a distance over which one level fades into the next |

`layer.load` tells how many plants and triangles each level draws. `layer.fixedLevel` holds a layer at one level.
Layers sort their plants into cells of 48 m, so those far away or behind the viewer cost little. The ground of a valley
is made of tiles that lose points with distance.

Billboards pay off in large forests. In the Lab, 10,000 birches took 15 ms a frame with them and 23 ms without on an
integrated Intel GPU. In the valley scenes the two were equal: near trees and the number of draws decide there.

## Grass

```ts
import { BladeField, flatGround } from '@drusniel/procedural-valleys/three';

const grass = new BladeField(kit.environment, { grass: 'meadow', ground: flatGround(0) });
scene.add(grass.object);

// Every frame
grass.update(camera.position);
grass.setPresses([{ x, y, z, radius: 0.6 }]); // up to four feet
```

`ground` gives the shader its height, cover and soil colour. `mappedGround` makes one from a `GroundMap`; write your own
`GroundNodes` to stand grass on another terrain.

## A valley

`VALLEYS` has ten recipes. Change a copy, or write one:

```ts
const { recipe } = findValley('oak-vale');
const mine = { ...recipe, seed: 12, planting: { ...recipe.planting, treeDensity: 6 } };
```

`land.length` makes a map longer than wide; `long-vale` and `great-pass` are 1.2 and 1.6 km. `planting.backdrop` plants
the hills beyond the map, from 0 to 1.

`generateValley` returns only the ground and the placements. `buildValley` also grows the meshes, and `ValleyScene`
draws the result. It has `heightAt(x, z)`, `press`, `setDetail({ … })`, `layers` and `dispose`.

## Season, wind and light

All layers of one kit share its environment. These calls only change uniforms:

```ts
kit.environment.setSeason('winter');
kit.environment.setSeason({ autumn: 0.4, bare: 0.1 });
kit.environment.setWind({ bearing: 60, strength: 0.8, gusts: 0.5 });
kit.environment.setLeafLight({ transmission: 0.9 });
```

Lights, shadows, sky and fog are yours. Leaves add light through the leaf to the sun you give them.

## Off the main thread

```ts
import { VegetationBuilder } from '@drusniel/procedural-valleys';

const builder = new VegetationBuilder(
  new Worker(new URL('@drusniel/procedural-valleys/worker', import.meta.url), { type: 'module' })
);
const meshes = await builder.build('valley', { recipe });
const tree = await builder.build('tree', { recipe: { species: 'oak', seed: 3 }, levels: [0, 1, 2, 3] });
```

A valley takes roughly 2 to 6 seconds to grow with its meshes, long ones the most, so do that in the worker.

## Your own renderer

A `PlantMesh` has `positions`, `normals`, `uvs`, `colors` (three numbers), `motion` and `indices`.

| Attribute | On leaves of trees | On wood |
|---|---|---|
| `colors.x` | Light from the sky, 0 to 1 | Shade |
| `colors.y` | Shift of hue | The wood's own tint |
| `colors.z` | Order in which sprays fall | Moss |

On understory plants `colors` is the colour itself. `motion` holds the bend of the whole plant, the swing of the branch,
a phase, and flutter. `createLeafPixels` and `createProceduralBarkPixels` make the pictures, with mip levels that keep
far crowns full.

## Before using it in drusniel-world-builder

Nothing there uses this package yet. These parts have to be connected first:

- **Biomes:** its rows need to name species, plants and grasses of this library.
- **Terrain:** grass and placements work in world metres. Its floating origin needs an offset, and its chunks a
  `GroundNodes` of their own.
- **Far trees:** its impostors and the billboards here are two ways to draw the same trees; choose one.
- **Startup:** layers should stream in through its variant residency, and new pipelines through its precache.

## Let go

`layer.dispose()`, `grass.dispose()` and `valley.dispose()` free their geometry. `kit.dispose()` frees the shared
materials, pictures and billboards; call it last.
