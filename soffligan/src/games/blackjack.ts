import { Base, Card, Game, deck52, fromPids, isInt, must, rank, ranking, shuffle } from '../types';

interface Hand { cards: Card[]; bet: number; done: boolean; dbl?: boolean; res?: 'win' | 'lose' | 'push' | 'bj' | 'bust' }
interface S extends Base {
  phase: 'bet' | 'play' | 'dealer' | 'result' | 'over'; shoe: Card[]; stacks: Record<string, number>; loans: Record<string, number>;
  bets: Record<string, number>; hands: Record<string, Hand[]>; dealer: Card[]; round: number; rounds: number; lastBet: Record<string, number>;
}
export const total = (cs: Card[]) => {
  let t = 0, aces = 0;
  for (const c of cs) { const r = rank(c); if (r === 14) { aces++; t += 11; } else t += Math.min(r, 10); }
  let soft = aces;
  while (t > 21 && soft) { t -= 10; soft--; }
  return { t, soft: soft > 0 };
};
const natural = (cs: Card[]) => cs.length === 2 && total(cs).t === 21;
const draw = (s: S, rng: () => number) => {
  if (!s.shoe.length) s.shoe = shuffle([...Array(6)].flatMap(deck52), rng);
  return s.shoe.pop()!;
};
const active = (s: S, p: string) => (s.hands[p] ?? []).findIndex((h) => !h.done);
const newRound = (s: S, rng: () => number) => {
  if (s.shoe.length < 90) s.shoe = shuffle([...Array(6)].flatMap(deck52), rng);
  for (const p of s.pids) if (s.stacks[p] < 10) { s.stacks[p] += 500; s.loans[p] += 500; }
  s.round++; s.bets = {}; s.hands = {}; s.dealer = []; s.phase = 'bet'; s.wake = undefined; s.last = undefined;
};
const toDealer = (s: S, ctx: any) => {
  if (s.pids.some((p) => active(s, p) >= 0)) return;
  s.phase = 'dealer'; s.wake = ctx.now + 1100;
};
const settle = (s: S, ctx: any) => {
  const d = total(s.dealer).t, dbj = natural(s.dealer);
  for (const p of s.pids) {
    let lost = 0;
    for (const h of s.hands[p]) {
      const t = total(h.cards).t, bj = natural(h.cards) && s.hands[p].length === 1;
      if (t > 21) h.res = 'bust';
      else if (bj && !dbj) h.res = 'bj';
      else if (dbj && !bj) h.res = 'lose';
      else if (d > 21 || t > d) h.res = 'win';
      else h.res = t === d ? 'push' : 'lose';
      s.stacks[p] += h.res === 'bj' ? Math.floor(h.bet * 2.5) : h.res === 'win' ? h.bet * 2 : h.res === 'push' ? h.bet : 0;
      if (h.res === 'lose' || h.res === 'bust') lost++;
      if (h.res === 'bj') ctx.give(p, 2, 'Blackjack');
    }
    if (lost) ctx.drink(p, lost, 'Banken vann');
  }
  s.last = d > 21 ? `Banken spricker på ${d}` : dbj ? 'Banken har blackjack' : `Banken stannar på ${d}`;
  s.phase = 'result'; s.wake = ctx.now + 15000;
};

export const blackjack: Game<S> = {
  id: 'blackjack', name: 'Blackjack', min: 1, max: 12, cat: 'kort',
  blurb: 'Kom närmare 21 än banken. Alla spelar samtidigt.',
  rules: ['Alla satsar och får två kort. Ta kort, stanna, dubbla eller dela par.', 'Banken stannar på 17. Blackjack betalar 3 till 2.', 'Tar markerna slut lånar du 500 av banken. Lånet dras av i slutresultatet.'],
  drinkRules: ['Förlorad hand: 1 klunk', 'Blackjack: dela ut 2 klunkar'],
  options: [{ id: 'cash', label: 'Startpengar', choices: [[500, '500'], [1000, '1 000'], [2000, '2 000'], [5000, '5 000'], [10000, '10 000']], def: 1000 }, { id: 'rounds', label: 'Rundor', choices: [[5, '5'], [10, '10'], [20, '20']], def: 10 }],
  live: { rounds: (s, v) => { s.rounds = v; } },
  init(pids, o, ctx) {
    const s: S = { pids, phase: 'bet', shoe: [], stacks: fromPids(pids, () => +o.cash), loans: fromPids(pids, () => 0), bets: {}, hands: {}, dealer: [], round: 0, rounds: +o.rounds, lastBet: {} };
    newRound(s, ctx.rng);
    return s;
  },
  view(s) {
    const { shoe, dealer, ...pub } = s;
    const hide = s.phase === 'play';
    return {
      ...pub, dealer: hide ? [dealer[0], '?'] : dealer, dealerTotal: dealer.length ? total(hide ? [dealer[0]] : dealer).t : null,
      active: fromPids(s.pids, (p) => active(s, p)),
      totals: fromPids(s.pids, (p) => (s.hands[p] ?? []).map((h) => total(h.cards))),
    };
  },
  waiting: (s) => (s.phase === 'bet' ? s.pids.filter((p) => !s.bets[p]) : s.phase === 'play' ? s.pids.filter((p) => active(s, p) >= 0) : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'result'); return this.tick!(s, ctx); }
    if (a.t === 'bet') {
      must(s.phase === 'bet' && !s.bets[pid]);
      must(isInt(a.n, 10, s.stacks[pid]), 'Ogiltig insats');
      s.bets[pid] = s.lastBet[pid] = a.n; s.stacks[pid] -= a.n;
      if (!s.pids.every((p) => s.bets[p])) return;
      for (const p of s.pids) s.hands[p] = [{ cards: [draw(s, ctx.rng), draw(s, ctx.rng)], bet: s.bets[p], done: false }];
      s.dealer = [draw(s, ctx.rng), draw(s, ctx.rng)];
      for (const p of s.pids) if (natural(s.hands[p][0].cards) || natural(s.dealer)) s.hands[p][0].done = true;
      s.phase = 'play'; toDealer(s, ctx); return;
    }
    must(s.phase === 'play');
    const i = active(s, pid); must(i >= 0, 'Du är klar');
    const h = s.hands[pid][i];
    if (a.t === 'hit') { h.cards.push(draw(s, ctx.rng)); if (total(h.cards).t >= 21) h.done = true; }
    else if (a.t === 'stand') h.done = true;
    else if (a.t === 'double') {
      must(h.cards.length === 2 && s.stacks[pid] >= h.bet, 'Du kan inte dubbla nu');
      s.stacks[pid] -= h.bet; h.bet *= 2; h.dbl = true; h.cards.push(draw(s, ctx.rng)); h.done = true;
    } else if (a.t === 'split') {
      must(s.hands[pid].length === 1 && h.cards.length === 2 && Math.min(rank(h.cards[0]) % 14 || 11, 10) === Math.min(rank(h.cards[1]) % 14 || 11, 10)
        && (rank(h.cards[0]) === 14) === (rank(h.cards[1]) === 14) && s.stacks[pid] >= h.bet, 'Du kan inte dela nu');
      s.stacks[pid] -= h.bet;
      s.hands[pid] = h.cards.map((c) => { const cards = [c, draw(s, ctx.rng)]; return { cards, bet: h.bet, done: total(cards).t === 21 }; });
    } else must(false);
    toDealer(s, ctx);
  },
  tick(s, ctx) {
    s.wake = undefined;
    if (s.phase === 'dealer') {
      const live = s.pids.some((p) => s.hands[p].some((h) => total(h.cards).t <= 21 && !(natural(h.cards) && s.hands[p].length === 1)));
      if (live && total(s.dealer).t < 17) { s.dealer.push(draw(s, ctx.rng)); s.wake = ctx.now + 1100; return; }
      settle(s, ctx);
    } else if (s.phase === 'result') {
      if (s.round >= s.rounds) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.stacks[p] - s.loans[p], 'marker'); return; }
      newRound(s, ctx.rng);
    }
  },
  bot(s, pid, ctx) {
    const lv = ctx.lv ?? 2;
    if (s.phase === 'bet' && lv === 3 && s.pids.length > 1) {
      // Jagar ikapp mot slutet, spelar försiktigt i ledning.
      const net = (p: string) => s.stacks[p] + (s.bets[p] ?? 0) - s.loans[p], gap = Math.max(...s.pids.filter((p) => p !== pid).map(net)) - net(pid), left = s.rounds - s.round + 1;
      return { t: 'bet', n: Math.max(10, Math.min(s.stacks[pid], left > 4 ? 50 : gap >= 0 ? Math.ceil((gap + 60) / Math.min(left, 2) / 10) * 10 : 20)) };
    }
    if (s.phase === 'bet') return { t: 'bet', n: Math.min(s.stacks[pid], 50) };
    const h = s.hands[pid][active(s, pid)], { t, soft } = total(h.cards), two = h.cards.length === 2 && s.stacks[pid] >= h.bet, r = rank(s.dealer[0]), up = r === 14 ? 11 : Math.min(r, 10);
    // Lätt: går på känsla och struntar i bankens kort.
    if (lv === 1) return { t: t < 13 + Math.floor(ctx.rng() * 5) ? 'hit' : 'stand' };
    if (lv === 3 && two && s.hands[pid].length === 1 && rank(h.cards[0]) === rank(h.cards[1])) {
      const x = rank(h.cards[0]);
      if (x === 14 || x === 8 || (x === 9 && up < 10 && up !== 7) || ([2, 3, 7].includes(x) && up <= 7) || (x === 6 && up <= 6)) return { t: 'split' };
    }
    if (two && !soft && (t === 11 || (lv === 3 && ((t === 10 && up <= 9) || (t === 9 && up >= 3 && up <= 6))))) return { t: 'double' };
    if (lv === 3) return { t: (soft ? t < 18 || (t === 18 && up >= 9) : t < 12 || (t === 12 && up <= 3) || (t < 17 && up >= 7)) ? 'hit' : 'stand' };
    return { t: (soft ? t < 18 : t < 12 || (t < 17 && up >= 7)) ? 'hit' : 'stand' };
  },
};
