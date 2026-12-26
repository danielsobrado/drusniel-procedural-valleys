# The Lab for an assistant

`tools/lab-mcp/server.mjs` is an MCP server. With it an assistant such as Claude Code sees the Lab itself:
it can picture a scene, change the code, and picture the same scene again.

| Tool | What it does |
| --- | --- |
| `lab_list` | Names of presets, scenes and species, and every setting with its value and range |
| `lab_picture` | One picture of a scene or plant, from its own view or a camera you place. `keep` remembers it by a name |
| `lab_compare` | Two pictures side by side and how much of them differs: a kept one against the code of now, or a view without and with a change of settings |
| `lab_tour` | Several views on one sheet, in about 5 s a view; the quickest way to see what a change did everywhere |
| `lab_lineup` | The views mixed with pictures of your own in random order, and the answers in a file beside them, for blind critiques |
| `lab_measure` | Milliseconds a frame, without and with a change of settings |

Improving something usually goes like this: `lab_picture` with `keep: "before"`, change the code, then
`lab_compare` with `kept: "before"`. The wind stands still in every picture, so only the change shows.

The views of a tour and a line-up are named in `tools/lab-mcp/views.json`: a scene, its mode, a camera and settings.

A blind critique goes like this: `lab_lineup` with a folder of reference pictures, then several critics who see only the
mixed folder and score every picture. Compare the scores with the answers, change what most critics name, and look at
it with `lab_tour` before the next round. Reference pictures belong to others: keep them out of the repository.

- The Lab runs in a browser without a window. It starts at the first call and closes after five minutes without one.
- Between calls the page stops drawing, so it does not slow anything else down.
- After a change in `src` or `config` the page is loaded again before the next call.
- Kept pictures are lost when the server ends. Give `file`, a full path to a new `.jpg`, to save one.
- Frame times suffer from anything else that uses the graphics card. Trust only differences larger than the spread.
- It uses Microsoft Edge. Set `LAB_BROWSER` to `chrome` for Chrome.

## Connect it

Claude Code finds it by itself in this folder (`.mcp.json`) and asks once whether to use it. For another project, run this there:

```
claude mcp add valley-lab -- node C:/path/to/drusniel-procedural-valleys/tools/lab-mcp/server.mjs
```
