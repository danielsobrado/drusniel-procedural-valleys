import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../src/', import.meta.url));

/** A name for the code that grows plants and land, so that a browser never keeps what older code has grown. */
export function growthVersion() {
  const hash = createHash('sha256');
  for (const folder of ['core', 'trees', 'understory', 'valley']) {
    const files = readdirSync(source + folder, { recursive: true }).map(String).filter((name) => name.endsWith('.ts'));
    for (const name of files.map((file) => file.replaceAll('\\', '/')).sort()) {
      hash.update(name).update(readFileSync(`${source}${folder}/${name}`, 'utf8').replaceAll('\r\n', '\n'));
    }
  }
  return hash.digest('hex').slice(0, 12);
}
