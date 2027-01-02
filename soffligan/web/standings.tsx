import { byId } from '../src/games';
import type { View } from '../src/core';
import { JuliaTable } from './games/julia';
import { P, Say, Scores, plural, sides } from './ui';

/** Ställningen just nu. Bara det som ändå är offentligt vid bordet. */
function rows(id: string, v: any): { low?: boolean; unit: string; of: (p: string) => number; sub?: (p: string) => string } | null {
  switch (id) {
    case 'vaglangd': return v.teams ? { unit: 'p', of: (p) => v.teamScores[v.teams[0].includes(p) ? 0 : 1], sub: (p) => `Lag ${v.teams[0].includes(p) ? 1 : 2}` } : { unit: 'p', of: (p) => v.scores[p] };
    case 'plump': return { unit: 'p', of: (p) => v.scores[p], sub: (p) => (p in v.bids ? `${v.taken[p]} av ${v.bids[p]} stick` : '') };
    case 'sjuan': return { low: true, unit: 'p', of: (p) => v.scores[p], sub: (p) => `${v.counts[p]} kort` };
    case 'sista': return { unit: 'p', of: (p) => v.scores[p], sub: (p) => `${v.counts[p]} kort` };
    case 'faser': return { low: true, unit: 'p', of: (p) => v.scores[p], sub: (p) => `Fas ${v.goal[p].no}, ${v.counts[p]} kort` };
    case 'sjon': return { unit: 'fyrtal', of: (p) => v.quads[p].length, sub: (p) => `${v.counts[p]} kort` };
    case 'trappan': return { low: true, unit: 'kvar', of: (p) => v.stock[p].left };
    case 'femhundra': return { unit: 'p', of: (p) => v.scores[p], sub: (p) => `${v.table[p]} p utlagt` };
    case 'gin': return { unit: 'p', of: (p) => v.scores[p] };
    case 'poker': return { unit: 'marker', of: (p) => v.stacks[p] };
    case 'blackjack': return { unit: 'marker', of: (p) => v.stacks[p] - v.loans[p], sub: (p) => (v.loans[p] ? `Lånat ${v.loans[p]}` : '') };
    case 'tal': case 'aldrig': case 'hast': case 'siffran': case 'avoss': case 'nalen': case 'rapp': case 'bedrag': case 'spyfall': case 'buzz': return { unit: 'p', of: (p) => v.scores[p] };
    case 'lopp': return { unit: 'p', of: (p) => v.scores[p] };
    case 'buss': case 'chauffor': case 'ring': case 'given': case 'logn': case 'sanning': case 'straff': case 'baten': case 'domaren': case 'roulette': case 'plankan': case 'dela': case 'fem': case 'tvart': case 'musik': case 'piskan': case 'hogre': return { low: true, unit: 'klunkar', of: (p) => v.sips[p] };
    case 'golf': return { low: true, unit: 'slag', of: (p) => v.total[p] + (v.phase === 'play' ? v.balls[p].n : 0) };
    case 'potatis': return { low: true, unit: 'smällar', of: (p) => v.booms[p] };
    case 'tid': return { unit: 'kort', of: (p) => v.counts[p] };
    case 'maffia': return { unit: '', of: (p) => +!v.dead.includes(p), sub: (p) => (v.dead.includes(p) ? 'Utslagen' : 'Kvar i byn') };
    case 'flock': return { unit: 'p', of: (p) => v.scores[p], sub: (p) => (v.cow === p ? 'Har den rosa kon' : '') };
    case 'klotter': return { unit: 'klara', of: (p) => +v.done.includes(p) };
    case 'bluff': return { low: true, unit: 'kort', of: (p) => v.counts[p] };
    case 'flip': return { unit: 'p', of: (p) => v.scores[p], sub: (p) => `${v.sum[p]} i rundan` };
    case 'tarta': return { unit: 'frågor', of: (p) => v.log.filter((e: any) => e.by === p).length, sub: (p) => (v.out.includes(p) ? 'Ute' : 'Med') };
    case 'burken': return { unit: 'kort', of: (p) => (v.dead.includes(p) ? 0 : v.counts[p]), sub: (p) => (v.dead.includes(p) ? 'Ute' : 'Kvar') };
    case 'kvarter': return { unit: 'hela kvarter', of: (p) => v.fulls[p], sub: (p) => `${v.sums[p]}M i banken` };
    case 'fyra': case 'vem': return { unit: 'v', of: (p) => v.wins[p] };
    case 'skepp': return { unit: 'skepp kvar', of: (p) => v.sea[p].sunk.filter((x: any) => !x.sunk).length };
    default: return null;
  }
}
export function Standings({ room, close }: { room: View; close: () => void }) {
  const g = room.game, r = g && rows(g.id, g.v), pids: string[] = g?.v.pids ?? [], rm = sides(room);
  // I Phase 10 leder den som kommit längst, sedan lägst poäng.
  const sorted = r ? [...pids].sort((a, b) => (g!.id === 'faser' ? g!.v.at[b] - g!.v.at[a] : 0) || (r.low ? r.of(a) - r.of(b) : r.of(b) - r.of(a))) : [];
  const wins = room.players.filter((p) => p.wins > 0).sort((a, b) => b.wins - a.wins);
  return (
    <div class="sheet" onClick={(e) => e.target === e.currentTarget && close()}>
      <div class="inner stand">
        <div class="sheethead"><h2>Ställning</h2><button class="menu" onClick={close}>Stäng</button></div>
        {g && (g.id === 'julia' ? <><b>{byId[g.id].name}, lägst leder</b><JuliaTable v={g.v} room={room} /></> : r && <><b>{byId[g.id].name}{r.low && g.id !== 'faser' ? ', lägst leder' : ''}</b><Scores room={rm} rows={sorted.map((pid) => ({ pid, txt: `${r.of(pid)} ${r.unit === 'v' ? (r.of(pid) === 1 ? 'vinst' : 'vinster') : r.unit}`, sub: r.sub?.(pid) }))} /></>)}
        <b>Vunna spel i rummet</b>
        {wins.length ? <Scores room={room} rows={wins.map((p) => ({ pid: p.id, txt: plural(p.wins, 'vinst', 'vinster') }))} /> : <Say>Ingen har vunnit ett spel än.</Say>}
        {room.drink.on && <><b>Klunkar</b><Scores room={room} rows={room.players.filter((p) => !p.bot).sort((a, b) => b.sips - a.sips).map((p) => ({ pid: p.id, txt: P(room, p.id).dry ? 'Alkoholfritt' : String(p.sips) }))} /></>}
      </div>
    </div>
  );
}
