import { Base, Card, Game, Rng, after, deck52, fromPids, must, pick, rank, ranking, shuffle, sortCards, suit } from '../types';

export const JULIA = [
  { id: 'stick', name: 'Inte ta stick', sub: '+1 poäng per stick' },
  { id: 'damer', name: 'Inte ta damer', sub: '+3 poäng per dam' },
  { id: 'kung', name: 'Klöver kung och sista sticket', sub: '+6 poäng för klöver kung och +6 för sista sticket' },
  { id: 'ta', name: 'Ta stick', sub: '−1 poäng per stick' },
  { id: 'sjuan', name: 'Sjuan', sub: '+1 poäng när du inte kan lägga och för varje kort du har kvar' },
] as const;
/** Lägsta och högsta utlagda valör per färg. Esset räknas som 1. */
export type Laid = Record<string, { lo: number; hi: number } | null>;
interface S extends Base {
  phase: 'play' | 'trick' | 'pass' | 'roundEnd' | 'over'; ri: number; laps: number; dealer: string; turn: string;
  hands: Record<string, Card[]>; trick: { pid: string; c: Card }[]; trickWinner?: string;
  /** Kort som togs bort för att alla ska få lika många. I sjuan läggs de ut av sig själva när de passar. */
  aside: Card[]; laid: Laid; seen: Card[]; queens: number;
  /** De som röstat för att avsluta runda 2 när alla damer är tagna. */
  votes: string[];
  gain: Record<string, number>; scores: Record<string, number>; sticks: Record<string, number>; history: { ri: number; gain: Record<string, number> }[];
}
const kind = (s: { ri: number }) => JULIA[s.ri % 5].id;
export const low = (c: Card) => (rank(c) === 14 ? 1 : rank(c));
const best = (t: S['trick']) => t.reduce((a, b) => (suit(b.c) === suit(t[0].c) && rank(b.c) > rank(a.c) ? b : a));
export const fits = (laid: Laid, c: Card) => { const l = laid[suit(c)], v = low(c); return v === 7 ? !l : !!l && (v === l.lo - 1 || v === l.hi + 1); };
export const lay = (laid: Laid, c: Card) => { const l = laid[suit(c)], v = low(c); laid[suit(c)] = l ? { lo: Math.min(l.lo, v), hi: Math.max(l.hi, v) } : { lo: 7, hi: 7 }; };
const follow = (h: Card[], t: S['trick']) => { const f = t.length ? h.filter((c) => suit(c) === suit(t[0].c)) : []; return f.length ? f : h; };
const legal = (s: S, pid: string) => {
  const h = s.hands[pid];
  if (kind(s) !== 'sjuan') return follow(h, s.trick);
  return Object.values(s.laid).some(Boolean) ? h.filter((c) => fits(s.laid, c)) : h.filter((c) => c === 'H7');
};
const points = (k: string, t: S['trick'], last: boolean) => (k === 'stick' ? 1 : k === 'ta' ? -1 : k === 'damer' ? t.filter((x) => rank(x.c) === 12).length * 3 : (t.some((x) => x.c === 'K13') ? 6 : 0) + (last ? 6 : 0));

function deal(s: S, rng: Rng) {
  const n = s.pids.length, out = ['K2', 'R2', 'S2', 'H2'].slice(0, 52 % n), d = shuffle(deck52().filter((c) => !out.includes(c)), rng);
  s.aside = out; for (const p of s.pids) s.hands[p] = sortCards(d.splice(0, Math.floor(52 / n)));
  s.trick = []; s.trickWinner = undefined; s.laid = { S: null, H: null, K: null, R: null }; s.seen = []; s.queens = 0; s.votes = [];
  s.gain = fromPids(s.pids, () => 0); s.sticks = fromPids(s.pids, () => 0); s.phase = 'play'; s.wake = undefined; s.last = undefined;
  s.turn = kind(s) === 'sjuan' ? s.pids.find((p) => s.hands[p].includes('H7'))! : after(s.pids, s.dealer);
}
function endRound(s: S, ctx: any) {
  for (const p of s.pids) s.scores[p] += s.gain[p];
  s.history.push({ ri: s.ri, gain: { ...s.gain } });
  const lowest = Math.min(...Object.values(s.gain)); for (const p of s.pids) if (s.gain[p] === lowest) ctx.give(p, 1, 'Lägst i rundan');
  if (s.ri + 1 >= s.laps * 5) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p], 'p', true); return; }
  s.phase = 'roundEnd'; s.wake = ctx.now + 25000;
}
const go = (s: S, pid: string, ctx: any) => {
  s.turn = pid;
  if (kind(s) === 'sjuan' && !legal(s, pid).length) { s.phase = 'pass'; s.wake = ctx.now + 1900; } else s.phase = 'play';
};

export const julia: Game<S> = {
  id: 'julia', name: 'Julia-sjuan', min: 2, max: 8, cat: 'kort',
  blurb: 'Fem rundor med olika regler. Lägst poäng vinner.',
  rules: [
    'Alla får lika många kort. Går det inte jämnt ut läggs klöver 2, och vid behov fler tvåor, utanför leken.',
    'Runda 1, inte ta stick: +1 poäng per stick. Runda 2, inte ta damer: +3 per dam. När alla damer är tagna kan fler än hälften rösta för att avsluta rundan.',
    'Runda 3: klöver kung ger +6 och sista sticket +6. Runda 4, ta stick: −1 poäng per stick.',
    'I stickrundorna måste du följa färg om du kan. Högsta kortet i färgen tar sticket och ess är högst.',
    'Runda 5, sjuan: hjärter sju börjar. Alla sjuor läggs i mitten och byggs uppåt till kung och neråt till ess, ett kort per tur.',
    'Kan du inte lägga får du +1 poäng. När någon går ut får de andra +1 för varje kort de har kvar.',
  ],
  drinkRules: ['Tar en dam: 1 klunk', 'Klöver kung eller sista sticket i runda 3: 2 klunkar', 'Kan inte lägga i sjuan: 1 klunk', 'Lägst i rundan: dela ut 1 klunk'],
  options: [{ id: 'laps', label: 'Längd', choices: [[1, 'Ett varv, 5 rundor'], [2, 'Två varv']], def: 1 }],
  live: { laps: (s, v) => { s.laps = v; } },
  init(pids, o, ctx) {
    const s = { pids, ri: 0, laps: +o.laps, dealer: pick(pids, ctx.rng), hands: {}, scores: fromPids(pids, () => 0), history: [] } as unknown as S;
    deal(s, ctx.rng);
    return s;
  },
  view(s, pid) {
    const { hands, seen, ...pub } = s;
    return { ...pub, kind: kind(s), no: (s.ri % 5) + 1, hand: pid ? hands[pid] ?? null : null, counts: fromPids(s.pids, (p) => hands[p].length), legal: pid && s.phase === 'play' && s.turn === pid ? legal(s, pid) : [] };
  },
  waiting: (s) => (s.phase === 'play' ? [s.turn] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'roundEnd'); return this.tick!(s, ctx); }
    if (a.t === 'end') {
      must(kind(s) === 'damer' && s.queens === 4 && (s.phase === 'play' || s.phase === 'trick'));
      if (!s.votes.includes(pid)) s.votes.push(pid);
      // Fler än hälften av människorna räcker. Bottar röstar inte.
      const all = s.pids.filter((p) => ctx.human?.(p) ?? true);
      if (s.votes.filter((p) => all.includes(p)).length * 2 > all.length) { s.trick = []; s.wake = undefined; endRound(s, ctx); }
      return;
    }
    must(a.t === 'play' && s.phase === 'play' && s.turn === pid, 'Vänta på din tur');
    must(s.hands[pid].includes(a.c), 'Välj ett kort');
    const sju = kind(s) === 'sjuan';
    must(legal(s, pid).includes(a.c), !sju ? 'Du måste följa färg' : Object.values(s.laid).some(Boolean) ? 'Kortet går inte att lägga än' : 'Hjärter sju börjar');
    s.hands[pid] = s.hands[pid].filter((c) => c !== a.c); s.seen.push(a.c);
    if (sju) {
      lay(s.laid, a.c); s.last = undefined;
      for (let c; (c = s.aside.find((x) => fits(s.laid, x))); ) { lay(s.laid, c); s.aside = s.aside.filter((x) => x !== c); s.last = 'Kortet utanför leken lades ut'; }
      if (s.hands[pid].length) return go(s, after(s.pids, pid), ctx);
      for (const p of s.pids) s.gain[p] += s.hands[p].length;
      s.last = `${ctx.name(pid)} gick ut`; return endRound(s, ctx);
    }
    s.trick.push({ pid, c: a.c });
    if (s.trick.length < s.pids.length) { s.turn = after(s.pids, pid); return; }
    const w = best(s.trick).pid, last = !s.hands[pid].length, n = points(kind(s), s.trick, last);
    s.trickWinner = w; s.gain[w] += n; s.sticks[w]++; s.queens += s.trick.filter((x) => rank(x.c) === 12).length;
    s.last = `${ctx.name(w)} tar sticket${n ? ` och får ${n > 0 ? '+' : '−'}${Math.abs(n)}` : ''}`;
    if (kind(s) === 'damer' && n) ctx.drink(w, n / 3, 'Tog en dam');
    if (kind(s) === 'kung' && n) ctx.drink(w, n / 3, 'Tog klöver kung eller sista sticket');
    s.phase = 'trick'; s.wake = ctx.now + 2300;
  },
  tick(s, ctx) {
    s.wake = undefined;
    if (s.phase === 'pass') {
      s.gain[s.turn]++; ctx.drink(s.turn, 1, 'Kunde inte lägga'); s.last = `${ctx.name(s.turn)} kan inte lägga och får +1`;
      return go(s, after(s.pids, s.turn), ctx);
    }
    if (s.phase === 'trick') {
      s.trick = [];
      if (!s.hands[s.pids[0]].length) return endRound(s, ctx);
      s.phase = 'play'; s.turn = s.trickWinner!; return;
    }
    if (s.phase === 'roundEnd') { s.ri++; s.dealer = after(s.pids, s.dealer); deal(s, ctx.rng); }
  },
  bot(s, pid, ctx) {
    const L = legal(s, pid), lv = ctx.lv ?? 2, h = s.hands[pid];
    if (L.length === 1) return { t: 'play', c: L[0] };
    if (lv === 1 && ctx.rng() < 0.7) return { t: 'play', c: pick(L, ctx.rng) };
    if (lv < 3) return { t: 'play', c: choose(kind(s), h, L, s.trick, s.pids.length) };
    // Svår: provspelar varje kort mot slumpade händer. Tittar aldrig på andras kort.
    const known = new Set([...h, ...s.seen, ...s.aside]), rest = deck52().filter((c) => !known.has(c)), pts = L.map(() => 0), tries = Math.max(10, Math.round(500 / L.length / Math.sqrt(h.length)));
    for (let t = 0; t < tries; t++) {
      const d = shuffle([...rest], ctx.rng); let at = 0;
      const hands = fromPids(s.pids, (p) => (p === pid ? h : d.slice(at, (at += s.hands[p].length))));
      L.forEach((c, i) => { const g = playOut(s, hands, c); pts[i] += g[pid] - s.pids.reduce((a, p) => a + (p === pid ? 0 : g[p]), 0) / (s.pids.length - 1) * 0.5; });
    }
    return { t: 'play', c: L[pts.indexOf(Math.min(...pts))] };
  },
};

/** Enkel tumregel som både den vanliga boten och provspelningen använder. */
export function choose(k: string, hand: Card[], L: Card[], trick: S['trick'], n: number): Card {
  if (k === 'sjuan') {
    // Öppna helst där du själv sitter på fortsättningen.
    const v = (c: Card) => { const x = low(c), mine = hand.filter((o) => o !== c && suit(o) === suit(c) && (x === 7 || (x < 7 ? low(o) < x : low(o) > x))); return mine.reduce((a, o) => a + Math.abs(low(o) - 7), 0) + (x === 1 || x === 13 ? 1.5 : 0) + (mine.length ? 0 : -1); };
    return L.reduce((a, b) => (v(b) > v(a) ? b : a));
  }
  const up = [...L].sort((a, b) => rank(a) - rank(b)), want = k === 'ta';
  if (!trick.length) return want ? up[up.length - 1] : up[0];
  if (suit(L[0]) !== suit(trick[0].c)) {
    if (want) return up[0];
    const bad = (c: Card) => rank(c) + (k === 'damer' && rank(c) === 12 ? 50 : 0) + (k === 'kung' && c === 'K13' ? 50 : 0);
    return L.reduce((a, b) => (bad(b) > bad(a) ? b : a));
  }
  const top = rank(best(trick).c), wins = up.filter((c) => rank(c) > top), lose = up.filter((c) => rank(c) < top), last = trick.length === n - 1;
  if (want) return wins.length ? (last ? wins[0] : wins[wins.length - 1]) : up[0];
  if (lose.length) return (k === 'damer' && lose.find((c) => rank(c) === 12)) || lose[lose.length - 1];
  return last ? up.filter((c) => !(k === 'damer' && rank(c) === 12) && !(k === 'kung' && c === 'K13')).pop() ?? up[0] : up[0];
}
function playOut(s: S, deal: Record<string, Card[]>, first: Card) {
  const k = kind(s), n = s.pids.length, hands = fromPids(s.pids, (p) => [...deal[p]]), gain = { ...s.gain }; let turn = s.turn, c: Card | null = first;
  if (k === 'sjuan') {
    const laid = fromPids(['S', 'H', 'K', 'R'], (x) => (s.laid[x] ? { ...s.laid[x]! } : null)) as Laid; let aside = [...s.aside];
    for (let i = 0; i < 600; i++) {
      const L = c ? [c] : hands[turn].filter((x) => fits(laid, x));
      if (!L.length) gain[turn]++;
      else {
        const x = c ?? choose(k, hands[turn], L, [], n); c = null; lay(laid, x); hands[turn] = hands[turn].filter((y) => y !== x);
        for (let y; (y = aside.find((z) => fits(laid, z))); ) { lay(laid, y); aside = aside.filter((z) => z !== y); }
        if (!hands[turn].length) { for (const p of s.pids) gain[p] += hands[p].length; break; }
      }
      turn = after(s.pids, turn);
    }
    return gain;
  }
  let trick = [...s.trick];
  while (hands[turn].length) {
    const x: Card = c ?? choose(k, hands[turn], follow(hands[turn], trick), trick, n); c = null;
    hands[turn].splice(hands[turn].indexOf(x), 1); trick.push({ pid: turn, c: x });
    if (trick.length < n) { turn = after(s.pids, turn); continue; }
    const last = !hands[turn].length; turn = best(trick).pid; gain[turn] += points(k, trick, last); trick = [];
  }
  return gain;
}
