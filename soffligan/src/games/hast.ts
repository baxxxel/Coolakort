import { Base, Game, Rng, fromPids, isInt, must, pick, ranking, shuffle } from '../types';

const NAMN = ['Blixten Bengt', 'Fru Galopp', 'Havregrynet', 'Tokstollen', 'Grus i hoven', 'Direktören', 'Mormors hopp', 'Snubbelfot', 'Sista rundan', 'Kapten Trav', 'Lugna Lasse', 'Fredagsmys', 'Raketosten', 'Herr Gnägg', 'Skattesmitaren', 'Långbenta Lotta'];
export const MAL = 100;
const BANOR = 6; export const STEG = 750;
interface H { n: string; f: number; odds: number }
interface S extends Base { phase: 'bet' | 'race' | 'goal' | 'over'; pool: string[]; horses: H[]; /** Varje hästs läge vid varje steg, räknat när loppet startar. TV:n spelar upp det. */ path: number[][]; notes: string[]; at: number; round: number; rounds: number; bets: Record<string, { h: number; n: number }>; scores: Record<string, number>; gained: Record<string, number>; best: number | null; ends: number }
const steg = (f: number, rng: Rng) => 6.1 * f * (0.45 + (rng() + rng()) * 0.55);
/** Ett lopp på låtsas, för att räkna ut oddsen. */
function prova(fs: number[], rng: Rng) { const p = fs.map(() => 0); while (Math.max(...p) < MAL) fs.forEach((f, i) => { p[i] += steg(f, rng); }); return p.indexOf(Math.max(...p)); }
function ny(s: S, ctx: any) {
  if (s.pool.length < BANOR) s.pool = shuffle([...NAMN], ctx.rng); const fs = Array.from({ length: BANOR }, () => 0.965 + ctx.rng() * 0.07), w = fs.map(() => 0); for (let i = 0; i < 400; i++) w[prova(fs, ctx.rng)]++;
  s.horses = fs.map((f, i) => ({ n: s.pool.pop()!, f, odds: Math.max(2, Math.min(20, Math.round(380 / Math.max(1, w[i])))) })); s.bets = {}; s.best = null; s.path = []; s.notes = []; s.gained = fromPids(s.pids, () => 0); s.phase = 'bet'; s.last = undefined; s.ends = s.wake = ctx.now + 45000;
}
function starta(s: S, ctx: any) {
  const v = s.horses; let pos = v.map(() => 0); s.path = [pos]; s.notes = ['Och de är iväg!']; s.phase = 'race'; s.at = ctx.now + 1800;
  while (Math.max(...pos) < MAL) {
    const fore = pos.indexOf(Math.max(...pos)), forst = s.path.length === 1, d = v.map((h) => steg(h.f, ctx.rng)); pos = pos.map((x, i) => Math.round((x + d[i]) * 100) / 100); s.path.push(pos);
    const max = Math.max(...pos), led = pos.indexOf(max), seg = d.indexOf(Math.min(...d)), snabb = d.indexOf(Math.max(...d)), old = s.notes[s.notes.length - 1];
    s.notes.push(max >= MAL ? `${v[led].n} i mål!` : forst ? old : led !== fore ? `${v[led].n} tar ledningen!` : max > 82 ? `Spurt! ${v[led].n} har målet i sikte` : d[seg] < 3.6 ? `${v[seg].n} stannar och tittar på publiken` : d[snabb] > 8.6 ? `${v[snabb].n} lägger i en växel till!` : old);
  }
  s.wake = s.at + (s.path.length - 1) * STEG + 500;
}
export const hast: Game<S> = {
  id: 'hast', name: 'Galoppbanan', min: 1, max: 16, cat: 'dryck', blurb: 'Sex hästar med odds. Satsa klunkar och se loppet på TV:n.',
  rules: ['Sex hästar ställer upp i varje lopp. Alla satsar på en häst på mobilen, 1 till 5 klunkar.', 'Oddset visar hur mycket du vinner. En favorit har lågt odds, en skräll har högt.', 'När alla satsat går loppet på TV:n.', 'Vinner din häst får du insatsen gånger oddset i poäng. Annars förlorar du insatsen.', 'Mest poäng efter sista loppet vinner.'],
  drinkRules: ['Din häst vann: dela ut det du satsade', 'Din häst förlorade: drick det du satsade', 'Satsade inte i tid: 1 klunk'],
  options: [{ id: 'rounds', label: 'Antal lopp', choices: [[3, '3'], [5, '5'], [8, '8'], [12, '12']], def: 5 }], live: { rounds: (s, v) => { s.rounds = Math.max(v, s.round); } },
  init(pids, o, ctx) { const s = { pids, pool: [], round: 1, rounds: +o.rounds, scores: fromPids(pids, () => 0) } as unknown as S; ny(s, ctx); return s; },
  view(s, pid) { const { pool, horses, bets, wake, path, notes, ...pub } = s; return { ...pub, horses: horses.map(({ n, odds }) => ({ n, odds })), done: Object.keys(bets), mine: pid ? bets[pid] ?? null : null, bets: s.phase === 'bet' ? null : bets, path: pid ? null : path, notes: pid ? null : notes }; },
  snabb: (s) => s.phase === 'race',
  waiting: (s) => (s.phase === 'bet' ? s.pids.filter((p) => !(p in s.bets)) : []),
  act(s, pid, a, ctx) { if (a.t === 'next') { must(s.phase === 'goal'); return this.tick!(s, ctx); } must(a.t === 'bet' && s.phase === 'bet', 'Loppet har börjat'); must(!(pid in s.bets), 'Du har redan satsat'); must(isInt(a.h, 0, BANOR - 1) && isInt(a.n, 1, 5), 'Välj häst och insats'); s.bets[pid] = { h: a.h, n: a.n }; if (s.pids.every((p) => p in s.bets)) starta(s, ctx); },
  tick(s, ctx) {
    if (s.phase === 'bet') { for (const p of s.pids) if (!(p in s.bets)) ctx.drink(p, 1, 'Satsade inte'); return starta(s, ctx); }
    if (s.phase === 'goal') { if (s.round >= s.rounds) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p]); return; } s.round++; return ny(s, ctx); } if (s.phase !== 'race') return;
    const pos = s.path[s.path.length - 1], led = pos.indexOf(Math.max(...pos)), v = s.horses; s.best = led; s.phase = 'goal'; s.ends = s.wake = ctx.now + 20000; s.last = `${v[led].n} vinner!`;
    for (const p of s.pids) { const b = s.bets[p]; if (!b) continue; const ok = b.h === led; s.gained[p] = ok ? b.n * v[led].odds : -b.n; s.scores[p] += s.gained[p]; if (ok) ctx.give(p, b.n, `${v[led].n} vann`); else ctx.drink(p, b.n, 'Fel häst'); }
  },
  bot(s, _pid, ctx) { const lv = ctx.lv ?? 2, r = s.horses.map((h, i) => ({ i, w: h.odds })).sort((a, b) => a.w - b.w); return { t: 'bet', h: lv === 1 ? Math.floor(ctx.rng() * BANOR) : r[Math.floor(ctx.rng() * (lv === 2 ? 4 : 2))].i, n: pick(lv === 3 ? [2, 3, 5] : [1, 2, 3], ctx.rng) }; },
};
