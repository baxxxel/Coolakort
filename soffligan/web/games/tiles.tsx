import { useEffect, useState } from 'preact/hooks';
import { fits } from '../../src/games/faser';
import { Hand } from '../hand';
import { Actions, BoardProps, Btn, Next, P, PhoneProps, Say, Scores, Stop, Table, Tile, Turn, cx } from '../ui';

// ---------- Uno ----------
const FACE: Record<string, [any, string?]> = { skip: [<Stop />, 'Stå över'], rev: ['⇄', 'Byt håll'], '+2': ['+2'], wild: ['✱', 'Välj färg'], '+4': ['+4', 'Välj färg'] };
const COL: [string, string][] = [['r', 'Röd'], ['g', 'Grön'], ['b', 'Blå'], ['y', 'Gul']];
const U = ({ c, color, ...r }: any) => { const f = FACE[c.v] ?? [c.v]; return <Tile c={c.c === 'w' && color ? color : c.c} label={f[0]} sub={f[1]} {...r} />; };
const sistaRows = (v: any) => [...v.pids].sort((a: string, b: string) => v.scores[b] - v.scores[a]).map((pid: string) => ({ pid, txt: v.scores[pid], sub: pid === v.out ? 'Gick ut' : `${v.counts[pid]} kort kvar`, hot: pid === v.out }));

export function SistaPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [wild, setWild] = useState<number | null>(null), [sel, setSel] = useState<any>(null);
  useEffect(() => { setWild(null); setSel(null); }, [v.turn, v.phase]);
  if (v.phase === 'roundEnd') return <><Scores room={room} rows={sistaRows(v)} title={`Runda ${v.round} av ${v.rounds}`} /><Next send={send} label="Nästa runda" /></>;
  const play = (c: any) => (c.c === 'w' ? setWild(c.id) : send({ t: 'play', id: c.id }));
  const armed = v.safe === me, canSay = (myTurn && v.hand.length === 2 && v.playable.length > 0) || v.vuln === me;
  return (
    <>
      <div class="topcard"><U c={v.top} color={v.color} size="lg" /><div>{myTurn ? <Say big>Din tur</Say> : <Turn room={room} id={v.turn} />}{v.last && <small>{v.last}</small>}{v.pending > 0 && <b>Lägg ett likadant kort eller ta upp {v.pending}</b>}</div></div>
      {v.vuln && v.vuln !== me && <Btn kind="alarm" onClick={() => send({ t: 'catch' })}>Sätt dit {P(room, v.vuln).name}!</Btn>}
      {canSay && <Btn kind={armed ? 'done' : 'alarm'} disabled={armed} onClick={() => send({ t: 'uno' })}>{armed ? 'Sagt! Lägg ditt kort' : 'Uno!'}</Btn>}
      <Hand id={room.code + room.game!.key + v.round} kind="sista" cards={v.hand as any[]} keyOf={(c) => String(c.id)} modes={[['Färg', (cs) => [...cs].sort((a, b) => 'rygbw'.indexOf(a.c) - 'rygbw'.indexOf(b.c) || a.v.localeCompare(b.v))], ['Tecken', (cs) => [...cs].sort((a, b) => a.v.localeCompare(b.v) || 'rygbw'.indexOf(a.c) - 'rygbw'.indexOf(b.c))]]} render={(c, fan) => <U c={c} dim={myTurn && !v.playable.includes(c.id)} on={c.id === v.drawn || c.id === wild || c.id === sel?.id} onClick={v.playable.includes(c.id) ? () => (fan ? (setWild(null), setSel(sel?.id === c.id ? null : c)) : play(c)) : undefined} />} />
      {myTurn && (sel && wild === null ? (
        <Actions><div class="valt"><U c={sel} size="sm" /><Say>Vill du lägga det här kortet?</Say></div><div class="row3"><Btn kind="quiet" onClick={() => setSel(null)}>Ångra</Btn><Btn kind="main" onClick={() => play(sel)}>{sel.c === 'w' ? 'Välj färg' : 'Lägg kortet'}</Btn></div></Actions>
      ) : wild !== null ? (
        <Actions><Say>Vilken färg?</Say><div class="nums four">{COL.map(([k, n]) => <button key={k} class={cx('btn', 'c-' + k)} onClick={() => send({ t: 'play', id: wild, color: k })}>{n}</button>)}</div></Actions>
      ) : (
        <Actions>{v.drawn !== null ? <Btn onClick={() => send({ t: 'pass' })}>Behåll kortet</Btn> : <Btn kind={v.playable.length ? '' : 'main'} onClick={() => send({ t: 'draw' })}>{v.pending ? `Ta upp ${v.pending}` : 'Ta ett kort'}</Btn>}</Actions>
      ))}
    </>
  );
}
export function SistaBoard({ v, room }: BoardProps) {
  if (v.phase === 'roundEnd') return <Scores room={room} rows={sistaRows(v)} title={v.last} />;
  return (
    <Table pids={v.pids} room={room} active={[v.turn]} info={(p) => <>{v.counts[p] === 1 ? <mark>1 kort!</mark> : `${v.counts[p]} kort`}{v.rounds > 1 && <u>{v.scores[p]} p</u>}</>}>
      <div class="piles">
        <span class={cx('dir', v.dir < 0 && 'ccw')} aria-label="Spelriktning">↻</span>
        <Tile c="back" label="" size="xl" />
        <div class={cx('glow', 'c-' + v.color)}><U c={v.top} color={v.color} size="xl" /></div>
      </div>
      <Say>{v.vuln ? `${P(room, v.vuln).name} glömde säga till!` : v.pending ? `${v.pending} kort att ta upp` : v.last ?? ''}</Say>
    </Table>
  );
}

// ---------- Phase 10 ----------
const F = ({ c, ...r }: any) => <Tile c={c.c} label={c.n === 0 ? '✱' : c.n === 13 ? <Stop /> : c.n} {...r} />;
const Groups = ({ v, room, sel, onHit, size }: any) => v.pids.filter((p: string) => v.laid[p]).map((p: string) => (
  <div class="laid" key={p}><small>{P(room, p).name}</small>
    <div class="grs">{v.laid[p].map((g: any, i: number) => {
      const ok = sel && fits(g, sel), T: any = onHit ? 'button' : 'div';
      return <T key={i} class={cx('gr', ok && 'ok')} onClick={onHit && ok ? () => onHit(p, i) : undefined}>{g.cards.map((c: any) => <F key={c.id} c={c} size={size ?? 'xs'} />)}</T>;
    })}</div></div>
));
const faserRows = (v: any) => [...v.pids].sort((a: string, b: string) => v.at[b] - v.at[a] || v.scores[a] - v.scores[b]).map((pid: string) => ({ pid, txt: `${v.scores[pid]} p`, sub: `${v.advanced.includes(pid) ? 'Klarade fasen. ' : ''}Nu: fas ${v.goal[pid].no}`, hot: v.advanced.includes(pid) }));

export function FaserPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [sel, setSel] = useState<number[]>([]), [skip, setSkip] = useState(false);
  useEffect(() => { setSel([]); setSkip(false); }, [v.turn, v.phase, v.hand?.length]);
  if (v.phase === 'roundEnd') return <><Scores room={room} rows={faserRows(v)} title={v.last} /><Next send={send} label="Nästa runda" /></>;
  const act = myTurn && v.phase === 'act', one = sel.length === 1 ? v.hand.find((c: any) => c.id === sel[0]) : null;
  const tog = (id: number) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : v.laid[me] ? [id] : [...sel, id]);
  const discard = () => (one.n === 13 && v.pids.length > 2 ? setSkip(true) : send({ t: 'discard', id: one.id }));
  return (
    <>
      <div class="goal"><b>Fas {v.goal[me].no}</b><span>{v.goal[me].text}</span>{v.laid[me] && <em>Ligger ute</em>}</div>
      <Hand id={room.code + room.game!.key + v.round} kind="faser" cards={v.hand as any[]} keyOf={(c) => String(c.id)} modes={[['Tal', (cs) => [...cs].sort((a, b) => (a.n || 12.5) - (b.n || 12.5) || a.c.localeCompare(b.c))], ['Färg', (cs) => [...cs].sort((a, b) => 'rygbw'.indexOf(a.c) - 'rygbw'.indexOf(b.c) || a.n - b.n)]]} render={(c) => <F c={c} on={sel.includes(c.id)} onClick={() => tog(c.id)} />} />
      <Groups v={v} room={room} sel={act && v.laid[me] ? one : null} onHit={(p: string, g: number) => send({ t: 'hit', id: one.id, pid: p, g })} />
      {myTurn && v.phase === 'draw' ? (
        <Actions><Say>Ta ett kort</Say><div class="draws"><button onClick={() => send({ t: 'draw', from: 'deck' })}><Tile c="back" label="" size="lg" /><span>Leken</span></button>{v.top && <button disabled={v.top.n === 13} onClick={() => send({ t: 'draw', from: 'discard' })}><F c={v.top} size="lg" /><span>Slänghögen</span></button>}</div></Actions>
      ) : act ? (skip ? (
        <Actions><Say>Vem ska stå över?</Say><div class="nums">{v.pids.filter((p: string) => p !== me && !v.skips.includes(p)).map((p: string) => <Btn key={p} onClick={() => send({ t: 'discard', id: one.id, target: p })}>{P(room, p).name}</Btn>)}</div></Actions>
      ) : (
        <Actions>
          <Say>{v.laid[me] ? (one ? 'Tryck på en markerad grupp för att bygga på, eller släng kortet.' : 'Välj ett kort att bygga på med eller slänga.') : v.suggest ? 'Du kan lägga ut din fas!' : 'Välj ett kort att slänga.'}</Say>
          <div class="row3">
            {!v.laid[me] && (sel.length > 1 ? <Btn kind="main" onClick={() => send({ t: 'lay', ids: sel })}>Lägg ut valda</Btn> : v.suggest && <Btn kind="main" onClick={() => send({ t: 'lay' })}>Lägg ut fasen</Btn>)}
            <Btn disabled={!one} onClick={discard}>Släng kortet</Btn>
          </div>
        </Actions>
      )) : <Turn room={room} id={v.turn} />}
    </>
  );
}
export function FaserBoard({ v, room }: BoardProps) {
  if (v.phase === 'roundEnd') return <Scores room={room} rows={faserRows(v)} title={v.last} />;
  return (
    <div class="fb">
      <div class="side"><div class="piles"><Tile c="back" label="" size="lg" />{v.top ? <F c={v.top} size="lg" /> : <div class="slot" />}</div><Say>{v.last ?? `Runda ${v.round}`}</Say></div>
      <div class={cx('lanes', v.pids.length > 4 && 'many', v.pids.length > 6 && 'two')}>{v.pids.map((p: string) => (
        <div class={cx('lane', v.turn === p && 'active')} key={p}>
          <div class="who"><b>{P(room, p).name}</b><span>Fas {v.goal[p].no}{v.pids.length > 6 ? '' : `: ${v.goal[p].text}`}</span><em>{v.counts[p]} kort, {v.scores[p]} p</em></div>
          {v.laid[p] && <div class="grs">{v.laid[p].map((g: any, i: number) => <div class="gr" key={i}>{g.cards.map((c: any) => <F key={c.id} c={c} size={v.pids.length > 4 ? 'xs' : 'sm'} />)}</div>)}</div>}
        </div>))}</div>
    </div>
  );
}
