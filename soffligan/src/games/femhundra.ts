import { Kind, allMelds, asMeld } from '../rummy';
import { Base, Card, Game, after, deck52, fromPids, isInt, must, pick, rank, shuffle, sortCards } from '../types';

export interface Meld { kind: Kind; low: boolean; cards: { c: Card; by: string }[] }
interface S extends Base {
  phase: 'draw' | 'act' | 'roundEnd' | 'over'; hands: Record<string, Card[]>; deck: Card[]; pile: Card[]; melds: Meld[]; turn: string; starter: string;
  /** Kort som togs djupt ur högen och måste användas direkt. */
  need: Card | null; scores: Record<string, number>; gain?: Record<string, number>; round: number; goal: number; out?: string;
}
export const worth = (c: Card, low = false) => { const r = rank(c); return r === 14 ? (low ? 1 : 15) : r >= 10 ? 10 : 5; };
export const layoff = (m: Meld, c: Card) => { const x = asMeld([...m.cards.map((k) => k.c), c]); return x && x.kind === m.kind ? x : null; };
const usable = (hand: Card[], melds: Meld[], c: Card) => melds.some((m) => layoff(m, c)) || allMelds(hand).some((m) => m.includes(c));
/** Får man ta från plats i i högen? Översta är alltid ok, djupare måste kunna användas. */
const canTake = (s: S, pid: string, i: number) => i === s.pile.length - 1 || usable([...s.hands[pid], ...s.pile.slice(i)], s.melds, s.pile[i]);
const table = (s: S, p: string) => s.melds.reduce((a, m) => a + m.cards.filter((k) => k.by === p).reduce((x, k) => x + worth(k.c, m.low), 0), 0);

function deal(s: S, rng: () => number) {
  const n = s.pids.length, d = [...deck52(), ...(n > 4 ? deck52().map((c) => c + 'b') : [])];
  shuffle(d, rng);
  s.hands = fromPids(s.pids, () => sortCards(d.splice(0, n === 2 ? 13 : 7))); s.pile = [d.pop()!]; s.deck = d; s.melds = []; s.turn = s.starter; s.phase = 'draw';
  s.need = null; s.gain = undefined; s.out = undefined; s.last = undefined; s.wake = undefined;
}
function end(s: S, ctx: any, out?: string) {
  s.out = out; s.gain = fromPids(s.pids, (p) => table(s, p) - s.hands[p].reduce((a, c) => a + worth(c), 0));
  for (const p of s.pids) { s.scores[p] += s.gain[p]; if (s.gain[p] < 0) ctx.drink(p, 2, 'Minuspoäng i rundan'); }
  s.last = out ? `${ctx.name(out)} gick ut` : 'Leken tog slut';
  if (out) ctx.give(out, 2, 'Gick ut först');
  if (s.pids.some((p) => s.scores[p] >= s.goal)) {
    const rows = [...s.pids].sort((a, b) => s.scores[b] - s.scores[a]);
    s.phase = 'over'; s.over = { winners: rows.filter((p) => s.scores[p] === s.scores[rows[0]]), rows: rows.map((pid) => ({ pid, score: `${s.scores[pid]} p` })) };
  } else { s.phase = 'roundEnd'; s.wake = ctx.now + 25000; }
}

export const femhundra: Game<S> = {
  id: 'femhundra', name: '500', min: 2, max: 8, cat: 'kort',
  blurb: 'Rummy där alla släng syns. Lägg ut tretal och stegar, först till 500.',
  rules: [
    'Ta ett kort från leken eller slänghögen, lägg ut det du kan och släng ett kort.',
    'Du får ta ett kort längre ner i slänghögen om du använder det direkt. Då följer alla kort ovanför med.',
    'Lägg ut minst tre lika eller tre i rad i samma färg. Du får bygga på allas kombinationer och får själv poängen.',
    '2–9 ger 5 poäng, 10 till kung ger 10 och ess 15, eller 1 som etta i en stege. När någon går ut dras det du har kvar på handen av.',
  ],
  drinkRules: ['Minuspoäng i rundan: 2 klunkar', 'Går ut först: dela ut 2 klunkar'],
  options: [{ id: 'goal', label: 'Först till', choices: [[150, '150'], [300, '300'], [500, '500']], def: 500 }],
  live: { goal: (s, v) => { s.goal = v; } },
  init(pids, o, ctx) {
    const s = { pids, scores: fromPids(pids, () => 0), starter: pick(pids, ctx.rng), round: 1, goal: +o.goal } as unknown as S;
    deal(s, ctx.rng);
    return s;
  },
  view(s, pid) {
    const { hands, deck, ...pub } = s, my = pid === s.turn;
    return {
      ...pub, hand: pid ? hands[pid] ?? null : null, deckLeft: deck.length, counts: fromPids(s.pids, (p) => hands[p].length), table: fromPids(s.pids, (p) => table(s, p)),
      take: my && s.phase === 'draw' ? s.pile.map((_, i) => i).filter((i) => canTake(s, pid!, i)) : [],
    };
  },
  waiting: (s) => (s.phase === 'draw' || s.phase === 'act' ? [s.turn] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'roundEnd'); return this.tick!(s, ctx); }
    must((s.phase === 'draw' || s.phase === 'act') && s.turn === pid, 'Vänta på din tur');
    const h = s.hands[pid];
    if (a.t === 'draw') {
      must(s.phase === 'draw' && s.deck.length); h.push(s.deck.pop()!); sortCards(h); s.phase = 'act'; s.last = undefined; return;
    }
    if (a.t === 'take') {
      must(s.phase === 'draw' && isInt(a.i, 0, s.pile.length - 1)); must(canTake(s, pid, a.i), 'Du måste kunna använda kortet direkt');
      if (a.i < s.pile.length - 1) s.need = s.pile[a.i];
      const got = s.pile.splice(a.i); h.push(...got); sortCards(h); s.phase = 'act'; s.last = got.length > 1 ? `${ctx.name(pid)} tar ${got.length} kort ur högen` : undefined; return;
    }
    must(s.phase === 'act', 'Ta ett kort först');
    if (a.t === 'lay') {
      must(Array.isArray(a.cards) && new Set(a.cards).size === a.cards.length && a.cards.every((c: any) => h.includes(c)));
      must(!s.need || a.cards.includes(s.need), 'Använd kortet du tog ur högen först');
      const m = asMeld(a.cards); must(m, 'Det är varken tre lika eller en stege i samma färg');
      s.melds.push({ kind: m.kind, low: m.low, cards: m.cards.map((c) => ({ c, by: pid })) }); s.hands[pid] = h.filter((c) => !a.cards.includes(c)); s.need = null;
    } else if (a.t === 'hit') {
      must(h.includes(a.c) && isInt(a.m, 0, s.melds.length - 1)); must(!s.need || a.c === s.need, 'Använd kortet du tog ur högen först');
      const m = s.melds[a.m], x = layoff(m, a.c); must(x, 'Kortet passar inte där');
      const all = [...m.cards, { c: a.c, by: pid }]; m.cards = x.cards.map((c) => all.find((k) => k.c === c)!); m.low = x.low; s.hands[pid] = h.filter((c) => c !== a.c); s.need = null;
    } else {
      must(a.t === 'discard' && h.includes(a.c), 'Välj ett kort att slänga'); must(!s.need, 'Använd kortet du tog ur högen först');
      s.hands[pid] = h.filter((c) => c !== a.c); s.pile.push(a.c);
      if (s.hands[pid].length) {
        if (!s.deck.length) return end(s, ctx);
        s.turn = after(s.pids, pid); s.phase = 'draw'; return;
      }
    }
    if (!s.hands[pid].length) end(s, ctx, pid);
  },
  tick(s, ctx) { s.round++; s.starter = after(s.pids, s.starter); deal(s, ctx.rng); },
  bot(s, pid, ctx) {
    const h = s.hands[pid], lv = ctx.lv ?? 2;
    if (lv === 1 && s.phase === 'draw') return { t: 'draw' };
    if (lv === 3 && s.phase === 'draw') {
      // Väger det som går att lägga ut mot det som blir kvar på handen.
      const val = (cards: Card[], first?: Card) => {
        let left = [...cards], got = 0;
        for (;;) {
          const m = allMelds(left).filter((x) => !first || x.includes(first)).map((x) => ({ x, v: x.reduce((a, c) => a + worth(c), 0) })).sort((a, b) => b.v - a.v)[0];
          if (m) { got += m.v; left = left.filter((c) => !m.x.includes(c)); first = undefined; continue; }
          const c = (first ? [first] : left).find((c) => s.melds.some((k) => layoff(k, c)));
          if (!c) break;
          got += worth(c); left = left.filter((k) => k !== c); first = undefined;
        }
        return got - left.reduce((a, c) => a + worth(c), 0) * 0.3;
      };
      const base = val(h) + 3, o = s.pile.map((_, i) => i).filter((i) => canTake(s, pid, i)).map((i) => ({ i, v: val([...h, ...s.pile.slice(i)], i < s.pile.length - 1 ? s.pile[i] : undefined) })).sort((a, b) => b.v - a.v)[0];
      return o && o.v > base ? { t: 'take', i: o.i } : { t: 'draw' };
    }
    if (s.phase === 'draw') {
      const top = s.pile.length - 1, good = s.pile.map((_, i) => i).filter((i) => top - i < 4 && usable([...h, ...s.pile.slice(i)], s.melds, s.pile[i]));
      return good.length && ctx.rng() < 0.85 ? { t: 'take', i: good[good.length - 1] } : { t: 'draw' };
    }
    const ms = allMelds(h).filter((m) => !s.need || m.includes(s.need)).sort((a, b) => b.reduce((x, c) => x + worth(c), 0) - a.reduce((x, c) => x + worth(c), 0));
    if (ms.length && (lv > 1 || s.need || ctx.rng() < 0.6)) return { t: 'lay', cards: ms[0] };
    if (lv === 1 && !s.need) return { t: 'discard', c: pick(h, ctx.rng) };
    for (const c of s.need ? [s.need] : h) { const m = s.melds.findIndex((x) => layoff(x, c)); if (m >= 0) return { t: 'hit', c, m }; }
    const lonely = (c: Card) => h.filter((x) => x !== c && (rank(x) === rank(c) || (x[0] === c[0] && Math.abs(rank(x) - rank(c)) <= 2))).length;
    return { t: 'discard', c: [...h].sort((a, b) => lonely(a) - lonely(b) || worth(b) - worth(a))[0] };
  },
};
