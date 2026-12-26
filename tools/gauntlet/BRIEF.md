# Builder brief

Goal (owner's words): make this valley lab vastly better in all directions. The bar is concrete: the images named in
REFERENCES.md. After each round critics with no context see your render and a reference side by side, unlabelled, and
pick the better scenery. When they pick the reference you get the largest gaps back. Never settle for "good for a web demo".

You work alone in your own git worktree (path in your task), on your branch.

Loop: look at the reference (Read the image) -> look at our render -> name the biggest visible gap -> fix it at its cause
-> capture -> view it beside the reference -> repeat. Be your own harsh critic, but don't grade yourself in the report.

Tools
- Dev server from your worktree: `npx vite --host 127.0.0.1 --port PORT --strictPort`, detached. Use only your port. Stop
  only processes you started, by their id; never use `pkill`.
- `python3 tools/gauntlet/capture.py PORT out.png KIND ID ...` (read its docstring). It prints triangles and draw calls.
  There is no graphics card and only two cores: one capture at a time, 800x450 while iterating. Scratch files go in your own folder.
- Reference pictures never enter the repository and are never used as textures. No game titles or brands in code, presets or commits.

Budget at eye height: high 500,000 triangles and 200 draw calls, medium 250,000, low 100,000. Report counts before and
after. Dense looks come from clumps, fewer but wider far blades, billboards and haze, not from more triangles.
Every look must also work on the WebGL 2 fallback, and no shader may need compute without another path.

Code rules (from the owner)
- KISS, YAGNI, SOLID; production quality. Minimal, generic comments that will stay true (never "now", "new", "fixed").
- Constants apart from code; settings in config/*.yaml, not hardcoded. After editing YAML run `npm run generate:config`.
- Everything visual is a parameter with a default, reachable in the Inspector; a look that changes shaders has a switch in `features`.
- The library core stays free of three.js and browser APIs. The Lab and the library share one implementation. Leaves, bark and
  blades are drawn by code.
- Deterministic by seed. Existing presets, scenes, seeds and saved projects keep working; what changes the growing code changes its cached version.
- Focused tests in tests/. Before handing back: `npx tsc --noEmit && npx vitest run` green.
- Stay in your area; others edit other files at the same time. Where you must touch a shared file, keep the diff small and additive.

Git: commit to your branch every 10 to 15 minutes, message in the imperative. Never push, deploy or touch other branches.

Hand back after about 45 minutes of work: the exact capture command of the best judging shot, the picture's path, what changed
in five lines, counts before and after at all three qualities, what is still weak, and test results as they really came out.
