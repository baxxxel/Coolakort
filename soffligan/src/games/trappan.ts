import { Base, Game, after, fromPids, isInt, must, pick, shuffle } from '../types';

/** n: 1–12, 0 = joker */
export interface N { id: number; n: number }
interface S extends Base {
  phase: 'play' | 'over'; stock: Record<string, N[]>; hands: Record<string, N[]>; disc: Record<string, N[][]>;
  build: N[][]; draw: N[]; out: N[]; turn: string; stuck: number;
}
const tops = (s: S, p: string) => s.disc[p].map((d) => d[d.length - 1] ?? null);
const fits = (s: S, c: N | null | undefined, b: number) => !!c && (c.n === 0 || c.n === s.build[b].length + 1);
function fill(s: S, pid: string, rng: () => number) {
  while (s.hands[pid].length < 5) {
    if (!s.draw.length) { if (!s.out.length) break; s.draw = shuffle(s.out, rng); s.out = []; }
    s.hands[pid].push(s.draw.pop()!);
  }
  s.hands[pid].sort((a, b) => (a.n || 13) - (b.n || 13));
}
const finish = (s: S, ctx: any) => {
  const left = (p: string) => s.stock[p].length, rows = [...s.pids].sort((a, b) => left(a) - left(b));
  s.phase = 'over'; s.over = { winners: rows.filter((p) => left(p) === left(rows[0])), rows: rows.map((pid) => ({ pid, score: `${left(pid)} kvar i högen` })) };
  ctx.give(rows[0], 3, 'Tömde sin hög');
  const worst = rows[rows.length - 1]; if (left(worst) > left(rows[0])) ctx.drink(worst, 3, 'Mest kvar i högen');
};

export const trappan: Game<S> = {
  id: 'trappan', name: 'Skip-Bo', min: 2, max: 8, cat: 'kort',
  blurb: 'Bygg från 1 till 12 och töm din hög först.',
  rules: ['Bygg högarna i mitten från 1 till 12. Jokern kan vara vilket tal som helst.', 'Spela från din hög, handen eller toppen av dina egna slänghögar. Tar handen slut får du fem nya.', 'Avsluta turen med att slänga ett kort i en av dina fyra slänghögar. Först att tömma sin hög vinner.'],
  drinkRules: ['Någon spelar tolvan: dela ut 1 klunk', 'Vinnaren delar ut 3 klunkar', 'Mest kvar i högen: 3 klunkar'],
  options: [{ id: 'size', label: 'Kort i högen', choices: [[10, '10'], [15, '15'], [20, '20'], [30, '30']], def: 10 }],
  init(pids, o, ctx) {
    const packs = pids.length > 4 ? 2 : 1, d: N[] = [];
    for (let k = 0; k < packs; k++) { for (let i = 0; i < 12; i++) for (let n = 1; n <= 12; n++) d.push({ id: d.length, n }); for (let i = 0; i < 18; i++) d.push({ id: d.length, n: 0 }); }
    shuffle(d, ctx.rng);
    const s: S = { pids, phase: 'play', stock: fromPids(pids, () => d.splice(0, +o.size)), hands: fromPids(pids, () => []), disc: fromPids(pids, () => [[], [], [], []]), build: [[], [], [], []], draw: d, out: [], turn: pick(pids, ctx.rng), stuck: 0 };
    fill(s, s.turn, ctx.rng);
    return s;
  },
  view(s, pid) {
    const { stock, hands, draw, out, disc, build, stuck, ...pub } = s;
    return {
      ...pub, hand: pid ? hands[pid] ?? null : null, build: build.map((b) => ({ n: b.length, top: b[b.length - 1] ?? null })),
      stock: fromPids(s.pids, (p) => ({ left: stock[p].length, top: stock[p][stock[p].length - 1] ?? null })),
      disc: fromPids(s.pids, (p) => tops(s, p).map((top, i) => ({ top, left: disc[p][i].length, under: disc[p][i].slice(-4, -1).map((c) => c.n) }))),
      counts: fromPids(s.pids, (p) => hands[p].length),
    };
  },
  waiting: (s) => (s.phase === 'play' ? [s.turn] : []),
  act(s, pid, a, ctx) {
    must(s.phase === 'play' && s.turn === pid, 'Vänta på din tur');
    const next = () => { s.turn = after(s.pids, pid); fill(s, s.turn, ctx.rng); };
    if (a.t === 'pass') {
      must(!s.hands[pid].length, 'Släng ett kort för att avsluta turen');
      if (++s.stuck >= s.pids.length * 2) return finish(s, ctx);
      return next();
    }
    if (a.t === 'discard') {
      const i = s.hands[pid].findIndex((c) => c.id === a.id); must(i >= 0, 'Välj ett kort från handen'); must(isInt(a.pile, 0, 3));
      s.disc[pid][a.pile].push(...s.hands[pid].splice(i, 1)); s.stuck = 0; s.last = undefined;
      return next();
    }
    must(a.t === 'play' && isInt(a.b, 0, 3));
    const src = a.from === 'stock' ? s.stock[pid] : a.from === 'disc' && isInt(a.pile, 0, 3) ? s.disc[pid][a.pile] : s.hands[pid];
    const i = a.from === 'stock' || a.from === 'disc' ? src.length - 1 : src.findIndex((c) => c.id === a.id);
    must(i >= 0 && src[i], 'Välj ett kort'); must(fits(s, src[i], a.b), `Här behövs ${s.build[a.b].length + 1}`);
    s.build[a.b].push(...src.splice(i, 1)); s.stuck = 0;
    s.last = a.from === 'stock' ? `${ctx.name(pid)} spelar från sin hög` : undefined;
    if (s.build[a.b].length === 12) { s.out.push(...s.build[a.b]); s.build[a.b] = []; s.last = `${ctx.name(pid)} byggde klart till 12`; ctx.give(pid, 1, 'Spelade tolvan'); }
    if (!s.stock[pid].length) return finish(s, ctx);
    if (!s.hands[pid].length) fill(s, pid, ctx.rng);
  },
  bot(s, pid, ctx) {
    const st = s.stock[pid][s.stock[pid].length - 1], T = tops(s, pid);
    for (let b = 0; b < 4; b++) if (fits(s, st, b)) return { t: 'play', from: 'stock', b };
    const lv = ctx.lv ?? 2, hand = s.hands[pid];
    if (lv === 1) {
      for (let b = 0; b < 4; b++) { const c = hand.find((x) => fits(s, x, b)); if (c && ctx.rng() < 0.55) return { t: 'play', from: 'hand', id: c.id, b }; }
      return hand.length ? { t: 'discard', id: pick(hand, ctx.rng).id, pile: Math.floor(ctx.rng() * 4) } : { t: 'pass' };
    }
    if (lv === 3) {
      const foe = s.stock[after(s.pids, pid)], theirs = foe[foe.length - 1].n;
      // Finns en hel kedja fram till kortet på högen? Ta den som kostar minst jokrar.
      let best: { a: any; w: number; len: number } | null = null;
      for (let b = 0; b < 4 && st.n; b++) {
        const left = [...hand], piles = s.disc[pid].map((p) => [...p]); let a: any = null, w = 0, ok = true, len = 0;
        for (let n = s.build[b].length + 1; n !== st.n && ok; n = (n % 12) + 1) {
          len++;
          const k = piles.findIndex((p) => p.length && p[p.length - 1].n === n), i = left.findIndex((c) => c.n === n), j = left.findIndex((c) => !c.n);
          if (k >= 0) { piles[k].pop(); a ??= { t: 'play', from: 'disc', pile: k, b }; }
          else if (i >= 0 || j >= 0) { const [c] = left.splice(i >= 0 ? i : j, 1); if (i < 0) w++; a ??= { t: 'play', from: 'hand', id: c.id, b }; }
          else ok = false;
        }
        if (ok && a && (!best || w < best.w || (w === best.w && len < best.len))) best = { a, w, len };
      }
      if (best) return best.a;
      // Annars: töm handen för fem nya kort, men duka aldrig upp för nästa spelare.
      const risky = (n: number) => !!theirs && n === theirs - 1;
      for (let b = 0; b < 4; b++) {
        const n = s.build[b].length + 1; if (risky(n)) continue;
        const k = T.findIndex((c) => c && c.n === n); if (k >= 0) return { t: 'play', from: 'disc', pile: k, b };
        const c = hand.find((x) => x.n === n); if (c) return { t: 'play', from: 'hand', id: c.id, b };
      }
      if (hand.length) {
        const pile = (c: N) => { const i = T.findIndex((t) => t && t.n === c.n); if (i >= 0) return { i, v: 3 }; const j = T.findIndex((t) => t && t.n === c.n + 1); if (j >= 0) return { i: j, v: 4 }; const e = T.findIndex((t) => !t); if (e >= 0) return { i: e, v: 2 }; const o = T.map((t, i) => ({ i, d: t!.n - c.n })).sort((x, y) => (x.d < 0 ? 99 : x.d) - (y.d < 0 ? 99 : y.d))[0]; return { i: o.i, v: o.d > 0 ? 1 : 0 }; };
        const o = hand.map((c) => ({ c, p: pile(c) })).sort((x, y) => +!x.c.n - +!y.c.n || y.p.v - x.p.v || y.c.n - x.c.n)[0];
        return { t: 'discard', id: o.c.id, pile: o.p.i };
      }
      return { t: 'pass' };
    }
    // Spela bara kort som för mot det högen behöver, och spara jokrar annars.
    const need = st.n || 13;
    for (let b = 0; b < 4; b++) {
      const go = s.build[b].length < need - 1;
      const i = T.findIndex((c) => c && c.n && fits(s, c, b)); if (i >= 0 && (go || ctx.rng() < 0.5)) return { t: 'play', from: 'disc', pile: i, b };
      const h = s.hands[pid].find((c) => c.n && fits(s, c, b)); if (h && (go || s.hands[pid].length > 1 && ctx.rng() < 0.6)) return { t: 'play', from: 'hand', id: h.id, b };
    }
    const w = s.hands[pid].find((c) => !c.n), near = [0, 1, 2, 3].find((b) => need - 1 - s.build[b].length <= 2 && need - 1 > s.build[b].length);
    if (w && near !== undefined) return { t: 'play', from: 'hand', id: w.id, b: near };
    if (!s.hands[pid].length) return { t: 'pass' };
    const c = [...s.hands[pid]].sort((x, y) => y.n - x.n)[0];
    const same = T.findIndex((t) => t && (t.n === c.n || t.n === c.n + 1)), empty = T.findIndex((t) => !t);
    return { t: 'discard', id: c.id, pile: same >= 0 ? same : empty >= 0 ? empty : Math.floor(ctx.rng() * 4) };
  },
};
