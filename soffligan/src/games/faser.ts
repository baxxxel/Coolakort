import { Base, Game, after, fromPids, must, pick, ranking, shuffle } from '../types';

/** n: 1–12, 0 = joker, 13 = stå över */
export interface P { id: number; c: 'r' | 'g' | 'b' | 'y' | 'w'; n: number }
type Kind = 'set' | 'run' | 'color';
export interface Group { kind: Kind; cards: P[]; lo?: number; hi?: number }
export const PHASES: { text: string; g: [Kind, number][] }[] = [
  { text: 'Två tretal', g: [['set', 3], ['set', 3]] },
  { text: 'Ett tretal och en stege på 4', g: [['set', 3], ['run', 4]] },
  { text: 'Ett fyrtal och en stege på 4', g: [['set', 4], ['run', 4]] },
  { text: 'En stege på 7', g: [['run', 7]] },
  { text: 'En stege på 8', g: [['run', 8]] },
  { text: 'En stege på 9', g: [['run', 9]] },
  { text: 'Två fyrtal', g: [['set', 4], ['set', 4]] },
  { text: '7 kort i samma färg', g: [['color', 7]] },
  { text: 'Ett femtal och ett par', g: [['set', 5], ['set', 2]] },
  { text: 'Ett femtal och ett tretal', g: [['set', 5], ['set', 3]] },
];
const joker = (c: P) => c.n === 0;
export function makeGroup(kind: Kind, cards: P[]): Group | null {
  if (cards.some((c) => c.n === 13)) return null;
  const nat = cards.filter((c) => !joker(c)), wild = cards.filter(joker);
  if (!nat.length) return null;
  if (kind === 'set') return nat.every((c) => c.n === nat[0].n) ? { kind, cards: [...nat, ...wild] } : null;
  if (kind === 'color') return nat.every((c) => c.c === nat[0].c) ? { kind, cards: [...nat, ...wild] } : null;
  const by = new Map(nat.map((c) => [c.n, c]));
  if (by.size !== nat.length || cards.length > 12) return null;
  const min = Math.min(...by.keys()), max = Math.max(...by.keys());
  if (max - min + 1 > cards.length) return null;
  const lo = Math.max(1, Math.min(min, 13 - cards.length)), out: P[] = [];
  for (let n = lo; n < lo + cards.length; n++) out.push(by.get(n) ?? wild.shift()!);
  return { kind, cards: out, lo, hi: lo + cards.length - 1 };
}
function* combos<T>(a: T[], k: number, i = 0): Generator<T[]> {
  if (!k) { yield []; return; }
  for (; i <= a.length - k; i++) for (const r of combos(a, k - 1, i + 1)) yield [a[i], ...r];
}
/** Hittar fasen i korten. exact: alla kort måste användas. */
export function findPhase(cards: P[], ph: number, exact: boolean): Group[] | null {
  const g = PHASES[ph].g, use = cards.filter((c) => c.n !== 13);
  if (exact && use.length !== cards.length) return null;
  const min = g.reduce((a, x) => a + x[1], 0);
  if (use.length < min) return null;
  if (g.length === 1) {
    if (exact) { const one = makeGroup(g[0][0], use); return one && [one]; }
    let best: Group[] | null = null, bw = 99;
    for (const c of combos(use, g[0][1])) { const w = c.filter(joker).length; if (w < bw) { const x = makeGroup(g[0][0], c); if (x) { best = [x]; bw = w; } } }
    return best;
  }
  let best: Group[] | null = null, bw = 99;
  const sizes = exact ? Array.from({ length: use.length - min + 1 }, (_, i) => g[0][1] + i) : [g[0][1]];
  for (const n of sizes) for (const c of combos(use, n)) {
    const a = makeGroup(g[0][0], c); if (!a) continue;
    const rest = use.filter((x) => !c.includes(x));
    for (const d of exact ? [rest] : combos(rest, g[1][1])) {
      const w = [...c, ...d].filter(joker).length; if (w >= bw) continue;
      const b = makeGroup(g[1][0], d); if (b) { best = [a, b]; bw = w; if (exact) return best; }
    }
  }
  return best;
}
export function fits(gr: Group, c: P): 'lo' | 'hi' | 'any' | null {
  if (c.n === 13) return null;
  if (gr.kind !== 'run') {
    if (joker(c)) return 'any';
    const ref = gr.cards.find((x) => !joker(x))!;
    return (gr.kind === 'set' ? c.n === ref.n : c.c === ref.c) ? 'any' : null;
  }
  if (gr.hi! < 12 && (joker(c) || c.n === gr.hi! + 1)) return 'hi';
  if (gr.lo! > 1 && (joker(c) || c.n === gr.lo! - 1)) return 'lo';
  return null;
}
export const cost = (c: P) => (c.n === 0 ? 25 : c.n === 13 ? 15 : c.n >= 10 ? 10 : 5);

interface S extends Base {
  phase: 'draw' | 'act' | 'roundEnd' | 'over'; hands: Record<string, P[]>; draw: P[]; discard: P[]; list: number[]; at: Record<string, number>;
  laid: Record<string, Group[] | null>; turn: string; starter: string; skips: string[]; scores: Record<string, number>; round: number; out?: string; advanced: string[];
}
const cur = (s: S, p: string) => s.list[Math.min(s.at[p], s.list.length - 1)];
/** Två lekar när ni är fler än sex. */
const deck = (packs: number): P[] => {
  const d: Omit<P, 'id'>[] = [];
  for (const c of ['r', 'g', 'b', 'y'] as const) for (let n = 1; n <= 12; n++) d.push({ c, n }, { c, n });
  for (let i = 0; i < 8; i++) d.push({ c: 'w', n: 0 });
  for (let i = 0; i < 4; i++) d.push({ c: 'w', n: 13 });
  return Array.from({ length: packs }, () => d).flat().map((x, id) => ({ ...x, id }));
};
const sort = (h: P[]) => h.sort((a, b) => (a.n || 12.5) - (b.n || 12.5) || a.c.localeCompare(b.c));
function deal(s: S, rng: () => number) {
  s.draw = shuffle(deck(s.pids.length > 6 ? 2 : 1), rng); for (const p of s.pids) s.hands[p] = sort(s.draw.splice(0, 10));
  s.discard = [s.draw.pop()!]; s.laid = fromPids(s.pids, () => null); s.turn = s.starter; s.skips = []; s.phase = 'draw';
  s.wake = undefined; s.last = undefined; s.out = undefined; s.advanced = [];
}
function pass(s: S, ctx: any) {
  let p = after(s.pids, s.turn);
  while (s.skips.includes(p)) { s.skips.splice(s.skips.indexOf(p), 1); s.last = `${ctx.name(p)} står över`; p = after(s.pids, p); }
  s.turn = p; s.phase = 'draw';
}
function goOut(s: S, pid: string, ctx: any) {
  s.out = pid; s.last = `${ctx.name(pid)} blev av med alla kort`;
  for (const p of s.pids) {
    s.scores[p] += s.hands[p].reduce((a, c) => a + cost(c), 0);
    if (s.laid[p]) { s.at[p]++; s.advanced.push(p); } else ctx.drink(p, 2, 'Klarade inte sin fas');
  }
  ctx.give(pid, 2, 'Gick ut först');
  const done = s.pids.filter((p) => s.at[p] >= s.list.length);
  if (done.length) {
    const rows = [...s.pids].sort((a, b) => s.at[b] - s.at[a] || s.scores[a] - s.scores[b]);
    const w = done.filter((p) => s.scores[p] === Math.min(...done.map((x) => s.scores[x])));
    s.phase = 'over'; s.over = { winners: w, rows: rows.map((p) => ({ pid: p, score: `${s.at[p]} ${s.at[p] === 1 ? 'fas' : 'faser'}, ${s.scores[p]} p` })) };
    return;
  }
  s.phase = 'roundEnd'; s.wake = ctx.now + 20000;
}

export const faser: Game<S> = {
  id: 'faser', name: 'Phase 10', min: 2, max: 10, cat: 'kort',
  blurb: 'Klara faserna i ordning med tal, stegar och färger.',
  rules: [
    'Ta ett kort från leken eller slänghögen, lägg ut om du kan och släng ett kort.',
    'Alla har en egen fas att klara. När fasen ligger ute får du bygga på allas grupper.',
    'Klarar du inte fasen gör du om den nästa runda. Kort kvar på handen ger minuspoäng, så låg poäng är bra.',
  ],
  drinkRules: ['Klarade inte sin fas: 2 klunkar', 'Får stå över: 1 klunk', 'Går ut först: dela ut 2 klunkar'],
  options: [{ id: 'len', label: 'Längd', choices: [['kort', 'Kort: 4 faser'], ['mellan', 'Mellan: 6 faser'], ['full', 'Alla 10 faser']], def: 'kort' }],
  init(pids, o, ctx) {
    const list = o.len === 'full' ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] : o.len === 'mellan' ? [0, 1, 3, 6, 7, 9] : [0, 1, 3, 7];
    const s = { pids, list, at: fromPids(pids, () => 0), hands: {}, scores: fromPids(pids, () => 0), round: 1, starter: pick(pids, ctx.rng) } as unknown as S;
    deal(s, ctx.rng);
    return s;
  },
  view(s, pid) {
    const { draw, hands, discard, ...pub } = s;
    const mine = pid ? hands[pid] : null, my = pid && s.turn === pid && s.phase === 'act';
    return {
      ...pub, hand: mine ?? null, top: discard[discard.length - 1] ?? null, deckLeft: draw.length, counts: fromPids(s.pids, (p) => hands[p].length),
      goal: fromPids(s.pids, (p) => ({ no: cur(s, p) + 1, text: PHASES[cur(s, p)].text })),
      suggest: my && !s.laid[pid] ? findPhase(mine!, cur(s, pid), false)?.flatMap((g) => g.cards.map((c) => c.id)) ?? null : null,
    };
  },
  waiting: (s) => (s.phase === 'draw' || s.phase === 'act' ? [s.turn] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'roundEnd'); return this.tick!(s, ctx); }
    must((s.phase === 'draw' || s.phase === 'act') && s.turn === pid, 'Vänta på din tur');
    const h = s.hands[pid];
    if (a.t === 'draw') {
      must(s.phase === 'draw');
      if (a.from === 'discard') {
        const t = s.discard[s.discard.length - 1];
        must(t && t.n !== 13, 'Det kortet går inte att ta');
        h.push(s.discard.pop()!);
      } else {
        if (!s.draw.length) { const t = s.discard.pop()!; s.draw = shuffle(s.discard, ctx.rng); s.discard = [t]; }
        must(s.draw.length, 'Leken är slut'); h.push(s.draw.pop()!);
      }
      sort(h); s.phase = 'act'; s.last = undefined; return;
    }
    must(s.phase === 'act', 'Ta ett kort först');
    if (a.t === 'lay') {
      must(!s.laid[pid], 'Fasen ligger redan ute');
      const cards = Array.isArray(a.ids) && a.ids.length ? h.filter((c) => a.ids.includes(c.id)) : null;
      const g = findPhase(cards ?? h, cur(s, pid), !!cards);
      must(g, `Det blir inte ${PHASES[cur(s, pid)].text.toLowerCase()}`);
      const used = g.flatMap((x) => x.cards);
      s.laid[pid] = g; s.hands[pid] = h.filter((c) => !used.includes(c));
      s.last = `${ctx.name(pid)} lägger ut fas ${cur(s, pid) + 1}`;
      if (!s.hands[pid].length) goOut(s, pid, ctx);
      return;
    }
    const c = h.find((x) => x.id === a.id); must(c, 'Välj ett kort');
    if (a.t === 'hit') {
      must(s.laid[pid], 'Lägg ut din egen fas först');
      const gr = Number.isInteger(a.g) ? s.laid[a.pid]?.[a.g] : null; must(gr);
      const f = fits(gr, c); must(f, 'Kortet passar inte där');
      s.hands[pid] = h.filter((x) => x !== c);
      if (f === 'lo') { gr.cards.unshift(c); gr.lo!--; } else { gr.cards.push(c); if (f === 'hi') gr.hi!++; }
      if (!s.hands[pid].length) goOut(s, pid, ctx);
      return;
    }
    must(a.t === 'discard');
    if (c.n === 13) {
      const open = s.pids.filter((p) => p !== pid && !s.skips.includes(p));
      const v = open.length === 1 ? open[0] : a.target;
      if (open.length) {
        must(open.includes(v), 'Välj vem som ska stå över');
        s.skips.push(v); ctx.drink(v, 1, 'Får stå över');
      }
    }
    s.hands[pid] = h.filter((x) => x !== c); s.discard.push(c);
    if (!s.hands[pid].length) return goOut(s, pid, ctx);
    pass(s, ctx);
  },
  tick(s, ctx) { s.round++; s.starter = after(s.pids, s.starter); deal(s, ctx.rng); },
  bot(s, pid, ctx) {
    const h = s.hands[pid], ph = cur(s, pid), t = s.discard[s.discard.length - 1], lv = ctx.lv ?? 2;
    if (lv === 1 && s.phase === 'draw') return { t: 'draw', from: t?.n === 0 ? 'discard' : 'deck' };
    if (lv === 3 && s.phase === 'draw' && !s.laid[pid] && t && t.n !== 13 && t.n !== 0) return { t: 'draw', from: miss([...h, t], ph) < miss(h, ph) ? 'discard' : 'deck' };
    if (s.phase === 'draw') {
      const want = t && t.n !== 13 && (t.n === 0 || (s.laid[pid] ? s.pids.some((p) => s.laid[p]?.some((g) => fits(g, t))) : keep(h, t, ph) > 1.5));
      return { t: 'draw', from: want ? 'discard' : 'deck' };
    }
    if (!s.laid[pid] && findPhase(h, ph, false)) return { t: 'lay' };
    if (s.laid[pid]) for (const c of h) for (const p of s.pids) { const g = s.laid[p]?.findIndex((x) => fits(x, c)) ?? -1; if (g >= 0) return { t: 'hit', id: c.id, pid: p, g }; }
    const targets = s.pids.filter((p) => p !== pid && !s.skips.includes(p));
    const pool = h.filter((c) => c.n !== 13 || targets.length);
    const sk = pool.find((c) => c.n === 13);
    if (sk) return { t: 'discard', id: sk.id, target: lv === 3 ? [...targets].sort((a, b) => +!!s.laid[b] - +!!s.laid[a] || s.hands[a].length - s.hands[b].length)[0] : pick(targets, ctx.rng) };
    const worst = (pool.length ? pool : h).map((c) => ({ c, k: s.laid[pid] ? -cost(c) : keep(h.filter((x) => x !== c), c, ph) + (lv === 3 ? 20 * miss(h.filter((x) => x !== c), ph) : ctx.rng() * (lv === 1 ? 6 : 1.5)) })).sort((a, b) => a.k - b.k || cost(b.c) - cost(a.c))[0].c;
    return { t: 'discard', id: worst.id };
  },
};
/** Hur gärna boten vill behålla ett kort för sin fas. */
function keep(h: P[], c: P, ph: number) {
  if (c.n === 0) return 99;
  if (c.n === 13) return -1;
  let v = 0;
  for (const [k] of PHASES[ph].g) {
    if (k === 'set') v += h.filter((x) => x.n === c.n).length * 1.2;
    if (k === 'color') v += h.filter((x) => x.c === c.c).length * 0.8;
    if (k === 'run') v += h.some((x) => x.n === c.n) ? 0 : 1 + h.filter((x) => x.n && x.n < 13 && Math.abs(x.n - c.n) <= 3).length * 0.4;
  }
  return v;
}
/** Hur många kort som fattas till fasen. */
export function miss(h: P[], ph: number): number {
  const at = Array(13).fill(0); let w = 0; const col: Record<string, number> = {};
  for (const c of h) { if (c.n === 0) w++; else if (c.n < 13) { at[c.n]++; col[c.c] = (col[c.c] ?? 0) + 1; } }
  const run = (k: number, has: (n: number) => boolean) => {
    let b = k;
    for (let lo = 1; lo + k <= 13; lo++) { let m = 0; for (let n = lo; n < lo + k; n++) if (!has(n)) m++; b = Math.min(b, m); }
    return b;
  };
  const [[k1, n1], two] = PHASES[ph].g; let best: number;
  if (k1 === 'color') best = n1 - Math.max(0, ...Object.values(col));
  else if (k1 === 'run') best = run(n1, (n) => at[n] > 0);
  else {
    best = 99;
    for (let v = 1; v <= 12; v++) {
      const used = Math.min(at[v], n1), left = (n: number) => at[n] - (n === v ? used : 0);
      const b = !two ? 0 : two[0] === 'run' ? run(two[1], (n) => left(n) > 0) : two[1] - Math.min(two[1], Math.max(...at.slice(1).map((_, i) => left(i + 1))));
      best = Math.min(best, n1 - used + b);
    }
  }
  return Math.max(0, best - w);
}
