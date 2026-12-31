import { Base, Game, after, fromPids, isInt, must, pick, ranking } from '../types';

interface S extends Base {
  phase: 'play' | 'roundEnd' | 'over'; grid: (string | null)[]; turn: string; starter: string;
  line: number[]; lastCell: number | null; wins: Record<string, number>; need: number;
}
const W = 7, H = 6;
const drop = (g: S['grid'], col: number) => {
  for (let r = H - 1; r >= 0; r--) if (!g[r * W + col]) return r * W + col;
  return -1;
};
export function findLine(g: S['grid'], cell: number): number[] {
  const me = g[cell]; const x = cell % W, y = (cell / W) | 0; const out = new Set<number>();
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const run = [cell];
    for (const d of [1, -1])
      for (let i = 1; ; i++) {
        const X = x + dx * i * d, Y = y + dy * i * d;
        if (X < 0 || Y < 0 || X >= W || Y >= H || g[Y * W + X] !== me) break;
        run.push(Y * W + X);
      }
    if (run.length >= 4) run.forEach((c) => out.add(c));
  }
  return [...out];
}

export const fyra: Game<S> = {
  id: 'fyra', name: 'Fyra i rad', min: 2, max: 2, cat: 'brade',
  blurb: 'Släpp brickor och få fyra på rad före din motståndare.',
  rules: ['Turas om att släppa en bricka i valfri kolumn.', 'Först med fyra i rad vinner: vågrätt, lodrätt eller diagonalt.'],
  drinkRules: ['Förlorad omgång: 2 klunkar', 'Oavgjort: båda dricker 1'],
  options: [{ id: 'need', label: 'Först till', choices: [[1, '1 vinst'], [2, '2 vinster'], [3, '3 vinster']], def: 2 }],
  live: { need: (s, v) => { s.need = v; } },
  init(pids, o, ctx) {
    const st = pick(pids, ctx.rng);
    return { pids, phase: 'play', grid: Array(W * H).fill(null), turn: st, starter: st, line: [], lastCell: null, wins: fromPids(pids, () => 0), need: +o.need };
  },
  view: (s) => s,
  waiting: (s) => (s.phase === 'play' ? [s.turn] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'roundEnd'); return this.tick!(s, ctx); }
    must(s.phase === 'play' && s.turn === pid, 'Vänta på din tur');
    must(a.t === 'drop' && isInt(a.col, 0, W - 1));
    const cell = drop(s.grid, a.col);
    must(cell >= 0, 'Kolumnen är full');
    s.grid[cell] = pid; s.lastCell = cell; s.line = findLine(s.grid, cell);
    const other = after(s.pids, pid);
    if (s.line.length) {
      s.wins[pid]++; s.last = `${ctx.name(pid)} får fyra i rad`;
      ctx.drink(other, 2, 'Förlorade omgången');
      if (s.wins[pid] >= s.need) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.wins[p], 'v'); return; }
    } else if (s.grid.every(Boolean)) {
      s.last = 'Oavgjort'; s.pids.forEach((p) => ctx.drink(p, 1, 'Oavgjort'));
    } else { s.turn = other; return; }
    s.phase = 'roundEnd'; s.wake = ctx.now + 12000;
  },
  tick(s) {
    s.wake = undefined; s.grid = Array(W * H).fill(null); s.line = []; s.lastCell = null; s.last = undefined;
    s.starter = after(s.pids, s.starter); s.turn = s.starter; s.phase = 'play';
  },
  bot(s, pid, ctx) {
    const cols = [...Array(W).keys()].filter((c) => drop(s.grid, c) >= 0), lv = ctx.lv ?? 2;
    if (lv === 3) return { t: 'drop', col: think(s.grid, pid, after(s.pids, pid), ctx.rng) };
    const wins = (who: string) => cols.find((c) => {
      const g = [...s.grid]; const cell = drop(g, c); g[cell] = who; return findLine(g, cell).length;
    });
    const other = after(s.pids, pid);
    const w = wins(pid) ?? wins(other);
    // Lätt: missar ofta hotet, och tittar aldrig ett drag framåt.
    if (lv === 1 && ctx.rng() < 0.5) return { t: 'drop', col: pick(cols, ctx.rng) };
    if (w !== undefined) return { t: 'drop', col: w };
    const safe = cols.filter((c) => {
      const g = [...s.grid]; g[drop(g, c)] = pid; const up = drop(g, c);
      if (up < 0) return true;
      g[up] = other; return !findLine(g, up).length;
    });
    const pool = safe.length ? safe : cols;
    return { t: 'drop', col: pick(pool.flatMap((c) => Array(4 - Math.abs(3 - c)).fill(c)), ctx.rng) };
  },
};

const LINES: number[][] = [];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]])
  if (x + 3 * dx < W && y + 3 * dy < H && y + 3 * dy >= 0) LINES.push([0, 1, 2, 3].map((i) => (y + i * dy) * W + x + i * dx));
const THROUGH = Array.from({ length: W * H }, (_, c) => LINES.filter((l) => l.includes(c)));
/** Räknar flera drag framåt. */
export function think(grid: S['grid'], me: string, foe: string, rng: () => number): number {
  const g: number[] = grid.map((x) => (x === me ? 1 : x === foe ? -1 : 0)), order = [3, 2, 4, 1, 5, 0, 6];
  const row = (c: number) => { for (let r = H - 1; r >= 0; r--) if (!g[r * W + c]) return r * W + c; return -1; };
  const score = (p: number) => { let v = 0; for (const l of LINES) { const n = g[l[0]] + g[l[1]] + g[l[2]] + g[l[3]], f = +!!g[l[0]] + +!!g[l[1]] + +!!g[l[2]] + +!!g[l[3]]; if (Math.abs(n) === f && f > 1) v += Math.sign(n) * (f === 3 ? 6 : 1); } return v * p; };
  const go = (p: number, d: number, a: number, b: number): number => {
    let any = false;
    for (const c of order) {
      const x = row(c); if (x < 0) continue; any = true;
      g[x] = p;
      const v = THROUGH[x].some((l) => l.every((k) => g[k] === p)) ? 1000 + d : d ? -go(-p, d - 1, -b, -a) : score(p);
      g[x] = 0;
      if (v > a) a = v; if (a >= b) return a;
    }
    return any ? a : 0;
  };
  let best = -1e9, col = order.find((c) => row(c) >= 0)!;
  for (const c of order) {
    const x = row(c); if (x < 0) continue;
    g[x] = 1; const v = (THROUGH[x].some((l) => l.every((k) => g[k] === 1)) ? 2000 : -go(-1, 4, -1e9, 1e9)) + rng() * 0.9; g[x] = 0;
    if (v > best) { best = v; col = c; }
  }
  return col;
}
