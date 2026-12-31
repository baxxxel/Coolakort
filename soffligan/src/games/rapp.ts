import { RAPP, RAPP_BOT, ROLIG, ROLIG_BOT } from '../ord';
import { Base, Game, fromPids, isInt, must, norm, pick, ranking, shuffle, text } from '../types';

interface Opt { by: string[]; text: string; truth?: boolean }
interface S extends Base {
  phase: 'write' | 'vote' | 'reveal' | 'over'; fun: boolean; deck: number[]; round: number; rounds: number; texts: Record<string, string>; opts: Opt[];
  votes: Record<string, number>; scores: Record<string, number>; gained: Record<string, number>;
}
const word = (s: S) => (s.fun ? [ROLIG[s.deck[0]], ''] : RAPP[s.deck[0]]);
const deal = (s: S) => { s.phase = 'write'; s.texts = {}; s.opts = []; s.votes = {}; s.gained = {}; s.wake = undefined; s.last = undefined; };

export const rapp: Game<S> = {
  id: 'rapp', name: 'Rappakalja', min: 3, max: 12, cat: 'fest',
  blurb: 'Hitta på en trovärdig förklaring till ett konstigt ord, eller skriv det roligaste svaret.',
  rules: ['Rappakalja: TV:n visar ett ovanligt ord. Alla skriver en påhittad förklaring på mobilen.', 'Sedan visas alla förklaringar tillsammans med den riktiga, och alla röstar på den de tror på.', 'Du får 2 poäng för rätt svar och 1 poäng för varje person som går på din bluff.', 'Roligast vinner: alla svarar på samma fråga och röstar på det bästa svaret. Du får 1 poäng per röst och 1 extra om du fick flest.'],
  drinkRules: ['Går på en bluff: 1 klunk', 'Ingen hittar rätt förklaring: alla dricker 1', 'Lurar minst två: dela ut 1 klunk'],
  options: [{ id: 'mode', label: 'Läge', choices: [['rapp', 'Rappakalja'], ['fun', 'Roligast vinner']], def: 'rapp' }, { id: 'rounds', label: 'Rundor', choices: [[5, '5'], [8, '8'], [12, '12']], def: 5 }],
  live: { rounds: (s, v) => { s.rounds = v; } },
  init(pids, o, ctx) {
    const fun = o.mode === 'fun', s = { pids, fun, deck: shuffle([...(fun ? ROLIG : RAPP).keys()], ctx.rng), round: 1, rounds: +o.rounds, scores: fromPids(pids, () => 0) } as unknown as S;
    deal(s); return s;
  },
  view(s, pid) {
    const { deck, texts, opts, votes, ...pub } = s, open = s.phase === 'reveal' || s.phase === 'over';
    return { ...pub, word: word(s)[0], truth: open ? word(s)[1] : null, mine: pid ? texts[pid] ?? null : null, done: Object.keys(s.phase === 'write' ? texts : votes), vote: pid ? votes[pid] ?? null : null,
      opts: opts.map((x) => (open ? { ...x, votes: s.pids.filter((p) => votes[p] === opts.indexOf(x)) } : { text: x.text, own: !!pid && x.by.includes(pid) })) };
  },
  waiting: (s) => (s.phase === 'write' ? s.pids.filter((p) => !(p in s.texts)) : s.phase === 'vote' ? s.pids.filter((p) => !(p in s.votes)) : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'reveal'); return this.tick!(s, ctx); }
    if (a.t === 'write') {
      must(s.phase === 'write'); const t = text(a.text, 90); must(t.length > 1, 'Skriv något'); must(s.fun || norm(t) !== norm(word(s)[1]), 'Oj, det är det rätta svaret! Hitta på något annat.');
      s.texts[pid] = t; if (!s.pids.every((p) => p in s.texts)) return;
      const m = new Map<string, Opt>(); for (const p of s.pids) { const k = norm(s.texts[p]) || p, x = m.get(k); if (x) x.by.push(p); else m.set(k, { by: [p], text: s.texts[p] }); }
      s.opts = shuffle([...m.values(), ...(s.fun ? [] : [{ by: [], text: word(s)[1], truth: true }])], ctx.rng); s.phase = 'vote'; 
      // Skrev alla samma sak finns inget att rösta på.
      if (s.pids.some((p) => s.opts.every((x) => x.by.includes(p)))) show(s, ctx);
      return;
    }
    must(a.t === 'vote' && s.phase === 'vote' && isInt(a.i, 0, s.opts.length - 1)); must(!s.opts[a.i].by.includes(pid), 'Du kan inte rösta på dig själv');
    s.votes[pid] = a.i; if (s.pids.every((p) => p in s.votes)) show(s, ctx);
  },
  tick(s, ctx) {
    if (s.round >= s.rounds) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p]); return; }
    s.round++; s.deck.push(s.deck.shift()!); deal(s); void ctx;
  },
  bot(s, pid, ctx) {
    if (s.phase === 'write') return { t: 'write', text: pick((s.fun ? ROLIG_BOT : RAPP_BOT).filter((x) => !Object.values(s.texts).includes(x)), ctx.rng) };
    const ok = s.opts.map((_, i) => i).filter((i) => !s.opts[i].by.includes(pid)), t = s.opts.findIndex((x) => x.truth);
    return { t: 'vote', i: t >= 0 && ctx.rng() < [0.1, 0.3, 0.6][(ctx.lv ?? 2) - 1] ? t : pick(ok, ctx.rng) };
  },
};
function show(s: S, ctx: any) {
  s.gained = fromPids(s.pids, () => 0); const n = s.opts.map((_, i) => s.pids.filter((p) => s.votes[p] === i).length), top = Math.max(0, ...n);
  s.opts.forEach((x, i) => {
    if (x.truth) s.pids.forEach((p) => { if (s.votes[p] === i) s.gained[p] += 2; else if (p in s.votes) ctx.drink(p, 1, 'Gick på en bluff'); });
    for (const p of x.by) { s.gained[p] += n[i] + (s.fun && n[i] === top && top ? 1 : 0); if (n[i] >= 2) ctx.give(p, 1, s.fun ? 'Roligt svar' : 'Lurade flera'); }
  });
  const t = s.opts.findIndex((x) => x.truth); if (t >= 0 && !n[t]) s.last = 'Ingen hittade rätt förklaring!';
  for (const p of s.pids) s.scores[p] += s.gained[p];
  s.phase = 'reveal'; s.wake = ctx.now + 45000;
}
