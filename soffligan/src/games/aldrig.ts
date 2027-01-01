import { ALDRIG } from '../aldrig';
import { Base, Game, fromPids, isInt, must, ranking, shuffle } from '../types';

interface S extends Base { phase: 'svar' | 'reveal' | 'over'; kinds: string[]; turn: string[]; old: string[]; at: { k: string; i: number }; round: number; rounds: number; open: boolean; har: Record<string, boolean>; gissat: Record<string, number>; scores: Record<string, number>; gained: Record<string, number>; total: Record<string, number>; ends: number }
function ny(s: S, ctx: any) {
  s.turn = s.turn.filter((k) => s.kinds.includes(k)); if (!s.turn.length) s.turn = shuffle([...s.kinds], ctx.rng); const k = s.turn.pop()!, all = shuffle(ALDRIG[k].q.map((_, i) => i), ctx.rng);
  const i = all.find((x) => !s.old.includes(k + x)) ?? +s.old.find((x) => x.replace(/\d+$/, '') === k)!.slice(k.length); s.old = [...s.old.filter((x) => x !== k + i), k + i]; ctx.mark?.('aldrig', k + i);
  s.at = { k, i }; s.phase = 'svar'; s.har = {}; s.gissat = {}; s.gained = fromPids(s.pids, () => 0); s.last = undefined; s.ends = s.wake = ctx.now + 60000;
}
const antal = (s: S) => Object.values(s.har).filter(Boolean).length;
function visa(s: S, ctx: any) {
  const n = antal(s), med = s.pids.filter((p) => p in s.har), d = (p: string) => Math.abs(s.gissat[p] - n); s.phase = 'reveal'; s.ends = s.wake = ctx.now + 25000;
  for (const p of med) { s.gained[p] = d(p) === 0 ? 2 : d(p) === 1 ? 1 : 0; s.scores[p] += s.gained[p]; if (s.har[p]) { s.total[p]++; if (s.open) ctx.drink(p, 1, 'Har gjort det'); } }
  const far = Math.max(0, ...med.map(d)); if (!s.open && far > 0) for (const p of med) if (d(p) === far) ctx.drink(p, 1, 'Gissade längst ifrån');
  if (med.length > 2 && s.open && n === 1) ctx.give(med.find((p) => s.har[p])!, 2, 'Ensam om att ha gjort det');
  s.last = !med.length ? 'Ingen svarade' : n === 0 ? 'Ingen här har gjort det' : n === med.length ? 'Alla har gjort det!' : `${n} av ${med.length} har gjort det`;
}
export const aldrig: Game<S> = {
  id: 'aldrig', name: 'Jag har aldrig', min: 3, max: 16, cat: 'dryck', akta: true, blurb: 'Erkänn på mobilen och gissa hur många andra som har gjort det.',
  rules: ['TV:n visar ett påstående som börjar med Jag har aldrig.', 'Svara ärligt på mobilen om du har gjort det, och gissa hur många i rummet som har det, du själv inräknad.', 'TV:n visar hur många som har gjort det. Exakt rätt gissning ger 2 poäng, en ifrån ger 1.', 'Välj i inställningarna om namnen ska synas. Syns de inte får ingen veta vem som svarade vad.', 'Mest poäng efter sista påståendet vinner.'],
  drinkRules: ['Om namnen visas: har du gjort det dricker du 1 klunk', 'Om namnen visas och du är ensam: dela ut 2 klunkar', 'Om namnen är dolda: gissade du längst ifrån dricker du 1 klunk'],
  options: [{ id: 'kinds', label: 'Påståenden', multi: true, choices: Object.entries(ALDRIG).map(([k, x]) => [k, x.n]), def: 'mys,fest' }, { id: 'open', label: 'Visa vilka som har gjort det', choices: [['ja', 'Ja'], ['nej', 'Nej, bara antal']], def: 'ja' }, { id: 'rounds', label: 'Antal påståenden', choices: [[10, '10'], [15, '15'], [20, '20'], [30, '30']], def: 10 }],
  live: { kinds: (s, v) => { s.kinds = String(v).split(','); }, rounds: (s, v) => { s.rounds = Math.max(v, s.round); } },
  init(pids, o, ctx) { const s = { pids, kinds: String(o.kinds).split(','), turn: [], old: ctx.seen?.('aldrig') ?? [], round: 1, rounds: +o.rounds, open: o.open !== 'nej', scores: fromPids(pids, () => 0), total: fromPids(pids, () => 0) } as unknown as S; ny(s, ctx); return s; },
  view(s, pid) { const { at, old, turn, kinds, har, gissat, total, ...pub } = s, open = s.phase !== 'svar'; return { ...pub, ask: ALDRIG[at.k].q[at.i], done: Object.keys(har), mine: pid && pid in har ? { har: har[pid], n: gissat[pid] } : null, n: open ? antal(s) : null, svarat: Object.keys(har).length, gissat: open ? gissat : null, vilka: open && s.open ? s.pids.filter((p) => har[p]) : null }; },
  waiting: (s) => (s.phase === 'svar' ? s.pids.filter((p) => !(p in s.har)) : []),
  act(s, pid, a, ctx) { if (a.t === 'next') { must(s.phase === 'reveal'); return this.tick!(s, ctx); } must(a.t === 'svar' && s.phase === 'svar', 'Tiden är slut'); must(!(pid in s.har), 'Du har redan svarat'); must(typeof a.har === 'boolean' && isInt(a.n, 0, s.pids.length), 'Svara och gissa ett antal'); s.har[pid] = a.har; s.gissat[pid] = a.n; if (s.pids.every((p) => p in s.har)) visa(s, ctx); },
  tick(s, ctx) { if (s.phase === 'svar') return visa(s, ctx); if (s.phase !== 'reveal') return; if (s.round >= s.rounds) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p]); return; } s.round++; ny(s, ctx); },
  bot(s, _pid, ctx) { const har = ctx.rng() < 0.45, n = s.pids.length; return { t: 'svar', har, n: Math.max(0, Math.min(n, Math.round(n * 0.45 + (ctx.rng() - 0.5) * n * [0.9, 0.6, 0.3][(ctx.lv ?? 2) - 1]))) }; },
};
