import { useEffect, useState } from 'preact/hooks';
import { layoff, worth } from '../../src/games/femhundra';
import { plural as many } from '../../src/games/sjon';
import { rank } from '../../src/types';
import { FARG, Hand, VALOR } from '../hand';
import { Actions, BoardProps, Btn, Card, Next, P, PhoneProps, Say, Scores, Table, Tile, Turn, cx, plural } from '../ui';

const hid = (room: any) => room.code + room.game.key;
const name = (room: any, p: string) => P(room, p).name;

// ---------- Finns i sjön ----------
const askText = (v: any, room: any) => !v.ask ? '' : `${name(room, v.ask.from)} frågade ${name(room, v.ask.to)} om ${many(v.ask.r)}. ${v.ask.got ? `Fick ${plural(v.ask.got, 'kort', 'kort')}.` : 'Finns i sjön!'}`;
export function SjonPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [r, setR] = useState<number | null>(null);
  useEffect(() => setR(null), [v.turn, v.hand.length]);
  const others = v.pids.filter((p: string) => p !== me && v.counts[p] > 0);
  return (
    <>
      <div class="facts"><span>Dina fyrtal <b>{v.quads[me].length}</b></span><span>Kvar i sjön <b>{v.lakeLeft}</b></span></div>
      {v.ask && <Say>{askText(v, room)}</Say>}
      {v.drew && v.ask?.from === me && <div class="drew"><Card c={v.drew} size="sm" /><Say>Du drog det här kortet</Say></div>}
      <Hand id={hid(room)} kind="sjon" cards={v.hand as string[]} keyOf={(c) => c} modes={[VALOR, FARG]} render={(c) => <Card c={c} on={rank(c) === r} onClick={myTurn ? () => setR(rank(c)) : undefined} />} />
      {myTurn ? <Actions><Say>{r ? `Vem frågar du om ${many(r)}?` : 'Din tur! Tryck på ett kort du vill fråga efter.'}</Say><div class="nums">{others.map((p: string) => <Btn key={p} disabled={!r} onClick={() => send({ t: 'ask', to: p, r })}>{name(room, p)} <small>{v.counts[p]}</small></Btn>)}</div></Actions> : <Turn room={room} id={v.turn} />}
    </>
  );
}
export function SjonBoard({ v, room }: BoardProps) {
  return (
    <Table pids={v.pids} room={room} active={[v.turn]} info={(p) => <>{v.counts[p]} kort <u>{v.quads[p].length} fyrtal</u></>}>
      <div class="lake"><Card c="?" size="lg" /><b>{v.lakeLeft}</b><span>kort i sjön</span></div>
      {v.ask ? <><Say big>{name(room, v.ask.from)} frågade {name(room, v.ask.to)} om {many(v.ask.r)}</Say><Say>{v.last ?? (v.ask.got ? `Fick ${v.ask.got} kort och frågar igen` : 'Finns i sjön!')}</Say></> : <Say big>{name(room, v.turn)} börjar fråga</Say>}
    </Table>
  );
}

// ---------- Skip-Bo ----------
const nc = (n: number) => (!n ? 'w' : n < 5 ? 'b' : n < 9 ? 'g' : 'r');
const N = ({ c, ...r }: any) => <Tile c={nc(c.n)} label={c.n || '✱'} {...r} />;
type Src = { from: 'stock' | 'hand' | 'disc'; id?: number; pile?: number; n: number };
export function TrappanPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [s, setS] = useState<Src | null>(null);
  useEffect(() => setS(null), [v.turn, v.hand.length, v.stock[me].left, JSON.stringify(v.build)]);
  const ok = (b: number) => !!s && (s.n === 0 || s.n === v.build[b].n + 1);
  const st = v.stock[me];
  return (
    <>
      <div class="build4">{v.build.map((b: any, i: number) => <button key={i} class={cx('pile', ok(i) && 'ok')} disabled={!ok(i)} onClick={() => send({ t: 'play', from: s!.from, id: s!.id, pile: s!.pile, b: i })}>{b.n ? <Tile c={b.top.n ? nc(b.n) : 'w'} label={b.n} /> : <div class="slot sm" />}<small>Behöver {b.n + 1}</small></button>)}</div>
      <div class="mystock"><button disabled={!myTurn || !st.top} onClick={() => setS({ from: 'stock', n: st.top.n })}><N c={st.top} size="lg" on={s?.from === 'stock'} /></button><div><b>Din hög</b><Say>{st.left} kort kvar. Töm den för att vinna.</Say></div></div>
      <Hand id={hid(room)} kind="trappan" cards={v.hand as any[]} keyOf={(c) => String(c.id)} modes={[['Tal', (cs) => [...cs].sort((a, b) => (a.n || 13) - (b.n || 13))]]} render={(c) => <N c={c} on={s?.id === c.id} onClick={myTurn ? () => setS({ from: 'hand', id: c.id, n: c.n }) : undefined} />} />
      <div class="opt"><span>{s?.from === 'hand' ? 'Eller släng kortet här och avsluta turen' : 'Dina slänghögar'}</span>
        <div class="build4">{v.disc[me].map((d: any, i: number) => <button key={i} class={cx('pile', s?.from === 'hand' && 'throw')} disabled={!myTurn || (!d.top && s?.from !== 'hand')} onClick={() => (s?.from === 'hand' ? send({ t: 'discard', id: s.id, pile: i }) : setS({ from: 'disc', pile: i, n: d.top.n }))}>{d.top ? <N c={d.top} on={s?.from === 'disc' && s.pile === i} /> : <div class="slot sm" />}<small>{d.under.length ? `Under: ${[...d.under].reverse().map((n: number) => n || '✱').join(' ')}` : d.top ? '1 kort' : 'Tom'}</small></button>)}</div></div>
      {!myTurn ? <Turn room={room} id={v.turn} /> : !v.hand.length ? <Actions><Btn kind="main" onClick={() => send({ t: 'pass' })}>Avsluta turen</Btn></Actions> : <Say>{s ? 'Tryck på en markerad hög.' : 'Din tur! Tryck på ett kort att spela.'}</Say>}
    </>
  );
}
export function TrappanBoard({ v, room }: BoardProps) {
  return (
    <div class="trb">
      <div class="build4">{v.build.map((b: any, i: number) => b.n ? <Tile key={i} c={b.top.n ? nc(b.n) : 'w'} label={b.n} size="big" /> : <div class="slot big" key={i} />)}</div>
      <Say>{v.last ?? `${name(room, v.turn)} spelar`}</Say>
      <div class={cx('trp', v.pids.length > 4 && 'many')}>{v.pids.map((p: string) => (
        <div class={cx('lane', v.turn === p && 'active')} key={p}><div class="who"><b>{name(room, p)}</b><em>{v.stock[p].left} kvar</em></div>
          <div class="trow">{v.stock[p].top ? <N c={v.stock[p].top} size="md" /> : <div class="slot sm" />}<i />{v.disc[p].map((d: any, i: number) => d.top ? <N key={i} c={d.top} size="sm" /> : <div class="slot xs" key={i} />)}</div></div>))}</div>
    </div>
  );
}

// ---------- 500 ----------
const scoreRows = (v: any, sub: (p: string) => any) => [...v.pids].sort((a: string, b: string) => v.scores[b] - v.scores[a]).map((pid: string) => ({ pid, txt: `${v.scores[pid]} p`, sub: sub(pid), hot: pid === v.out }));
const gained = (v: any) => (p: string) => `${v.gain[p] >= 0 ? '+' : '−'}${Math.abs(v.gain[p])}`;
export function FemPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [sel, setSel] = useState<string[]>([]);
  useEffect(() => setSel(v.need && myTurn ? [v.need] : []), [v.turn, v.phase, v.hand?.length]);
  if (v.phase === 'roundEnd') return <><Scores room={room} rows={scoreRows(v, gained(v))} title={v.last} /><Next send={send} label="Nästa runda" /></>;
  const act = myTurn && v.phase === 'act', one = sel.length === 1 ? sel[0] : null, draw = myTurn && v.phase === 'draw';
  const tog = (c: string) => setSel(sel.includes(c) ? sel.filter((x) => x !== c) : [...sel, c]);
  const val = sel.reduce((a, c) => a + worth(c), 0);
  return (
    <>
      <div class="facts"><span>Totalt <b>{v.scores[me]}</b></span><span>Utlagt <b>{v.table[me]}</b></span><span>På handen <b>−{v.hand.reduce((a: number, c: string) => a + worth(c), 0)}</b></span></div>
      <div class="opt"><span>{draw ? 'Slänghögen, tryck på ett markerat kort för att ta det' : 'Slänghögen'}</span>
        <div class="pilerow">{v.pile.map((c: string, i: number) => <Card key={c} c={c} size="sm" on={draw && v.take.includes(i)} onClick={draw && v.take.includes(i) ? () => send({ t: 'take', i }) : undefined} />)}{!v.pile.length && <Say>Tom</Say>}</div></div>
      <Hand id={hid(room) + v.round} kind="500" cards={v.hand as string[]} keyOf={(c) => c} modes={[FARG, VALOR]} render={(c) => <Card c={c} on={sel.includes(c)} onClick={() => tog(c)} />} />
      {v.melds.length > 0 && <div class="opt"><span>Utlagt på bordet</span><div class="grs">{v.melds.map((m: any, i: number) => { const ok = act && one && layoff(m, one), T: any = ok ? 'button' : 'div'; return <T key={i} class={cx('gr', ok && 'ok')} onClick={ok ? () => send({ t: 'hit', c: one, m: i }) : undefined}>{m.cards.map((k: any) => <Card key={k.c} c={k.c} size="xs2" />)}</T>; })}</div></div>}
      {draw ? <Actions><Btn kind="main" onClick={() => send({ t: 'draw' })}>Ta ett kort från leken</Btn></Actions> : act ? (
        <Actions><Say>{v.need ? 'Lägg ut kortet du tog, med minst två till eller på en markerad kombination.' : 'Välj kort att lägga ut, eller ett kort att slänga.'}</Say>
          <div class="row3"><Btn kind="main" disabled={sel.length < 3} onClick={() => send({ t: 'lay', cards: sel })}>{sel.length >= 3 ? `Lägg ut, ${val} p` : 'Lägg ut'}</Btn><Btn disabled={!one || !!v.need} onClick={() => send({ t: 'discard', c: one })}>Släng</Btn></div></Actions>
      ) : <Turn room={room} id={v.turn} />}
    </>
  );
}
export function FemBoard({ v, room }: BoardProps) {
  if (v.phase === 'roundEnd') return <Scores room={room} rows={scoreRows(v, gained(v))} title={v.last} />;
  const n = v.melds.reduce((a: number, m: any) => a + m.cards.length, 0), sz = n > 44 ? 'xs2' : 'sm';
  return (
    <div class="femb">
      <div class="field"><div class="melds">{v.melds.map((m: any, i: number) => <div class="gr" key={i}>{m.cards.map((k: any) => <span key={k.c} class="own" style={{ '--c': P(room, k.by).color } as any}><Card c={k.c} size={sz} /></span>)}</div>)}{!n && <Say big>Inget utlagt än</Say>}</div>
        <div class="bottom"><div class="lake"><Card c="?" size="sm" /><b>{v.deckLeft}</b></div><div class="pilerow">{v.pile.slice(-22).map((c: string) => <Card key={c} c={c} size="sm" />)}</div></div></div>
      <div><Scores room={room} title={`Runda ${v.round}`} rows={v.pids.map((pid: string) => ({ pid, txt: `${v.scores[pid]} p`, hot: v.turn === pid, sub: `${v.counts[pid]} kort, +${v.table[pid]}` }))} />{v.last && <Say>{v.last}</Say>}</div>
    </div>
  );
}

// ---------- Gin rummy ----------
const Show = ({ s }: any) => <div class="grs">{s.melds.map((m: string[], i: number) => <div class="gr" key={i}>{m.map((c) => <Card key={c} c={c} size="sm" />)}</div>)}{s.rest.length > 0 && <div class="gr rest">{s.rest.map((c: string) => <Card key={c} c={c} size="sm" />)}</div>}</div>;
export function GinPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => setSel(null), [v.turn, v.phase]);
  if (v.phase === 'roundEnd') return <><Say big>{v.last}</Say>{v.pids.map((p: string) => <div class="laid" key={p}><small>{name(room, p)}, {v.show[p].dead} utanför</small><Show s={v.show[p]} /></div>)}<Scores room={room} rows={scoreRows(v, gained(v))} /><Next send={send} label="Nästa giv" /></>;
  const act = myTurn && v.phase === 'act', draw = myTurn && v.phase === 'draw', k = sel ? v.knock[sel] : undefined, in_ = v.melds.flat() as string[];
  return (
    <>
      <div class="facts"><span>Poäng <b>{v.scores[me]}</b></span><span>Utanför <b>{v.dead}</b></span><span>Kvar i leken <b>{v.deckLeft}</b></span></div>
      <Hand id={hid(room) + v.round} kind="gin" cards={v.hand as string[]} keyOf={(c) => c} modes={[['Grupper', (cs) => [...in_.filter((c) => cs.includes(c)), ...VALOR[1](cs.filter((c) => !in_.includes(c)))]], FARG, VALOR]}
        render={(c) => <div class={cx(in_.includes(c) && 'inmeld')}><Card c={c} on={sel === c} dim={act && c === v.took} onClick={act && c !== v.took ? () => setSel(c) : undefined} /></div>} />
      {draw ? <Actions><Say>Din tur, ta ett kort</Say><div class="draws"><button onClick={() => send({ t: 'draw', from: 'deck' })}><Card c="?" size="lg" /><span>Leken</span></button>{v.top && <button onClick={() => send({ t: 'draw', from: 'pile' })}><Card c={v.top} size="lg" /><span>Slänghögen</span></button>}</div></Actions>
        : act ? <Actions><Say>{Object.keys(v.knock).length ? 'Du kan knacka! Välj kortet du slänger.' : 'Välj ett kort att slänga.'}</Say><div class="row3"><Btn disabled={!sel} onClick={() => send({ t: 'discard', c: sel })}>Släng</Btn>{Object.keys(v.knock).length > 0 && <Btn kind="main" disabled={k === undefined} onClick={() => send({ t: 'knock', c: sel })}>{k === 0 ? 'Gin!' : k === undefined ? 'Knacka' : `Knacka med ${k}`}</Btn>}</div></Actions>
          : <Turn room={room} id={v.turn} />}
    </>
  );
}
export function GinBoard({ v, room }: BoardProps) {
  const open = !!v.show;
  return (
    <div class="ginb">{v.pids.map((p: string, i: number) => <div key={p} class={cx('gside', v.turn === p && !open && 'active')} style={{ order: i * 2 }}><div class="who"><b>{name(room, p)}</b><em>{v.scores[p]} p{open && v.gain[p] ? `, +${v.gain[p]}` : ''}</em></div>{open ? <><Show s={v.show[p]} /><Say>{v.show[p].dead ? `${v.show[p].dead} utanför` : 'Gin'}</Say></> : <div class="fan backs">{[...Array(v.counts[p])].map((_, k) => <Card key={k} c="?" />)}</div>}</div>)}
      <div class="gmid"><div class="piles"><div class="lake"><Card c="?" size="lg" /><b>{v.deckLeft}</b></div>{v.top ? <Card c={v.top} size="lg" /> : <div class="slot" />}</div><Say big>{v.last ?? `Först till ${v.goal}`}</Say></div>
    </div>
  );
}
