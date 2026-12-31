import { Base, Game, Rng, after, fromPids, must, pick, shuffle } from '../types';

/** n = tal, +2 till +10 och x2 = bonus, frys/tre/chans = händelsekort */
export type F = { id: number; k: 'n' | 'b' | 'frys' | 'tre' | 'chans'; v: number };
interface Row { nums: F[]; mods: F[]; chans: boolean; st: 'in' | 'stay' | 'frys' | 'bust' }
interface S extends Base {
  phase: 'turn' | 'draw' | 'target' | 'roundEnd' | 'over'; deck: F[]; out: F[]; rows: Record<string, Row>; turn: string; starter: string; round: number; goal: number;
  /** Kort som ska dras, ett i taget. first: första given. */
  todo: { pid: string; n: number; first?: boolean }[]; held: { pid: string; c: F }[]; ask: { pid: string; k: 'frys' | 'tre' | 'chans' } | null; lastCard: { pid: string; c: F; bust: boolean } | null;
  scores: Record<string, number>; gain: Record<string, number>; seven: string | null;
}
function deck(packs: number): F[] {
  const d: Omit<F, 'id'>[] = [{ k: 'n', v: 0 }]; for (let v = 1; v <= 12; v++) for (let i = 0; i < v; i++) d.push({ k: 'n', v });
  for (const v of [2, 4, 6, 8, 10, 0]) d.push({ k: 'b', v }); for (const k of ['frys', 'tre', 'chans'] as const) for (let i = 0; i < 3; i++) d.push({ k, v: 0 });
  return Array.from({ length: packs }, () => d).flat().map((x, id) => ({ ...x, id }));
}
const alive = (s: S) => s.pids.filter((p) => s.rows[p].st === 'in');
export const worth = (r: Row, seven = false) => (r.st === 'bust' ? 0 : r.nums.reduce((a, c) => a + c.v, 0) * (r.mods.some((m) => !m.v) ? 2 : 1) + r.mods.reduce((a, c) => a + c.v, 0) + (seven ? 15 : 0));
const draw = (s: S, rng: Rng) => { if (!s.deck.length) { s.deck = shuffle(s.out, rng); s.out = []; } return s.deck.pop()!; };
const PACE = 1100;
function deal(s: S, ctx: any) {
  for (const r of Object.values(s.rows ?? {})) s.out.push(...r.nums, ...r.mods); s.rows = fromPids(s.pids, () => ({ nums: [], mods: [], chans: false, st: 'in' as const }));
  s.todo = s.pids.map((_, i) => ({ pid: after(s.pids, s.starter, i), n: 1, first: true })); s.held = []; s.ask = null; s.seven = null; s.gain = {}; s.lastCard = null; s.last = undefined; s.turn = s.starter; s.phase = 'draw'; s.wake = ctx.now + PACE;
}
function endRound(s: S, ctx: any) {
  s.held.forEach((h) => s.out.push(h.c)); s.held = []; s.todo = []; s.ask = null;
  s.gain = fromPids(s.pids, (p) => worth(s.rows[p], s.seven === p)); for (const p of s.pids) s.scores[p] += s.gain[p];
  const top = Math.max(...s.pids.map((p) => s.scores[p])), w = s.pids.filter((p) => s.scores[p] === top);
  if (top >= s.goal && w.length === 1) { s.phase = 'over'; s.wake = undefined; s.over = { winners: w, rows: [...s.pids].sort((a, b) => s.scores[b] - s.scores[a]).map((pid) => ({ pid, score: `${s.scores[pid]} p` })) }; return; }
  s.phase = 'roundEnd'; s.wake = ctx.now + 20000;
}
/** Vad händer härnäst: fler kort att dra, ett händelsekort att dela ut, eller nästa persons tur. */
function flow(s: S, ctx: any) {
  if (s.seven || !alive(s).length) return endRound(s, ctx);
  if (s.ask) { s.phase = 'target'; s.wake = undefined; return; }
  while (s.todo.length && (s.todo[0].n < 1 || s.rows[s.todo[0].pid].st !== 'in')) s.todo.shift();
  // Händelsekort som drogs under tre på raken delas ut när de tre är klara.
  const h = s.held[0]; if (h && !s.todo.some((t) => t.pid === h.pid && !t.first)) { s.held.shift(); if (s.rows[h.pid].st === 'in') give(s, h.pid, h.c, ctx); else s.out.push(h.c); return flow(s, ctx); }
  if (s.todo.length) { s.phase = 'draw'; s.wake = ctx.now + PACE; return; }
  if (s.rows[s.turn].st !== 'in') while (s.rows[s.turn].st !== 'in') s.turn = after(s.pids, s.turn);
  s.phase = 'turn'; s.wake = undefined;
}
function give(s: S, pid: string, c: F, ctx: any) {
  s.out.push(c); const k = c.k as 'frys' | 'tre' | 'chans';
  if (k === 'chans') { if (!s.rows[pid].chans) { s.rows[pid].chans = true; s.last = `${ctx.name(pid)} får en extra chans`; return; } if (!alive(s).some((p) => !s.rows[p].chans)) return; s.ask = { pid, k }; return; }
  if (alive(s).length === 1) return hit(s, pid, pid, k, ctx);
  s.ask = { pid, k };
}
function hit(s: S, from: string, to: string, k: 'frys' | 'tre' | 'chans', ctx: any) {
  const self = from === to;
  if (k === 'chans') { s.rows[to].chans = true; s.last = `${ctx.name(to)} får en extra chans`; return; }
  if (k === 'frys') { s.rows[to].st = 'frys'; s.last = self ? `${ctx.name(to)} fryser` : `${ctx.name(from)} fryser ${ctx.name(to)}`; if (!self) ctx.drink(to, 1, 'Blev fryst'); return; }
  s.todo.unshift({ pid: to, n: 3 }); s.last = `${ctx.name(to)} måste ta tre kort`;
}

export const flip: Game<S> = {
  id: 'flip', name: 'Flip 7', min: 2, max: 16, cat: 'kort',
  blurb: 'Ta ett kort till eller stanna? Får du samma tal två gånger blir du av med rundans poäng.',
  rules: ['Kortleken har en 1:a, två 2:or, tre 3:or och så vidare upp till tolv 12:or, plus en nolla.', 'På din tur tar du ett kort till eller stannar. Stannar du sparas summan av dina kort.', 'Får du ett tal du redan har åker du ut och får 0 poäng i rundan.', 'Sju olika tal ger 15 extra poäng och avslutar rundan direkt.', 'Bonuskort: +2 till +10 läggs till, x2 dubblar talen.', 'Frys: välj någon som måste stanna. Tre på raken: välj någon som måste ta tre kort. Extra chans räddar dig från en dubblett.', 'Först till 200 poäng när rundan är slut vinner.'],
  drinkRules: ['Åker ut: 1 klunk', 'Blir fryst av någon annan: 1 klunk', 'Sju olika: dela ut 3 klunkar'],
  options: [{ id: 'goal', label: 'Först till', choices: [[100, '100'], [150, '150'], [200, '200']], def: 200 }],
  live: { goal: (s, v) => { s.goal = v; } },
  init(pids, o, ctx) { const s = { pids, deck: shuffle(deck(pids.length > 8 ? 2 : 1), ctx.rng), out: [], round: 1, goal: +o.goal, starter: pick(pids, ctx.rng), scores: fromPids(pids, () => 0) } as unknown as S; deal(s, ctx); return s; },
  view(s, pid) {
    const { deck: d, out, todo, held, ...pub } = s; void pid;
    return { ...pub, deckLeft: d.length, held: held.map((h) => ({ pid: h.pid, k: h.c.k })), next: todo[0] ?? null, sum: fromPids(s.pids, (p) => worth(s.rows[p], s.seven === p)) };
  },
  waiting: (s) => (s.phase === 'turn' ? [s.turn] : s.phase === 'target' ? [s.ask!.pid] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'roundEnd'); return this.tick!(s, ctx); }
    if (a.t === 'pick') {
      must(s.phase === 'target' && s.ask!.pid === pid, 'Vänta på din tur'); must(alive(s).includes(a.p) && (s.ask!.k !== 'chans' || !s.rows[a.p].chans), 'Välj någon som är kvar i rundan');
      const k = s.ask!.k; s.ask = null; hit(s, pid, a.p, k, ctx); return flow(s, ctx);
    }
    must(s.phase === 'turn' && s.turn === pid, 'Vänta på din tur'); s.last = undefined;
    if (a.t === 'stay') { s.rows[pid].st = 'stay'; s.last = `${ctx.name(pid)} stannar på ${worth(s.rows[pid])}`; if (alive(s).length) s.turn = after(s.pids, pid); return flow(s, ctx); }
    must(a.t === 'hit'); s.todo.push({ pid, n: 1 }); s.turn = after(s.pids, pid); s.phase = 'draw'; s.wake = ctx.now + 350;
  },
  tick(s, ctx) {
    if (s.phase === 'roundEnd') { s.round++; s.starter = after(s.pids, s.starter); return deal(s, ctx); }
    if (s.phase !== 'draw') return;
    const t = s.todo[0], c = draw(s, ctx.rng), r = s.rows[t.pid], three = !t.first && t.n + r.nums.length > 0 && s.todo[0].n > 1; t.n--; s.lastCard = { pid: t.pid, c, bust: false };
    if (c.k === 'n') {
      if (r.nums.some((x) => x.v === c.v)) {
        if (r.chans) { r.chans = false; s.out.push(c); s.last = `${ctx.name(t.pid)} räddas av sin extra chans`; }
        else { r.nums.push(c); r.st = 'bust'; s.lastCard.bust = true; s.last = `${ctx.name(t.pid)} fick en till ${c.v}:a och åker ut`; ctx.drink(t.pid, 1, 'Åkte ut'); }
      } else { r.nums.push(c); if (r.nums.length === 7) { s.seven = t.pid; s.last = `${ctx.name(t.pid)} har sju olika!`; ctx.give(t.pid, 3, 'Sju olika'); } }
    } else if (c.k === 'b') r.mods.push(c);
    else if (c.k !== 'chans' && (three || t.n > 0)) s.held.push({ pid: t.pid, c });
    else give(s, t.pid, c, ctx);
    flow(s, ctx);
  },
  bot(s, pid, ctx) {
    const lv = ctx.lv ?? 2, others = alive(s).filter((p) => p !== pid);
    if (s.phase === 'target') {
      const k = s.ask!.k, ok = alive(s).filter((p) => k !== 'chans' || !s.rows[p].chans); if (lv === 1) return { t: 'pick', p: pick(ok, ctx.rng) };
      if (k === 'chans') return { t: 'pick', p: [...ok].sort((a, b) => s.scores[a] - s.scores[b])[0] };
      if (k === 'tre' && s.rows[pid].nums.length < 2 && lv === 3) return { t: 'pick', p: pid };
      return { t: 'pick', p: [...others].sort((a, b) => (k === 'tre' ? s.rows[b].nums.length - s.rows[a].nums.length : s.scores[b] + worth(s.rows[b]) - s.scores[a] - worth(s.rows[a])))[0] ?? pid };
    }
    const r = s.rows[pid], now = worth(r); if (r.chans || r.nums.length < 2) return { t: 'hit' };
    if (lv === 1) return { t: now < 12 + ctx.rng() * 22 ? 'hit' : 'stay' };
    // Räknar på hela leken, svår räknar dessutom bort kort som ligger framme.
    const seen = lv === 3 ? [...s.out, ...Object.values(s.rows).flatMap((x) => [...x.nums, ...x.mods])] : r.nums, d = deck(s.pids.length > 8 ? 2 : 1), left = d.filter((c) => !seen.some((x) => x.id === c.id)), bad = left.filter((c) => c.k === 'n' && r.nums.some((x) => x.v === c.v)).length / (left.length || 1);
    const gain = left.filter((c) => c.k === 'n' && !r.nums.some((x) => x.v === c.v)).reduce((a, c) => a + c.v * (r.mods.some((m) => !m.v) ? 2 : 1) + (r.nums.length === 6 ? 15 : 0), 0) / (left.length || 1);
    return { t: gain > bad * now ? 'hit' : 'stay' };
  },
};
