import { asMeld, bestMelds, pip } from '../rummy';
import { Base, Card, Game, after, deck52, fromPids, must, pick, rank, ranking, shuffle } from '../types';

interface Shown { melds: Card[][]; rest: Card[]; dead: number }
interface S extends Base {
  phase: 'draw' | 'act' | 'roundEnd' | 'over'; hands: Record<string, Card[]>; deck: Card[]; pile: Card[]; turn: string; starter: string;
  took: Card | null; scores: Record<string, number>; goal: number; round: number; show?: Record<string, Shown>; gain?: Record<string, number>; knocker?: string;
}
function deal(s: S, rng: () => number) {
  const d = shuffle(deck52(), rng);
  s.hands = fromPids(s.pids, () => d.splice(0, 10)); s.pile = [d.pop()!]; s.deck = d; s.turn = s.starter; s.phase = 'draw'; s.took = null;
  s.show = undefined; s.gain = undefined; s.knocker = undefined; s.last = undefined; s.wake = undefined;
}
/** Motståndaren bygger på knackarens kombinationer så långt det går. */
export function layOff(melds: Card[][], rest: Card[]): { melds: Card[][]; rest: Card[] } {
  melds = melds.map((m) => [...m]); rest = [...rest];
  for (let moved = true; moved;) {
    moved = false;
    for (const c of [...rest].sort((a, b) => pip(b) - pip(a))) {
      const i = melds.findIndex((m) => { const k = asMeld(m, false)!.kind, x = asMeld([...m, c], false); return x?.kind === k; });
      if (i >= 0) { melds[i] = asMeld([...melds[i], c], false)!.cards; rest = rest.filter((x) => x !== c); moved = true; break; }
    }
  }
  return { melds, rest };
}
const sum = (cs: Card[]) => cs.reduce((a, c) => a + pip(c), 0);

export const gin: Game<S> = {
  id: 'gin', name: 'Gin rummy', min: 2, max: 2, cat: 'kort',
  blurb: 'Samla tretal och stegar i smyg och knacka före motståndaren.',
  rules: [
    'Ta ett kort från leken eller slänghögen och släng ett. Samla minst tre lika eller tre i rad i samma färg.',
    'Har du högst 10 poäng utanför kombinationerna får du knacka. Klädda kort är värda 10 och ess 1.',
    'Motståndaren får bygga på dina kombinationer. Du får skillnaden i poäng. Har motståndaren lika lite eller mindre får hen skillnaden plus 25.',
    'Gin, alltså 0 utanför, ger 25 extra och då får motståndaren inte bygga på.',
  ],
  drinkRules: ['Förlorad giv: 2 klunkar', 'Gin: dela ut 3 klunkar'],
  options: [{ id: 'goal', label: 'Först till', choices: [[50, '50'], [100, '100']], def: 100 }],
  live: { goal: (s, v) => { s.goal = v; } },
  init(pids, o, ctx) {
    const s = { pids, scores: fromPids(pids, () => 0), starter: pick(pids, ctx.rng), goal: +o.goal, round: 1 } as unknown as S;
    deal(s, ctx.rng);
    return s;
  },
  view(s, pid) {
    const { hands, deck, pile, took, ...pub } = s, h = pid ? hands[pid] : null, best = h ? bestMelds(h) : null;
    const act = pid === s.turn && s.phase === 'act';
    return {
      ...pub, hand: h ?? null, top: pile[pile.length - 1] ?? null, deckLeft: deck.length, counts: fromPids(s.pids, (p) => hands[p].length), took: act ? took : null,
      melds: best?.melds ?? [], dead: best?.dead ?? null,
      // Vad som blir kvar utanför om man slänger kortet, bara när det räcker för att knacka.
      knock: act ? Object.fromEntries(h!.filter((c) => c !== took).map((c) => [c, bestMelds(h!.filter((x) => x !== c)).dead]).filter(([, d]) => (d as number) <= 10)) : {},
    };
  },
  waiting: (s) => (s.phase === 'draw' || s.phase === 'act' ? [s.turn] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'roundEnd'); return this.tick!(s, ctx); }
    must((s.phase === 'draw' || s.phase === 'act') && s.turn === pid, 'Vänta på din tur');
    const h = s.hands[pid];
    if (a.t === 'draw') {
      must(s.phase === 'draw');
      if (a.from === 'pile') { must(s.pile.length); s.took = s.pile.pop()!; h.push(s.took); } else { must(s.deck.length); s.took = null; h.push(s.deck.pop()!); }
      s.phase = 'act'; s.last = undefined; return;
    }
    must(s.phase === 'act', 'Ta ett kort först'); must((a.t === 'discard' || a.t === 'knock') && h.includes(a.c), 'Välj ett kort');
    must(a.c !== s.took, 'Du får inte slänga kortet du just tog ur högen');
    const left = h.filter((c) => c !== a.c), foe = after(s.pids, pid);
    if (a.t === 'discard') {
      s.hands[pid] = left; s.pile.push(a.c); s.took = null;
      if (s.deck.length <= 2) {
        s.phase = 'roundEnd'; s.gain = fromPids(s.pids, () => 0); s.show = fromPids(s.pids, (p) => bestMelds(s.hands[p])); s.last = 'Leken tog slut, ingen får poäng'; s.wake = ctx.now + 20000; return;
      }
      s.turn = foe; s.phase = 'draw'; return;
    }
    const me = bestMelds(left); must(me.dead <= 10, `Du har ${me.dead} poäng utanför, högst 10 krävs`);
    s.hands[pid] = left; s.pile.push(a.c); s.took = null; s.knocker = pid;
    let him: Shown = bestMelds(s.hands[foe]), mine: Shown = me;
    if (me.dead > 0) { const l = layOff(me.melds, him.rest); mine = { ...me, melds: l.melds }; him = { ...him, rest: l.rest, dead: sum(l.rest) }; }
    s.show = { [pid]: mine, [foe]: him };
    const isGin = me.dead === 0, win = isGin || me.dead < him.dead ? pid : foe, pts = Math.abs(him.dead - me.dead) + (isGin || win === foe ? 25 : 0);
    s.gain = { [pid]: 0, [foe]: 0, [win]: pts }; s.scores[win] += pts;
    s.last = isGin ? `${ctx.name(pid)} har gin och får ${pts} poäng` : win === pid ? `${ctx.name(pid)} knackade och får ${pts} poäng` : `${ctx.name(foe)} hade mindre och får ${pts} poäng`;
    ctx.drink(after(s.pids, win), 2, 'Förlorade given'); if (isGin) ctx.give(pid, 3, 'Gin');
    s.starter = after(s.pids, win);
    if (s.scores[win] >= s.goal) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p]); return; }
    s.phase = 'roundEnd'; s.wake = ctx.now + 30000;
  },
  tick(s, ctx) { s.round++; deal(s, ctx.rng); },
  bot(s, pid, ctx) {
    const h = s.hands[pid], lv = ctx.lv ?? 2;
    if (lv === 1 && s.phase === 'draw') return { t: 'draw', from: s.pile.length && ctx.rng() < 0.2 ? 'pile' : 'deck' };
    if (s.phase === 'draw') {
      const t = s.pile[s.pile.length - 1], now = bestMelds(h);
      const better = t && bestMelds([...h, t]).melds.flat().includes(t) && bestMelds([...h, t]).dead <= now.dead;
      return { t: 'draw', from: better ? 'pile' : 'deck' };
    }
    const near = (c: Card) => h.filter((x) => x !== c && (rank(x) === rank(c) || (x[0] === c[0] && Math.abs(rank(x) - rank(c)) <= 2))).length;
    const o = h.filter((c) => c !== s.took).map((c) => ({ c, d: bestMelds(h.filter((x) => x !== c)).dead })).sort((a, b) => a.d - b.d || near(a.c) - near(b.c) || pip(b.c) - pip(a.c))[0];
    if (lv === 1) {
      if (o.d <= 4) return { t: 'knock', c: o.c };
      return { t: 'discard', c: ctx.rng() < 0.55 ? o.c : pick(h.filter((c) => c !== s.took), ctx.rng) };
    }
    if (lv === 3) {
      if (o.d === 0 || (o.d <= 10 && (s.deck.length > 14 || o.d <= 4))) return { t: 'knock', c: o.c };
      // Behåller den hand som flest osedda kort kan förbättra.
      const unseen = deck52().filter((c) => !h.includes(c) && !s.pile.includes(c));
      const v = h.filter((c) => c !== s.took).map((c) => { const left = h.filter((x) => x !== c), d = bestMelds(left).dead; return { c, v: d - 0.9 * unseen.filter((u) => bestMelds([...left, u]).dead < d).length }; }).sort((a, b) => a.v - b.v || pip(b.c) - pip(a.c))[0];
      return { t: 'discard', c: v.c };
    }
    return { t: o.d <= 10 && (o.d < 6 || ctx.rng() < 0.7) ? 'knock' : 'discard', c: o.c };
  },
};
