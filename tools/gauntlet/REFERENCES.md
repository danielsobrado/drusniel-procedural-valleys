# Reference images

The pictures are not in this repository: they are other people's work. Fetch them again
for local comparison only, keep them outside the repository, and never commit, publish or
use them as textures. Crop out interface, characters, logos, watermarks and buildings
before judging, or a critic can tell which picture is the game.

Game pictures are the bar to beat. Photographs show what is true in nature; a render can
be told from a photograph at a glance, so photo scores show progress only.

"Reach" says how close Three.js can get at a playable frame rate, estimated from the way
the picture is built: high (shape, colour and haze carry it), medium (dense plants, with
tricks), low (needs far more geometry or light than a browser has).

## One main reference for each piece

| Piece | Picture | Ours to compare | Reach |
|---|---|---|---|
| silver-grass | tsushima-pampas-field; second: tsushima-pampas | `preset summer-meadow`, until the preset exists | medium |
| jungle | windrose-jungle | `scene jungle-river --mode walk` | medium |
| green-hills | zelda-hills | `scene oak-vale --mode walk`, until it exists | high |
| autumn-grove | witness-autumn | `scene birch-water --mode walk`, `preset autumn-maple` | high |
| aspen-path | firewatch-aspen | `scene birch-water --mode walk`, until it exists | high |
| bamboo-grove | tsushima-bamboo-path | none yet | medium |
| gold-foothills | windrose-foothills | `scene acacia-plain --mode walk` | medium |
| cedar-slope | tsushima-hinoki | `scene spruce-gorge --mode walk` | medium |
| dusk-forest | firewatch-dusk | none yet | high |
| snow-pass | tsushima-snow | `scene snow-pass --mode walk` | medium |
| cypress-fen | photo-cypress | `scene cypress-fen --mode walk` | photograph, shows progress |

Capture with `python3 tools/gauntlet/capture.py PORT OUT.png KIND ID --size 1200x675 ...`.

## Scenes of Drusniel

| Scene | Picture | What to take from it |
|---|---|---|
| elenoria-eternal-woods | enshrouded-forest | Deep shade, gold gap, dense near ground cover, litter |
| frostgard-pine-road | tsushima-snow | Pale leaning trunks, snow on upper sides, reeds, a trodden road |
| elenoria-eternal-woods, second | sons-clearing | Mossy uneven floor with paths, shrubs as solid masses with stems, dark frame round a lit clearing |
| frostgard-fjord | photo-aurora-fjord | One bright curtain with a sharp lower edge, deep blue sky; a photograph, shows progress |
| wyrmreach-storm-coast | esther-coast; second: sons-shore | Torn layered clouds, wet dark rock, thin foam lines, muted colour |
| lumeshire-grain-march | rapture-wheat | Wheat ears with readable grains, bright rims against dark stems; the light is warmer than ours |
| umbrakor-fungus-deep | blackreach-ue5 | Dark caps lit from below, fine gills, stems nearly black, countless small lights far away |
| coastal-jungle, second | green-hell | Three depths split by blue haze, fronds with glossy ribs, ivy on fallen trunks |
| wyrmreach-black-garden | dragonwilds-blight | Tone only: violet and blue grass, black bare trees, teal air, ember light |
| wyrmreach-gray-crust | none; the lore decides | Bone-gray crust, crystals, a wrong horizon |
| grukmar-bog-marches | photo-cypress | Plants and water; the fog and murk are ours |

## Crops of the newest pictures

Left, top, right and bottom in percent of the source picture, as used for judging.

| Picture | Crop |
|---|---|
| sons-clearing | 0, 0, 85, 100 |
| sons-shore | 0, 0, 85, 81 |
| green-hell | 43, 6, 100, 100 |
| rapture-wheat | 55, 0, 100, 100 |
| blackreach-ue5 | 0, 13, 100, 87 |
| esther-coast | 0, 0, 59, 63 |
| photo-aurora-fjord | 44, 0, 96, 100 |
| tsushima-snow-river | 0, 0, 81, 80 |

Older crops carry their side in STATUS.md ("right part"); a new crop of the same part is close enough, but judge both pictures again with it.

## Pictures

Format: name | source | what makes it convincing | what to crop.

**Ghost of Tsushima**, foliage by Lisa Liao, (c) Sony Interactive Entertainment

- tsushima-pampas-field | https://lisaliao1.artstation.com/projects/xJ34YX (1st picture) | A hillside of plumes, each a fan of soft threads with a bright edge; broad arching leaves below in deep green; all bend one way under a low sun. | Bottom strip with logos.
- tsushima-snow | same page (5th picture) | Leaning pale trunks, snow only on upper sides of the needles, dry reeds through thin snow, a path that leads in, warm grey sky. | Bottom strip with logos.
- tsushima-pampas | https://lisaliao1.artstation.com/projects/Vg2Z5X (4th picture) | Plumes glow at the edge against a dark sky; all lean one way but each clump differently; near stems sharp, far ones a soft mass; almost one hue. | Black bar with logos, gate on the horizon.
- tsushima-bamboo-path | same page (3rd picture) | Canes lean in and close like a tunnel; the far end dissolves in teal light; sun flecks on low grass; leaves read as masses, not single cards. | Black bar.
- tsushima-bamboo-up | same page (2nd picture) | View up through crowns: thin canes, dense small leaves, sky only in gaps. | Black bar.
- tsushima-bamboo-mist | https://lisaliao1.artstation.com/projects/WKXVXG (1st picture) | Dark verticals before pale mist give depth with little detail. | Logos.
- tsushima-hinoki | same page (3rd picture) | Huge ribbed trunks in warm side light; pale mist separates the rows; needles form flat layered pads. | Logos.
- tsushima-sun-maple | same page (5th picture) | One tree against a low sun: open crown, visible limbs, long shadow, gold haze. | Logos.
- tsushima-maple | https://www.artstation.com/artwork/zOxq6L (2nd picture) | Red crown lit through its leaves, black limbs, small star-shaped leaves, some in the air. | Logos, fence.
- tsushima-grassland | https://lisaliao1.artstation.com/projects/5X69g8 | Two grasses in large patches, pale and dark, with soft borders that follow the hills; stormy sky. | Rider, logos.

**Windrose**, (c) Kraken Express

- windrose-jungle | https://media.game.wiki/windrose/i/screenshot-jungle-1-deffb773.png | Layers: big leaves near, dark ground plants, wrapped trunks, blue far trees; vines hang from crowns; bright gap in the middle. | Character, all interface. The right half above the item bar is cleanest.
- windrose-foothills | https://media.game.wiki/windrose/i/screenshot-highlands-1-2dd06307.png | Broad painted blades in gold and olive; one giant fluted trunk; dense shrubs close the middle distance. | Character, interface, towers.

**The Legend of Zelda: Breath of the Wild**, (c) Nintendo

- zelda-hills | https://nintendo.fandom.com/wiki/Special:FilePath/ZeldaU_screenholder.png | Hero grass: thin arching blades in tufts, bright tips over deep green roots; clear light and shade patches; few flowers; hills in many pale layers to the horizon; sun glow from the left. | Rider in the middle: use the left 37% or the right 56%.
- zelda-faron | https://nintendo.fandom.com/wiki/Special:FilePath/BotW_NS2E_Faron_Grasslands_Promotional_Screenshot.png | Thin upright blades in one soft green; colour comes from the ground, so the field reads as one surface; edges of light and shade are clear; warm air on the cliffs. | Horse and rider fill the centre: use the left or right third.
- zelda-plateau | https://nintendo.fandom.com/wiki/Special:FilePath/BotW_NS2E_Great_Plateau_Promotional_Screenshot_2.png | Far hills as flat layers from teal to violet; low mist between them. For far views only. | Character, towers, roof.

**The Witness**, (c) Thekla

- witness-autumn | https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/210970/ss_9c73ac83c8acfb69db6166f239fdba2ffa099b32.1920x1080.jpg | Few, clear leaf shapes; each tree one strong colour; dark simple trunks; leaves cover the ground; hardly any texture. | Ruins in the middle.
- witness-birch | https://www.artofluis.com/wp-content/uploads/2016/01/shot_2016.01.23__time_17_44_n19-1024x576.png | Crowns read as full without noise; white stems against dark shade; colour far away pulls the eye in. | Paving on the right.

**Firewatch**, (c) Campo Santo

- firewatch-aspen | https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/383870/ss_eb64648f294463df89e55f9363cdf159aebcf11e.1920x1080.jpg | Large pale trunks frame the view; teal haze grows with distance; one warm ray; grass tips catch orange light. | Nothing.
- firewatch-dusk | https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/383870/ss_80432f2d4f4192017115c23e7dff090df95b204a.1920x1080.jpg | Flat dark shapes in four or five haze colours, from yellow to violet; no detail needed in the dark. | Nothing.
- firewatch-pines | https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/383870/ss_c7e16bc8d5a6d40ab1f7c339395d26d8f6eb57ff.1920x1080.jpg | Pines as dark clumps with clear gaps; plain gold grass; big simple clouds. | Tower: use the left or right third.

**Enshrouded**, (c) Keen Games

- enshrouded-forest | https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1203620/7520f2cfadeb67c022dfcf105bcb31a0847bd97b/ss_7520f2cfadeb67c022dfcf105bcb31a0847bd97b.1920x1080.jpg | Low sun through a gap, shafts in dust, dark crowns; round-leaved plants near the eye, brown litter with moss between. | Archer and beast: use the right 38%. A tower stays in the haze.

**RuneScape: Dragonwilds**, (c) Jagex

- dragonwilds-blight | https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1374490/b2897e311de35e03ec34d9c60db0f7cc6334e30b/ss_b2897e311de35e03ec34d9c60db0f7cc6334e30b.1920x1080.jpg | Lit grass from magenta to deep blue, thorny black trees, dark teal air. | Full of characters, so for tone only, never for a pair.

- dragonwilds-bushes | https://room8group.com/cases/runescape-dragonwilds-bringing-ashenfall-to-life/ | Shrubs with visible stems, leaves only in clusters at the ends, bright berries. | Everything but the two bushes.

**Sons of the Forest**, (c) Endnight Games

- sons-clearing | https://twinfinite.net/wp-content/uploads/2023/03/20230226221807_1.jpg | A dark frame of crowns round a lit clearing; solid shrubs; moss that follows the ground. | Interface at the lower right.
- sons-shore | https://twinfinite.net/wp-content/uploads/2023/03/20230226220808_1.jpg | Thin overlapping sheets of foam, sun track, one hue. | Interface, hand lamp at the bottom.

**Green Hell**, (c) Creepy Jar

- green-hell | https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/815370/ss_03df9d85a2b92dd13a0c66d122582ed8c0002f55.1920x1080.jpg | Blue haze parts three depths; glossy fronds; ivy on a trunk leads the eye. | Logo, hand; keep the right half.

**Everybody's Gone to the Rapture** and **Dear Esther**, (c) The Chinese Room

- rapture-wheat | https://thechineseroom.co.uk/games/everybodys-gone-to-the-rapture (3rd picture) | Each ear shows its grains; sun behind; dark earth between the rows. | Light trail; keep the right part.
- esther-coast | https://thechineseroom.co.uk/games/dear-esther (1st picture) | A torn cloud deck in three tones, wet rock, thin foam. | Boat, hut; keep the upper left.

**Skyrim's Blackreach, rebuilt in Unreal Engine 5 by Leo Torres**

- blackreach-ue5 | https://l_torres.artstation.com/projects/RyrARX (1st picture) | Caps dark above and lit below, fine gills, hanging threads, points of light in the depth. | Black bars.

**Ghost of Tsushima**, land by Blake Mead, (c) Sony Interactive Entertainment

- tsushima-snow-river | https://blakeovitch.artstation.com/projects/0nl2DK (14th picture) | Rounded snow on boulders, dark water between, dense fields of snowy straw. | Logos, railing.

**Photographs**, Wikimedia Commons. Authors and licences as given on Commons.

- photo-rainforest | https://commons.wikimedia.org/wiki/File:Chiapas_Rainforest.jpg ; CC0, via Pixabay | No bare ground and no clean trunk; leaves of five or more shapes; mossy lianas cross the view; the light is behind.
- photo-ceiba | https://commons.wikimedia.org/wiki/File:Flickr_-_ggallice_-_Ceibo.jpg ; CC BY 2.0, Geoff Gallice | Buttresses taller than a person; climbers and hanging roots on bark; leaf litter; moss on a fallen trunk. | Person at the foot.
- photo-silver-grass | https://commons.wikimedia.org/wiki/File:Hakone_sengokuhara_susuki2.jpg ; CC BY-SA 3.0, user Jungle | Green arching leaves below, straight stems with pale plumes above; the far hillside is a soft beige sheet. | Walkers.
- photo-oak | https://commons.wikimedia.org/wiki/File:Quercus_robur_JPG_(d1).jpg ; CC BY-SA 3.0, Jean-Pol Grandmont | Crown built of many clumps with dark gaps between them; uneven outline; leaves far smaller than ours. | House.

- photo-cypress | https://commons.wikimedia.org/wiki/File:Taxodium_distichum_Caddo_Lake_TX_2.jpg ; CC BY 2.0, Thomas and Dianne Jones | Fluted trunks flare at the waterline; grey moss hangs in long uneven curtains; a skin of duckweed with lily pads; dark mirror in the open water. | Nothing.

## Left out on purpose

- Horizon Forbidden West and Avatar: Frontiers of Pandora: their jungles rest on far more
  plants and light than a browser can draw. Good to look at, unfair as a bar.
- Red Dead Redemption 2: the location pictures seen show people or an aged-photo filter,
  so pairs would not be blind.
- Valheim: proof that light and haze can carry simple plants, but its store pictures seen
  are full of characters.

## Techniques worth reading

- Grass of Ghost of Tsushima, GDC talk by Eric Wohllaib:
  https://gdcvault.com/play/1027033/Advanced-Graphics-Summit-Procedural-Grass
  Blades grow in Voronoi clumps that share height, facing and colour; curved blades of 15
  vertices near and 7 far; short grass folds one blade into two; blades seen edge-on are
  widened.
- Grass in Three.js with WebGPU compute, three levels and indirect drawing:
  https://tympanus.net/codrops/2026/04/21/false-earth-from-webgl-limits-to-a-webgpu-driven-world/
  The WebGL 2 fallback has no compute shaders, so it needs its own path.
- Crowns that read as full without noise, by an artist of The Witness:
  https://artofluis.com/3d-work/the-art-of-the-witness/agricultural-area-and-birch-forest
- Forest of Firewatch: 23 tree models, placed about 4,600 times, carried by coloured fog:
  https://www.pcgamer.com/uk/why-less-is-more-when-it-comes-to-firewatchs-beautiful-trees/
  (counts from https://en.wikipedia.org/wiki/Firewatch)

## Baseline before the first round

At high quality and eye height (`--mode walk`, 1200x675), counted by `capture.py`:

| Scene | Triangles | Draw calls |
|---|---|---|
| oak-vale | 1,132,834 | 211 |
| spruce-gorge | 1,189,355 | 249 |
| birch-water | 1,126,442 | 216 |
| jungle-river | 625,936 | 233 |
| acacia-plain | 581,319 | 177 |
| autumn-maple (preset) | 620,971 | 65 |

Drawn in software with WebGL 2. The counts say nothing about frame rate on a real device.
- photo-aurora-fjord | https://pixabay.com/p-2387773/ ; Pixabay licence | One curtain with a sharp lower edge that fades upward; deep blue, not black; warm straw against snow. | Town lights.
