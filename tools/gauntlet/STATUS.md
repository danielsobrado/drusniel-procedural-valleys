# Gauntlet status

Scores are ours vs reference, out of 10. A piece is won with 2 of 3 blind critics and within the budget.

| Piece | Ours | Reference | Rounds | State |
|---|---|---|---|---|
| silver-grass | `preset silver-grass` | tsushima-pampas-field | baseline 3.5-9, 3-9, 3.5-9; round 1 5.5-8, 5.5-8, 5.5-8 | Behind, 0 of 3 |
| jungle | `scene coastal-jungle` | windrose-jungle (left part) | baseline 4-8.5, 3.5-8.5, 4-8.5; round 1 5-7.5, 5-7.5, 5-8 | Behind, 0 of 3 |
| Frostgard | `scene frostgard-pine-road` | tsushima-snow | round 1 4.5-7.5, 4-8.5, 5-8; round 2 5-7.5, 5-8, 5-8; round 3 5-7, 5-7, 5-7 | Behind, 0 of 3 |
| Elenoria | `scene elenoria-eternal-woods` | enshrouded-forest (right part) | round 1 5-8, 5.5-8, 5.5-8.5; round 2 6-8, 6-8.5, 6-8.5 | Behind, 0 of 3 |
| Grukmar | `scene grukmar-bog-marches` | photo-cypress, a photograph | round 1 5.5-9, 6-9, 6-9; round 2 5.5-9, 6-9, 5.5-9 | Behind, 0 of 3 |
| Wyrmreach | `wyrmreach-gray-crust`, `wyrmreach-black-garden` | none | | Not judged |
| green-hills | `scene oak-vale` | zelda-faron (left part) | baseline 6-3.5, 5.5-3.5, 6-3.5 | Not counted: that crop was hazy and without a subject. Next time against zelda-hills |
| autumn-grove | `scene birch-water` | witness-autumn (right part) | baseline 5.5-8, 5.5-8.5, 5-7.5 | Behind, 0 of 3 |

The critics never learn that one picture is ours, but agents started from one session see its first message, which names the project and
the games. So they are not free of context. Read wins with that in mind.

Baselines and round 1 were judged before the owner's rework of light, ground and stones was joined in V0.3. Rounds 2 and 3 came after it.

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

V0.4 at high, triangles and calls: Eternal Woods 342k/142 upright and 269k/196 wide, Bog Marches 277k/145 and 196k/192, pine road 398k/123, coastal
jungle 317k/166 upright. Snow pass (711k/227) and oak vale (1,171k/247) are still over. Low, by the builders: 90k, 78k and under 100k.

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

**Frostgard pine road, after round 3** (5-7, 5-7, 5-7; round 1 4.5-7.5, 4-8.5, 5-8; round 2 5-7.5, 5-8, 5-8).
1. Near crowns, named first by all three: broad flat fern-like cards in saturated green, with hard white shards pasted on. Fine dense needle sprays in drooping layered masses, snow as thick soft loads along the upper sides that weigh the boughs down.
2. The road is a smeared brown decal with blurry edges: sunken ruts, broken snow lips, grass and debris that cross the margin.
3. Straw is sparse thin tufts, some blades lying on the snow: dense clumps of mixed height with full snow-capped heads and snow collars, grouped in drifts.
4. Trunks meet a smooth snow plane abruptly: banked snow, root flare, litter, slopes and drifts. One critic finds the bark grooves coarse and stretched.
5. Firs in the middle are similar cones of one height with gray-white speckle: varied age, height and gaps, clearer haze steps.
Praised: deeply furrowed bark, flared leaning trunks, the avenue that leads the eye.

**Elenoria eternal woods, after round 2** (6-8, 6-8.5, 6-8.5; round 1 5-8, 5.5-8, 5.5-8.5).
1. Crowns are a thin, uniform speckle on bare straight limbs: layered overlapping leaf masses that block the sun, dark inside, bright rims, few small gaps, readable leaves.
2. The middle ground is a flat plane with smeared horizontal shadow streaks and airbrushed green patches: relief, stones, roots, raised moss, curled litter of varied size with contact shadow.
3. The sun is a pale disc in a cream wash that bleaches the left third: a hot core broken by branches, shafts, dark silhouettes and a closed dark wood behind.
4. Shrubs are fine uniform fuzz without stems: two or three species with readable leaves and dark insides, saplings, something on the empty left.
5. The near plants are one clean waxy green of one size that ends abruptly: varied size, tilt, yellowing, damage, a ragged edge into the litter.
Praised: the big trunk, warm backlight, near leaves and orange litter, depth into the haze.

**Grukmar bog marches, after round 2** (5.5-9, 6-9, 5.5-9 against a photograph; round 1 the same). Two rounds without progress on crowns and moss: change the approach.
1. Crowns are thin flat umbrellas of leaf specks: dense, feathery, tiered clumps far down the trunk, sunlit tops, shaded undersides.
2. Moss is short dark hard-edged drips like torn cloth: long pale gray wispy curtains of varied length that catch the light.
3. A dotted mesh shows on the flare of the pale trunk left of centre: the fade between levels, seen by all three. Fixed after judging: wood now changes level at once.
4. Trunks are smooth cones of one shape: deep flutes, split buttresses, irregular feet, lean.
5. Lily pads look like bent shards above the water, duckweed like a smear: flat, round, notched pads in clusters, crisp dark reflections between.
Praised: layered haze, depth, one coherent mood.

**Wyrmreach** has no picture to be judged against. Seen by the orchestrator: the crust reads well; crystals fading between levels show a dotted pattern, and loose shards near the eye look like flat black scraps. In the black garden the sky shows blocky steps near the ember light, and the ground beyond the first rows is very dark.

**Autumn.** Crowns are poles with lumps of merged leaves, one ends in a spike: full layered crowns of small separate leaves. Flat overcast
light: low warm sun, glow through leaves, dappled ground shadow. Cattails are fat glossy sausages beside stiff agave-like fans. The stream is
a grey strip without reflections or wet margin. Far trees bleach to cream. Fallen leaves are missing.

**Every scene.** Pole-like alder with a few leaf lumps; flat blue stream with a hard edge; willow strands like paper chains.
