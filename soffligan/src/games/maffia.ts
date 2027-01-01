import { Base, Game, must, pick, shuffle } from '../types';

export type Roll = 'maffia' | 'polis' | 'lakare' | 'bybo';
export const ROLL: Record<Roll, { n: string; t: string }> = {
  maffia: { n: 'Maffia', t: 'Välj ett offer varje natt. Låtsas vara oskyldig på dagen.' }, polis: { n: 'Polis', t: 'Varje natt får du veta om en person är med i maffian.' },
  lakare: { n: 'Läkare', t: 'Varje natt skyddar du en person. Inte samma två nätter i rad.' }, bybo: { n: 'Bybo', t: 'Lista ut vilka som är maffia och rösta bort dem.' },
};
interface S extends Base {
  phase: 'roll' | 'natt' | 'morgon' | 'dag' | 'rost' | 'dom' | 'over'; roles: Record<string, Roll>; dead: string[]; night: number; show: boolean; mins: number; ready: string[]; picks: Record<string, string>; votes: Record<string, string>;
  /** Polisens svar, i ordning. */
  clues: { p: string; bad: boolean }[]; shield: string | null; fell: string | null; ends: number; winner: 'maffia' | 'byn' | null;
}
const lev = (s: S) => s.pids.filter((p) => !s.dead.includes(p)), bov = (s: S, p: string) => s.roles[p] === 'maffia';
/** Hur många som är maffia vid ett visst antal spelare. */
export const antal = (n: number) => (n < 7 ? 1 : n < 10 ? 2 : n < 14 ? 3 : 4);
const SAGOR = ['{x} syntes aldrig mer till. Kaffet stod fortfarande varmt på bordet.', '{x} öppnade dörren för fel person i natt.', '{x} har lämnat byn för gott, och inte frivilligt.', 'Brevbäraren hittade bara {x}s ena toffel.', 'Ljuset var tänt hos {x} hela natten, men ingen var hemma.', '{x} vek in på fel gata.'];
function natt(s: S, ctx: any) { s.phase = 'natt'; s.night++; s.picks = {}; s.votes = {}; s.ready = []; s.fell = null; s.last = undefined; s.ends = s.wake = ctx.now + 90000; }
function valda(s: S, ids: string[], ctx: any) { const n = new Map<string, number>(); for (const p of ids) if (s.picks[p]) n.set(s.picks[p], (n.get(s.picks[p]) ?? 0) + 1); const m = Math.max(0, ...n.values()); return m ? pick([...n].filter((x) => x[1] === m).map((x) => x[0]), ctx.rng) : null; }
function gryning(s: S, ctx: any) {
  const L = lev(s), mål = valda(s, L.filter((p) => bov(s, p)), ctx), doc = L.find((p) => s.roles[p] === 'lakare'), cop = L.find((p) => s.roles[p] === 'polis'), skydd = doc ? s.picks[doc] ?? null : null;
  if (cop && s.picks[cop]) s.clues.push({ p: s.picks[cop], bad: bov(s, s.picks[cop]) }); s.shield = skydd; s.phase = 'morgon'; s.ends = s.wake = ctx.now + 14000;
  if (!mål) { s.last = 'Natten var lugn. Alla vaknade.'; return; } if (mål === skydd) { s.last = 'Någon attackerades i natt, men läkaren hann fram. Alla lever!'; return; }
  s.fell = mål; s.dead.push(mål); s.last = pick(SAGOR, ctx.rng).replace('{x}', ctx.name(mål)); ctx.drink(mål, 2, 'Togs av maffian');
}
function slut(s: S, ctx: any) {
  const L = lev(s), m = L.filter((p) => bov(s, p)).length, w = m === 0 ? 'byn' : m * 2 >= L.length ? 'maffia' : null; if (!w) return false; s.winner = w; s.phase = 'over'; s.wake = undefined;
  const win = s.pids.filter((p) => bov(s, p) === (w === 'maffia')); for (const p of win) ctx.give(p, 1, 'Vann'); s.last = w === 'byn' ? 'Maffian är avslöjad. Byn vann!' : 'Maffian har tagit över byn!';
  s.over = { winners: win, rows: [...win, ...s.pids.filter((p) => !win.includes(p))].map((pid) => ({ pid, score: ROLL[s.roles[pid]].n + (s.dead.includes(pid) ? ', utslagen' : '') })) }; return true;
}
function dom(s: S, ctx: any) {
  const n = new Map<string, number>(); for (const p of Object.values(s.votes)) n.set(p, (n.get(p) ?? 0) + 1); const m = Math.max(0, ...n.values()), top = [...n].filter((x) => x[1] === m).map((x) => x[0]); s.phase = 'dom'; s.ends = s.wake = ctx.now + 16000;
  if (top.length !== 1 || top[0] === 'ingen') { s.fell = null; s.last = top.length > 1 ? 'Lika många röster. Ingen åker ut.' : 'Byn valde att inte rösta ut någon.'; return; }
  const x = top[0]; s.fell = x; s.dead.push(x); s.last = `Byn röstade ut ${ctx.name(x)}${s.show ? (bov(s, x) ? ', som var maffia!' : ', som var oskyldig.') : '.'}`; ctx.drink(x, 2, 'Röstades ut'); if (s.show && !bov(s, x)) for (const p of s.pids) if (s.votes[p] === x) ctx.drink(p, 1, 'Röstade ut en oskyldig');
}
export const maffia: Game<S> = {
  id: 'maffia', name: 'Maffia', min: 5, max: 16, cat: 'fest', people: true, blurb: 'Hemliga roller i en liten by. Avslöja maffian innan den tar över.',
  rules: ['Alla får en hemlig roll på mobilen. Visa den inte för någon.', 'På natten gör alla ett val på mobilen samtidigt. Maffian väljer ett offer, polisen undersöker en person och läkaren skyddar en. Bybor pekar ut en misstänkt, så att ingen ser vem som har en roll.', 'På morgonen berättar TV:n vad som hänt.', 'På dagen diskuterar ni vem som är misstänkt. Mer än hälften av de levande kan starta röstningen i förtid.', 'Den med flest röster åker ut. Vid lika åker ingen ut, och ni får också rösta på ingen.', 'Den som är utslagen får inte säga något mer.', 'Byn vinner när all maffia är ute. Maffian vinner när den är minst lika många som de andra.'],
  drinkRules: ['Togs av maffian eller röstades ut: 2 klunkar', 'Röstade ut en oskyldig: 1 klunk, om rollerna visas', 'Varje vinnare delar ut 1 klunk'],
  options: [{ id: 'mins', label: 'Tid att diskutera', choices: [[2, '2 min'], [3, '3 min'], [5, '5 min'], [10, '10 min']], def: 3 }, { id: 'extra', label: 'Roller', multi: true, choices: [['polis', 'Polis'], ['lakare', 'Läkare']], def: 'polis,lakare' }, { id: 'show', label: 'Visa rollen när någon åker ut', choices: [['ja', 'Ja'], ['nej', 'Nej']], def: 'ja' }],
  live: { mins: (s, v) => { s.mins = v; } },
  init(pids, o, ctx) {
    const extra = String(o.extra).split(',') as Roll[], r: Roll[] = [...Array<Roll>(antal(pids.length)).fill('maffia'), ...extra]; while (r.length < pids.length) r.push('bybo'); const m = shuffle([...pids], ctx.rng);
    return { pids, phase: 'roll', roles: Object.fromEntries(m.map((p, i) => [p, r[i]])) as Record<string, Roll>, dead: [], night: 0, show: o.show !== 'nej', mins: +o.mins, ready: [], picks: {}, votes: {}, clues: [], shield: null, fell: null, ends: ctx.now + 90000, wake: ctx.now + 90000, winner: null };
  },
  view(s, pid) {
    const { roles, picks, votes, clues, shield, ...pub } = s, r = pid ? roles[pid] ?? null : null, over = !!s.over, maf = r === 'maffia';
    return { ...pub, count: antal(s.pids.length), kinds: [...new Set(Object.values(roles))], role: r, mates: maf ? s.pids.filter((p) => roles[p] === 'maffia') : null, pick: pid ? picks[pid] ?? null : null, matePicks: maf && s.phase === 'natt' ? Object.fromEntries(Object.entries(picks).filter(([p]) => roles[p] === 'maffia')) : null, clues: r === 'polis' ? clues : null, avoid: r === 'lakare' ? shield : null,
      valt: Object.keys(picks).length, done: s.phase === 'natt' ? [] : s.phase === 'rost' ? Object.keys(votes) : s.ready, vote: pid ? votes[pid] ?? null : null, votes: s.phase === 'dom' || over ? votes : null, known: over ? roles : s.show ? Object.fromEntries(s.dead.map((p) => [p, roles[p]])) : {} };
  },
  hush: (s) => s.phase === 'natt',
  waiting: (s) => (s.phase === 'roll' ? s.pids.filter((p) => !s.ready.includes(p)) : s.phase === 'natt' ? lev(s).filter((p) => !(p in s.picks)) : s.phase === 'rost' ? lev(s).filter((p) => !(p in s.votes)) : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'morgon' || s.phase === 'dom'); return this.tick!(s, ctx); }
    if (a.t === 'redo' && s.phase === 'roll') { if (!s.ready.includes(pid)) s.ready.push(pid); if (s.ready.length === s.pids.length) natt(s, ctx); return; }
    must(!s.dead.includes(pid), 'Du är utslagen'); const L = lev(s);
    if (a.t === 'redo') { must(s.phase === 'dag'); if (!s.ready.includes(pid)) s.ready.push(pid); if (s.ready.length * 2 > L.length) this.tick!(s, ctx); return; }
    if (a.t === 'pick') {
      must(s.phase === 'natt'); must(L.includes(a.p), 'Välj någon som är kvar'); const r = s.roles[pid]; must(r === 'lakare' || a.p !== pid, 'Välj någon annan'); must(r !== 'maffia' || !bov(s, a.p), 'Ni är på samma sida'); must(r !== 'lakare' || a.p !== s.shield, 'Inte samma person två nätter i rad');
      // Maffian får ändra sig tills alla valt, så att de kan enas.
      must(r === 'maffia' || !(pid in s.picks), 'Du har redan valt'); s.picks[pid] = a.p; if (L.every((p) => p in s.picks)) gryning(s, ctx); return;
    }
    must(a.t === 'vote' && s.phase === 'rost'); must(!(pid in s.votes), 'Du har redan röstat'); must(a.p === 'ingen' || (L.includes(a.p) && a.p !== pid), 'Välj någon som är kvar'); s.votes[pid] = a.p; if (L.every((p) => p in s.votes)) dom(s, ctx);
  },
  tick(s, ctx) {
    if (s.phase === 'roll') return natt(s, ctx); if (s.phase === 'natt') return gryning(s, ctx); if (s.phase === 'rost') return dom(s, ctx);
    if (s.phase === 'morgon') { if (slut(s, ctx)) return; s.phase = 'dag'; s.ready = []; s.last = undefined; s.ends = s.wake = ctx.now + s.mins * 60000; return; }
    if (s.phase === 'dag') { s.phase = 'rost'; s.votes = {}; s.ends = s.wake = ctx.now + 60000; return; }
    if (s.phase === 'dom' && !slut(s, ctx)) natt(s, ctx);
  },
  // Bara för den som tappat kontakten, annars stannar spelet.
  bot(s, pid, ctx) {
    if (s.phase === 'roll') return { t: 'redo' }; const L = lev(s).filter((p) => p !== pid), r = s.roles[pid]; if (s.phase === 'rost') return { t: 'vote', p: ctx.rng() < 0.3 ? 'ingen' : pick(r === 'maffia' && L.some((p) => !bov(s, p)) ? L.filter((p) => !bov(s, p)) : L, ctx.rng) };
    const mates = s.pids.filter((p) => bov(s, p)).map((p) => s.picks[p]).filter(Boolean); if (r === 'maffia') return { t: 'pick', p: mates[0] ?? pick(L.filter((p) => !bov(s, p)), ctx.rng) };
    const o = r === 'lakare' ? [...L, pid].filter((p) => p !== s.shield) : r === 'polis' ? L.filter((p) => !s.clues.some((c) => c.p === p)) : L; return { t: 'pick', p: pick(o.length ? o : L, ctx.rng) };
  },
};
