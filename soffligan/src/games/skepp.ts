import { Base, Game, Rng, after, fromPids, isInt, must, pick } from '../types';

export const FLEET = [5, 4, 3, 3, 2];
export type Ship = number[];
interface S extends Base {
  phase: 'place' | 'play' | 'over'; ships: Record<string, Ship[] | null>; shots: Record<string, number[]>;
  turn: string; again: boolean; lastShot?: { on: string; cell: number; hit: boolean };
}
export function shipCells(cell: number, len: number, vert: boolean): Ship | null {
  const x = cell % 10, y = (cell / 10) | 0;
  if (vert ? y + len > 10 : x + len > 10) return null;
  return Array.from({ length: len }, (_, i) => cell + i * (vert ? 10 : 1));
}
const near = (a: number, b: number) => Math.abs((a % 10) - (b % 10)) <= 1 && Math.abs(((a / 10) | 0) - ((b / 10) | 0)) <= 1;
export const clash = (a: Ship, b: Ship) => a.some((x) => b.some((y) => near(x, y)));
export function randomFleet(rng: Rng): Ship[] {
  for (;;) {
    const out: Ship[] = [];
    for (const len of FLEET)
      for (let t = 0; t < 100; t++) {
        const sh = shipCells(Math.floor(rng() * 100), len, rng() < 0.5);
        if (sh && !out.some((o) => clash(o, sh))) { out.push(sh); break; }
      }
    if (out.length === FLEET.length) return out;
  }
}
const validFleet = (f: any): f is Ship[] => {
  if (!Array.isArray(f) || f.length !== FLEET.length) return false;
  for (let i = 0; i < f.length; i++) {
    if (!Array.isArray(f[i]) || !isInt(f[i][0], 0, 99)) return false;
    const a = shipCells(f[i][0], FLEET[i], false), b = shipCells(f[i][0], FLEET[i], true);
    if (![a, b].some((s) => s && s.join() === f[i].join())) return false;
    for (let j = 0; j < i; j++) if (clash(f[i], f[j])) return false;
  }
  return true;
};
const sunk = (s: S, p: string) => (s.ships[p] ?? []).map((sh) => sh.every((c) => s.shots[p].includes(c)));

export const skepp: Game<S> = {
  id: 'skepp', name: 'Sänka skepp', min: 2, max: 2, cat: 'brade',
  blurb: 'Göm flottan på mobilen och bomba på TV:n.',
  rules: ['Placera fem skepp. De får inte nudda varandra.', 'Skjut mot motståndarens rutnät. Den som sänker hela flottan först vinner.'],
  drinkRules: ['Ditt skepp träffas: 1 klunk', 'Ditt skepp sänks: 2 klunkar', 'Förlust: 2 klunkar till'],
  options: [{ id: 'again', label: 'Vid träff', choices: [['yes', 'Skjut igen'], ['no', 'Turen går över']], def: 'yes' }],
  live: { again: (s, v) => { s.again = v !== 'no'; } },
  init: (pids, o, ctx) => ({
    pids, phase: 'place', ships: fromPids(pids, () => null), shots: fromPids(pids, () => []), turn: pick(pids, ctx.rng), again: o.again !== 'no',
  }),
  view: (s, pid) => ({
    pids: s.pids, phase: s.phase, turn: s.turn, over: s.over, last: s.last, lastShot: s.lastShot,
    ready: fromPids(s.pids, (p) => !!s.ships[p]),
    // Bara träffar och sänkta skepp är offentliga.
    sea: fromPids(s.pids, (p) => {
      const sk = sunk(s, p), all = (s.ships[p] ?? []).flat();
      return {
        shots: s.shots[p].map((c) => ({ c, hit: all.includes(c) })),
        ships: (s.ships[p] ?? []).filter((_, i) => sk[i] || p === pid || s.phase === 'over'),
        sunk: FLEET.map((len, i) => ({ len, sunk: !!sk[i] })),
      };
    }),
  }),
  waiting: (s) => (s.phase === 'place' ? s.pids.filter((p) => !s.ships[p]) : s.phase === 'play' ? [s.turn] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'place') {
      must(s.phase === 'place' && !s.ships[pid]);
      must(validFleet(a.fleet), 'Skeppen får inte nudda varandra');
      s.ships[pid] = a.fleet;
      if (s.pids.every((p) => s.ships[p])) s.phase = 'play';
      return;
    }
    must(a.t === 'shoot' && s.phase === 'play');
    must(s.turn === pid, 'Vänta på din tur');
    const foe = after(s.pids, pid);
    must(isInt(a.cell, 0, 99) && !s.shots[foe].includes(a.cell), 'Du har redan skjutit där');
    const before = sunk(s, foe);
    s.shots[foe].push(a.cell);
    const hit = s.ships[foe]!.flat().includes(a.cell);
    s.lastShot = { on: foe, cell: a.cell, hit };
    const now = sunk(s, foe), i = now.findIndex((x, k) => x && !before[k]);
    const where = 'ABCDEFGHIJ'[(a.cell / 10) | 0] + ((a.cell % 10) + 1);
    if (i >= 0) { s.last = `${where}: träff och sänkt!`; ctx.drink(foe, 2, 'Skeppet sänktes'); }
    else if (hit) { s.last = `${where}: träff!`; ctx.drink(foe, 1, 'Skeppet träffades'); }
    else s.last = `${where}: bom`;
    if (now.every(Boolean)) {
      ctx.drink(foe, 2, 'Hela flottan är borta');
      s.phase = 'over';
      const left = (p: string) => sunk(s, p).filter((x) => !x).length;
      s.over = { winners: [pid], rows: [pid, foe].map((p) => ({ pid: p, score: `${left(p)} skepp kvar` })) };
      return;
    }
    if (!hit || !s.again) s.turn = foe;
  },
  bot(s, pid, ctx) {
    if (s.phase === 'place') return { t: 'place', fleet: randomFleet(ctx.rng) };
    const lv = ctx.lv ?? 2;
    const foe = after(s.pids, pid), shots = s.shots[foe], all = s.ships[foe]!.flat(), sk = sunk(s, foe);
    const sunkCells = s.ships[foe]!.filter((_, i) => sk[i]).flat();
    const open = [...Array(100).keys()].filter((c) => !shots.includes(c) && !sunkCells.some((x) => near(x, c)));
    const live = shots.filter((c) => all.includes(c) && !sunkCells.includes(c));
    const adj = (a: number, b: number) => near(a, b) && (a % 10 === b % 10 || ((a / 10) | 0) === ((b / 10) | 0));
    let t = open.filter((c) => live.some((l) => adj(l, c)));
    if (live.length > 1) {
      const vert = live[0] % 10 === live[1] % 10;
      const line = t.filter((c) => (vert ? c % 10 === live[0] % 10 : ((c / 10) | 0) === ((live[0] / 10) | 0)));
      if (line.length) t = line;
    }
    if (lv === 1 && ctx.rng() < 0.5) return { t: 'shoot', cell: pick([...Array(100).keys()].filter((c) => !shots.includes(c)), ctx.rng) };
    if (lv === 3) {
      // Räknar i hur många lägen de skepp som är kvar täcker varje ruta.
      const heat = Array(100).fill(0), free = (c: number) => open.includes(c) || live.includes(c);
      FLEET.forEach((len, i) => { if (!sk[i]) for (let c = 0; c < 100; c++) for (const v of [false, true]) {
        const sh = shipCells(c, len, v); if (!sh || !sh.every(free)) continue;
        const hits = sh.filter((x) => live.includes(x)).length; if (live.length && !hits) continue;
        for (const x of sh) if (open.includes(x)) heat[x] += 20 ** hits;
      } });
      const top = Math.max(...heat); if (top) return { t: 'shoot', cell: pick([...heat.keys()].filter((c) => heat[c] === top), ctx.rng) };
    }
    const par = open.filter((c) => ((c % 10) + ((c / 10) | 0)) % 2 === 0);
    return { t: 'shoot', cell: pick(t.length ? t : par.length ? par : open, ctx.rng) };
  },
};
