import { Card, rank, suit } from './types';

export type Kind = 'set' | 'run';
/** Sorterar korten till ett giltigt set eller en stege. low = esset räknas som etta. */
export function asMeld(cs: Card[], aceHigh = true): { kind: Kind; cards: Card[]; low: boolean } | null {
  if (cs.length < 3) return null;
  if (cs.every((c) => rank(c) === rank(cs[0]))) return { kind: 'set', cards: cs, low: false };
  if (!cs.every((c) => suit(c) === suit(cs[0]))) return null;
  for (const low of aceHigh ? [false, true] : [true]) {
    const v = (c: Card) => (low && rank(c) === 14 ? 1 : rank(c)), o = [...cs].sort((a, b) => v(a) - v(b));
    if (o.every((c, i) => !i || v(c) === v(o[i - 1]) + 1)) return { kind: 'run', cards: o, low: low && o.some((c) => rank(c) === 14) };
  }
  return null;
}
/** Alla set och stegar som går att bilda av korten. */
export function allMelds(cs: Card[], aceHigh = true): Card[][] {
  const out: Card[][] = [];
  const by = (f: (c: Card) => any) => { const m = new Map<any, Card[]>(); cs.forEach((c) => m.set(f(c), [...(m.get(f(c)) ?? []), c])); return [...m.values()]; };
  for (const g of by(rank)) if (g.length >= 3) { out.push(g); if (g.length > 3) g.forEach((_, i) => out.push(g.filter((_, j) => j !== i))); }
  for (const g of by(suit)) {
    const at = new Map(g.map((c) => [rank(c), c])); if (at.has(14)) at.set(1, at.get(14)!);
    for (let a = 1; a <= 12; a++) { const run: Card[] = []; for (let r = a; r <= (aceHigh ? 14 : 13) && at.has(r); r++) { if (a === 1 && r === 14) break; run.push(at.get(r)!); if (run.length >= 3) out.push([...run]); } }
  }
  return out;
}
export const pip = (c: Card) => (rank(c) === 14 ? 1 : Math.min(rank(c), 10));
/** Fördelningen som lämnar minst poäng utanför kombinationerna. */
export function bestMelds(cs: Card[]): { melds: Card[][]; rest: Card[]; dead: number } {
  const ms = allMelds(cs, false); let best = { melds: [] as Card[][], rest: cs, dead: cs.reduce((a, c) => a + pip(c), 0) };
  const go = (i: number, left: Card[], used: Card[][]) => {
    const dead = left.reduce((a, c) => a + pip(c), 0);
    if (dead < best.dead) best = { melds: used, rest: left, dead };
    for (let k = i; k < ms.length; k++) if (ms[k].every((c) => left.includes(c))) go(k + 1, left.filter((c) => !ms[k].includes(c)), [...used, ms[k]]);
  };
  go(0, cs, []);
  return best;
}
