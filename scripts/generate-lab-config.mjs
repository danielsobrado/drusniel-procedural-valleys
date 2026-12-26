import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { parse } from 'yaml';

const CONFIGURATIONS = ['lab', 'lights', 'interface', 'presets'].map((name) => ({
  source: `config/${name}.yaml`,
  output: `src/config/${name}.generated.json`
}));

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptDirectory, '..');
const checkOnly = process.argv.includes('--check');

async function render(source) {
  const config = parse(await readFile(resolve(repositoryRoot, source), 'utf8'));
  if (typeof config !== 'object' || config === null) {
    throw new Error(`${source} must contain an object.`);
  }
  return `${JSON.stringify(config, null, 2)}\n`;
}

async function check(output, expected) {
  let actual;
  try {
    actual = await readFile(resolve(repositoryRoot, output), 'utf8');
  } catch {
    throw new Error(`${output} is missing. Run npm run generate:config.`);
  }
  if (actual !== expected) {
    throw new Error(`${output} is stale. Run npm run generate:config and commit the result.`);
  }
}

for (const { source, output } of CONFIGURATIONS) {
  const expected = await render(source);
  if (checkOnly) {
    await check(output, expected);
  } else {
    await writeFile(resolve(repositoryRoot, output), expected, 'utf8');
  }
}
