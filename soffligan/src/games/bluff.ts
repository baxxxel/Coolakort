import { Base, Card, Game, after, deck52, fromPids, isInt, must, pick, rank, shuffle, sortCards, suit } from '../types';

interface Lay { pid: string; c: Card; s: string; r: number }
interface S extends Base {
  phase: 'play' | 'doubt' | 'reveal' | 'over'; hands: Record<string, Card[]>; deck: Card[]; out: Card[]; pile: Lay[]; turn: string; passes: number;
  ends: number; ok: string[]; show?: { by: string; c: Card; bluff: boolean; loser: string }; next?: string; secs: number;
}
const last = (s: S): Lay | undefined => s.pile[s.pile.length - 1];
const honest = (l: Lay) => suit(l.c) === l.s && rank(l.c) === l.r;
function take(s: S, p: string, n: number, rng: () => number) {
  while (n--) { if (!s.deck.length) { s.deck = shuffle(s.out, rng); s.out = []; } const c = s.deck.pop(); if (!c) break; s.hands[p].push(c); }
  sortCards(s.hands[p]);
}
const clear = (s: S) => { s.out.push(...s.pile.map((l) => l.c)); s.pile = []; s.passes = 0; };
function end(s: S, p: string, ctx: any) {
  const r = [...s.pids].sort((a, b) => (a === p ? -1 : b === p ? 1 : s.hands[a].length - s.hands[b].length)); s.phase = 'over'; s.wake = undefined; s.last = `${ctx.name(p)} blev av med alla kort`;
  ctx.give(p, 3, 'Vann'); s.over = { winners: [p], rows: r.map((pid) => ({ pid, score: `${s.hands[pid].length} kort kvar` })) };
}
/** Ingen sa bluffstopp: kortet ligger kvar och turen går vidare. */
function settle(s: S, ctx: any) {
  const l = last(s)!; s.wake = undefined; if (!s.hands[l.pid].length) return end(s, l.pid, ctx);
  s.phase = 'play'; s.passes = 0; s.turn = after(s.pids, l.pid);
  if (l.r === 14) { clear(s); s.turn = l.pid; s.last = 'Ess stänger högen'; }
}

export const bluff: Game<S> = {
  id: 'bluff', name: 'Bluffstopp', min: 2, max: 10, cat: 'kort',
  blurb: 'Lägg kort med baksidan upp och säg vad det är. Sanning eller bluff?',
  rules: ['Alla får sju kort. Den som börjar lägger ett kort med baksidan upp och säger valfri färg och valör.', 'Nästa måste säga samma färg och en högre valör. Du får lägga vilket kort du vill och bluffa om vad det är.', 'Tror du inte på det trycker du på Bluffstopp innan tiden går ut. Då vänds kortet.', 'Var det en bluff tar den som lade kortet upp 3 nya. Var det sant tar du upp 3. Den som hade rätt börjar på en ny hög.', 'Vill du inte lägga passar du och tar upp ett kort. Passar alla andra, eller säger någon ess, börjar den som lade sist på en ny hög.', 'Först att bli av med alla kort vinner.'],
  drinkRules: ['Avslöjad bluff: 2 klunkar', 'Fel bluffstopp: 2 klunkar', 'Vinnaren delar ut 3 klunkar'],
  options: [{ id: 'secs', label: 'Tid att säga bluffstopp', choices: [[4, '4 s'], [6, '6 s'], [10, '10 s']], def: 6 }],
  live: { secs: (s, v) => { s.secs = v; } },
  init(pids, o, ctx) {
    const d = shuffle([...deck52(), ...(pids.length > 5 ? deck52() : [])], ctx.rng);
    return { pids, phase: 'play', hands: fromPids(pids, () => sortCards(d.splice(0, 7))), deck: d, out: [], pile: [], turn: pick(pids, ctx.rng), passes: 0, ends: 0, ok: [], secs: +o.secs };
  },
  view(s, pid) {
    const { hands, deck, out, pile, ...pub } = s, l = last(s);
    return { ...pub, hand: pid ? hands[pid] ?? null : null, counts: fromPids(s.pids, (p) => hands[p].length), deckLeft: deck.length, pile: pile.length, claim: l ? { pid: l.pid, s: l.s, r: l.r } : null, mine: pid && l?.pid === pid ? honest(l) : null };
  },
  waiting: (s) => (s.phase === 'play' ? [s.turn] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'stop') {
      const l = last(s); must(s.phase === 'doubt' && l && l.pid !== pid, 'För sent'); const b = !honest(l), loser = b ? l.pid : pid;
      s.show = { by: pid, c: l.c, bluff: b, loser }; s.last = b ? `Bluff! ${ctx.name(l.pid)} tar upp 3` : `Det var sant! ${ctx.name(pid)} tar upp 3`;
      ctx.drink(loser, 2, b ? 'Avslöjad bluff' : 'Fel bluffstopp'); s.next = b ? pid : l.pid; s.phase = 'reveal'; s.wake = ctx.now + 5000; return;
    }
    if (a.t === 'ok') { must(s.phase === 'doubt'); if (!s.ok.includes(pid)) s.ok.push(pid); if (s.pids.every((p) => p === last(s)!.pid || s.ok.includes(p))) settle(s, ctx); return; }
    must(s.phase === 'play' && s.turn === pid, 'Vänta på din tur'); const l = last(s);
    if (a.t === 'pass') {
      must(l, 'Du måste lägga ut ett kort'); take(s, pid, 1, ctx.rng); s.last = `${ctx.name(pid)} passar`; s.passes++; s.turn = after(s.pids, pid);
      if (s.turn === l.pid) { clear(s); s.last = 'Alla passade, ny hög'; } return;
    }
    must(a.t === 'lay' && s.hands[pid].includes(a.c), 'Välj ett kort'); must('SHRK'.includes(a.s) && a.s.length === 1 && isInt(a.r, 2, 14)); must(!l || (a.s === l.s && a.r > l.r), 'Säg samma färg och högre valör');
    s.hands[pid].splice(s.hands[pid].indexOf(a.c), 1); s.pile.push({ pid, c: a.c, s: a.s, r: a.r }); s.ok = []; s.phase = 'doubt'; s.last = undefined; s.ends = s.wake = ctx.now + s.secs * 1000;
  },
  tick(s, ctx) {
    if (s.phase === 'reveal') {
      const l = last(s)!, sh = s.show!; take(s, sh.loser, 3, ctx.rng); s.show = undefined; s.wake = undefined; clear(s);
      if (!sh.bluff && !s.hands[l.pid].length) return end(s, l.pid, ctx);
      s.phase = 'play'; s.turn = s.next!; return;
    }
    if (s.phase !== 'doubt') return;
    // Bottarna bestämmer sig först när tiden är ute, så att människorna hinner före.
    const l = last(s)!;
    for (const p of shuffle(s.pids.filter((x) => x !== l.pid && !(ctx.human?.(x) ?? false)), ctx.rng)) {
      const copies = s.pids.length > 5 ? 2 : 1, own = s.hands[p].filter((c) => suit(c) === l.s && rank(c) === l.r).length, lv = ctx.level?.(p) ?? 2;
      const doubt = own >= copies ? 1 : [0.12, 0.08, 0.05][lv - 1] + (s.hands[l.pid].length <= 1 ? [0.1, 0.3, 0.5][lv - 1] : 0) + (l.r >= 12 ? 0.1 : 0);
      if (ctx.rng() < doubt * (own >= copies ? [0.5, 0.85, 1][lv - 1] : 1)) return s.phase === 'doubt' ? bluff.act(s, p, { t: 'stop' }, ctx) : undefined;
    }
    settle(s, ctx);
  },
  bot(s, pid, ctx) {
    const h = s.hands[pid], l = last(s), lv = ctx.lv ?? 2, few = (c: Card) => h.filter((x) => suit(x) === suit(c)).length;
    if (!l) { const c = [...h].sort((a, b) => few(b) - few(a) || rank(a) - rank(b))[0]; return { t: 'lay', c, s: suit(c), r: rank(c) }; }
    const good = h.filter((c) => suit(c) === l.s && rank(c) > l.r).sort((a, b) => rank(a) - rank(b));
    if (good.length && (lv > 1 || ctx.rng() < 0.7)) return { t: 'lay', c: good[0], s: l.s, r: rank(good[0]) };
    if (l.r >= 14 || ctx.rng() < (l.r >= 12 ? 0.6 : [0.5, 0.35, 0.25][lv - 1])) return { t: 'pass' };
    const c = [...h].sort((a, b) => few(a) - few(b) || rank(a) - rank(b))[0], free = Array.from({ length: Math.min(3, 14 - l.r) }, (_, i) => l.r + 1 + i).filter((r) => !h.includes(l.s + r));
    return { t: 'lay', c, s: l.s, r: free.length ? pick(free, ctx.rng) : l.r + 1 };
  },
};
