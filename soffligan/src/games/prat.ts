import { HEMLIGT, PLATSER } from '../ord';
import { Base, Game, fromPids, must, pick, ranking, shuffle } from '../types';

const most = (pids: string[], votes: Record<string, string>) => { const n = (p: string) => Object.values(votes).filter((x) => x === p).length, r = [...pids].sort((a, b) => n(b) - n(a)); return n(r[0]) > n(r[1]) ? r[0] : null; };

// ---------- Bedragaren ----------
interface B extends Base { phase: 'talk' | 'vote' | 'guess' | 'reveal' | 'over'; topic: string; word: string; opts: string[]; bad: string[]; order: string[]; votes: Record<string, string>; out: string | null; hint: boolean; two: boolean; round: number; rounds: number; scores: Record<string, number>; gained: Record<string, number>; used: string[]; guess?: string }
function dealB(s: B, rng: () => number) {
  const [topic, words] = pick(HEMLIGT, rng), w = shuffle(words.filter((x) => !s.used.includes(x)), rng); s.topic = topic; s.word = w[0] ?? pick(words, rng); s.used.push(s.word);
  s.opts = shuffle([s.word, ...words.filter((x) => x !== s.word).slice(0, 5)], rng); s.order = shuffle([...s.pids], rng); s.bad = shuffle([...s.pids], rng).slice(0, s.two && s.pids.length >= 6 ? 2 : 1);
  s.votes = {}; s.out = null; s.gained = {}; s.guess = undefined; s.phase = 'talk'; s.last = undefined; s.wake = undefined;
}
function endB(s: B, ctx: any) {
  const caught = !!s.out && s.bad.includes(s.out), right = caught && s.guess === s.word; s.gained = fromPids(s.pids, () => 0);
  for (const p of s.pids) {
    if (s.bad.includes(p)) { s.gained[p] = caught ? (right ? 1 : 0) : 2; if (caught && !right) ctx.drink(p, 2, 'Blev avslöjad'); if (!caught) ctx.give(p, 2, 'Kom undan'); }
    else { s.gained[p] = (caught && !right ? 1 : 0) + (s.bad.includes(s.votes[p]) ? 1 : 0); if (!caught) ctx.drink(p, 1, 'Bedragaren kom undan'); }
    s.scores[p] += s.gained[p];
  }
  s.last = caught ? (right ? 'Avslöjad, men gissade rätt ord!' : 'Bedragaren är avslöjad!') : s.out ? 'Fel person! Bedragaren kom undan.' : 'Oavgjort i röstningen. Bedragaren kom undan.';
  s.phase = 'reveal'; s.wake = ctx.now + 40000;
}
export const bedrag: Game<B> = {
  id: 'bedrag', name: 'Bedragaren', min: 3, max: 16, cat: 'fest', people: true,
  blurb: 'Alla utom en får samma hemliga ord. Lista ut vem som bluffar.',
  rules: ['Alla får samma hemliga ord på mobilen, utom bedragaren som bara får veta att hen är bedragare.', 'I turordning säger alla ett ord som hör ihop med det hemliga ordet. Var inte för tydlig, då förstår bedragaren.', 'Kör gärna två varv. Sedan röstar alla på vem de tror är bedragaren.', 'Blir bedragaren avslöjad får hen en sista chans att gissa ordet.', 'Poäng: 2 till en bedragare som kommer undan, 1 om hen gissar ordet. Annars 1 till alla andra. Rätt röst ger alltid 1.'],
  drinkRules: ['Avslöjad bedragare: 2 klunkar', 'Bedragaren kommer undan: alla andra 1 klunk, bedragaren delar ut 2'],
  options: [{ id: 'rounds', label: 'Rundor', choices: [[3, '3'], [5, '5'], [10, '10']], def: 5 }, { id: 'hint', label: 'Bedragaren får veta ämnet', choices: [['ja', 'Ja'], ['nej', 'Nej']], def: 'ja' }, { id: 'two', label: 'Antal bedragare', choices: [['nej', 'En'], ['ja', 'Två, från 6 spelare']], def: 'nej' }],
  live: { rounds: (s, v) => { s.rounds = v; }, hint: (s, v) => { s.hint = v === 'ja'; }, two: (s, v) => { s.two = v === 'ja'; } },
  init(pids, o, ctx) { const s = { pids, hint: o.hint === 'ja', two: o.two === 'ja', round: 1, rounds: +o.rounds, scores: fromPids(pids, () => 0), used: [] } as unknown as B; dealB(s, ctx.rng); return s; },
  view(s, pid) {
    const { word, bad, votes, used, topic, opts, ...pub } = s, open = s.phase === 'reveal' || s.phase === 'over', me = !!pid && bad.includes(pid);
    return { ...pub, count: bad.length, imp: pid ? me : null, word: open || (pid && !me && s.pids.includes(pid)) ? word : null, topic: open || s.hint || (pid && !me) ? topic : null, bad: open || s.phase === 'guess' ? bad : null, votes: open ? votes : null, voted: Object.keys(votes), vote: pid ? votes[pid] ?? null : null, opts: s.phase === 'guess' && pid === s.out ? opts : null };
  },
  waiting: (s) => (s.phase === 'vote' ? s.pids.filter((p) => !s.votes[p]) : s.phase === 'guess' ? [s.out!] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'reveal'); return this.tick!(s, ctx); }
    if (a.t === 'tovote') { must(s.phase === 'talk'); s.phase = 'vote'; s.wake = undefined; return; }
    if (a.t === 'vote') {
      must(s.phase === 'vote' && s.pids.includes(a.p) && a.p !== pid, 'Rösta på någon annan'); s.votes[pid] = a.p; if (!s.pids.every((p) => s.votes[p])) return;
      s.out = most(s.pids, s.votes); if (s.out && s.bad.includes(s.out)) s.phase = 'guess'; else endB(s, ctx); return;
    }
    must(a.t === 'guess' && s.phase === 'guess' && pid === s.out && s.opts.includes(a.w)); s.guess = a.w; endB(s, ctx);
  },
  tick(s, ctx) { if (s.round >= s.rounds) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p]); return; } s.round++; dealB(s, ctx.rng); },
  bot: (s, pid, ctx) => (s.phase === 'guess' ? { t: 'guess', w: pick(s.opts, ctx.rng) } : { t: 'vote', p: pick(s.pids.filter((p) => p !== pid), ctx.rng) }),
};

// ---------- Spyfall ----------
interface F extends Base { phase: 'play' | 'accuse' | 'final' | 'reveal' | 'over'; place: string; spy: string; first: string; ends: number; left: number; mins: number; by: string | null; who: string | null; votes: Record<string, string>; used: string[]; accused: string[]; round: number; rounds: number; scores: Record<string, number>; gained: Record<string, number> }
function dealF(s: F, ctx: any) {
  s.place = pick(PLATSER.filter((x) => !s.used.includes(x)), ctx.rng); s.used.push(s.place); s.spy = pick(s.pids, ctx.rng); s.first = pick(s.pids, ctx.rng); s.ends = s.wake = ctx.now + s.mins * 60000; s.left = 0; s.by = s.who = null; s.votes = {}; s.accused = []; s.gained = {}; s.phase = 'play'; s.last = undefined;
}
function endF(s: F, ctx: any, spyWins: boolean, why: string, spyPts = 2) {
  s.gained = fromPids(s.pids, (p) => (p === s.spy ? (spyWins ? spyPts : 0) : spyWins ? 0 : 1)); if (!spyWins && s.by && s.who === s.spy && s.by !== s.spy) s.gained[s.by]++;
  for (const p of s.pids) { s.scores[p] += s.gained[p]; if (spyWins !== (p === s.spy)) ctx.drink(p, p === s.spy ? 2 : 1, p === s.spy ? 'Spionen åkte fast' : 'Spionen vann'); }
  s.last = why; s.phase = 'reveal'; s.wake = ctx.now + 40000;
}
export const spyfall: Game<F> = {
  id: 'spyfall', name: 'Spyfall', min: 3, max: 12, cat: 'fest', people: true,
  blurb: 'Alla vet var ni är, utom spionen. Fråga er fram innan tiden är ute.',
  rules: ['Alla får se en hemlig plats på mobilen, utom spionen. TV:n visar tiden och vem som börjar.', 'Den som börjar ställer en fråga om platsen till valfri person, till exempel "Vad har man på sig här?". Den som svarat ställer nästa fråga, men inte tillbaka till samma person.', 'Tror du att du vet vem spionen är? Anklaga på mobilen. Klockan stannar och alla andra röstar. Alla måste vara överens för att fälla någon. Du får anklaga en gång per runda.', 'Spionen kan när som helst avslöja sig och gissa platsen.', 'När tiden är slut röstar alla. Flest röster fälls.', 'Poäng: 1 till alla utom spionen om hen fälls, och 1 extra till den som anklagade. Spionen får 2 om hen klarar sig och 3 om hen gissar rätt plats.'],
  drinkRules: ['Spionen åker fast: spionen dricker 2', 'Spionen vinner: alla andra dricker 1'],
  options: [{ id: 'mins', label: 'Tid per runda', choices: [[4, '4 min'], [6, '6 min'], [8, '8 min']], def: 6 }, { id: 'rounds', label: 'Rundor', choices: [[2, '2'], [3, '3'], [5, '5']], def: 3 }],
  live: { mins: (s, v) => { s.mins = v; }, rounds: (s, v) => { s.rounds = v; } },
  init(pids, o, ctx) { const s = { pids, mins: +o.mins, round: 1, rounds: +o.rounds, scores: fromPids(pids, () => 0), used: [] } as unknown as F; dealF(s, ctx); return s; },
  view(s, pid) {
    const { place, spy, votes, used, ...pub } = s, open = s.phase === 'reveal' || s.phase === 'over', me = pid === spy;
    return { ...pub, isSpy: pid ? me : null, place: open || (pid && !me && s.pids.includes(pid)) ? place : null, spy: open ? spy : null, votes: open || s.phase === 'accuse' ? votes : null, voted: Object.keys(votes), vote: pid ? votes[pid] ?? null : null, places: PLATSER };
  },
  waiting: (s) => (s.phase === 'accuse' ? s.pids.filter((p) => p !== s.who && !s.votes[p]) : s.phase === 'final' ? s.pids.filter((p) => !s.votes[p]) : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'reveal'); return this.tick!(s, ctx); }
    if (a.t === 'place') { must((s.phase === 'play' || s.phase === 'final') && pid === s.spy && PLATSER.includes(a.p), 'Bara spionen kan gissa platsen'); s.by = null; return endF(s, ctx, a.p === s.place, a.p === s.place ? `Spionen gissade rätt: ${a.p}` : `Spionen gissade fel: ${a.p}`, 3); }
    if (a.t === 'accuse') { must(s.phase === 'play' && s.pids.includes(a.p) && a.p !== pid); must(!s.accused.includes(pid), 'Du har redan anklagat någon den här rundan'); s.accused.push(pid); s.by = pid; s.who = a.p; s.votes = { [pid]: 'ja' }; s.left = Math.max(1000, s.ends - ctx.now); s.phase = 'accuse'; s.wake = undefined; return; }
    must(a.t === 'vote');
    if (s.phase === 'accuse') {
      must(pid !== s.who && (a.v === 'ja' || a.v === 'nej'), 'Du kan inte rösta om dig själv'); s.votes[pid] = a.v; if (!s.pids.every((p) => p === s.who || s.votes[p])) return;
      if (Object.values(s.votes).every((x) => x === 'ja')) return endF(s, ctx, s.who !== s.spy, s.who === s.spy ? `${ctx.name(s.spy)} var spionen!` : `${ctx.name(s.who!)} var oskyldig`);
      s.last = `${ctx.name(s.who!)} klarade sig`; s.phase = 'play'; s.votes = {}; s.by = s.who = null; s.ends = s.wake = ctx.now + s.left; return;
    }
    must(s.phase === 'final' && s.pids.includes(a.v) && a.v !== pid, 'Rösta på någon annan'); s.votes[pid] = a.v; if (!s.pids.every((p) => s.votes[p])) return;
    const w = most(s.pids, s.votes); s.by = null; s.who = w; endF(s, ctx, w !== s.spy, w === s.spy ? `${ctx.name(s.spy)} var spionen!` : w ? `${ctx.name(w)} var oskyldig` : 'Ni kunde inte enas');
  },
  tick(s, ctx) {
    if (s.phase === 'play') { s.phase = 'final'; s.votes = {}; s.last = 'Tiden är ute, rösta!'; return; }
    if (s.round >= s.rounds) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p]); return; }
    s.round++; dealF(s, ctx);
  },
  bot: (s, pid, ctx) => ({ t: 'vote', v: s.phase === 'accuse' ? (ctx.rng() < 0.5 ? 'ja' : 'nej') : pick(s.pids.filter((p) => p !== pid), ctx.rng) }),
};
