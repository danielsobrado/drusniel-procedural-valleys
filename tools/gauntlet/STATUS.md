# Gauntlet status

Scores are ours vs reference, out of 10. A piece is won with 2 of 3 blind critics and within the budget.

| Piece | Ours | Reference | Rounds | State |
|---|---|---|---|---|
| silver-grass | `preset silver-grass` | tsushima-pampas-field | baseline 3.5-9, 3-9, 3.5-9; round 1 5.5-8, 5.5-8, 5.5-8 | Behind, 0 of 3 |
| jungle | `scene coastal-jungle` | windrose-jungle (left part) | baseline 4-8.5, 3.5-8.5, 4-8.5; round 1 5-7.5, 5-7.5, 5-8 | Behind, 0 of 3 |
| Frostgard | `scene frostgard-pine-road` | tsushima-snow | round 1 4.5-7.5, 4-8.5, 5-8; round 2 5-7.5, 5-8, 5-8; round 3 5-7, 5-7, 5-7; round 4 5.5-7.5, 4.5-6.5, 5-7.5; round 5 5.5-7.5, 5.5-7.5, 5.5-7.5 | Behind, 0 of 3 |
| Elenoria | `scene elenoria-eternal-woods` | enshrouded-forest (right part) | round 1 5-8, 5.5-8, 5.5-8.5; round 2 6-8, 6-8.5, 6-8.5; round 3 5.5-8, 5.5-8.5, 6-8.5; round 4 5.5-8, 5.5-8, 6-8; round 5 5.5-8, 5.5-8, 5.5-8; round 6 6-8.5, 6.5-8.5, 6-8 | Behind, 0 of 3 |
| Grukmar | `scene grukmar-bog-marches` | photo-cypress, a photograph | round 1 5.5-9, 6-9, 6-9; round 2 5.5-9, 6-9, 5.5-9; round 3 5.5-9, 5-9.5, 5.5-9; round 4 5.5-9, 5.5-9, 5.5-9 | Behind, 0 of 3 |
| Umbra'kor | `scene umbrakor-fungus-deep` | blackreach-ue5 | round 1 5-7, 5.5-7.5, 5.5-8; round 2 6.5-6, 6.5-7, 6.3-7; round 3 6-6.5 three times; round 4 6.5-6, 6.5-7, 6.5-6; check with three new critics 6-5.5 three times | **Won, narrowly: 2 of 3, then 3 of 3** |
| Lumeshire | `scene lumeshire-grain-march` | rapture-wheat (right part) | round 1 5-9, 5-8.5, 6.5-8.5; round 2 6-8, 5.5-8, 6.3-8.3; round 3 4.5-8.5 three times, taken back; round 4 6-8, 6-7.5, 6-8.5 | Behind, 0 of 3 |
| Frostgard fjord | `scene frostgard-fjord` | photo-aurora-fjord, a photograph | round 1 5-9, 5-9, 5.5-9; round 2 6-8.3, 6-8.5, 6.3-8.5 | Behind, 0 of 3 |
| Wyrmreach coast | `scene wyrmreach-storm-coast` | esther-coast (left part) | round 1 5-8, 6-8, 5.5-7.5; round 2 6.8-5.5, 6.5-4.5, 6-5; check with three new critics 6.1-5.4, 5.5-6.3, 5.3-5.8 | **Level, not won: 3 of 3, then 1 of 3** |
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
fungus deep   scene umbrakor-fungus-deep --mode walk --size 1200x500
grain march   scene lumeshire-grain-march --mode walk --size 900x1136
fjord         scene frostgard-fjord --mode walk --size 900x1137
storm coast   scene wyrmreach-storm-coast --mode walk --size 1200x885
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

V0.6.2 at high, medium and low: fjord 335k/111, 183k/83, 99k/68; storm coast 472k/127, 239k/98 (medium by its builder), 99k/77, all with shadows redrawn.
At high the coast draws 360k/119 in frames that do not redraw them.

V0.6.1 at high: fungus deep 382k/139 (1200x500), grain march 345k/175, Eternal Woods 178k/189 and 265k/147 upright. At low: fungus deep 98k/75,
grain march 98k/81 with shadows redrawn, fjord 65k/65, Eternal Woods 99k/92.

V0.5 at high, 1200x675, triangles and calls: fjord 226k/109, storm coast 412k/158, grain march 370k/188, fungus deep 299k/116, Eternal Woods
278k/196, Bog Marches 204k/**202**, pine road 397k/122. Low, by the builders, in frames that redraw shadows: grain march **111k**, fjord **101.5k**,
fungus deep **100.4k**; Eternal Woods 94k with one print of 129k before the last trim. The four new scenes were judged once after V0.5, 0 of 3 each; scores and critique below.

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

**Elenoria eternal woods, after round 6** (6-8.5, 6.5-8.5, 6-8), its best so far.
1. Ground, whole middle band: "a stretched, rippled surface with smeared dark streaks and repeating flakes. It needs distinct curled leaves at varied scale, with cast shadows and moss patches", stones, small plants.
2. Light: "a uniform sepia wash with a blank cream sky. It needs a hot sun core breaking through branches, visible shafts, and deep cool shade beside them."
3. Crowns: "fine, uniform speckle. They need layered sprays with readable leaf edges, dark interiors and bright rims."
4. Bushes: "rounded, fuzzy, in a row". The boulder "sits on the soil like a prop. Bury its base, pile litter against it and add moss."
5. Near plants: "one large, clean, repeated shape packed into a hedge-like strip along the bottom. Vary size, angle and damage, and let the patch thin out irregularly."
Praised: veins, translucency and yellowing of the near leaves, warm backlight, layout, trunks at the right, hazy tree line.

**Grukmar bog marches, after round 4** (5.5-9 three times, against a photograph).
1. "Foliage is clumped into dark, hard-edged broadleaf balls", "like oak". "It should be feathery, fine-needled, flat-layered cypress sprays, bright yellow-green where lit."
2. Moss: "thin, separate, wavy ribbons of similar width. It should hang in dense grey tapering curtains that merge and shroud the branches and trunk."
3. Trunk feet: "smooth cones with stretched vertical bark, meeting the water on a clean line. Add deep buttress flutes, ragged root lobes, a waterline stain and debris." Knees look like smooth pegs.
4. Water in the middle: "broad milky wave bands and blocky broken reflections. Use still, dark water with sharp vertical reflections."
5. "One olive-grey wash, with no sunlit/shaded contrast. Add a directional key, cooler shadows and a clearer sky."
Praised by all: receding trunks in mist, lily pads.

**Frostgard pine road, after round 5** (5.5-7.5 three times).
1. Tall crowns: "flat, dark, leafy-looking cutouts with almost no snow. They should be drooping needle boughs in layers, with snow loaded on top and dark undersides."
2. Grass: "sparse, stiff strokes, some lying flat like scratches. Use dense clumps with pale, snow-capped seed heads, massed in drifts."
3. Bark is "coarse, high-contrast stretched" with "a white fade at the base": finer plates, snow packed on one side, a mounded collar.
4. Road: "a brown decal with blurry, torn edges, sitting on top of the snow. Sink it, with raised banks, ruts and grass overhanging."
5. "A nearly flat floor, with small firs repeating one shape": a slope, varied heights, overlapping stands; snow on firs as rounded loads.
Praised: the snowy firs in the middle and the path give depth, trunks frame it.

**Umbra'kor fungus deep, won in round 4.** Critics pick it as "a full place: stream, two banks, receding caps, purple and orange accents". All six still
call the reference's single mushrooms better, and its picture shows little ground, so the win is narrow and rests on the scene. Still weak:
1. Caps: "comb-like cap streaks", "ruler-straight gills": finer irregular fibres, translucent rims.
2. Right background: "hard-edged, flat, dark planes": rock detail or mist.
3. Stream: "uniform horizontal dashes": broken cap reflections, calm patches, wet banks.
4. Left slope and boulders: smooth, smeared: layered moss, roots, plants at the stem bases.

**Lumeshire grain march, after round 4** (6-8, 6-7.5, 6-8.5). Round 3 (4.5-8.5 three times) was worse and was taken back.
What failed in round 3: "one mustard yellow on near-black stems, like a cartoon", "ragged columns of coarse lime chips", "smooth orange plastic" road, "separate sticks on bare soil".
Still open, light first in all three: light through ears and awns with stems grading "from gold to shaded brown" (never near black), fine dense poplars, soft cloud edges, a road with ruts, clods, stones and a ragged verge, bent stalks, straw and leaves at the base.

**Frostgard fjord, after round 2, against a photograph** (6-8.3, 6-8.5, 6.3-8.5). All three name the same gaps in nearly the same order.
1. Mountains (largest): "The left spire is a near-perfect cone with a needle tip". Snow lies in "camouflage" blotches, "ignoring slope and ledges. It should collect in gullies, on ledges and on gentler faces, leave steep rock bare, and sit on broken ridgelines."
2. Far range: "a row of evenly sized, repeated bumps with the same blotch pattern and hard contrast. It needs varied peak heights, finer detail, and paler, bluer, lower-contrast haze".
3. Aurora: "The lower edge is a clean, hard ribbon, the vertical rays are evenly spaced like a curtain, and the right side ends in an abrupt vertical cut". "It needs uneven brightness, soft diffuse spill, broken rays and a gradual fade."
4. Ice: "Cracks need depth, branching and varied width; snow needs drifted, feathered edges."
5. Left bank: "The grass is stiff, separate, pale blades over a flat orange-brown patch"; boulders "sit on the snow without drifts or contact shadow".
Praised: framing, the sweep of the aurora and its green reflection in the ice. Not looked at: flicker in motion.
At low quality the boulders in front are not drawn.

**Wyrmreach storm coast, after round 2** (6.8-5.5, 6.5-4.5, 6-5; then 6.1-5.4, 5.5-6.3, 5.3-5.8). The first three critics chose ours, two of the next three did not.
1. Cliff: "thin, evenly spaced pink/white/grey stripes wrap every bulge like a contour texture. It should have a few uneven beds of varied thickness, broken by fractures, ledges, fallen blocks and stains."
2. Grass: "isolated dark hooked stalks stand in even spacing on bare mud. They should gather into dense clumps of mixed height with dead blades, seed heads and a thatched base."
3. Water and wet shore: "blurry white smears with no crests, spray or thickness"; "a regular dark ripple pattern that looks like a stretched texture. It needs defined breaking edges, lacy foam, a thin wash line and smooth reflective wet sand."
4. Sky: "smeared into streaks with a swirl right of the tower, and the bright band is nearly blown out. It needs structured cloud masses and retained highlight detail."
5. Mist at the foot of the cliff is "a flat pale patch"; rain is "thin, straight scratches".
Praised: backlight, the silver path on the sea that leads to the tower, clear foreground, middle and distance.
Seen by the builder: close to the cliff the rock is cross-hatched and very dark. Not tried: walking up the cliff, where the eye may enter the rock.

**Wyrmreach** has no picture to be judged against. Seen by the orchestrator: the crust reads well; crystals fading between levels show a dotted pattern, and loose shards near the eye look like flat black scraps. In the black garden the sky shows blocky steps near the ember light, and the ground beyond the first rows is very dark.

**Autumn.** Crowns are poles with lumps of merged leaves, one ends in a spike: full layered crowns of small separate leaves. Flat overcast
light: low warm sun, glow through leaves, dappled ground shadow. Cattails are fat glossy sausages beside stiff agave-like fans. The stream is
a grey strip without reflections or wet margin. Far trees bleach to cream. Fallen leaves are missing.

**Every scene.** Pole-like alder with a few leaf lumps; flat blue stream with a hard edge; willow strands like paper chains.
