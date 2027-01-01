// Låter nivåerna möta varandra och skriver ut hur ofta den högre vinner, plus längsta betänketid.
import { Room, newRoom } from '../src/core';
import { GAMES } from '../src/games';
import { Lv } from '../src/types';

const rngOf = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const N = +(process.argv[2] ?? 100);
for (const g of GAMES.filter((x) => !x.people && ( !process.argv[3] || process.argv[3].split(',').includes(x.id)))) {
  let out = g.name.padEnd(14), slow = 0;
  for (const [hi, lo] of [[2, 1], [3, 2], [3, 1]] as [Lv, Lv][]) {
    let pts = 0;
    for (let seed = 0; seed < N; seed++) {
      let now = 1e12; const room = new Room(newRoom('NIVA', now), rngOf(seed * 31 + hi), () => true);
      const n = ['vaglangd', 'plump', 'tarta', 'poker', 'faser', 'julia', 'sjuan', 'bluff', 'flip', 'buzz', 'flock', 'rapp'].includes(g.id) ? 4 : 2; for (let i = 0; i < n; i++) room.join('token-token-token-' + i, 'S' + i, '', now);
      const h = room.r.players[0].id, lv = (p: string) => ((room.r.players.findIndex((x) => x.id === p) + seed) % 2 ? hi : lo);
      room.handle(h, { t: 'select', id: g.id }, now); room.handle(h, { t: 'start' }, now);
      for (let k = 0; !room.r.game!.s.over && k < 20000; k++) {
        const s: any = room.r.game!.s, w = g.waiting(s);
        if (!w.length || (s.wake !== undefined && s.wake <= now)) { now = Math.max(now, s.wake); room.run(now); continue; }
        now += 1000; const t = performance.now(), a = g.bot(s, w[0], { ...room.ctx(now), lv: lv(w[0]) }); slow = Math.max(slow, performance.now() - t);
        room.handle(w[0], { t: 'g', a }, now);
      }
      const win = room.r.game!.s.over?.winners ?? []; if (!win.length) { console.log(`${g.id}: blev aldrig klart`); continue; } pts += win.filter((p) => lv(p) === hi).length / win.length;
    }
    out += `  ${hi} mot ${lo}: ${String(Math.round((pts / N) * 100)).padStart(3)} %`;
  }
  console.log(out + `   längst ${slow.toFixed(0)} ms`);
}
