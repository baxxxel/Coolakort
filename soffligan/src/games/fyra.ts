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
  id: 'fyra', name: 'Fyra i rad', min: 2, max: 2,
  blurb: 'Släpp brickor och få fyra på rad före din motståndare.',
  rules: ['Turas om att släppa en bricka i valfri kolumn.', 'Först med fyra i rad vinner: vågrätt, lodrätt eller diagonalt.'],
  drinkRules: ['Förlorad omgång: 2 klunkar', 'Oavgjort: båda dricker 1'],
  options: [{ id: 'need', label: 'Först till', choices: [[1, '1 vinst'], [2, '2 vinster'], [3, '3 vinster']], def: 2 }],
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
    const cols = [...Array(W).keys()].filter((c) => drop(s.grid, c) >= 0);
    const wins = (who: string) => cols.find((c) => {
      const g = [...s.grid]; const cell = drop(g, c); g[cell] = who; return findLine(g, cell).length;
    });
    const other = after(s.pids, pid);
    const w = wins(pid) ?? wins(other);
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
