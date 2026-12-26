# The Lab for an assistant

`tools/lab-mcp/server.mjs` is an MCP server. With it an assistant such as Claude Code sees the Lab itself:
it can picture a scene, change the code, and picture the same scene again.

| Tool | What it does |
| --- | --- |
| `lab_list` | Names of presets, scenes and species, and every setting with its value and range |
| `lab_picture` | One picture of a scene or plant, from its own view or a camera you place. `keep` remembers it by a name |
| `lab_compare` | Two pictures side by side and how much of them differs: a kept one against the code of now, or a view without and with a change of settings |
| `lab_measure` | Milliseconds a frame, without and with a change of settings |

Improving something usually goes like this: `lab_picture` with `keep: "before"`, change the code, then
`lab_compare` with `kept: "before"`. The wind stands still in every picture, so only the change shows.

- The Lab runs in a browser without a window. It starts at the first call and closes after five minutes without one.
- After a change in `src` or `config` the page is loaded again before the next call.
- Kept pictures are lost when the server ends. Give `file`, a full path to a new `.jpg`, to save one.
- Frame times suffer from anything else that uses the graphics card. Trust only differences larger than the spread.
- It uses Microsoft Edge. Set `LAB_BROWSER` to `chrome` for Chrome.

## Connect it

Claude Code finds it by itself in this folder (`.mcp.json`) and asks once whether to use it. For another project, run this there:

```
claude mcp add valley-lab -- node C:/path/to/drusniel-procedural-valleys/tools/lab-mcp/server.mjs
```
