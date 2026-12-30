/** Writes how many triangles every tree and plant has today to tests/triangle-budgets.json. Build the library first: `npm run record:budgets`. */
import { writeFile } from 'node:fs/promises';
import { generatePlant, generateTree, PLANT_LEVELS, PLANTS, TREE_SPECIES } from '../package-dist/index.js';

const SEED = 5;
const kinds = {
  trees: TREE_SPECIES.map(({ id }) => [id, generateTree({ species: id, seed: SEED }).levels.map(({ wood, foliage }) => (wood.indices.length + foliage.indices.length) / 3)]),
  plants: PLANTS.map(({ id }) => [id, PLANT_LEVELS.map((_, level) => generatePlant(id, level).indices.length / 3)])
};
const rows = Object.entries(kinds).map(([kind, counts]) => `  "${kind}": {\n${counts.map(([id, levels]) => `    "${id}": ${JSON.stringify(levels)}`).join(',\n')}\n  }`);
await writeFile(new URL('../tests/triangle-budgets.json', import.meta.url), `{\n${rows.join(',\n')}\n}\n`);
