// Lägger ut spelservern och skriver in adressen i /spel-server.js.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const here = resolve(import.meta.dirname, '..'), out = join(mkdtempSync(join(tmpdir(), 'spel-')), 'ut.ndjson');
const r = spawnSync('npx', ['wrangler', 'deploy'], { cwd: here, stdio: 'inherit', env: { ...process.env, WRANGLER_OUTPUT_FILE_PATH: out } });
if (r.status) process.exit(r.status);
const url = readFileSync(out, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((e) => e.type === 'deploy').flatMap((e) => e.targets ?? []).find((t) => t.includes('workers.dev'));
if (!url) { console.error('\nHittade ingen workers.dev-adress. Skriv in den själv i spel-server.js.'); process.exit(1); }
const addr = (url.startsWith('http') ? url : 'https://' + url).replace(/\/+$/, '');
const f = resolve(here, '..', 'spel-server.js');
writeFileSync(f, readFileSync(f, 'utf8').replace(/window\.SPELSERVER = .*;/, `window.SPELSERVER = '${addr}';`));
console.log(`\nKlart! ${addr} står nu i spel-server.js. Checka in och pusha den filen.`);
