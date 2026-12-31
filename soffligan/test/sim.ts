// Spelar tusentals partier med bottar och kontrollerar att reglerna håller.
import { Room, newRoom } from '../src/core';
import { FACES, QUESTIONS } from '../src/faces';
import { GAMES } from '../src/games';
import { cmp, evaluate } from '../src/games/poker';
import { findPhase, makeGroup } from '../src/games/faser';
import { allMelds, asMeld, bestMelds } from '../src/rummy';
import { layOff } from '../src/games/gin';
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
ok(new Set(FACES.map((f) => QUESTIONS.map((q) => +q.test(f)).join(''))).size === FACES.length, 'alla ansikten går att skilja åt');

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
    }
    ok(room.r.game!.s.over, `${g.id} seed ${seed} blev aldrig klart (${n} spelare)`);
    const o = room.r.game!.s.over;
    if (o) { ok(o.winners.length >= 1 && o.rows.length === room.r.game!.s.pids.length, `${g.id} resultat`); played++; }
    steps += k; longest = Math.max(longest, k); sips += room.r.players.reduce((a, p) => a + p.sips, 0) / n;
  }
  console.log(`${g.name.padEnd(14)} ${played}/${N} partier klara, ${[...counts].sort((a, b) => a - b).join(',')} spelare, snitt ${Math.round(steps / N)} drag, ${(sips / N).toFixed(1)} klunkar per person`);
}
function invariants(room: Room, id: string) {
  const s: any = room.r.game!.s;
  if (id === 'poker') { const t = s.pids.reduce((a: number, p: string) => a + s.stacks[p], 0) + (s.phase === 'play' || s.phase === 'runout' ? Object.values<number>(s.put).reduce((a, b) => a + b, 0) : 0); ok(t === s.pids.length * 1000, `poker: marker försvann (${t}) hand ${s.hand}`); }
  if (id === 'sista') { const n = s.draw.length + s.discard.length + s.pids.reduce((a: number, p: string) => a + s.hands[p].length, 0); ok(n === 108, `sista: ${n} kort`); }
  const inHands = () => s.pids.reduce((a: number, p: string) => a + s.hands[p].length, 0);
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
  // Nivåer
  act({ t: 'botlv', lv: 3 }); ok(room.r.players.filter((p) => p.bot).every((p) => p.lv === 3) && fails({ t: 'botlv', lv: 9 }), 'nivå på alla');
  const x = room.r.players.find((p) => p.bot)!; act({ t: 'botlv', lv: 1, pid: x.id }); ok(x.lv === 1, 'nivå på en');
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
