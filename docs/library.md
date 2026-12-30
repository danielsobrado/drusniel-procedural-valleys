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

`shape` changes any number of the species, also climbers on the trunk, hanging vines (`climbers`, `vines`, `vineLength`)
storeys of flat boughs (`tiers`, `plates`), a `lean`, bare boughs below the crown (`deadwood`), curtains of gray moss (`moss`,
`mossLength`), pads of snow on the boughs in winter (`snowLoad`), and a ribbed foot (`flutes`, `flareHeight`). For the species `split_crystal` the same numbers cut a stand of shards:
`stems` counts them, `forks` and `forkHeight` split their tips. `TREE_SPECIES` lists them all with their own values. `kit.createPlant(id)`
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

`silver_grass` carries plumes: a stem and a few cards whose threads are drawn by code. Any grass can wear them through
its settings: `plumes` is the share of stems, and `plumeLength`, `plumeWidth`, `plumeDroop`, `plumeSoftness` and
`plumeTone` shape and colour them. `joints` sets how finely near blades bend, `roll` lays bent blades broadside with the
wind, and `gloss` makes them shine. Plumes need multisampling for soft edges.

`wheat` carries ears of grain in the same way: `ears` is the share of stems, and `earLength`, `earNod` and `awns` shape them.
Far off, upright strips of a whole stand take the place of single stems.

## A world to walk through

`ValleyWorld` does for a game what the Lab does: it grows a scene, lights it, and changes to another when asked. The scene
before stays in view until the next one is ready.

```ts
import { VALLEYS, VegetationBuilder } from '@drusniel/procedural-valleys';
import { ValleyWorld } from '@drusniel/procedural-valleys/three';

const world = new ValleyWorld({ renderer, scene, builder });          // builder: see "Off the main thread"
const { start } = await world.open('oak-vale');                       // any id of VALLEYS, or a definition of your own

// Every frame
const { x, y, z } = world.walk(wantedX, wantedZ);                     // out of trunks and stones, on the ground
world.update(camera, seconds, camera.position, [{ x, y, z, radius: 0.55 }]); // shadows round the player, grass under the feet
world.draw(camera);                                                   // with sun rays and the scene's picture style
```

`open` returns `null` when another scene was asked for meanwhile. `setLight({ preset, azimuth, elevation })` changes the
sun, sky and haze; `LIGHTS` lists the presets, which are in `config/lights.yaml`. `setStyle('painted')` lays another picture style over it;
`renderer.render(scene, camera)` in place of `world.draw(camera)` leaves rays and style out, and costs a little less. For a physics engine of your own,
`valleyColliders(valley)` gives every trunk and large stone as an upright cylinder, and `ColliderMap` finds those near a
place. [walk-valleys](../examples/walk-valleys/main.ts) is a small game that walks through every scene.

## A valley

`VALLEYS` has a recipe for each landscape and for the realms of Drusniel. Change a copy, or write one:

```ts
const { recipe } = findValley('oak-vale');
const mine = { ...recipe, seed: 12, planting: { ...recipe.planting, treeDensity: 6 } };
```

`land.length` makes a map longer than wide; `long-vale` and `great-pass` are 1.2 and 1.6 km. `planting.backdrop` plants
the hills beyond the map, from 0 to 1.

`placed` sets single plants by hand, in metres from the middle; everything else then finds its place round them:

```ts
const framed = { ...recipe, placed: [{ kind: 'plant', id: 'rainforest_nest_fern', x: 0.7, z: 47.7, size: 1.7 }] };
```

`path` treads a way along the valley, in its middle or beside the stream, that plants and grass keep off and snow melts
on; its `depth` sinks it between banks. `land.drifts` blows snow or sand into mounds and against trunks, `planting.gathered`
keeps grass to paths and trunks, and plants of the habitat `verge` stand there too. `crust` breaks the ground into plates:

```ts
const walked = { ...recipe, path: { width: 2, color: '#7d736b', wear: 0.7 }, crust: { amount: 1, plate: 1.6 } };
```

Plants of the habitat `water` keep to the bank; those of `mire` stand in the water, as swamp trees do, and lily pads float on it.
Stones are plants of the kind `stone`, sown by `planting`.

An entry of `VALLEYS` names its `light`, and may name a picture `style`, give changes to `leaf`, `water`, `floor`, `weather` and
`blades`, and a `start` for a walk. The Lab and `ValleyWorld` follow them; your own scene can read them too.

`generateValley` returns only the ground and the placements. `buildValley` also grows the meshes, and `ValleyScene`
draws the result. It has `heightAt(x, z)`, `press`, `setDetail({ … })`, `layers` and `dispose`.

## Season, wind and light

All layers of one kit share its environment. These calls only change uniforms:

```ts
kit.environment.setSeason('winter');
kit.environment.setSeason({ autumn: 0.4, bare: 0.1 });
kit.environment.setWind({ bearing: 60, strength: 0.8, gusts: 0.5 });
kit.environment.setLeafLight({ transmission: 0.9 });
kit.environment.setWater({ murk: 0.9, duckweed: 0.5 }); // also margin, ripples, mirror, woods, ice; swell, foam and spray where the land has a `sea`
kit.environment.setFloor({ litter: 0.8, moss: 0.5, relief: 0.4 });
```

Water mirrors the sky above the dark of its banks. With `setWater({ woods: 1 })` trunks and crowns stand in it as shapes, read
from the maps of the land. `litter` and `moss` need the look `floorDressing`. `setLeafLight({ canopy })` says how much of the
sky crowns keep from what grows below them.

Lights, shadows, sky and fog are yours, or those of `ValleyWorld`, whose `SunRig` and `SkyDome` also work alone. Leaves add light through the leaf to the sun you give them.

## Features of light, crowns and speed

The light and crown work of drusniel-world-builder, and its ways to save time, each with a switch:

```ts
import { FEATURES, receiveCrownShadows } from '@drusniel/procedural-valleys/three';

const every = Object.fromEntries(FEATURES.map((id) => [id, true]));
kit.environment.setFeatures(every);                   // the looks; before the first tree saves a compile
kit.environment.setFeatures({ sunFlecks: false });    // one of them
kit.environment.sunDirection.value.copy(towardsSun);  // sun flecks fall along it
kit.environment.setLeafLight({ wet: 0.8 });           // rain, for `leafSheen` and `barkGrade`
kit.environment.setLeafLight({ gills: 1.2, pools: 0.8 }); // fungi: light inside their caps, light they throw around

receiveCrownShadows(sun);                             // lets this light draw the simple crown shadows
valley.setDetail({ crownShadows: true, screenHeight: renderer.domElement.clientHeight, hazeReach: 640 });
```

Without a call the looks are off, and the savings that do not change the picture are on. A look is part of the shader: when it is off it is not compiled in, and switching it
makes the shaders again. Strengths are in `LOOK_VALUES`, from the world builder's own settings.

| Look | Does |
|---|---|
| `crownTone` | Crowns are lighter and warmer at the top, darker and cooler at the foot and inside |
| `colourPatches` | Trees, crowns and near sprays differ a little in warmth and brightness |
| `groundTint` | Understory plants take some of the soil's colour where they stand in it |
| `softTurn` | Light fades softly round a crown instead of ending at an edge |
| `leafThickness` | Sun is absorbed on its way through a leaf; needles, dry and wet leaves pass less |
| `rimGlow` | The outline of a crown glows when the sun stands behind it |
| `skyFill` | Leaves facing up get more sky, leaves facing down get light from the ground |
| `crownNormals` | Single leaves catch the light near by, the crown as one round body from afar |
| `leafShadows` | Shadows of leaves let 15% of the sun through |
| `sunFlecks` | Gaps in the crowns throw flecks on grass, plants, trunks and soil, moved by the wind |
| `shadowEdge` | The edge of a crown's shadow breaks up into leaves |
| `crownEdges` | Outer leaves thin out and sprays seen from the side fade; far crowns keep their leaves |
| `airLight` | Far trees take on the light of the air from 38 to 260 m |
| `leafSheen` | Highlights on needles, and on every leaf with the Wet slider in Leaves |
| `barkGrade` | Deeper furrows, less colour, and damp streaks when wet |
| `barkRelief` | Furrows have depth within 14 m |
| `footSlope` | Trunks, roots and low plants close to the ground on a hillside while their tops stay upright |
| `footShade` | Dark patches with uneven edges below trunks and bushes, where grass thins out |
| `footSoil` | The soil a tree stands in climbs its trunk |
| `leafVeins` | Midrib, side veins and worn wax on understory leaves within 11 m |
| `floorDressing` | Fallen leaves and moss on the soil between the plants |

`ValleyScene` tells plants about their ground by itself. For layers of your own pass
`setPlacements(items, (x, z) => ({ slope, color }))`, and give your `GroundNodes` a `contact(place)` for `footShade`.

The savings belong to the view, so they are fields of `setDetail` and `ViewScope` and need no new shader. In the Lab they
have these names:

| Saving | Field | Does |
|---|---|---|
| `crownShadows` | `crownShadows` | A crown throws the shadow of one body of 160 triangles instead of all its leaves |
| `viewCulling` | `viewCulling` | Cells of plants outside the picture are not drawn |
| `shadowSkip` | `shadowSkip` | Plants beyond the shadow map are not drawn into it |
| `shadowRest` | your light's `shadow.autoUpdate` | Frames share a shadow map, as many as the quality says |
| `screenDetail` | `screenHeight`, 0 for off | Levels follow lens and picture height, not distance alone |
| `hazeCulling` | `hazeReach`, 0 for off | Trees that haze has hidden completely are not drawn |
| `drawOrder` | `nearFirst` | Near plants are drawn first, so that what they hide costs less |

When `crownShadows` goes off, `ValleyScene` lets one kind of tree after another change to the shadows of its leaves, as
their shaders can only be made while they are drawn. With layers of your own, give the `ViewScope` a `ShadowTurns` as
`turns` and call `turns.next()?.update(view)` each frame; without it all change at once, which can hold the page.

Whatever casts a shadow does so as a simpler shape than the one in view: a tree as the body of its crown on its coarsest
wood, a plant as its coarsest mesh. In Spruce gorge that took the shadow pass from 921,000 triangles to 207,000.

Three more are set with `setFeatures`: `noisePicture` reads noise from a small repeating picture, `grassField` keeps what
grass needs to know of the ground in a map round the viewer, and `grassCulling` skips patches of grass by their true
height. The first two are part of the shader, as looks are.

Measured in the Lab on an integrated Intel GPU, 3,000 birches at 1280 × 800: all 16 looks together add about 5 ms to a
frame of 17 ms, most of it colour patches (1.1), sun flecks (0.7) and warm tops (0.7). Skipping plants out of view saves
about 2 ms and levels by size on screen about 0.7; the other savings were below what this scene can show.

The newer parts were measured later in the valley view, last version against this one in turn: a frame of Oak vale went
from about 33 to 25 ms and one of Great pass from about 35 to 28, with rays and ground contact on. Those add 0 to 1 ms
each.

Not taken over, because they need the world builder's canopy map or its other systems: sky light coloured by the canopy,
wind shelter in woods (both off there too), far cards hidden behind forest, and motion history.

## Sun rays

`SunShafts` works on a finished picture, so it is a pass of your own renderer. It draws nothing of the scene again:

```ts
import { SunShafts, withShafts } from '@drusniel/procedural-valleys/three';

const target = new RenderTarget(width, height, { type: HalfFloatType, samples: 4, depthTexture: new DepthTexture(width, height) });
const shafts = new SunShafts(kit.environment, { picture: target.texture, depth: target.depthTexture, sun });
const output = new RenderPipeline(renderer, withShafts(target.texture, shafts));
kit.environment.setFeatures({ woodRays: true, sunRays: true });

// Every frame
renderer.setRenderTarget(target);
renderer.render(scene, camera);
renderer.setRenderTarget(null);
shafts.update(renderer, camera, width, height);
output.render();
```

`woodRays` walks the sun's shadow map and needs `environment.setShadowArea`, `sunDirection` and `haze`. `sunRays` streaks
out from a low sun in the picture. `shafts.strength` scales both; switching them needs no new shader.

## Picture styles

`PICTURE_STYLES` has `realistic`, `painted`, `storybook` and `grim`; each is a few numbers, so change a copy or write your
own. `StyleGrade` lays one over the picture of the pass above, before tone mapping:

```ts
import { PICTURE_STYLES, StyleGrade } from '@drusniel/procedural-valleys/three';

const grade = new StyleGrade();
grade.configure(PICTURE_STYLES.grim);
const output = new RenderPipeline(renderer, grade.apply(withShafts(target.texture, shafts)));
fog.density *= PICTURE_STYLES.grim.haze; // haze belongs to your scene
```

`isPlainStyle` tells when a style changes nothing; use a pipeline without the grade then, as the Lab does.

## Off the main thread

```ts
import { VegetationBuilder } from '@drusniel/procedural-valleys';

const hire = () => new Worker(new URL('@drusniel/procedural-valleys/worker', import.meta.url), { type: 'module' });
const builder = new VegetationBuilder([hire(), hire(), hire(), hire()], { cacheBytes: 256 * 1024 * 1024 });
const meshes = await builder.build('valley', { recipe });
const tree = await builder.build('tree', { recipe: { species: 'oak', seed: 3 }, levels: [0, 1, 2, 3] });
```

One worker will do as well; several share the plants of a valley. Growing took 2.0 to 2.9 s with one worker and 1.3 to
2.5 s with four: the land comes first and is not shared.

A worker that fails is stopped, its jobs are rejected, and the others carry on. When none is left, or after `dispose()`,
`builder.stopped` is true and every build is rejected at once; make a new builder with new workers to go on.

To give a build up, pass a signal: `builder.build('valley', { recipe }, { signal })` is rejected when it is aborted, and plants
not begun yet are not grown. `ValleyWorld.open` does so by itself when another valley is asked for.

A host with a cache of its own names what it keeps with `growthKey(kind, job)`, or puts `GROWTH_VERSION` in its key. Both change when the code that
grows plants and land does.

With `cacheBytes` the workers keep results in the browser's IndexedDB, and the same valley is back in about 0.1 s. What was
used longest ago goes first when the space is full, and a new version of the growing code never reads what an older one
made. Without storage everything is simply grown again. The default is 0, which keeps nothing.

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
