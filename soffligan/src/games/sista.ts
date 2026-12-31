import { Base, Game, after, fromPids, must, pick, ranking, shuffle } from '../types';

export interface C { id: number; c: 'r' | 'g' | 'b' | 'y' | 'w'; v: string }
interface S extends Base {
  phase: 'play' | 'roundEnd' | 'over'; hands: Record<string, C[]>; draw: C[]; discard: C[]; color: string; dir: 1 | -1; turn: string;
  drawn: number | null; pending: number; stack: boolean; vuln: string | null; safe: string | null; scores: Record<string, number>; round: number; rounds: number; starter: string; out?: string;
}
const COLORS = ['r', 'g', 'b', 'y'] as const;
function deck(): C[] {
  const d: Omit<C, 'id'>[] = [];
  for (const c of COLORS) {
    d.push({ c, v: '0' });
    for (const v of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'rev', '+2']) d.push({ c, v }, { c, v });
  }
  for (let i = 0; i < 4; i++) d.push({ c: 'w', v: 'wild' }, { c: 'w', v: '+4' });
  return d.map((x, id) => ({ ...x, id }));
}
const top = (s: S) => s.discard[s.discard.length - 1];
export const value = (c: C) => (c.c === 'w' ? 50 : /^\d$/.test(c.v) ? +c.v : 20);
const playable = (s: S, c: C) =>
  s.pending ? c.v === top(s).v : c.c === 'w' || c.c === s.color || c.v === top(s).v;
function take(s: S, pid: string, n: number, rng: () => number) {
  const got: C[] = [];
  while (n--) {
    if (!s.draw.length) { const t = s.discard.pop()!; s.draw = shuffle(s.discard, rng); s.discard = [t]; }
    if (!s.draw.length) break;
    got.push(s.draw.pop()!);
  }
  s.hands[pid].push(...got);
  s.hands[pid].sort((a, b) => 'rygbw'.indexOf(a.c) - 'rygbw'.indexOf(b.c) || a.v.localeCompare(b.v));
  return got;
}
function deal(s: S, rng: () => number) {
  s.draw = shuffle(deck(), rng); s.hands = fromPids(s.pids, () => []); s.discard = [];
  for (const p of s.pids) take(s, p, 7, rng);
  const i = s.draw.findIndex((c) => /^\d$/.test(c.v)); s.discard = s.draw.splice(i, 1);
  Object.assign(s, { color: top(s).c, dir: 1, turn: s.starter, drawn: null, pending: 0, vuln: null, safe: null, phase: 'play', wake: undefined, last: undefined, out: undefined });
}
const step = (s: S, from: string, n = 1) => after(s.pids, from, s.dir * n);

export const sista: Game<S> = {
  id: 'sista', name: 'Uno', min: 2, max: 12, cat: 'kort',
  blurb: 'Matcha färg eller siffra och bli av med alla kort.',
  rules: ['Lägg ett kort med samma färg eller tecken som översta kortet, eller ta ett nytt.', 'Tryck på Uno när du har ett kort kvar. Glömmer du kan någon sätta dit dig, och då tar du upp 2.', 'Vinnaren får poäng för korten de andra har kvar.'],
  drinkRules: ['Ta upp 2: 1 klunk. Ta upp 4: 2 klunkar', 'Blev satt dit: 2 klunkar', 'Vann rundan: dela ut 2. Flest poäng kvar på handen: 2 klunkar'],
  options: [
    { id: 'rounds', label: 'Rundor', choices: [[1, '1'], [3, '3'], [5, '5']], def: 1 },
    { id: 'stack', label: 'Stapla plus-kort', choices: [['no', 'Nej'], ['yes', 'Ja']], def: 'no' },
  ],
  live: { rounds: (s, v) => { s.rounds = v; }, stack: (s, v) => { s.stack = v === 'yes'; } },
  init(pids, o, ctx) {
    const s = { pids, scores: fromPids(pids, () => 0), round: 1, rounds: +o.rounds, stack: o.stack === 'yes', starter: pick(pids, ctx.rng) } as unknown as S;
    deal(s, ctx.rng);
    return s;
  },
  view(s, pid) {
    const { draw, hands, discard, drawn, ...pub } = s;
    const mine = pid ? hands[pid] : null, my = s.phase === 'play' && s.turn === pid;
    return {
      ...pub, top: top(s), under: discard.slice(-4, -1), deckLeft: draw.length, counts: fromPids(s.pids, (p) => hands[p].length),
      hand: mine ?? null, drawn: my ? drawn : null, reveal: s.phase !== 'play' ? hands : null,
      playable: my ? mine!.filter((c) => (drawn === null || c.id === drawn) && playable(s, c)).map((c) => c.id) : [],
    };
  },
  waiting: (s) => (s.phase === 'play' ? [s.turn] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'roundEnd'); return this.tick!(s, ctx); }
    must(s.phase === 'play');
    if (a.t === 'uno') {
      if (s.vuln === pid) { s.vuln = null; s.last = `${ctx.name(pid)}: Uno!`; }
      else { must(s.hands[pid].length === 2 && s.turn === pid, 'Bara när du har ett kort kvar'); s.safe = pid; }
      return;
    }
    if (a.t === 'catch') {
      must(s.vuln && s.vuln !== pid, 'För sent');
      const v = s.vuln; s.vuln = null; take(s, v, 2, ctx.rng);
      s.last = `${ctx.name(pid)} satte dit ${ctx.name(v)}`; ctx.drink(v, 2, 'Glömde säga Uno');
      return;
    }
    must(s.turn === pid, 'Vänta på din tur');
    if (a.t === 'draw') {
      must(s.drawn === null, 'Du har redan tagit ett kort');
      s.vuln = null; s.safe = null;
      if (s.pending) {
        const n = s.pending; s.pending = 0; take(s, pid, n, ctx.rng);
        s.last = `${ctx.name(pid)} tar upp ${n}`; ctx.drink(pid, Math.ceil(n / 2), `Tog upp ${n} kort`);
        s.turn = step(s, pid); return;
      }
      const [c] = take(s, pid, 1, ctx.rng);
      s.last = `${ctx.name(pid)} tar ett kort`;
      if (c && playable(s, c)) s.drawn = c.id; else s.turn = step(s, pid);
      return;
    }
    if (a.t === 'pass') { must(s.drawn !== null, 'Ta ett kort först'); s.drawn = null; s.turn = step(s, pid); return; }
    must(a.t === 'play');
    const c = s.hands[pid].find((x) => x.id === a.id); must(c);
    must((s.drawn === null || s.drawn === c.id) && playable(s, c), 'Kortet passar inte');
    if (c.c === 'w') must((COLORS as readonly string[]).includes(a.color), 'Välj färg');
    s.vuln = null;
    s.hands[pid] = s.hands[pid].filter((x) => x !== c); s.discard.push(c); s.drawn = null; s.last = undefined;
    s.color = c.c === 'w' ? a.color : c.c;
    if (s.hands[pid].length === 1) {
      if (s.safe === pid) s.last = `${ctx.name(pid)}: Uno!`; else s.vuln = pid;
    }
    s.safe = null;
    const plus = c.v === '+2' ? 2 : c.v === '+4' ? 4 : 0, over = !s.hands[pid].length;
    let next = 1;
    if (c.v === 'rev') { s.dir = -s.dir as 1 | -1; if (s.pids.length === 2) next = 2; }
    if (c.v === 'skip') { next = 2; s.last = `${ctx.name(step(s, pid))} står över`; }
    if (plus) {
      const v = step(s, pid);
      if (s.stack && !over) s.pending += plus;
      else {
        const n = plus + s.pending; s.pending = 0;
        take(s, v, n, ctx.rng); s.last = `${ctx.name(v)} tar upp ${n}`; ctx.drink(v, Math.ceil(n / 2), `Tog upp ${n} kort`); next = 2;
      }
    }
    if (!over) { s.turn = step(s, pid, next); return; }
    const pts = fromPids(s.pids, (p) => s.hands[p].reduce((x, y) => x + value(y), 0));
    s.scores[pid] += Object.values(pts).reduce((x, y) => x + y, 0);
    s.out = pid; s.last = `${ctx.name(pid)} blev av med alla kort`;
    ctx.give(pid, 2, 'Vann rundan');
    const worst = s.pids.reduce((x, y) => (pts[y] > pts[x] ? y : x));
    if (worst !== pid) ctx.drink(worst, 2, 'Mest kvar på handen');
    if (s.round >= s.rounds) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p]); if (s.rounds === 1) s.over.winners = [pid]; return; }
    s.phase = 'roundEnd'; s.wake = ctx.now + 18000;
  },
  tick(s, ctx) { s.round++; s.starter = after(s.pids, s.starter); deal(s, ctx.rng); },
  bot(s, pid, ctx) {
    const lv = ctx.lv ?? 2, mine = s.hands[pid];
    if (lv === 3 && s.vuln && s.vuln !== pid && ctx.rng() < 0.6) return { t: 'catch' };
    const ok = mine.filter((c) => (s.drawn === null || c.id === s.drawn) && playable(s, c));
    if (!ok.length) return { t: s.drawn === null ? 'draw' : 'pass' };
    if (mine.length === 2 && s.safe !== pid && ctx.rng() < [0.4, 0.85, 1][lv - 1]) return { t: 'uno' };
    if (lv === 1) return { t: 'play', id: pick(ok, ctx.rng).id, color: pick([...COLORS], ctx.rng) };
    const many = (x: string) => mine.filter((h) => h.c === x).length, col = [...COLORS].sort((a, b) => many(b) - many(a))[0];
    if (lv === 2) return { t: 'play', id: ok.sort((a, b) => +(a.c === 'w') - +(b.c === 'w') || value(b) - value(a))[0].id, color: col };
    if (ok.length === 1 && ok[0].c !== 'w') return { t: 'play', id: ok[0].id };
    // Svår: provspelar varje val mot slumpade händer. Tittar aldrig på andras kort.
    const opts = ok.filter((c, i) => ok.findIndex((x) => x.c === c.c && x.v === c.v) === i).flatMap((c) => (c.c === 'w' ? [...COLORS].filter((x) => many(x) || x === col).map((color) => ({ id: c.id, color })) : [{ id: c.id, color: c.c }]));
    const mute = { ...ctx, lv: 2 as const, name: () => '', drink() {}, give() {} }, tries = Math.max(4, Math.round(160 / opts.length / Math.sqrt(s.pids.length))), pts = opts.map(() => 0);
    const others = s.pids.filter((p) => p !== pid), hidden = [...s.draw, ...others.flatMap((p) => s.hands[p])];
    for (let t = 0; t < tries; t++) {
      const d = shuffle([...hidden], ctx.rng);
      opts.forEach((o, i) => {
        let at = 0; const g: S = { ...s, over: undefined, scores: { ...s.scores }, discard: [...s.discard], hands: { [pid]: [...mine] }, draw: [] };
        for (const p of others) g.hands[p] = d.slice(at, (at += s.hands[p].length));
        g.draw = d.slice(at);
        sista.act(g, pid, { t: 'play', ...o }, mute);
        for (let k = 0; g.phase === 'play' && k < 150; k++) sista.act(g, g.turn, sista.bot(g, g.turn, mute), mute);
        pts[i] += g.out === pid ? 1 : 0;
      });
    }
    const o = opts[pts.indexOf(Math.max(...pts))];
    return { t: 'play', ...o };
  },
};
