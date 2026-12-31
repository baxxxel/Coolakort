import { QUIZ } from '../quiz';
import { Base, Game, fromPids, isInt, must, ranking, shuffle } from '../types';

interface S extends Base { phase: 'read' | 'answer' | 'reveal' | 'over'; alla: boolean; deck: number[]; opts: string[]; round: number; rounds: number; who: string | null; locked: string[]; picks: Record<string, { i: number; at: number }>; start: number; ends: number; scores: Record<string, number>; gained: Record<string, number> }
const q = (s: S) => QUIZ[s.deck[0]];
function deal(s: S, ctx: any) { s.opts = shuffle(q(s).slice(2), ctx.rng); s.phase = 'read'; s.who = null; s.locked = []; s.picks = {}; s.gained = fromPids(s.pids, () => 0); s.start = ctx.now; s.ends = s.wake = ctx.now + (s.alla ? 20000 : 25000); s.last = undefined; }
const show = (s: S, ctx: any) => { s.phase = 'reveal'; s.who = null; s.wake = ctx.now + 9000; };
const add = (s: S, p: string, n: number) => { s.scores[p] += n; s.gained[p] += n; };

export const buzz: Game<S> = {
  id: 'buzz', name: 'Buzzer', min: 1, max: 16, cat: 'fest',
  blurb: 'Frågesport där snabbast på knappen får svara.',
  rules: ['Frågan visas på TV:n. Tryck på den stora knappen på mobilen när du kan svaret.', 'Snabbast får se fyra alternativ och har 10 sekunder på sig.', 'Rätt svar ger 2 poäng. Fel svar ger −1, och de andra får försöka.', 'Alla svarar: alla ser alternativen samtidigt. Rätt svar ger 2 poäng och de tre snabbaste får 3, 2 och 1 extra.'],
  drinkRules: ['Fel svar: 1 klunk', 'Rätt svar på knappen: dela ut 1 klunk'],
  options: [{ id: 'mode', label: 'Läge', choices: [['buzz', 'Snabbast svarar'], ['alla', 'Alla svarar']], def: 'buzz' }, { id: 'rounds', label: 'Frågor', choices: [[10, '10'], [20, '20'], [30, '30']], def: 10 }],
  live: { rounds: (s, v) => { s.rounds = v; } },
  init(pids, o, ctx) { const s = { pids, alla: o.mode === 'alla', deck: shuffle([...QUIZ.keys()], ctx.rng), round: 1, rounds: +o.rounds, scores: fromPids(pids, () => 0) } as unknown as S; deal(s, ctx); return s; },
  view(s, pid) {
    const { deck, opts, picks, start, ...pub } = s, open = s.phase === 'reveal' || s.phase === 'over';
    return { ...pub, topic: q(s)[0], q: q(s)[1], opts: s.alla || s.phase !== 'read' ? opts : null, right: open ? q(s)[2] : null, picks: open ? fromPids(Object.keys(picks), (p) => picks[p].i) : null, done: Object.keys(picks), mine: pid ? picks[pid]?.i ?? null : null };
  },
  waiting: (s) => (s.phase === 'answer' ? [s.who!] : s.phase === 'read' ? s.pids.filter((p) => !s.locked.includes(p) && !s.picks[p]) : []),
  act(s, pid, a, ctx) {
    if (a.t === 'wait') return;
    if (a.t === 'next') { must(s.phase === 'reveal'); return this.tick!(s, ctx); }
    if (a.t === 'buzz') { must(s.phase === 'read' && !s.alla, 'Någon hann före'); must(!s.locked.includes(pid), 'Du har redan svarat'); s.phase = 'answer'; s.who = pid; s.ends = s.wake = ctx.now + 10000; s.last = undefined; return; }
    must(a.t === 'pick' && isInt(a.i, 0, 3)); const ok = s.opts[a.i] === q(s)[2];
    if (s.alla) {
      must(s.phase === 'read' && !s.picks[pid], 'Du har redan svarat'); s.picks[pid] = { i: a.i, at: ctx.now };
      if (s.pids.every((p) => s.picks[p])) this.tick!(s, ctx); return;
    }
    must(s.phase === 'answer' && s.who === pid, 'Någon hann före'); s.picks[pid] = { i: a.i, at: ctx.now };
    if (ok) { add(s, pid, 2); ctx.give(pid, 1, 'Rätt svar'); s.last = `${ctx.name(pid)} svarade rätt!`; return show(s, ctx); }
    miss(s, pid, ctx);
  },
  tick(s, ctx) {
    if (s.phase === 'answer') return miss(s, s.who!, ctx);
    if (s.phase === 'read') {
      if (s.alla) {
        const right = s.pids.filter((p) => s.picks[p] && s.opts[s.picks[p].i] === q(s)[2]).sort((x, y) => s.picks[x].at - s.picks[y].at);
        right.forEach((p, i) => add(s, p, 2 + Math.max(0, 3 - i))); for (const p of s.pids) if (!right.includes(p)) ctx.drink(p, 1, 'Fel svar'); s.last = right.length ? `${ctx.name(right[0])} var snabbast` : 'Ingen hade rätt';
      } else s.last ??= 'Ingen vågade svara';
      return show(s, ctx);
    }
    if (s.round >= s.rounds) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p]); return; }
    s.round++; s.deck.push(s.deck.shift()!); deal(s, ctx);
  },
  bot(s, _pid, ctx) {
    const lv = (ctx.lv ?? 2) - 1;
    if (s.phase === 'read' && !s.alla) return { t: ctx.now - s.start > 3500 && ctx.rng() < [0.08, 0.16, 0.3][lv] ? 'buzz' : 'wait' };
    if (s.phase === 'read' && ctx.rng() < 0.4) return { t: 'wait' };
    return { t: 'pick', i: ctx.rng() < [0.35, 0.6, 0.85][lv] ? s.opts.indexOf(q(s)[2]) : Math.floor(ctx.rng() * 4) };
  },
};
function miss(s: S, pid: string, ctx: any) {
  add(s, pid, -1); ctx.drink(pid, 1, 'Fel svar'); s.locked.push(pid); s.who = null; s.last = `${ctx.name(pid)} svarade fel`;
  if (s.pids.every((p) => s.locked.includes(p))) return show(s, ctx);
  s.phase = 'read'; s.ends = s.wake = ctx.now + 12000;
}
