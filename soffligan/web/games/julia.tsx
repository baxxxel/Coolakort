import { useEffect, useState } from 'preact/hooks';
import { JULIA } from '../../src/games/julia';
import { FARG, Hand, VALOR } from '../hand';
import { Actions, BoardProps, Btn, Card, Next, P, PhoneProps, Say, Scores, Table, Turn, cx } from '../ui';

const SUITS = ['S', 'H', 'K', 'R'], SIGN: Record<string, string> = { S: '♠', H: '♥', K: '♣', R: '♦' }, NAME: Record<string, string> = { S: 'spader', H: 'hjärter', K: 'klöver', R: 'ruter' };
const txt = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0'), tot = (n: number) => (n < 0 ? `−${-n}` : `${n}`);
const label = (n: number) => ({ 1: 'E', 11: 'Kn', 12: 'D', 13: 'K' } as Record<number, string>)[n] ?? `${n}`;
const isIn = (v: any, s: string, n: number) => !!v.laid[s] && n >= v.laid[s].lo && n <= v.laid[s].hi;
const rows = (v: any) => [...v.pids].sort((a: string, b: string) => v.scores[a] - v.scores[b]).map((pid: string) => ({ pid, txt: `${tot(v.scores[pid])} p`, sub: `${txt(v.gain[pid])} i rundan`, hot: v.gain[pid] === Math.min(...Object.values<number>(v.gain)) }));
const Aside = ({ v, size }: { v: any; size: string }) => (v.aside.length ? <div class="aside">{v.aside.map((c: string) => <Card key={c} c={c} size={size} />)}<span>{v.kind === 'sjuan' ? <>Saknas i leken,<br />läggs ut automatiskt</> : <>Utanför<br />leken</>}</span></div> : null);
const next = (v: any) => JULIA[(v.ri + 1) % 5];

export function JuliaPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [sel, setSel] = useState<string | null>(null), r = JULIA[v.no - 1];
  useEffect(() => setSel(null), [v.turn, v.phase]);
  if (v.phase === 'roundEnd') return <><Scores room={room} rows={rows(v)} title={r.name} /><Say>Nästa runda: {next(v).name}</Say><Next send={send} label="Nästa runda" /></>;
  const led = v.trick[0]?.c[0], must = led && myTurn && v.legal[0]?.[0] === led;
  return (
    <>
      <div class="jround"><h2>{v.no}. {r.name}</h2><p>{r.sub}</p></div>
      <div class="facts"><span>I rundan <b>{txt(v.gain[me])}</b></span><span>{v.kind === 'sjuan' ? 'Kort kvar' : 'Stick'} <b>{v.kind === 'sjuan' ? v.counts[me] : v.sticks[me]}</b></span><span>Totalt <b>{tot(v.scores[me])}</b></span></div>
      {v.kind === 'sjuan' ? <div class="sju" aria-label="Utlagda kort">{SUITS.map((s) => <div key={s}>{Array.from({ length: 13 }, (_, i) => i + 1).map((n) => <span key={n} class={cx(isIn(v, s, n) && 'in', (s === 'H' || s === 'R') && 'red', n === 7 && 'mid7')}>{n === 7 && !isIn(v, s, 7) ? SIGN[s] : label(n)}</span>)}</div>)}</div>
        : v.trick.length > 0 && <div class="hand small">{v.trick.map((t: any) => <div class="lab" key={t.pid}><Card c={t.c} size="sm" on={v.phase === 'trick' && v.trickWinner === t.pid} /><small>{P(room, t.pid).name}</small></div>)}</div>}
      {myTurn && <Say>{must ? `Du måste lägga ${NAME[led]}.` : v.kind === 'sjuan' ? 'De upplysta korten går att lägga.' : led ? `Du har ingen ${NAME[led]}, lägg vilket kort du vill.` : 'Du börjar. Lägg vilket kort du vill.'}</Say>}
      <Hand id={room.code + room.game!.key + v.ri} kind="julia" cards={v.hand as string[]} keyOf={(c) => c} modes={[FARG, VALOR]} render={(c) => { const ok = v.legal.includes(c); return <Card c={c} on={sel === c} can={myTurn && ok} dim={myTurn && !ok} onClick={ok ? () => (sel === c ? send({ t: 'play', c }) : setSel(c)) : undefined} />; }} />
      <Aside v={v} size="xs2" />
      {myTurn ? <Actions><Btn kind="main" disabled={!sel} onClick={() => send({ t: 'play', c: sel })}>{sel ? 'Lägg kortet' : 'Välj ett kort'}</Btn></Actions>
        : v.phase === 'trick' ? <Say>{v.last}</Say> : v.phase === 'pass' ? <Say>{v.turn === me ? 'Du kan inte lägga och får +1 poäng' : `${P(room, v.turn).name} kan inte lägga och får +1`}</Say> : <Turn room={room} id={v.turn} />}
    </>
  );
}
export function JuliaBoard({ v, room }: BoardProps) {
  const r = JULIA[v.no - 1];
  if (v.phase === 'roundEnd') return <Scores room={room} rows={rows(v)} title={`${v.no}. ${r.name}`} />;
  if (v.kind === 'sjuan') return (
    <div class="jsju">
      <div>
        <Aside v={v} size="sm" />
        <div class="rows">{SUITS.map((s) => <div key={s}>{Array.from({ length: 13 }, (_, i) => i + 1).map((n) => isIn(v, s, n) ? <Card key={n} c={s + (n === 1 ? 14 : n)} /> : <div key={n} class={cx('gap', (n === 7 ? !v.laid[s] : v.laid[s] && (n === v.laid[s].lo - 1 || n === v.laid[s].hi + 1)) && 'next')} />)}</div>)}</div>
        <Say>{v.phase === 'pass' ? `${P(room, v.turn).name} kan inte lägga` : v.last ?? ''}</Say>
      </div>
      <Scores room={room} title="5. Sjuan" rows={v.pids.map((pid: string) => ({ pid, txt: tot(v.scores[pid] + v.gain[pid]), sub: `${v.counts[pid]} kort, ${txt(v.gain[pid])}`, hot: pid === v.turn }))} />
    </div>
  );
  return (
    <>
      <Aside v={v} size="sm" />
      <Table pids={v.pids} room={room} active={v.phase === 'trick' ? [v.trickWinner] : [v.turn]}
        info={(p) => <>{txt(v.gain[p])} <u>{tot(v.scores[p])} p</u></>}
        near={(p) => { const t = v.trick.find((x: any) => x.pid === p); return t ? <Card c={t.c} size="lg" on={v.phase === 'trick' && v.trickWinner === p} /> : null; }}>
        <div class="jmid"><h3>{v.no}. {r.name}</h3><Say>{r.sub}</Say></div>
        <Say>{v.last}</Say>
      </Table>
    </>
  );
}
