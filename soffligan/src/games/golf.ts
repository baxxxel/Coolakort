import { BANOR, Kf, kvar, sla } from '../golf';
import { Base, Game, fromPids, must, ranking, shuffle } from '../types';

export const MAX = 8;
interface Boll { x: number; y: number; n: number; klar: boolean; shot: { at: number; kf: Kf[]; t: number; i: boolean; blot: boolean } | null }
interface S extends Base { phase: 'play' | 'show' | 'over'; holes: number[]; h: number; balls: Record<string, Boll>; roll: Record<string, number>; total: Record<string, number>; kort: Record<string, number[]>; ends: number }
const bana = (s: S) => BANOR[s.holes[s.h]];
function ny(s: S, ctx: any) { const [x, y] = bana(s).start; s.phase = 'play'; s.balls = fromPids(s.pids, () => ({ x, y, n: 0, klar: false, shot: null })); s.roll = {}; s.last = undefined; s.ends = ctx.now + 150000; vak(s); }
/** Nästa gång något händer: en boll stannar eller tiden är slut. */
function vak(s: S) { s.wake = Math.min(s.ends, ...Object.values(s.roll)); }
function klart(s: S, ctx: any) {
  if (!s.pids.every((p) => s.balls[p].klar) || Object.keys(s.roll).length) return vak(s); const n = (p: string) => s.balls[p].n; for (const p of s.pids) { s.total[p] += n(p); s.kort[p].push(n(p)); }
  const min = Math.min(...s.pids.map(n)), max = Math.max(...s.pids.map(n)), top = s.pids.filter((p) => n(p) === min); for (const p of s.pids) if (n(p) === 1) ctx.give(p, 3, 'Hål i ett'); if (max > min) for (const p of s.pids) if (n(p) === max) ctx.drink(p, 1, 'Flest slag på hålet');
  s.last = min === 1 ? `Hål i ett: ${top.map(ctx.name).join(', ')}!` : `${top.map(ctx.name).join(', ').replace(/, ([^,]*)$/, ' och $1')} bäst på ${min} slag`; s.phase = 'show'; s.ends = s.wake = ctx.now + 15000;
}
export const golf: Game<S> = {
  id: 'golf', name: 'Soffgolf', min: 1, max: 10, cat: 'fest', blurb: 'Minigolf från soffan. Sikta på mobilen, se bollen rulla på TV:n.',
  rules: ['Alla spelar samma hål samtidigt, så ingen behöver vänta på sin tur. Bollarna går igenom varandra.', 'Dra bakåt på mobilen som en slangbella och släpp. Ju längre du drar, desto hårdare slag.', 'Går bollen för fort rullar den över hålet.', 'Sand bromsar bollen. Hamnar du i vattnet får du ett extra slag och börjar om där du stod.', `Efter ${MAX} slag är hålet slut för dig. Alla har två och en halv minut per hål.`, 'Minst antal slag efter sista hålet vinner.'],
  drinkRules: ['Flest slag på hålet: 1 klunk', 'I vattnet: 1 klunk', 'Hål i ett: dela ut 3 klunkar'],
  options: [{ id: 'holes', label: 'Antal hål', choices: [[3, '3'], [5, '5'], [9, '9']], def: 5 }],
  init(pids, o, ctx) { const all = BANOR.map((_, i) => i), old = (ctx.seen?.('golf') ?? []).map(Number), mix = shuffle([...all], ctx.rng).sort((a, b) => old.indexOf(a) - old.indexOf(b)), holes = mix.slice(0, +o.holes).sort((a, b) => a - b); holes.forEach((h) => ctx.mark?.('golf', String(h))); const s = { pids, holes, h: 0, total: fromPids(pids, () => 0), kort: fromPids(pids, () => []) } as unknown as S; ny(s, ctx); return s; },
  view(s) { const { roll, wake, holes, ...pub } = s; return { ...pub, hole: holes[s.h], of: holes.length, rolling: Object.keys(roll), done: s.pids.filter((p) => s.balls[p].klar && !(p in roll)) }; },
  waiting: (s) => (s.phase === 'play' ? s.pids.filter((p) => !s.balls[p].klar && !(p in s.roll)) : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'show'); return this.tick!(s, ctx); } must(a.t === 'slag' && s.phase === 'play', 'Hålet är slut'); const b = s.balls[pid]; if (s.roll[pid] <= ctx.now) delete s.roll[pid]; must(!b.klar, 'Du är klar med hålet'); must(!(pid in s.roll), 'Vänta tills bollen stannat'); must(Number.isFinite(a.a) && Number.isFinite(a.p) && a.p >= 0 && a.p <= 1, 'Sikta först');
    const r = sla(bana(s), [b.x, b.y], a.a, a.p); b.n++; b.shot = { at: ctx.now, kf: r.kf, t: r.t, i: r.i, blot: r.blot }; if (r.blot) { b.n++; ctx.drink(pid, 1, 'Plask!'); } else { b.x = r.x; b.y = r.y; } b.n = Math.min(b.n, MAX); if (r.i || b.n >= MAX) b.klar = true; s.roll[pid] = ctx.now + Math.ceil(r.t * 1000) + 250; vak(s);
  },
  tick(s, ctx) {
    if (s.phase === 'show') { if (s.h >= s.holes.length - 1) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.total[p], 'slag', true); return; } s.h++; return ny(s, ctx); } if (s.phase !== 'play') return;
    for (const p of Object.keys(s.roll)) if (s.roll[p] <= ctx.now) delete s.roll[p]; if (ctx.now >= s.ends) { for (const p of s.pids) if (!s.balls[p].klar) { s.balls[p].klar = true; s.balls[p].n = MAX; } s.roll = {}; } klart(s, ctx);
  },
  bot(s, pid, ctx) {
    const b = s.balls[pid], h = bana(s), lv = (ctx.lv ?? 2) - 1, rak = Math.atan2(h.hal[1] - b.y, h.hal[0] - b.x); let best = { a: rak, p: 0.5, w: 1e9 };
    for (let i = 0; i < [6, 18, 40][lv]; i++) { const a = i % 3 === 0 ? rak + (ctx.rng() - 0.5) * 0.3 : ctx.rng() * 2 * Math.PI, p = 0.1 + ctx.rng() * 0.9, r = sla(h, [b.x, b.y], a, p), w = r.i ? -10 : r.blot ? 500 : kvar(h, r.x, r.y); if (w < best.w) best = { a, p, w }; }
    const brus = (ctx.rng() - 0.5) * [0.16, 0.05, 0.012][lv]; return { t: 'slag', a: best.a + brus, p: Math.max(0.03, Math.min(1, best.p * (1 + brus))) };
  },
};
