import { Base, Game, after, fromPids, must, pick, shuffle } from '../types';

export type Col = 'brun' | 'ljus' | 'rosa' | 'oran' | 'rod' | 'gul' | 'gron' | 'bla' | 'tag' | 'verk';
/** Namn, kort som krävs, värde och hyra per antal kort. */
export const COL: Record<Col, { n: string; size: number; v: number; rent: number[]; streets: string[] }> = {
  brun: { n: 'Bakgården', size: 2, v: 1, rent: [1, 2], streets: ['Grusvägen', 'Bakgatan'] }, ljus: { n: 'Hamnen', size: 3, v: 1, rent: [1, 2, 3], streets: ['Fiskargränd', 'Hamnplan', 'Måsvägen'] },
  rosa: { n: 'Trädgården', size: 3, v: 2, rent: [1, 2, 4], streets: ['Rosenstigen', 'Syrenallén', 'Pionvägen'] }, oran: { n: 'Höstbacken', size: 3, v: 2, rent: [1, 3, 5], streets: ['Höstvägen', 'Lönntorget', 'Kastanjegatan'] },
  rod: { n: 'Teatern', size: 3, v: 3, rent: [2, 3, 6], streets: ['Tegelgatan', 'Teaterplan', 'Rubintorget'] }, gul: { n: 'Soltorget', size: 3, v: 3, rent: [2, 4, 6], streets: ['Solvägen', 'Smörgatan', 'Citronplan'] },
  gron: { n: 'Parken', size: 3, v: 4, rent: [2, 4, 7], streets: ['Parkvägen', 'Skogsallén', 'Ängsbacken'] }, bla: { n: 'Slottet', size: 2, v: 4, rent: [3, 8], streets: ['Slottsbacken', 'Kungsterrassen'] },
  tag: { n: 'Stationerna', size: 4, v: 2, rent: [1, 2, 3, 4], streets: ['Norra station', 'Södra station', 'Östra station', 'Västra station'] }, verk: { n: 'Verken', size: 2, v: 2, rent: [1, 2], streets: ['Elverket', 'Vattenverket'] },
};
export const COLS = Object.keys(COL) as Col[];
export type T = 'cash' | 'prop' | 'wild' | 'rent' | 'go' | 'debt' | 'bday' | 'sly' | 'swap' | 'kupp' | 'no' | 'dbl' | 'hus' | 'hot';
export interface D { id: number; t: T; v: number; n: string; cs?: Col[] }
export const TXT: Partial<Record<T, string>> = { rent: 'Ta hyra för ett av kvarteren', go: 'Ta två nya kort', debt: 'En spelare betalar 5M', bday: 'Alla betalar 2M', sly: 'Ta en gata som inte är med i ett helt kvarter', swap: 'Byt en gata med någon', kupp: 'Ta ett helt kvarter', no: 'Säg nej till något som drabbar dig', dbl: 'Lägg med en hyra, så blir den dubbel', hus: 'Hyran på ett helt kvarter höjs med 3M', hot: 'Hyran på ett kvarter med kafé höjs med 4M' };
export interface Set1 { sid: number; c: Col; cards: D[]; hus?: D; hot?: D }
type Kind = 'money' | 'sly' | 'swap' | 'kupp';
interface S extends Base {
  phase: 'play' | 'dem' | 'toss' | 'over'; hands: Record<string, D[]>; bank: Record<string, D[]>; sets: Record<string, Set1[]>; deck: D[]; out: D[]; turn: string; left: number; sid: number; shown: { by: string; cards: D[] } | null;
  /** Krav som väntar på svar. open: vem som ska svara för varje drabbad, och antal nej. */
  dem: { by: string; kind: Kind; amount: number; why: string; take?: number; give?: number; sid?: number; open: Record<string, { who: string; n: number }> } | null;
}
const all = COLS;
export function buildDeck(): D[] {
  const d: Omit<D, 'id'>[] = [], add = (n: number, x: Omit<D, 'id'>) => { for (let i = 0; i < n; i++) d.push(x); };
  for (const c of COLS) for (const n of COL[c].streets) add(1, { t: 'prop', v: COL[c].v, n, cs: [c] });
  for (const [a, b, n, v] of [['ljus', 'brun', 1, 1], ['ljus', 'tag', 1, 4], ['rosa', 'oran', 2, 2], ['rod', 'gul', 2, 3], ['bla', 'gron', 1, 4], ['gron', 'tag', 1, 4], ['tag', 'verk', 1, 2]] as [Col, Col, number, number][]) add(n, { t: 'wild', v, n: 'en valfri gata', cs: [a, b] });
  add(2, { t: 'wild', v: 0, n: 'en valfri gata', cs: all });
  add(2, { t: 'kupp', v: 5, n: 'Storkuppen' }); add(3, { t: 'no', v: 4, n: 'Nej tack!' }); add(3, { t: 'sly', v: 3, n: 'Smygaren' }); add(3, { t: 'swap', v: 3, n: 'Bytet' }); add(3, { t: 'debt', v: 3, n: 'Indrivaren' }); add(3, { t: 'bday', v: 2, n: 'Gatufest' }); add(10, { t: 'go', v: 1, n: 'Ta två' }); add(3, { t: 'hus', v: 3, n: 'Kafé' }); add(2, { t: 'hot', v: 4, n: 'Takbar' }); add(2, { t: 'dbl', v: 1, n: 'Dubbel hyra' });
  for (const cs of [['ljus', 'brun'], ['rosa', 'oran'], ['rod', 'gul'], ['bla', 'gron'], ['tag', 'verk']] as Col[][]) add(2, { t: 'rent', v: 1, n: 'Hyra', cs }); add(3, { t: 'rent', v: 3, n: 'Hyra av en', cs: all });
  for (const [v, n] of [[1, 6], [2, 5], [3, 3], [4, 3], [5, 2], [10, 1]]) add(n, { t: 'cash', v, n: `${v}M` });
  return d.map((x, id) => ({ ...x, id }));
}
export const full = (x: Set1) => x.cards.length >= COL[x.c].size && x.cards.some((c) => (c.cs?.length ?? 0) < 10);
export const rentOf = (x: Set1) => COL[x.c].rent[Math.min(x.cards.length, COL[x.c].size) - 1] + (full(x) ? (x.hus ? 3 : 0) + (x.hot ? 4 : 0) : 0);
export const fulls = (sets: Set1[]) => new Set(sets.filter(full).map((x) => x.c)).size;
const sum = (cs: D[]) => cs.reduce((a, c) => a + c.v, 0);
/** Allt som går att betala med. */
export const assets = (bank: D[], sets: Set1[]): D[] => [...bank, ...sets.flatMap((x) => [...x.cards.filter((c) => c.v), ...(x.hot ? [x.hot] : []), ...(x.hus ? [x.hus] : [])])];
function draw(s: S, p: string, n: number, ctx: any) { while (n--) { if (!s.deck.length) { s.deck = shuffle(s.out, ctx.rng); s.out = []; } const c = s.deck.pop(); if (c) s.hands[p].push(c); } }
function place(s: S, p: string, card: D, c: Col) {
  const x = s.sets[p].filter((k) => k.c === c && k.cards.length < COL[c].size).sort((a, b) => b.cards.length - a.cards.length)[0];
  if (x) x.cards.push(card); else s.sets[p].push({ sid: s.sid++, c, cards: [card] });
}
/** Tar bort ett kort från bordet. Hus och hotell flyttas till banken om färgen inte längre är hel. */
function lift(s: S, p: string, id: number): { card: D; c: Col } | null {
  for (const x of s.sets[p]) {
    const i = x.cards.findIndex((c) => c.id === id); if (i < 0) continue; const [card] = x.cards.splice(i, 1);
    if (!full(x)) { for (const k of ['hot', 'hus'] as const) if (x[k]) { s.bank[p].push(x[k]!); x[k] = undefined; } }
    if (!x.cards.length) s.sets[p].splice(s.sets[p].indexOf(x), 1); return { card, c: x.c };
  }
  return null;
}
const find = (s: S, p: string, id: any) => { for (const x of s.sets[p] ?? []) { const c = x.cards.find((k) => k.id === id); if (c) return { x, c }; } return null; };
function won(s: S, ctx: any) {
  if (s.over) return true; const w = [s.turn, ...s.pids.filter((p) => p !== s.turn)].find((p) => fulls(s.sets[p]) >= 3); if (!w) return false;
  s.phase = 'over'; s.wake = undefined; s.dem = null; s.last = `${ctx.name(w)} har tre hela kvarter`; ctx.give(w, 3, 'Vann'); const worth = (p: string) => sum(assets(s.bank[p], s.sets[p])), r = [...s.pids].sort((a, b) => +(b === w) - +(a === w) || fulls(s.sets[b]) - fulls(s.sets[a]) || worth(b) - worth(a));
  s.over = { winners: [w], rows: r.map((pid) => ({ pid, score: `${fulls(s.sets[pid])} hela kvarter, ${worth(pid)}M` })) }; return true;
}
function turnTo(s: S, p: string, ctx: any) { s.turn = p; s.left = 3; s.phase = 'play'; s.shown = null; draw(s, p, s.hands[p].length ? 2 : 5, ctx); }
function demand(s: S, by: string, to: string[], d: { kind: Kind; amount?: number; why: string; take?: number; give?: number; sid?: number }, ctx: any) {
  const open: Record<string, { who: string; n: number }> = {}; for (const p of to) if (d.kind !== 'money' || assets(s.bank[p], s.sets[p]).length) open[p] = { who: p, n: 0 };
  s.dem = { by, amount: 0, ...d, open }; s.phase = 'dem'; closing(s, ctx); if (!Object.keys(open).length) s.last = 'Ingen hade något att betala med';
}
function closing(s: S, ctx: any) { if (won(s, ctx)) return; if (s.dem && !Object.keys(s.dem.open).length) { s.dem = null; s.phase = 'play'; } }
/** Den drabbade går med på det, eller fick ge sig. */
function effect(s: S, p: string, ids: number[] | null, ctx: any) {
  const d = s.dem!, by = d.by;
  if (d.kind === 'money') {
    const got: D[] = []; for (const id of ids!) {
      const i = s.bank[p].findIndex((c) => c.id === id); if (i >= 0) { const [c] = s.bank[p].splice(i, 1); s.bank[by].push(c); got.push(c); continue; }
      const b = s.sets[p].find((x) => x.hus?.id === id || x.hot?.id === id); if (b) { const k = b.hot?.id === id ? 'hot' : 'hus'; got.push(b[k]!); s.bank[by].push(b[k]!); b[k] = undefined; if (k === 'hus' && b.hot) { s.bank[p].push(b.hot); b.hot = undefined; } continue; }
      const l = lift(s, p, id)!; got.push(l.card); place(s, by, l.card, l.c);
    }
    s.last = `${ctx.name(p)} betalar ${sum(got)}M till ${ctx.name(by)}`; if (sum(got) >= 5) ctx.drink(p, 1, 'Betalade minst 5M');
  } else if (d.kind === 'kupp') { const i = s.sets[p].findIndex((x) => x.sid === d.sid); if (i >= 0) { const [x] = s.sets[p].splice(i, 1); s.sets[by].push(x); s.last = `${ctx.name(by)} tar hela ${COL[x.c].n} från ${ctx.name(p)}`; ctx.drink(p, 2, 'Blev av med ett helt kvarter'); } }
  else {
    const l = lift(s, p, d.take!); if (l) place(s, by, l.card, l.c); let m = null as { card: D; c: Col } | null; if (d.kind === 'swap') { m = lift(s, by, d.give!); if (m) place(s, p, m.card, m.c); }
    s.last = m ? `${ctx.name(by)} byter till sig ${l!.card.n} av ${ctx.name(p)}` : `${ctx.name(by)} tar ${l?.card.n} från ${ctx.name(p)}`; if (!m) ctx.drink(p, 1, 'Blev av med en gata');
  }
  delete d.open[p];
}

export const kvarter: Game<S> = {
  id: 'kvarter', name: 'Kvarteret', min: 2, max: 8, cat: 'kort',
  like: 'Monopoly Deal', blurb: 'Samla tre hela kvarter före alla andra. Ta hyra, sno gator och säg nej tack.',
  rules: ['Först med tre olika hela kvarter framför sig vinner.', 'Varje tur får du två nya kort, eller fem om handen var tom. Sedan får du lägga högst tre kort.', 'Ett kort kan läggas som gata på bordet, som pengar i din bank eller användas för det som står på det. Gator kan inte läggas i banken.', 'Hyra: alla andra betalar hyran för ett av kvarteren på kortet. Hyra av en gäller valfritt kvarter men bara en person. Dubbel hyra läggs samtidigt och räknas som ett eget kort.', 'Du betalar från banken eller med gator på bordet, aldrig från handen. Du får ingen växel. Räcker det inte ger du allt du har.', 'Smygaren tar en gata, Bytet byter en gata. Ingen av dem fungerar på ett helt kvarter. Storkuppen tar ett helt kvarter.', 'Nej tack! stoppar något som drabbar dig. Den andra kan svara med ett eget Nej tack!', 'Kafé och takbar byggs på hela kvarter, inte på stationer eller verk. Takbar kräver kafé.', 'Kort som passar i flera kvarter kan du flytta fritt under din egen tur.', 'Har du fler än sju kort när turen är slut slänger du ner till sju.'],
  drinkRules: ['Betalar minst 5M på en gång: 1 klunk', 'Blir av med en gata: 1 klunk. Ett helt kvarter: 2 klunkar', 'Vinnaren delar ut 3 klunkar'],
  options: [],
  init(pids, _o, ctx) {
    let d = buildDeck(); if (pids.length > 5) d = [...d, ...buildDeck().map((c) => ({ ...c, id: c.id + 106 }))]; shuffle(d, ctx.rng);
    const s = { pids, hands: fromPids(pids, () => d.splice(0, 5)), bank: fromPids(pids, () => []), sets: fromPids(pids, () => []), deck: d, out: [], sid: 1, dem: null, shown: null } as unknown as S; turnTo(s, pick(pids, ctx.rng), ctx); return s;
  },
  view(s, pid) {
    const { hands, deck, out, sid, ...pub } = s;
    return { ...pub, hand: pid ? hands[pid] ?? null : null, counts: fromPids(s.pids, (p) => hands[p].length), deckLeft: deck.length, sums: fromPids(s.pids, (p) => sum(s.bank[p])), fulls: fromPids(s.pids, (p) => fulls(s.sets[p])) };
  },
  waiting: (s) => (s.phase === 'play' || s.phase === 'toss' ? [s.turn] : s.phase === 'dem' ? [...new Set(Object.values(s.dem!.open).map((o) => o.who))] : []),
  act(s, pid, a, ctx) {
    if (s.phase === 'dem') {
      const d = s.dem!, p = a.p ?? pid, o = d.open[p]; must(o && o.who === pid, 'Vänta på de andra');
      if (a.t === 'no') {
        const i = s.hands[pid].findIndex((c) => c.t === 'no'); must(i >= 0, 'Du har inget Nej tack!'); const [c] = s.hands[pid].splice(i, 1); s.out.push(c); s.shown = { by: pid, cards: [c] }; o.n++; s.last = `${ctx.name(pid)}: Nej tack!`; o.who = pid === p ? d.by : p;
        // Den som krävde kan bara stå på sig med ett eget Nej tack!
        if (o.who === d.by && !s.hands[d.by].some((x) => x.t === 'no')) { delete d.open[p]; closing(s, ctx); } return;
      }
      if (pid !== p) { must(a.t === 'ok'); delete d.open[p]; return closing(s, ctx); }
      if (d.kind !== 'money') { must(a.t === 'ok'); effect(s, p, null, ctx); return closing(s, ctx); }
      must(a.t === 'pay' && Array.isArray(a.ids) && new Set(a.ids).size === a.ids.length); const have = assets(s.bank[p], s.sets[p]), pay = have.filter((c) => a.ids.includes(c.id)); must(pay.length === a.ids.length, 'Välj kort från banken eller bordet');
      must(sum(pay) >= d.amount || pay.length === have.length, `Du måste betala ${d.amount}M`); effect(s, p, a.ids, ctx); return closing(s, ctx);
    }
    must(s.turn === pid, 'Vänta på din tur'); const h = s.hands[pid], c = h.find((x) => x.id === a.id), drop = (x: D) => { h.splice(h.indexOf(x), 1); };
    if (s.phase === 'toss') { must(a.t === 'toss' && c, 'Välj ett kort att slänga'); drop(c); s.out.push(c); if (h.length <= 7) turnTo(s, after(s.pids, pid), ctx); return; }
    must(s.phase === 'play');
    if (a.t === 'end') { if (h.length > 7) { s.phase = 'toss'; return; } s.last = undefined; turnTo(s, after(s.pids, pid), ctx); return; }
    if (a.t === 'move') { const f = find(s, pid, a.id); must(f && f.c.t === 'wild' && f.c.cs!.includes(a.c) && f.x.c !== a.c, 'Det kortet går inte att flytta dit'); const l = lift(s, pid, a.id)!; place(s, pid, l.card, a.c); won(s, ctx); return; }
    must(s.left > 0, 'Du har lagt tre kort'); must(c, 'Välj ett kort'); s.last = undefined;
    if (a.t === 'bank') { must(c.t !== 'prop' && c.t !== 'wild', 'Gator kan inte läggas i banken'); drop(c); s.bank[pid].push(c); s.left--; s.shown = null; s.last = `${ctx.name(pid)} sätter in ${c.v}M`; return; }
    if (a.t === 'prop') { must((c.t === 'prop' || c.t === 'wild') && c.cs!.includes(a.c), 'Välj kvarter'); drop(c); place(s, pid, c, a.c); s.left--; s.shown = null; s.last = `${ctx.name(pid)} lägger ut ${c.t === 'wild' ? `en valfri i ${COL[a.c as Col].n}` : c.n}`; won(s, ctx); return; }
    must(a.t === 'play'); const foe = typeof a.to === 'string' && a.to !== pid && s.pids.includes(a.to) ? (a.to as string) : null, rest = s.pids.filter((p) => p !== pid), me = ctx.name(pid);
    const use = (cs: D[]) => { cs.forEach(drop); s.out.push(...cs); s.left -= cs.length; s.shown = { by: pid, cards: cs }; };
    if (c.t === 'go') { use([c]); draw(s, pid, 2, ctx); s.last = `${me} tar två kort`; return; }
    if (c.t === 'debt') { must(foe, 'Välj vem som ska betala'); use([c]); return demand(s, pid, [foe], { kind: 'money', amount: 5, why: `${me} driver in 5M` }, ctx); }
    if (c.t === 'bday') { use([c]); return demand(s, pid, rest, { kind: 'money', amount: 2, why: `${me} ordnar gatufest och vill ha 2M` }, ctx); }
    if (c.t === 'rent') {
      const own = s.sets[pid].filter((x) => x.c === a.c); must(c.cs!.includes(a.c) && own.length, 'Du har ingen gata i det kvarteret'); const one = c.cs!.length > 2; must(!one || foe, 'Välj vem som ska betala');
      const dbl = h.filter((x) => x.t === 'dbl').slice(0, Math.max(0, Math.min(+a.dbl || 0, s.left - 1))), n = Math.max(...own.map(rentOf)) * 2 ** dbl.length; use([c, ...dbl]);
      return demand(s, pid, one ? [foe!] : rest, { kind: 'money', amount: n, why: `${me} tar ${n}M i hyra för ${COL[a.c as Col].n}` }, ctx);
    }
    if (c.t === 'hus' || c.t === 'hot') { const x = s.sets[pid].find((k) => k.sid === a.sid); must(x && full(x) && x.c !== 'tag' && x.c !== 'verk', 'Bygg på ett helt kvarter, inte stationer eller verk'); must(c.t === 'hus' ? !x.hus : x.hus && !x.hot, c.t === 'hus' ? 'Det finns redan ett kafé' : 'Takbar kräver ett kafé'); drop(c); x[c.t] = c; s.left--; s.shown = { by: pid, cards: [c] }; s.last = `${me} bygger ${c.n.toLowerCase()} på ${COL[x.c].n}`; return; }
    if (c.t === 'kupp') { must(foe, 'Välj en spelare'); const x = s.sets[foe].find((k) => k.sid === a.sid); must(x && full(x), 'Välj ett helt kvarter'); use([c]); return demand(s, pid, [foe], { kind: 'kupp', sid: x.sid, why: `${me} vill ta hela ${COL[x.c].n} från ${ctx.name(foe)}` }, ctx); }
    must(c.t === 'sly' || c.t === 'swap', 'Det kortet går bara att lägga i banken nu'); must(foe, 'Välj en spelare'); const f = find(s, foe, a.take); must(f && !full(f.x), 'Välj en gata som inte är med i ett helt kvarter');
    let g = null as { x: Set1; c: D } | null; if (c.t === 'swap') { g = find(s, pid, a.give); must(g && !full(g.x), 'Välj en egen gata som inte är med i ett helt kvarter'); } use([c]);
    demand(s, pid, [foe], { kind: c.t, take: f.c.id, give: g?.c.id, why: g ? `${me} vill byta ${g.c.n} mot ${f.c.n}` : `${me} vill ta ${f.c.n} från ${ctx.name(foe)}` }, ctx);
  },
  bot(s, pid, ctx) {
    const lv = ctx.lv ?? 2, h = s.hands[pid], mine = s.sets[pid], foes = s.pids.filter((p) => p !== pid), some = (n: number) => ctx.rng() < n;
    if (s.phase === 'dem') {
      const d = s.dem!, p = d.open[pid]?.who === pid ? pid : Object.keys(d.open).find((x) => d.open[x].who === pid)!, no = h.some((c) => c.t === 'no');
      if (no && some(p !== pid ? [0.3, 0.6, d.kind === 'kupp' ? 1 : 0.7][lv - 1] : d.kind === 'kupp' ? [0.6, 1, 1][lv - 1] : d.kind === 'money' ? (d.amount >= 5 ? [0.3, 0.6, 0.8][lv - 1] : 0.05) : [0.3, 0.6, fulls(s.sets[d.by]) >= 2 ? 1 : 0.5][lv - 1])) return { t: 'no', p };
      return p !== pid || d.kind !== 'money' ? { t: 'ok', p } : { t: 'pay', p, ids: cheapest(s.bank[pid], mine, d.amount) };
    }
    if (s.phase === 'toss') { const k = (c: D) => (c.t === 'prop' || c.t === 'wild' ? 4 : 0) + (c.t === 'no' || c.t === 'kupp' ? 5 : 0) + c.v * 0.4; return { t: 'toss', id: [...h].sort((a, b) => k(a) - k(b))[0].id }; }
    if (!s.left || (lv === 1 && some(0.12))) return { t: 'end' };
    const need = (c: Col) => { const n = mine.filter((x) => x.c === c && !full(x)).reduce((a, x) => Math.max(a, x.cards.length), 0); return COL[c].size - n; }, one = (t: T) => h.find((c) => c.t === t), go = one('go'); if (go) return { t: 'play', id: go.id };
    const kupp = one('kupp'), big = foes.flatMap((p) => s.sets[p].filter(full).map((x) => ({ p, x }))).filter(({ x }) => !mine.some((m) => m.c === x.c && full(m))).sort((a, b) => fulls(s.sets[b.p]) - fulls(s.sets[a.p]) || rentOf(b.x) - rentOf(a.x))[0]; if (kupp && big) return { t: 'play', id: kupp.id, to: big.p, sid: big.x.sid };
    const loose = foes.flatMap((p) => s.sets[p].filter((x) => !full(x)).flatMap((x) => x.cards.map((k) => ({ p, k, x })))).filter(({ x }) => !mine.some((m) => m.c === x.c && full(m))).map((o) => ({ ...o, w: (need(o.x.c) === 1 ? 20 : need(o.x.c) < COL[o.x.c].size ? 6 : 0) + o.k.v })).sort((a, b) => b.w - a.w)[0];
    const sly = one('sly'); if (sly && loose && (loose.w >= 6 || lv === 1)) return { t: 'play', id: sly.id, to: loose.p, take: loose.k.id };
    const prop = h.filter((c) => c.t === 'prop' || c.t === 'wild').flatMap((c) => c.cs!.map((k) => ({ c, k, w: (mine.some((m) => m.c === k && full(m)) ? -8 : 0) + (need(k) === 1 ? 14 : 0) + (need(k) < COL[k].size ? 5 : 0) + (c.t === 'prop' ? 1.5 : 0) + COL[k].v * 0.2 - COL[k].size * 0.3 }))).sort((a, b) => b.w - a.w)[0];
    if (prop && (prop.w > -2 || h.length > 6)) return { t: 'prop', id: prop.c.id, c: lv === 1 ? pick(prop.c.cs!, ctx.rng) : prop.k };
    const swap = one('swap'), spare = mine.filter((x) => !full(x)).flatMap((x) => x.cards.map((k) => ({ k, x }))).sort((a, b) => a.x.cards.length - b.x.cards.length || a.k.v - b.k.v)[0]; if (swap && loose && loose.w >= 20 && spare && spare.x.c !== loose.x.c) return { t: 'play', id: swap.id, to: loose.p, take: loose.k.id, give: spare.k.id };
    const site = mine.filter((x) => full(x) && x.c !== 'tag' && x.c !== 'verk'), hus = one('hus'), hot = one('hot'), s1 = site.find((x) => !x.hus), s2 = site.find((x) => x.hus && !x.hot); if (hus && s1) return { t: 'play', id: hus.id, sid: s1.sid }; if (hot && s2) return { t: 'play', id: hot.id, sid: s2.sid };
    const wealth = (p: string) => sum(assets(s.bank[p], s.sets[p])), rich = [...foes].sort((a, b) => wealth(b) - wealth(a))[0];
    if (wealth(rich) > 0) {
      const r = h.filter((c) => c.t === 'rent').flatMap((c) => mine.filter((x) => c.cs!.includes(x.c)).map((x) => ({ c, x, n: rentOf(x) * (c.cs!.length > 2 ? 1 : Math.min(foes.length, 3)) }))).sort((a, b) => b.n - a.n)[0]; if (r && rentOf(r.x) >= (lv === 3 ? 2 : 1)) return { t: 'play', id: r.c.id, c: r.x.c, to: rich, dbl: rentOf(r.x) >= 3 ? 1 : 0 };
      const debt = one('debt'); if (debt) return { t: 'play', id: debt.id, to: rich }; const b = one('bday'); if (b) return { t: 'play', id: b.id };
    }
    const cash = h.filter((c) => c.t === 'cash').sort((a, b) => b.v - a.v)[0]; if (cash) return { t: 'bank', id: cash.id };
    const spareAct = h.filter((c) => !['prop', 'wild', 'no', 'kupp', 'cash'].includes(c.t)).sort((a, b) => a.v - b.v)[0]; if (spareAct && (sum(s.bank[pid]) < 4 || h.length > 7)) return { t: 'bank', id: spareAct.id };
    return { t: 'end' };
  },
};
/** Billigaste sättet att betala: helst jämnt från banken, gator bara i nödfall. */
export function cheapest(bank: D[], sets: Set1[], need: number): number[] {
  const cost = (c: D) => { const x = sets.find((k) => k.cards.includes(c) || k.hus === c || k.hot === c); return x ? c.v * 3 + 6 + (full(x) ? 30 : x.cards.length * 3) : c.v; };
  const list = assets(bank, sets); if (sum(list) <= need) return list.map((c) => c.id);
  let best = new Map<number, { w: number; ids: number[] }>([[0, { w: 0, ids: [] }]]);
  for (const c of list) { const nx = new Map(best); for (const [v, o] of best) { const k = Math.min(need, v + c.v), w = o.w + cost(c), q = nx.get(k); if (!q || w < q.w) nx.set(k, { w, ids: [...o.ids, c.id] }); } best = nx; }
  return best.get(need)!.ids;
}
