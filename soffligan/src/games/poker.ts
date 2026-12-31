import { Base, Card, Game, after, deck52, fromPids, isInt, must, rank, ranking, shuffle, suit } from '../types';

interface S extends Base {
  phase: 'play' | 'runout' | 'handEnd' | 'over'; stacks: Record<string, number>; live: string[]; folded: string[]; hole: Record<string, Card[]>;
  board: Card[]; deck: Card[]; bets: Record<string, number>; put: Record<string, number>; button: string; turn: string;
  cur: number; minRaise: number; acted: string[]; locked: string[]; sb: number; bb: number; every: number; hand: number; maxHands: number;
  did: Record<string, string>; show: Record<string, { cards: Card[]; name: string }>; won: Record<string, number>; busted: string[];
}
const NAMES = ['Högt kort', 'Par', 'Två par', 'Triss', 'Stege', 'Färg', 'Kåk', 'Fyrtal', 'Färgstege'];
/** Bästa femkortshanden av upp till sju kort, som jämförbar lista. */
export function evaluate(cs: Card[]): number[] {
  const straight = (rs: number[]) => {
    const set = new Set(rs); if (set.has(14)) set.add(1);
    for (let h = 14; h >= 5; h--) if ([0, 1, 2, 3, 4].every((k) => set.has(h - k))) return h;
    return 0;
  };
  const ranks = cs.map(rank).sort((a, b) => b - a);
  const fl = ['S', 'H', 'R', 'K'].map((s) => cs.filter((c) => suit(c) === s).map(rank).sort((a, b) => b - a)).find((x) => x.length >= 5);
  if (fl && straight(fl)) return [8, straight(fl)];
  const cnt = new Map<number, number>(); ranks.forEach((r) => cnt.set(r, (cnt.get(r) ?? 0) + 1));
  const g = [...cnt].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const rest = (used: number[], n: number) => ranks.filter((r) => !used.includes(r)).slice(0, n);
  if (g[0][1] === 4) return [7, g[0][0], ...rest([g[0][0]], 1)];
  const pair2 = g.slice(1).filter((x) => x[1] >= 2).sort((a, b) => b[0] - a[0])[0];
  if (g[0][1] === 3 && pair2) return [6, g[0][0], pair2[0]];
  if (fl) return [5, ...fl.slice(0, 5)];
  if (straight(ranks)) return [4, straight(ranks)];
  if (g[0][1] === 3) return [3, g[0][0], ...rest([g[0][0]], 2)];
  if (g[0][1] === 2 && g[1]?.[1] === 2) return [2, g[0][0], g[1][0], ...rest([g[0][0], g[1][0]], 1)];
  if (g[0][1] === 2) return [1, g[0][0], ...rest([g[0][0]], 3)];
  return [0, ...ranks.slice(0, 5)];
}
export const cmp = (a: number[], b: number[]) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] ?? 0) - (b[i] ?? 0); if (d) return d; } return 0; };
const handName = (cs: Card[]) => { const e = evaluate(cs); return e[0] === 8 && e[1] === 14 ? 'Royal flush' : NAMES[e[0]]; };

const inHand = (s: S) => s.live.filter((p) => !s.folded.includes(p));
const canAct = (s: S) => inHand(s).filter((p) => s.stacks[p] > 0);
const pot = (s: S) => Object.values(s.put).reduce((a, b) => a + b, 0);
const pay = (s: S, p: string, n: number) => { n = Math.min(n, s.stacks[p]); s.stacks[p] -= n; s.bets[p] = (s.bets[p] ?? 0) + n; s.put[p] = (s.put[p] ?? 0) + n; return n; };
const needs = (s: S, p: string) => s.stacks[p] > 0 && !s.folded.includes(p) && (!s.acted.includes(p) || (s.bets[p] ?? 0) < s.cur);
const nextNeed = (s: S, from: string) => { for (let i = 1; i <= s.live.length; i++) { const p = after(s.live, from, i); if (needs(s, p)) return p; } return null; };

function deal(s: S, ctx: any) {
  s.live = s.pids.filter((p) => s.stacks[p] > 0);
  s.hand++;
  const lvl = Math.floor((s.hand - 1) / s.every); s.sb = 10 * 2 ** Math.min(lvl, 10); s.bb = s.sb * 2;
  let b = s.button; do b = after(s.pids, b); while (!s.live.includes(b)); s.button = b;
  s.deck = shuffle(deck52(), ctx.rng); s.board = []; s.folded = []; s.bets = {}; s.put = {}; s.acted = []; s.locked = []; s.did = {}; s.show = {}; s.won = {}; s.last = undefined;
  s.hole = fromPids(s.live, () => [s.deck.pop()!, s.deck.pop()!]);
  const sb = s.live.length === 2 ? b : after(s.live, b), bb = after(s.live, sb);
  pay(s, sb, s.sb); pay(s, bb, s.bb); s.did[sb] = 'Small blind'; s.did[bb] = 'Big blind';
  s.cur = s.bb; s.minRaise = s.bb; s.phase = 'play'; s.wake = undefined; s.turn = bb;
  advance(s, bb, ctx);
}
function advance(s: S, from: string, ctx: any) {
  if (inHand(s).length === 1) return finish(s, ctx);
  // Ensam kvar med marker och inget att syna: spela ut bordet.
  const can = canAct(s);
  const n = can.length === 1 && (s.bets[can[0]] ?? 0) >= s.cur ? null : nextNeed(s, from);
  if (n) { s.turn = n; return; }
  s.phase = 'runout'; s.wake = ctx.now + (can.length <= 1 ? 1700 : 700);
  // Ingen kan satsa mer: korten vänds upp på TV:n.
  if (can.length <= 1) for (const p of inHand(s)) s.show[p] = { cards: s.hole[p], name: s.stacks[p] ? 'Synar' : 'All in' };
}
function finish(s: S, ctx: any) {
  const alive = inHand(s), contested = alive.length > 1;
  const before = { ...s.put };
  if (contested) for (const p of alive) s.show[p] = { cards: s.hole[p], name: handName([...s.hole[p], ...s.board]) };
  const left = { ...s.put };
  for (;;) {
    const ins = Object.keys(left).filter((p) => left[p] > 0);
    if (!ins.length) break;
    const lvl = Math.min(...ins.map((p) => left[p]));
    ins.forEach((p) => (left[p] -= lvl));
    const amount = lvl * ins.length;
    // Obesvarad insats går tillbaka utan att räknas som vinst.
    let el = ins.filter((p) => alive.includes(p));
    if (ins.length === 1 && contested) { s.stacks[ins[0]] += amount; continue; }
    if (!el.length) el = alive;
    const best = contested ? el.map((p) => ({ p, e: evaluate([...s.hole[p], ...s.board]) })).reduce((w: any[], x) => (!w.length || cmp(x.e, w[0].e) > 0 ? [x] : cmp(x.e, w[0].e) === 0 ? [...w, x] : w), []).map((x) => x.p) : el;
    const order = s.live.map((_, i) => after(s.live, s.button, i + 1)).filter((p) => best.includes(p));
    const share = Math.floor(amount / order.length); let odd = amount - share * order.length;
    for (const p of order) { const w = share + (odd-- > 0 ? 1 : 0); s.stacks[p] += w; s.won[p] = (s.won[p] ?? 0) + w; }
  }
  const winners = Object.keys(s.won);
  s.last = winners.map((p) => `${ctx.name(p)} vinner ${s.won[p]}${s.show[p] ? ` med ${s.show[p].name.toLowerCase()}` : ''}`).join(', ');
  if (contested) {
    for (const p of alive) if (!winners.includes(p)) ctx.drink(p, 1, 'Förlorade visningen');
    if (winners.length === 1 && pot(s) >= s.bb * 10) ctx.give(winners[0], 1, 'Vann en stor pott');
  }
  for (const p of s.live) if (!s.stacks[p]) { s.busted.unshift(p); ctx.drink(p, 2, 'Slut på marker'); }
  s.put = before; s.phase = 'handEnd'; s.wake = ctx.now + (contested ? 14000 : 6000);
}

export const poker: Game<S> = {
  id: 'poker', name: 'Poker', min: 2, max: 10, cat: 'kort',
  blurb: 'Texas hold’em med dina kort på mobilen och bordet på TV:n.',
  rules: ['Texas hold’em utan gräns. Ni väljer hur många marker alla börjar med.', 'Small blind börjar på 10 och big blind på 20. De dubblas efter hand och flyttas ett steg per hand, liksom dealern.', 'Sist kvar vinner, eller den som har mest när händerna är slut.'],
  drinkRules: ['Förlorad visning: 1 klunk', 'Slut på marker: 2 klunkar', 'Stor pott: dela ut 1 klunk'],
  options: [
    { id: 'cash', label: 'Startpengar', choices: [[500, '500'], [1000, '1 000'], [2000, '2 000'], [5000, '5 000'], [10000, '10 000']], def: 1000 },
    { id: 'hands', label: 'Längd', choices: [[10, '10 händer'], [20, '20 händer'], [999, 'Tills en är kvar']], def: 20 },
    { id: 'every', label: 'Dubbla blinds', choices: [[5, 'Var 5:e hand'], [8, 'Var 8:e hand'], [999, 'Aldrig']], def: 8 },
  ],
  live: { hands: (s, v) => { s.maxHands = v; } },
  init(pids, o, ctx) {
    const s = { pids, stacks: fromPids(pids, () => +o.cash), button: pids[Math.floor(ctx.rng() * pids.length)], hand: 0, maxHands: +o.hands, every: +o.every, busted: [] } as unknown as S;
    deal(s, ctx);
    return s;
  },
  view(s, pid) {
    const { deck, hole, ...pub } = s;
    const mine = pid ? hole[pid] : null, toCall = pid ? Math.min(s.cur - (s.bets[pid] ?? 0), s.stacks[pid] ?? 0) : 0;
    const max = pid ? (s.bets[pid] ?? 0) + (s.stacks[pid] ?? 0) : 0;
    return {
      ...pub, pot: pot(s), hole: mine ?? null, made: mine && s.board.length ? handName([...mine, ...s.board]) : null, toCall,
      raise: pid && !s.locked.includes(pid) && max > s.cur && canAct(s).length > 1 ? { min: Math.min(s.cur + s.minRaise, max), max } : null,
    };
  },
  waiting: (s) => (s.phase === 'play' ? [s.turn] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'handEnd'); return this.tick!(s, ctx); }
    must(s.phase === 'play' && s.turn === pid, 'Vänta på din tur');
    const mine = s.bets[pid] ?? 0;
    if (a.t === 'fold') { s.folded.push(pid); s.did[pid] = 'Lägger sig'; }
    else if (a.t === 'call') {
      const n = pay(s, pid, s.cur - mine);
      s.did[pid] = !s.stacks[pid] ? 'All in' : n ? `Synar ${n}` : 'Passar';
    } else if (a.t === 'raise') {
      const max = mine + s.stacks[pid];
      must(!s.locked.includes(pid), 'Du kan bara syna eller lägga dig');
      must(isInt(a.to, Math.min(s.cur + s.minRaise, max), max) && a.to > s.cur, 'Ogiltig höjning');
      const by = a.to - s.cur, full = by >= s.minRaise, first = s.cur === 0;
      pay(s, pid, a.to - mine);
      if (full) { s.minRaise = by; s.acted = []; s.locked = []; }
      // En för liten all in öppnar inte för nya höjningar av dem som redan agerat.
      else s.locked = [...new Set([...s.locked, ...s.acted])];
      s.cur = a.to;
      s.did[pid] = !s.stacks[pid] ? 'All in' : first ? `Satsar ${a.to}` : `Höjer till ${a.to}`;
    } else must(false);
    if (!s.acted.includes(pid)) s.acted.push(pid);
    advance(s, pid, ctx);
  },
  tick(s, ctx) {
    s.wake = undefined;
    if (s.phase === 'runout') {
      if (s.board.length === 5) return finish(s, ctx);
      s.deck.pop(); // bränn
      for (let i = s.board.length ? 1 : 3; i; i--) s.board.push(s.deck.pop()!);
      s.bets = {}; s.cur = 0; s.minRaise = s.bb; s.acted = []; s.locked = [];
      for (const p of Object.keys(s.did)) if (!s.folded.includes(p) && s.did[p] !== 'All in') delete s.did[p];
      if (canAct(s).length <= 1) { s.wake = ctx.now + 1700; return; }
      s.phase = 'play'; advance(s, s.button, ctx);
    } else if (s.phase === 'handEnd') {
      const left = s.pids.filter((p) => s.stacks[p] > 0);
      if (left.length === 1 || s.hand >= s.maxHands) {
        s.phase = 'over'; s.over = ranking(s.pids, (p) => s.stacks[p], 'marker');
        s.over.rows.sort((a, b) => s.stacks[b.pid] - s.stacks[a.pid] || s.busted.indexOf(a.pid) - s.busted.indexOf(b.pid));
        return;
      }
      deal(s, ctx);
    }
  },
  bot(s, pid, ctx) {
    const lv = ctx.lv ?? 2;
    if (lv === 3) return sharp(s, pid, ctx.rng);
    const [a, b] = s.hole[pid], e = evaluate([...s.hole[pid], ...s.board]);
    const be = s.board.length ? evaluate(s.board)[0] : 0;
    let str = s.board.length ? (e[0] - be) * 0.35 + (e[0] >= 1 && e[0] > be ? 0.2 : 0) + e[1] / 60
      : (rank(a) + rank(b)) / 34 + (rank(a) === rank(b) ? 0.4 : 0) + (suit(a) === suit(b) ? 0.06 : 0) - 0.15;
    str += (ctx.rng() - 0.5) * (lv === 1 ? 0.6 : 0.25);
    const call = Math.min(s.cur - (s.bets[pid] ?? 0), s.stacks[pid]), max = (s.bets[pid] ?? 0) + s.stacks[pid], odds = call / (pot(s) + call || 1);
    // Lätt: synar nästan allt och höjer sällan.
    if (lv === 1 && ctx.rng() < 0.9) return { t: !call || str > 0.05 + odds * 0.3 ? 'call' : 'fold' };
    if (str > 0.75 && !s.locked.includes(pid) && max > s.cur && ctx.rng() < 0.5) {
      const min = Math.min(s.cur + s.minRaise, max);
      return { t: 'raise', to: Math.min(max, Math.max(min, s.cur + Math.round(pot(s) * 0.6))) };
    }
    return call === 0 || str > 0.25 + odds * 0.7 ? { t: 'call' } : { t: 'fold' };
  },
};
/** Räknar ut vinstchansen mot slumpade händer och jämför med vad det kostar att syna. */
function sharp(s: S, pid: string, rng: () => number) {
  const foes = inHand(s).length - 1, known = [...s.hole[pid], ...s.board], rest = deck52().filter((c) => !known.includes(c));
  const mine = s.bets[pid] ?? 0, call = Math.min(s.cur - mine, s.stacks[pid]), max = mine + s.stacks[pid], P = pot(s), N = Math.round(300 / (foes + 1)) + 30;
  let win = 0;
  for (let t = 0; t < N; t++) {
    const d: Card[] = [], left = [...rest]; for (let i = foes * 2 + 5 - s.board.length; i; i--) d.push(left.splice(Math.floor(rng() * left.length), 1)[0]);
    const board = [...s.board, ...d.splice(foes * 2)], me = evaluate([...s.hole[pid], ...board]); let tie = 1, lost = false;
    for (let f = 0; f < foes && !lost; f++) { const c = cmp(evaluate([d[f * 2], d[f * 2 + 1], ...board]), me); if (c > 0) lost = true; else if (c === 0) tie++; }
    if (!lost) win += 1 / tie;
  }
  // Den som satsar har oftast något, så stora satsningar kräver mer.
  const eq = win / N, odds = call / (P + call || 1), fear = call > s.bb ? Math.min(0.13, (call / (P || 1)) * 0.12) : 0, fair = 1 / (foes + 1);
  const can = !s.locked.includes(pid) && max > s.cur, min = Math.min(s.cur + s.minRaise, max);
  const strong = eq - fear > Math.max(0.55 - 0.03 * foes, fair * 1.45), bluff = !call && foes <= 2 && s.board.length >= 3 && rng() < 0.12;
  if (can && ((strong && rng() < 0.8) || bluff)) return { t: 'raise', to: Math.min(max, Math.max(min, s.cur + Math.round(P * (eq > 0.75 ? 0.8 : 0.55)))) };
  return call === 0 || eq - fear > odds + 0.02 ? { t: 'call' } : { t: 'fold' };
}
