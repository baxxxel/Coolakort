// Spelar tusentals partier med bottar och kontrollerar att reglerna håller.
import { Room, newRoom } from '../src/core';
import { norm } from '../src/types';
import { QUIZ } from '../src/quiz';
import { okPic } from '../src/games/klotter';
import { DECKS } from '../src/decks';
import { GAMES } from '../src/games';
import { cmp, evaluate } from '../src/games/poker';
import { findPhase, makeGroup } from '../src/games/faser';
import { allMelds, asMeld, bestMelds } from '../src/rummy';
import { layOff } from '../src/games/gin';
import { julia } from '../src/games/julia';
import { plump } from '../src/games/plump';
import { bluff } from '../src/games/bluff';
import { flip, worth } from '../src/games/flip';
import { COL, Col, buildDeck, cheapest, kvarter as deal, full, rentOf } from '../src/games/kvarter';
import { AVOSS, SIFFROR, TID } from '../src/fakta';
import { avoss } from '../src/games/avoss';
import { antal, maffia } from '../src/games/maffia';
import { siffran } from '../src/games/siffran';
import { passar } from '../src/games/tidslinjen';
import { LAGEN, km, nalen, poang, tillLand } from '../src/games/nalen';
import { FRAGOR, LAND } from '../src/geo/data';
import { slag, solve, tarta } from '../src/games/tarta';
import { burken } from '../src/games/burken';
import { total } from '../src/games/blackjack';
import { chauffor } from '../src/games/dryck';

const rngOf = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let fails = 0, checks = 0;
const ok = (c: any, msg: string) => { checks++; if (!c) { fails++; console.error('FEL', msg); } };

// Pokerhänder
const e = (s: string) => evaluate(s.split(' '));
ok(e('SA'.replace('A', '14') + ' S13 S12 S11 S10 H2 R3')[0] === 8, 'färgstege');
ok(e('S14 H2 R3 K4 S5 H9 R9')[0] === 4 && e('S14 H2 R3 K4 S5 H9 R9')[1] === 5, 'stege från ess');
ok(e('S9 H9 R9 K4 S4 H2 R2')[0] === 6 && e('S9 H9 R9 K4 S4 H2 R2')[2] === 4, 'kåk med högsta paret');
ok(e('S9 H9 R9 K4 S4 H4 R2').join() === '6,9,4', 'två trissar är kåk');
ok(cmp(e('S14 H14 R13 K13 S12 H12 R2'), e('S14 H14 R13 K13 S11 H2 R3')) > 0, 'kicker vid tre par');
ok(e('S14 S13 S9 S5 S2 H14 R14')[0] === 5, 'färg slår triss');
// Blackjack
ok(total(['S14', 'H14', 'R9']).t === 21 && total(['S14', 'H13']).t === 21 && total(['S10', 'H5', 'R14']).t === 16, 'ess i blackjack');
// Faser
let id = 0; const P = (c: any, n: number) => ({ id: id++, c, n });
ok(makeGroup('run', [P('r', 3), P('g', 4), P('w', 0), P('b', 6)])?.hi === 6, 'joker fyller stege');
ok(!makeGroup('run', [P('r', 3), P('g', 3), P('b', 4), P('b', 5)]), 'dubblett i stege');
ok(makeGroup('run', [P('r', 11), P('g', 12), P('w', 0), P('w', 0)])?.lo === 9, 'joker nedåt vid 12');
ok(findPhase([P('r', 5), P('g', 5), P('w', 0), P('r', 1), P('b', 2), P('b', 3), P('g', 4)], 1, true), 'tretal och stege');
// Teckningar
ok(okPic('0:6:1,2,3,4|3:12:300,299') && !okPic('<svg>') && !okPic('0:6:') && !okPic('0:6:1,2|'), 'bara streck släpps igenom');
ok(norm('En  Katt!') === norm('katt'), 'svar jämförs snällt');
for (const q of QUIZ) ok(new Set(q.slice(2)).size === 4, `fyra olika svar: ${q[1]}`);
ok(new Set(QUIZ.map((q) => q[1])).size === QUIZ.length, 'inga dubbla frågor');
// Rummy
const C = (s: string) => s.split(' ');
ok(asMeld(C('H12 H13 H14'))?.low === false && asMeld(C('H14 H2 H3'))?.low === true && !asMeld(C('H13 H14 H2')), 'ess högt och lågt men inte runt hörnet');
ok(!asMeld(C('H12 H13 H14'), false) && !!asMeld(C('H14 H2 H3'), false), 'gin: ess bara lågt');
ok(allMelds(C('H5 H6 H7 H8')).length === 3 && allMelds(C('H5 S5 R5 K5')).length === 5, 'alla kombinationer');
ok(bestMelds(C('H5 H6 H7 S7 R7 K13')).dead === 21 || bestMelds(C('H5 H6 H7 S7 R7 K13')).dead === 24, 'bästa fördelning');
ok(bestMelds(C('H5 H6 H7 S7 R7 K7')).dead === 0 && bestMelds(C('H5 H6 H7 S7 R7 K7')).melds.length === 2, 'sjuan i stegen, inte i fyrtalet');
ok(layOff([C('H5 H6 H7')], C('H8 H9 S2')).rest.join() === 'S2', 'bygger på i kedja');
// Ansikten
for (const d of DECKS) {
  const m = new Map<string, string[]>(); for (const f of d.people) { const k = d.questions.map((q) => +q.test(f)).join(''); m.set(k, [...(m.get(k) ?? []), f.name]); }
  ok(d.people.length === 24 && m.size === 24, `${d.name}: går inte att skilja åt: ${[...m.values()].filter((x) => x.length > 1).join(' / ')}`);
  for (const q of d.questions) { const n = d.people.filter((f) => q.test(f)).length; ok(n > 0 && n < 24, `${d.name}: meningslös fråga ${q.text}`); }
}

// Julia-sjuan och Plump: färgtvång, poäng och kortet utanför leken
{
  const ctx = (seed: number): any => ({ rng: rngOf(seed), now: 0, name: (p: string) => p, drink() {}, give() {} }), J = julia as any, no = (g: any, s: any, p: string, c: string) => { try { g.act(s, p, { t: 'play', c }, ctx(1)); return false; } catch { return true; } };
  const s: any = J.init(['a', 'b', 'c'], { laps: 1 }, ctx(3));
  ok(s.aside.join() === 'K2' && s.pids.every((p: string) => s.hands[p].length === 17 && !s.hands[p].includes('K2')), 'julia: klöver 2 utanför vid tre');
  for (const [n, k] of [[3, 17], [4, 13], [5, 10], [6, 8], [7, 7], [8, 6]]) { const x: any = J.init([...'abcdefgh'].slice(0, n), { laps: 1 }, ctx(n)); ok(Object.values<any>(x.hands).every((h) => h.length === k) && n * k + x.aside.length === 52, `julia: lika många kort, ${n} spelare`); }
  const set = (ri: number, hands: any, more: any = {}) => Object.assign(J.init(['a', 'b', 'c'], { laps: 1 }, ctx(3)), { ri, hands, turn: 'a', gain: { a: 0, b: 0, c: 0 }, aside: ['K2'], ...more });
  let t = set(0, { a: ['H5', 'S2'], b: ['H9', 'K3'], c: ['R14', 'S3'] });
  J.act(t, 'a', { t: 'play', c: 'H5' }, ctx(1)); ok(no(J, t, 'b', 'K3'), 'julia: måste följa färg'); J.act(t, 'b', { t: 'play', c: 'H9' }, ctx(1)); J.act(t, 'c', { t: 'play', c: 'R14' }, ctx(1));
  ok(t.trickWinner === 'b' && t.gain.b === 1, 'julia: högst i färgen tar sticket, +1');
  const trick = (ri: number, a: string, b: string, c: string, rest = true) => { const x = set(ri, { a: rest ? [a, 'S2'] : [a], b: rest ? [b, 'S3'] : [b], c: rest ? [c, 'S4'] : [c] }); for (const [p, k] of [['a', a], ['b', b], ['c', c]]) J.act(x, p, { t: 'play', c: k }, ctx(1)); return x.gain; };
  ok(trick(1, 'H12', 'H13', 'S12').b === 6, 'julia: två damer ger 6'); ok(trick(2, 'K14', 'K13', 'K5').a === 6, 'julia: klöver kung ger 6'); ok(trick(2, 'K14', 'K13', 'K5', false).a === 12, 'julia: båda ger 12'); ok(trick(2, 'H4', 'H5', 'H6', false).c === 6 && trick(2, 'H2', 'H5', 'H6').c === 0, 'julia: sista sticket ger 6, hjärter 2 inget'); ok(trick(3, 'H4', 'H5', 'H6').c === -1, 'julia: ta stick ger -1');
  { const v: any = set(1, { a: ['H12', 'S2'], b: ['H13', 'S3'], c: ['H14', 'S4'] }, { queens: 4 }), hc = (n: string[]) => ({ ...ctx(1), human: (p: string) => n.includes(p) });
    J.act(v, 'a', { t: 'end' }, hc(['a', 'b', 'c'])); ok(v.phase === 'play', 'julia: en av tre röster räcker inte'); J.act(v, 'a', { t: 'end' }, hc(['a', 'b', 'c'])); ok(v.phase === 'play', 'julia: samma röst räknas en gång'); J.act(v, 'b', { t: 'end' }, hc(['a', 'b', 'c'])); ok(v.phase === 'roundEnd', 'julia: två av tre avslutar');
    const w: any = set(1, { a: ['H12'], b: ['H13'], c: ['H14'] }, { queens: 4 }); J.act(w, 'a', { t: 'end' }, hc(['a'])); ok(w.phase === 'roundEnd', 'julia: bottar röstar inte');
    let no3 = false; try { J.act(set(1, { a: ['H12'], b: ['H13'], c: ['H14'] }, { queens: 3 }), 'a', { t: 'end' }, hc(['a'])); } catch { no3 = true; } ok(no3, 'julia: går inte att avsluta med damer kvar'); }
  t = set(4, { a: ['H7', 'K3', 'S9'], b: ['S13', 'S12'], c: ['K7', 'K6', 'K5', 'K4', 'K14'] }, { laid: { S: null, H: null, K: null, R: null } });
  ok(no(J, t, 'a', 'K3'), 'julia: hjärter sju först'); J.act(t, 'a', { t: 'play', c: 'H7' }, ctx(1)); ok(t.phase === 'pass' && t.turn === 'b', 'julia: b kan inte lägga'); J.tick(t, ctx(1)); ok(t.gain.b === 1 && t.turn === 'c', 'julia: pass ger +1');
  t.laid.K = { lo: 4, hi: 7 }; t.turn = 'a'; t.phase = 'play'; J.act(t, 'a', { t: 'play', c: 'K3' }, ctx(1)); ok(t.laid.K.lo === 2 && !t.aside.length, 'julia: klöver 2 läggs automatiskt');
  t = set(4, { a: ['H8'], b: ['S13', 'S12'], c: ['K7'] }, { laid: { S: null, H: { lo: 7, hi: 7 }, K: null, R: null } }); J.act(t, 'a', { t: 'play', c: 'H8' }, ctx(1)); ok(t.phase === 'over' && t.gain.b === 2 && t.gain.c === 1, 'julia: kort kvar ger poäng');
  const pl: any = plump.init(['a', 'b'], { start: 5, dir: 'down', forehead: 'no' }, ctx(2)); Object.assign(pl, { phase: 'play', turn: 'a', bids: { a: 1, b: 1 }, hands: { a: ['H5', 'S9'], b: ['H2', 'S14'] } });
  plump.act(pl, 'a', { t: 'play', c: 'H5' }, ctx(1)); ok(no(plump, pl, 'b', 'S14') && !no(plump, pl, 'b', 'H2'), 'plump: måste följa färg');
}

// Bluffstopp och Flip 7
{
  const c = (seed: number): any => ({ rng: rngOf(seed), now: 0, name: (p: string) => p, drink() {}, give() {}, human: () => true, level: () => 2 }), B = bluff as any, no = (g: any, s: any, p: string, a: any) => { try { g.act(s, p, a, c(1)); return false; } catch { return true; } };
  const mk = (a: string[], b: string[]) => Object.assign(B.init(['a', 'b'], { secs: 6 }, c(2)), { turn: 'a', hands: { a, b } });
  let s = mk(['H5', 'S2'], ['K9', 'S3']); ok(no(B, s, 'a', { t: 'pass' }), 'bluffstopp: första måste lägga'); B.act(s, 'a', { t: 'lay', c: 'H5', s: 'H', r: 5 }, c(1)); ok(no(B, s, 'a', { t: 'stop' }), 'bluffstopp: inte på sig själv');
  B.act(s, 'b', { t: 'ok' }, c(1)); ok(s.turn === 'b' && no(B, s, 'b', { t: 'lay', c: 'K9', s: 'S', r: 9 }) && no(B, s, 'b', { t: 'lay', c: 'K9', s: 'H', r: 5 }), 'bluffstopp: samma färg och högre');
  B.act(s, 'b', { t: 'lay', c: 'K9', s: 'H', r: 9 }, c(1)); B.act(s, 'a', { t: 'stop' }, c(1)); ok(s.show.bluff && s.show.loser === 'b', 'bluffstopp: bluff'); B.tick(s, c(1)); ok(s.hands.b.length === 4 && s.turn === 'a' && !s.pile.length, 'bluffstopp: bluffaren tar tre');
  s = mk(['H5', 'S2'], ['H9', 'S3']); B.act(s, 'a', { t: 'lay', c: 'H5', s: 'H', r: 5 }, c(1)); B.act(s, 'b', { t: 'stop' }, c(1)); B.tick(s, c(1)); ok(s.hands.b.length === 5 && s.turn === 'a', 'bluffstopp: fel anklagelse tar tre');
  s = mk(['H5'], ['H9', 'S3']); B.act(s, 'a', { t: 'lay', c: 'H5', s: 'H', r: 5 }, c(1)); ok(s.phase === 'doubt', 'sista kortet kan ifrågasättas'); B.act(s, 'b', { t: 'ok' }, c(1)); ok(s.over?.winners[0] === 'a', 'bluffstopp: vinst');
  s = mk(['H14', 'S2'], ['H9', 'S3']); B.act(s, 'a', { t: 'lay', c: 'S2', s: 'H', r: 14 }, c(1)); B.act(s, 'b', { t: 'ok' }, c(1)); ok(s.turn === 'a' && !s.pile.length, 'bluffstopp: ess stänger');
  const X = flip as any, N7 = (v: number, id: number) => ({ id, k: 'n', v }), row = (nums: any[], more = {}) => ({ nums, mods: [], chans: false, st: 'in', ...more });
  const f = (deckTop: any[], a: any, b: any) => Object.assign(X.init(['a', 'b'], { goal: 200 }, c(3)), { phase: 'turn', turn: 'a', todo: [], held: [], deck: [N7(1, 900), ...deckTop.reverse()], rows: { a, b }, wake: undefined });
  let g = f([N7(5, 901)], row([N7(5, 902), N7(9, 903)]), row([N7(3, 904)])); X.act(g, 'a', { t: 'hit' }, c(1)); X.tick(g, c(1)); ok(g.rows.a.st === 'bust' && worth(g.rows.a) === 0 && g.turn === 'b', 'flip 7: dubblett åker ut');
  g = f([N7(5, 901)], row([N7(5, 902)], { chans: true }), row([N7(3, 904)])); X.act(g, 'a', { t: 'hit' }, c(1)); X.tick(g, c(1)); ok(g.rows.a.st === 'in' && !g.rows.a.chans, 'flip 7: extra chans räddar');
  g = f([N7(7, 901)], row([1, 2, 3, 4, 5, 6].map((v) => N7(v, 910 + v))), row([N7(3, 904)])); X.act(g, 'a', { t: 'hit' }, c(1)); X.tick(g, c(1)); ok(g.phase === 'roundEnd' && g.gain.a === 28 + 15 && g.gain.b === 3, 'flip 7: sju olika avslutar');
  ok(worth(row([N7(10, 1), N7(4, 2)], { mods: [{ id: 3, k: 'b', v: 0 }, { id: 4, k: 'b', v: 6 }] }) as any) === 34, 'flip 7: x2 dubblar bara talen');
  g = f([{ id: 905, k: 'tre', v: 0 }, N7(8, 906), { id: 907, k: 'frys', v: 0 }, N7(9, 908)], row([N7(5, 902)]), row([N7(3, 904)])); X.act(g, 'a', { t: 'hit' }, c(1)); X.tick(g, c(1)); ok(g.phase === 'target' && g.ask.k === 'tre', 'flip 7: tre på raken delas ut'); X.act(g, 'a', { t: 'pick', p: 'b' }, c(1)); X.tick(g, c(1)); X.tick(g, c(1)); X.tick(g, c(1)); ok(g.phase === 'target' && g.ask.k === 'frys' && g.ask.pid === 'b' && g.rows.b.nums.length === 3, 'flip 7: frys väntar tills de tre är klara');
}

// Surströmming
{
  const c = (seed: number): any => ({ rng: rngOf(seed), now: 0, name: (p: string) => p, drink() {}, give() {}, human: () => true, level: () => 2 }), G = burken as any; let id = 500;
  const k = (...ks: string[]) => ks.map((x) => ({ id: id++, k: x })), no = (s: any, p: string, a: any) => { try { G.act(s, p, a, c(1)); return false; } catch { return true; } };
  const mk = (a: any[], b: any[], d: any[], more = {}) => Object.assign(G.init(['a', 'b', 'c'], { secs: 5, combo: 'nej' }, c(4)), { turn: 'a', hands: { a, b, c: k('k4') }, deck: d.reverse(), out: [], ...more });
  let s = mk(k('attack'), k('attack', 'skip', 'nope'), k('k0', 'bomb', 'k1', 'k2')); G.act(s, 'a', { t: 'play', ids: [s.hands.a[0].id] }, c(1)); ok(no(s, 'a', { t: 'draw' }), 'burken: måste vänta på nej'); G.tick(s, c(1)); ok(s.turn === 'b' && s.turns === 2, 'burken: attack ger två turer');
  G.act(s, 'b', { t: 'play', ids: [s.hands.b.find((x: any) => x.k === 'skip').id] }, c(1)); G.tick(s, c(1)); ok(s.turn === 'b' && s.turns === 1, 'burken: hoppa över tar bara en tur'); G.act(s, 'b', { t: 'play', ids: [s.hands.b.find((x: any) => x.k === 'attack').id] }, c(1)); G.tick(s, c(1)); ok(s.turn === 'c' && s.turns === 3, 'burken: attacker läggs ihop');
  s = mk(k('favor'), k('nope', 'k0'), k('k0')); G.act(s, 'a', { t: 'play', ids: [s.hands.a[0].id], to: 'b' }, c(1)); ok(no(s, 'a', { t: 'nope' }) && no(s, 'c', { t: 'nope' }), 'burken: nej kräver kort'); G.act(s, 'b', { t: 'nope' }, c(1)); G.tick(s, c(1)); ok(s.phase === 'play' && s.turn === 'a' && s.hands.b.length === 1, 'burken: nej stoppar');
  s = mk(k('shuffle', 'nope'), k('nope'), k('k0')); G.act(s, 'a', { t: 'play', ids: [s.hands.a[0].id] }, c(1)); G.act(s, 'b', { t: 'nope' }, c(1)); G.act(s, 'a', { t: 'nope' }, c(1)); G.tick(s, c(1)); ok(s.last === 'Leken är blandad', 'burken: nej på nej');
  s = mk(k('defuse'), k('k0'), k('bomb', 'k1', 'k2')); G.act(s, 'a', { t: 'draw' }, c(1)); ok(s.phase === 'insert' && no(s, 'a', { t: 'insert', pos: 3 }), 'burken: desarmerar'); G.act(s, 'a', { t: 'insert', pos: 0 }, c(1)); ok(s.deck[s.deck.length - 1].k === 'bomb' && s.turn === 'b', 'burken: bomben överst'); G.act(s, 'b', { t: 'draw' }, c(1)); ok(s.dead.includes('b'), 'burken: exploderar'); G.tick(s, c(1)); ok(s.turn === 'c' && s.turns === 1, 'burken: nästa person');
  s = mk(k('k1', 'k1', 'skip', 'skip'), k('defuse'), k('k0')); ok(no(s, 'a', { t: 'play', ids: s.hands.a.slice(2).map((x: any) => x.id), to: 'b' }), 'burken: par bara med katter'); G.act(s, 'a', { t: 'play', ids: s.hands.a.slice(0, 2).map((x: any) => x.id), to: 'b' }, c(1)); G.tick(s, c(1)); ok(s.hands.a.some((x: any) => x.k === 'defuse') && !s.hands.b.length, 'burken: par snor');
}
// Gissa siffran, Vem av oss, Tidslinjen och Maffia
{
  const sup: string[] = [], c: any = { rng: rngOf(3), now: 0, name: (p: string) => p, drink: (p: string, n: number) => sup.push(p + n), give: (p: string, n: number) => sup.push('+' + p + n) }, no = (G: any, s: any, p: string, a: any) => { try { G.act(s, p, a, c); return false; } catch { return true; } };
  ok(new Set(SIFFROR.map((x) => x[0])).size === SIFFROR.length && SIFFROR.every((x) => Number.isSafeInteger(x[1]) && x[1] > 0), 'siffran: frågor'); for (const [k, x] of Object.entries(TID)) ok(x.e.length > 20 && new Set(x.e.map((e) => e[0])).size === x.e.length && x.e.every((e, i) => !i || x.e[i - 1][1] <= e[1]), 'tidslinjen: ' + k); ok(Object.values(AVOSS).every((x) => x.q.length === 30 && new Set(x.q).size === 30), 'vem av oss: frågor');
  const A = siffran as any; let s = A.init(['a', 'b', 'c'], { rounds: 5, secs: 40, bets: 'ja' }, c); s.q = 0; ok(no(A, s, 'a', { t: 'num', n: 1.5 }) && no(A, s, 'a', { t: 'num', n: -1 }), 'siffran: bara heltal'); for (const [p, n] of [['a', 1665], ['b', 1000], ['c', 9000]] as const) A.act(s, p, { t: 'num', n }, c); ok(s.phase === 'bet' && no(A, s, 'a', { t: 'bet', n: 5 }), 'siffran: satsa'); sup.length = 0; A.act(s, 'a', { t: 'bet', n: 1000 }, c); A.act(s, 'b', { t: 'bet', n: 1665 }, c); A.act(s, 'c', { t: 'bet', n: 1665 }, c); ok(s.gained.a === 5 && s.gained.b === 2 && s.gained.c === 2 && sup.sort().join() === '+a3,a1,c2', 'siffran: poäng och klunkar ' + sup);
  const B = avoss as any; s = B.init(['a', 'b', 'c', 'd'], { kinds: 'mys', rounds: 10, open: 'nej' }, c); for (const [p, x] of [['a', 'b'], ['b', 'b'], ['c', 'b'], ['d', 'a']]) B.act(s, p, { t: 'vote', p: x }, c); ok(s.top.join() === 'b' && s.gained.a === 1 && s.gained.d === 0 && s.scores.b === 1, 'vem av oss: majoriteten får poäng');
  const T = [{ e: 'x', y: 1900 }, { e: 'y', y: 1950 }]; ok(passar(T, 1920, 1) && !passar(T, 1920, 0) && passar(T, 1900, 0) && passar(T, 1900, 1) && !passar(T, 1900, 2) && passar(T, 2000, 2), 'tidslinjen: luckor');
  const M = maffia as any, mk = (r: any, more = {}) => Object.assign(M.init(Object.keys(r), { mins: 3, extra: 'polis,lakare', show: 'ja' }, c), { roles: r, phase: 'natt', night: 1, ...more }), R = { a: 'maffia', b: 'polis', d: 'lakare', e: 'bybo', f: 'bybo', g: 'bybo' }; const go = (s: any, x: any) => Object.entries(x).forEach(([p, q]) => M.act(s, p, { t: 'pick', p: q }, c));
  s = mk(R); ok(no(M, s, 'a', { t: 'pick', p: 'a' }) && no(M, s, 'b', { t: 'pick', p: 'b' }), 'maffia: ogiltiga val'); go(s, { a: 'e', b: 'a', d: 'e', e: 'a', f: 'a', g: 'a' }); ok(s.phase === 'morgon' && !s.dead.length && s.clues[0].bad && s.clues[0].p === 'a', 'maffia: läkaren räddar, polisen får veta'); M.tick(s, c); M.act(s, 'a', { t: 'redo' }, c); M.act(s, 'b', { t: 'redo' }, c); M.act(s, 'e', { t: 'redo' }, c); ok(s.phase === 'dag', 'maffia: hälften räcker inte'); M.act(s, 'f', { t: 'redo' }, c); ok(s.phase === 'rost', 'maffia: mer än hälften startar röstningen'); for (const p of ['b', 'd', 'e']) M.act(s, p, { t: 'vote', p: 'g' }, c); for (const p of ['a', 'f', 'g']) M.act(s, p, { t: 'vote', p: 'ingen' }, c); ok(s.phase === 'dom' && !s.dead.length, 'maffia: lika röster'); M.tick(s, c); ok(s.night === 2 && no(M, s, 'd', { t: 'pick', p: 'e' }), 'maffia: inte samma skydd två nätter'); go(s, { d: 'd', b: 'g', e: 'a', f: 'a', g: 'a', a: 'd' }); ok(!s.dead.length, 'maffia: läkaren skyddar sig själv');
  s = mk(R, { phase: 'rost' }); for (const p of ['b', 'd', 'e', 'f', 'g']) M.act(s, p, { t: 'vote', p: 'a' }, c); M.act(s, 'a', { t: 'vote', p: 'b' }, c); M.tick(s, c); ok(s.over?.winners.length === 5 && s.winner === 'byn', 'maffia: byn vinner'); s = mk({ a: 'maffia', b: 'bybo', d: 'bybo' }, { dead: [] }); go(s, { b: 'a', d: 'a', a: 'b' }); M.tick(s, c); ok(s.winner === 'maffia' && s.dead[0] === 'b', 'maffia: lika många räcker'); ok([5, 6, 7, 9, 10, 13, 14, 16].map(antal).join() === '1,1,2,2,3,3,4,4', 'maffia: antal');
}
// Kartnålen
{
  const c: any = { rng: rngOf(3), now: 0, name: (p: string) => p, drink() {}, give() {} }, G = nalen as any, no = (s: any, p: string, a: any) => { try { G.act(s, p, a, c); return false; } catch { return true; } };
  ok(Math.abs(km([59.33, 18.07], [55.6, 13]) - 513) < 8 && Math.abs(km([35.68, 139.69], [40.71, -74]) - 10850) < 60, 'kartnålen: avstånd'); ok(tillLand([62, 15], 'SE') === 0 && tillLand([59.9, 10.7], 'SE') > 30 && tillLand([59.9, 10.7], 'SE') < 120 && tillLand([66, -172], 'RU') < 60 && tillLand([67, 178], 'RU') === 0 && tillLand([67.5, -177], 'RU') === 0 && tillLand([0, -150], 'RU') > 3000, 'kartnålen: avstånd till land');
  ok(poang(0, 'huvud') === 5000 && poang(300, 'huvud') > poang(301, 'huvud') && poang(300, 'huvud') > poang(300, 'sverige') && poang(20000, 'huvud') < 2, 'kartnålen: poäng');
  for (const [m, qs] of Object.entries(FRAGOR)) { ok(m in LAGEN && qs.length >= 20, 'kartnålen: läge ' + m); for (const f of qs) ok(Array.isArray(f[2]) ? f[2].every((x) => tillLand([LAND[x][0], LAND[x][1]], x) < 250) : Math.abs(f[2]) < 85 && Math.abs(f[3] as number) <= 180 && !(f[2] === 0 && f[3] === 0), `kartnålen: ${m} ${f[0]}`); }
  const s = G.init(['a', 'b', 'c'], { modes: 'sverige', rounds: 5, secs: 30 }, c); s.at = { m: 'sverige', i: FRAGOR.sverige.findIndex((f) => f[0] === 'Malmö') }; ok(no(s, 'a', { t: 'klar' }) && no(s, 'a', { t: 'klar', lat: 99, lon: 0 }) && no(s, 'a', { t: 'next' }), 'kartnålen: ogiltigt'); G.act(s, 'a', { t: 'klar', lat: 55.6, lon: 13.02 }, c); ok(no(s, 'a', { t: 'pin', lat: 1, lon: 1 }), 'kartnålen: låst'); G.act(s, 'b', { t: 'pin', lat: 59.3, lon: 18 }, c); G.tick(s, c); ok(s.phase === 'show' && s.scores.a === 5000 && s.scores.b > 0 && s.scores.b < 1500 && s.scores.c === 0 && !s.res.c, 'kartnålen: nål utan Gissa räknas när tiden är slut');
  const room = new Room(newRoom('ABCD', 1), rngOf(1), () => true); const a = room.join('token-token-token-1', 'A', '', 1).id; room.handle(a, { t: 'select', id: 'nalen' }, 1); const bad = (v: any) => { try { room.handle(a, { t: 'opt', k: 'modes', v }, 1); return false; } catch { return true; } }; ok(bad('') && bad('huvud,hej') && bad('huvud,huvud') && !bad('os,sverige'), 'kartnålen: val av lägen'); const fick: string[] = []; for (let n = 0; n < 3; n++) { room.handle(a, { t: 'start' }, 1); for (let i = 0; i < 9; i++) { room.handle(a, { t: 'g', a: { t: 'klar', lat: 1, lon: 1 } }, 1); room.handle(a, { t: 'g', a: { t: 'next' } }, 1); } fick.push(...(room.r.game!.s as any).used); room.handle(a, { t: 'end' }, 1); } ok(new Set(fick).size === 30 && fick.filter((x) => x.startsWith('os')).length === 15, 'kartnålen: inga upprepningar mellan partier, lägena turas om');
}
// Tårtkuppen
{
  const c: any = { rng: rngOf(3), now: 0, name: (p: string) => p, drink() {}, give() {} }, G = tarta as any, no = (s: any, p: string, a: any) => { try { G.act(s, p, a, c); return false; } catch { return true; } };
  const mk = () => Object.assign(G.init(['a', 'b', 'c'], {}, c), { turn: 'a', sol: [0, 7, 13], hands: { a: [1, 2, 8, 9, 14, 15], b: [3, 4, 10, 11, 16, 17], c: [5, 6, 12, 18, 19, 20] } }); let s = mk();
  ok(no(s, 'b', { t: 'ask', q: [0, 7, 13] }) && no(s, 'a', { t: 'ask', q: [7, 0, 13] }) && no(s, 'a', { t: 'done' }), 'tarta: ogiltiga drag'); G.act(s, 'a', { t: 'ask', q: [5, 7, 18] }, c); ok(s.asked === 'c' && s.log[0].pass.join() === 'b' && no(s, 'c', { t: 'show', c: 6 }) && no(s, 'c', { t: 'show', c: 7 }), 'tarta: rätt person visar'); G.act(s, 'c', { t: 'show', c: 18 }, c);
  ok(G.view(s, 'a').log[0].card === 18 && G.view(s, 'b').log[0].card === null && no(s, 'a', { t: 'ask', q: [0, 7, 14] }), 'tarta: bara frågaren ser'); G.act(s, 'a', { t: 'done' }, c); G.act(s, 'b', { t: 'peka', q: [0, 7, 14] }, c); ok(s.out[0] === 'b' && s.turn === 'c' && !s.over, 'tarta: fel utpekande'); G.act(s, 'c', { t: 'ask', q: [3, 8, 13] }, c); ok(s.asked === 'a', 'tarta: ordningen'); G.act(s, 'a', { t: 'show', c: 8 }, c); G.act(s, 'c', { t: 'done' }, c); ok(s.turn === 'a' && no(s, 'a', { t: 'ask', q: [0, 7, 18] }), 'tarta: samma plats två gånger');
  G.act(s, 'a', { t: 'ask', q: [3, 7, 13] }, c); ok(s.asked === 'b', 'tarta: den som är ute visar ändå'); G.act(s, 'b', { t: 'show', c: 3 }, c); G.act(s, 'a', { t: 'peka', q: [0, 7, 13] }, c); ok(s.over.winners[0] === 'a', 'tarta: rätt vinner'); s = mk(); G.act(s, 'a', { t: 'ask', q: [0, 7, 13] }, c); ok(s.phase === 'seen' && s.log[0].pass.length === 2, 'tarta: ingen kan visa'); G.act(s, 'a', { t: 'done' }, c); G.act(s, 'b', { t: 'peka', q: [1, 7, 13] }, c); G.act(s, 'c', { t: 'peka', q: [1, 7, 13] }, c); ok(s.over.winners[0] === 'a', 'tarta: sist kvar vinner');
}
// Kvarteret
{
  const c = (seed: number): any => ({ rng: rngOf(seed), now: 0, name: (p: string) => p, drink() {}, give() {} }), G = deal as any, D = buildDeck();
  const cnt = (t: string) => D.filter((x) => x.t === t).length; ok(D.length === 106 && cnt('prop') === 28 && cnt('wild') === 11 && cnt('cash') === 20 && cnt('rent') === 13 && D.length - 28 - 11 - 20 - 13 === 34, 'deal: rätt antal kort');
  const pr = (col: string, i = 0) => D.filter((x) => x.t === 'prop' && x.cs![0] === col)[i], t = (x: string, i = 0) => D.filter((k) => k.t === x)[i], m = (v: number, i = 0) => D.filter((k) => k.t === 'cash' && k.v === v)[i], st = (sid: number, col: string, n: number, more = {}) => ({ sid, c: col, cards: Array.from({ length: n }, (_, i) => pr(col, i)), ...more });
  const no = (s: any, p: string, a: any) => { try { G.act(s, p, a, c(1)); return false; } catch { return true; } };
  const mk = (a: any, b: any) => Object.assign(G.init(['a', 'b'], {}, c(2)), { turn: 'a', left: 3, sid: 50, hands: { a: a.h ?? [], b: b.h ?? [] }, bank: { a: a.b ?? [], b: b.b ?? [] }, sets: { a: a.s ?? [], b: b.s ?? [] } });
  ok(rentOf(st(1, 'bla', 2, { hus: t('hus'), hot: t('hot') }) as any) === 15 && rentOf(st(1, 'tag', 3) as any) === 3, 'deal: hyror');
  const R = D.find((x) => x.t === 'rent' && x.cs!.includes('bla') && x.cs!.length === 2)!;
  let s = mk({ h: [R, t('dbl')], s: [st(1, 'bla', 1)] }, { b: [m(5), m(1)], s: [st(2, 'rod', 1)] }); G.act(s, 'a', { t: 'play', id: R.id, c: 'bla', dbl: 1 }, c(1)); ok(s.phase === 'dem' && s.dem.amount === 6 && s.left === 1, 'deal: dubbel hyra räknas som två kort'); ok(no(s, 'b', { t: 'pay', ids: [m(5).id] }), 'deal: måste betala hela'); G.act(s, 'b', { t: 'pay', ids: [m(5).id, pr('rod').id] }, c(1)); ok(s.phase === 'play' && s.bank.a.length === 1 && s.sets.a.some((x: any) => x.c === 'rod') && s.bank.b.length === 1, 'deal: ingen växel, gatan byter ägare');
  s = mk({ h: [t('sly'), t('no')] }, { h: [t('no', 1)], s: [st(2, 'rod', 2), st(3, 'verk', 2)] }); ok(no(s, 'a', { t: 'play', id: t('sly').id, to: 'b', take: pr('verk').id }), 'deal: smygaren tar inte ur hel färg'); G.act(s, 'a', { t: 'play', id: t('sly').id, to: 'b', take: pr('rod').id }, c(1)); G.act(s, 'b', { t: 'no', p: 'b' }, c(1)); ok(s.dem.open.b.who === 'a', 'deal: nej kan besvaras'); G.act(s, 'a', { t: 'no', p: 'b' }, c(1)); G.act(s, 'b', { t: 'ok', p: 'b' }, c(1)); ok(s.sets.a[0]?.c === 'rod' && s.phase === 'play', 'deal: nej på nej');
  s = mk({ h: [t('kupp')], s: [st(1, 'brun', 2), st(4, 'verk', 2)] }, { s: [st(2, 'bla', 2, { hus: t('hus') })] }); G.act(s, 'a', { t: 'play', id: t('kupp').id, to: 'b', sid: 2 }, c(1)); G.act(s, 'b', { t: 'ok' }, c(1)); ok(s.over?.winners[0] === 'a' && s.sets.a[2].hus, 'deal: storkuppen med hus, tre färger vinner');
  const W = D.find((x) => x.t === 'wild' && x.cs!.length === 2 && x.cs!.includes('bla'))!; s = mk({ s: [{ sid: 1, c: 'bla', cards: [pr('bla'), W], hus: t('hus') }] }, {}); G.act(s, 'a', { t: 'move', id: W.id, c: 'gron' }, c(1)); ok(s.left === 3 && s.sets.a.length === 2 && s.bank.a[0]?.t === 'hus' && !s.sets.a[0].hus, 'deal: flytta fritt, huset till banken');
  ok(!full({ sid: 1, c: 'brun', cards: D.filter((x) => x.t === 'wild' && x.cs!.length === 10) }), 'deal: bara jokrar är ingen färg'); s = mk({ h: [t('hot')], s: [st(1, 'bla', 2)] }, {}); ok(no(s, 'a', { t: 'play', id: t('hot').id, sid: 1 }), 'deal: hotell kräver hus'); s = mk({ h: D.slice(60, 69) }, {}); G.act(s, 'a', { t: 'end' }, c(1)); G.act(s, 'a', { t: 'toss', id: D[60].id }, c(1)); G.act(s, 'a', { t: 'toss', id: D[61].id }, c(1)); ok(s.turn === 'b' && s.hands.a.length === 7 && s.hands.b.length === 5, 'deal: slänger till sju, fem kort på tom hand');
  ok(cheapest([m(5), m(1), m(2), m(3)], [], 6).reduce((a, i) => a + D[i].v, 0) === 6, 'deal: betalar jämnt'); ok(cheapest([m(1)], [st(1, 'brun', 1) as any], 9).length === 2, 'deal: allt när det inte räcker');
}

// Ta bort alla, ta bort mitt i spelet och provlyssning
{
  const room = new Room(newRoom('ABCD', 1), rngOf(1), () => true); for (let i = 0; i < 4; i++) room.join('token-token-token-' + i, 'S' + i, '', 1); const [a, b] = room.r.players.map((p) => p.id), no = (p: string, m: any) => { try { room.handle(p, m, 5); return false; } catch { return true; } };
  room.handle(a, { t: 'host', pid: a }, 1); ok(no(b, { t: 'kickall' }) && no(b, { t: 'kick', pid: a }) && no(b, { t: 'sound', test: 'disco' }), 'rum: bara spelledaren'); room.handle(a, { t: 'sound', test: 'disco' }, 5); ok(room.view(null).sound.test?.until === 10005 && room.view(null).sound.music === 'off', 'rum: provlyssning ändrar inte valet'); room.handle(a, { t: 'sound', test: 'off' }, 6); ok(!room.view(null).sound.test, 'rum: stoppa provlyssning');
  room.handle(a, { t: 'select', id: 'sista' }, 1); room.handle(a, { t: 'start' }, 1); ok(no(a, { t: 'kickall' }), 'rum: inte mitt i spel'); room.handle(a, { t: 'kick', pid: b }, 1); ok(room.player(b)!.gone === true && room.r.game!.s.pids.includes(b), 'rum: borttagen spelas klart'); room.handle(a, { t: 'end' }, 1); ok(room.r.players.length === 3, 'rum: borttagen efter spelet'); room.handle(a, { t: 'bots', on: true }, 1); room.handle(a, { t: 'kickall' }, 1); ok(room.r.players.length === 1 && !room.r.bots && room.view(a).seats.length === 1, 'rum: ta bort alla');
}

const N = +(process.argv[2] ?? 60);
for (const g of GAMES) {
  let steps = 0, played = 0, longest = 0, sips = 0; const counts = new Set<number>();
  for (let seed = 0; seed < N; seed++) {
    const rng = rngOf(seed * 7919 + g.id.length * 104729 + 1);
    const n = g.min + (seed % (Math.min(g.max, 16) - g.min + 1));
    let now = 1e12;
    const room = new Room(newRoom('TEST', now), rng, () => true);
    for (let i = 0; i < n; i++) room.join('token-token-token-' + i, 'S' + i, '', now);
    const host = room.r.players[0].id; ok(room.r.host === null, 'ingen är värd från början');
    room.handle(host, { t: 'select', id: g.id }, now);
    for (const o of g.options) room.handle(host, { t: 'opt', k: o.id, v: o.choices[Math.floor(rng() * o.choices.length)][0] }, now);
    room.handle(host, { t: 'drink', on: true, level: seed % 2 ? 'normal' : 'calm' }, now);
    room.handle(host, { t: 'start' }, now);
    counts.add(room.r.game!.s.pids.length);
    let k = 0;
    for (; !room.r.game!.s.over && k < 60000; k++) {
      const G = room.r.game!, s: any = G.s, wait = g.waiting(s);
      if (g.id === 'bedrag' && s.phase === 'talk') { room.handle(host, { t: 'g', a: { t: 'tovote' } }, now); continue; }
      if (!wait.length) { ok(s.wake !== undefined, `${g.id}: fastnat i ${s.phase ?? s.in?.phase}`); if (s.wake === undefined) break; now = s.wake; room.run(now); }
      else {
        now += 1000;
        if (s.wake !== undefined && s.wake <= now) { room.run(now); continue; }
        if ((g.id === 'bluff' || g.id === 'burken') && seed % 2) room.r.players.forEach((p, i) => { p.auto = i > 0; });
        const pid = wait[Math.floor(rng() * wait.length)];
        try { room.handle(pid, { t: 'g', a: g.bot(s, pid, { ...room.ctx(now), lv: ([1, 2, 3] as const)[(s.pids.indexOf(pid) + seed) % 3] }) }, now); }
        catch (err) { ok(false, `${g.id} seed ${seed} ${s.phase ?? s.in?.phase}: ${err}`); break; }
        // Andras hemligheter får aldrig läcka i vyn.
        if (k % 25 === 0) leak(room, g.id);
      }
      for (const x of [...room.r.gives]) room.handle(x.pid, { t: 'give', id: x.id, to: room.r.players.find((p) => p.id !== x.pid)!.id }, now);
      invariants(room, g.id);
      if (k % 40 === 39 && !room.r.game!.s.over) { const o = pickLive(g, rng); if (o) room.handle(host, { t: 'opt', k: o[0], v: o[1] }, now); }
    }
    ok(room.r.game!.s.over, `${g.id} seed ${seed} blev aldrig klart (${n} spelare)`);
    const o = room.r.game!.s.over;
    if (o) { ok(o.winners.length >= 1 && o.rows.length === room.r.game!.s.pids.length, `${g.id} resultat`); played++; }
    steps += k; longest = Math.max(longest, k); sips += room.r.players.reduce((a, p) => a + p.sips, 0) / n;
  }
  console.log(`${g.name.padEnd(14)} ${played}/${N} partier klara, ${[...counts].sort((a, b) => a - b).join(',')} spelare, snitt ${Math.round(steps / N)} drag, ${(sips / N).toFixed(1)} klunkar per person`);
}
function pickLive(g: any, rng: () => number): [string, any] | null { const o = g.options.filter((x: any) => g.live?.[x.id] && x.id !== 'cash'); if (!o.length) return null; const x = o[Math.floor(rng() * o.length)]; return [x.id, x.choices[Math.floor(rng() * x.choices.length)][0]]; }
function invariants(room: Room, id: string) {
  const s: any = room.r.game!.s;
  if (id === 'poker') { const t = s.pids.reduce((a: number, p: string) => a + s.stacks[p], 0) + (s.phase === 'play' || s.phase === 'runout' ? Object.values<number>(s.put).reduce((a, b) => a + b, 0) : 0); ok(t === s.pids.length * room.options('poker').cash, `poker: marker försvann (${t}) hand ${s.hand}`); }
  if (id === 'sista') { const n = s.draw.length + s.discard.length + s.pids.reduce((a: number, p: string) => a + s.hands[p].length, 0); ok(n === 108, `sista: ${n} kort`); }
  const inHands = () => s.pids.reduce((a: number, p: string) => a + s.hands[p].length, 0);
  if (id === 'sjuan') ok(Object.values<any>(s.laid).reduce((a, l) => a + (l ? l.hi - l.lo + 1 : 0), 0) + Object.values<any>(s.hands).reduce((a, h) => a + h.length, 0) === 52, 'sjuan: kort saknas');
  if (id === 'julia' && s.phase !== 'roundEnd' && s.phase !== 'over') { const on = Object.values<any>(s.laid).reduce((a, l) => a + (l ? l.hi - l.lo + 1 : 0), 0); ok(inHands() + s.aside.length + (on || s.seen.length) === 52, `julia: kort saknas i runda ${s.ri}`); }
  if (id === 'bluff') ok(inHands() + s.deck.length + s.out.length + s.pile.length === (s.pids.length > 5 ? 104 : 52), 'bluffstopp: kort saknas');
  if (id === 'flip') { const all = [...s.deck, ...s.out, ...s.held.map((h: any) => h.c), ...Object.values<any>(s.rows).flatMap((r) => [...r.nums, ...r.mods])]; ok(all.length === (s.pids.length > 8 ? 188 : 94) && new Set(all.map((c: any) => c.id)).size === all.length, `flip 7: ${all.length} kort`); }
  if (id === 'tarta') { const all = [...s.sol, ...Object.values<any>(s.hands).flat()]; ok(all.length === 21 && new Set(all).size === 21 && s.sol.every((c: number, i: number) => slag(c) === i), 'tarta: trasig lek'); for (const e of s.log) ok(e.pass.every((p: string) => !e.q.some((c: number) => s.hands[p].includes(c))) && (e.card === null || (e.q.includes(e.card) && s.hands[e.shown].includes(e.card))), 'tarta: fel i loggen'); for (const p of s.pids) { const k = solve(s.pids, Object.fromEntries(s.pids.map((x: string) => [x, s.hands[x].length])), p, s.hands[p], s.log.map((e: any) => ({ ...e, card: e.by === p || e.shown === p ? e.card : null })), 3); ok(k._.every((v, c) => !v || (v === 1) === s.sol.includes(c)) && s.pids.every((x: string) => k[x].every((v, c) => !v || (v === 1) === s.hands[x].includes(c))), 'tarta: fel slutsats'); } }
  if (id === 'burken') { const c = s.pids.length, tot = (c > 5 ? 92 : 46) + c + (c === 2 ? 2 : (c > 5 ? 12 : 6) - c) + c - 1, all = [...s.deck, ...s.out, ...Object.values<any>(s.hands).flat()]; ok(all.length === tot && new Set(all.map((x: any) => x.id)).size === tot, `burken: ${all.length} kort av ${tot}`); if (!s.over) ok(s.deck.filter((x: any) => x.k === 'bomb').length + (s.phase === 'insert' ? 1 : 0) === c - s.dead.length - 1 && s.turns >= 1, 'burken: fel antal bomber'); }
  if (id === 'kvarter') { const all = [...s.deck, ...s.out, ...Object.values<any>(s.hands).flat(), ...Object.values<any>(s.bank).flat(), ...Object.values<any>(s.sets).flat().flatMap((x: any) => [...x.cards, x.hus, x.hot].filter(Boolean))], tot = s.pids.length > 5 ? 212 : 106; ok(all.length === tot && new Set(all.map((x: any) => x.id)).size === tot, `deal: ${all.length} kort`); for (const x of Object.values<any>(s.sets).flat() as any[]) ok(x.cards.length && x.cards.every((c: any) => c.cs.includes(x.c)) && x.cards.length <= COL[x.c as Col].size && (!x.hot || x.hus) && (!x.hus || full(x)), 'deal: trasig färg'); ok(s.left >= 0, 'deal: för många drag'); }
  if (id === 'sjon') ok(inHands() + s.lake.length + Object.values<any>(s.quads).flat().length * 4 === 52, 'sjön: kort saknas');
  if (id === 'gin') ok(inHands() + s.deck.length + s.pile.length === 52, 'gin: kort saknas');
  if (id === 'femhundra') ok(inHands() + s.deck.length + s.pile.length + s.melds.flatMap((m: any) => m.cards).length === (s.pids.length > 4 ? 104 : 52), '500: kort saknas');
  if (id === 'trappan') ok(inHands() + s.draw.length + s.out.length + s.build.flat().length + s.pids.reduce((a: number, p: string) => a + s.stock[p].length + s.disc[p].flat().length, 0) === (s.pids.length > 4 ? 324 : 162), 'trappan: kort saknas');
  if (id === 'faser') { const n = s.draw.length + s.discard.length + s.pids.reduce((a: number, p: string) => a + s.hands[p].length + (s.laid[p] ?? []).flatMap((g: any) => g.cards).length, 0); ok(n === (s.pids.length > 6 ? 216 : 108), `faser: ${n} kort`); }
}
function leak(room: Room, id: string) {
  const s: any = (room.r.game!.s as any).in ?? room.r.game!.s; if (s.over) return;
  const board = JSON.stringify(room.view(null).game!.v), ph = s.phase;
  if (id === 'plump' && ph === 'play') for (const p of s.pids) for (const c of s.hands[p]) ok(!board.includes(`"${c}"`), 'plump: hand syns på TV');
  if (id === 'poker' && ph === 'play') for (const p of s.live) for (const c of s.hole[p]) ok(!board.includes(`"${c}"`), 'poker: kort syns på TV');
  if (id === 'vaglangd' && ph !== 'reveal') ok(room.view(null).game!.v.target === null, 'våglängd: målet syns');
  if (id === 'vem') ok(!Object.keys(room.view(null).game!.v.secret).length || ph === 'roundEnd', 'vem: hemlig person syns');
  if (id === 'skepp' && ph === 'play') for (const p of s.pids) { const v = room.view(null).game!.v.sea[p]; ok(v.ships.length === v.sunk.filter((x: any) => x.sunk).length, 'skepp: skepp syns'); }
  if (id === 'blackjack' && ph === 'play') ok(room.view(null).game!.v.dealer[1] === '?', 'blackjack: bankens kort syns');
  if (['sjon', 'gin', 'femhundra'].includes(id) && ph !== 'roundEnd') { const open = new Set([s.need, ...(s.pile ?? []), ...(s.melds ?? []).flatMap((m: any) => m.cards.map((k: any) => k.c))]); for (const p of s.pids) for (const c of s.hands[p]) ok(open.has(c) || !board.includes(`"${c}"`), id + ': hand syns på TV'); }
  if (id === 'gin' && ph !== 'roundEnd') ok(room.view(null).game!.v.dead === null && !room.view(null).game!.v.melds.length, 'gin: kombinationer syns på TV');
  if (['sista', 'faser', 'sjon', 'gin', 'femhundra', 'trappan'].includes(id)) ok(room.view(null).game!.v.hand === null, id + ': hand syns');
  const V = room.view(null).game!.v, mine = (p: string) => room.view(p).game!.v;
  if (id === 'siffran' && ph !== 'reveal') { ok(V.answer === null && V.nums === null && V.bet === null && (ph === 'bet') === (V.opts !== null), 'siffran: svaret syns'); for (const p of s.pids) ok(mine(p).mine === (s.nums[p] ?? null) && mine(p).nums === null, 'siffran: andras gissningar syns'); }
  if (id === 'avoss') { ok((V.count === null) === (ph === 'vote') && (V.votes !== null) === (ph !== 'vote' && s.open), 'vem av oss: röster syns'); }
  if (id === 'tid') { ok((V.year === null) === (ph === 'place') && V.row === null && !('now' in V) && !('pool' in V), 'tidslinjen: året syns'); for (const p of s.pids) ok(s.rows[p].every((k: any, i: number) => !i || s.rows[p][i - 1].y <= k.y), 'tidslinjen: fel ordning'); }
  if (id === 'maffia' && ph === 'natt') { ok(!room.view(null).game!.waiting.length && !V.done.length, 'maffia: TV:n visar vem som inte valt'); for (const p of s.pids) ok(room.view(p).game!.waiting.every((x: string) => x === p) && !mine(p).done.length, 'maffia: mobilen visar vem som inte valt'); }
  if (id === 'maffia') { ok(V.role === null && V.mates === null && V.clues === null && V.matePicks === null && !('roles' in V) && !('picks' in V), 'maffia: roller på TV'); for (const p of s.pids) { const m = mine(p); ok(m.role === s.roles[p] && (m.mates !== null) === (s.roles[p] === 'maffia') && (m.clues !== null) === (s.roles[p] === 'polis') && (m.matePicks === null || s.roles[p] === 'maffia') && Object.keys(m.known).every((x) => s.show && s.dead.includes(x)), 'maffia: hemlighet läcker'); } }
  if (id === 'bluff') { const top = s.pile[s.pile.length - 1]; ok(V.hand === null && !Object.values<any>(s.hands).flat().some((c) => board.includes(`"${c}"`)), 'bluffstopp: hand syns på TV'); if (ph === 'doubt') for (const p of s.pids) ok(p === top.pid || mine(p).mine === null, 'bluffstopp: bluffen avslöjas'); }
  if (id === 'bedrag' && ph !== 'reveal') { ok(V.word === null && V.opts === null && V.votes === null && !board.includes(`"${s.word}"`), 'bedragaren: ordet syns på TV'); for (const p of s.bad) ok(mine(p).word === null && mine(p).imp === true, 'bedragaren: bedragaren ser ordet'); if (ph !== 'guess') for (const p of s.pids) ok(mine(p).bad === null, 'bedragaren: bedragaren avslöjas'); }
  if (id === 'spyfall' && ph !== 'reveal') { ok(V.place === null && V.spy === null && mine(s.spy).place === null, 'spyfall: platsen syns'); for (const p of s.pids) ok(mine(p).spy === null, 'spyfall: spionen avslöjas'); }
  if (id === 'rapp') { if (ph === 'write') ok(V.truth === null && !V.opts.length && !Object.values<string>(s.texts).some((t) => board.includes(t)), 'rappakalja: svar syns för tidigt'); if (ph === 'vote') ok(V.truth === null && !board.includes('"by"') && !board.includes('truth":true'), 'rappakalja: rätt svar avslöjas'); }
  if (id === 'burken' && ph !== 'over') { ok(V.hand === null && V.peek === null && V.drew === null && !('deck' in V), 'burken: hemligheter på TV'); for (const p of s.pids) ok((mine(p).peek === null) === (s.peek?.pid !== p) && (mine(p).drew === null) === (s.drew?.pid !== p), 'burken: fel person ser kortet'); }
  if (id === 'nalen') { const open = ph !== 'guess'; ok((V.answer !== null) === open && (V.pins !== null) === open && !('at' in V) && !('used' in V), 'kartnålen: svaret syns för tidigt'); if (!open) for (const p of s.pids) { const m = mine(p); ok(m.pins === null && m.res === null && JSON.stringify(m.mine) === JSON.stringify(s.pins[p] ?? null), 'kartnålen: andras nålar syns'); } for (const p of s.pids) ok(s.scores[p] <= s.round * 5000 && Number.isInteger(s.scores[p]), 'kartnålen: orimliga poäng'); ok(new Set(s.used).size === s.used.length, 'kartnålen: samma fråga två gånger'); }
  if (id === 'tarta') { ok(V.hand === null && (V.sol === null) === (ph !== 'over') && V.log.every((e: any) => e.card === null) && !('hands' in V), 'tarta: hemligheter på TV'); for (const p of s.pids) ok(mine(p).log.every((e: any) => e.card === null || e.by === p || e.shown === p) && (ph === 'over' || mine(p).sol === null), 'tarta: fel person ser kortet'); }
  if (id === 'kvarter') ok(V.hand === null && !('deck' in V) && !('hands' in V), 'deal: hand syns på TV');
  if (id === 'klotter' && ph === 'work') ok(V.task === null && V.items === null && !s.chains.some((c: any) => c[0] && board.includes(c[0].v)), 'klotterviskan: ord syns');
  if (id === 'flock' && ph === 'write') ok(V.texts === null, 'flocken: svar syns');
  if (id === 'buzz' && (ph === 'read' || ph === 'answer')) ok(V.right === null && (s.alla || ph === 'answer' || V.opts === null), 'buzzer: svaret syns');
  ok(!JSON.stringify(room.view(s.pids[0])).includes('token-token'), 'token läcker');
}
// Servern får aldrig spela åt en människa som inte bett om det
for (const g of GAMES) {
  let now = 1e12; const room = new Room(newRoom('VANT', now), rngOf(9), () => true);
  const ids = ['a', 'b', 'c', 'd', 'e'].slice(0, Math.max(2, g.min)).map((x) => room.join('token-token-token-' + x, x, '', now).id);
  room.handle(ids[0], { t: 'select', id: g.id }, now); room.handle(ids[0], { t: 'start' }, now);
  ok(room.r.botAt === undefined, `${g.id}: servern vill spela åt en människa`);
  // Spel med klocka får gå vidare av sig själva, men aldrig göra ett val åt någon.
  const clock = room.r.game!.s.wake !== undefined, before = JSON.stringify(room.r.game!.s);
  for (let i = 0; i < 20; i++) room.run((now += 5000));
  ok(clock || JSON.stringify(room.r.game!.s) === before, `${g.id}: servern spelade åt en människa`);
  room.handle(ids[0], { t: 'auto', pid: ids[1], on: true }, now); room.handle(ids[0], { t: 'auto', pid: ids[1], on: false }, now);
  ok(room.r.botAt === undefined, `${g.id}: autospel stängs inte av`);
}
// Bottar av och på
{
  let now = 1e12; const room = new Room(newRoom('BOTS', now), rngOf(5), () => true), n = () => room.r.players.filter((p) => p.bot).length;
  const a = room.join('token-token-token-a', 'A', '', now).id, act = (m: any) => room.handle(a, m, now);
  const fails = (m: any) => { try { act(m); return false; } catch { return true; } };
  ok(fails({ t: 'bot' }), 'bot utan att bottar är på');
  act({ t: 'bots', on: true }); act({ t: 'bot' }); ok(n() === 2, 'två bottar');
  act({ t: 'bots', on: false }); ok(n() === 0 && room.seats().length === 1, 'bottar av');
  act({ t: 'bots', on: true }); ok(n() === 2, 'samma bottar tillbaka');
  act({ t: 'select', id: 'plump' }); act({ t: 'start' }); act({ t: 'bots', on: false }); ok(n() === 2 && room.r.game, 'bottarna spelar klart');
  ok(fails({ t: 'start' }), 'spel pågår'); act({ t: 'end' }); ok(n() === 0, 'borta efter spelet');
  ok(fails({ t: 'start' }) && !room.r.game, 'för få spelare');
  act({ t: 'bots', on: true }); act({ t: 'start' }); room.r.game!.s.over = { winners: [a], rows: [] }; act({ t: 'bots', on: false });
  ok(fails({ t: 'start' }) && room.r.game && n() === 2, 'misslyckad omstart ändrar inget');
  { const n0 = n(); room.handle(a, { t: 'end' }, now); act({ t: 'bots', on: true }); const m0 = n(); act({ t: 'bot' }); ok(n() === m0 + 1, 'plus bot'); act({ t: 'unbot' }); act({ t: 'unbot' }); ok(n() === m0 - 1, 'minus bot'); while (n()) act({ t: 'unbot' }); ok(fails({ t: 'unbot' }) && room.r.bots, 'inga bottar kvar att ta bort'); while (n() < Math.max(n0, 2)) act({ t: 'bot' }); }
  // Nivåer
  act({ t: 'botlv', lv: 3 }); ok(room.r.players.filter((p) => p.bot).every((p) => p.lv === 3) && fails({ t: 'botlv', lv: 9 }), 'nivå på alla');
  const x = room.r.players.find((p) => p.bot)!; act({ t: 'botlv', lv: 1, pid: x.id }); ok(x.lv === 1, 'nivå på en');
  // Regler mitt i spelet
  { const rr = new Room(newRoom('REGL', now), rngOf(9), () => true), p = rr.join('token-token-token-a', 'A', '', now).id; rr.join('token-token-token-b', 'B', '', now); rr.join('token-token-token-c', 'C', '', now); rr.join('token-token-token-d', 'D', '', now); rr.join('token-token-token-e', 'E', '', now);
    for (const g of GAMES) {
      rr.handle(p, { t: 'select', id: g.id }, now); rr.handle(p, { t: 'start' }, now);
      for (const o of g.options) for (const [v] of o.choices) { let done = true; try { rr.handle(p, { t: 'opt', k: o.id, v }, now); } catch { done = false; } ok(done === !!g.live?.[o.id] && (!done || rr.options(g.id)[o.id] === v), `${g.name}: ändra ${o.id} mitt i`); }
      rr.handle(p, { t: 'end' }, now); ok(!rr.r.game, `${g.name}: går att avsluta`);
    } }
  // Styrning
  const c = room.join('token-token-token-c', 'C', '', now).id, by = (who: string, m: any) => { try { room.handle(who, m, now); return true; } catch { return false; } };
  room.handle(a, { t: 'end' }, now);
  ok(by(c, { t: 'select', id: 'poker' }) && by(a, { t: 'select', id: 'plump' }), 'alla får styra från början');
  ok(by(c, { t: 'host', pid: c }) && !by(a, { t: 'select', id: 'poker' }) && !by(a, { t: 'host', pid: a }) && by(c, { t: 'select', id: 'poker' }), 'bara en styr');
  room.online = (p) => p !== c; ok(by(a, { t: 'host', pid: null }) && by(a, { t: 'select', id: 'plump' }), 'släpps fri när den som styr är borta'); room.online = () => true;
  room.handle(a, { t: 'host', pid: c }, now); room.handle(c, { t: 'leave' }, now); ok(room.r.host === null, 'alla styr när den som styrde lämnar');
  // Inget tak på klunkar
  const b = room.join('token-token-token-b', 'B', '', now).id; act({ t: 'drink', on: true, level: 'normal' });
  for (let i = 0; i < 20; i++) room.ctx(now).drink(b, 2, 'test'); ok(room.player(b)!.sips === 40, 'inget tak');
}
// Busschauffören: aldrig samma person vid ratten och på bussen, och alla åker lika många resor
for (let n = 2; n <= 6; n++) for (let g = 0; g < 60; g++) {
  let now = 0; const ids = ['a', 'b', 'c', 'd', 'e', 'f'].slice(0, n), c: any = { rng: rngOf(n * 1000 + g), get now() { return now; }, name: (p: string) => p, drink() {}, give() {}, tom() {} };
  const s: any = chauffor.init(ids, { max: 5, laps: 3 }, c), resor: Record<string, number> = {}; let dubbel = false, lapp = '';
  for (let i = 0; i < 20000 && !s.over; i++) {
    if (s.driver === s.rider) dubbel = true;
    if (`${s.rode}` !== lapp && s.phase === 'gissa') { lapp = `${s.rode}`; resor[s.rider] = (resor[s.rider] ?? 0) + 1; }
    const w = chauffor.waiting(s); if (w.length) chauffor.act(s, w[0], chauffor.bot(s, w[0], c), c); else { now += 99999; chauffor.tick!(s, c); }
  }
  ok(s.over && !dubbel && ids.every((p) => resor[p] === 3), `chauffören: ${n} spelare, ${dubbel ? 'samma person kör och åker' : JSON.stringify(resor)}`);
}
console.log(`${checks} kontroller, ${fails} fel`);
process.exit(fails ? 1 : 0);
