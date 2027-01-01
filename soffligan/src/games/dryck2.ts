import { Card, Ctx, Game, after, deck52, isInt, must, pick, rank, shuffle, text } from '../types';
import { AMNEN, FEM, STRAFF, UPPDRAG } from '../dryckord';
import { Hets, bas, dr, minst, ropa } from './dryck';

const och = (a: string[]) => a.join(', ').replace(/, ([^,]*)$/, ' och $1');
const rundor = (def: number, ...n: number[]) => ({ id: 'rounds', label: 'Antal rundor', choices: n.map((x) => [x, String(x)] as [number, string]), def });
const liveRundor = { rounds: (s: any, v: any) => { s.rounds = Math.max(v, s.round); } };
/** Nästa text som rummet inte fått nyligen. */
function ny(ctx: Ctx, key: string, n: number): number { const old = ctx.seen?.(key) ?? [], i = shuffle(Array.from({ length: n }, (_, k) => k), ctx.rng).find((k) => !old.includes(String(k))) ?? Number(old[0]); ctx.mark?.(key, String(i)); return i; }

// ---------- Straffhjulet ----------
/** Hur länge de två hjulen snurrar på TV:n. */
export const SNURR = 5200;
interface Straff extends Hets { phase: 'skriv' | 'redo' | 'snurr' | 'val' | 'gor' | 'rost' | 'visa' | 'over'; skrivna: Record<string, string[]>; hjul: string[]; who: string; snurrar: string; i: number; at: number; votes: Record<string, number>; round: number; rounds: number; ends: number }
export const straff: Game<Straff> = {
  id: 'straff', name: 'Straffhjulet', min: 3, max: 12, cat: 'dryck', people: true, blurb: 'Alla skriver två straff. Hjulet bestämmer vem som får vilket.',
  rules: ['Alla skriver två straff på mobilen. De hamnar på ett hjul på TV:n, och ingen får veta vem som skrev vad.', 'Först snurrar ett hjul med namnen, sedan hjulet med straffen.', 'Den som åker dit väljer: gör det eller vägra.', 'Gör man det trycker någon annan på Godkänt när det är klart.', 'Vägrar man röstar alla andra om hur många klunkar det är värt, 1 till 10. Det blir snittet av rösterna.', 'Ett straff försvinner från hjulet när det varit uppe.', 'Den som druckit minst när hjulet stannar för gott vinner.'],
  drinkRules: ['Vägrar du: drick snittet av vad de andra röstat', 'Gör du straffet: dela ut 2 klunkar'],
  options: [{ id: 'rounds', label: 'Antal snurr', choices: [[5, '5'], [10, '10'], [0, 'Alla straff']], def: 10 }],
  init(pids, o, ctx) { return { ...bas(pids), phase: 'skriv', skrivna: {}, hjul: [], who: '', snurrar: pick(pids, ctx.rng), i: 0, at: 0, votes: {}, round: 1, rounds: +o.rounds, ends: ctx.now + 150000, wake: ctx.now + 150000 } as unknown as Straff; },
  view(s, pid) { const { skrivna, wake, votes, ...pub } = s, hemligt = pid && s.phase === 'snurr'; return { ...pub, hjul: s.phase === 'skriv' ? [] : s.hjul, who: hemligt ? '' : s.who, i: hemligt ? -1 : s.i, done: s.phase === 'skriv' ? Object.keys(skrivna) : Object.keys(votes), mine: pid ? (s.phase === 'skriv' ? skrivna[pid] ?? null : votes[pid] ?? null) : null, votes: s.phase === 'visa' ? votes : null }; },
  waiting: (s) => (s.phase === 'skriv' ? s.pids.filter((p) => !(p in s.skrivna)) : s.phase === 'redo' ? [s.snurrar] : s.phase === 'val' ? [s.who] : s.phase === 'rost' ? s.pids.filter((p) => p !== s.who && !(p in s.votes)) : []),
  snabb: (s) => s.phase === 'snurr',
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'visa'); return this.tick!(s, ctx); }
    if (a.t === 'skriv') { must(s.phase === 'skriv', 'Hjulet är redan igång'); must(!(pid in s.skrivna), 'Du har redan skrivit'); const v = [text(a.a, 60), text(a.b, 60)]; must(v[0] && v[1], 'Skriv två straff'); s.skrivna[pid] = v; if (s.pids.every((p) => p in s.skrivna)) this.tick!(s, ctx); return; }
    if (a.t === 'snurra') { must(s.phase === 'redo' && pid === s.snurrar, 'Någon annan snurrar'); return this.tick!(s, ctx); }
    if (a.t === 'klart') { must(s.phase === 'gor' && pid !== s.who, 'Någon annan får godkänna'); s.phase = 'visa'; s.last = `${ctx.name(s.who)} klarade det!`; ropa(s, 'Godkänt!'); ctx.give(s.who, 2, 'Gjorde sitt straff'); s.wake = ctx.now + 12000; return; }
    if (a.t === 'rost') { must(s.phase === 'rost' && pid !== s.who && !(pid in s.votes), 'Du har redan röstat'); must(isInt(a.n, 1, 10), 'Välj 1 till 10'); s.votes[pid] = a.n; if (s.pids.every((p) => p === s.who || p in s.votes)) this.tick!(s, ctx); return; }
    must(s.phase === 'val' && pid === s.who, 'Det är inte ditt straff'); if (a.t === 'gor') { s.phase = 'gor'; s.last = undefined; ropa(s, 'Nu kör vi!'); s.wake = ctx.now + 240000; return; } must(a.t === 'nej'); s.phase = 'rost'; s.votes = {}; ropa(s, 'Vägrar!'); s.ends = s.wake = ctx.now + 30000;
  },
  tick(s, ctx) {
    if (s.phase === 'skriv') { const fyll = shuffle([...STRAFF], ctx.rng); for (const p of s.pids) s.hjul.push(...(s.skrivna[p] ?? [fyll.pop()!, fyll.pop()!])); shuffle(s.hjul, ctx.rng); if (!s.rounds || s.rounds > s.hjul.length) s.rounds = s.hjul.length; s.phase = 'redo'; ropa(s, 'Hjulet är laddat!'); s.wake = ctx.now + 25000; return; }
    if (s.phase === 'redo') { const alla = s.pids.filter((p) => p !== s.who); s.who = pick(alla, ctx.rng); s.i = Math.floor(ctx.rng() * s.hjul.length); s.at = ctx.now; s.phase = 'snurr'; s.last = undefined; s.wake = ctx.now + SNURR * 2 + 2600; return; }
    if (s.phase === 'snurr') { s.phase = 'val'; s.last = undefined; s.ends = s.wake = ctx.now + 30000; return; }
    // Den som inte svarar vägrar.
    if (s.phase === 'val') { s.phase = 'rost'; s.votes = {}; s.ends = s.wake = ctx.now + 30000; return; }
    if (s.phase === 'rost') { const v = Object.values(s.votes), n = v.length ? Math.max(1, Math.round(v.reduce((x, y) => x + y, 0) / v.length)) : 3; s.phase = 'visa'; s.last = `${ctx.name(s.who)} dricker ${n}`; ropa(s, n > 6 ? `${n} klunkar!` : n < 3 ? 'Ni är snälla!' : `${n} klunkar`); dr(s, ctx, s.who, n, 'Vägrade sitt straff'); s.wake = ctx.now + 12000; return; }
    if (s.phase === 'gor') { s.phase = 'visa'; s.last = 'Tiden gick ut'; s.wake = ctx.now + 8000; return; }
    if (s.phase !== 'visa') return; s.hjul.splice(s.i, 1); if (s.round >= s.rounds || !s.hjul.length) { s.phase = 'over'; s.over = minst(s); return; } s.round++; s.heat = s.round / s.rounds; s.snurrar = s.who; s.phase = 'redo'; s.wake = ctx.now + 25000;
  },
  bot(s, _p, ctx) { return s.phase === 'skriv' ? { t: 'skriv', a: pick(STRAFF, ctx.rng), b: pick(STRAFF, ctx.rng) } : s.phase === 'redo' ? { t: 'snurra' } : s.phase === 'rost' ? { t: 'rost', n: 1 + Math.floor(ctx.rng() * 10) } : { t: 'nej' }; },
};

// ---------- Båten sjunker ----------
/** Så mycket vatten per sekund, och så mycket som får plats på bilden. */
export const FLODE = 15, FULLT = 130;
interface Bat extends Hets { phase: 'tur' | 'haller' | 'lugn' | 'sjunk' | 'over'; turn: string; vatten: number; tal: number; at: number; pott: number; n: number; round: number; rounds: number; loser: string | null }
function nyBat(s: Bat, ctx: Ctx) { s.phase = 'tur'; s.vatten = 0; s.tal = 62 + ctx.rng() * (FULLT - 67); s.pott = 2; s.n = 0; s.heat = 0.1; s.spann = false; s.loser = null; s.last = undefined; s.wake = undefined; }
export const baten: Game<Bat> = {
  id: 'baten', name: 'Båten sjunker', min: 2, max: 12, cat: 'dryck', blurb: 'Alla häller i samma båt. Den som sänker den dricker hela potten.',
  rules: ['En liten båt flyter på TV:n. Ni häller i vatten, en i taget.', 'Håll inne knappen på mobilen för att hälla och släpp när du vågar. Du måste alltid hälla lite.', 'Ingen vet hur mycket båten tål, och det ändras varje runda.', 'Den som häller när båten sjunker dricker hela potten och börjar nästa runda.', 'Potten börjar på 2 klunkar och växer med 1 för varje person som klarat sig.', 'Minst klunkar efter sista rundan vinner.'],
  drinkRules: ['Du sänkte båten: drick potten'],
  options: [rundor(5, 3, 5, 8)], live: liveRundor,
  init(pids, o, ctx) { const s = { ...bas(pids), turn: pick(pids, ctx.rng), round: 1, rounds: +o.rounds, at: 0 } as unknown as Bat; nyBat(s, ctx); return s; },
  view(s) { const { tal, wake, ...pub } = s; return pub; },
  waiting: (s) => (s.phase === 'tur' || s.phase === 'haller' ? [s.turn] : []),
  snabb: (s) => s.phase === 'haller',
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'sjunk'); return this.tick!(s, ctx); } must(pid === s.turn, 'Det är inte din tur');
    if (a.t === 'hall') { must(s.phase === 'tur', 'Vänta'); s.phase = 'haller'; s.spann = true; s.at = ctx.now; s.last = undefined; s.wake = ctx.now + Math.max(0, ((s.tal - s.vatten) / FLODE) * 1000); return; }
    must(a.t === 'slapp' && s.phase === 'haller', 'Du häller inte'); const mer = (Math.max(500, ctx.now - s.at) / 1000) * FLODE; if (s.vatten + mer >= s.tal) return this.tick!(s, ctx);
    s.vatten += mer; s.n++; s.pott++; s.spann = false; s.phase = 'lugn'; s.heat = Math.min(1, 0.1 + s.vatten / 95); s.last = mer < 10 ? `${ctx.name(pid)} hällde bara en skvätt` : mer > 30 ? `${ctx.name(pid)} är galen!` : 'Den håller!'; s.wake = ctx.now + 1700;
  },
  tick(s, ctx) {
    if (s.phase === 'haller') { s.vatten = Math.max(s.vatten, s.tal); s.spann = false; s.phase = 'sjunk'; s.heat = 1; s.loser = s.turn; s.last = `${ctx.name(s.turn)} sänkte båten!`; ropa(s, 'Båten sjunker!'); dr(s, ctx, s.turn, s.pott, 'Sänkte båten'); s.wake = ctx.now + 11000; return; }
    if (s.phase === 'lugn') { s.turn = after(s.pids, s.turn); s.phase = 'tur'; return; }
    if (s.phase !== 'sjunk') return; if (s.round >= s.rounds) { s.phase = 'over'; s.over = minst(s); return; } s.round++; nyBat(s, ctx);
  },
  bot: (s) => (s.phase === 'tur' ? { t: 'hall' } : { t: 'slapp' }),
};

// ---------- Domaren ----------
interface Dom extends Hets { phase: 'prat' | 'dom' | 'visa' | 'over'; agent: string; u: number; amne: number; offer: string | null; anklagat: string[]; votes: Record<string, boolean>; round: number; rounds: number; tid: number; ends: number; kvar: number; ko: string[]; bra: boolean }
function nyttUppdrag(s: Dom, ctx: Ctx) { if (!s.ko.length) s.ko = shuffle([...s.pids], ctx.rng); s.agent = s.ko.pop()!; s.u = ny(ctx, 'uppdrag', UPPDRAG.length); s.amne = ny(ctx, 'amnen', AMNEN.length); s.phase = 'prat'; s.offer = null; s.anklagat = []; s.votes = {}; s.last = undefined; s.heat = 0.2 + (s.round / s.rounds) * 0.5; s.ends = s.wake = ctx.now + s.tid * 1000 + 5000; ropa(s, 'Kolla mobilen!'); }
export const domaren: Game<Dom> = {
  id: 'domaren', name: 'Domaren', min: 3, max: 16, cat: 'dryck', people: true, blurb: 'Någon har ett hemligt uppdrag och ont om tid. Genomskåda hen innan klockan är slut.',
  rules: ['En av er får ett hemligt uppdrag på mobilen, till exempel att få någon att säga nej.', 'TV:n ger er något att prata om medan klockan går.', 'Lyckas den hemliga personen trycker hen på Jag lyckades och väljer vem som gick på det. De andra dömer.', 'Alla andra har en chans att anklaga någon. Har du rätt åker den hemliga dit. Har du fel dricker du själv.', 'Går tiden ut dricker den som hade uppdraget.', 'Ni väljer själva hur lång tid varje runda har.'],
  drinkRules: ['Gick på det: drick 3', 'Avslöjad, utbuad eller för långsam: drick 3', 'Anklagade fel person: drick 1', 'Anklagade rätt person: dela ut 2'],
  options: [{ id: 'tid', label: 'Tid per runda', choices: [[30, '30 s'], [60, '1 min'], [90, '1,5 min'], [120, '2 min']], def: 60 }, rundor(5, 3, 5, 8, 12)], live: { ...liveRundor, tid: (s, v) => { s.tid = v; } },
  init(pids, o, ctx) { const s = { ...bas(pids), round: 1, rounds: +o.rounds, tid: +o.tid, ko: [] } as unknown as Dom; nyttUppdrag(s, ctx); return s; },
  view(s, pid) { const { agent, u, ko, votes, wake, ...pub } = s, open = s.phase !== 'prat'; return { ...pub, amne: AMNEN[s.amne], agent: open ? agent : null, uppdrag: open || pid === agent ? UPPDRAG[u] : null, jag: pid ? pid === agent : false, done: Object.keys(votes), mine: pid ? votes[pid] ?? null : null }; },
  waiting: (s) => (s.phase === 'dom' ? s.pids.filter((p) => p !== s.agent && !(p in s.votes)) : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'visa'); return this.tick!(s, ctx); }
    if (a.t === 'dom') { must(s.phase === 'dom' && pid !== s.agent && !(pid in s.votes), 'Du har redan dömt'); must(typeof a.ok === 'boolean'); s.votes[pid] = a.ok; if (s.pids.every((p) => p === s.agent || p in s.votes)) this.tick!(s, ctx); return; }
    must(s.phase === 'prat', 'Rundan är slut'); must(s.pids.includes(a.p) && a.p !== pid, 'Välj någon annan');
    if (a.t === 'klart') { must(pid === s.agent, 'Du har inget uppdrag'); s.offer = a.p; s.phase = 'dom'; s.last = `${ctx.name(pid)} säger att ${ctx.name(a.p)} gick på det`; ropa(s, `Det var ${ctx.name(pid)}!`); s.ends = s.wake = ctx.now + 25000; return; }
    must(a.t === 'anklaga' && pid !== s.agent, 'Du kan inte anklaga någon'); must(!s.anklagat.includes(pid), 'Du har redan använt din chans'); s.anklagat.push(pid);
    if (a.p === s.agent) { s.phase = 'visa'; s.bra = false; s.last = `${ctx.name(pid)} avslöjade ${ctx.name(a.p)}!`; ropa(s, 'Avslöjad!'); dr(s, ctx, a.p, 3, 'Avslöjad'); ctx.give(pid, 2, 'Genomskådade uppdraget'); s.wake = ctx.now + 14000; } else { s.last = `${ctx.name(pid)} anklagade ${ctx.name(a.p)}, och hade fel`; ropa(s, 'Fel person!'); dr(s, ctx, pid, 1, 'Anklagade fel'); }
  },
  tick(s, ctx) {
    if (s.phase === 'prat') { s.phase = 'visa'; s.bra = false; s.last = `Tiden är ute. Det var ${ctx.name(s.agent)}!`; ropa(s, 'Tiden är ute!'); dr(s, ctx, s.agent, 3, 'Hann inte med uppdraget'); s.wake = ctx.now + 14000; return; }
    if (s.phase === 'dom') { const v = Object.values(s.votes), ok = v.filter(Boolean).length * 2 >= v.length; s.phase = 'visa'; s.bra = ok; s.last = ok ? `${ctx.name(s.offer!)} gick på det` : `${ctx.name(s.agent)} blev utbuad`; ropa(s, ok ? 'Godkänt!' : 'Buuu!'); dr(s, ctx, ok ? s.offer! : s.agent, 3, ok ? 'Gick på det' : 'Utbuad'); s.wake = ctx.now + 14000; return; }
    if (s.phase !== 'visa') return; if (s.round >= s.rounds) { s.phase = 'over'; s.over = minst(s); return; } s.round++; nyttUppdrag(s, ctx);
  },
  bot: () => ({ t: 'dom', ok: true }),
};

// ---------- Rysk roulette ----------
interface Roul extends Hets { phase: 'val' | 'spann' | 'puh' | 'pang' | 'over'; n: number; ladd: number; tagna: { g: number; p: string }[]; g: number; turn: string; insats: number; pass: string[]; round: number; rounds: number }
function nyBricka(s: Roul, ctx: Ctx) { s.ladd = Math.floor(ctx.rng() * s.n); s.tagna = []; s.pass = []; s.insats = 2; s.phase = 'val'; s.g = -1; s.spann = false; s.last = undefined; s.heat = 0.2; s.wake = undefined; }
export const roulette: Game<Roul> = {
  id: 'roulette', name: 'Rysk roulette', min: 2, max: 12, cat: 'dryck', blurb: 'Sex shotglas, ett är laddat med chili. Ta ett glas eller skicka vidare och höj insatsen.',
  rules: ['På TV:n står en bricka med glas. Ett av dem är laddat, och ingen vet vilket.', 'På din tur väljer du ett glas på mobilen. Är det ofarligt går turen vidare.', 'Du kan också skicka vidare en gång per bricka. Då höjs insatsen med 2.', 'Insatsen börjar på 2 klunkar och höjs med 1 för varje ofarligt glas.', 'Den som tar det laddade glaset dricker insatsen och börjar på nästa bricka.', 'Minst klunkar efter sista brickan vinner.'],
  drinkRules: ['Laddat glas: drick insatsen'],
  options: [{ id: 'n', label: 'Glas på brickan', choices: [[6, '6'], [8, '8'], [10, '10']], def: 6 }, { ...rundor(5, 3, 5, 8, 12), label: 'Antal brickor' }], live: liveRundor,
  init(pids, o, ctx) { const s = { ...bas(pids), n: +o.n, turn: pick(pids, ctx.rng), round: 1, rounds: +o.rounds } as unknown as Roul; nyBricka(s, ctx); return s; },
  view(s) { const { ladd, wake, ...pub } = s; return { ...pub, ladd: s.phase === 'pang' || s.phase === 'over' ? ladd : null }; },
  waiting: (s) => (s.phase === 'val' ? [s.turn] : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'pang'); return this.tick!(s, ctx); } must(s.phase === 'val' && pid === s.turn, 'Det är inte din tur');
    if (a.t === 'pass') { must(!s.pass.includes(pid), 'Du har redan skickat vidare en gång'); s.pass.push(pid); s.insats += 2; s.heat = Math.min(1, s.heat + 0.12); s.last = `${ctx.name(pid)} vågar inte. Insatsen höjs till ${s.insats}`; ropa(s, 'Fegt!'); s.turn = after(s.pids, pid); return; }
    must(a.t === 'glas' && isInt(a.g, 0, s.n - 1) && !s.tagna.some((x) => x.g === a.g), 'Välj ett fullt glas'); s.g = a.g; s.phase = 'spann'; s.spann = true; s.last = `${ctx.name(pid)} tar glas ${a.g + 1}`; s.wake = ctx.now + 2300;
  },
  tick(s, ctx) {
    if (s.phase === 'spann') {
      s.tagna.push({ g: s.g, p: s.turn }); s.spann = false; if (s.g === s.ladd) { s.phase = 'pang'; s.heat = 1; s.last = `${ctx.name(s.turn)} tog det laddade glaset`; ropa(s, 'Chili!'); dr(s, ctx, s.turn, s.insats, 'Laddat glas'); s.wake = ctx.now + 11000; return; }
      s.phase = 'puh'; s.insats++; const kvar = s.n - s.tagna.length; s.heat = 0.2 + 0.8 * (1 - kvar / s.n); s.last = kvar === 1 ? 'Ett glas kvar. Det är laddat.' : 'Ofarligt!'; if (kvar === 2) ropa(s, 'Två glas kvar!'); if (kvar === 1) ropa(s, 'Ett glas kvar!'); s.wake = ctx.now + 1700; return;
    }
    if (s.phase === 'puh') { s.turn = after(s.pids, s.turn); s.phase = 'val'; s.g = -1; return; }
    if (s.phase !== 'pang') return; if (s.round >= s.rounds) { s.phase = 'over'; s.over = minst(s); return; } s.round++; nyBricka(s, ctx);
  },
  bot(s, pid, ctx) { const fria = Array.from({ length: s.n }, (_, i) => i).filter((i) => !s.tagna.some((x) => x.g === i)); return !s.pass.includes(pid) && fria.length <= 3 && ctx.rng() < 0.7 ? { t: 'pass' } : { t: 'glas', g: pick(fria, ctx.rng) }; },
};

// ---------- Plankan ----------
/** Risken att plankan knäcks vid varje steg. Första steget är alltid säkert. */
const RISK = [0, 0.08, 0.14, 0.2, 0.27, 0.35, 0.44, 0.55, 0.7, 1]; export const LANGD = RISK.length;
interface Plank extends Hets { phase: 'val' | 'spann' | 'visa' | 'over'; steg: number; brott: number; ute: string[]; slut: Record<string, number>; val: Record<string, boolean>; foll: string[]; round: number; rounds: number; ends: number }
function nyPlanka(s: Plank, ctx: Ctx) { s.brott = RISK.findIndex((r) => ctx.rng() < r) + 1; s.steg = 1; s.ute = [...s.pids]; s.slut = {}; s.foll = []; s.last = undefined; s.heat = 0.1; val(s, ctx); }
function val(s: Plank, ctx: Ctx) { s.phase = 'val'; s.val = {}; s.spann = false; s.ends = s.wake = ctx.now + 12000; }
export const plankan: Game<Plank> = {
  id: 'plankan', name: 'Plankan', min: 2, max: 16, cat: 'dryck', blurb: 'Ett steg till eller hoppa av? Plankan knäcks snart, men inte när du tror.',
  rules: ['Alla står på samma planka och väljer samtidigt: ett steg till, eller hoppa av.', 'Hoppar du av får du dela ut lika många klunkar som steg du gått.', 'Går du vidare kan plankan knäckas. Risken ökar för varje steg.', 'Knäcks den trillar alla som just gick vidare i vattnet och dricker lika många klunkar som steg.', 'Hinner du inte välja hoppar du av.', 'Minst klunkar efter sista rundan vinner.'],
  drinkRules: ['Hoppade av i tid: dela ut en klunk per steg', 'Plankan knäcktes under dig: drick en klunk per steg'],
  options: [rundor(5, 3, 5, 8)], live: liveRundor,
  init(pids, o, ctx) { const s = { ...bas(pids), round: 1, rounds: +o.rounds } as unknown as Plank; nyPlanka(s, ctx); return s; },
  view(s, pid) { const { brott, wake, val: v, ...pub } = s; return { ...pub, done: Object.keys(v), mine: pid ? v[pid] ?? null : null, brott: s.phase === 'visa' || s.phase === 'over' ? brott : null }; },
  waiting: (s) => (s.phase === 'val' ? s.ute.filter((p) => !(p in s.val)) : []),
  act(s, pid, a, ctx) { if (a.t === 'next') { must(s.phase === 'visa'); return this.tick!(s, ctx); } must(a.t === 'val' && s.phase === 'val' && s.ute.includes(pid), 'Du är inte kvar på plankan'); must(!(pid in s.val), 'Du har redan valt'); must(typeof a.ga === 'boolean'); s.val[pid] = a.ga; if (s.ute.every((p) => p in s.val)) this.tick!(s, ctx); },
  tick(s, ctx) {
    if (s.phase === 'val') {
      const av = s.ute.filter((p) => !s.val[p]); for (const p of av) { s.slut[p] = s.steg; ctx.give(p, s.steg, `Hoppade av efter ${s.steg} steg`); } s.ute = s.ute.filter((p) => s.val[p]);
      if (!s.ute.length) { s.phase = 'visa'; s.last = s.brott > s.steg + 1 ? `Alla hoppade av. Plankan höll i ${s.brott - s.steg - 1} steg till` : 'Alla hoppade av i sista sekunden!'; s.wake = ctx.now + 11000; return; }
      s.phase = 'spann'; s.spann = true; s.last = `${och(s.ute.map(ctx.name))} tar ett steg till`; if (s.ute.length > 4) s.last = `${s.ute.length} tar ett steg till`; s.wake = ctx.now + 2400; return;
    }
    if (s.phase === 'spann') { s.steg++; s.spann = false; s.heat = s.steg / 8; if (s.steg >= s.brott) { s.foll = s.ute; s.ute = []; s.phase = 'visa'; s.heat = 1; s.last = `${och(s.foll.slice(0, 4).map(ctx.name))}${s.foll.length > 4 ? ` och ${s.foll.length - 4} till` : ''} trillade i`; ropa(s, 'Knak!'); for (const p of s.foll) { s.slut[p] = s.steg; dr(s, ctx, p, s.steg, `Trillade i vid steg ${s.steg}`); } s.wake = ctx.now + 11000; return; } s.last = 'Den höll!'; return val(s, ctx); }
    if (s.phase !== 'visa') return; if (s.round >= s.rounds) { s.phase = 'over'; s.over = minst(s); return; } s.round++; nyPlanka(s, ctx);
  },
  bot(s, _p, ctx) { const lv = ctx.lv ?? 2; return { t: 'val', ga: ctx.rng() > RISK[s.steg] * (lv === 1 ? 1 : 1.6) }; },
};

// ---------- Dela eller sno ----------
interface Dela extends Hets { phase: 'prat' | 'spann' | 'visa' | 'over'; par: [string, string]; val: Record<string, 'dela' | 'sno'>; tips: Record<string, string>; utfall: string; pott: number; ko: string[]; round: number; rounds: number; tid: number; ends: number }
function nyttPar(s: Dela, ctx: Ctx) { const ta = (inte?: string) => { if (!s.ko.length || (s.ko.length === 1 && s.ko[0] === inte)) s.ko = [...s.ko, ...shuffle([...s.pids], ctx.rng)]; const i = s.ko.findIndex((p) => p !== inte); return s.ko.splice(i, 1)[0]; }; const a = ta(); s.par = [a, ta(a)]; s.val = {}; s.tips = {}; s.utfall = ''; s.pott = 2 + s.round; s.last = undefined; s.spann = false; s.heat = (s.round / s.rounds) * 0.7; s.phase = 'prat'; s.ends = s.wake = ctx.now + s.tid * 1000; }
export const dela: Game<Dela> = {
  id: 'dela', name: 'Dela eller sno', min: 2, max: 16, cat: 'dryck', blurb: 'Två personer, en pott och ett löfte. Håller du det?',
  rules: ['Två av er hamnar mitt emot varandra på TV:n med en pott klunkar mellan er.', 'Ni får prata, lova och ljuga så mycket ni vill. Sedan väljer ni i smyg på mobilen: dela eller sno.', 'Delar båda slipper båda, och ni får dela ut klunkar.', 'Snor bara en får den andra dricka hela potten.', 'Snor båda dricker båda hela potten.', 'Alla andra tippar hur det går. Fel tips kostar en klunk.', 'Potten växer för varje runda.', 'Minst klunkar efter sista rundan vinner.'],
  drinkRules: ['Lurad: drick potten', 'Båda snor: båda dricker potten', 'Båda delar: dela ut 2 var', 'Tippade fel: drick 1'],
  options: [{ id: 'tid', label: 'Tid att prata', choices: [[20, '20 s'], [40, '40 s'], [60, '1 min']], def: 40 }, rundor(6, 4, 6, 10)], live: { ...liveRundor, tid: (s, v) => { s.tid = v; } },
  init(pids, o, ctx) { const s = { ...bas(pids), ko: [], round: 1, rounds: +o.rounds, tid: +o.tid } as unknown as Dela; nyttPar(s, ctx); return s; },
  view(s, pid) { const { ko, wake, val: v, tips, ...pub } = s, open = s.phase === 'visa' || s.phase === 'over'; return { ...pub, done: [...Object.keys(v), ...Object.keys(tips)], mine: pid ? v[pid] ?? tips[pid] ?? null : null, val: open ? v : null, tips: open ? tips : null }; },
  waiting: (s) => (s.phase === 'prat' ? s.pids.filter((p) => !(p in s.val) && !(p in s.tips)) : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'visa'); return this.tick!(s, ctx); } must(s.phase === 'prat', 'För sent');
    if (s.par.includes(pid)) { must(a.t === 'val' && (a.v === 'dela' || a.v === 'sno'), 'Dela eller sno?'); must(!(pid in s.val), 'Du har redan valt'); s.val[pid] = a.v; } else { must(a.t === 'tips' && ['dela', 'en', 'sno'].includes(a.v), 'Välj ett tips'); must(!(pid in s.tips), 'Du har redan tippat'); s.tips[pid] = a.v; }
    if (s.pids.every((p) => p in s.val || p in s.tips)) this.tick!(s, ctx);
  },
  tick(s, ctx) {
    const [a, b] = s.par, n = ctx.name;
    if (s.phase === 'prat') { for (const p of s.par) s.val[p] ??= 'dela'; s.phase = 'spann'; s.spann = true; s.last = 'Båda har valt'; s.wake = ctx.now + 2800; return; }
    if (s.phase === 'spann') {
      const sno = s.par.filter((p) => s.val[p] === 'sno'); s.spann = false; s.phase = 'visa'; s.utfall = sno.length === 2 ? 'sno' : sno.length ? 'en' : 'dela'; s.wake = ctx.now + 13000;
      if (!sno.length) { s.last = `${n(a)} och ${n(b)} höll ord`; ropa(s, 'Båda delar!'); s.par.forEach((p) => ctx.give(p, 2, 'Ni delade')); } else if (sno.length === 2) { s.last = 'Ingen gick att lita på'; ropa(s, 'Båda snor!'); s.par.forEach((p) => dr(s, ctx, p, s.pott, 'Båda snodde')); } else { const l = sno[0] === a ? b : a; s.last = `${n(sno[0])} lurade ${n(l)}`; ropa(s, 'Lurad!'); dr(s, ctx, l, s.pott, `Lurad av ${n(sno[0])}`); }
      for (const p of s.pids) if (!s.par.includes(p) && s.tips[p] !== s.utfall && p in s.tips) dr(s, ctx, p, 1, 'Tippade fel'); return;
    }
    if (s.phase !== 'visa') return; if (s.round >= s.rounds) { s.phase = 'over'; s.over = minst(s); return; } s.round++; nyttPar(s, ctx);
  },
  bot: (s, pid, ctx) => (s.par.includes(pid) ? { t: 'val', v: ctx.rng() < 0.5 ? 'dela' : 'sno' } : { t: 'tips', v: pick(['dela', 'en', 'sno'], ctx.rng) }),
};

// ---------- Fem på fem ----------
interface Fem extends Hets { phase: 'redo' | 'tid' | 'dom' | 'visa' | 'over'; n: number; turn: string; kvar: string[]; kinds: string[]; k: string; i: number; votes: Record<string, boolean>; ends: number; old: string[]; bra: boolean }
function nyFem(s: Fem, ctx: Ctx) { if (!s.kvar.length) { s.kvar = [...s.pids]; } s.turn = s.kvar.shift()!; s.k = pick(s.kinds, ctx.rng); const all = shuffle(FEM[s.k].q.map((_, i) => i), ctx.rng); s.i = all.find((i) => !s.old.includes(s.k + i)) ?? all[0]; s.old = [...s.old.filter((x) => x !== s.k + s.i), s.k + s.i]; ctx.mark?.('fem', s.k + s.i); s.votes = {}; s.phase = 'redo'; s.last = undefined; s.heat = (5 - s.n) / 5 + 0.15; s.wake = undefined; }
export const fem: Game<Fem> = {
  id: 'fem', name: 'Fem på fem', min: 3, max: 12, cat: 'dryck', people: true, blurb: 'Fem saker på fem sekunder. Sedan fyra på fyra, tre på tre och till sist en på en.',
  rules: ['Första varvet ska alla nämna fem saker på fem sekunder, en person i taget.', 'Andra varvet är det fyra saker på fyra sekunder, sedan tre på tre, två på två och till sist en på en.', 'Ämnet visas först när du trycker på Starta.', 'De andra dömer om du hann. Minst hälften måste säga ja.', 'Insatsen höjs för varje varv.', 'Ni väljer teman innan ni startar.', 'Minst klunkar efter sista varvet vinner.'],
  drinkRules: ['Hann inte på första varvet: drick 1', 'Sedan 2, 3, 4 och till sist 5', 'Hann du: dela ut 1, eller 2 på de två sista varven'],
  options: [{ id: 'kinds', label: 'Teman', multi: true, choices: Object.entries(FEM).map(([k, x]) => [k, x.n]), def: 'mat,hemma,blandat' }], live: { kinds: (s, v) => { s.kinds = String(v).split(','); } },
  init(pids, o, ctx) { const s = { ...bas(pids), n: 5, kvar: shuffle([...pids], ctx.rng), kinds: String(o.kinds).split(','), old: ctx.seen?.('fem') ?? [] } as unknown as Fem; s.pids = [...pids]; nyFem(s, ctx); return s; },
  view(s, pid) { const { wake, old, kinds, i, votes, kvar, ...pub } = s; return { ...pub, tema: FEM[s.k].n, ask: s.phase === 'redo' ? null : FEM[s.k].q[i], efter: kvar[0] ?? null, done: Object.keys(votes), mine: pid ? votes[pid] ?? null : null }; },
  waiting: (s) => (s.phase === 'redo' ? [s.turn] : s.phase === 'dom' ? s.pids.filter((p) => p !== s.turn && !(p in s.votes)) : []),
  snabb: (s) => s.phase === 'tid',
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'visa'); return this.tick!(s, ctx); } if (a.t === 'start') { must(s.phase === 'redo' && pid === s.turn, 'Det är inte din tur'); s.phase = 'tid'; s.spann = true; s.ends = ctx.now + s.n * 1000 + 700; s.wake = s.ends; return; }
    must(a.t === 'dom' && s.phase === 'dom' && pid !== s.turn && !(pid in s.votes), 'Du har redan dömt'); must(typeof a.ok === 'boolean'); s.votes[pid] = a.ok; if (s.pids.every((p) => p === s.turn || p in s.votes)) this.tick!(s, ctx);
  },
  tick(s, ctx) {
    if (s.phase === 'tid') { s.phase = 'dom'; s.spann = false; ropa(s, 'Stopp!'); s.ends = s.wake = ctx.now + 20000; return; }
    if (s.phase === 'dom') { const v = Object.values(s.votes), ok = v.filter(Boolean).length * 2 >= v.length, n = 6 - s.n; s.phase = 'visa'; s.bra = ok; s.last = ok ? `${ctx.name(s.turn)} hann!` : `${ctx.name(s.turn)} hann inte`; ropa(s, ok ? 'Godkänt!' : 'För långsamt!'); if (ok) ctx.give(s.turn, s.n < 3 ? 2 : 1, `${s.n} på ${s.n} sekunder`); else dr(s, ctx, s.turn, n, `Hann inte ${s.n} på ${s.n}`); s.wake = ctx.now + 7000; return; }
    if (s.phase !== 'visa') return; if (!s.kvar.length) { if (s.n === 1) { s.phase = 'over'; s.over = minst(s); return; } s.n--; ropa(s, `${['', 'En', 'Två', 'Tre', 'Fyra'][s.n]} på ${['', 'en', 'två', 'tre', 'fyra'][s.n]}!`); } nyFem(s, ctx);
  },
  bot: (s) => (s.phase === 'redo' ? { t: 'start' } : { t: 'dom', ok: true }),
};

// ---------- Tvärtom ----------
export const FARGER: [string, string, string][] = [['r', 'Röd', '#D2321F'], ['b', 'Blå', '#1F62A8'], ['g', 'Grön', '#2E8245'], ['y', 'Gul', '#EBAA12']];
interface Tvart extends Hets { phase: 'redo' | 'tryck' | 'visa' | 'over'; ord: number; farg: number; efter: 'farg' | 'ord'; ordning: number[]; svar: Record<string, { v: number; ms: number }>; tjuv: string[]; dricker: Record<string, number>; snabbast: string | null; at: number; tak: number; round: number; rounds: number }
function nyTvart(s: Tvart, ctx: Ctx) { s.phase = 'redo'; s.ord = Math.floor(ctx.rng() * 4); s.farg = ctx.rng() < 0.85 ? (s.ord + 1 + Math.floor(ctx.rng() * 3)) % 4 : s.ord; s.efter = ctx.rng() < 0.55 ? 'farg' : 'ord'; s.ordning = s.round > s.rounds / 2 ? shuffle([0, 1, 2, 3], ctx.rng) : [0, 1, 2, 3]; s.svar = {}; s.tjuv = []; s.dricker = {}; s.snabbast = null; s.last = undefined; s.heat = s.round / s.rounds; s.tak = Math.round(6000 - 3200 * s.heat); s.spann = true; s.wake = ctx.now + 2600 + Math.floor(ctx.rng() * 2400); }
export const tvart: Game<Tvart> = {
  id: 'tvart', name: 'Tvärtom', min: 2, max: 16, cat: 'dryck', people: true, blurb: 'Ordet säger röd men färgen är blå. Tryck rätt, och tryck fort.',
  rules: ['TV:n säger först vad som gäller: tryck på färgen eller tryck på ordet.', 'Sedan dyker ett ord upp, till exempel Röd skrivet i blått.', 'Tryck rätt på mobilen så fort du kan. Den som är långsammast dricker.', 'Trycker du fel, tjuvstartar eller inte hinner blir det dyrare.', 'Det går fortare för varje runda, och efter halva spelet byter knapparna plats.', 'Minst klunkar efter sista rundan vinner.'],
  drinkRules: ['Rätt men långsammast: drick 1', 'Fel, för sent eller tjuvstart: drick 2', 'Snabbast av alla: dela ut 1'],
  options: [rundor(10, 8, 10, 15, 20)], live: liveRundor,
  init(pids, o, ctx) { const s = { ...bas(pids), round: 1, rounds: +o.rounds } as unknown as Tvart; nyTvart(s, ctx); return s; },
  view(s, pid) { const { wake, ord, farg, svar, ...pub } = s, syns = s.phase !== 'redo' && !(pid && s.phase === 'tryck'); return { ...pub, ord: syns ? ord : null, farg: syns ? farg : null, done: [...Object.keys(svar), ...s.tjuv], mine: pid ? svar[pid] ?? null : null, svar: s.phase === 'visa' || s.phase === 'over' ? svar : null }; },
  waiting: (s) => (s.phase === 'tryck' ? s.pids.filter((p) => !(p in s.svar) && !s.tjuv.includes(p)) : []),
  snabb: (s) => s.phase === 'redo' || s.phase === 'tryck',
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'visa'); return this.tick!(s, ctx); } must(a.t === 'tryck' && isInt(a.v, 0, 3)); must(s.phase === 'redo' || s.phase === 'tryck', 'För sent'); must(a.r === undefined || a.r === s.round, 'För sent'); must(!(pid in s.svar) && !s.tjuv.includes(pid), 'Du har redan tryckt');
    if (s.phase === 'redo') { s.tjuv.push(pid); if (s.tjuv.length === s.pids.length) { s.phase = 'tryck'; this.tick!(s, ctx); } return; } s.svar[pid] = { v: a.v, ms: ctx.now - s.at }; if (!this.waiting(s).length) this.tick!(s, ctx);
  },
  tick(s, ctx) {
    if (s.phase === 'redo') { s.phase = 'tryck'; s.spann = false; s.at = ctx.now; s.wake = ctx.now + s.tak; return; }
    if (s.phase === 'tryck') {
      const ratt = s.efter === 'farg' ? s.farg : s.ord, ok = s.pids.filter((p) => s.svar[p]?.v === ratt).sort((a, b) => s.svar[a].ms - s.svar[b].ms); s.spann = false; s.phase = 'visa';
      for (const p of s.pids) if (!ok.includes(p)) { s.dricker[p] = 2; dr(s, ctx, p, 2, s.tjuv.includes(p) ? 'Tjuvstart' : s.svar[p] ? 'Fel färg' : 'För sent'); } if (ok.length > 1) { const l = ok[ok.length - 1]; s.dricker[l] = 1; dr(s, ctx, l, 1, 'Långsammast'); } s.snabbast = ok[0] ?? null; if (ok.length && s.pids.length > 2) ctx.give(ok[0], 1, 'Snabbast');
      s.last = ok.length ? `${ctx.name(ok[0])} var snabbast på ${(s.svar[ok[0]].ms / 1000).toFixed(2).replace('.', ',')} s` : 'Alla hade fel!'; if (!ok.length) ropa(s, 'Alla fel!'); s.wake = ctx.now + 5500; return;
    }
    if (s.phase !== 'visa') return; if (s.round >= s.rounds) { s.phase = 'over'; s.over = minst(s); return; } s.round++; if (s.round === Math.floor(s.rounds / 2) + 1) ropa(s, 'Knapparna byter plats!'); nyTvart(s, ctx);
  },
  bot: (s, _p, ctx) => ({ t: 'tryck', v: ctx.rng() < 0.8 ? (s.efter === 'farg' ? s.farg : s.ord) : Math.floor(ctx.rng() * 4) }),
};

// ---------- Musikstoppet ----------
interface Mus extends Hets { phase: 'redo' | 'dans' | 'stopp' | 'visa' | 'over'; tryckt: string[]; tjuv: string[]; sist: string[]; turn: string; round: number; rounds: number; ends: number }
export const musik: Game<Mus> = {
  id: 'musik', name: 'Musikstoppet', min: 3, max: 16, cat: 'dryck', people: true, blurb: 'Dansa tills det tar stopp. Sist att trycka dricker.',
  rules: ['Alla reser sig och dansar medan diskot är igång på TV:n.', 'När musiken stannar fryser TV:n och hela skärmen blir röd. Tryck på mobilen så fort du kan.', 'Den som trycker sist dricker.', 'Trycker du medan musiken spelar är det tjuvstart.', 'TV:n försöker lura er med blinkningar. Det är bara på riktigt när det står Stopp.', 'Har TV:n inget ljud? Under Ljud kan ni spela musiken från en mobil. Spelet går också att köra helt utan ljud.', 'Minst klunkar efter sista rundan vinner.'],
  drinkRules: ['Sist att trycka: drick 3', 'Tjuvstart: drick 2', 'Tryckte aldrig: drick 3'],
  options: [rundor(8, 5, 8, 12)], live: liveRundor,
  init(pids, o, ctx) { return { ...bas(pids), phase: 'redo', tryckt: [], tjuv: [], sist: [], turn: pick(pids, ctx.rng), round: 1, rounds: +o.rounds, ends: 0, heat: 0.2 } as unknown as Mus; },
  view(s) { const { wake, ...pub } = s; return { ...pub, done: s.tryckt }; },
  waiting: (s) => (s.phase === 'redo' ? [s.turn] : s.phase === 'stopp' ? s.pids.filter((p) => !s.tryckt.includes(p) && !s.tjuv.includes(p)) : []),
  snabb: (s) => s.phase === 'dans' || s.phase === 'stopp',
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'visa'); return this.tick!(s, ctx); } if (a.t === 'start') { must(s.phase === 'redo' && pid === s.turn, 'Någon annan startar musiken'); s.phase = 'dans'; s.tryckt = []; s.tjuv = []; s.sist = []; s.last = undefined; s.wake = ctx.now + 5000 + Math.floor(ctx.rng() * 14000); return; }
    must(a.t === 'tryck' && (s.phase === 'dans' || s.phase === 'stopp'), 'För sent'); must(a.r === undefined || a.r === s.round, 'För sent'); must(!s.tryckt.includes(pid) && !s.tjuv.includes(pid), 'Du har redan tryckt');
    if (s.phase === 'dans') { s.tjuv.push(pid); s.last = `${ctx.name(pid)} tjuvstartade`; dr(s, ctx, pid, 2, 'Tjuvstart'); if (s.pids.length - s.tjuv.length < 2) { s.phase = 'visa'; s.last = 'Nästan alla tjuvstartade!'; ropa(s, 'Lugna er!'); s.wake = ctx.now + 8000; } return; }
    s.tryckt.push(pid); if (this.waiting(s).length <= 1) this.tick!(s, ctx);
  },
  tick(s, ctx) {
    if (s.phase === 'dans') { s.phase = 'stopp'; s.wake = ctx.now + 6000; return; }
    if (s.phase === 'stopp') { s.sist = this.waiting(s); s.phase = 'visa'; s.last = s.sist.length === 1 ? `${ctx.name(s.sist[0])} var sist` : s.sist.length > 3 ? `${s.sist.length} tryckte aldrig` : `${och(s.sist.map(ctx.name))} tryckte aldrig`; ropa(s, s.sist.length === 1 ? `${ctx.name(s.sist[0])} var sist!` : 'Sov ni?'); s.sist.forEach((p) => dr(s, ctx, p, 3, 'Sist att trycka')); s.wake = ctx.now + 15000; return; }
    if (s.phase !== 'visa') return; if (s.round >= s.rounds) { s.phase = 'over'; s.over = minst(s); return; } s.round++; s.heat = 0.2 + (0.8 * s.round) / s.rounds; s.turn = s.sist[0] ?? after(s.pids, s.turn); s.phase = 'redo'; s.last = undefined;
  },
  bot: (s) => (s.phase === 'redo' ? { t: 'start' } : { t: 'tryck' }),
};

// ---------- Piskan ----------
interface Pisk extends Hets { phase: 'redo' | 'ladda' | 'pisk' | 'traff' | 'over'; har: string; fran: string | null; miss: string | null; at: number; slut: number; tid: number; n: number; traffar: number; ends: number }
function ladda(s: Pisk, ctx: Ctx) { const kvar = Math.max(0, s.slut - ctx.now) / (s.tid * 1000); s.phase = 'ladda'; s.heat = 1 - kvar * 0.8; s.fran = s.miss = null; s.wake = ctx.now + 1600 + Math.floor(ctx.rng() * (2500 + 4500 * kvar)); }
export const piskan: Game<Pisk> = {
  id: 'piskan', name: 'Piskan', min: 3, max: 16, cat: 'dryck', akta: true, people: true, blurb: 'Snurra piskan i luften och piska någon precis när det smäller.',
  rules: ['En av er har piskan. Snurra armen i luften som ett lasso medan musiken går.', 'När pisksnärten kommer på TV:n ska du snabbt trycka på den du vill piska. Det syns och hörs samtidigt.', 'Träffar du i tid dricker den personen och tar över piskan.', 'Trycker du för tidigt eller för sent dricker du själv och har kvar piskan.', 'Snärtarna kommer tätare ju närmare slutet ni är.', 'Den som har piskan när låten är slut dricker extra.', 'Minst klunkar vinner.'],
  drinkRules: ['Blev piskad: drick 1', 'För tidigt eller för sent: drick 2', 'Har piskan när låten är slut: drick 4'],
  options: [{ id: 'tid', label: 'Låtens längd', choices: [[60, '1 min'], [120, '2 min'], [180, '3 min']], def: 120 }],
  init(pids, o, ctx) { return { ...bas(pids), phase: 'redo', har: pick(pids, ctx.rng), fran: null, miss: null, at: 0, slut: 0, tid: +o.tid, n: 0, traffar: 0, ends: 0, heat: 0.15 } as unknown as Pisk; },
  view(s) { const { wake, slut, ...pub } = s; return pub; },
  waiting: (s) => (s.phase === 'redo' || s.phase === 'pisk' ? [s.har] : []),
  snabb: (s) => s.phase !== 'redo',
  act(s, pid, a, ctx) {
    must(pid === s.har, 'Du har inte piskan'); if (a.t === 'start') { must(s.phase === 'redo'); s.slut = s.ends = ctx.now + s.tid * 1000; return ladda(s, ctx); }
    must(a.t === 'pisk' && s.pids.includes(a.p) && a.p !== pid, 'Välj någon annan'); must(s.phase === 'ladda' || s.phase === 'pisk', 'Vänta på nästa snärt'); must(a.n === undefined || a.n === s.n, 'För sent');
    if (s.phase === 'ladda') { s.miss = 'För tidigt!'; s.last = `${ctx.name(pid)} piskade för tidigt`; dr(s, ctx, pid, 2, 'Piskade för tidigt'); s.phase = 'traff'; s.wake = ctx.now + 1800; return; }
    s.fran = pid; s.har = a.p; s.traffar++; s.last = `${ctx.name(pid)} piskade ${ctx.name(a.p)}!`; dr(s, ctx, a.p, 1, `Piskad av ${ctx.name(pid)}`); s.phase = 'traff'; s.wake = ctx.now + 1800;
  },
  tick(s, ctx) {
    if (s.phase === 'ladda') { s.phase = 'pisk'; s.n++; s.at = ctx.now; s.last = undefined; s.wake = ctx.now + 1900; return; }
    if (s.phase === 'pisk') { s.miss = 'För sent!'; s.last = `${ctx.name(s.har)} var för långsam`; dr(s, ctx, s.har, 2, 'Piskade för sent'); s.phase = 'traff'; s.wake = ctx.now + 1800; return; }
    if (s.phase !== 'traff') return; if (ctx.now >= s.slut) { s.last = `${ctx.name(s.har)} har piskan när låten är slut`; ropa(s, 'Låten är slut!'); dr(s, ctx, s.har, 4, 'Har piskan kvar'); s.phase = 'over'; s.over = minst(s); return; } ladda(s, ctx);
  },
  bot: (s, pid, ctx) => (s.phase === 'redo' ? { t: 'start' } : { t: 'pisk', p: pick(s.pids.filter((p) => p !== pid), ctx.rng) }),
};

// ---------- Högre lägre ----------
interface Hog extends Hets { phase: 'val' | 'vand' | 'ratt' | 'fel' | 'over'; deck: Card[]; total: number; rad: Card[]; nasta: Card | null; turn: string; kedja: number; egna: number; guess: 'over' | 'under'; rekord: number }
export const hogre: Game<Hog> = {
  id: 'hogre', name: 'Högre lägre', min: 2, max: 16, cat: 'dryck', akta: true, blurb: 'Är nästa kort högre eller lägre? Kedjan växer tills någon spricker.',
  rules: ['Ett kort ligger uppe på TV:n. Gissa om nästa är högre eller lägre.', 'Gissar du rätt växer kedjan. Efter tre rätt i rad får du skicka vidare till nästa person.', 'Kedjan följer med när du skickar vidare, så den blir farligare för varje person.', 'Gissar du fel dricker du lika många klunkar som kedjan är lång, plus en. Samma valör räknas som fel.', 'Efter ett fel börjar nästa person på en ny kedja.', 'Minst klunkar när korten är slut vinner.'],
  drinkRules: ['Fel: drick kedjans längd plus 1', 'Klarar du sex rätt på en tur: dela ut 3'],
  options: [{ id: 'n', label: 'Antal kort', choices: [[26, 'Halva leken'], [52, 'Hela leken'], [104, 'Två lekar']], def: 52 }],
  init(pids, o, ctx) { const n = +o.n, d = shuffle([...deck52(), ...(n > 52 ? deck52().map((c) => `${c}b`) : [])], ctx.rng).slice(0, n); return { ...bas(pids), phase: 'val', total: n, rad: [d.pop()!], deck: d, nasta: null, turn: pick(pids, ctx.rng), kedja: 0, egna: 0, guess: 'over', rekord: 0 } as unknown as Hog; },
  view(s) { const { deck, nasta, wake, ...pub } = s; return { ...pub, left: deck.length, rad: s.rad.slice(-7) }; },
  waiting: (s) => (s.phase === 'val' ? [s.turn] : []),
  act(s, pid, a, ctx) { must(s.phase === 'val' && pid === s.turn, 'Det är inte din tur'); if (a.t === 'pass') { must(s.egna >= 3, 'Du måste ha tre rätt i rad först'); s.last = `${ctx.name(pid)} skickar vidare en kedja på ${s.kedja}`; ropa(s, 'Skickar vidare!'); s.turn = after(s.pids, pid); s.egna = 0; return; } must(a.t === 'g' && (a.v === 'over' || a.v === 'under'), 'Högre eller lägre?'); s.guess = a.v; s.nasta = s.deck.pop()!; s.phase = 'vand'; s.spann = true; s.last = `${ctx.name(pid)} säger ${a.v === 'over' ? 'högre' : 'lägre'}`; s.wake = ctx.now + Math.min(2400, 1100 + s.kedja * 130); },
  tick(s, ctx) {
    if (s.phase === 'vand') {
      const a = rank(s.rad[s.rad.length - 1]), b = rank(s.nasta!), ok = s.guess === 'over' ? b > a : b < a; s.rad.push(s.nasta!); s.nasta = null; s.spann = false;
      if (ok) { s.kedja++; s.egna++; s.rekord = Math.max(s.rekord, s.kedja); s.phase = 'ratt'; s.last = 'Rätt!'; s.heat = Math.min(1, s.kedja / 9); if (s.egna === 6) { ropa(s, 'Sex i rad!'); ctx.give(s.turn, 3, 'Sex rätt i rad'); } else if (s.kedja > 3 && s.kedja % 2 === 0) ropa(s, `${s.kedja} i kedjan!`); s.wake = ctx.now + 1100; return; }
      const n = s.kedja + 1; s.phase = 'fel'; s.last = a === b ? `Samma! ${ctx.name(s.turn)} dricker ${n}` : `Fel! ${ctx.name(s.turn)} dricker ${n}`; ropa(s, n > 5 ? 'Katastrof!' : 'Fel!'); dr(s, ctx, s.turn, n, 'Kedjan sprack'); s.wake = ctx.now + 3800; return;
    }
    if (s.phase === 'fel') { s.kedja = 0; s.egna = 0; s.heat = 0.1; s.turn = after(s.pids, s.turn); } else if (s.phase !== 'ratt') return; if (!s.deck.length) { s.phase = 'over'; s.over = minst(s); return; } s.phase = 'val';
  },
  bot(s, _p, ctx) { const r = rank(s.rad[s.rad.length - 1]); return s.egna >= 3 && ((r > 5 && r < 11) || ctx.rng() < 0.3) ? { t: 'pass' } : { t: 'g', v: r < 8 ? 'over' : 'under' }; },
};
