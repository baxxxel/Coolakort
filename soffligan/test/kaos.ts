// Kaostest: spelare lämnar, tappar nätet, kommer tillbaka och trycker på fel saker mitt i alla spel.
// Servern startas om med jämna mellanrum. Inget får krascha, fastna eller lämna halva ändringar.
// npx tsx test/kaos.ts [partier per spel] [del/antal]   t.ex. "12 1/4" för att dela upp på fyra processer
import { Room, RoomState, newRoom } from '../src/core';
import { GAMES, byId } from '../src/games';
import { Oops } from '../src/types';

const N = Number(process.argv[2] ?? 12), [del, av] = (process.argv[3] ?? '1/1').split('/').map(Number);
const rngOf = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const fel = new Map<string, number>(); let checks = 0;
const ok = (c: any, msg: string) => { checks++; if (!c) fel.set(msg, (fel.get(msg) ?? 0) + 1); };
/** NaN och oändligt blir null när rummet sparas, så de får aldrig finnas i läget. */
const trasigt = (x: any, väg = ''): string | null => {
  if (typeof x === 'number') return Number.isFinite(x) ? null : väg;
  if (x && typeof x === 'object') for (const k of Object.keys(x)) { const t = trasigt(x[k], `${väg}.${k}`); if (t) return t; }
  return null;
};

/** I Bedragaren pratar man högt tills någon trycker på rösta. Då väntar servern inte på en viss spelare. */
const pratar = (id: string, s: any) => id === 'bedrag' && s.phase === 'talk';

GAMES.forEach((g, gi) => {
  if (gi % av !== del - 1) return;
  for (let n = 0; n < N; n++) {
    const rng = rngOf(gi * 1000 + n + 7), ri = (k: number) => Math.floor(rng() * k), en = <T,>(a: T[]) => a[ri(a.length)];
    let now = 1e12, borta = new Set<string>();
    const online = (p: string) => !borta.has(p);
    let room = new Room(newRoom('KAOS', now), rng, online);
    const antal = Math.min(g.max, Math.max(g.min, 2) + ri(4)), tokens = Array.from({ length: antal }, (_, i) => `token-token-token-${i}`);
    const in_ = (i: number) => room.join(tokens[i], `S${i}`, '', now);
    tokens.forEach((_, i) => in_(i));
    const a = room.r.players[0].id;
    room.handle(a, { t: 'select', id: g.id }, now);
    for (const o of g.options) if (rng() < 0.5) try { room.handle(a, { t: 'opt', k: o.id, v: en(o.choices)[0] }, now); } catch (e) { ok(e instanceof Oops, `${g.id}: val ${e}`); }
    if (rng() < 0.5) room.handle(a, { t: 'drink', on: true, level: en(['calm', 'normal']) }, now);
    try { room.handle(a, { t: 'start' }, now); } catch (e) { ok(e instanceof Oops, `${g.id}: start ${e}`); continue; }
    const prova = (vad: string, f: () => void) => {
      const före = JSON.stringify(room.r.game);
      try { f(); return true; } catch (e: any) {
        ok(e instanceof Oops, `${g.id}: ${vad} kraschar: ${String(e?.stack ?? e).split('\n').slice(0, 2).join(' ').replace(/\(?\/.*soffligan\//, '(')}`);
        ok(JSON.stringify(room.r.game) === före, `${g.id}: ${vad} nekas men ändrar läget`); return false;
      }
    };
    let steg = 0, still = 0;
    for (; steg < 20000 && room.r.game && !room.r.game.s.over; steg++) {
      const s = room.r.game.s, x = rng(), med = room.r.players.filter((p) => !p.gone && !p.bot), väntar = byId[g.id].waiting(s);
      const före = JSON.stringify(s);
      // De sista stegen spelas partiet klart i lugn och ro, annars kan kaoset hålla det igång hur länge som helst.
      const lugnt = steg > 250;
      if (!lugnt && x < 0.02 && med.length > 1) { const p = en(med); prova('lämna', () => room.handle(p.id, { t: 'leave' }, now)); }
      else if (!lugnt && x < 0.05) { const i = ri(tokens.length); prova('komma tillbaka', () => { in_(i); }); }
      else if (!lugnt && x < 0.08 && med.length) { const p = en(med); borta.has(p.id) ? borta.delete(p.id) : borta.add(p.id); }
      else if (!lugnt && x < 0.10 && med.length > 1) { const p = en(med), q = en(med); if (p !== q) prova('auto', () => room.handle(p.id, { t: 'auto', pid: q.id, on: rng() < 0.5 }, now)); }
      else if (!lugnt && x < 0.11 && med.length) { const p = en(med); prova('hjul', () => room.handle(p.id, { t: 'hjul' }, now)); }
      else if (!lugnt && x < 0.13 && med.length && g.live) { const o = en(g.options.filter((o) => g.live![o.id])); if (o) prova(`regel ${o.id}`, () => room.handle(en(med).id, { t: 'opt', k: o.id, v: en(o.choices)[0] }, now)); }
      else if (!lugnt && x < 0.25 && med.length) {
        // Skräp: rätt sorts drag med fel innehåll, från vem som helst.
        const p = en(med), skräp = [null, -1, 0, 1, 99, 1.5, '', 'x', 'S14', [], [0, 0], ['x'], {}, true, 'constructor', s.pids[0]];
        let d: any; try { d = byId[g.id].bot(s, väntar[0] ?? p.id, { ...room.ctx(now), lv: 2 }); } catch { d = {}; }
        d = d && typeof d === 'object' ? { ...d } : {};
        for (const k of Object.keys(d)) if (k !== 't' ? rng() < 0.6 : rng() < 0.1) d[k] = en(skräp);
        prova('skräp', () => room.handle(p.id, { t: 'g', a: d }, now));
      } else if (!lugnt && x < 0.30 && med.length) {
        // Skräp till rummet i stället för spelet. Avslut, utslängning och bottar hoppas över, de ändrar partiet på riktigt.
        const p = en(med), konstigt = [null, undefined, -1, 1.5, '', 'x', [], {}, true, 'constructor', '__proto__', 'toString', s.pids[0]];
        const t = en(['select', 'opt', 'seat', 'start', 'drink', 'sound', 'give', 'skipGive', 'heja', 'hogtalare', 'dry', 'me', 'botlv', 'host', 'constructor', undefined]);
        const m: any = { t }; for (const k of ['id', 'k', 'v', 'pid', 'on', 'level', 'music', 'vol', 'mute', 'test', 'to', 'name', 'color', 'lv', 'fx']) if (rng() < 0.5) m[k] = en(konstigt);
        prova(`rummet ${t}`, () => room.handle(p.id, m, now)); if (room.r.host) room.r.host = null;
      } else if (x < 0.32) room = new Room(JSON.parse(JSON.stringify(room.r)) as RoomState, rng, online); // servern startar om
      else {
        const männ = väntar.filter((id) => { const p = room.player(id); return p && !p.bot && !p.auto && !p.gone; });
        if (pratar(g.id, s) && med.length) prova('rösta', () => room.handle(en(med).id, { t: 'g', a: { t: 'tovote' } }, now));
        else if (männ.length && rng() < 0.8) {
          const id = en(männ); borta.delete(id);
          let d: any; if (prova('förslag till drag', () => { d = byId[g.id].bot(room.r.game!.s, id, { ...room.ctx(now), lv: 2 }); })) prova('drag', () => room.handle(id, { t: 'g', a: d }, now));
        } else { const t = room.nextAt(); now = Math.max(now + 50, t ?? now + 1000); prova('klocka', () => { room.run(now); }); }
      }
      if (!room.r.game) break;
      if (steg % 5 === 0) for (const p of [null, ...room.r.players.map((p) => p.id)]) prova('visa', () => { JSON.stringify(room.view(p)); });
      const t = trasigt(room.r); ok(!t, `${g.id}: trasigt tal i ${t?.replace(/\.p\d+/g, '.<spelare>')}`);
      const nu = room.r.game.s;
      if (!nu.over) {
        const w = byId[g.id].waiting(nu);
        ok(w.length || nu.wake !== undefined || pratar(g.id, nu), `${g.id}: väntar inte på någon och ingen klocka går`);
        ok(w.every((id) => nu.pids.includes(id)), `${g.id}: väntar på någon som inte är med`);
        // Alla vi väntar på är borta eller på auto: då måste servern själv ha något planerat.
        ok(room.nextAt() !== null || pratar(g.id, nu) || w.some((id) => { const p = room.player(id); return p && !p.auto && !p.gone; }), `${g.id}: fastnar när de vi väntar på har lämnat`);
      }
      still = JSON.stringify(nu) === före ? still + 1 : 0;
      if (still > 400) { ok(false, `${g.id}: inget händer på 400 steg, väntar på ${byId[g.id].waiting(nu).map((p) => { const q = room.player(p); return q ? (q.gone ? 'borta' : q.auto ? 'auto' : 'människa') : 'okänd'; })}`); break; }
    }
    ok(!room.r.game || room.r.game.s.over || still > 400, `${g.id}: inte klart på 20000 steg`);
    if (room.r.game?.s.over) { ok(room.r.game.s.over.winners.every((p) => room.r.game!.s.pids.includes(p)), `${g.id}: okänd vinnare`);
      const kvar = room.r.players.find((p) => !p.gone); if (kvar) { prova('nytt spel', () => room.handle(kvar.id, { t: 'start' }, now));
        prova('avsluta', () => room.handle(kvar.id, { t: 'end' }, now));
        for (const id of ['constructor', '__proto__', 'toString', null, {}, g.id]) { prova('välj spel', () => room.handle(kvar.id, { t: 'select', id }, now)); prova(`visa efter valet ${id}`, () => { JSON.stringify(room.view(null)); }); } } }
  }
});
for (const [m, n] of [...fel].sort((a, b) => b[1] - a[1])) console.log(`FEL ${n} ggr  ${m}`);
console.log(`Kaos del ${del}/${av}: ${checks} kontroller, ${fel.size} olika fel`);
process.exit(fel.size ? 1 : 0);
