// Körs av wrangler före varje uppladdning. Bygger sidorna om de saknas, till exempel i Cloudflares förhandsbygge.
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
process.chdir(new URL('..', import.meta.url).pathname);
const run = (c) => execSync(c, { stdio: 'inherit' });
if (!existsSync('dist')) {
  if (!existsSync('node_modules')) run('npm ci --include=dev');
  run('npx vite build');
}
