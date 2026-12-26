# Gauntlet status

Scores are ours vs reference, out of 10. A piece is won with 2 of 3 blind critics and within the budget.

| Piece | Ours | Reference | Rounds | State |
|---|---|---|---|---|
| silver-grass | `preset silver-grass` | tsushima-pampas-field | baseline 3.5-9, 3-9, 3.5-9; round 1 5.5-8, 5.5-8, 5.5-8 | Behind, 0 of 3 |
| jungle | `scene coastal-jungle` | windrose-jungle (left part) | baseline 4-8.5, 3.5-8.5, 4-8.5; round 1 5-7.5, 5-7.5, 5-8 | Behind, 0 of 3 |
| green-hills | `scene oak-vale` | zelda-faron (left part) | baseline 6-3.5, 5.5-3.5, 6-3.5 | Not counted: that crop was hazy and without a subject. Next time against zelda-hills |
| autumn-grove | `scene birch-water` | witness-autumn (right part) | baseline 5.5-8, 5.5-8.5, 5-7.5 | Behind, 0 of 3 |

The critics never learn that one picture is ours, but agents started from one session see its first message, which names the project and
the games. So they are not free of context. Read wins with that in mind.

## Judging shots

```
silver grass  preset silver-grass --size 1200x640
jungle        scene coastal-jungle --mode walk --size 900x1165   (the pair crops it to 449x581)
others        scene ID --mode walk --size 1200x675
```

## Budget

Counted at high, 1200x675, walking: silver grass 461,000 triangles and 78 calls; coastal jungle 307,000 and 232 calls (over: 200); jungle river
577,000 and 270; oak vale 1,025,000 and 211; birch water 1,049,000 and 255; spruce gorge 979,000 and 249. Only software drawing on WebGL 2 was
used. No real phone, laptop graphics card or WebGPU device has been measured.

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

**Autumn.** Crowns are poles with lumps of merged leaves, one ends in a spike: full layered crowns of small separate leaves. Flat overcast
light: low warm sun, glow through leaves, dappled ground shadow. Cattails are fat glossy sausages beside stiff agave-like fans. The stream is
a grey strip without reflections or wet margin. Far trees bleach to cream. Fallen leaves are missing.

**Every scene.** Pole-like alder with a few leaf lumps; flat blue stream with a hard edge; willow strands like paper chains.
