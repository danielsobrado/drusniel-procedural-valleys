import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { build } from 'vite';

const execFileAsync = promisify(execFile);
const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptDirectory, '..');
const npmCommand = process.platform === 'win32'
  ? (process.env.ComSpec ?? 'cmd.exe')
  : 'npm';
const npmCommandPrefix = process.platform === 'win32'
  ? ['/d', '/s', '/c', 'npm.cmd']
  : [];
const temporaryRoot = await mkdtemp(join(tmpdir(), 'procedural-valleys-package-'));

async function run(command, args, cwd) {
  try {
    return await execFileAsync(command, args, {
      cwd,
      maxBuffer: 10 * 1024 * 1024,
      windowsHide: true
    });
  } catch (error) {
    const stdout = typeof error?.stdout === 'string' ? error.stdout.trim() : '';
    const stderr = typeof error?.stderr === 'string' ? error.stderr.trim() : '';
    const details = [stdout, stderr].filter(Boolean).join('\n');
    throw new Error(`Command failed: ${command} ${args.join(' ')}${details ? `\n${details}` : ''}`);
  }
}

function runNpm(args, cwd) {
  return run(npmCommand, [...npmCommandPrefix, ...args], cwd);
}

try {
  const packDirectory = join(temporaryRoot, 'pack');
  const consumerDirectory = join(temporaryRoot, 'consumer');
  await mkdir(packDirectory, { recursive: true });
  await mkdir(consumerDirectory, { recursive: true });

  await runNpm(['pack', '--pack-destination', packDirectory], repositoryRoot);
  const filename = (await readdir(packDirectory)).find((name) => name.endsWith('.tgz'));
  if (filename === undefined) {
    throw new Error('npm pack did not produce a package tarball.');
  }

  const tarball = join(packDirectory, filename);
  await writeFile(
    join(consumerDirectory, 'package.json'),
    `${JSON.stringify({ private: true, type: 'module' }, null, 2)}\n`,
    'utf8'
  );
  await runNpm(
    ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--no-package-lock', tarball],
    consumerDirectory
  );

  const consumerNodeModules = join(consumerDirectory, 'node_modules');
  const consumerThree = join(consumerNodeModules, 'three');
  await rm(consumerThree, { recursive: true, force: true });
  await cp(resolve(repositoryRoot, 'node_modules/three'), consumerThree, {
    recursive: true
  });

  const sourceTypes = resolve(repositoryRoot, 'node_modules/@types');
  const consumerTypes = join(consumerNodeModules, '@types');
  try {
    await readFile(resolve(sourceTypes, 'three/package.json'), 'utf8');
    await rm(consumerTypes, { recursive: true, force: true });
    await cp(sourceTypes, consumerTypes, {
      recursive: true
    });
  } catch {
    throw new Error('Local @types dependencies are required for the packed TypeScript consumer check.');
  }

  const smokeSource = `
import { buildValley, findValley, generatePlant, generateTree, GROWTH_VERSION, growthKey, VALLEYS } from '@drusniel/procedural-valleys';
import { ValleyScene, VegetationKit } from '@drusniel/procedural-valleys/three';
import { PerspectiveCamera } from 'three/webgpu';

const tree = generateTree({ species: 'oak', seed: 5 });
if (tree.metrics.length !== 4 || tree.metrics[3].foliage.triangleCount >= tree.metrics[0].foliage.triangleCount) {
  throw new Error('Levels of detail do not get lighter.');
}
if (generatePlant('fern_lady').indices.length === 0) throw new Error('A plant is empty.');
if (!growthKey('plant', { id: 'fern_lady' }).startsWith(\`\${GROWTH_VERSION}|\`)) throw new Error('A grown plant has no version.');
if (VALLEYS.length === 0) throw new Error('The valleys are missing.');
const kit = new VegetationKit();
const valley = new ValleyScene(kit, buildValley(findValley('oak-vale').recipe));
const camera = new PerspectiveCamera();
camera.updateMatrixWorld();
valley.update(camera);
if (valley.object.children.length < 5) throw new Error('The valley is empty.');
valley.dispose();
kit.dispose();
`;
  await writeFile(join(consumerDirectory, 'smoke.mjs'), smokeSource.trimStart(), 'utf8');
  await run(process.execPath, [join(consumerDirectory, 'smoke.mjs')], consumerDirectory);

  const typeSource = `
import { generateTree, type GeneratedTree, type ValleyRecipe } from '@drusniel/procedural-valleys';
import { VegetationKit, type SeasonName } from '@drusniel/procedural-valleys/three';

const tree: GeneratedTree = generateTree({ species: 'birch', seed: 274, shape: { height: 9 } });
const season: SeasonName = 'autumn';
new VegetationKit().environment.setSeason(season);
export type Recipe = ValleyRecipe;
export default tree;
`;
  await writeFile(join(consumerDirectory, 'consumer.ts'), typeSource.trimStart(), 'utf8');
  await writeFile(
    join(consumerDirectory, 'tsconfig.json'),
    `${JSON.stringify({
      compilerOptions: {
        target: 'ES2022',
        module: 'NodeNext',
        moduleResolution: 'NodeNext',
        strict: true,
        noEmit: true,
        skipLibCheck: false
      },
      include: ['consumer.ts']
    }, null, 2)}\n`,
    'utf8'
  );
  await run(
    process.execPath,
    [resolve(repositoryRoot, 'node_modules/typescript/bin/tsc'), '--project', 'tsconfig.json'],
    consumerDirectory
  );

  // Nothing under public/ may travel with the code.
  const packaged = await readdir(join(consumerNodeModules, '@drusniel/procedural-valleys'), {
    recursive: true
  });
  const assets = packaged.filter((name) => /\.(webp|png|jpe?g|exr|glb|ktx2)$/u.test(name));
  if (assets.length > 0) {
    throw new Error(`The package contains assets: ${assets.join(', ')}`);
  }

  for (const example of ['three-valley', 'walk-valleys']) {
    const exampleDirectory = join(consumerDirectory, example);
    await cp(resolve(repositoryRoot, 'examples', example), exampleDirectory, {
      recursive: true,
      filter: (source) => !source.includes('node_modules')
    });
    await run(
      process.execPath,
      [resolve(repositoryRoot, 'node_modules/typescript/bin/tsc'), '--project', 'tsconfig.json'],
      exampleDirectory
    );
    await build({ root: exampleDirectory, configFile: false, logLevel: 'error' });
    const bundled = await readdir(join(exampleDirectory, 'dist/assets'));
    if (!bundled.some((name) => name.startsWith('worker-'))) {
      throw new Error(`The example ${example} was bundled without the worker.`);
    }
  }
  console.log('The packed package works in a separate project.');
} finally {
  await rm(temporaryRoot, { recursive: true, force: true });
}
