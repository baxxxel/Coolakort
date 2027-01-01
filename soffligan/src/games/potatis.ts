import { KATEGORIER } from '../aldrig';
import { Base, Game, after, fromPids, must, pick, ranking, shuffle } from '../types';

interface S extends Base {
  phase: 'redo' | 'play' | 'boom' | 'over'; deck: number[]; round: number; rounds: number; fuse: string; free: boolean; who: string;
  /** Vilka som haft potatisen före, så att det går att backa flera steg. */
  trail: { p: string; at: number }[]; since: number; at: number; hade: string; move: number; held: Record<string, number>; booms: Record<string, number>; passes: number;
}
const TID: Record<string, [number, number]> = { kort: [12, 30], vanlig: [20, 60], lang: [40, 100] };
/** Så länge väntar spelet på att någon godkänner vem det smällde hos. */
const VANTA = 300000;
function ny(s: S, ctx: any, byt = false) { const c = s.deck.shift()!; s.deck.push(c); ctx.mark?.('potatis', String(c)); s.phase = 'redo'; s.trail = []; s.passes = 0; s.move = (s.move ?? 0) + 1; s.last = undefined; if (!byt) s.wake = undefined; }
/** Ångrar det senaste kastet, som om det aldrig hänt: all tid sedan dess räknas på den som kastade. */
function backa(s: S) { const e = s.trail.pop()!; s.held[e.p] -= s.since - e.at; s.since = e.at; s.who = e.p; s.passes--; }
export const potatis: Game<S> = {
  id: 'potatis', name: 'Heta potatisen', min: 3, max: 16, cat: 'fest', people: true, blurb: 'Säg ett ord i kategorin och skicka vidare innan det smäller.',
  rules: ['TV:n visar en kategori. Den som börjar trycker på Starta.', 'Den som har potatisen säger högt något som passar och trycker sedan på Skicka vidare. Man får inte upprepa.', 'Ingen vet när det smäller. Den som har potatisen då förlorar rundan och börjar nästa.', 'Tryckte någon för tidigt, eller var ordet fel? Vem som helst kan trycka på Backa. Då går potatisen tillbaka, och tiden räknas på rätt person.', 'Smällde det hos fel person väljer ni rätt person på mobilen innan ni går vidare. Ingen dricker förrän dess.', 'Välj i inställningarna om potatisen går i ordning eller kastas till vem man vill.', 'Minst smällar efter sista rundan vinner. Är det lika vinner den som hållit potatisen kortast tid.'],
  drinkRules: ['Det smällde hos dig: 3 klunkar'],
  options: [{ id: 'rounds', label: 'Antal rundor', choices: [[5, '5'], [8, '8'], [12, '12'], [20, '20']], def: 8 }, { id: 'fuse', label: 'Stubin', choices: [['kort', 'Kort'], ['vanlig', 'Vanlig'], ['lang', 'Lång']], def: 'vanlig' }, { id: 'free', label: 'Skicka till', choices: [['nej', 'Nästa i ordning'], ['ja', 'Vem man vill']], def: 'nej' }],
  live: { rounds: (s, v) => { s.rounds = Math.max(v, s.round); }, fuse: (s, v) => { s.fuse = v; }, free: (s, v) => { s.free = v === 'ja'; } },
  init(pids, o, ctx) { const old = (ctx.seen?.('potatis') ?? []).map(Number), all = shuffle([...KATEGORIER.keys()], ctx.rng), s = { pids, deck: [...all.filter((i) => !old.includes(i)), ...old.filter((i) => i < all.length)], round: 1, rounds: +o.rounds, fuse: String(o.fuse), free: o.free === 'ja', who: pick(pids, ctx.rng), since: ctx.now, held: fromPids(pids, () => 0), booms: fromPids(pids, () => 0) } as unknown as S; ny(s, ctx); return s; },
  // wake avslöjar när det smäller och skickas aldrig ut medan potatisen går runt.
  view(s) { const { deck, wake, trail, since, at, hade, ...pub } = s; return { ...pub, cat: KATEGORIER[deck[deck.length - 1]], back: trail[trail.length - 1]?.p ?? null, next: after(s.pids, s.who) }; },
  waiting: (s) => (s.phase === 'redo' || s.phase === 'play' ? [s.who] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'byt') { must(s.phase === 'redo'); return ny(s, ctx, true); }
    if (a.t === 'start') { must(s.phase === 'redo' && pid === s.who, 'Vänta på den som börjar'); const [lo, hi] = TID[s.fuse]; s.phase = 'play'; s.since = ctx.now; s.wake = ctx.now + Math.round((lo + ctx.rng() * (hi - lo)) * 1000); return; }
    if (a.t === 'pass') { must(s.phase === 'play', 'För sent'); must(pid === s.who && (a.n === undefined || a.n === s.move), 'Du har inte potatisen'); const to = s.free ? a.to : after(s.pids, pid); must(s.pids.includes(to) && to !== pid, 'Välj någon annan'); s.trail = [...s.trail, { p: pid, at: s.since }].slice(-20); s.held[pid] += ctx.now - s.since; s.since = ctx.now; s.who = to; s.passes++; s.move++; s.last = undefined; return; }
    // n skickas med så att två som backar samtidigt bara backar ett steg.
    if (a.t === 'back') { must(s.phase === 'play', 'För sent'); must(s.trail.length, 'Det finns inget att backa'); must(a.n === s.move, 'Någon hann före'); backa(s); s.move++; s.last = `Tillbaka till ${ctx.name(s.who)}`; return; }
    must(s.phase === 'boom', 'Det går inte nu'); if (a.t === 'fel') { must(s.pids.includes(a.p), 'Välj en person'); s.who = a.p; s.last = `Det smällde hos ${ctx.name(a.p)}`; s.wake = ctx.now + VANTA; return; }
    must(a.t === 'next'); must(a.who === s.who, 'Någon ändrade just vem det gällde'); this.tick!(s, ctx);
  },
  tick(s, ctx) {
    if (s.phase === 'play') { s.at = ctx.now; s.hade = s.who; s.phase = 'boom'; s.last = `Det smällde hos ${ctx.name(s.who)}`; s.wake = ctx.now + VANTA; return; } if (s.phase !== 'boom') return;
    // Ändrades personen till den som nyss kastade ångras kastet, annars räknas bara det sista innehavet om.
    const p = s.who; if (p !== s.hade && s.trail[s.trail.length - 1]?.p === p) backa(s); s.held[p] += Math.max(0, s.at - s.since); s.booms[p]++; ctx.drink(s.who, 3, 'Det smällde');
    if (s.round >= s.rounds) { s.phase = 'over'; const sek = (p: string) => Math.round(s.held[p] / 1000), r = ranking(s.pids, (p) => s.booms[p] * 1e6 + sek(p), '', true); s.over = { winners: r.winners, rows: r.rows.map(({ pid }) => ({ pid, score: `${s.booms[pid]} ${s.booms[pid] === 1 ? 'smäll' : 'smällar'}, ${sek(pid)} s` })) }; return; }
    s.round++; ny(s, ctx);
  },
  bot: (s, pid, ctx) => (s.phase === 'redo' ? { t: 'start' } : { t: 'pass', to: pick(s.pids.filter((p) => p !== pid), ctx.rng) }),
};
