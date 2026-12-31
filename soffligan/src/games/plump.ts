import { Base, Card, Game, after, deck52, fromPids, isInt, must, rank, ranking, shuffle, sortCards, suit } from '../types';

interface S extends Base {
  phase: 'bid' | 'play' | 'trick' | 'roundEnd' | 'over';
  sizes: number[]; ri: number; dealer: string; forehead: boolean;
  hands: Record<string, Card[]>; bids: Record<string, number>; taken: Record<string, number>;
  /** Kort som spelats i rundan. Offentligt, men bara den svåra boten minns dem. */
  seen?: Card[];
  trick: { pid: string; c: Card }[]; turn: string; trickWinner?: string;
  scores: Record<string, number>;
  history: { size: number; res: Record<string, number | null> }[];
}

const size = (s: S) => s.sizes[s.ri];
/** Given (sist att bjuda) får inte få summan att gå jämnt ut. */
const forbidden = (s: S, pid: string): number | null => {
  if (pid !== s.dealer) return null;
  const f = size(s) - Object.values(s.bids).reduce((a, b) => a + b, 0);
  return f >= 0 ? f : null;
};
const legal = (s: S, pid: string) => {
  const h = s.hands[pid];
  if (!s.trick.length) return h;
  const follow = h.filter((c) => suit(c) === suit(s.trick[0].c));
  return follow.length ? follow : h;
};
const best = (trick: S['trick']) =>
  trick.reduce((a, b) => (suit(b.c) === suit(trick[0].c) && rank(b.c) > rank(a.c) ? b : a));

function deal(s: S, rng: () => number) {
  const d = shuffle(deck52(), rng);
  for (const p of s.pids) s.hands[p] = sortCards(d.splice(0, size(s)));
  s.bids = {}; s.taken = fromPids(s.pids, () => 0); s.trick = []; s.seen = [];
  s.phase = 'bid'; s.turn = after(s.pids, s.dealer); s.wake = undefined;
}

export const plump: Game<S> = {
  id: 'plump', name: 'Plump', min: 2, max: 12, cat: 'kort',
  blurb: 'Bjud exakt hur många stick du tar. Missar du får du en plump.',
  rules: [
    'Alla bjuder hur många stick de tror att de tar. Given bjuder sist och får inte bjuda så att summan går jämnt ut.',
    'Högst bud spelar ut först. Du måste följa färg om du kan. Högsta kortet i utspelad färg tar sticket, det finns ingen trumf.',
    'Klarat bud ger 10 poäng plus antalet stick. Klarad nolla ger 5. Annars blir det plump och 0 poäng.',
  ],
  drinkRules: ['Plump: en klunk per stick du missade med', 'Klarat bud: dela ut 1 klunk'],
  options: [
    { id: 'start', label: 'Kort i första rundan', choices: [[10, '10'], [7, '7'], [5, '5']], def: 10 },
    { id: 'dir', label: 'Rundor', choices: [['updown', 'Ner till 1 och upp igen'], ['down', 'Bara ner till 1']], def: 'updown' },
    { id: 'forehead', label: 'Enkortsrundan', choices: [['no', 'Som vanligt'], ['yes', 'Se allas kort utom ditt eget']], def: 'no' },
  ],
  live: { forehead: (s, v) => { s.forehead = v === 'yes'; } },
  init(pids, o, ctx) {
    const top = Math.min(+o.start, Math.floor(52 / pids.length));
    const down = Array.from({ length: top }, (_, i) => top - i);
    const s: S = {
      pids, phase: 'bid', sizes: o.dir === 'down' ? down : [...down, ...down.slice(0, -1).reverse()], ri: 0,
      dealer: pids[Math.floor(ctx.rng() * pids.length)], forehead: o.forehead === 'yes',
      hands: {}, bids: {}, taken: {}, trick: [], turn: '', scores: fromPids(pids, () => 0), history: [],
    };
    deal(s, ctx.rng);
    return s;
  },
  view(s, pid) {
    const blind = s.forehead && size(s) === 1 && s.phase === 'bid';
    const { hands, seen, ...pub } = s;
    return {
      ...pub, size: size(s), blind,
      hand: pid && hands[pid] ? (blind ? ['?'] : hands[pid]) : null,
      counts: fromPids(s.pids, (p) => hands[p].length),
      others: blind && pid && hands[pid] ? Object.fromEntries(s.pids.filter((p) => p !== pid).map((p) => [p, hands[p][0]])) : null,
      legal: pid && s.phase === 'play' && s.turn === pid ? legal(s, pid) : [],
      forbidden: pid && s.phase === 'bid' && s.turn === pid ? forbidden(s, pid) : null,
      bidSum: Object.values(s.bids).reduce((a, b) => a + b, 0),
    };
  },
  waiting: (s) => (s.phase === 'bid' || s.phase === 'play' ? [s.turn] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'roundEnd'); return this.tick!(s, ctx); }
    must(s.turn === pid, 'Vänta på din tur');
    if (a.t === 'bid') {
      must(s.phase === 'bid' && isInt(a.n, 0, size(s)));
      must(a.n !== forbidden(s, pid), `Du får inte bjuda ${a.n}, då går det jämnt ut`);
      s.bids[pid] = a.n;
      if (pid !== s.dealer) { s.turn = after(s.pids, pid); return; }
      const order = s.pids.map((_, i) => after(s.pids, s.dealer, i + 1));
      s.turn = order.reduce((x, y) => (s.bids[y] > s.bids[x] ? y : x));
      s.phase = 'play';
      const sum = Object.values(s.bids).reduce((x, y) => x + y, 0);
      s.last = sum > size(s) ? `Överbjudet med ${sum - size(s)}` : `Underbjudet med ${size(s) - sum}`;
    } else if (a.t === 'play') {
      must(s.phase === 'play');
      must(s.hands[pid].includes(a.c));
      must(legal(s, pid).includes(a.c), 'Du måste följa färg');
      s.hands[pid] = s.hands[pid].filter((c) => c !== a.c);
      s.trick.push({ pid, c: a.c }); (s.seen ??= []).push(a.c);
      if (s.trick.length < s.pids.length) { s.turn = after(s.pids, pid); return; }
      s.trickWinner = best(s.trick).pid;
      s.taken[s.trickWinner]++;
      s.last = `${ctx.name(s.trickWinner)} tar sticket`;
      s.phase = 'trick'; s.wake = ctx.now + 2200;
    } else must(false);
  },
  tick(s, ctx) {
    s.wake = undefined;
    if (s.phase === 'trick') {
      s.trick = [];
      if (s.hands[s.pids[0]].length) { s.phase = 'play'; s.turn = s.trickWinner!; return; }
      const res: Record<string, number | null> = {};
      for (const p of s.pids) {
        const ok = s.bids[p] === s.taken[p];
        res[p] = ok ? (s.bids[p] === 0 ? 5 : 10 + s.bids[p]) : null;
        s.scores[p] += res[p] ?? 0;
        if (ok) ctx.give(p, 1, 'Klarade sitt bud');
        else ctx.drink(p, Math.abs(s.bids[p] - s.taken[p]), 'Plump');
      }
      s.history.push({ size: size(s), res });
      if (s.ri === s.sizes.length - 1) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p]); return; }
      s.phase = 'roundEnd'; s.wake = ctx.now + 20000;
    } else if (s.phase === 'roundEnd') {
      s.ri++; s.dealer = after(s.pids, s.dealer); s.last = undefined;
      deal(s, ctx.rng);
    }
  },
  bot(s, pid, ctx) {
    const lv = ctx.lv ?? 2, blind = s.forehead && size(s) === 1;
    if (s.phase === 'bid') {
      const f = forbidden(s, pid);
      if (lv === 3 && !blind) return { t: 'bid', n: ponder(s, pid, ctx.rng, [...Array(size(s) + 1).keys()].filter((n) => n !== f), true) };
      let n = blind ? 0 : guess(s.hands[pid]);
      if (lv === 1) n += Math.floor(ctx.rng() * 3) - 1;
      n = Math.max(0, Math.min(n, size(s)));
      if (n === f) n = n > 0 && (ctx.rng() < 0.5 || n === size(s)) ? n - 1 : n + 1;
      return { t: 'bid', n };
    }
    const L = legal(s, pid);
    if (lv === 1 && ctx.rng() < 0.75) return { t: 'play', c: L[Math.floor(ctx.rng() * L.length)] };
    if (lv === 3 && L.length > 1) return { t: 'play', c: L[ponder(s, pid, ctx.rng, L.map((_, i) => i), false)] };
    return { t: 'play', c: choose(L, s.trick, s.bids[pid] > s.taken[pid]) };
  },
};
const guess = (h: Card[]) => Math.round(h.reduce((x, c) => x + (rank(c) >= 14 ? 0.9 : rank(c) === 13 ? 0.6 : rank(c) === 12 ? 0.35 : rank(c) > 9 ? 0.12 : 0), 0));
function choose(legal: Card[], trick: S['trick'], want: boolean): Card {
  const L = [...legal].sort((a, b) => rank(a) - rank(b));
  if (!trick.length) return want ? L[L.length - 1] : L[0];
  const top = best(trick).c, wins = L.filter((c) => suit(c) === suit(top) && rank(c) > rank(top));
  if (want) return wins.length ? wins[wins.length - 1] : L[0];
  const lose = L.filter((c) => !wins.includes(c));
  return lose.length ? lose[lose.length - 1] : L[0];
}
/** Provspelar rundan mot slumpade händer och väljer det som oftast klarar budet. Tittar aldrig på andras kort. */
function ponder(s: S, pid: string, rng: () => number, opts: number[], bidding: boolean): number {
  if (bidding) { const g = guess(s.hands[pid]); opts = opts.filter((n) => Math.abs(n - g) <= 2); }
  const known = new Set([...s.hands[pid], ...(s.seen ?? [])]), rest = deck52().filter((c) => !known.has(c));
  const pts = opts.map(() => 0), tries = Math.max(8, Math.round(240 / (s.hands[pid].length + 2) / Math.sqrt(s.pids.length)));
  for (let t = 0; t < tries; t++) {
    const d = shuffle([...rest], rng); let at = 0;
    const deal = fromPids(s.pids, (p) => (p === pid ? s.hands[pid] : d.slice(at, (at += s.hands[p].length))));
    opts.forEach((o, i) => {
      const n = bidding ? o : s.bids[pid], first = bidding ? null : legal(s, pid)[o];
      const taken = playOut(s, deal, { ...fromPids(s.pids, (p) => s.bids[p] ?? guess(deal[p])), [pid]: n }, first);
      pts[i] += taken[pid] === n ? (n ? 10 + n : 5) : -Math.abs(taken[pid] - n) * 0.3;
    });
  }
  return opts[pts.indexOf(Math.max(...pts))];
}
function playOut(s: S, deal: Record<string, Card[]>, bids: Record<string, number>, first: Card | null) {
  const hands = fromPids(s.pids, (p) => [...deal[p]]), taken = { ...s.taken }; let trick = [...s.trick];
  let turn = s.phase === 'bid' ? s.pids.map((_, i) => after(s.pids, s.dealer, i + 1)).reduce((x, y) => (bids[y] > bids[x] ? y : x)) : s.turn;
  while (hands[turn].length) {
    const f = trick.length ? hands[turn].filter((c) => suit(c) === suit(trick[0].c)) : [], c: Card = first ?? choose(f.length ? f : hands[turn], trick, bids[turn] > taken[turn]);
    first = null; hands[turn].splice(hands[turn].indexOf(c), 1); trick.push({ pid: turn, c });
    if (trick.length < s.pids.length) { turn = after(s.pids, turn); continue; }
    turn = best(trick).pid; taken[turn]++; trick = [];
  }
  return taken;
}
