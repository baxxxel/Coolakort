import { Base, Card, Game, after, deck52, fromPids, isInt, must, pick, rank, ranking, shuffle, sortCards } from '../types';

interface S extends Base {
  phase: 'ask' | 'over'; hands: Record<string, Card[]>; lake: Card[]; quads: Record<string, number[]>; turn: string; again: boolean;
  ask?: { from: string; to: string; r: number; got: number }; drew?: { pid: string; c: Card };
  /** Vem som visat att de har en valör, för bottarna. Allt detta är offentligt. */
  known: { pid: string; r: number }[];
}
const MANY: Record<number, string> = { 11: 'knektar', 12: 'damer', 13: 'kungar', 14: 'ess' };
export const plural = (r: number) => MANY[r] ?? (r === 2 ? 'tvåor' : `${['', '', '', 'tre', 'fyr', 'fem', 'sex', 'sju', 'ått', 'ni', 'ti'][r]}or`);

function quads(s: S, pid: string, ctx: any) {
  for (let r = 2; r <= 14; r++) if (s.hands[pid].filter((c) => rank(c) === r).length === 4) {
    s.hands[pid] = s.hands[pid].filter((c) => rank(c) !== r); s.quads[pid].push(r);
    s.known = s.known.filter((k) => k.r !== r);
    s.last = `${ctx.name(pid)} har alla ${plural(r)}!`;
    ctx.give(pid, 2, `Fyrtal i ${plural(r)}`);
  }
}
const refill = (s: S, pid: string) => { if (!s.hands[pid].length) s.hands[pid] = sortCards(s.lake.splice(-5)); };
function done(s: S) {
  if (Object.values(s.quads).flat().length < 13) return false;
  s.phase = 'over'; s.over = ranking(s.pids, (p) => s.quads[p].length, 'fyrtal'); return true;
}
/** Hittar nästa som kan fråga: har kort själv, eller kan fylla på ur sjön. */
function settle(s: S, from: string) {
  let p = from;
  for (let i = 0; i <= s.pids.length; i++) { refill(s, p); if (s.hands[p].length) { s.turn = p; break; } p = after(s.pids, p); }
  // Alla andra tomma: de fyller på så att det finns någon att fråga.
  if (s.pids.every((x) => x === s.turn || !s.hands[x].length)) for (const x of s.pids) refill(s, x);
}

export const sjon: Game<S> = {
  id: 'sjon', name: 'Finns i sjön', min: 2, max: 8, cat: 'kort',
  blurb: 'Fråga de andra efter kort och samla fyrtal.',
  rules: ['Välj en valör du har på handen och fråga en spelare. Har spelaren några får du alla och frågar igen.', 'Annars finns de i sjön: du drar ett kort och turen går vidare.', 'Fyrtal läggs ner direkt. Flest fyrtal vinner.'],
  drinkRules: ['Lämnar ifrån dig kort: 1 klunk', 'Fyrtal: dela ut 2 klunkar'],
  options: [{ id: 'again', label: 'Drar du kortet du frågade efter', choices: [['no', 'Turen går vidare'], ['yes', 'Fråga igen']], def: 'no' }],
  live: { again: (s, v) => { s.again = v === 'yes'; } },
  init(pids, o, ctx) {
    const d = shuffle(deck52(), ctx.rng), n = pids.length < 4 ? 7 : 5;
    const s: S = { pids, phase: 'ask', hands: fromPids(pids, () => sortCards(d.splice(0, n))), lake: d, quads: fromPids(pids, () => []), turn: pick(pids, ctx.rng), again: o.again === 'yes', known: [] };
    for (const p of pids) quads(s, p, ctx);
    settle(s, s.turn);
    return s;
  },
  view(s, pid) {
    const { hands, lake, known, drew, ...pub } = s;
    return { ...pub, hand: pid ? hands[pid] ?? null : null, lakeLeft: lake.length, counts: fromPids(s.pids, (p) => hands[p].length), drew: drew && drew.pid === pid ? drew.c : null };
  },
  waiting: (s) => (s.phase === 'ask' ? [s.turn] : []),
  act(s, pid, a, ctx) {
    must(a.t === 'ask' && s.phase === 'ask'); must(s.turn === pid, 'Vänta på din tur');
    must(isInt(a.r, 2, 14) && s.hands[pid].some((c) => rank(c) === a.r), 'Du måste själv ha valören du frågar efter');
    must(a.to !== pid && s.pids.includes(a.to) && s.hands[a.to].length, 'Välj någon som har kort');
    const got = s.hands[a.to].filter((c) => rank(c) === a.r);
    s.ask = { from: pid, to: a.to, r: a.r, got: got.length }; s.last = undefined; s.drew = undefined;
    s.known = s.known.filter((k) => !(k.r === a.r && (k.pid === a.to || k.pid === pid))); s.known.push({ pid, r: a.r });
    let next = pid;
    if (got.length) {
      s.hands[a.to] = s.hands[a.to].filter((c) => rank(c) !== a.r); s.hands[pid] = sortCards([...s.hands[pid], ...got]);
      ctx.drink(a.to, 1, `Lämnade ifrån sig ${plural(a.r)}`);
    } else {
      const c = s.lake.pop();
      if (c) { s.hands[pid] = sortCards([...s.hands[pid], c]); s.drew = { pid, c }; }
      if (!(s.again && c && rank(c) === a.r)) next = after(s.pids, pid);
    }
    quads(s, pid, ctx);
    if (!done(s)) settle(s, next);
  },
  bot(s, pid, ctx) {
    const mine = [...new Set(s.hands[pid].map(rank))], open = s.pids.filter((p) => p !== pid && s.hands[p].length);
    const lv = ctx.lv ?? 2, n = (r: number) => s.hands[pid].filter((c) => rank(c) === r).length;
    const k = s.known.filter((x) => mine.includes(x.r) && open.includes(x.pid));
    if (k.length && ctx.rng() < [0.15, 0.7, 1][lv - 1]) { const x = lv === 3 ? k.sort((a, b) => n(b.r) - n(a.r))[0] : pick(k, ctx.rng); return { t: 'ask', to: x.pid, r: x.r }; }
    if (lv === 3) return { t: 'ask', to: [...open].sort((a, b) => s.hands[b].length - s.hands[a].length)[0], r: pick(mine.filter((r) => n(r) === Math.max(...mine.map(n))), ctx.rng) };
    return { t: 'ask', to: pick(open, ctx.rng), r: pick(mine, ctx.rng) };
  },
};
