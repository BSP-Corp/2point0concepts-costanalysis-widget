// Removes the previous package so `zet pack` always writes a fresh dist/ zip.
import { rmSync } from 'node:fs';
rmSync(new URL('../dist', import.meta.url), { recursive: true, force: true });
console.log('[pack] removed old dist/');
