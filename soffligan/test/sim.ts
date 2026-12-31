// Spelar tusentals partier med bottar och kontrollerar att reglerna håller.
import { Room, newRoom } from '../src/core';
import { DECKS } from '../src/decks';
import { GAMES } from '../src/games';
import { cmp, evaluate } from '../src/games/poker';
import { findPhase, makeGroup } from '../src/games/faser';
import { allMelds, asMeld, bestMelds } from '../src/rummy';
import { layOff } from '../src/games/gin';
import { julia } from '../src/games/julia';
import { plump } from '../src/games/plump';
import { total } from '../src/games/blackjack';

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
      if (!wait.length) { ok(s.wake !== undefined, `${g.id}: fastnat i ${s.phase ?? s.in?.phase}`); if (s.wake === undefined) break; now = s.wake; room.run(now); }
      else {
        now += 1000;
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
  if (id === 'julia' && s.phase !== 'roundEnd' && s.phase !== 'over') { const on = Object.values<any>(s.laid).reduce((a, l) => a + (l ? l.hi - l.lo + 1 : 0), 0); ok(inHands() + s.aside.length + (on || s.seen.length) === 52, `julia: kort saknas i runda ${s.ri}`); }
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
  ok(!JSON.stringify(room.view(s.pids[0])).includes('token-token'), 'token läcker');
}
// Servern får aldrig spela åt en människa som inte bett om det
for (const g of GAMES) {
  let now = 1e12; const room = new Room(newRoom('VANT', now), rngOf(9), () => true);
  const ids = ['a', 'b'].map((x) => room.join('token-token-token-' + x, x, '', now).id);
  room.handle(ids[0], { t: 'select', id: g.id }, now); room.handle(ids[0], { t: 'start' }, now);
  ok(room.r.botAt === undefined, `${g.id}: servern vill spela åt en människa`);
  const before = JSON.stringify(room.r.game!.s);
  for (let i = 0; i < 20; i++) room.run((now += 5000));
  ok(JSON.stringify(room.r.game!.s) === before, `${g.id}: servern spelade åt en människa`);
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
  { const rr = new Room(newRoom('REGL', now), rngOf(9), () => true), p = rr.join('token-token-token-a', 'A', '', now).id; rr.join('token-token-token-b', 'B', '', now);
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
console.log(`${checks} kontroller, ${fails} fel`);
process.exit(fails ? 1 : 0);
