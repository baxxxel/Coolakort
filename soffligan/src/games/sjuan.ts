import { Base, Card, Game, after, deck52, fromPids, must, pick, ranking, shuffle, sortCards } from '../types';
import { Laid, choose, fits, lay, low } from './julia';

interface S extends Base {
  phase: 'play' | 'pass' | 'skicka' | 'roundEnd' | 'over'; round: number; rounds: number; fran: string; turn: string; hands: Record<string, Card[]>; laid: Laid;
  /** De som ska skicka ett kort till den som passade, och vad de valt. */
  ger: string[]; valt: Record<string, Card>; fick: { pid: string; cards: Card[] } | null; scores: Record<string, number>; gained: Record<string, number>; ends: number;
}
const legal = (s: S, p: string) => (Object.values(s.laid).some(Boolean) ? s.hands[p].filter((c) => fits(s.laid, c)) : s.hands[p].filter((c) => c === 'H7'));
function deal(s: S, ctx: any) { const d = shuffle(deck52(), ctx.rng), P = shuffle([...s.pids], ctx.rng); for (const p of P) s.hands[p] = []; d.forEach((c, i) => s.hands[P[i % P.length]].push(c)); for (const p of P) sortCards(s.hands[p]); s.laid = { S: null, H: null, K: null, R: null }; s.ger = []; s.valt = {}; s.fick = null; s.gained = fromPids(s.pids, () => 0); s.last = undefined; s.wake = undefined; s.phase = 'play'; s.turn = s.pids.find((p) => s.hands[p].includes('H7'))!; }
function go(s: S, p: string, ctx: any) { s.turn = p; if (legal(s, p).length) s.phase = 'play'; else { s.phase = 'pass'; s.wake = ctx.now + 1700; } }
/** Sämsta kortet att få: så långt som möjligt från det som ligger ute, och helst inget som går att lägga. */
function varst(s: S, p: string) { const v = (c: Card) => { const l = s.laid[c[0]], x = low(c); return (fits(s.laid, c) ? -50 : 0) + (!l ? 6 + Math.abs(x - 7) : x > 7 ? x - l.hi : l.lo - x); }; return s.hands[p].reduce((a, b) => (v(b) > v(a) ? b : a)); }

export const sjuan: Game<S> = {
  id: 'sjuan', name: 'Sjuan', min: 3, max: 8, cat: 'kort', blurb: 'Bygg ut sjuorna och bli av med korten. Passar du får du ett kort till.',
  rules: ['Alla kort delas ut. Den som har hjärter sju börjar med att lägga den.', 'Sjuorna läggs i mitten och byggs uppåt till kung och neråt till ess, ett kort per tur. Kan du lägga måste du göra det.', 'Kan du inte lägga passar du. Då väljer spelaren före dig ett av sina kort och skickar till dig.', 'Den som bara har ett kort kvar behöver inte skicka något.', 'I inställningarna kan ni i stället låta alla andra skicka varsitt kort, eller spela utan att skicka.', 'Först av med alla kort vinner rundan. De andra får ett poäng för varje kort de har kvar.', 'Lägst poäng efter sista rundan vinner.'],
  drinkRules: ['Måste passa: 1 klunk', 'Först av med alla kort: dela ut 2 klunkar', 'Flest kort kvar: 2 klunkar'],
  options: [{ id: 'fran', label: 'Vem skickar kort när någon passar?', choices: [['forra', 'Spelaren före'], ['alla', 'Alla andra'], ['ingen', 'Ingen']], def: 'forra' }, { id: 'rounds', label: 'Antal rundor', choices: [[1, '1'], [3, '3'], [5, '5']], def: 3 }],
  live: { rounds: (s, v) => { s.rounds = Math.max(v, s.round); }, fran: (s, v) => { s.fran = v; } },
  init(pids, o, ctx) { const s = { pids, round: 1, rounds: +o.rounds, fran: String(o.fran), hands: {}, scores: fromPids(pids, () => 0) } as unknown as S; deal(s, ctx); return s; },
  view(s, pid) { const { hands, valt, fick, wake, ...pub } = s; return { ...pub, hand: pid ? hands[pid] ?? null : null, counts: fromPids(s.pids, (p) => hands[p].length), legal: pid && s.phase === 'play' && s.turn === pid ? legal(s, pid) : [], done: Object.keys(valt), fick: fick && pid === fick.pid ? fick.cards : null, till: fick?.pid ?? null }; },
  waiting: (s) => (s.phase === 'play' ? [s.turn] : s.phase === 'skicka' ? s.ger.filter((p) => !(p in s.valt)) : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'roundEnd'); return this.tick!(s, ctx); }
    if (a.t === 'skicka') { must(s.phase === 'skicka' && s.ger.includes(pid) && !(pid in s.valt), 'Du ska inte skicka något nu'); must(s.hands[pid].includes(a.c), 'Välj ett kort'); s.valt[pid] = a.c; if (s.ger.every((p) => p in s.valt)) this.tick!(s, ctx); return; }
    must(a.t === 'play' && s.phase === 'play' && s.turn === pid, 'Vänta på din tur'); must(legal(s, pid).includes(a.c), Object.values(s.laid).some(Boolean) ? 'Kortet går inte att lägga än' : 'Hjärter sju börjar');
    s.hands[pid] = s.hands[pid].filter((c) => c !== a.c); lay(s.laid, a.c); s.last = undefined; s.fick = null; if (s.hands[pid].length) return go(s, after(s.pids, pid), ctx);
    const max = Math.max(...s.pids.map((p) => s.hands[p].length)); for (const p of s.pids) { s.gained[p] = s.hands[p].length; s.scores[p] += s.gained[p]; if (s.hands[p].length === max) ctx.drink(p, 2, 'Flest kort kvar'); } ctx.give(pid, 2, 'Först av med korten');
    s.last = `${ctx.name(pid)} är av med alla kort!`; if (s.round >= s.rounds) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p], 'p', true); return; } s.phase = 'roundEnd'; s.wake = ctx.now + 25000;
  },
  tick(s, ctx) {
    s.wake = undefined; const t = s.turn;
    if (s.phase === 'pass') {
      ctx.drink(t, 1, 'Kunde inte lägga'); s.fick = null; const alla = s.fran === 'alla' ? s.pids.filter((p) => p !== t) : s.fran === 'forra' ? [after(s.pids, t, -1)] : []; s.ger = alla.filter((p) => s.hands[p].length > 1); s.valt = {};
      if (!s.ger.length) { s.last = `${ctx.name(t)} passar`; return go(s, after(s.pids, t), ctx); } s.phase = 'skicka'; s.last = undefined; s.ends = s.wake = ctx.now + 30000; return;
    }
    if (s.phase === 'skicka') { const cards = s.ger.map((p) => { const c = s.valt[p] ?? varst(s, p); s.hands[p] = s.hands[p].filter((x) => x !== c); return c; }); s.hands[t] = sortCards([...s.hands[t], ...cards]); s.fick = { pid: t, cards }; s.last = s.ger.length > 1 ? `${ctx.name(t)} fick ${cards.length} kort` : `${ctx.name(s.ger[0])} skickade ett kort till ${ctx.name(t)}`; s.ger = []; s.valt = {}; return go(s, after(s.pids, t), ctx); }
    if (s.phase === 'roundEnd') { s.round++; deal(s, ctx); }
  },
  bot(s, pid, ctx) { const lv = ctx.lv ?? 2; if (s.phase === 'skicka') return { t: 'skicka', c: lv === 1 ? pick(s.hands[pid], ctx.rng) : varst(s, pid) }; const L = legal(s, pid); return { t: 'play', c: lv === 1 && ctx.rng() < 0.7 ? pick(L, ctx.rng) : choose('sjuan', s.hands[pid], L, [], s.pids.length) }; },
};
