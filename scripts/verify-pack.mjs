// Checks the new package: exactly one zip in dist/, holding every file of the fresh app/ build, byte for byte, and nothing else from app/.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const fail = (msg) => { console.error('[pack] FAILED: ' + msg); process.exit(1); };
const zips = readdirSync(join(root, 'dist')).filter((f) => f.endsWith('.zip'));
if (zips.length !== 1) fail('expected 1 zip in dist/, found ' + zips.length + ': ' + zips.join(', '));
const zip = join(root, 'dist', zips[0]);

const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const built = walk(join(root, 'app')).map((f) => relative(root, f));
const packed = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).split('\n').filter((f) => f && !f.endsWith('/'));

const missing = built.filter((f) => !packed.includes(f));
if (missing.length) fail('not in the package: ' + missing.join(', '));
const stale = packed.filter((f) => f.startsWith('app/') && !built.includes(f));
if (stale.length) fail('stale files in the package: ' + stale.join(', '));
const changed = built.filter((f) => !execFileSync('unzip', ['-p', zip, f]).equals(readFileSync(join(root, f))));
if (changed.length) fail('package differs from the build: ' + changed.join(', '));

const kb = (statSync(zip).size / 1024).toFixed(1);
console.log('[pack] OK ' + relative(root, zip) + ' (' + kb + ' KB, ' + statSync(zip).mtime.toLocaleString() + ')');
packed.forEach((f) => console.log('  ' + f));
