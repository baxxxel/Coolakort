import { useEffect, useState } from 'preact/hooks';
import { FARG, Hand, VALOR } from '../hand';
import { Actions, BoardProps, Btn, Card, cardName, Next, P, PhoneProps, Say, Scores, Table, Turn, cx } from '../ui';

// ---------- Plump ----------
const plumpRows = (v: any) => {
  const h = v.history[v.history.length - 1];
  return [...v.pids].sort((a: string, b: string) => v.scores[b] - v.scores[a]).map((pid: string) => ({
    pid, txt: v.scores[pid], hot: h?.res[pid] !== null, sub: h ? (h.res[pid] === null ? 'Plump' : `+${h.res[pid]}`) : '',
  }));
};
export function PlumpPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => setSel(null), [v.turn, v.phase]);
  if (v.phase === 'roundEnd') return <><Scores room={room} rows={plumpRows(v)} title={`Efter rundan med ${v.size} kort`} /><Next send={send} label="Nästa runda" /></>;
  const bidding = v.phase === 'bid';
  return (
    <>
      <div class="facts"><span>Kort <b>{v.size}</b></span><span>Ditt bud <b>{v.bids[me] ?? '–'}</b></span><span>Tagit <b>{v.taken[me]}</b></span><span>Poäng <b>{v.scores[me]}</b></span></div>
      {v.others && <div class="hand">{Object.entries(v.others).map(([p, c]) => <div class="lab" key={p}><Card c={c as string} /><small>{P(room, p).name}</small></div>)}</div>}
      {v.blind ? <div class="hand"><Card c="?" /></div> : <Hand id={room.code + room.game!.key + v.ri} kind="plump" cards={v.hand as string[]} keyOf={(c) => c} modes={[FARG, VALOR]} render={(c, fan) => <Card c={c} on={sel === c} dim={v.phase === 'play' && myTurn && !v.legal.includes(c)} onClick={v.phase === 'play' && myTurn && v.legal.includes(c) ? () => (sel === c && !fan ? send({ t: 'play', c }) : setSel(sel === c ? null : c)) : undefined} />} />}
      {bidding && myTurn ? (
        <Actions>
          <Say>Hur många stick tar du? {v.forbidden !== null && v.forbidden <= v.size && `Du får inte bjuda ${v.forbidden}.`}</Say>
          <div class="nums">{Array.from({ length: v.size + 1 }, (_, n) => <Btn key={n} disabled={n === v.forbidden} onClick={() => send({ t: 'bid', n })}>{n}</Btn>)}</div>
        </Actions>
      ) : v.phase === 'play' && myTurn ? <Actions><Btn kind="main" disabled={!sel} onClick={() => send({ t: 'play', c: sel })}>{sel ? `Lägg ${cardName(sel)}` : 'Välj ett kort'}</Btn></Actions>
        : v.phase === 'trick' ? <Say>{v.last}</Say> : <Turn room={room} id={v.turn} />}
    </>
  );
}
export function PlumpBoard({ v, room }: BoardProps) {
  if (v.phase === 'roundEnd') return <Scores room={room} rows={plumpRows(v)} title={`Efter rundan med ${v.size} kort`} />;
  return (
    <Table pids={v.pids} room={room} active={v.phase === 'trick' ? [v.trickWinner] : [v.turn]}
      info={(p) => <>{p in v.bids ? <>{v.taken[p]} av <b>{v.bids[p]}</b></> : p === v.dealer ? 'Ger' : 'Bjuder'} <u>{v.scores[p]} p</u></>}
      near={(p) => { const t = v.trick.find((x: any) => x.pid === p); return t ? <Card c={t.c} size="lg" on={v.phase === 'trick' && v.trickWinner === p} /> : null; }}>
      <div class="big">{v.size}<small>{v.size === 1 ? 'kort' : 'kort'}</small></div>
      <Say>{v.phase === 'bid' ? `Bjudet hittills: ${v.bidSum}` : v.last}</Say>
    </Table>
  );
}

// ---------- Poker ----------
export function PokerPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [to, setTo] = useState<number | null>(null), [peek, setPeek] = useState(true);
  useEffect(() => setTo(null), [v.turn, v.cur, v.hand]);
  const r = v.raise, out = !v.live.includes(me);
  const clampTo = (n: number) => setTo(Math.max(r.min, Math.min(r.max, Math.round(n / 10) * 10 >= r.max ? r.max : Math.round(n / 10) * 10)));
  return (
    <>
      <div class="facts"><span>Marker <b>{v.stacks[me]}</b></span><span>Pott <b>{v.pot}</b></span><span>Hand <b>{v.hand}</b></span></div>
      {out ? <Say big>Du är ute. Heja på någon annan!</Say> : (
        <button class={cx('hole', v.folded.includes(me) && 'dim')} onClick={() => setPeek(!peek)}>{v.hole.map((c: string) => <Card key={c} c={peek ? c : '?'} size="xl" />)}<small>{peek ? v.made ?? 'Tryck för att dölja korten' : 'Tryck för att visa korten'}</small></button>
      )}
      {v.board.length > 0 && <div class="hand small">{v.board.map((c: string) => <Card key={c} c={c} size="sm" />)}</div>}
      {v.phase === 'handEnd' ? <><Say>{v.last}</Say><Next send={send} label="Nästa hand" /></> : myTurn ? (
        <Actions>
          {to !== null && r && <div class="raise">
            <div class="row3"><b>{to === r.max ? 'All in' : 'Höj till'}</b><output>{to}</output></div>
            <input type="range" min={r.min} max={r.max} step={1} value={to} onInput={(e) => clampTo(+(e.target as HTMLInputElement).value)} />
            <div class="nums four"><Btn onClick={() => setTo(r.min)}>Min</Btn><Btn onClick={() => clampTo(v.cur + v.pot / 2)}>½ pott</Btn><Btn onClick={() => clampTo(v.cur + v.pot)}>Pott</Btn><Btn onClick={() => setTo(r.max)}>Allt</Btn></div>
          </div>}
          <div class="row3">
            <Btn kind="quiet" onClick={() => send({ t: 'fold' })}>Lägg dig</Btn>
            {to === null ? <Btn onClick={() => send({ t: 'call' })}>{v.toCall ? `Syna ${v.toCall}` : 'Passa'}</Btn> : <Btn kind="quiet" onClick={() => setTo(null)}>Ångra</Btn>}
            {r && <Btn kind="main" onClick={() => (to === null ? setTo(r.min) : send({ t: 'raise', to }))}>{to === null ? 'Höj' : `Höj till ${to}`}</Btn>}
          </div>
        </Actions>
      ) : v.phase === 'play' ? <Turn room={room} id={v.turn} /> : <Say>Bordet delas ut</Say>}
    </>
  );
}
export function PokerBoard({ v, room }: BoardProps) {
  return (
    <Table pids={v.pids} room={room} active={v.phase === 'play' ? [v.turn] : Object.keys(v.won)}
      info={(p) => <>{v.stacks[p]}{p === v.button && v.live.includes(p) ? <i class="btn-d">D</i> : null} <u>{!v.live.includes(p) ? 'Ute' : v.won[p] ? `+${v.won[p]}` : v.show[p]?.name ?? v.did[p] ?? ''}</u></>}
      near={(p) => !v.live.includes(p) || v.folded.includes(p) ? null : v.show[p] ? <div class="pair">{v.show[p].cards.map((c: string) => <Card key={c} c={c} />)}</div> : <div class="pair">{v.bets[p] ? <span class="chip">{v.bets[p]}</span> : <><Card c="?" size="xs" /><Card c="?" size="xs" /></>}</div>}>
      <div class="pot">Pott <b>{v.pot}</b></div>
      <div class="comm">{[0, 1, 2, 3, 4].map((i) => v.board[i] ? <Card key={i} c={v.board[i]} size="lg" /> : <div class="slot" key={i} />)}</div>
      <Say>{v.last ?? `Hand ${v.hand}, blinds ${v.sb} och ${v.bb}`}</Say>
    </Table>
  );
}

// ---------- Blackjack ----------
const RES: Record<string, string> = { win: 'Vinst', lose: 'Förlust', push: 'Lika', bj: 'Blackjack', bust: 'Sprack' };
const val = (t: any) => (t.soft && t.t < 21 ? `${t.t - 10}/${t.t}` : t.t);
export function BlackjackPhone({ v, me, send, room }: PhoneProps) {
  const max = v.stacks[me], [bet, setBet] = useState(Math.min(v.lastBet[me] ?? 50, max));
  useEffect(() => { if (v.phase === 'bet') setBet(Math.min(v.lastBet[me] ?? 50, v.stacks[me])); }, [v.round]);
  const hands = v.hands[me] ?? [], i = v.active[me], h = hands[i];
  const ten = (c: string) => { const r = +c.slice(1); return r === 14 ? 'E' : Math.min(r, 10); };
  return (
    <>
      <div class="facts"><span>Marker <b>{v.stacks[me]}</b></span>{v.loans[me] > 0 && <span>Lån <b>{v.loans[me]}</b></span>}<span>Runda <b>{v.round}/{v.rounds}</b></span></div>
      {v.phase === 'bet' ? (v.bets[me] ? <Say big>Du satsar {v.bets[me]}. Väntar på {room.players.filter((p) => room.game!.waiting.includes(p.id)).map((p) => p.name).join(', ')}.</Say> : (
        <Actions>
          <div class="bet"><small>Din insats</small><b>{bet}</b></div>
          <div class="nums four">{[10, 50, 100, 500].map((n) => <Btn key={n} disabled={bet + n > max} onClick={() => setBet(bet + n)}>+{n}</Btn>)}</div>
          <div class="row3"><Btn kind="quiet" onClick={() => setBet(10)}>Nollställ</Btn><Btn kind="main" onClick={() => send({ t: 'bet', n: bet })}>Satsa {bet}</Btn></div>
        </Actions>
      )) : (
        <>
          <div class="hand small dealer"><small>Banken {v.dealerTotal}</small>{v.dealer.map((c: string, k: number) => <Card key={k} c={c} size="sm" />)}</div>
          {hands.map((x: any, k: number) => <div class={cx('bj', k === i && 'now')} key={k}><div class="hand">{x.cards.map((c: string, j: number) => <Card key={j} c={c} />)}</div><div class="sum"><b>{val(v.totals[me][k])}</b><span>{x.res ? RES[x.res] : `Insats ${x.bet}`}</span></div></div>)}
          {v.phase === 'result' ? <><Say>{v.last}</Say><Next send={send} label="Ny runda" /></> : h ? (
            <Actions>
              <div class="row3">
                {h.cards.length === 2 && v.stacks[me] >= h.bet && <Btn kind="quiet" onClick={() => send({ t: 'double' })}>Dubbla</Btn>}
                {hands.length === 1 && h.cards.length === 2 && ten(h.cards[0]) === ten(h.cards[1]) && v.stacks[me] >= h.bet && <Btn kind="quiet" onClick={() => send({ t: 'split' })}>Dela</Btn>}
              </div>
              <div class="row3"><Btn onClick={() => send({ t: 'stand' })}>Stanna</Btn><Btn kind="main" onClick={() => send({ t: 'hit' })}>Ta kort</Btn></div>
            </Actions>
          ) : <Say>{v.phase === 'dealer' ? 'Banken spelar' : 'Väntar på de andra'}</Say>}
        </>
      )}
    </>
  );
}
export function BlackjackBoard({ v, room }: BoardProps) {
  return (
    <div class="bjb">
      <div class="bank"><b>Banken {v.dealerTotal ?? ''}</b><div class="fan">{v.dealer.length ? v.dealer.map((c: string, i: number) => <Card key={i} c={c} size="lg" />) : <Say big>Satsa på mobilen</Say>}</div><Say>{v.last ?? `Runda ${v.round} av ${v.rounds}`}</Say></div>
      <div class={cx('spots', v.pids.length === 5 && 'fem', v.pids.length > 5 && 'many', v.pids.length > 8 && 'crowd')}>
        {v.pids.map((p: string) => (
          <div class={cx('spot', room.game!.waiting.includes(p) && 'active')} key={p}>
            <div class="fans">{(v.hands[p] ?? []).map((h: any, i: number) => <div class={cx('one', h.res)} key={i}><div class="fan tight">{h.cards.map((c: string, j: number) => <Card key={j} c={c} />)}</div><span class="tag">{h.res ? RES[h.res] : val(v.totals[p][i])}</span></div>)}</div>
            <div class="who"><b>{P(room, p).name}</b><span>{v.stacks[p]}{v.bets[p] ? `, satsar ${(v.hands[p] ?? []).reduce((a: number, h: any) => a + h.bet, 0) || v.bets[p]}` : ''}</span></div>
          </div>
        ))}
      </div>
    </div>
  );
}
