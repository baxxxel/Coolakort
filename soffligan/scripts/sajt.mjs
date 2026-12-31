// Kopierar de byggda sidorna till repots rot, där GitHub Pages läser dem.
import { cpSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
const here = resolve(import.meta.dirname, '..'), root = resolve(here, '..');
for (const d of ['tv', 'spela']) {
  rmSync(resolve(root, d), { recursive: true, force: true });
  cpSync(resolve(here, 'dist', d), resolve(root, d), { recursive: true });
}
console.log('Sidorna ligger i /tv och /spela');
