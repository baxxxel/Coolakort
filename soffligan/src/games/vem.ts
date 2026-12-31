import { DECKS, deckOf } from '../decks';
import { Base, Game, after, fromPids, isInt, must, pick, ranking } from '../types';

interface S extends Base {
  phase: 'ask' | 'answer' | 'roundEnd' | 'over'; secret: Record<string, number>; down: Record<string, number[]>;
  turn: string; need: number;
  /** Valt tema, och leken som används just nu. */
  theme?: string; deck?: string; wins: Record<string, number>;
  /** q = id på färdig fråga, null = ställd högt i rummet */
  log: { pid: string; text: string; q: string | null; yes: boolean | null; guess?: number }[];
}
const people = (s: S) => deckOf(s.deck).people, questions = (s: S) => deckOf(s.deck).questions;
const deal = (s: S, rng: () => number) => {
  s.deck = s.theme === 'slump' ? pick(DECKS.filter((d) => d.id !== s.deck), rng).id : s.theme;
  s.secret = fromPids(s.pids, () => Math.floor(rng() * people(s).length));
  s.down = fromPids(s.pids, () => []); s.log = []; s.phase = 'ask'; s.wake = undefined; s.last = undefined;
};
export const vem: Game<S> = {
  id: 'vem', name: 'Vem där?', min: 2, max: 2, cat: 'brade',
  like: 'Vem är det?', blurb: 'Ställ ja- och nejfrågor och ringa in motståndarens person. Välj tema eller slumpa.',
  rules: ['Ni har varsin hemlig person. Ställ en fråga per tur: välj en färdig fråga eller fråga högt.', 'Fäll ner dem som inte stämmer.', 'Gissa när du är säker. Fel gissning kostar turen.'],
  drinkRules: ['Fel gissning: 2 klunkar', 'Förlorad omgång: 2 klunkar'],
  options: [{ id: 'theme', label: 'Tema', choices: [['slump', 'Slumpa'], ...DECKS.map((d): [string, string] => [d.id, d.name])], def: 'klassiska' }, { id: 'need', label: 'Först till', choices: [[1, '1 vinst'], [2, '2 vinster'], [3, '3 vinster']], def: 1 }],
  live: { need: (s, v) => { s.need = v; }, theme: (s, v) => { s.theme = v; } },
  init(pids, o, ctx) {
    const s: S = { pids, phase: 'ask', secret: {}, down: {}, turn: pick(pids, ctx.rng), need: +o.need, theme: o.theme, wins: fromPids(pids, () => 0), log: [] };
    deal(s, ctx.rng);
    return s;
  },
  view: (s, pid) => ({
    ...s,
    secret: s.phase === 'roundEnd' || s.phase === 'over' ? s.secret : pid && s.pids.includes(pid) ? { [pid]: s.secret[pid] } : {},
    down: pid && s.down[pid] ? { [pid]: s.down[pid] } : {},
    left: fromPids(s.pids, (p) => people(s).length - s.down[p].length),
  }),
  waiting: (s) => (s.phase === 'ask' ? [s.turn] : s.phase === 'answer' ? [after(s.pids, s.turn)] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'roundEnd'); return this.tick!(s, ctx); }
    if (a.t === 'flip') {
      must(Array.isArray(a.ids) && a.ids.every((i: any) => isInt(i, 0, people(s).length - 1)));
      const d = new Set(s.down[pid]);
      a.ids.forEach((i: number) => (a.down === undefined ? !d.delete(i) : a.down) && d.add(i));
      s.down[pid] = [...d]; return;
    }
    const foe = after(s.pids, pid);
    if (a.t === 'answer') {
      must(s.phase === 'answer' && pid !== s.turn && typeof a.yes === 'boolean');
      s.log[s.log.length - 1].yes = a.yes; s.phase = 'ask'; s.turn = pid; return;
    }
    must(s.phase === 'ask' && s.turn === pid, 'Vänta på din tur');
    if (a.t === 'ask') {
      if (a.q === null) { s.log.push({ pid, text: 'Frågar högt', q: null, yes: null }); s.phase = 'answer'; return; }
      const q = questions(s).find((x) => x.id === a.q); must(q);
      s.log.push({ pid, text: q.text, q: q.id, yes: q.test(people(s)[s.secret[foe]]) });
      s.turn = foe;
    } else if (a.t === 'guess') {
      must(isInt(a.i, 0, people(s).length - 1));
      const yes = s.secret[foe] === a.i;
      s.log.push({ pid, text: `Är det ${people(s)[a.i].name}?`, q: null, yes, guess: a.i });
      if (!yes) {
        s.last = `${ctx.name(pid)} gissade fel på ${people(s)[a.i].name}`;
        ctx.drink(pid, 2, 'Fel gissning');
        if (!s.down[pid].includes(a.i)) s.down[pid].push(a.i);
        s.turn = foe; return;
      }
      s.last = `${ctx.name(pid)} gissade rätt: ${people(s)[a.i].name}`;
      s.wins[pid]++; ctx.drink(foe, 2, 'Blev avslöjad');
      if (s.wins[pid] >= s.need) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.wins[p], 'v'); return; }
      s.turn = foe; s.phase = 'roundEnd'; s.wake = ctx.now + 15000;
    } else must(false);
  },
  tick: (s, ctx) => deal(s, ctx.rng),
  bot(s, pid, ctx) {
    if (s.phase === 'answer') return { t: 'answer', yes: ctx.rng() < 0.5 };
    const foe = after(s.pids, pid);
    const facts = s.log.filter((l) => l.pid === pid && l.yes !== null);
    const left = people(s).map((_, i) => i).filter((i) => facts.every((l) =>
      l.guess !== undefined ? l.guess !== i : l.q ? questions(s).find((q) => q.id === l.q)!.test(people(s)[i]) === l.yes : true));
    void foe;
    const lv = ctx.lv ?? 2;
    // Lätt: chansar för tidigt och ställer ibland onödiga frågor.
    if (lv === 1 && left.length > 2 && ctx.rng() < 0.5) return ctx.rng() < 0.4 ? { t: 'guess', i: pick(left, ctx.rng) } : { t: 'ask', q: pick(questions(s), ctx.rng).id };
    if (left.length <= 2) return { t: 'guess', i: pick(left, ctx.rng) };
    const good = questions(s).map((q) => ({ q, n: left.filter((i) => q.test(people(s)[i])).length })).filter((x) => x.n && x.n < left.length)
      .sort((a, b) => Math.abs(a.n - left.length / 2) - Math.abs(b.n - left.length / 2));
    return good.length ? { t: 'ask', q: good[Math.floor(ctx.rng() * Math.min([99, 4, 1][lv - 1], good.length))].q.id } : { t: 'guess', i: pick(left, ctx.rng) };
  },
};
