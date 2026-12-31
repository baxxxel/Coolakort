import { Base, Game, fromPids, must, ranking, shuffle } from '../types';

export const SPECTRA: [string, string][] = [
  ['Kallt', 'Varmt'], ['Underskattat', 'Överskattat'], ['Billigt', 'Dyrt'], ['Dålig vana', 'Bra vana'], ['Vardag', 'Fest'],
  ['Mjukt', 'Hårt'], ['Lätt att stava till', 'Svårt att stava till'], ['Luktar gott', 'Luktar illa'], ['Onödigt', 'Livsviktigt'],
  ['Tråkigt jobb', 'Drömjobb'], ['Ofarligt', 'Livsfarligt'], ['Töntigt', 'Coolt'], ['Barnsligt', 'Vuxet'], ['Romantiskt', 'Oromantiskt'],
  ['Dålig present', 'Bra present'], ['Passar i badrummet', 'Passar i köket'], ['Snabbt', 'Långsamt'], ['Tyst', 'Högljutt'],
  ['Osvenskt', 'Svenskt'], ['Sommar', 'Vinter'], ['Nyttigt', 'Onyttigt'], ['Kan göras ensam', 'Kräver sällskap'], ['Lagligt', 'Borde vara olagligt'],
  ['Dålig film', 'Mästerverk'], ['Ser gott ut', 'Smakar gott'], ['Lågstatus', 'Högstatus'], ['Går att låna ut', 'Lånar man aldrig ut'],
  ['Pinsamt', 'Att vara stolt över'], ['Finns i alla hem', 'Finns i inget hem'], ['Förkrossande', 'Bagatell'], ['Frukost', 'Middag'],
  ['Kort', 'Långt'], ['Runt', 'Kantigt'], ['Lätt att bära', 'Tungt att bära'], ['Glöms snabbt', 'Minns man för alltid'],
  ['Naturligt', 'Konstgjort'], ['Dåligt på en första dejt', 'Bra på en första dejt'], ['Går sönder direkt', 'Håller för evigt'],
  ['Sötsak', 'Salt snacks'], ['Hör hemma på landet', 'Hör hemma i stan'], ['Omodernt', 'Trendigt'], ['Tar en minut', 'Tar en livstid'],
  ['Behöver ingen talang', 'Kräver talang'], ['Avslappnande', 'Stressande'], ['Dåligt husdjur', 'Bra husdjur'], ['Snål', 'Generös'],
  ['Pizzan klarar sig utan', 'Hör hemma på pizza'], ['Säger man till chefen', 'Säger man aldrig till chefen'], ['Skurk', 'Hjälte'],
  ['Dansar man inte till', 'Fyller dansgolvet'], ['Liten sak att bråka om', 'Värt att bråka om'], ['Mysigt', 'Läskigt'], ['Lat', 'Flitigt'],
  ['Vetenskap', 'Vidskepelse'], ['Får plats i fickan', 'Får inte plats i huset'], ['Föråldrad uppfinning', 'Framtidens uppfinning'],
  ['Bäst nykter', 'Bäst på fest'], ['Privat', 'Berättar man för alla'], ['Smakar ingenting', 'Smakar för mycket'], ['Lätt att förklara', 'Omöjligt att förklara'],
];
const BANDS: [number, number][] = [[3, 4], [8, 3], [13, 2]];
const points = (target: number, v: number) => BANDS.find(([w]) => Math.abs(target - v) <= w)?.[1] ?? 0;

interface S extends Base {
  phase: 'clue' | 'guess' | 'counter' | 'reveal' | 'over'; teams: string[][] | null; order: string[]; ti: number; total: number;
  psychic: string; deck: number[]; card: number; swapped: boolean; target: number; clue: string;
  dials: Record<string, number>; locked: Record<string, boolean>; teamDial: number; counter?: 'L' | 'R';
  gained: Record<string, number>; scores: Record<string, number>; teamScores: number[];
}
const teamOf = (s: S, p: string) => (s.teams ? s.teams.findIndex((t) => t.includes(p)) : -1);
const activeTeam = (s: S) => s.ti % 2;
function start(s: S, rng: () => number) {
  s.psychic = s.teams ? s.teams[activeTeam(s)][((s.ti / 2) | 0) % s.teams[activeTeam(s)].length] : s.order[s.ti % s.order.length];
  if (!s.deck.length) s.deck = shuffle(SPECTRA.map((_, i) => i), rng);
  s.card = s.deck.pop()!; s.target = 4 + Math.floor(rng() * 93); s.clue = ''; s.swapped = false;
  s.dials = {}; s.locked = {}; s.teamDial = 50; s.counter = undefined; s.gained = {}; s.phase = 'clue'; s.wake = undefined; s.last = undefined;
}
const guessers = (s: S) => (s.teams ? s.teams[activeTeam(s)] : s.pids).filter((p) => p !== s.psychic);

export const vaglangd: Game<S> = {
  id: 'vaglangd', name: 'Wavelength', min: 2, max: 16, cat: 'fest',
  blurb: 'En ser målet och ger en ledtråd. Resten vrider visaren.',
  rules: [
    'Ledtrådsgivaren ser var målet ligger mellan två motsatser och ger en ledtråd.',
    'Alla andra ställer sin visare där de tror att målet är. Närmast mitten ger 4 poäng, sedan 3 och 2.',
    'Ledtrådsgivaren får lika mycket som den bästa gissaren.',
    'I lag vrider laget samma visare. Motståndarna gissar sedan om målet ligger till vänster eller höger för 1 poäng.',
  ],
  drinkRules: ['Helt fel: 1 klunk', 'Mitt i prick: dela ut 1 klunk', 'Alla helt fel: ledtrådsgivaren dricker 2'],
  options: [
    { id: 'mode', label: 'Spelsätt', choices: [['solo', 'Alla mot alla'], ['lag', 'Två lag (minst 4)']], def: 'solo' },
    { id: 'laps', label: 'Alla mot alla: varv', choices: [[1, '1'], [2, '2'], [3, '3']], def: 2 },
  ],
  live: { laps: (s, v) => { if (!s.teams) s.total = s.pids.length * v; } },
  init(pids, o, ctx) {
    const order = shuffle([...pids], ctx.rng);
    const team = o.mode === 'lag' && pids.length >= 4;
    const s = {
      pids, teams: team ? [order.filter((_, i) => i % 2 === 0), order.filter((_, i) => i % 2)] : null, order, ti: 0, total: team ? 0 : pids.length * +o.laps,
      deck: [], scores: fromPids(pids, () => 0), teamScores: [0, 0],
    } as unknown as S;
    start(s, ctx.rng);
    return s;
  },
  view(s, pid) {
    const show = s.phase === 'reveal' || s.phase === 'over' || pid === s.psychic;
    const { deck, target, dials, ...pub } = s;
    return {
      ...pub, spectrum: SPECTRA[s.card], target: show ? target : null, bands: BANDS,
      dials: s.phase === 'reveal' || s.phase === 'over' ? dials : pid && pid in dials ? { [pid]: dials[pid] } : {},
      guessers: guessers(s), team: pid ? teamOf(s, pid) : -1, activeTeam: s.teams ? activeTeam(s) : -1,
    };
  },
  waiting: (s) =>
    s.phase === 'clue' ? [s.psychic]
      : s.phase === 'guess' ? guessers(s).filter((p) => !s.locked[p])
        : s.phase === 'counter' ? s.teams![1 - activeTeam(s)] : [],
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'reveal'); return this.tick!(s, ctx); }
    if (a.t === 'swap') {
      must(s.phase === 'clue' && pid === s.psychic && !s.swapped, 'Du kan bara byta kort en gång');
      const clue = s.ti; start(s, ctx.rng); s.ti = clue; s.swapped = true; return;
    }
    if (a.t === 'clue') {
      must(s.phase === 'clue' && pid === s.psychic);
      s.clue = String(a.text ?? '').trim().slice(0, 60); s.phase = 'guess'; return;
    }
    if (a.t === 'dial') {
      must(s.phase === 'guess' && guessers(s).includes(pid) && !s.locked[pid]);
      const v = Math.max(0, Math.min(100, Number(a.v))); must(Number.isFinite(v));
      if (s.teams) s.teamDial = v; else s.dials[pid] = v;
      return;
    }
    if (a.t === 'lock') {
      must(s.phase === 'guess' && guessers(s).includes(pid) && !s.locked[pid]);
      if (s.teams) { s.phase = 'counter'; return; }
      s.dials[pid] ??= 50; s.locked[pid] = true;
      if (guessers(s).every((p) => s.locked[p])) reveal(s, ctx);
      return;
    }
    if (a.t === 'counter') {
      must(s.phase === 'counter' && teamOf(s, pid) === 1 - activeTeam(s) && (a.side === 'L' || a.side === 'R'));
      s.counter = a.side; reveal(s, ctx); return;
    }
    must(false);
  },
  tick(s, ctx) {
    const done = s.teams ? Math.max(...s.teamScores) >= 10 && s.teamScores[0] !== s.teamScores[1] : s.ti + 1 >= s.total;
    if (done) {
      s.wake = undefined; s.phase = 'over';
      if (s.teams) {
        const w = s.teamScores[0] > s.teamScores[1] ? 0 : 1;
        s.teams[1 - w].forEach((p) => ctx.drink(p, 2, 'Laget förlorade'));
        s.over = { winners: s.teams[w], rows: [w, 1 - w].flatMap((t) => s.teams![t].map((pid) => ({ pid, score: `Lag ${t + 1}: ${s.teamScores[t]} p` }))) };
      } else s.over = ranking(s.pids, (p) => s.scores[p]);
      return;
    }
    s.ti++; start(s, ctx.rng);
  },
  shared: (s) => !!s.teams && (s.phase === 'guess' || s.phase === 'counter'),
  bot(s, pid, ctx) {
    const lv = ctx.lv ?? 2, miss = [80, 44, 20][lv - 1];
    if (s.phase === 'clue') return { t: 'clue', text: `Ungefär ${Math.round(s.target / 10) * 10} av 100` };
    if (s.phase === 'counter') return { t: 'counter', side: (ctx.rng() < (lv === 3 ? 0.8 : 0.5)) === (s.target < s.teamDial) ? 'L' : 'R' };
    // Boten kan inte tolka ledtrådar, så den chansar i närheten.
    if (s.teams) return ctx.rng() < 0.5 && s.teamDial === 50 ? { t: 'dial', v: clamp(s.target + (ctx.rng() - 0.5) * miss) } : { t: 'lock' };
    return pid in s.dials ? { t: 'lock' } : { t: 'dial', v: clamp(s.target + (ctx.rng() - 0.5) * miss) };
  },
};
const clamp = (v: number) => Math.max(0, Math.min(100, v));
function reveal(s: S, ctx: any) {
  const g = guessers(s);
  if (s.teams) {
    const t = activeTeam(s), p = points(s.target, s.teamDial);
    s.teamScores[t] += p;
    g.forEach((x) => (s.gained[x] = p));
    const right = p < 4 && ((s.target < s.teamDial) === (s.counter === 'L'));
    if (right) s.teamScores[1 - t]++;
    s.last = `Lag ${t + 1} får ${p} p${right ? `, lag ${2 - t} får 1 p` : ''}`;
    if (!p) s.teams[t].forEach((x) => ctx.drink(x, 1, 'Helt fel ute'));
    if (p === 4) ctx.give(s.psychic, 2, 'Mitt i prick');
  } else {
    for (const p of g) {
      const n = points(s.target, s.dials[p]);
      s.gained[p] = n; s.scores[p] += n;
      if (!n) ctx.drink(p, 1, 'Helt fel ute');
      if (n === 4) ctx.give(p, 1, 'Mitt i prick');
    }
    const top = Math.max(...g.map((p) => s.gained[p]));
    s.gained[s.psychic] = top; s.scores[s.psychic] += top;
    if (!top) ctx.drink(s.psychic, 2, 'Ingen förstod ledtråden');
    s.last = top === 4 ? 'Mitt i prick!' : top ? undefined : 'Ingen kom i närheten';
  }
  s.phase = 'reveal'; s.wake = ctx.now + 25000;
}
