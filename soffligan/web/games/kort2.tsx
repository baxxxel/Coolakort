import { useEffect, useState } from 'preact/hooks';
import { rank, suit } from '../../src/types';
import { FARG, Hand, VALOR } from '../hand';
import { Actions, BoardProps, Btn, Card, Dot, Next, P, PhoneProps, Say, Scores, Table, Tile, Turn, cardName, cx } from '../ui';
import { useLeft } from './fest';

// ---------- Bluffstopp ----------
const SS: [string, string][] = [['S', '♠'], ['H', '♥'], ['K', '♣'], ['R', '♦']], RR = (n: number) => ({ 11: 'Kn', 12: 'D', 13: 'K', 14: 'E' } as Record<number, string>)[n] ?? `${n}`;
export function BluffPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [sel, setSel] = useState<string | null>(null), [s, setS] = useState(''), [r, setR] = useState(0), left = useLeft(v.phase === 'doubt' ? v.ends : undefined), cl = v.claim;
  useEffect(() => { setSel(null); setS(''); setR(0); }, [v.turn, v.phase]);
  const pick = (c: string | null) => { setSel(c); if (!c) return; if (!cl) { setS(suit(c)); setR(rank(c)); } else { setS(cl.s); setR(suit(c) === cl.s && rank(c) > cl.r ? rank(c) : r > cl.r ? r : 0); } };
  const truth = sel && suit(sel) === s && rank(sel) === r, layer = cl && P(room, cl.pid).name;
  return (
    <>
      <div class="pastar">{v.phase === 'reveal' ? <><Card c={v.show.c} size="lg" /><Say big>{v.last}</Say></> : cl ? <><Card c="?" size="lg" /><Say big>{cl.pid === me ? 'Du sa' : `${layer} säger`} {cardName(cl.s + cl.r)}</Say></> : <Say big>{myTurn ? 'Du börjar en ny hög' : `${P(room, v.turn).name} börjar en ny hög`}</Say>}</div>
      {v.phase === 'doubt' && (cl.pid === me ? <Say>{v.mine ? 'Du talade sanning.' : 'Du bluffade. Håll masken!'} {left} s</Say> : <><button class="buzzer stopp" onClick={() => send({ t: 'stop' })}>Bluffstopp!</button><Btn kind="quiet" disabled={v.ok.includes(me)} onClick={() => send({ t: 'ok' })}>{v.ok.includes(me) ? 'Du tror på det' : `Jag tror på det (${left} s)`}</Btn></>)}
      <Hand id={room.code + room.game!.key} kind="bluff" cards={v.hand as string[]} keyOf={(c) => c} modes={[FARG, VALOR]} render={(c) => <Card c={c} on={sel === c} onClick={myTurn ? () => pick(sel === c ? null : c) : undefined} />} />
      {myTurn ? (
        <Actions>
          {sel ? <>
            <Say>Vad säger du att det är?</Say>
            {!cl && <div class="seg stor">{SS.map(([k, n]) => <button key={k} class={cx(s === k && 'on', (k === 'H' || k === 'R') && 'red')} aria-label={cardName(k + 2).split(' ')[0]} onClick={() => setS(k)}>{n}</button>)}</div>}
            <div class="valorer">{Array.from({ length: 13 }, (_, i) => i + 2).filter((n) => !cl || n > cl.r).map((n) => <button key={n} class={cx(r === n && 'on')} onClick={() => setR(n)}>{RR(n)}</button>)}</div>
            <Btn kind="main" disabled={!r || !s} onClick={() => send({ t: 'lay', c: sel, s, r })}>{r && s ? `${truth ? 'Säg' : 'Bluffa'} ${cardName(s + r)}` : 'Välj valör'}</Btn>
          </> : <div class="row3">{cl && <Btn onClick={() => send({ t: 'pass' })}>Passa, ta ett kort</Btn>}<Btn kind="main" disabled onClick={() => {}}>Välj ett kort</Btn></div>}
        </Actions>
      ) : v.phase === 'play' && <Turn room={room} id={v.turn} />}
    </>
  );
}
export function BluffBoard({ v, room }: BoardProps) {
  const left = useLeft(v.phase === 'doubt' ? v.ends : undefined), cl = v.claim;
  return (
    <Table pids={v.pids} room={room} active={[v.phase === 'play' ? v.turn : cl?.pid ?? v.turn]} info={(p) => <>{v.counts[p] === 1 ? <mark>1 kort!</mark> : `${v.counts[p]} kort`}{v.phase === 'doubt' && v.ok.includes(p) && <u>tror på det</u>}</>}>
      {v.phase === 'reveal' ? <><Card c={v.show.c} size="xl" /><div class="big">{v.show.bluff ? 'Bluff!' : 'Sant!'}</div><Say>{v.last}</Say></> : cl ? <>
        <div class="piles"><Card c="?" size="lg" />{v.phase === 'doubt' && <div class="big">{left}</div>}</div>
        <div class="jmid"><h3>{cardName(cl.s + cl.r)}</h3></div><Say>{v.phase === 'doubt' ? `säger ${P(room, cl.pid).name}. Tror ni på det?` : v.last ?? `${v.pile} kort i högen`}</Say></> : <><div class="lake"><Card c="?" size="lg" /><b>{v.deckLeft}</b></div><Say>{v.last ?? 'Ny hög'}</Say></>}
    </Table>
  );
}

// ---------- Flip 7 ----------
const HUE = ['w', 'r', 'g', 'b', 'y'], WHAT: Record<string, string> = { frys: 'Frys', tre: 'Tre på raken', chans: 'Extra chans' };
const FC = ({ c, size, bad }: { c: any; size: string; bad?: boolean }) => (c.k === 'n' ? <Tile c={c.v ? HUE[1 + (c.v % 4)] : 'w'} label={c.v} size={size + (bad ? ' dubb' : '')} /> : c.k === 'b' ? <Tile c="w" label={c.v ? `+${c.v}` : 'x2'} size={size} /> : <div class={cx('tile c-back', size, 'handelse')}><b>{WHAT[c.k]}</b></div>);
const Rad = ({ r, size }: { r: any; size: string }) => <div class={cx('frad', r.st)}>{[...r.nums].map((c: any, i: number) => <FC key={c.id} c={c} size={size} bad={r.st === 'bust' && i === r.nums.length - 1} />)}{r.mods.map((c: any) => <FC key={c.id} c={c} size={size} />)}</div>;
const status = (r: any) => (r.st === 'bust' ? 'Ute' : r.st === 'stay' ? 'Stannat' : r.st === 'frys' ? 'Fryst' : r.chans ? 'Extra chans' : '');
const flipRows = (v: any) => [...v.pids].sort((a: string, b: string) => v.scores[b] - v.scores[a]).map((pid: string) => ({ pid, txt: `${v.scores[pid]} p`, sub: v.phase === 'roundEnd' ? (v.gain[pid] ? `+${v.gain[pid]}` : 'Ute') : '', hot: v.gain[pid] > 0 }));
export function FlipPhone({ v, room, me, send, myTurn }: PhoneProps) {
  if (v.phase === 'roundEnd') return <><Say big>{v.last}</Say><Scores room={room} rows={flipRows(v)} title={`Efter runda ${v.round}`} /><Next send={send} label="Nästa runda" /></>;
  const r = v.rows[me], a = v.ask;
  return (
    <>
      <div class="facts"><span>I rundan <b>{v.sum[me]}</b></span><span>Olika tal <b>{r.nums.length} av 7</b></span><span>Totalt <b>{v.scores[me]}</b></span></div>
      <div class="opt"><span>Dina kort {status(r) && <em>{status(r)}</em>}</span>{r.nums.length + r.mods.length ? <Rad r={r} size="" /> : <Say>Inga än</Say>}</div>
      {v.last && <Say>{v.last}</Say>}
      {v.phase === 'target' && myTurn ? <><h2 class="title">{WHAT[a.k]}</h2><Say>{a.k === 'frys' ? 'Vem måste stanna?' : a.k === 'tre' ? 'Vem måste ta tre kort?' : 'Du har redan en. Vem får den här?'}</Say><div class="valj">{v.pids.filter((p: string) => v.rows[p].st === 'in' && (a.k !== 'chans' || !v.rows[p].chans)).map((p: string) => <button key={p} onClick={() => send({ t: 'pick', p })}><Dot p={P(room, p)} size={34} /><b>{p === me ? 'Mig själv' : P(room, p).name}</b><small>{v.sum[p]} p, {v.rows[p].nums.length} tal</small></button>)}</div></>
        : myTurn ? <Actions><div class="row3"><Btn disabled={!v.sum[me] && !r.nums.length} onClick={() => send({ t: 'stay' })}>Stanna på {v.sum[me]}</Btn><Btn kind="main" onClick={() => send({ t: 'hit' })}>Ta ett kort</Btn></div></Actions>
          : r.st !== 'in' ? <Say>{r.st === 'bust' ? 'Du åkte ut den här rundan.' : `Du har säkrat ${v.sum[me]} poäng.`}</Say> : <Turn room={room} id={v.phase === 'target' ? a.pid : v.turn} />}
    </>
  );
}
export function FlipBoard({ v, room }: BoardProps) {
  if (v.phase === 'roundEnd') return <Scores room={room} rows={flipRows(v)} title={v.seven ? v.last : `Efter runda ${v.round}`} />;
  const n = v.pids.length, now = v.phase === 'target' ? v.ask.pid : v.next?.pid ?? v.turn;
  return (
    <div class="fb7"><div class={cx('rader', n > 6 && 'two', n > 12 && 'tat')}>{v.pids.map((p: string) => { const r = v.rows[p]; return <div key={p} class={cx('lane', p === now && 'active', r.st)}><div class="who"><b>{P(room, p).name}</b><span>{status(r)}</span><em>{v.sum[p]}</em><small>{v.scores[p]} p</small></div><Rad r={r} size={n > 12 ? 'xs' : n > 4 ? 'sm' : 'md'} /></div>; })}</div>
      <div class="sida7"><Tile c="back" label="" size="big" />{v.lastCard && <div key={v.lastCard.c.id} class="nytt"><FC c={v.lastCard.c} size="big" bad={v.lastCard.bust} /></div>}<Say>{v.phase === 'target' ? `${P(room, v.ask.pid).name} väljer vem som får ${WHAT[v.ask.k].toLowerCase()}` : v.last ?? `Först till ${v.goal}`}</Say></div></div>
  );
}
