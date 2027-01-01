import { AVOSS } from '../fakta';
import { Base, Game, fromPids, must, pick, ranking, shuffle } from '../types';

interface S extends Base { phase: 'vote' | 'reveal' | 'over'; kinds: string[]; turn: string[]; old: string[]; at: { k: string; i: number }; round: number; rounds: number; open: boolean; votes: Record<string, string>; top: string[]; scores: Record<string, number>; gained: Record<string, number>; total: Record<string, number> }
function ny(s: S, ctx: any) {
  s.turn = s.turn.filter((k) => s.kinds.includes(k)); if (!s.turn.length) s.turn = shuffle([...s.kinds], ctx.rng); const k = s.turn.pop()!, all = shuffle(AVOSS[k].q.map((_, i) => i), ctx.rng);
  const i = all.find((x) => !s.old.includes(k + x)) ?? +s.old.find((x) => x.replace(/\d+$/, '') === k)!.slice(k.length); s.old = [...s.old.filter((x) => x !== k + i), k + i]; ctx.mark?.('avoss', k + i);
  s.at = { k, i }; s.phase = 'vote'; s.votes = {}; s.top = []; s.gained = fromPids(s.pids, () => 0); s.last = undefined; s.wake = ctx.now + 60000;
}
function visa(s: S, ctx: any) {
  const n = fromPids(s.pids, () => 0); for (const p of Object.values(s.votes)) { n[p]++; s.total[p]++; } const max = Math.max(...Object.values(n)); s.phase = 'reveal'; s.wake = ctx.now + 25000; if (!max) { s.last = 'Ingen röstade'; return; }
  s.top = s.pids.filter((p) => n[p] === max); for (const p of s.pids) if (s.top.includes(s.votes[p])) { s.gained[p] = 1; s.scores[p]++; }
  const alla = s.top.length === 1 && max === s.pids.length; for (const p of s.top) ctx.drink(p, alla ? 3 : 2, alla ? 'Alla valde dig' : 'Fick flest röster'); for (const p of s.pids) if (s.votes[p] === p && !s.top.includes(p)) ctx.give(p, 1, 'Röstade på sig själv');
  s.last = alla ? `Alla är överens: ${ctx.name(s.top[0])}!` : s.top.length > 1 ? `Delad seger: ${s.top.map(ctx.name).join(', ').replace(/, ([^,]*)$/, ' och $1')}` : `${ctx.name(s.top[0])}, med ${max} ${max === 1 ? 'röst' : 'röster'}`;
}
export const avoss: Game<S> = {
  id: 'avoss', name: 'Vem av oss?', min: 3, max: 16, cat: 'fest', blurb: 'Vem skulle överleva längst på en öde ö? Alla röstar i hemlighet.',
  rules: ['TV:n ställer en fråga som börjar med Vem av oss.', 'Alla röstar i hemlighet på den som passar bäst. Det får vara du själv.', 'TV:n visar hur många röster alla fick. Välj i inställningarna om det också ska synas vem som röstade på vem.', 'Röstade du på den som fick flest röster får du 1 poäng.', 'Mest poäng efter sista frågan känner gänget bäst.'],
  drinkRules: ['Flest röster: 2 klunkar', 'Alla valde dig: 3 klunkar', 'Röstade på dig själv utan att få flest: dela ut 1 klunk'],
  options: [{ id: 'kinds', label: 'Frågor', multi: true, choices: Object.entries(AVOSS).map(([k, x]) => [k, x.n]), def: 'mys,fest' }, { id: 'rounds', label: 'Antal frågor', choices: [[10, '10'], [15, '15'], [20, '20'], [30, '30']], def: 10 }, { id: 'open', label: 'Visa vem som röstade', choices: [['nej', 'Nej'], ['ja', 'Ja']], def: 'nej' }],
  live: { kinds: (s, v) => { s.kinds = String(v).split(','); }, rounds: (s, v) => { s.rounds = Math.max(v, s.round); } },
  init(pids, o, ctx) { const s = { pids, kinds: String(o.kinds).split(','), turn: [], old: ctx.seen?.('avoss') ?? [], round: 1, rounds: +o.rounds, open: o.open === 'ja', scores: fromPids(pids, () => 0), total: fromPids(pids, () => 0) } as unknown as S; ny(s, ctx); return s; },
  view(s, pid) { const { at, old, turn, kinds, votes, ...pub } = s, open = s.phase !== 'vote'; return { ...pub, ask: AVOSS[at.k].q[at.i], done: Object.keys(votes), mine: pid ? votes[pid] ?? null : null, count: open ? fromPids(s.pids, (p) => Object.values(votes).filter((x) => x === p).length) : null, votes: open && s.open ? votes : null, total: s.over ? s.total : null }; },
  waiting: (s) => (s.phase === 'vote' ? s.pids.filter((p) => !(p in s.votes)) : []),
  act(s, pid, a, ctx) { if (a.t === 'next') { must(s.phase === 'reveal'); return this.tick!(s, ctx); } must(a.t === 'vote' && s.phase === 'vote'); must(!(pid in s.votes), 'Du har redan röstat'); must(s.pids.includes(a.p), 'Välj en person'); s.votes[pid] = a.p; if (s.pids.every((p) => p in s.votes)) visa(s, ctx); },
  tick(s, ctx) { if (s.phase === 'vote') return visa(s, ctx); if (s.phase !== 'reveal') return; if (s.round >= s.rounds) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p]); return; } s.round++; ny(s, ctx); },
  bot: (s, _pid, ctx) => ({ t: 'vote', p: pick(s.pids, ctx.rng) }),
};
