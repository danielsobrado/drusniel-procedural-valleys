# Gauntlet status

Scores are ours vs reference, out of 10. A piece is won with 2 of 3 blind critics and within the budget.

| Piece | Ours | Reference | Rounds | State |
|---|---|---|---|---|
| silver-grass | `preset silver-grass` | tsushima-pampas-field | baseline 3.5-9, 3-9, 3.5-9; round 1 5.5-8, 5.5-8, 5.5-8 | Behind, 0 of 3 |
| jungle | `scene coastal-jungle` | windrose-jungle (left part) | baseline 4-8.5, 3.5-8.5, 4-8.5; round 1 5-7.5, 5-7.5, 5-8 | Behind, 0 of 3 |
| Frostgard | `scene frostgard-pine-road` | tsushima-snow | round 1 4.5-7.5, 4-8.5, 5-8 | Behind, 0 of 3 |
| Elenoria | `scene elenoria-eternal-woods` | enshrouded-forest (right part) | round 1 5-8, 5.5-8, 5.5-8.5 | Behind, 0 of 3 |
| Grukmar | `scene grukmar-bog-marches` | photo-cypress, a photograph | round 1 5.5-9, 6-9, 6-9 | Behind, 0 of 3 |
| Wyrmreach | `wyrmreach-gray-crust`, `wyrmreach-black-garden` | none | | Not judged |
| green-hills | `scene oak-vale` | zelda-faron (left part) | baseline 6-3.5, 5.5-3.5, 6-3.5 | Not counted: that crop was hazy and without a subject. Next time against zelda-hills |
| autumn-grove | `scene birch-water` | witness-autumn (right part) | baseline 5.5-8, 5.5-8.5, 5-7.5 | Behind, 0 of 3 |

The critics never learn that one picture is ours, but agents started from one session see its first message, which names the project and
the games. So they are not free of context. Read wins with that in mind.

Rounds up to here were judged before the owner's rework of light, ground and stones was joined in V0.3; judge all pieces again.

## Judging shots

```
silver grass  preset silver-grass --size 1200x640
jungle        scene coastal-jungle --mode walk --size 900x1165   (the pair crops it to 449x581)
elenoria      scene elenoria-eternal-woods --mode walk --size 900x1327
grukmar       scene grukmar-bog-marches --mode walk --size 900x1164
frostgard     scene frostgard-pine-road --mode walk --size 1200x633
others        scene ID --mode walk --size 1200x675
```

## Budget

Counted at high, 1200x675, walking: silver grass 461,000 triangles and 78 calls; coastal jungle 307,000 and 232 calls (over: 200); jungle river
577,000 and 270; oak vale 1,025,000 and 211; birch water 1,049,000 and 255; spruce gorge 979,000 and 249. Only software drawing on WebGL 2 was
used. No real phone, laptop graphics card or WebGPU device has been measured.

After the join with the reworked light and simpler shadows, high, 1200x675, walking: oak vale 1,127,000/225, birch water 1,208,000/230, snow pass
687,000/227, coastal jungle 262,000/206, silver grass 461,000/77; pine road 177,000/108, gray crust 205,000/107, black garden 403,000/137, Eternal
Woods 215,000/219, Bog Marches 201,000/200. The scores of the realms were given before the join.

Before the join, realm scenes as their builders counted them, triangles and calls at high, medium and low: pine road 383k/145, **255k**/123, **118k**/95;
gray crust 216k/121, 123k/90, 55k/68; black garden 416k/152, 242k/120, 75k/81; Eternal Woods 428k/188, 235k/155, 79k/91; Bog Marches
294k/177, 177k/117, 80k/89. Bold is over. The shadow map is drawn every second or third frame, so the same view can print different totals.

## Open critique

**Silver grass, after round 1.**

1. Light (largest): sun in frame, yet plumes are evenly chalky white and leaves a flat matte mid olive. Needs translucent plumes with a hot rim near the sun and greyer in shade; long blades that flash near-white along their curves; gaps falling to near-black brown-green; glow that pools into a dark amber hollow, not a flat beige veil.
2. Plumes (left edge, right edge): thick, separate, crusty white ropes like frosted wire. Finer, denser, feathery, tapering threads that overlap into a soft mass with a denser core and fringed edge.
3. Leaves (lower half): short stubby matte noodles in a uniform tangle. Long, tapering, arching blades of varied width in layered sheets, swept one way.
4. Repetition: near-identical plumes at one size, angle and spacing; separate vertical smudges on the ridge over bare brown ground. Clumps with gaps, varied height, age and bend; heads merge into one soft mass at the ridge.
5. Stems: thin straight orange and black sticks, some without a plume. Grouped yellow-green sheathed stalks that rise from clumps into heads. Wider warm-to-cool colour range. The sun is a small hard disc in a bland sky.
Praised: shared wind direction, diagonal slope, warm haze with depth.

**Coastal jungle, after round 1.**

1. Hero plant and big near leaves (largest): smooth inflated plastic sheets, blurry airbrushed yellow-green glow for a midrib. Need a crisp midrib, raised side veins, pleats, wavy or torn margins, drooping tips, broken sheen, clearly lit and shaded faces. The cropped blunt slab at the bottom right and the pale round blob at the left edge look broken: remove or turn them.
2. Light: undergrowth is evenly mid-green from front to back. Deep shade under the plants, dark foreground frame, pools of light and a few backlit leaves, brighter gap in the sky.
3. Canopy: small identical hard-edged leaflets in flat horizontal plates, sparse at the rims. Thick layered masses, dark cores and undersides, soft lit rims, varied leaf angle and size.
4. Ground: short stubby identical bright blades over visible flat brown soil. Dense overlapping longer blades of mixed height, dark at the base, litter, contact shadow.
5. Depth: one flat cyan-blue haze band with a hard step from green. Several haze steps over tree layers; olive, yellow, brown and bronze variation. The three palms are near-clones, straight and evenly spaced: lean, fuller drooping crowns. Vines are thin strings with dark blobs: leafy curtains that drape and wrap trunks.
Praised: framing with a bright opening, plant variety, bark and ivy on the right trunk.

**Frostgard pine road, after round 1** (4.5-7.5, 4-8.5, 5-8).
1. Snow on young conifers is flat white cut-outs and pale smudges mixed at random with green: thick, soft, shaded pads on top of each drooping bough, dark needles and shadow beneath. Pale translucent blobs low at far left and right of centre look like a fault.
2. Tall crowns are a few large hard-edged fern-like cards: fine, dense, layered needle sprays with soft outlines, dead twiggy lower boughs.
3. Reeds are evenly scattered single stalks, like pins: dense tussocks with heavy snow-capped heads along road and trunks, bare snow between.
4. The road is a flat brown strip with white dashes and a sharp edge: sunken, rutted slush with soft snow banks and debris.
5. Snow is one flat sheet that trunks cut through: slopes, drifts against flared roots, wind-packed snow on one side of flaky bark.
Praised: leaning trunks that frame a winding road, bark colour, cold mood.

**Elenoria eternal woods, after round 1** (5-8, 5.5-8, 5.5-8.5).
1. Shrubs in the middle, centre to right, are spiky pom-poms on bare stumps, like potted palms: irregular many-stemmed bushes with small leaves down to the ground, merging into a dark understorey.
2. Tree leaves are oversized flat cut-outs in separate clumps: much smaller, denser, layered sprays with fine twigs and sun sparkling through.
3. The ground is a flat plane with a repeated leaf speckle: curled litter with thickness and shadow near the eye, moss, stones, roots, dips, long raking shadows.
4. A yellow-brown veil flattens everything: glow only near the sun, a deep cool shadow mass opposite, distinct shafts.
5. The big trunk ends in a ragged edge behind the shrubs; a thick straight limb runs left like a plank: root flare, tapering crooked limbs. Ferns are sparse and evenly spaced.
Praised: the glossy carpet near the eye, depth into the haze, the low sun.

**Grukmar bog marches, after round 1** (5.5-9, 6-9, 6-9, against a photograph).
1. Crowns are broad leaf cards in ragged clumps with floating dark scraps: fine feathery sprays in layered flat pads with bright tops.
2. Moss is brown beaded strings and rectangular cards: gray-green tapering skeins of mixed length along every bough.
3. Trunks are smooth cones that meet the water in a clean line: deep flutes, split buttresses, pale fibrous bark, a dark wet line, clusters of knees.
4. Duckweed is a tiled speckle with a hard diagonal light wedge: irregular drifts with broken edges and open dark water.
5. Lily pads are dark flat polygons: smaller, clustered, varied greens, bright lifted rims. A hard horizon line shows behind the far trees.
Praised by all: depth through fog and the warm-to-cool light, "more mood than" the photograph.

**Wyrmreach** has no picture to be judged against. Seen by the orchestrator: the crust reads well; crystals fading between levels show a dotted pattern, and loose shards near the eye look like flat black scraps. In the black garden the sky shows blocky steps near the ember light, and the ground beyond the first rows is very dark.

**Autumn.** Crowns are poles with lumps of merged leaves, one ends in a spike: full layered crowns of small separate leaves. Flat overcast
light: low warm sun, glow through leaves, dappled ground shadow. Cattails are fat glossy sausages beside stiff agave-like fans. The stream is
a grey strip without reflections or wet margin. Far trees bleach to cream. Fallen leaves are missing.

**Every scene.** Pole-like alder with a few leaf lumps; flat blue stream with a hard edge; willow strands like paper chains.
