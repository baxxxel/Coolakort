import { FLOCK } from '../ord';
import { Base, Game, fromPids, isInt, must, norm, pick, shuffle, text } from '../types';

interface S extends Base { phase: 'write' | 'judge' | 'reveal' | 'over'; deck: number[]; round: number; goal: number; texts: Record<string, string>; groups: string[][]; scores: Record<string, number>; gained: string[]; cow: string | null; lone: string | null }
const deal = (s: S) => { s.phase = 'write'; s.texts = {}; s.groups = []; s.gained = []; s.lone = null; s.wake = undefined; s.last = undefined; };

export const flock: Game<S> = {
  id: 'flock', name: 'Herd Mentality', min: 3, max: 16, cat: 'fest',
  blurb: 'Svara som flocken. Poäng till dem som skrev det vanligaste svaret.',
  rules: ['TV:n ställer en fråga och alla skriver ett svar i hemlighet. Försök svara som du tror att de flesta gör.', 'Lika svar hamnar i samma grupp. Skrev någon samma sak på ett annat sätt slår ni ihop grupperna på mobilen.', 'Den största gruppen får 1 poäng var. Är två grupper lika stora får ingen poäng.', 'Var du den enda som var ensam om sitt svar får du den rosa kon. Den kan du bara bli av med när någon annan får den, och med kon kan du inte vinna.', 'Först till målet utan ko vinner.'],
  drinkRules: ['Får den rosa kon: 2 klunkar', 'Utanför flocken: 1 klunk'],
  options: [{ id: 'goal', label: 'Först till', choices: [[5, '5'], [8, '8'], [12, '12']], def: 8 }],
  live: { goal: (s, v) => { s.goal = v; } },
  init(pids, o, ctx) { const s = { pids, deck: shuffle([...FLOCK.keys()], ctx.rng), round: 1, goal: +o.goal, scores: fromPids(pids, () => 0), cow: null } as unknown as S; deal(s); return s; },
  view(s, pid) { const { deck, texts, ...pub } = s; return { ...pub, q: FLOCK[deck[0]][0], done: Object.keys(texts), mine: pid ? texts[pid] ?? null : null, texts: s.phase === 'write' ? null : texts }; },
  waiting: (s) => (s.phase === 'write' ? s.pids.filter((p) => !(p in s.texts)) : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'reveal'); return this.tick!(s, ctx); }
    if (a.t === 'write') {
      must(s.phase === 'write'); const t = text(a.text, 30); must(t, 'Skriv något'); s.texts[pid] = t; if (!s.pids.every((p) => p in s.texts)) return;
      const m = new Map<string, string[]>(); for (const p of s.pids) { const k = norm(s.texts[p]) || s.texts[p]; m.set(k, [...(m.get(k) ?? []), p]); }
      s.groups = [...m.values()].sort((x, y) => y.length - x.length); s.phase = 'judge'; s.wake = ctx.now + 45000; return;
    }
    must(s.phase === 'judge');
    if (a.t === 'merge') { must(isInt(a.a, 0, s.groups.length - 1) && isInt(a.b, 0, s.groups.length - 1) && a.a !== a.b); const g = [...s.groups[a.a], ...s.groups[a.b]]; s.groups = [...s.groups.filter((_, i) => i !== a.a && i !== a.b), g].sort((x, y) => y.length - x.length); s.wake = ctx.now + 45000; return; }
    if (a.t === 'split') { must(isInt(a.a, 0, s.groups.length - 1) && s.groups[a.a].length > 1); const g = s.groups[a.a]; s.groups = [...s.groups.filter((x) => x !== g), ...g.map((p) => [p])].sort((x, y) => y.length - x.length); s.wake = ctx.now + 45000; return; }
    must(a.t === 'ok'); this.tick!(s, ctx);
  },
  tick(s, ctx) {
    if (s.phase === 'judge') {
      const g = s.groups, big = g[0].length > 1 && g[0].length > (g[1]?.length ?? 0) ? g[0] : [], lone = g.filter((x) => x.length === 1);
      s.gained = big; for (const p of big) s.scores[p]++; s.lone = lone.length === 1 ? lone[0][0] : null;
      if (s.lone && s.lone !== s.cow) { s.cow = s.lone; ctx.drink(s.lone, 2, 'Fick den rosa kon'); }
      if (big.length) for (const p of s.pids) if (!big.includes(p) && p !== s.lone) ctx.drink(p, 1, 'Utanför flocken');
      s.last = big.length ? `Flocken svarade ${s.texts[big[0]]}` : 'Ingen flock den här gången'; s.phase = 'reveal'; s.wake = ctx.now + 30000; return;
    }
    const w = s.pids.filter((p) => s.scores[p] >= s.goal && p !== s.cow), best = Math.max(...w.map((p) => s.scores[p]));
    if (w.length || s.round >= FLOCK.length) {
      const r = [...s.pids].sort((a, b) => s.scores[b] - s.scores[a] || +(a === s.cow) - +(b === s.cow));
      s.phase = 'over'; s.over = { winners: w.length ? w.filter((p) => s.scores[p] === best) : [r.find((p) => p !== s.cow)!], rows: r.map((pid) => ({ pid, score: `${s.scores[pid]} p${pid === s.cow ? ', har kon' : ''}` })) }; return;
    }
    s.round++; s.deck.push(s.deck.shift()!); deal(s);
  },
  bot(s, _pid, ctx) { const a = FLOCK[s.deck[0]][1], lv = ctx.lv ?? 2; return { t: 'write', text: ctx.rng() < [0.3, 0.55, 0.8][lv - 1] ? a[0] : pick(a, ctx.rng) }; },
};
