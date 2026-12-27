# The gauntlet

How the Lab's scenery is improved: builders make it better, and critics who do not know which picture is ours
compare it with reference images until ours win. The method comes from drusniel-procedural-stones.

1. **Bar.** Every piece has one reference image from [REFERENCES.md](REFERENCES.md) and a budget (below).
2. **Builder.** One agent per piece, given [BRIEF.md](BRIEF.md) and its part of [STATUS.md](STATUS.md), in its own git
   worktree, branch and dev server port. It studies the reference beside our render, fixes the largest gap at its
   cause, captures, and hands back a capture command and an honest list of weaknesses. It never judges itself and never pushes.
3. **Capture.** `python3 tools/gauntlet/capture.py PORT OUT.png KIND ID ...` renders a clean frame. It needs
   Playwright for Python with Chromium.
4. **Pair.** `tools/gauntlet/round.sh PIECE ROUND OURS.png REFERENCE` makes three; `python3 tools/gauntlet/pair.py ID OURS.png REFERENCE` matches size and compression, letters the two
   pictures at random and keeps the key apart.
5. **Critic.** A new agent each time, given only [JUDGE.md](JUDGE.md) and the pair. A critic who recognises a picture
   does not count.
6. **Loop.** If the reference wins, the critique goes back to the builder word for word. A piece is won when at least
   two of three independent critics pick ours and it keeps the budget. STATUS.md keeps the score.
7. **Ship.** The orchestrator merges, runs `npm run pack:check`, looks at the merged pictures, raises the version,
   tags it, pushes `main` and deploys the Lab.

## Budget

As `capture.py` counts it, at eye height:

| Quality | Triangles | Draw calls |
|---|---|---|
| High | 500,000 | 200 |
| Medium | 250,000 | 200 |
| Low | 100,000 | 200 |

Rendering in software says nothing about frame rate; measure that on real devices.
