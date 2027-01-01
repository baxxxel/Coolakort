// Bygger frågor och kartor till Kartnålen. Behövs bara när frågorna eller kartan ändras:
//   npm i --no-save world-atlas topojson-client topojson-server topojson-simplify all-the-cities flag-icons i18n-iso-countries
//   node geo/bygg.mjs <ne_10m_lakes.geojson> <ne_50m_lakes.geojson>      (från Natural Earth, fri att använda)
import { createRequire } from 'node:module';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as F from './fragor.mjs';
const here = resolve(import.meta.dirname, '..'), req = createRequire(resolve(process.env.GEO_NPM ?? here, 'x.js')), J = (f) => JSON.parse(readFileSync(f, 'utf8'));
const cities = req('all-the-cities'), iso = req('i18n-iso-countries'), { feature } = req('topojson-client'), { topology } = req('topojson-server'), { presimplify, simplify, quantile } = req('topojson-simplify');
iso.registerLocale(req('i18n-iso-countries/langs/sv.json'));
const fel = [], land = (cc) => ({ US: 'USA', GB: 'Storbritannien', CD: 'Kongo-Kinshasa', CG: 'Kongo-Brazzaville', CZ: 'Tjeckien', KR: 'Sydkorea', KP: 'Nordkorea', RU: 'Ryssland', VN: 'Vietnam', SY: 'Syrien', LA: 'Laos', MD: 'Moldavien', MK: 'Nordmakedonien', TZ: 'Tanzania', IR: 'Iran', BO: 'Bolivia', VE: 'Venezuela', BN: 'Brunei', TL: 'Östtimor', SZ: 'Eswatini', HK: 'Kina', TW: 'Taiwan', CI: 'Elfenbenskusten', BY: 'Belarus', BD: 'Bangladesh', KG: 'Kirgizistan', FJ: 'Fiji', MM: 'Myanmar', GW: 'Guinea-Bissau' })[cc] ?? iso.getName(cc, 'sv');
const r2 = (n) => Math.round(n * 1000) / 1000, norm = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’'`.]/g, '');

// ---------- Kartor ----------
const num = (id) => iso.numericToAlpha2(String(id).padStart(3, '0')) ?? null;
function lander(res, p, box) {
  const geo = feature(J(req.resolve(`world-atlas/countries-${res}.json`)), 'countries');
  // Små områden utan egen kod (Kosovo, Norra Cypern, Somaliland) ritas men går inte att fråga om.
  const fs = geo.features.filter((f) => num(f.id) !== 'AQ'); let t = presimplify(topology({ c: { type: 'FeatureCollection', features: fs } }, 1e6)); if (p) t = simplify(t, quantile(t, p));
  return feature(t, 'c').features.map((f) => ({ cc: num(f.id), rings: polys(f.geometry, box) })).filter((c) => c.rings.length);
}
/** Ringar som korsar datumlinjen görs sammanhängande, annars dras de tvärs över kartan. */
const hel = (r) => { let o = 0; return r.map(([x, y], i) => { if (i) { const d = x - r[i - 1][0]; if (d > 180) o -= 360; else if (d < -180) o += 360; } return [x + o, y]; }); };
const polys = (g, box) => (!g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flatMap((p) => p.map(hel)).filter((r) => r.length > 3 && (!box || r.some(([x, y]) => x > box[0] && x < box[2] && y > box[1] && y < box[3])));
/** Heltal i hundradelar av en grad, första punkten och sedan skillnader. */
function pack(rings, q) { return rings.map((r) => { const o = []; let X = 0, Y = 0; for (const [x, y] of r) { const a = Math.round(x * q), b = Math.round(y * q); if (o.length && a === X && b === Y) continue; o.push(a - X, b - Y); X = a; Y = b; } return o; }).filter((o) => o.length > 6); }
const clip = (rings, [a, b, c, d]) => rings.map((r) => { let out = r; for (const [i, lim, s] of [[0, a, 1], [0, c, -1], [1, b, 1], [1, d, -1]]) { const inn = out; out = []; for (let k = 0; k < inn.length; k++) { const P = inn[k], Q = inn[(k + 1) % inn.length], pi = s * (P[i] - lim) >= 0, qi = s * (Q[i] - lim) >= 0; if (pi) out.push(P); if (pi !== qi) { const t = (lim - P[i]) / (Q[i] - P[i]); out.push([P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]); } } } return out; }).filter((r) => r.length > 3);
const NORD = [0, 52, 36, 72], W = lander('50m', 0.35), S = lander('10m', 0.55, NORD);
const lakes = (f, rank) => J(f).features.filter((x) => x.properties.scalerank <= rank).flatMap((x) => polys(x.geometry).slice(0, 1));
const out = resolve(here, 'public/spela/karta'); mkdirSync(out, { recursive: true });
const skriv = (n, o) => { const t = JSON.stringify(o); writeFileSync(resolve(out, n), t); console.log(n, Math.round(t.length / 1024), 'kB'); };
skriv('varld.json', { q: 50, land: W.map((c) => ({ cc: c.cc, r: pack(c.rings, 50) })).filter((c) => c.r.length), sjo: pack(lakes(process.argv[3], 2), 50) });
skriv('sverige.json', { q: 200, land: S.map((c) => ({ cc: c.cc, r: pack(clip(c.rings, NORD), 200) })).filter((c) => c.r.length), sjo: pack(clip(lakes(process.argv[2], 7).filter((r) => r.some(([x, y]) => x > 3 && x < 32 && y > 54 && y < 71)), NORD), 200) });

// ---------- Frågor ----------
const inne = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [d, e] = r[j]; if (b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a) c = !c; } return c; };
const km = (la, lo, lb, lp) => { const R = Math.PI / 180, h = Math.sin(((lb - la) * R) / 2) ** 2 + Math.cos(la * R) * Math.cos(lb * R) * Math.sin(((lp - lo) * R) / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); };
const fin = lander('50m', 0);
function koll(n, cc, la, lo) { const c = fin.find((x) => x.cc === cc); if (!c) return; if (c.rings.some((r) => inne(lo, la, r))) return; const d = Math.min(...c.rings.flatMap((r) => r.map(([x, y]) => km(la, lo, y, x)))); if (d > 30) fel.push(`${n}: ${Math.round(d)} km utanför ${cc}`); }
function stad(n, cc, sok = n) {
  const hit = cities.filter((c) => c.country === cc && norm(c.name) === norm(sok)).sort((a, b) => b.population - a.population)[0]; if (!hit) { fel.push(`hittar inte ${n} (${sok}, ${cc})`); return [0, 0]; }
  const [lo, la] = hit.loc.coordinates; koll(n, cc, la, lo); return [r2(la), r2(lo)];
}
const dela = (s) => s.split(';').map((x) => x.split('|'));
const Q = {}, mitt = {}; const plats = (cc) => (cc ? `, ${land(cc)}` : '');
Q.huvud = F.HUVUD.split(';').map((x) => { const cc = x.slice(0, 2), n = x.slice(3); const c = cities.filter((k) => k.country === cc && k.featureCode === 'PPLC').sort((a, b) => b.population - a.population)[0]; if (!c) { fel.push('ingen huvudstad ' + x); return [n, n, 0, 0]; } const [lo, la] = c.loc.coordinates; koll(n, cc, la, lo); return [n, n + plats(cc), r2(la), r2(lo), c.name]; });
writeFileSync('/tmp/huvud.txt', Q.huvud.map((q) => `${q[0]} = ${q[4]}`).join('\n')); Q.huvud = Q.huvud.map((q) => q.slice(0, 4));
Q.storstad = dela(F.STORSTAD).map(([n, cc, s]) => [n, n + plats(cc), ...stad(n, cc, s)]);
const medLand = (s) => dela(s).map(([t, n, cc, a, b]) => (b ? (koll(n, cc, +a, +b), [t, n + plats(cc), +a, +b]) : [t, n + plats(cc), ...stad(n, cc, a)]));
Q.kand = medLand(F.KAND); Q.musik = medLand(F.MUSIK); Q.os = medLand(F.OS); Q.flyg = medLand(F.FLYG); Q.film = medLand(F.FILM);
Q.under = dela(F.UNDER).map(([n, a, b, l]) => [n, `${n}, ${l}`, +a, +b]); Q.hande = dela(F.HANDE).map(([t, n, a, b]) => [t, n, +a, +b]);
Q.sverige = F.SVERIGE.split(';').map((n) => [n, n, ...stad(n, 'SE')]); Q.svkand = dela(F.SVKAND).map(([t, n, a, b]) => (b ? (koll(n, 'SE', +a, +b), [t, n, +a, +b]) : [t, n, ...stad(n, 'SE')]));
const ccs = (t, s) => [t, s.split(',')]; const namn = (a) => a.map(land).join(', ').replace(/, ([^,]*)$/, ' och $1');
const lq = (s) => dela(s).map(([t, c]) => { const a = c.split(','); return [t, namn(a), a]; }); Q.mat = lq(F.MAT); Q.djur = lq(F.DJUR); Q.film.push(...lq(F.FILMLAND)); Q.lander = F.LANDER.map((c) => [land(c), land(c), [c]]); Q.flaggor = F.LANDER.map((c) => [c.toLowerCase(), land(c), [c]]);
void ccs;
// Länder som kan vara rätt svar, i tiondels grader. Mitten är största delens tyngdpunkt.
const need = new Set(Object.values(Q).flat().flatMap((q) => (Array.isArray(q[2]) ? q[2] : []))), G = lander('50m', 0.45), L = {};
const yta = (r) => { let a = 0, x = 0, y = 0; for (let i = 0; i < r.length - 1; i++) { const k = r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; a += k; x += (r[i][0] + r[i + 1][0]) * k; y += (r[i][1] + r[i + 1][1]) * k; } return [Math.abs(a / 2), x / (3 * a), y / (3 * a)]; };
for (const cc of need) { const c = G.find((x) => x.cc === cc), f = fin.find((x) => x.cc === cc); if (!c || !f) { fel.push('karta saknas ' + cc); continue; } const [, x, y] = f.rings.map(yta).sort((a, b) => b[0] - a[0])[0]; let r = pack(c.rings, 10); if (!r.length) r = pack(f.rings, 10); if (!r.length) r = pack(f.rings, 100).map((k) => k.map((n) => Math.round(n / 10))); L[cc] = [r2(y), r2(x), r]; }
void mitt;
for (const [k, qs] of Object.entries(Q)) { const t = qs.map((q) => q[0]); if (new Set(t).size !== t.length) fel.push('dubblett i ' + k + ': ' + t.filter((x, i) => t.indexOf(x) !== i)); for (const q of qs) if (/undefined|null/.test(q[1])) fel.push('namn saknas: ' + q); }
const data = `// Skapad av geo/bygg.mjs. Ändra i geo/fragor.mjs i stället.\n/** Fråga: text, svar, och antingen lat och lon eller landskoder. */\nexport type Fraga = [string, string, number, number] | [string, string, string[]];\nexport const FRAGOR: Record<string, Fraga[]> = {\n${Object.entries(Q).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n')}\n};\n/** Land: mittpunkt och gränser i tiondels grader, som skillnader. */\nexport const LAND: Record<string, [number, number, number[][]]> = ${JSON.stringify(L)};\n`;
mkdirSync(resolve(here, 'src/geo'), { recursive: true }); writeFileSync(resolve(here, 'src/geo/data.ts'), data); console.log('data.ts', Math.round(data.length / 1024), 'kB');
const fd = resolve(here, 'public/spela/flaggor'); mkdirSync(fd, { recursive: true }); for (const c of F.LANDER) cpSync(resolve(req.resolve('flag-icons/package.json'), '..', `flags/4x3/${c.toLowerCase()}.svg`), resolve(fd, `${c.toLowerCase()}.svg`));
console.log(Object.entries(Q).map(([k, v]) => `${k} ${v.length}`).join(', '), '\n' + (fel.join('\n') || 'Inga fel'));
