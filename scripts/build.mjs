// Copies public/ into dist/ next to the compiled JavaScript and writes the service worker's file list.
// No bundler: the browser loads the compiled ES modules directly.
import { cp, readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'dist');
await cp(join(root, 'public'), dist, { recursive: true });

async function walk(dir) {
  const out = [];
  for (const name of await readdir(dir)) {
    const p = join(dir, name);
    if ((await stat(p)).isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

const files = (await walk(dist)).map((p) => relative(dist, p)).filter((p) => p !== 'sw.js' && p !== 'config.json' && !p.startsWith('template/')).sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(await readFile(join(dist, f)));
const version = hash.digest('hex').slice(0, 12);
const precache = ['./', ...files.map((f) => './' + f)];
const sw = (await readFile(join(dist, 'sw.js'), 'utf8')).replace('__BUILD_VERSION__', version).replace('__PRECACHE__', JSON.stringify(precache, null, 2));
await writeFile(join(dist, 'sw.js'), sw);
await writeFile(join(dist, 'version.json'), JSON.stringify({ version, builtAt: new Date().toISOString() }) + '\n');
console.log(`Built dist/ (${files.length} files, version ${version})`);
