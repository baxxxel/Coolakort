import { TID } from '../fakta';
import { Base, Game, fromPids, isInt, must, ranking, shuffle } from '../types';

export interface Kort { e: string; y: number }
interface S extends Base { phase: 'place' | 'show' | 'over'; kinds: string[]; pool: string[]; goal: number; secs: number; round: number; now: string; rows: Record<string, Kort[]>; put: Record<string, number>; right: string[]; ends: number }
const kort = (id: string): Kort => { const [k, i] = id.split(':'), [e, y] = TID[k].e[+i]; return { e, y }; };
/** Passar kortet i luckan? Samma år går på båda sidor. */
export const passar = (row: Kort[], y: number, at: number) => (at === 0 || row[at - 1].y <= y) && (at === row.length || row[at].y >= y);
function dra(s: S, ctx: any) { const i = s.pool.findIndex((x) => s.kinds.includes(x.split(':')[0])); const id = s.pool.splice(i < 0 ? 0 : i, 1)[0]; ctx.mark?.('tid', id); return id; }
function ny(s: S, ctx: any) { s.now = dra(s, ctx); s.phase = 'place'; s.put = {}; s.right = []; s.last = undefined; s.ends = s.wake = ctx.now + s.secs * 1000; }
function visa(s: S, ctx: any) {
  const k = kort(s.now); s.right = s.pids.filter((p) => p in s.put && passar(s.rows[p], k.y, s.put[p])); for (const p of s.right) s.rows[p].splice(s.put[p], 0, k);
  for (const p of s.pids) if (!s.right.includes(p)) ctx.drink(p, 1, 'Fel på tidslinjen'); if (s.right.length === 1 && s.pids.length > 1) ctx.give(s.right[0], 2, 'Ensam om rätt svar');
  s.last = !s.right.length ? 'Ingen satte den rätt' : s.right.length === s.pids.length ? 'Alla hade rätt!' : s.right.length === 1 ? `Bara ${ctx.name(s.right[0])} hade rätt` : `${s.right.length} av ${s.pids.length} hade rätt`; s.phase = 'show'; s.ends = s.wake = ctx.now + 20000;
}
export const tidslinjen: Game<S> = {
  id: 'tid', name: 'Tidslinjen', min: 1, max: 12, cat: 'fest', blurb: 'Hände det före eller efter? Bygg din egen tidslinje.',
  rules: ['Alla börjar med en händelse på sin tidslinje på mobilen.', 'Varje runda visar TV:n en ny händelse, samma för alla. Välj var den ska ligga på din egen tidslinje.', 'Har du rätt behåller du kortet. Har du fel försvinner det.', 'Ju fler kort du har, desto svårare blir det att hitta rätt lucka.', 'Två händelser från samma år får ligga i vilken ordning som helst.', 'Först till målet vinner. Når flera dit i samma runda delar de på segern.'],
  drinkRules: ['Fel plats: 1 klunk', 'Ensam om rätt svar: dela ut 2 klunkar'],
  options: [{ id: 'kinds', label: 'Ämnen', multi: true, choices: Object.entries(TID).map(([k, x]) => [k, x.n]), def: Object.keys(TID).join(',') }, { id: 'goal', label: 'Först till', choices: [[5, '5 kort'], [8, '8 kort'], [10, '10 kort']], def: 8 }, { id: 'secs', label: 'Tid per händelse', choices: [[20, '20 s'], [40, '40 s'], [60, '1 min']], def: 40 }],
  live: { kinds: (s, v) => { s.kinds = String(v).split(','); }, goal: (s, v) => { s.goal = v; }, secs: (s, v) => { s.secs = v; } },
  init(pids, o, ctx) {
    const old = ctx.seen?.('tid') ?? [], all = shuffle(Object.entries(TID).flatMap(([k, x]) => x.e.map((_, i) => `${k}:${i}`)), ctx.rng), pool = [...all.filter((x) => !old.includes(x)), ...old.filter((x) => all.includes(x))];
    const s = { pids, kinds: String(o.kinds).split(','), pool, goal: +o.goal, secs: +o.secs, round: 1 } as unknown as S; s.rows = fromPids(pids, () => [kort(dra(s, ctx))]); ny(s, ctx); return s;
  },
  view(s, pid) { const { pool, kinds, now, rows, put, ...pub } = s, k = kort(now), open = s.phase !== 'place'; return { ...pub, event: k.e, year: open ? k.y : null, row: pid ? rows[pid] ?? null : null, counts: fromPids(s.pids, (p) => rows[p].length), done: Object.keys(put), mine: pid ? put[pid] ?? null : null }; },
  waiting: (s) => (s.phase === 'place' ? s.pids.filter((p) => !(p in s.put)) : []),
  act(s, pid, a, ctx) { if (a.t === 'next') { must(s.phase === 'show'); return this.tick!(s, ctx); } must(a.t === 'put' && s.phase === 'place', 'Tiden är slut'); must(!(pid in s.put), 'Du har redan valt'); must(isInt(a.at, 0, s.rows[pid].length), 'Välj en plats'); s.put[pid] = a.at; if (s.pids.every((p) => p in s.put)) visa(s, ctx); },
  tick(s, ctx) { if (s.phase === 'place') return visa(s, ctx); if (s.phase !== 'show') return; if (s.pids.some((p) => s.rows[p].length >= s.goal) || !s.pool.length) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.rows[p].length, 'kort'); return; } s.round++; ny(s, ctx); },
  bot(s, pid, ctx) { const row = s.rows[pid], y = kort(s.now).y, gaps = row.map((_, i) => i).concat(row.length), ok = gaps.find((i) => passar(row, y, i))!; if (ctx.rng() < [0.3, 0.55, 0.8][(ctx.lv ?? 2) - 1]) return { t: 'put', at: ok }; return { t: 'put', at: Math.max(0, Math.min(row.length, ok + (ctx.rng() < 0.5 ? -1 : 1))) }; },
};
