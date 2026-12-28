# Handover

For an assistant that continues without any memory of the work. Paste the prompt below into a new session, or read it here.

## Prompt

Continue https://github.com/danielsobrado/drusniel-procedural-valleys from the latest commit of `main` (TypeScript, Vite, Three.js with
WebGPURenderer and a WebGL 2 fallback: a procedural library of grass, trees, undergrowth and planted valleys, plus the "Procedural Valley Lab").
You may push `main`, push tags and deploy to GitHub Pages (`npm run build:app`, then `npx gh-pages -d dist -b gh-pages`). Never publish to npm.
drusniel-procedural-stones, drusniel-world-builder, drusniel-procedural-textures and drusniel (the lore) are read-only sources.

Read first: README.md, docs/library.md, docs/world-scenes.md and everything in tools/gauntlet/ (README the process, BRIEF builder rules, JUDGE
critic rules, STATUS scores, counts and open critique, REFERENCES pictures and sources, this file). Then `npm ci` and `npm run pack:check`.

Goal (owner's words): make this valley lab 1000x better in all directions, judged against real images of the games with the best scenery, with
looks Three.js can reach at a good frame rate; different biomes and different styles for different scenes, among them the realms of the world of
Drusniel (Wyrmreach, Frostgard and the others); all of it usable in the library and in the Lab.

Loop: one builder agent per piece in its own worktree, branch and port; captures; pairs lettered at random; three fresh critics a round who get
only JUDGE.md and the pair; the critique goes back word for word; a piece is won with at least 2 of 3 and within the budget. Merge, run
`npm run pack:check`, look at the merged pictures, raise the version, add a README section with a real picture (newest first), commit, tag,
push, deploy, and send the owner a picture with scores and triangle counts. Small and often; commit every 10 to 15 minutes.

Owner's rules: KISS, YAGNI, SOLID, production quality; minimal comments that stay true; constants apart from code; settings in config/*.yaml
(`npm run generate:config` after edits); everything visual is a parameter in the Inspector; the library core stays free of three.js and the
browser; one implementation for Lab and library; leaves, bark and blades drawn by code; no game titles or brands outside REFERENCES.md and
STATUS.md; reference pictures never enter the repository; present presets, scenes, seeds and saved projects keep working. The owner reads on a
phone: short updates, result first, and say what was not verified. Never announce a win from one verdict.

## Where things stand

- V0.6.2 is on `main` and deployed: nine scenes of Drusniel. The fungus deep is the first piece won (5 of 6 critics, narrowly). The storm coast is
  level with its reference (4 of 6: 3 of 3, then 1 of 3), so not won; every other judged piece is behind, 0 of 3. STATUS.md has all scores, judging shots, counts and the critics' words, largest gap first.
- No builder is running and no branch waits to be merged. The remote branch `realms-v0.3` is an old backup the owner may delete.
- The reference crops are not in the repository and stay with the session that made them: fetch them again with REFERENCES.md (sources and crops).
- Tags `v0.2.0-beta.0`, `v0.3.0-beta.0`, `v0.4.0-beta.0`, `v0.5.0-beta.0`, `v0.6.0-beta.0`, `v0.6.1-beta.0` and `v0.6.2-beta.0` belong on the commits named "Release V0.2...", "Release V0.3..." "Release V0.4...", "Release V0.5..." "Release V0.6:..." "Release V0.6.1:..." and "Release V0.6.2:...". All of them
  are on GitHub.
- Scenes of Drusniel: plan and state in docs/world-scenes.md. Each realm has a file in src/valley/realms/.

## Next, in this order

1. Storm coast, round 3: it is level, so its cliff and grass may win it. Fjord, round 3: mountains and snow first. Then Lumeshire's light and Elenoria's lit ground.
   Then Grukmar and Frostgard as whole pictures, and the three scenes still marked "Planned".
2. Silver grass and coastal jungle (second reference: green-hell), round 2: STATUS.md lists the gaps, largest first.
3. Green hills (reference zelda-hills), autumn grove, aspen path, bamboo grove, gold foothills, cedar slope, dusk forest.
4. Budget: oak vale, birch water and spruce gorge draw about a million triangles at eye height; the limit is 500,000 and 200 draw calls.
5. Alder is a bundle of poles with a few leaf lumps; cattails are fat and glossy; both show in several scenes.
6. Editor: picture pickers for grass, ground, sky and leaf colours; a performance screen that can be read on phones.
7. Fine strengths of looks live in src/library/three/looks/values.ts; the owner wants what shapes a picture in config/*.yaml and the Inspector.
   Candidates: folds and gaps of gills, lights on the roof, straw and ruts of the cart road, raggedness of heaped clouds.
8. A short checklist for the owner to read out frame times on a phone and a laptop. Nothing was ever measured on a real device.

## A round, step by step

1. `git worktree add -b build/NAME ../wt-NAME main`, link node_modules, give the builder BRIEF.md, the critique, picture and reference side by side.
2. Capture ours with the judging shot from STATUS.md, then `tools/gauntlet/round.sh PIECE rN OURS.png REF.png`.
3. Three fresh critics, one pair each: "Read JUDGE.md and follow it exactly. Judge one pair: ... Open no other file or folder. Judge the pixels only."
   Read the keys under $GAUNTLET_DIR/keys (default /tmp/gauntlet/keys) only after their verdicts.
4. Write scores and quotes into STATUS.md, send them back, or merge. Count triangles in several frames: shadows are redrawn only in some.
5. Wait for the builder's report before merging and removing its worktree: V0.6 went out without a last fix because that was skipped.

## Working without a graphics card

- `capture.py` stops the draw loop, loads in a small window and draws only the kept frame: 16 to 50 seconds a picture. With the loop running a
  valley took over four minutes. One capture at a time; two builders at once are enough for two cores.
- Dev server: `npx vite --host 127.0.0.1 --port PORT --strictPort`. The Lab's MCP server and the thumbnail script expect Edge on Windows.
- Reference pictures: sites are blocked for the shell, but a browser tool can open the image addresses in REFERENCES.md at 1920x992; its
  screenshots are large enough. Store the crops outside the repository. Steam lists the addresses of a game's pictures at
  `https://store.steampowered.com/api/appdetails?appids=ID&filters=screenshots`.
- `node_modules` in a worktree is a link to the main one; install only in the main checkout.

## With a graphics card

- On Windows `capture.py ... --gpu` draws with the installed Edge and the real card, about 25 seconds a picture. The picture counts for judging too.
- A worktree's `node_modules` may be a junction: remove it with `cmd /c rmdir` before `git worktree remove`, or the real folder may be emptied.

## Lessons

- The owner works on `main` from his own machine too. `git fetch` before every push and every deploy, and join his commits first: a deploy once
  replaced a version he had just published. A clone may fetch `main` only, so its `origin/gh-pages` can be stale: look at the published branch with
  `git ls-remote origin gh-pages` and `git fetch origin gh-pages`, then read `FETCH_HEAD`.
- Agents started from one session see its first message, so critics know the project and the games. Start critics from a clean session if you can.
- A bad crop makes a false win: the first hills pair was "won" 3 of 3 against a hazy corner without a subject.
- Critics name causes, not taste: light and value structure came first in every round, before leaf detail.
- Two builders both touch config/lab.yaml and SunRig.ts; expect small conflicts there and keep both sides.
- Merge the fix of a shared cause first, then judge: a wrong sun in captures had changed every picture.
- Lay picture and reference side by side first and match colour, values and composition; that won the first piece in four rounds.
- A round can make a picture worse. Keep the last finals under another name, compare with them, and take a failed round back.
- After a narrow win, ask three new critics with new lettering before calling it won.
