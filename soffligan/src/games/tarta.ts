import { Base, Game, after, fromPids, isInt, must, pick, shuffle } from '../types';

/** Egna figurer, gömmor och platser. Kort 0–6 är personer, 7–12 saker och 13–20 platser. */
export const NAMN = ['Moster Vivi', 'Grannen Börje', 'Kusin Tindra', 'DJ Mackan', 'Farbror Sixten', 'Bagar-Lisa', 'Brevbärar-Pelle', 'Barnvagnen', 'Hattasken', 'Gitarrfodralet', 'Kylväskan', 'Sparken', 'Tvättkorgen', 'Bastun', 'Vinden', 'Växthuset', 'Garaget', 'Båthuset', 'Jordkällaren', 'Lekstugan', 'Tvättstugan'];
export const DELAR: [string, number, number][] = [['Vem?', 0, 7], ['I vad?', 7, 13], ['Var?', 13, 21]];
export const slag = (c: number) => (c < 7 ? 0 : c < 13 ? 1 : 2);
/** Meningen som en fråga eller lösning blir. */
export const mening = (q: number[]) => `${NAMN[q[0]]}, ${NAMN[q[1]].toLowerCase()} och ${NAMN[q[2]].toLowerCase()}`;
/** card är hemligt: bara frågaren och den som visade får se det. */
export interface Rad { by: string; q: number[]; pass: string[]; shown: string | null; card: number | null }
interface S extends Base { phase: 'play' | 'show' | 'seen' | 'over'; hands: Record<string, number[]>; sol: number[]; turn: string; out: string[]; log: Rad[]; asked: string | null; auto: boolean; wrong: { by: string; q: number[] } | null }
const alla = NAMN.map((_, i) => i);
const triple = (q: any): q is number[] => Array.isArray(q) && q.length === 3 && q.every((c, i) => isInt(c, 0, 20) && slag(c) === i);

/**
 * Vad går att veta säkert? 1 har kortet, -1 har det inte. '_' är lösningen.
 * Nivå 1 ser bara egna och visade kort, 2 även vilka som saknade kort, 3 drar alla slutsatser.
 */
export function solve(pids: string[], counts: Record<string, number>, me: string, hand: number[], log: Rad[], lv: number) {
  const all = [...pids, '_'], k: Record<string, number[]> = fromPids(all, () => alla.map(() => 0)); let ch = true;
  const set = (p: string, c: number, v: number) => { if (k[p][c]) return; k[p][c] = v; ch = true; if (v === 1) for (const o of all) if (o !== p) set(o, c, -1); };
  for (const c of alla) set(me, c, hand.includes(c) ? 1 : -1);
  for (const e of log) { if (lv > 1) for (const p of e.pass) for (const c of e.q) set(p, c, -1); if (e.shown && e.card !== null) set(e.shown, e.card, 1); }
  while (ch) {
    ch = false;
    for (const [, a, b] of DELAR) { const r = alla.slice(a, b), left = r.filter((c) => k._[c] !== -1); if (left.length === 1) set('_', left[0], 1); const y = r.find((c) => k._[c] === 1); if (y !== undefined) for (const c of r) if (c !== y) set('_', c, -1); }
    if (lv > 1) for (const c of alla) if (pids.every((p) => k[p][c] === -1)) set('_', c, 1);
    if (lv < 3) continue;
    for (const c of alla) { const can = all.filter((p) => k[p][c] !== -1); if (can.length === 1) set(can[0], c, 1); }
    for (const e of log) if (e.shown && e.card === null) { const can = e.q.filter((c) => k[e.shown!][c] !== -1); if (can.length === 1) set(e.shown, can[0], 1); }
    for (const p of pids) { const yes = alla.filter((c) => k[p][c] === 1), can = alla.filter((c) => k[p][c] !== -1); if (yes.length === counts[p]) for (const c of can) set(p, c, -1); else if (can.length === counts[p]) for (const c of can) set(p, c, 1); }
  }
  return k;
}
const mask = (e: Rad, pid: string | null): Rad => ({ ...e, card: pid && (e.by === pid || e.shown === pid) ? e.card : null });
/** Platsen måste bytas från din förra fråga. */
const senast = (s: { log: Rad[] }, p: string) => { for (let i = s.log.length - 1; i >= 0; i--) if (s.log[i].by === p) return s.log[i].q[2]; return null; };
function nasta(s: S) { let n = after(s.pids, s.turn); while (s.out.includes(n)) n = after(s.pids, n); s.turn = n; s.phase = 'play'; s.asked = null; }
function slut(s: S, w: string, ctx: any) {
  s.phase = 'over'; s.asked = null; ctx.give(w, 3, 'Löste fallet'); s.last = `Det var ${NAMN[s.sol[0]]}. Tårtan smugglades ut med hjälp av ${NAMN[s.sol[1]].toLowerCase()} och låg i ${NAMN[s.sol[2]].toLowerCase()}.`;
  s.over = { winners: [w], rows: [w, ...s.pids.filter((p) => p !== w && !s.out.includes(p)), ...[...s.out].reverse()].map((pid) => ({ pid, score: pid === w ? (s.out.length === s.pids.length - 1 ? 'Sist kvar' : 'Löste fallet') : s.out.includes(pid) ? 'Pekade fel' : 'Hann inte' })) };
}

export const tarta: Game<S> = {
  id: 'tarta', name: 'Tårtkuppen', min: 3, max: 7, cat: 'brade',
  like: 'Cluedo', blurb: 'Någon tog tårtan. Fråga, uteslut och peka ut tjuven först.',
  rules: ['Tårtan är borta. Tre hemliga kort visar vem som tog den, vad den smugglades ut i och var den är gömd.', 'De andra 18 korten delas ut. Har du ett kort på handen är det alltså inte en del av svaret.', 'På din tur frågar du om en person, en sak och en plats. Platsen måste vara en annan än i din förra fråga.', 'Nästa person i tur som har något av korten visar ett av dem, bara för dig. Har den flera väljer den själv vilket.', 'Alla ser vem som saknade korten och vem som visade ett, men inte vilket.', 'Du får fråga om kort du själv har, för att lura de andra eller för att testa resten.', 'När du är säker pekar du ut tjuven på din tur, före eller efter din fråga. Rätt på alla tre vinner.', 'Pekar du fel är du ute, men du visar fortfarande kort när någon frågar. Är bara en kvar vinner den.', 'Bocka av i anteckningsboken på mobilen. Tryck på en ruta för att byta mellan nej, ja och kanske.'],
  drinkRules: ['Pekar ut fel: 3 klunkar', 'Ingen kan visa något kort: frågaren delar ut 1 klunk', 'Vinnaren delar ut 3 klunkar'],
  options: [{ id: 'auto', label: 'Anteckningar', choices: [['ja', 'Fylls i åt dig'], ['nej', 'Skriv själv']], def: 'ja' }],
  live: { auto: (s, v) => { s.auto = v === 'ja'; } },
  init(pids, o, ctx) {
    const sol = DELAR.map(([, a, b]) => a + Math.floor(ctx.rng() * (b - a))), d = shuffle(alla.filter((c) => !sol.includes(c)), ctx.rng), hands = fromPids(pids, () => [] as number[]), turn = pick(pids, ctx.rng);
    // Den som börjar får korten sist, så att den som har färst kort börjar.
    let p = after(pids, turn); for (const c of d) { hands[p].push(c); p = after(pids, p); } for (const q of pids) hands[q].sort((a, b) => a - b);
    return { pids, phase: 'play', hands, sol, turn, out: [], log: [], asked: null, auto: o.auto !== 'nej', wrong: null };
  },
  view(s, pid) {
    const { hands, sol, log, ...pub } = s;
    return { ...pub, hand: pid ? hands[pid] ?? null : null, counts: fromPids(s.pids, (p) => hands[p].length), log: log.map((e) => mask(e, pid)), avoid: pid && hands[pid] ? senast(s, pid) : null, sol: s.over ? sol : null };
  },
  waiting: (s) => (s.phase === 'show' ? [s.asked!] : s.phase === 'over' ? [] : [s.turn]),
  act(s, pid, a, ctx) {
    if (s.phase === 'show') {
      const e = s.log[s.log.length - 1]; must(a.t === 'show' && s.asked === pid, 'Vänta på din tur'); must(e.q.includes(a.c) && s.hands[pid].includes(a.c), 'Visa ett av korten frågan gällde');
      e.shown = pid; e.card = a.c; s.asked = null; s.phase = 'seen'; s.last = `${ctx.name(pid)} visade ett kort för ${ctx.name(e.by)}`; return;
    }
    must((s.phase === 'play' || s.phase === 'seen') && s.turn === pid, 'Vänta på din tur');
    if (a.t === 'done') { must(s.phase === 'seen'); nasta(s); s.last = undefined; return; }
    must(triple(a.q), 'Välj en person, en sak och en plats'); const q = [...a.q] as number[]; s.wrong = null;
    if (a.t === 'peka') {
      if (q.every((c, i) => c === s.sol[i])) return slut(s, pid, ctx);
      s.out.push(pid); s.wrong = { by: pid, q }; ctx.drink(pid, 3, 'Pekade ut fel'); const left = s.pids.filter((p) => !s.out.includes(p)); if (left.length === 1) return slut(s, left[0], ctx);
      s.last = `${ctx.name(pid)} pekade ut fel och är ute`; nasta(s); return;
    }
    must(a.t === 'ask' && s.phase === 'play', 'Du har redan frågat'); must(q[2] !== senast(s, pid), 'Välj en annan plats än i din förra fråga');
    const e: Rad = { by: pid, q, pass: [], shown: null, card: null }; let p = after(s.pids, pid); while (p !== pid && !q.some((c) => s.hands[p].includes(c))) { e.pass.push(p); p = after(s.pids, p); }
    s.log.push(e); if (p !== pid) { s.phase = 'show'; s.asked = p; s.last = undefined; return; }
    s.phase = 'seen'; s.last = 'Ingen kunde visa något kort!'; ctx.give(pid, 1, 'Ingen kunde visa');
  },
  bot(s, pid, ctx) {
    const lv = ctx.lv ?? 2, log = s.log.map((e) => mask(e, pid)), hand = s.hands[pid];
    if (s.phase === 'show') { const e = s.log[s.log.length - 1], can = e.q.filter((c) => hand.includes(c)), old = can.filter((c) => s.log.some((x) => x.by === e.by && x.shown === pid && x.card === c)); return { t: 'show', c: pick(lv > 1 && old.length ? old : can, ctx.rng) }; }
    const k = solve(s.pids, fromPids(s.pids, (p) => s.hands[p].length), pid, hand, log, lv), svar = DELAR.map(([, a, b]) => alla.slice(a, b).find((c) => k._[c] === 1));
    if (svar.every((c) => c !== undefined)) return { t: 'peka', q: svar }; if (s.phase === 'seen') return { t: 'done' };
    const no = senast(s, pid);
    return { t: 'ask', q: DELAR.map(([, a, b], i) => {
      const r = alla.slice(a, b).filter((c) => i < 2 || c !== no), open = r.filter((c) => k._[c] === 0), own = r.filter((c) => hand.includes(c) || k._[c] === 1);
      if (svar[i] !== undefined) return pick(own.length && lv > 1 ? own : r, ctx.rng); if (!open.length) return pick(own.length ? own : r, ctx.rng);
      if (lv === 1) return pick(ctx.rng() < 0.7 ? open : r, ctx.rng);
      // Fråga om det som flest andra redan saknar, där ligger svaret närmast.
      const w = (c: number) => s.pids.filter((p) => k[p][c] === -1).length + ctx.rng() * 0.9; return [...open].sort((x, y) => w(y) - w(x))[0];
    }) };
  },
};
