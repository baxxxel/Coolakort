import { Base, Ctx, Game, Opt, must, shuffle } from '../types';

/** Gör ett tvåspelarspel till lagspel. Inre spelet ser bara två "sidor", som heter som lagets första spelare. */
interface S extends Base { in: Base & Record<string, any>; teams: [string[], string[]]; ix: [number, number] }
const MODE: Opt = { id: 'many', label: 'Fler än två spelare', choices: [['lag', 'Alla med i två lag'], ['duell', 'Två åt gången, vinnaren stannar']], def: 'lag' };
/** Det här får vem som helst i laget göra när som helst. */
const FREE = ['flip', 'next', 'answer'];

const side = (s: S, pid: string) => s.teams.findIndex((t) => t.includes(pid));
const lead = (s: S, i: number) => s.teams[i][0];
const cur = (s: S, leader: string) => { const i = side(s, leader); return s.teams[i][s.ix[i] % s.teams[i].length]; };
const big = (s: S) => s.pids.length > 2;

export function lag(g: Game): Game<S> {
  const ctxFor = (s: S, ctx: Ctx): Ctx => ({
    ...ctx,
    name: (p) => (big(s) ? `Lag ${ctx.name(p)}` : ctx.name(p)),
    drink: (p, n, r) => s.teams[side(s, p)].forEach((x) => ctx.drink(x, n, r)),
    give: (p, n, r) => ctx.give(cur(s, p), n, r),
  });
  const sync = (s: S) => {
    s.wake = s.in.wake; s.last = s.in.last;
    if (s.in.over && !s.over) {
      const w = side(s, s.in.over.winners[0]);
      s.over = { winners: s.teams[w], rows: s.in.over.rows.flatMap((r) => s.teams[side(s, r.pid)].map((pid) => ({ pid, score: r.score }))) };
    }
  };
  return {
    ...g, max: 16, options: [...g.options, MODE],
    maxFor: (o) => (o.many === 'duell' ? 2 : 16),
    rules: [...g.rules, 'Är ni fler än två delas ni in i två lag och turas om. Lagkamraterna får gärna viska.'],
    live: g.live && Object.fromEntries(Object.entries(g.live).map(([k, f]) => [k, (s: S, v: any) => f(s.in, v)])),
    init(pids, o, ctx) {
      const order = pids.length > 2 ? shuffle([...pids], ctx.rng) : pids;
      const s: S = { pids, teams: [order.filter((_, i) => i % 2 === 0), order.filter((_, i) => i % 2 === 1)], ix: [0, 0], in: null as any };
      s.in = g.init([lead(s, 0), lead(s, 1)], o, ctxFor(s, ctx));
      sync(s);
      return s;
    },
    view(s, pid) {
      const i = pid ? side(s, pid) : -1;
      return { ...g.view(s.in, i >= 0 ? lead(s, i) : null), over: s.over, all: s.pids, side: i >= 0 ? lead(s, i) : null, teams: big(s) ? s.teams : null };
    },
    waiting: (s) => g.waiting(s.in).flatMap((l) => (s.in.phase === 'answer' ? s.teams[side(s, l)] : [cur(s, l)])),
    shared: (s) => s.in.phase === 'answer',
    act(s, pid, a, ctx) {
      const i = side(s, pid), l = lead(s, i);
      if (!FREE.includes(a.t)) must(!g.waiting(s.in).includes(l) || cur(s, l) === pid, `Det är ${ctx.name(cur(s, l))}s tur i ditt lag`);
      g.act(s.in, l, a, ctxFor(s, ctx));
      if (!FREE.includes(a.t)) s.ix[i]++;
      sync(s);
    },
    tick(s, ctx) { s.in.wake = undefined; g.tick!(s.in, ctxFor(s, ctx)); sync(s); },
    bot: (s, pid, ctx) => g.bot(s.in, lead(s, side(s, pid)), ctxFor(s, ctx)),
  };
}
