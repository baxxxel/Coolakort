import { SIFFROR } from '../fakta';
import { Base, Game, fromPids, must, pick, ranking, shuffle } from '../types';

interface S extends Base { phase: 'guess' | 'bet' | 'reveal' | 'over'; deck: number[]; q: number; round: number; rounds: number; secs: number; ends: number; bets: boolean; nums: Record<string, number>; bet: Record<string, number>; scores: Record<string, number>; gained: Record<string, number>; best: number | null }
/** Ofrågade först, sedan de som var länge sedan. */
export const lek = (n: number, old: string[], rng: () => number) => { const all = shuffle(Array.from({ length: n }, (_, i) => i), rng), seen = old.map(Number).filter((i) => i < n); return [...all.filter((i) => !seen.includes(i)), ...new Set(seen)]; };
function ny(s: S, ctx: any) { s.q = s.deck.shift()!; s.deck.push(s.q); ctx.mark?.('siffran', String(s.q)); s.phase = 'guess'; s.nums = {}; s.bet = {}; s.best = null; s.gained = fromPids(s.pids, () => 0); s.last = undefined; s.ends = s.wake = ctx.now + s.secs * 1000; }
const olika = (s: S) => [...new Set(Object.values(s.nums))].sort((a, b) => a - b);
function satsa(s: S, ctx: any) { if (!s.bets || olika(s).length < 2) return visa(s, ctx); s.phase = 'bet'; s.ends = s.wake = ctx.now + 30000; }
function visa(s: S, ctx: any) {
  const rätt = SIFFROR[s.q][1], d = (p: string) => Math.abs(s.nums[p] - rätt), med = s.pids.filter((p) => p in s.nums); s.phase = 'reveal'; s.ends = s.wake = ctx.now + 25000;
  if (!med.length) { s.last = 'Ingen gissade'; for (const p of s.pids) ctx.drink(p, 1, 'Gissade inte'); return; }
  const min = Math.min(...med.map(d)), max = Math.max(...med.map(d)), near = med.filter((p) => d(p) === min), exact = min === 0;
  for (const p of near) s.gained[p] += exact ? 5 : 3;
  const good = new Set(near.map((p) => s.nums[p])); s.best = s.nums[near[0]];
  for (const p of s.pids) if (p in s.bet) { if (good.has(s.bet[p])) s.gained[p] += 2; else ctx.drink(p, 1, 'Satsade fel'); }
  if (exact) for (const p of near) ctx.give(p, 3, 'Exakt rätt');
  if (max > min) for (const p of med.filter((x) => d(x) === max)) ctx.drink(p, 2, 'Längst ifrån');
  for (const p of s.pids) { if (!(p in s.nums)) ctx.drink(p, 1, 'Gissade inte'); s.scores[p] += s.gained[p]; }
  const n = near.map(ctx.name).join(', ').replace(/, ([^,]*)$/, ' och $1'); s.last = exact ? `${n} prickade exakt!` : `${n} var närmast`;
}
export const siffran: Game<S> = {
  id: 'siffran', name: 'Gissa siffran', min: 2, max: 16, cat: 'fest', blurb: 'Närmast vinner. Satsa sedan på vems gissning du tror mest på.',
  rules: ['TV:n ställer en fråga där svaret är ett tal. Alla gissar i hemlighet.', 'Sedan visas alla gissningar, utan namn. Satsa på den du tror är närmast. Det får vara din egen.', 'Närmast får 3 poäng, det spelar ingen roll om gissningen är för hög eller för låg. Exakt rätt ger 5.', 'Satsade du på rätt gissning får du 2 poäng.', 'Mest poäng efter sista frågan vinner.'],
  drinkRules: ['Längst ifrån: 2 klunkar', 'Satsade fel: 1 klunk', 'Gissade inte i tid: 1 klunk', 'Exakt rätt: dela ut 3 klunkar'],
  options: [{ id: 'rounds', label: 'Antal frågor', choices: [[5, '5'], [10, '10'], [15, '15'], [20, '20']], def: 10 }, { id: 'secs', label: 'Tid att gissa', choices: [[20, '20 s'], [40, '40 s'], [60, '1 min'], [120, '2 min']], def: 40 }, { id: 'bets', label: 'Satsa på gissningar', choices: [['ja', 'Ja'], ['nej', 'Nej']], def: 'ja' }],
  live: { rounds: (s, v) => { s.rounds = Math.max(v, s.round); }, secs: (s, v) => { s.secs = v; }, bets: (s, v) => { s.bets = v === 'ja'; } },
  init(pids, o, ctx) { const s = { pids, deck: lek(SIFFROR.length, ctx.seen?.('siffran') ?? [], ctx.rng), round: 1, rounds: +o.rounds, secs: +o.secs, bets: o.bets !== 'nej', scores: fromPids(pids, () => 0) } as unknown as S; ny(s, ctx); return s; },
  view(s, pid) { const { deck, q, nums, bet, best, ...pub } = s, open = s.phase === 'reveal' || s.phase === 'over'; return { ...pub, ask: SIFFROR[q][0], unit: SIFFROR[q][2], done: Object.keys(s.phase === 'bet' ? bet : nums), mine: pid ? nums[pid] ?? null : null, myBet: pid ? bet[pid] ?? null : null, opts: s.phase === 'guess' ? null : olika(s), nums: open ? nums : null, bet: open ? bet : null, best: open ? best : null, answer: open ? SIFFROR[q][1] : null }; },
  waiting: (s) => (s.phase === 'guess' ? s.pids.filter((p) => !(p in s.nums)) : s.phase === 'bet' ? s.pids.filter((p) => !(p in s.bet)) : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'reveal'); return this.tick!(s, ctx); }
    if (a.t === 'num') { must(s.phase === 'guess', 'Tiden är slut'); must(!(pid in s.nums), 'Du har redan gissat'); must(Number.isSafeInteger(a.n) && a.n >= 0, 'Skriv ett helt tal'); s.nums[pid] = a.n; if (s.pids.every((p) => p in s.nums)) satsa(s, ctx); return; }
    must(a.t === 'bet' && s.phase === 'bet'); must(!(pid in s.bet), 'Du har redan satsat'); must(olika(s).includes(a.n), 'Välj en gissning'); s.bet[pid] = a.n; if (s.pids.every((p) => p in s.bet)) visa(s, ctx);
  },
  tick(s, ctx) { if (s.phase === 'guess') return satsa(s, ctx); if (s.phase === 'bet') return visa(s, ctx); if (s.phase !== 'reveal') return; if (s.round >= s.rounds) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p]); return; } s.round++; ny(s, ctx); },
  bot(s, _pid, ctx) {
    const a = SIFFROR[s.q][1], lv = (ctx.lv ?? 2) - 1, brus = () => ctx.rng() + ctx.rng() + ctx.rng() - 1.5;
    if (s.phase === 'guess') { const x = a * Math.exp(brus() * [2, 0.9, 0.3][lv]), m = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, x))) - 1); return { t: 'num', n: Math.max(1, Math.round(x / m) * m) }; }
    const o = olika(s), tro = a * Math.exp(brus() * [2, 0.8, 0.2][lv]); return { t: 'bet', n: [...o].sort((x, y) => Math.abs(x - tro) - Math.abs(y - tro))[0] ?? pick(o, ctx.rng) };
  },
};
