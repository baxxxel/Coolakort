import { Rng, pick, shuffle } from './types';

/** Ett räknesteg: index på två brickor och ett räknesätt. Resultatet blir en ny bricka sist i listan. */
export type Steg = [number, '+' | '-' | '*' | '/', number];
export const TECKEN: Record<string, string> = { '+': '+', '-': '−', '*': '×', '/': '÷' };
/** Räknar ut två brickor. null om det blir noll, negativt eller inte går jämnt ut. Ordningen spelar ingen roll, det största står först. */
export function rakna(a: number, op: string, b: number): number | null { const x = Math.max(a, b), y = Math.min(a, b), r = op === '+' ? x + y : op === '-' ? x - y : op === '*' ? x * y : x % y ? 0 : x / y; return r > 0 && r < 1e7 ? r : null; }
/** Kör stegen från början. null om något inte stämmer. Ger alla brickor, och vilka som är förbrukade. */
export function kor(tal: number[], steg: unknown): { v: number[]; kvar: number[] } | null {
  if (!Array.isArray(steg) || steg.length >= tal.length) return null; const v = [...tal], borta = new Set<number>();
  for (const s of steg) { if (!Array.isArray(s)) return null; const [a, op, b] = s; if (!Number.isInteger(a) || !Number.isInteger(b) || a === b || a < 0 || b < 0 || a >= v.length || b >= v.length || borta.has(a) || borta.has(b) || !(op in TECKEN)) return null; const r = rakna(v[a], op, v[b]); if (r === null) return null; borta.add(a); borta.add(b); v.push(r); }
  return { v, kvar: v.map((_, i) => i).filter((i) => !borta.has(i)) };
}
/** Bara de steg som behövs för att få fram bricka i, skrivna som rader. */
export function rader(tal: number[], steg: Steg[], i: number): string[] {
  const v = kor(tal, steg)!.v, n = tal.length, ut: string[] = [], ga = (k: number) => { if (k < n) return; const [a, op, b] = steg[k - n]; ga(a); ga(b); ut.push(`${Math.max(v[a], v[b])} ${TECKEN[op]} ${Math.min(v[a], v[b])} = ${v[k]}`); }; ga(i); return ut;
}
/** Närmaste brickan man har på bordet. */
export function narmast(tal: number[], steg: Steg[], mal: number): { i: number; v: number } { const k = kor(tal, steg)!, i = k.kvar.reduce((a, b) => (Math.abs(k.v[b] - mal) < Math.abs(k.v[a] - mal) ? b : a)); return { i, v: k.v[i] }; }

/** Hur många tal som minst behövs för varje värde upp till 999, och stegen dit. Går igenom alla sätt att räkna. */
export function losAlla(tal: number[]): { n: Uint8Array; steg: (Steg[] | undefined)[] } {
  const n = new Uint8Array(1000), steg: (Steg[] | undefined)[] = [], sett = new Map<string, number>(), vag: Steg[] = [];
  tal.forEach((t) => { if (t < 1000) { n[t] = 1; steg[t] = []; } });
  const ga = (v: number[], id: number[], anv: number[], nasta: number) => {
    const nyckel = v.map((x, i) => x * 8 + anv[i]).sort((a, b) => a - b).join(); if (sett.has(nyckel)) return; sett.set(nyckel, 1);
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) {
      const a = Math.max(v[i], v[j]), b = Math.min(v[i], v[j]), u = anv[i] + anv[j], rv = v.filter((_, k) => k !== i && k !== j), ri = id.filter((_, k) => k !== i && k !== j), ra = anv.filter((_, k) => k !== i && k !== j);
      for (const op of ['+', '-', '*', '/'] as const) {
        if ((op === '*' || op === '/') && b === 1) continue; const r = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : a % b ? 0 : a / b; if (r <= 0 || r > 60000 || (op === '-' && r === b)) continue;
        vag.push([id[i], op, id[j]]); if (r < 1000 && (!n[r] || u < n[r])) { n[r] = u; steg[r] = [...vag]; } if (rv.length) ga([...rv, r], [...ri, nasta], [...ra, u], nasta + 1); vag.pop();
      }
    }
  };
  ga([...tal], tal.map((_, i) => i), tal.map(() => 1), tal.length); return { n, steg };
}

export const NIVA: Record<string, { n: string; om: string; tid: number }> = {
  latt: { n: 'Lätt', om: 'Måltal under 100, två eller tre tal räcker', tid: 45 }, medel: { n: 'Medel', om: 'Måltal upp till 400, tre eller fyra tal', tid: 60 }, svar: { n: 'Svår', om: 'Som på tv: måltal upp till 999, minst fyra tal, och ni väljer själva stora och små', tid: 60 }, geni: { n: 'Geni', om: 'Måltal över 300 som kräver fem eller sex tal', tid: 90 },
};
const SMA = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10];
/** Sex tal och ett måltal som passar nivån. Utom på Svår går det alltid att lösa exakt. */
export function uppgift(niva: string, stora: number, rng: Rng): { tal: number[]; mal: number; bast: Steg[]; exakt: boolean } {
  for (let f = 0; ; f++) {
    const k = niva === 'latt' ? 0 : niva === 'medel' ? 1 : niva === 'geni' ? pick([1, 2, 2, 3, 4], rng) : stora, tal = [...shuffle([25, 50, 75, 100], rng).slice(0, k), ...shuffle([...SMA], rng).slice(0, 6 - k)], { n, steg } = losAlla(tal);
    const [lo, hi, a, b] = niva === 'latt' ? [12, 99, 2, 3] : niva === 'medel' ? [101, 400, 3, 4] : niva === 'geni' ? [301, 999, 5, 6] : [101, 999, 0, 6];
    const ok = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((m) => (niva === 'svar' ? n[m] === 0 || n[m] >= 4 : n[m] >= a && n[m] <= b)); if (!ok.length && f < 20) continue;
    const mal = ok.length ? pick(ok, rng) : 101; let d = 0; while (!steg[mal - d] && !steg[mal + d]) d++; return { tal, mal, bast: (steg[mal - d] ?? steg[mal + d])!, exakt: d === 0 };
  }
}
