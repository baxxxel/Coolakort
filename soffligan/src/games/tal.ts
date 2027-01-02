import { Base, Game, after, fromPids, isInt, must, pick, ranking } from '../types';
import { NIVA, Steg, kor, losAlla, narmast, rader, uppgift } from '../tal';

interface Svar { steg: Steg[]; i: number; v: number; d: number }
interface S extends Base { phase: 'val' | 'tid' | 'visa' | 'over'; niva: string; nu: string; round: number; rounds: number; tid: number; turn: string; tal: number[]; mal: number; stora: number; bast: Steg[]; exakt: boolean; svar: Record<string, Svar>; klar: string[]; scores: Record<string, number>; gained: Record<string, number>; start: number; ends: number }
const ORDN = ['latt', 'medel', 'svar', 'geni'];
/** På Stigande börjar det lätt och slutar på Geni, jämnt fördelat över rundorna. */
const nivaNu = (s: S) => (s.niva !== 'stigande' ? s.niva : ORDN[Math.min(3, Math.floor(((s.round - 1) * 4) / s.rounds))]);
function ny(s: S, ctx: any) { s.nu = nivaNu(s); s.svar = {}; s.klar = []; s.gained = fromPids(s.pids, () => 0); s.last = undefined; s.tal = []; if (s.nu !== 'latt') { s.phase = 'val'; s.wake = ctx.now + 20000; } else dela(s, 0, ctx); }
function dela(s: S, stora: number, ctx: any) { const u = uppgift(s.nu, stora, ctx.rng); s.stora = stora; s.tal = u.tal; s.mal = u.mal; s.bast = u.bast; s.exakt = u.exakt; s.phase = 'tid'; s.start = ctx.now + 2500; s.ends = s.wake = s.start + (s.tid || NIVA[s.nu].tid) * 1000; }
function visa(s: S, ctx: any) {
  const med = s.pids.filter((p) => s.svar[p]), d = (p: string) => s.svar[p].d, min = Math.min(999, ...med.map(d)), p = min === 0 ? 10 : min <= 5 ? 7 : min <= 10 ? 5 : 0, top = p ? med.filter((x) => d(x) === min) : [];
  for (const x of top) { s.gained[x] = p; s.scores[x] += p; if (min === 0) ctx.give(x, 2, 'Exakt rätt'); } const samst = s.pids.filter((x) => !s.svar[x]), max = Math.max(0, ...med.map(d)); if (samst.length) samst.forEach((x) => ctx.drink(x, 2, 'Inget svar')); else if (max > min) med.forEach((x) => d(x) === max && ctx.drink(x, 2, 'Längst ifrån'));
  s.last = min === 0 ? (top.length > 1 ? `${top.length} räknade exakt rätt!` : `${ctx.name(top[0])} räknade exakt rätt!`) : top.length ? `${top.length > 2 ? `${top.length} delar på närmast` : `${top.map(ctx.name).join(' och ')} närmast`}, ${min} ifrån` : 'Ingen kom nära'; s.phase = 'visa'; s.wake = ctx.now + 45000;
}
export const tal: Game<S> = {
  id: 'tal', name: 'Talkampen', like: 'Countdown', min: 1, max: 16, cat: 'fest', blurb: 'Sex tal, ett mål och klockan tickar. Vem räknar sig närmast?',
  rules: ['TV:n visar sex tal och ett måltal. Räkna dig så nära målet du kan innan tiden är slut.', 'Tryck på ett tal, ett räknesätt och ett tal till på mobilen, så blir de en ny bricka. Varje tal får användas en gång, och du behöver inte använda alla.', 'Det får inte bli minus eller bråk på vägen.', 'Din bästa bricka sparas av sig själv, så du behöver inte skicka in något.', 'Exakt rätt ger 10 poäng. Högst 5 ifrån ger 7 och högst 10 ifrån ger 5. Bara den som är närmast får poäng, är ni lika får ni alla.', ...ORDN.map((k) => `${NIVA[k].n}: ${NIVA[k].om}.`), 'På Medel, Svår och Geni turas ni om att välja hur många stora och hur många små tal det blir. På Lätt är alla tal små.', 'På Svår går talet ibland inte att nå exakt. På de andra nivåerna går det alltid.', 'Efteråt visar TV:n hur ni räknade och en bra lösning.'],
  drinkRules: ['Längst ifrån, eller inget svar: 2 klunkar', 'Exakt rätt: dela ut 2 klunkar'],
  options: [{ id: 'niva', label: 'Svårighet', choices: [...ORDN.map((k) => [k, NIVA[k].n] as [string, string]), ['stigande', 'Stigande']], def: 'medel' }, { id: 'tid', label: 'Tid', choices: [[0, 'Efter nivå'], [30, '30 s, som på tv'], [60, '1 min'], [120, '2 min']], def: 0 }, { id: 'rounds', label: 'Antal rundor', choices: [[4, '4'], [6, '6'], [8, '8'], [12, '12']], def: 6 }],
  live: { niva: (s, v) => { s.niva = v; }, tid: (s, v) => { s.tid = v; }, rounds: (s, v) => { s.rounds = Math.max(v, s.round); } },
  init(pids, o, ctx) { const s = { pids, niva: String(o.niva), tid: +o.tid, round: 1, rounds: +o.rounds, turn: pick(pids, ctx.rng), scores: fromPids(pids, () => 0) } as unknown as S; ny(s, ctx); return s; },
  view(s, pid) {
    const { svar, bast, exakt, wake, ...pub } = s, open = s.phase === 'visa' || s.phase === 'over';
    return { ...pub, done: s.klar, mine: pid && svar[pid] ? svar[pid].steg : null, facit: open ? { rader: rader(s.tal, bast, s.tal.length + bast.length - 1), exakt } : null, svar: open ? Object.fromEntries(Object.entries(svar).map(([p, x]) => [p, { v: x.v, d: x.d, rader: rader(s.tal, x.steg, x.i) }])) : null };
  },
  waiting: (s) => (s.phase === 'val' ? [s.turn] : s.phase === 'tid' ? s.pids.filter((p) => !s.klar.includes(p)) : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'visa'); return this.tick!(s, ctx); } if (a.t === 'stora') { must(s.phase === 'val' && pid === s.turn, 'Någon annan väljer'); must(isInt(a.n, 0, 4), 'Välj 0 till 4'); return dela(s, a.n, ctx); }
    must(s.phase === 'tid', 'Tiden är slut'); must(!s.klar.includes(pid), 'Du har redan låst ditt svar');
    if (a.steg) { const k = kor(s.tal, a.steg); must(k, 'Uträkningen stämmer inte'); const { i, v } = narmast(s.tal, a.steg, s.mal), d = Math.abs(v - s.mal), old = s.svar[pid]; if (!old || d < old.d) s.svar[pid] = { steg: a.steg, i, v, d }; }
    if (a.klar || s.svar[pid]?.d === 0) { must(s.svar[pid], 'Räkna ut något först'); s.klar.push(pid); if (s.klar.length === s.pids.length) visa(s, ctx); }
  },
  tick(s, ctx) { if (s.phase === 'val') return dela(s, pick([1, 2], ctx.rng), ctx); if (s.phase === 'tid') return visa(s, ctx); if (s.phase !== 'visa') return; if (s.round >= s.rounds) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p]); return; } s.round++; s.turn = after(s.pids, s.turn); ny(s, ctx); },
  bot(s, _pid, ctx) {
    if (s.phase === 'val') return { t: 'stora', n: pick([1, 1, 2, 2, 3], ctx.rng) }; const lv = (ctx.lv ?? 2) - 1, svart = ORDN.indexOf(s.nu);
    // Ibland kommer boten på lösningen, annars hamnar den en bit ifrån.
    const { steg } = losAlla(s.tal), miss = ctx.rng() < [0.35, 0.6, 0.92][lv] - svart * [0.1, 0.12, 0.07][lv] ? 0 : 1 + Math.floor(ctx.rng() * [18, 9, 4][lv]); for (let d = miss; d < 400; d++) { const x = steg[s.mal - d] ?? steg[s.mal + d]; if (x?.length) return { t: 'svar', steg: x, klar: true }; } return { t: 'svar', steg: [], klar: true };
  },
};
