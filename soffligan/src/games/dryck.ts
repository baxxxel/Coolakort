import { Base, Card, Ctx, Game, after, deck52, fromPids, isInt, must, pick, rank, ranking, shuffle, suit, text } from '../types';
import { SANNING } from '../sanning';

/** Gemensamt för dricklekarna: egen klunkräkning, utrop på TV:n och hur hett det är (0 till 1). */
export interface Hets extends Base { sips: Record<string, number>; heat: number; rop?: { id: number; t: string }; spann?: boolean }
export const ropa = (s: Hets, t: string) => { s.rop = { id: (s.rop?.id ?? 0) + 1, t }; };
export const dr = (s: Hets, ctx: Ctx, p: string, n: number, why: string) => { s.sips[p] += n; ctx.drink(p, n, why); };
export const minst = (s: Hets) => { const r = ranking(s.pids, (p) => s.sips[p], '', true); return { winners: r.winners, rows: r.rows.map(({ pid }) => ({ pid, score: `${s.sips[pid]} ${s.sips[pid] === 1 ? 'klunk' : 'klunkar'}` })) }; };
export const bas = (pids: string[]) => ({ pids, sips: fromPids(pids, () => 0), heat: 0 });
export const FARG: Record<string, string> = { K: 'Klöver', R: 'Ruter', H: 'Hjärter', S: 'Spader' };
const KN: Record<number, string> = { 11: 'Knekt', 12: 'Dam', 13: 'Kung', 14: 'Ess' };
export const valor = (r: number) => KN[r] ?? String(r);

// ---------- Hästkapplöpning ----------
interface Lopp extends Hets { phase: 'bet' | 'race' | 'goal' | 'over'; L: number; deck: Card[]; disc: Card[]; side: Card[]; shown: number; pos: Record<string, number>; card: Card | null; flip: Card | null; bets: Record<string, { s: string; n: number }>; round: number; rounds: number; x: number; scores: Record<string, number>; gained: Record<string, number>; ends: number; best: string | null }
function nyttLopp(s: Lopp, ctx: Ctx) { s.phase = 'bet'; s.deck = shuffle(deck52().filter((c) => rank(c) !== 14), ctx.rng); s.side = s.deck.splice(0, s.L); s.disc = []; s.shown = 0; s.pos = { S: 0, H: 0, R: 0, K: 0 }; s.card = s.flip = s.best = null; s.bets = {}; s.gained = fromPids(s.pids, () => 0); s.x = s.round === s.rounds && s.rounds > 1 ? 2 : 1; s.heat = 0; s.spann = false; s.last = undefined; s.ends = s.wake = ctx.now + 40000; if (s.x === 2) ropa(s, 'Sista loppet, dubbelt upp!'); }
export const lopp: Game<Lopp> = {
  id: 'lopp', name: 'Hästkapplöpning', min: 1, max: 16, cat: 'dryck', akta: true, blurb: 'Fyra ess springer i kapp. Satsa på en färg och skrik på din häst.',
  rules: ['De fyra essen är hästar. Alla satsar 1 till 5 klunkar på en färg.', 'Kort vänds ett i taget. Kommer en klöver går klöverhästen ett steg fram, och så vidare.', 'Vid sidan av banan ligger ett kort för varje nivå, med baksidan upp. När alla fyra hästar har passerat en nivå vänds det kortet, och hästen i kortets färg backar ett steg.', 'Den häst som först kommer över mållinjen vinner.', 'Sista loppet är värt dubbelt.'],
  drinkRules: ['Din häst vann: dela ut dubbelt så många klunkar som du satsade', 'Din häst förlorade: drick det du satsade', 'Satsade inte i tid: 2 klunkar', 'Sista loppet räknas allt dubbelt'],
  options: [{ id: 'rounds', label: 'Antal lopp', choices: [[1, '1'], [3, '3'], [5, '5']], def: 3 }, { id: 'L', label: 'Banans längd', choices: [[5, 'Kort'], [7, 'Vanlig'], [10, 'Lång']], def: 7 }],
  init(pids, o, ctx) { const s = { ...bas(pids), L: +o.L, round: 1, rounds: +o.rounds, scores: fromPids(pids, () => 0) } as unknown as Lopp; nyttLopp(s, ctx); return s; },
  view(s, pid) { const { deck, disc, side, bets, wake, ...pub } = s; return { ...pub, sidor: side.map((c, i) => (i < s.shown ? c : '?')), done: Object.keys(bets), mine: pid ? bets[pid] ?? null : null, bets: s.phase === 'bet' ? null : bets, deckLeft: deck.length }; },
  waiting: (s) => (s.phase === 'bet' ? s.pids.filter((p) => !(p in s.bets)) : []),
  act(s, pid, a, ctx) { if (a.t === 'next') { must(s.phase === 'goal'); return this.tick!(s, ctx); } must(a.t === 'bet' && s.phase === 'bet', 'Loppet har börjat'); must(!(pid in s.bets), 'Du har redan satsat'); must(a.s in FARG && isInt(a.n, 1, 5), 'Välj häst och insats'); s.bets[pid] = { s: a.s, n: a.n }; if (s.pids.every((p) => p in s.bets)) { s.phase = 'race'; s.wake = ctx.now + 2200; ropa(s, 'Nu går startskottet!'); } },
  tick(s, ctx) {
    if (s.phase === 'bet') { for (const p of s.pids) if (!(p in s.bets)) dr(s, ctx, p, 2, 'Satsade inte'); s.phase = 'race'; s.wake = ctx.now + 2200; ropa(s, 'Nu går startskottet!'); return; }
    if (s.phase === 'goal') { if (s.round >= s.rounds) { s.phase = 'over'; s.over = ranking(s.pids, (p) => s.scores[p]); return; } s.round++; return nyttLopp(s, ctx); } if (s.phase !== 'race') return;
    const min = Math.min(...Object.values(s.pos)), v = (c: Card) => FARG[suit(c)];
    // Alla har passerat nästa nivå: vänd kortet vid sidan, hästen i den färgen backar.
    if (s.shown < s.L && min > s.shown) { const c = s.side[s.shown++]; s.flip = c; s.card = null; s.pos[suit(c)]--; ropa(s, `${v(c)} backar!`); s.last = `Alla har passerat nivå ${s.shown}. ${v(c)} backar ett steg.`; s.wake = ctx.now + 2600; }
    else {
      if (!s.deck.length) s.deck = shuffle(s.disc.splice(0), ctx.rng); const c = s.deck.pop()!, f = suit(c); s.disc.push(c); s.card = c; s.flip = null; s.pos[f]++; s.last = `${v(c)} går fram`;
      if (s.pos[f] > s.L) {
        s.phase = 'goal'; s.best = f; s.heat = 1; s.spann = false; s.last = `${v(c)} vinner!`; ropa(s, s.last); s.ends = s.wake = ctx.now + 25000;
        for (const p of s.pids) { const b = s.bets[p]; if (!b) continue; const ok = b.s === f, n = b.n * s.x; s.gained[p] = ok ? n * 2 : -n; s.scores[p] += s.gained[p]; if (ok) ctx.give(p, n * 2, `${FARG[f]} vann`); else dr(s, ctx, p, n, `${FARG[b.s]} förlorade`); } return;
      }
      const nara = Object.values(s.pos).filter((x) => x === s.L).length; if (nara && s.pos[f] === s.L) ropa(s, nara > 1 ? `${nara} hästar har ett steg kvar!` : `${FARG[f]} har ett steg kvar!`); s.spann = nara > 0; s.wake = ctx.now + (nara ? 2300 : 1250);
    }
    s.heat = Math.max(...Object.values(s.pos)) / (s.L + 1);
  },
  bot: (_s, _p, ctx) => ({ t: 'bet', s: pick(['S', 'H', 'R', 'K'], ctx.rng), n: 1 + Math.floor(ctx.rng() * 5) }),
};

// ---------- Bussen ----------
const RADER = [5, 4, 3, 2, 1]; export const FRAGOR = [{ q: 'Röd eller svart?', a: [['rod', 'Röd'], ['svart', 'Svart']] }, { q: 'Över eller under?', a: [['over', 'Över'], ['under', 'Under']] }, { q: 'Innanför eller utanför?', a: [['inne', 'Innanför'], ['ute', 'Utanför']] }, { q: 'Vilken färg?', a: [['K', 'Klöver'], ['R', 'Ruter'], ['H', 'Hjärter'], ['S', 'Spader']] }];
interface Buss extends Hets { phase: 'gissa' | 'visa' | 'pyr' | 'buss' | 'vand' | 'small' | 'framme' | 'over'; q: number; deck: Card[]; hand: Record<string, Card[]>; val: Record<string, string>; ok: string[]; pyr: Card[]; pi: number; lagt: { p: string; c: Card }[]; rider: string | null; row: Card[]; at: number; guess: string; tries: number; ends: number }
function ratt(h: Card[], a: string): boolean { const c = h[h.length - 1], r = rank(c), f = suit(c), o = h.slice(0, -1).map(rank).sort((x, y) => x - y); return a === 'rod' ? f === 'H' || f === 'R' : a === 'svart' ? f === 'S' || f === 'K' : a === 'over' ? r > o[0] : a === 'under' ? r < o[0] : a === 'inne' ? r > o[0] && r < o[1] : a === 'ute' ? r < o[0] || r > o[1] : a === f; }
const radAv = (i: number) => { let k = 0, r = 0; while (i >= k + RADER[r]) k += RADER[r++]; return r + 1; };
const kan = (s: Buss) => (s.phase === 'pyr' && s.pi >= 0 ? s.pids.filter((p) => s.hand[p].some((c) => rank(c) === rank(s.pyr[s.pi]))) : []);
function fraga(s: Buss, ctx: Ctx) { s.phase = 'gissa'; s.val = {}; s.ok = []; s.ends = s.wake = ctx.now + 20000; }
function dela(s: Buss, ctx: Ctx) { const d = shuffle(deck52(), ctx.rng); s.row = d.slice(0, 5); s.at = 0; s.phase = 'buss'; s.wake = undefined; s.spann = false; }
function vandPyr(s: Buss, ctx: Ctx) {
  if (s.pi + 1 >= s.pyr.length) { const n = (p: string) => s.hand[p].length, max = Math.max(...s.pids.map(n)); s.rider = pick(s.pids.filter((p) => n(p) === max), ctx.rng); s.tries = 1; s.last = `${ctx.name(s.rider)} hade flest kort kvar`; ropa(s, `${ctx.name(s.rider)} åker buss!`); dela(s, ctx); s.heat = 0.8; return; }
  s.pi++; s.lagt = []; s.heat = 0.35 + (0.4 * s.pi) / 15; if (s.pi === 14) ropa(s, 'Toppkortet!'); s.ends = s.wake = ctx.now + (kan(s).length ? 9000 : 1700);
}
export const buss: Game<Buss> = {
  id: 'buss', name: 'Bussen', min: 2, max: 9, cat: 'dryck', akta: true, blurb: 'Gissa kort, bygg pyramid och hoppas att någon annan får åka bussen.',
  rules: ['Först får alla fyra kort, ett i taget. Gissa röd eller svart, över eller under, innanför eller utanför och till sist färgen.', 'Gissar du rätt delar du ut klunkar, annars dricker du. Första kortet är värt 1, sista 4. Samma valör räknas som fel.', 'Sedan vänds pyramiden kort för kort. Har du samma valör på handen lägger du den och delar ut klunkar, 1 på nedersta raden och 5 på toppen.', 'Den som har flest kort kvar får åka bussen: gissa över eller under fyra gånger i rad.', 'Blir det fel dricker du och börjar om från början. Efter tio försök stannar bussen ändå.', 'Minst klunkar när bussen är framme vinner.'],
  drinkRules: ['Rätt kort: dela ut 1, 2, 3 eller 4 klunkar', 'Fel kort: drick lika många', 'Pyramiden: dela ut 1 till 5 klunkar per kort', 'Bussen: fel på första ger 1 klunk, på sista 4'],
  options: [],
  init(pids, _o, ctx) { const d = shuffle(deck52(), ctx.rng), s = { ...bas(pids), q: 0, pyr: d.splice(0, 15), deck: d, pi: -1, hand: fromPids(pids, () => []), lagt: [], rider: null, row: [], at: 0, tries: 0 } as unknown as Buss; fraga(s, ctx); return s; },
  view(s, pid) { const { deck, pyr, row, val, wake, ...pub } = s; return { ...pub, pyr: pyr.map((c, i) => (i <= s.pi ? c : '?')), rad: s.pi >= 0 ? radAv(s.pi) : 0, row: row.map((c, i) => (i <= s.at || (s.phase === 'small' && i === s.at + 1) ? c : '?')), done: s.phase === 'gissa' ? Object.keys(val) : [], mine: pid ? val[pid] ?? null : null, val: s.phase === 'visa' ? val : null, kan: kan(s), deckLeft: deck.length }; },
  waiting: (s) => (s.phase === 'gissa' ? s.pids.filter((p) => !(p in s.val)) : s.phase === 'pyr' ? kan(s) : s.phase === 'buss' ? [s.rider!] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'framme'); return this.tick!(s, ctx); }
    if (a.t === 'gissa') { must(s.phase === 'gissa', 'För sent'); must(!(pid in s.val), 'Du har redan gissat'); must(FRAGOR[s.q].a.some((x) => x[0] === a.v), 'Välj ett svar'); s.val[pid] = a.v; if (s.pids.every((p) => p in s.val)) this.tick!(s, ctx); return; }
    if (a.t === 'lagg') { must(s.phase === 'pyr' && s.hand[pid].includes(a.c) && rank(a.c) === rank(s.pyr[s.pi]), 'Kortet passar inte'); s.hand[pid] = s.hand[pid].filter((c) => c !== a.c); s.lagt.push({ p: pid, c: a.c }); ctx.give(pid, radAv(s.pi), `Rad ${radAv(s.pi)} i pyramiden`); if (!kan(s).length) s.ends = s.wake = ctx.now + 1500; return; }
    must(a.t === 'buss' && s.phase === 'buss' && pid === s.rider, 'Du åker inte bussen'); must(a.v === 'over' || a.v === 'under', 'Över eller under?'); s.guess = a.v; s.phase = 'vand'; s.spann = true; s.wake = ctx.now + 1500;
  },
  tick(s, ctx) {
    if (s.phase === 'gissa') { for (const p of s.pids) { s.hand[p].push(s.deck.pop()!); const n = s.q + 1; if (s.val[p] && ratt(s.hand[p], s.val[p])) { s.ok.push(p); ctx.give(p, n, 'Gissade rätt'); } else dr(s, ctx, p, n, s.val[p] ? 'Gissade fel' : 'Hann inte gissa'); } s.phase = 'visa'; s.last = s.ok.length === s.pids.length ? 'Alla hade rätt!' : !s.ok.length ? 'Ingen hade rätt!' : `${s.ok.length} av ${s.pids.length} hade rätt`; if (!s.ok.length || s.ok.length === s.pids.length) ropa(s, s.last); s.wake = ctx.now + 3600 + s.pids.length * 250; return; }
    if (s.phase === 'visa') { s.q++; s.heat = s.q * 0.08; if (s.q < 4) return fraga(s, ctx); s.phase = 'pyr'; s.last = undefined; ropa(s, 'Pyramiden!'); s.ends = s.wake = ctx.now + 2400; return; }
    if (s.phase === 'pyr') return vandPyr(s, ctx);
    if (s.phase === 'vand') {
      const a = rank(s.row[s.at]), b = rank(s.row[s.at + 1]), n = s.at + 1; s.spann = false; if (s.guess === 'over' ? b > a : b < a) { s.at++; if (s.at < 4) { s.phase = 'buss'; s.last = `Rätt! ${4 - s.at} kvar`; return; } s.phase = 'framme'; s.heat = 1; s.last = `${ctx.name(s.rider!)} är framme efter ${s.tries} försök`; ropa(s, 'Framme!'); s.wake = ctx.now + 15000; return; }
      s.phase = 'small'; s.heat = Math.min(1, 0.8 + s.tries * 0.03); s.last = a === b ? 'Samma valör, det räknas som fel' : 'Fel! Tillbaka till början'; ropa(s, n === 4 ? 'Så nära!' : 'Fel!'); dr(s, ctx, s.rider!, n, `Fel på kort ${n}`); s.wake = ctx.now + 3000; return;
    }
    if (s.phase === 'small') { if (s.tries >= 10) { s.phase = 'framme'; s.last = 'Tio försök, chauffören ger upp'; ropa(s, 'Bussen stannar!'); s.wake = ctx.now + 15000; return; } s.tries++; s.last = `Försök ${s.tries}`; return dela(s, ctx); }
    if (s.phase === 'framme') { s.phase = 'over'; s.over = minst(s); }
  },
  bot(s, pid, ctx) {
    if (s.phase === 'pyr') return { t: 'lagg', c: s.hand[pid].find((c) => rank(c) === rank(s.pyr[s.pi])) }; if (s.phase === 'buss') return { t: 'buss', v: rank(s.row[s.at]) < 8 ? 'over' : 'under' };
    const o = s.hand[pid].map(rank).sort((x, y) => x - y); return { t: 'gissa', v: s.q === 1 ? (o[0] < 8 ? 'over' : 'under') : s.q === 2 ? (o[1] - o[0] > 7 ? 'inne' : 'ute') : pick(FRAGOR[s.q].a, ctx.rng)[0] };
  },
};

// ---------- Busschauffören ----------
interface Chauf extends Hets { phase: 'gissa' | 'vand' | 'ratt' | 'fel' | 'framme' | 'av' | 'over'; driver: string; rider: string; left: string[]; deck: Card[]; row: Card[]; at: number; guess: string; tries: number; max: number; laps: number; lap: number; total: number; rode: number; trav: number }
function laggUpp(s: Chauf, ctx: Ctx) { if (s.deck.length < 4) s.deck = shuffle(deck52(), ctx.rng); s.row = s.deck.splice(0, 4); s.at = 0; s.guess = ''; s.phase = 'gissa'; s.spann = false; s.wake = undefined; }
function nyResa(s: Chauf, ctx: Ctx) { if (!s.left.length) { s.lap++; s.left = [...s.pids]; /* Den som nyss åkte kör nu, och kan inte åka direkt igen. */ if (s.left[0] === s.rider) s.left.push(s.left.shift()!); } const forra = s.rider; s.rider = s.left.shift()!; if (s.driver === s.rider) s.driver = forra; s.tries = 1; s.trav = 0; s.last = undefined; s.heat = 0.15; ropa(s, `${ctx.name(s.rider)} kliver på!`); laggUpp(s, ctx); }
export const chauffor: Game<Chauf> = {
  id: 'chauffor', name: 'Busschauffören', min: 2, max: 16, cat: 'dryck', akta: true, blurb: 'Fyra rätt i rad, annars börjar du om. Klarar du det tömmer chauffören glaset.',
  rules: ['En är busschaufför och lägger fyra kort med baksidan upp. En annan är passagerare och gissar.', 'Första kortet: rött eller svart?', 'Andra kortet: högre eller lägre än det första?', 'Tredje kortet: mellan de två första eller utanför?', 'Fjärde kortet: vilken färg? Ruter, spader, klöver eller hjärter.', 'Chauffören vänder kortet på sin mobil, och får gärna dra ut på det.', 'Gissar passageraren fel dricker hen, chauffören lägger nya kort ovanpå och allt börjar om från första kortet. Samma valör räknas som fel.', 'Fyra rätt i rad: chauffören dricker upp sin drink, och passageraren tar över ratten.', 'I inställningarna väljer ni hur många försök man har innan man får kliva av.', 'När alla har åkt vinner den som druckit minst. Ett tömt glas räknas som fem klunkar.'],
  drinkRules: ['Fel på första kortet: 1 klunk', 'Fel på andra: 2 klunkar', 'Fel på tredje: 3 klunkar', 'Fel på fjärde: 4 klunkar', 'Fyra rätt i rad: chauffören tömmer glaset'],
  options: [{ id: 'max', label: 'Försök per passagerare', choices: [[5, '5'], [10, '10'], [0, 'Tills det går']], def: 10 }, { id: 'laps', label: 'Resor per person', choices: [[1, '1'], [2, '2'], [3, '3']], def: 1 }],
  live: { max: (s, v) => { s.max = v; }, laps: (s, v) => { s.laps = Math.max(v, s.lap); } },
  init(pids, o, ctx) { const d = shuffle([...pids], ctx.rng), s = { ...bas(pids), driver: d[d.length - 1], rider: d[d.length - 1], left: d, deck: [], max: +o.max, laps: +o.laps, lap: 1, total: pids.length, rode: 0 } as unknown as Chauf; s.driver = after(d, d[0]); nyResa(s, ctx); return s; },
  view(s) { const { deck, row, wake, ...pub } = s, upp = s.at + (['ratt', 'fel', 'framme', 'av'].includes(s.phase) || s.phase === 'over' ? 1 : 0); return { ...pub, row: row.map((c, i) => (i < upp ? c : '?')), left: s.left.length + (s.laps - s.lap) * s.pids.length }; },
  waiting: (s) => (s.phase === 'gissa' ? [s.rider] : s.phase === 'vand' ? [s.driver] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'framme' || s.phase === 'av'); return this.tick!(s, ctx); }
    if (a.t === 'g') { must(s.phase === 'gissa' && pid === s.rider, 'Det är inte du som åker'); must(FRAGOR[s.at].a.some((x) => x[0] === a.v), 'Välj ett svar'); s.guess = a.v; s.phase = 'vand'; s.spann = true; s.last = `${ctx.name(pid)} säger ${FRAGOR[s.at].a.find((x) => x[0] === a.v)![1].toLowerCase()}`; s.wake = ctx.now + 12000; return; }
    must(a.t === 'vand' && s.phase === 'vand' && pid === s.driver, 'Bara chauffören vänder kort'); this.tick!(s, ctx);
  },
  tick(s, ctx) {
    const r = ctx.name(s.rider), d = ctx.name(s.driver);
    if (s.phase === 'vand') {
      s.spann = false; const n = s.at + 1; if (ratt(s.row.slice(0, n), s.guess)) { if (n === 4) { s.phase = 'framme'; s.heat = 1; s.rode++; s.last = `Fyra rätt! ${d} tömmer glaset`; ropa(s, 'Fyra rätt!'); s.sips[s.driver] += 5; ctx.tom?.(s.driver, `${r} klarade alla fyra`); s.wake = ctx.now + 20000; return; } s.phase = 'ratt'; s.heat = 0.2 + n * 0.25; s.last = n === 3 ? 'Ett kort kvar!' : 'Rätt!'; if (n === 3) ropa(s, 'Ett kort kvar!'); s.wake = ctx.now + 1700; return; }
      s.phase = 'fel'; s.trav += n; s.last = n === 4 ? 'Så nära! Tillbaka till början' : 'Fel! Tillbaka till början'; ropa(s, n === 4 ? 'Så nära!' : 'Fel!'); dr(s, ctx, s.rider, n, `Fel på kort ${n}`); s.wake = ctx.now + 2900; return;
    }
    if (s.phase === 'ratt') { s.at++; s.guess = ''; s.phase = 'gissa'; return; }
    if (s.phase === 'fel') { if (s.max && s.tries >= s.max) { s.phase = 'av'; s.rode++; s.last = `${r} får kliva av efter ${s.tries} försök`; ropa(s, 'Ändhållplats!'); s.wake = ctx.now + 15000; return; } s.tries++; s.heat = Math.min(0.7, 0.15 + s.tries * 0.04); s.last = undefined; return laggUpp(s, ctx); }
    if (s.phase === 'framme' || s.phase === 'av') { if (!s.left.length && s.lap >= s.laps) { s.phase = 'over'; s.over = minst(s); return; } if (s.phase === 'framme') s.driver = s.rider; nyResa(s, ctx); }
  },
  bot(s, _p, ctx) { if (s.phase === 'vand') return { t: 'vand' }; const o = s.row.slice(0, s.at).map(rank).sort((x, y) => x - y); return { t: 'g', v: s.at === 1 ? (o[0] < 8 ? 'over' : 'under') : s.at === 2 ? (o[1] - o[0] > 7 ? 'inne' : 'ute') : pick(FRAGOR[s.at].a, ctx.rng)[0] }; },
};

// ---------- Ring of Fire ----------
export const ELD: Record<number, [string, string]> = { 14: ['Vattenfall', 'Alla dricker 2. Den som drog börjar, ingen slutar före sin granne.'], 2: ['Du', 'Den som drog delar ut 2 klunkar.'], 3: ['Jag', 'Den som drog dricker 3.'], 4: ['Golvet är lava', 'Vänta på signalen och tryck. Sist dricker 3, den som tjuvstartar också.'], 5: ['Grannarna', 'De som sitter bredvid den som drog dricker 2 var.'], 6: ['Ödet', 'Slumpen väljer någon som dricker 3.'], 7: ['Peka', 'Alla pekar på någon samtidigt. Den som får flest röster dricker 2.'], 8: ['Dryckesbroder', 'Välj någon som dricker varje gång du dricker, och tvärtom.'], 9: ['Rim', 'Säg ett ord. Gå laget runt med rim. Den som fastnar dricker 2.'], 10: ['Kategori', 'Hitta på en kategori. Gå laget runt. Den som fastnar dricker 2.'], 11: ['Ny regel', 'Hitta på en regel. Den som bryter mot den dricker 1.'], 12: ['Frågemästare', 'Den som svarar på frågemästarens frågor dricker 1, tills nästa dam dras.'], 13: ['Kungen', 'Tre klunkar hälls i kungens mugg. Den fjärde kungen tömmer den.'] };
interface Ring extends Hets { phase: 'drag' | 'visa' | 'redo' | 'tryck' | 'peka' | 'vem' | 'kompis' | 'regel' | 'bygg' | 'lagt' | 'over'; bygg: boolean; /** Hur snett varje kort på burken ligger, och hur mycket stapeln lutar. Vid 1 välter den. */ stapel: number[]; lut: number; /** När kortet började svaja och hur lång en svängning är. */ at: number; period: number; /** Så många kort rasade nyss. */ fall: number; deck: Card[]; total: number; card: Card | null; turn: string; kungar: number; mugg: number; par: [string, string][]; regler: string[]; master: string | null; tryckt: string[]; votes: Record<string, string>; bust: number }
function drick(s: Ring, ctx: Ctx, p: string, n: number, why: string) { dr(s, ctx, p, n, why); for (const x of new Set(s.par.filter((q) => q.includes(p)).map((q) => (q[0] === p ? q[1] : q[0])))) dr(s, ctx, x, n, `Dryckesbroder med ${ctx.name(p)}`); }
/** En svängning tar så här länge på en tom burk. Den blir kortare för varje kort. */
const PERIOD = 2000;
/** Var kortet är just nu, -1 till 1. Samma räkning på TV:n och mobilen. */
export const svaj = (ms: number, period: number) => Math.sin((ms / period) * 2 * Math.PI + 1.2);
const visa = (s: Ring, ctx: Ctx) => { s.phase = 'visa'; s.spann = false; s.wake = ctx.now + 14000; };
function lagg(s: Ring, ctx: Ctx, x: number) {
  s.stapel.push(x); s.lut = s.lut * 1.14 + x * 0.85; s.phase = 'lagt'; const n = s.stapel.length, nm = ctx.name(s.turn);
  if (Math.abs(s.lut) > 1) { s.fall = n; const k = Math.max(3, Math.round(n / 2)); s.last = `${nm} välte ${n === 1 ? 'kortet' : `${n} kort`}`; ropa(s, 'Den välter!'); drick(s, ctx, s.turn, k, 'Välte stapeln'); s.wake = ctx.now + 4200; return; }
  const l = Math.abs(s.lut); s.last = Math.abs(x) < 0.08 ? 'Perfekt!' : l > 0.75 ? 'Den lutar farligt!' : l > 0.45 ? 'Den börjar luta' : 'Den ligger still'; if (Math.abs(x) < 0.08 && n > 3) ropa(s, 'Perfekt!'); s.wake = ctx.now + 1700;
}
export const ring: Game<Ring> = {
  id: 'ring', name: 'Ring of Fire', min: 3, max: 16, cat: 'dryck', akta: true, blurb: 'Dra ett kort, gör som det säger och balansera det på burken utan att välta.',
  rules: ['Man drar ett kort i taget ur ringen. Varje valör har en egen regel som TV:n visar.', ...Object.entries({ Ess: 14, Tvåa: 2, Trea: 3, Fyra: 4, Femma: 5, Sexa: 6, Sjua: 7, Åtta: 8, Nia: 9, Tia: 10, Knekt: 11, Dam: 12, Kung: 13 }).map(([n, r]) => `${n}, ${ELD[r][0]}: ${ELD[r][1]}`), 'Sedan lägger du kortet på burken i mitten. Det svajar fram och tillbaka, tryck på Släpp när det är rakt över.', 'Lägger du snett börjar stapeln luta. Den som välter den dricker, och bygget börjar om. Nästa person kan räta upp den genom att lägga åt andra hållet.', 'Bröt någon mot en regel? Tryck på Regelbrott på mobilen och välj vem.', 'Spelet slutar när den fjärde kungen dras. Den som druckit minst vinner.'],
  drinkRules: ['Kortet avgör vem som dricker och hur mycket', 'Dryckesbröder dricker alltid tillsammans', 'Välter stapeln: drick hälften så många klunkar som kort som låg där, minst 3', 'Fjärde kungen: töm muggen, 12 klunkar'],
  options: [{ id: 'n', label: 'Kort i ringen', choices: [[20, '20'], [32, '32'], [52, 'Hela leken']], def: 32 }, { id: 'bygg', label: 'Balansera korten på burken', choices: [['ja', 'Ja'], ['nej', 'Nej']], def: 'ja' }],
  live: { bygg: (s, v) => { s.bygg = v === 'ja'; } },
  init(pids, o, ctx) {
    const all = shuffle(deck52(), ctx.rng), kung = all.filter((c) => rank(c) === 13), n = +o.n, d = all.filter((c) => rank(c) !== 13).slice(0, n - 4); kung.slice(0, 3).forEach((k) => d.splice(Math.floor(ctx.rng() * (d.length + 1)), 0, k));
    // Den fjärde kungen ligger i sista fjärdedelen, så att det aldrig tar slut för tidigt.
    const sist = Math.floor(ctx.rng() * (n / 4)); const k = d.map((c, i) => (rank(c) === 13 ? i : -1)).filter((i) => i >= 0), ut = k.filter((i) => i < sist).map((i) => d[i]), rest = d.filter((c) => !ut.includes(c)); ut.forEach((c) => rest.push(c)); rest.splice(sist, 0, kung[3]);
    return { ...bas(pids), deck: rest, total: n, phase: 'drag', card: null, turn: pick(pids, ctx.rng), kungar: 0, mugg: 0, par: [], regler: [], master: null, tryckt: [], votes: {}, bust: 0, bygg: o.bygg !== 'nej', stapel: [], lut: 0, at: 0, period: PERIOD, fall: 0 } as unknown as Ring;
  },
  view(s, pid) { const { deck, wake, votes, ...pub } = s, ut = s.phase === 'tryck'; return { ...pub, nu: ut, left: deck.length, votes: s.phase === 'visa' ? votes : null, mine: pid ? votes[pid] ?? null : null, done: Object.keys(votes), rule: s.card ? ELD[rank(s.card)] : null }; },
  snabb: (s) => s.phase === 'redo' || s.phase === 'tryck' || s.phase === 'bygg',
  waiting: (s) => (s.phase === 'tryck' ? s.pids.filter((p) => !s.tryckt.includes(p)) : s.phase === 'peka' ? s.pids.filter((p) => !(p in s.votes)) : ['drag', 'vem', 'kompis', 'regel', 'bygg'].includes(s.phase) ? [s.turn] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'brott') { must(s.regler.length || s.master, 'Det finns ingen regel än'); must(s.pids.includes(a.p), 'Välj en person'); must(ctx.now - s.bust > 2500, 'Vänta lite'); s.bust = ctx.now; drick(s, ctx, a.p, 1, 'Regelbrott'); ropa(s, `Regelbrott av ${ctx.name(a.p)}!`); return; }
    if (a.t === 'next') { must(s.phase === 'visa'); return this.tick!(s, ctx); } const nm = ctx.name;
    if (a.t === 'tryck') { must(s.phase === 'redo' || s.phase === 'tryck', 'För sent'); must(!s.tryckt.includes(pid), 'Du har redan tryckt'); if (s.phase === 'redo') { s.last = `${nm(pid)} tjuvstartade!`; ropa(s, 'Tjuvstart!'); drick(s, ctx, pid, 3, 'Tjuvstart'); return visa(s, ctx); } s.tryckt.push(pid); if (s.tryckt.length >= s.pids.length - 1) this.tick!(s, ctx); return; }
    if (a.t === 'peka') { must(s.phase === 'peka', 'För sent'); must(!(pid in s.votes) && s.pids.includes(a.p) && a.p !== pid, 'Peka på någon annan'); s.votes[pid] = a.p; if (s.pids.every((p) => p in s.votes)) this.tick!(s, ctx); return; }
    must(pid === s.turn, 'Det är inte din tur');
    if (a.t === 'slapp') { must(s.phase === 'bygg' && Number.isFinite(a.x) && Math.abs(a.x) <= 1, 'Vänta'); return lagg(s, ctx, a.x); }
    if (a.t === 'vem') { must(s.phase === 'vem' && s.pids.includes(a.p), 'Välj en person'); s.last = `${nm(a.p)} fastnade`; drick(s, ctx, a.p, 2, ELD[rank(s.card!)][0]); return visa(s, ctx); }
    if (a.t === 'kompis') { must(s.phase === 'kompis' && s.pids.includes(a.p) && a.p !== pid, 'Välj någon annan'); if (!s.par.some((q) => q.includes(pid) && q.includes(a.p))) s.par.push([pid, a.p]); s.last = `${nm(pid)} och ${nm(a.p)} dricker tillsammans från och med nu`; return visa(s, ctx); }
    if (a.t === 'regel') { const t = text(a.v, 70); must(s.phase === 'regel' && t, 'Skriv en regel'); s.regler = [...s.regler, t].slice(-4); s.last = t; return visa(s, ctx); }
    must(a.t === 'drag' && s.phase === 'drag'); const c = (s.card = s.deck.pop()!), r = rank(c), i = s.pids.indexOf(pid), P = s.pids; s.heat = Math.max(1 - s.deck.length / s.total, s.kungar * 0.28); s.last = undefined; s.votes = {}; s.tryckt = []; ropa(s, `${ELD[r][0]}!`);
    if (r === 13) { s.kungar++; s.mugg += 3; s.heat = Math.max(s.heat, s.kungar * 0.28); if (s.kungar === 4) { ropa(s, 'Fjärde kungen!'); s.heat = 1; s.last = `${nm(pid)} tömmer kungens mugg`; drick(s, ctx, pid, s.mugg, 'Fjärde kungen'); return visa(s, ctx); } s.last = `${s.kungar} av 4 kungar. Det är ${s.mugg} klunkar i muggen.`; return visa(s, ctx); }
    if (r === 4) { s.phase = 'redo'; s.spann = true; s.wake = ctx.now + 2800 + Math.floor(ctx.rng() * 4500); return; } if (r === 7) { s.phase = 'peka'; s.wake = ctx.now + 15000; return; } if (r === 9 || r === 10) { s.phase = 'vem'; return; } if (r === 8) { s.phase = 'kompis'; return; } if (r === 11) { s.phase = 'regel'; return; }
    if (r === 14) P.forEach((p) => dr(s, ctx, p, 2, 'Vattenfall')); if (r === 2) ctx.give(pid, 2, 'Tvåan'); if (r === 3) drick(s, ctx, pid, 3, 'Trean'); if (r === 5) new Set([P[(i + 1) % P.length], P[(i + P.length - 1) % P.length]]).forEach((p) => drick(s, ctx, p, 2, `Granne med ${nm(pid)}`)); if (r === 6) { const o = pick(P, ctx.rng); s.last = `Ödet valde ${nm(o)}`; drick(s, ctx, o, 3, 'Ödet'); } if (r === 12) { s.master = pid; s.last = `${nm(pid)} är frågemästare. Svara inte!`; } visa(s, ctx);
  },
  tick(s, ctx) {
    if (s.phase === 'redo') { s.phase = 'tryck'; s.spann = false; ropa(s, 'Tryck!'); s.wake = ctx.now + 6000; return; }
    if (s.phase === 'tryck') { const sen = s.pids.filter((p) => !s.tryckt.includes(p)); s.last = sen.length === 1 ? `${ctx.name(sen[0])} var sist` : `${sen.length} tryckte aldrig`; sen.forEach((p) => drick(s, ctx, p, 3, 'Sist')); return visa(s, ctx); }
    if (s.phase === 'peka') { const n = fromPids(s.pids, (p) => Object.values(s.votes).filter((x) => x === p).length), max = Math.max(...Object.values(n)), top = max ? s.pids.filter((p) => n[p] === max) : []; s.last = top.length ? `${top.map(ctx.name).join(', ').replace(/, ([^,]*)$/, ' och $1')} fick flest fingrar` : 'Ingen pekade'; top.forEach((p) => drick(s, ctx, p, 2, 'Flest pekade')); return visa(s, ctx); }
    if (s.phase === 'bygg') return lagg(s, ctx, ctx.rng() * 2 - 1);
    if (s.phase === 'visa') { if (s.kungar === 4 || !s.deck.length) { s.phase = 'over'; s.over = minst(s); return; } if (s.bygg) { s.phase = 'bygg'; s.last = undefined; s.fall = 0; s.at = ctx.now; s.period = Math.max(800, PERIOD - s.stapel.length * 130); s.wake = ctx.now + 15000; return; } } else if (s.phase !== 'lagt') return;
    if (s.fall) { s.stapel = []; s.lut = 0; s.fall = 0; }
    s.turn = after(s.pids, s.turn); s.phase = 'drag'; s.card = null; s.last = undefined;
  },
  bot(s, pid, ctx) { const o = pick(s.pids.filter((p) => p !== pid), ctx.rng); return s.phase === 'drag' ? { t: 'drag' } : s.phase === 'tryck' ? { t: 'tryck' } : s.phase === 'bygg' ? { t: 'slapp', x: Math.max(-1, Math.min(1, -s.lut * 0.6 + (ctx.rng() + ctx.rng() - 1) * [0.9, 0.55, 0.3][(ctx.lv ?? 2) - 1])) } : s.phase === 'regel' ? { t: 'regel', v: pick(['Ingen får säga namn', 'Drick med fel hand', 'Inga svordomar', 'Peka inte'], ctx.rng) } : { t: s.phase, p: o }; },
};

// ---------- Fuck the dealer ----------
interface Given extends Hets { phase: 'g1' | 'g2' | 'vand' | 'visa' | 'over'; deck: Card[]; total: number; card: Card; given: string; turn: string; g: number[]; fel: number; ute: Record<number, number> }
function nastaKort(s: Given) { s.card = s.deck.pop()!; s.g = []; s.phase = 'g1'; s.spann = false; }
export const given: Game<Given> = {
  id: 'given', name: 'Fuck the dealer', min: 3, max: 12, cat: 'dryck', akta: true, blurb: 'Gissa dealerns kort. Träffar du får dealern dricka, missar du blir det dyrt.',
  rules: ['En är dealer och ser översta kortet på sin mobil. De andra gissar valören i tur och ordning.', 'Du får två gissningar. Efter den första säger dealern om kortet är högre eller lägre.', 'Gissar du rätt dricker dealern. Gissar du fel två gånger dricker du lika många klunkar som du var ifrån.', 'TV:n visar hur många av varje valör som redan varit uppe, så det lönar sig att räkna.', 'När tre i rad gissat fel går leken vidare till nästa person.', 'Minst klunkar när korten är slut vinner.'],
  drinkRules: ['Rätt på första gissningen: dealern dricker 5', 'Rätt på andra: dealern dricker 3', 'Fel: drick skillnaden mellan din gissning och kortet'],
  options: [{ id: 'n', label: 'Antal kort', choices: [[16, '16'], [26, 'Halva leken'], [52, 'Hela leken']], def: 26 }],
  init(pids, o, ctx) { const d = shuffle(deck52(), ctx.rng).slice(0, +o.n), g = pick(pids, ctx.rng), s = { ...bas(pids), deck: d, total: d.length, given: g, turn: after(pids, g), fel: 0, ute: {} } as unknown as Given; nastaKort(s); return s; },
  view(s, pid) { const { deck, card, wake, ...pub } = s; return { ...pub, left: deck.length, kort: s.phase === 'visa' || s.phase === 'over' || pid === s.given ? card : '?', hint: s.g.length && s.phase !== 'vand' ? (rank(card) > s.g[0] ? 'Högre' : rank(card) < s.g[0] ? 'Lägre' : null) : null }; },
  waiting: (s) => (s.phase === 'g1' || s.phase === 'g2' ? [s.turn] : []),
  act(s, pid, a, ctx) { if (a.t === 'next') { must(s.phase === 'visa'); return this.tick!(s, ctx); } must(a.t === 'g' && (s.phase === 'g1' || s.phase === 'g2') && pid === s.turn, 'Det är inte din tur'); must(isInt(a.r, 2, 14), 'Välj en valör'); if (s.g.length) must(rank(s.card) > s.g[0] ? a.r > s.g[0] : a.r < s.g[0], rank(s.card) > s.g[0] ? 'Kortet är högre' : 'Kortet är lägre'); s.g.push(a.r); s.phase = 'vand'; s.spann = true; s.last = `${ctx.name(pid)} gissar ${valor(a.r).toLowerCase()}`; s.wake = ctx.now + 1700; },
  tick(s, ctx) {
    const r = rank(s.card), nm = ctx.name;
    if (s.phase === 'vand') {
      const g = s.g[s.g.length - 1]; s.spann = false; if (g !== r && s.g.length === 1) { s.phase = 'g2'; s.last = r > g ? 'Högre!' : 'Lägre!'; return; } s.phase = 'visa'; s.ute[r] = (s.ute[r] ?? 0) + 1; s.heat = 1 - s.deck.length / s.total;
      if (g === r) { s.fel = 0; const n = s.g.length === 1 ? 5 : 3; s.last = `Rätt! Dealern dricker ${n}`; ropa(s, s.g.length === 1 ? 'Fullträff!' : 'Rätt!'); dr(s, ctx, s.given, n, `${nm(s.turn)} satte dit dealern`); } else { s.fel++; const n = Math.abs(g - r); s.last = `${nm(s.turn)} var ${n} ifrån`; if (n > 4) ropa(s, 'Inte ens nära!'); dr(s, ctx, s.turn, n, `${n} ifrån`); } s.wake = ctx.now + 5500; return;
    }
    if (s.phase !== 'visa') return; if (!s.deck.length) { s.phase = 'over'; s.over = minst(s); return; } s.last = undefined;
    if (s.fel >= 3) { s.fel = 0; s.given = after(s.pids, s.given); ropa(s, `${nm(s.given)} är ny dealer!`); } do s.turn = after(s.pids, s.turn); while (s.turn === s.given); nastaKort(s);
  },
  bot(s, _pid, ctx) { const up = s.g.length ? rank(s.card) > s.g[0] : null, ok = Array.from({ length: 13 }, (_, i) => i + 2).filter((r) => up === null || (up ? r > s.g[0] : r < s.g[0])); if ((ctx.lv ?? 2) === 1) return { t: 'g', r: pick(ok, ctx.rng) }; const mid = (ok[0] + ok[ok.length - 1]) / 2; return { t: 'g', r: ok.sort((a, b) => (s.ute[a] ?? 0) * 2 + Math.abs(a - mid) - (s.ute[b] ?? 0) * 2 - Math.abs(b - mid))[0] }; },
};

// ---------- Lögntärning ----------
/** Alla slag från sämst till bäst. 21 är högst, sedan paren, sedan resten. */
export const SLAG = [31, 32, 41, 42, 43, 51, 52, 53, 54, 61, 62, 63, 64, 65, 11, 22, 33, 44, 55, 66, 21];
export const slagNamn = (i: number) => (i === 20 ? '21, högst av alla' : i > 13 ? `Par i ${SLAG[i] % 10}` : String(SLAG[i]));
interface Logn extends Hets { phase: 'rulla' | 'sag' | 'tro' | 'vand' | 'visa' | 'over'; turn: string; av: string | null; real: number; prev: number; pot: number; round: number; rounds: number; kedja: { p: string; i: number }[]; ljog: boolean; fall: string | null }
function nyKedja(s: Logn, start: string) { s.phase = 'rulla'; s.turn = start; s.av = null; s.prev = -1; s.pot = 2; s.kedja = []; s.fall = null; s.last = undefined; s.spann = false; s.heat = (s.round / s.rounds) * 0.5; }
export const logn: Game<Logn> = {
  id: 'logn', name: 'Lögntärning', min: 2, max: 12, cat: 'dryck', akta: true, blurb: 'Slå i smyg, säg vad du vill och håll masken. Potten växer för varje lögn.',
  rules: ['Slå två tärningar. Bara du ser slaget på din mobil.', 'Säg vad du fick, eller ljug. Du måste alltid säga något högre än den före dig.', 'Den högsta tärningen läses först, så 3 och 5 blir 53. Par slår allt vanligt och 21 slår allt.', 'Nästa person väljer: tro på det och slå själv, eller ropa Lögn.', 'Vid Lögn visas tärningarna. Hade du minst det du sa dricker den som ropade, annars dricker du.', 'Säger någon 21 måste nästa ropa Lögn eller vika sig.', 'Potten börjar på 2 klunkar och växer med 1 för varje bud.', 'Minst klunkar efter sista rundan vinner.'],
  drinkRules: ['Ertappad med en lögn: drick potten', 'Ropade Lögn i onödan: drick potten', 'Lögn på 21: dubbel pott', 'Viker du dig för 21 dricker du potten'],
  options: [{ id: 'rounds', label: 'Antal rundor', choices: [[5, '5'], [8, '8'], [12, '12'], [20, '20']], def: 8 }], live: { rounds: (s, v) => { s.rounds = Math.max(v, s.round); } },
  init(pids, o, ctx) { const s = { ...bas(pids), round: 1, rounds: +o.rounds } as unknown as Logn; nyKedja(s, pick(pids, ctx.rng)); return s; },
  view(s, pid) { const { real, wake, ...pub } = s; return { ...pub, real: s.phase === 'visa' || s.phase === 'over' || (s.phase === 'sag' && pid === s.turn) || (pid && pid === s.av) ? real : null }; },
  waiting: (s) => (['rulla', 'sag', 'tro'].includes(s.phase) ? [s.turn] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'visa'); return this.tick!(s, ctx); } must(pid === s.turn, 'Det är inte din tur');
    const sla = () => { const x = 1 + Math.floor(ctx.rng() * 6), y = 1 + Math.floor(ctx.rng() * 6); s.real = SLAG.indexOf(Math.max(x, y) * 10 + Math.min(x, y)); s.av = null; s.phase = 'sag'; };
    if (a.t === 'rulla') { must(s.phase === 'rulla'); return sla(); } if (a.t === 'tro') { must(s.phase === 'tro' && s.prev < 20, 'Du måste ropa Lögn eller vika dig'); return sla(); }
    if (a.t === 'sag') { must(s.phase === 'sag' && isInt(a.i, s.prev + 1, 20), 'Du måste säga något högre'); s.prev = a.i; s.av = pid; s.kedja.push({ p: pid, i: a.i }); s.pot = s.kedja.length + 1; s.turn = after(s.pids, pid); s.phase = 'tro'; s.heat = Math.min(1, 0.25 + s.kedja.length * 0.12 + (a.i / 20) * 0.3); s.last = `${ctx.name(pid)} säger ${slagNamn(a.i).toLowerCase()}`; if (a.i === 20) ropa(s, '21!'); return; }
    if (a.t === 'vik') { must(s.phase === 'tro' && s.prev === 20); s.fall = pid; s.ljog = s.real < s.prev; s.phase = 'visa'; s.last = s.ljog ? `${ctx.name(pid)} vek sig för en bluff!` : `${ctx.name(pid)} vek sig, och det var klokt`; ropa(s, s.ljog ? 'Det var en bluff!' : 'Klokt val!'); dr(s, ctx, pid, s.pot, 'Vek sig för 21'); s.wake = ctx.now + 9000; return; }
    must(a.t === 'logn' && s.phase === 'tro'); if (s.prev === 20) s.pot *= 2; s.phase = 'vand'; s.spann = true; s.heat = 1; ropa(s, 'Lögn!'); s.wake = ctx.now + 2400;
  },
  tick(s, ctx) {
    if (s.phase === 'vand') { s.ljog = s.real < s.prev; s.fall = s.ljog ? s.av! : s.turn; s.spann = false; s.phase = 'visa'; s.last = s.ljog ? `${ctx.name(s.av!)} ljög!` : `${ctx.name(s.av!)} talade sanning!`; ropa(s, s.ljog ? 'Ertappad!' : 'Det var sant!'); dr(s, ctx, s.fall, s.pot, s.ljog ? 'Ertappad med en lögn' : 'Ropade Lögn i onödan'); s.wake = ctx.now + 9000; return; }
    if (s.phase !== 'visa') return; if (s.round >= s.rounds) { s.phase = 'over'; s.over = minst(s); return; } const f = s.fall!; s.round++; nyKedja(s, f);
  },
  bot(s, _pid, ctx) { const lv = ctx.lv ?? 2; if (s.phase === 'rulla') return { t: 'rulla' }; if (s.phase === 'sag') return { t: 'sag', i: s.real > s.prev ? s.real : Math.min(20, s.prev + 1 + Math.floor(ctx.rng() * (lv === 1 ? 6 : 3))) }; const p = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].includes(s.prev) ? s.prev * 0.045 : 0.62 + (s.prev - 14) * 0.06; return ctx.rng() < (lv === 1 ? 0.4 : p) || s.prev === 20 ? { t: 'logn' } : { t: 'tro' }; },
};

// ---------- Sanning eller klunk ----------
interface Sann extends Hets { phase: 'val' | 'svar' | 'visa' | 'over'; turn: string; kinds: string[]; old: string[]; at: { k: string; i: number }; lap: number; laps: number; left: string[]; votes: Record<string, boolean>; n: number; ends: number }
function nyFraga(s: Sann, ctx: Ctx) { const k = pick(s.kinds, ctx.rng), ids = shuffle(SANNING[k].q.map((_, i) => i), ctx.rng), i = ids.find((x) => !s.old.includes(k + x)) ?? +s.old.find((x) => x.replace(/\d+$/, '') === k)!.slice(k.length); s.old = [...s.old.filter((x) => x !== k + i), k + i]; ctx.mark?.('sanning', k + i); s.at = { k, i }; s.turn = s.left.shift()!; s.phase = 'val'; s.votes = {}; s.n = s.lap + 1; s.last = undefined; s.heat = s.lap / s.laps - s.left.length / s.pids.length / s.laps; }
export const sanning: Game<Sann> = {
  id: 'sanning', name: 'Sanning eller klunk', min: 3, max: 16, cat: 'dryck', akta: true, people: true, blurb: 'Svara ärligt eller drick. Insatsen höjs för varje varv.',
  rules: ['TV:n ställer en fråga eller ger ett uppdrag till en person i taget.', 'Välj Sanning och svara högt, eller välj Klunk och drick dig ur det. Man får alltid stå över.', 'Väljer du Sanning dömer de andra på mobilen. Köper minst hälften svaret får du dela ut klunkar.', 'Buar de flesta dricker du i stället.', 'Insatsen är 2 klunkar första varvet och höjs med 1 för varje varv.', 'Minst klunkar efter sista varvet vinner.'],
  drinkRules: ['Väljer Klunk: drick insatsen', 'Blir utbuad: drick insatsen', 'Godkänt svar: dela ut insatsen'],
  options: [{ id: 'kinds', label: 'Frågor', multi: true, choices: Object.entries(SANNING).map(([k, x]) => [k, x.n]), def: 'snall,uppdrag' }, { id: 'laps', label: 'Antal varv', choices: [[2, '2'], [3, '3'], [5, '5']], def: 3 }],
  live: { kinds: (s, v) => { s.kinds = String(v).split(','); }, laps: (s, v) => { s.laps = Math.max(v, s.lap); } },
  init(pids, o, ctx) { const s = { ...bas(pids), kinds: String(o.kinds).split(','), old: ctx.seen?.('sanning') ?? [], lap: 1, laps: +o.laps, left: shuffle([...pids], ctx.rng) } as unknown as Sann; nyFraga(s, ctx); return s; },
  view(s, pid) { const { at, old, kinds, votes, wake, ...pub } = s; return { ...pub, ask: SANNING[at.k].q[at.i], gor: at.k === 'uppdrag', done: Object.keys(votes), mine: pid ? votes[pid] ?? null : null, ja: s.phase === 'visa' ? Object.values(votes).filter(Boolean).length : null }; },
  waiting: (s) => (s.phase === 'val' ? [s.turn] : s.phase === 'svar' ? s.pids.filter((p) => p !== s.turn && !(p in s.votes)) : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'visa'); return this.tick!(s, ctx); } if (a.t === 'dom') { must(s.phase === 'svar' && pid !== s.turn && !(pid in s.votes), 'Du har redan dömt'); must(typeof a.ok === 'boolean'); s.votes[pid] = a.ok; if (s.pids.every((p) => p === s.turn || p in s.votes)) this.tick!(s, ctx); return; }
    must(s.phase === 'val' && pid === s.turn, 'Det är inte din tur'); if (a.t === 'klunk') { s.phase = 'visa'; s.last = `${ctx.name(pid)} dricker hellre`; ropa(s, 'Fegt!'); dr(s, ctx, pid, s.n, 'Ville inte svara'); s.wake = ctx.now + 9000; return; } must(a.t === 'sant'); s.phase = 'svar'; ropa(s, 'Sanning!'); s.ends = s.wake = ctx.now + 90000;
  },
  tick(s, ctx) {
    if (s.phase === 'svar') { const v = Object.values(s.votes), ja = v.filter(Boolean).length, ok = ja * 2 >= v.length; s.phase = 'visa'; s.last = ok ? `${ctx.name(s.turn)} blir godkänd` : `${ctx.name(s.turn)} blir utbuad`; ropa(s, ok ? 'Godkänt!' : 'Buuu!'); if (ok) ctx.give(s.turn, s.n, 'Vågade svara'); else dr(s, ctx, s.turn, s.n, 'Utbuad'); s.wake = ctx.now + 9000; return; }
    if (s.phase !== 'visa') return; if (!s.left.length) { if (s.lap >= s.laps) { s.phase = 'over'; s.over = minst(s); return; } s.lap++; s.left = shuffle([...s.pids], ctx.rng); ropa(s, s.lap === s.laps ? 'Sista varvet!' : 'Insatsen höjs!'); } nyFraga(s, ctx);
  },
  bot: (s) => (s.phase === 'val' ? { t: 'klunk' } : { t: 'dom', ok: true }),
};
