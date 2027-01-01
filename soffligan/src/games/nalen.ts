import { FRAGOR, Fraga, LAND } from '../geo/data';
import { Base, Game, Rng, fromPids, must, ranking, shuffle } from '../types';

/** Spellägen: namn i listan, frågan som ställs och vilken karta som gäller. */
export const LAGEN: Record<string, { n: string; q: string; karta?: 'sverige' }> = {
  huvud: { n: 'Världens huvudstäder', q: 'Var ligger huvudstaden?' }, storstad: { n: 'Världens storstäder', q: 'Var ligger staden?' }, lander: { n: 'Länder', q: 'Var ligger landet?' }, flaggor: { n: 'Flaggor', q: 'Vilket land har flaggan?' },
  kand: { n: 'Staden är känd för', q: 'Vilken stad är känd för det här?' }, mat: { n: 'Maträtter', q: 'Vilket land kommer rätten från?' }, under: { n: 'Sevärdheter och natur', q: 'Var finns det här?' }, hande: { n: 'Här hände det', q: 'Var hände det?' },
  sverige: { n: 'Svenska städer', q: 'Var ligger staden?', karta: 'sverige' }, svkand: { n: 'Svenska kännetecken', q: 'Var i Sverige finns eller hände det här?', karta: 'sverige' },
  musik: { n: 'Artisternas hemstad', q: 'Vilken stad kommer artisten från?' }, film: { n: 'Film och serier', q: 'Var utspelar den sig?' }, os: { n: 'OS-städer', q: 'Var hölls spelen?' }, flyg: { n: 'Flygplatskoder', q: 'Vart flyger du?' }, djur: { n: 'Djur', q: 'Var lever djuret vilt?' },
};
/** Skalan avgör hur snabbt poängen sjunker. Inom full räknas det som mitt i prick. */
const SKALA = { varld: { d: 2000, full: 40 }, sverige: { d: 260, full: 6 } };
type Pin = [number, number];
interface S extends Base {
  phase: 'guess' | 'show' | 'over'; modes: string[]; secs: number; rounds: number; round: number; turn: string[]; used: string[]; old: string[]; at: { m: string; i: number }; start: number; ends: number;
  pins: Record<string, Pin>; done: string[]; res: Record<string, { km: number; p: number }>; scores: Record<string, number>; gained: Record<string, number>;
}
const R = Math.PI / 180;
export function km([a, b]: Pin, [c, d]: Pin) { const h = Math.sin(((c - a) * R) / 2) ** 2 + Math.cos(a * R) * Math.cos(c * R) * Math.sin(((d - b) * R) / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); }
/** Avstånd till närmaste gräns, 0 inne i landet. */
export function tillLand([la, lo]: Pin, cc: string) {
  let inne = false, best = 1e9; const k = Math.cos(la * R);
  for (const r of LAND[cc][2]) {
    let x = 0, y = 0, px = 0, py = 0;
    for (let i = 0; i < r.length; i += 2) {
      x += r[i]; y += r[i + 1]; const X = x / 10, Y = y / 10;
      if (i) {
        // Räknas även runt datumlinjen, där ett land kan fortsätta förbi 180 grader.
        for (const o of [lo, lo + 360, lo - 360]) {
          if (Y > la !== py > la && o < ((px - X) * (la - Y)) / (py - Y) + X) inne = !inne;
          const ax = (px - o) * k, ay = py - la, bx = (X - px) * k, by = Y - py, t = Math.max(0, Math.min(1, -(ax * bx + ay * by) / (bx * bx + by * by || 1))); const d = Math.hypot(ax + t * bx, ay + t * by); if (d < best) { best = d; } }
      }
      px = X; py = Y;
    }
  }
  return inne ? 0 : Math.min(best * 111.2, km([la, lo], [LAND[cc][0], LAND[cc][1]]));
}
const fraga = (s: S): Fraga => FRAGOR[s.at.m][s.at.i], skala = (m: string) => SKALA[LAGEN[m].karta ?? 'varld'];
const langt = (f: Fraga, p: Pin) => (Array.isArray(f[2]) ? Math.min(...f[2].map((c) => tillLand(p, c))) : km(p, [f[2], f[3] as number]));
export const poang = (km: number, m: string) => { const { d, full } = skala(m); return km <= full ? 5000 : Math.round(5000 * Math.exp(-(km - full) / d)); };
const svar = (f: Fraga): Pin => (Array.isArray(f[2]) ? [LAND[f[2][0]][0], LAND[f[2][0]][1]] : [f[2], f[3] as number]);
const giltig = (a: any): boolean => Number.isFinite(a.lat) && Number.isFinite(a.lon) && Math.abs(a.lat) <= 85 && Math.abs(a.lon) <= 180;
export const lasLagen = (v: any) => String(v).split(',').filter((x) => x in LAGEN);

function nasta(s: S, ctx: any) {
  // Lägena turas om, så att ett litet läge kommer lika ofta som ett stort.
  s.turn = s.turn.filter((m) => s.modes.includes(m)); if (!s.turn.length) s.turn = shuffle([...s.modes], ctx.rng); const m = s.turn.pop()!, alla = shuffle(FRAGOR[m].map((_, i) => i), ctx.rng), ny = (i: number) => !s.used.includes(m + i);
  const i = alla.find((x) => ny(x) && !s.old.includes(m + x)) ?? s.old.filter((k) => k.replace(/\d+$/, '') === m && !s.used.includes(k)).map((k) => +k.slice(m.length)).find((x) => x < alla.length) ?? alla[0];
  s.at = { m, i }; s.used.push(m + i); ctx.mark?.('nalen', m + i); s.phase = 'guess'; s.pins = {}; s.done = []; s.res = {}; s.gained = fromPids(s.pids, () => 0); s.start = ctx.now; s.ends = s.wake = ctx.now + s.secs * 1000; s.last = undefined;
}
function visa(s: S, ctx: any) {
  const f = fraga(s); for (const p of s.pids) { const pin = s.pins[p]; if (!pin) continue; const d = langt(f, pin), n = poang(d, s.at.m); s.res[p] = { km: Math.round(d), p: n }; s.scores[p] += n; s.gained[p] = n; }
  const r = s.pids.filter((p) => s.res[p]).sort((a, b) => s.res[b].p - s.res[a].p || s.res[a].km - s.res[b].km); s.phase = 'show'; s.wake = s.ends = ctx.now + 15000;
  if (!r.length) s.last = 'Ingen satte någon nål'; else { const a = s.res[r[0]]; s.last = a.p === 5000 ? `${ctx.name(r[0])} satte den mitt i prick!` : `${ctx.name(r[0])} var närmast, ${kmText(a.km)} bort`; }
  for (const p of r) if (s.res[p].p === 5000) ctx.give(p, 1, 'Mitt i prick');
  const low = Math.min(...s.pids.map((p) => s.gained[p])); if (s.pids.length > 1 && s.pids.some((p) => s.gained[p] > low)) for (const p of s.pids) if (s.gained[p] === low) ctx.drink(p, 1, 'Längst bort');
}
export const kmText = (n: number) => `${n.toLocaleString('sv-SE').replace(/\u00a0/g, ' ')} km`;
/** Slumpad punkt ett visst avstånd bort. */
function flytta([la, lo]: Pin, d: number, rng: Rng): Pin { const v = rng() * 2 * Math.PI, a = Math.max(-56, Math.min(76, la + (d / 111.2) * Math.cos(v))); let o = lo + ((d / 111.2) * Math.sin(v)) / Math.max(0.25, Math.cos(a * R)); while (o > 180) o -= 360; while (o < -180) o += 360; return [a, o]; }

export const nalen: Game<S> = {
  id: 'nalen', name: 'Kartnålen', like: 'GeoGuessr', min: 1, max: 16, cat: 'fest',
  blurb: 'Sätt nålen på kartan. Närmast rätt plats får mest poäng.',
  rules: ['En stad, ett land eller en ledtråd visas på TV:n och mobilen. Inga namn står på kartan.', 'Zooma och dra i kartan på mobilen. Tryck där du tror att det är, så sätts nålen. Tryck igen för att flytta den.', 'Tryck på Gissa när du är nöjd. Tar tiden slut räknas nålen där den sitter.', 'När alla gissat visar TV:n allas nålar, rätt plats och hur långt ifrån ni var.', 'Mitt i prick ger 5 000 poäng. Ju längre bort, desto färre poäng. På Sverigekartan krävs det att du är närmare.', 'Är svaret ett land räcker det att nålen sitter någonstans i landet.', 'Välj ett spelläge eller blanda flera. Då turas de om.', 'Mest poäng efter sista frågan vinner.'],
  drinkRules: ['Längst bort: 1 klunk', 'Mitt i prick: dela ut 1 klunk'],
  options: [{ id: 'modes', label: 'Spellägen', multi: true, choices: Object.entries(LAGEN).map(([k, l]) => [k, l.n]), def: 'huvud,kand,mat' }, { id: 'rounds', label: 'Antal frågor', choices: [[5, '5'], [10, '10'], [15, '15'], [20, '20'], [30, '30']], def: 10 }, { id: 'secs', label: 'Tid per fråga', choices: [[15, '15 s'], [30, '30 s'], [45, '45 s'], [60, '1 min'], [120, '2 min']], def: 30 }],
  live: { rounds: (s, v) => { s.rounds = Math.max(v, s.round); }, secs: (s, v) => { s.secs = v; }, modes: (s, v) => { s.modes = lasLagen(v); } },
  init(pids, o, ctx) { const s = { pids, modes: lasLagen(o.modes), secs: +o.secs, rounds: +o.rounds, round: 1, turn: [], used: [], old: ctx.seen?.('nalen') ?? [], scores: fromPids(pids, () => 0) } as unknown as S; nasta(s, ctx); return s; },
  view(s, pid) {
    const { at, pins, turn, used, old, res, modes, start, ...pub } = s, f = fraga(s), open = s.phase !== 'guess', l = LAGEN[at.m];
    return { ...pub, mode: l.n, ask: l.q, text: at.m === 'flaggor' ? '' : f[0], flag: at.m === 'flaggor' ? f[0] : null, karta: l.karta ?? 'varld', total: s.secs, mine: pid ? pins[pid] ?? null : null, pins: open ? pins : null, res: open ? res : null, answer: open ? { name: f[1], at: svar(f), cc: Array.isArray(f[2]) ? f[2] : null } : null };
  },
  waiting: (s) => (s.phase === 'guess' ? s.pids.filter((p) => !s.done.includes(p)) : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'show'); return this.tick!(s, ctx); }
    must(s.phase === 'guess', 'Tiden är slut'); must(!s.done.includes(pid), 'Du har redan gissat'); must((a.t === 'pin' || a.t === 'klar') && giltig(a), 'Sätt nålen på kartan först');
    s.pins[pid] = [a.lat, a.lon]; if (a.t === 'pin') return; s.done.push(pid); if (s.done.length === s.pids.length) visa(s, ctx);
  },
  tick(s, ctx) {
    if (s.phase === 'guess') return visa(s, ctx); if (s.phase !== 'show') return;
    if (s.round >= s.rounds) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p]); return; }
    s.round++; nasta(s, ctx);
  },
  bot(s, _pid, ctx) { const d = skala(s.at.m).d * [1.3, 0.55, 0.16][(ctx.lv ?? 2) - 1] * -Math.log(1 - ctx.rng() * 0.98), [lat, lon] = flytta(svar(fraga(s)), d, ctx.rng); return { t: 'klar', lat, lon }; },
};
