import { useEffect, useState } from 'preact/hooks';
import { JULIA } from '../../src/games/julia';
import { FARG, Hand, VALOR } from '../hand';
import { Actions, BoardProps, Btn, Card, cardName, Next, P, PhoneProps, Say, Scores, Table, Turn, cx } from '../ui';

const SUITS = ['R', 'S', 'H', 'K'], SIGN: Record<string, string> = { S: '♠', H: '♥', K: '♣', R: '♦' }, NAME: Record<string, string> = { S: 'spader', H: 'hjärter', K: 'klöver', R: 'ruter' };
const txt = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0'), tot = (n: number) => (n < 0 ? `−${-n}` : `${n}`);
const Aside = ({ v, size }: { v: any; size: string }) => (v.aside.length ? <div class="aside">{v.aside.map((c: string) => <Card key={c} c={c} size={size} />)}<span>{v.kind === 'sjuan' ? <>Saknas i leken,<br />läggs ut automatiskt</> : <>Utanför<br />leken</>}</span></div> : null);
/** Sjuorna i en rad på tvären. Uppåt byggs ovanför och neråt under. En klar hög vänds. */
const Sju = ({ v }: { v: any }) => (
  <div class="sju">{SUITS.map((s) => {
    const l = v.laid[s], pile = (n: number, card: number, done: boolean) => <div class="pilen">{n > 0 ? <>{Array.from({ length: Math.min(n, 4) - 1 }, (_, i) => <i key={i} style={{ transform: `rotate(${[3, -2.5, 1.5][i]}deg)` }} />)}<Card c={done ? '?' : s + (card === 1 ? 14 : card)} /></> : <div class="tom" />}</div>;
    return <div class="farg" key={s}>
      {pile(l ? l.hi - 7 : 0, l?.hi, l?.hi === 13)}
      <div class="sjua">{l ? <Card c={s + '7'} /> : <div class={cx('tom', (s === 'H' || s === 'R') && 'red')}>{SIGN[s]}</div>}</div>
      {pile(l ? 7 - l.lo : 0, l?.lo, l?.lo === 1)}
    </div>;
  })}</div>
);
const KORT = ['Stick', 'Damer', 'Kung', 'Ta stick', 'Sjuan'];
/** Poängen runda för runda, med pågående runda inräknad. */
export function JuliaTable({ v, room }: { v: any; room: PhoneProps['room'] }) {
  const live = v.phase !== 'roundEnd' && v.phase !== 'over', h = [...v.history, ...(live ? [{ ri: v.ri, gain: v.gain }] : [])], from = Math.floor(v.ri / 5) * 5;
  const total = (p: string) => v.scores[p] + (live ? v.gain[p] : 0), before = (p: string) => h.filter((x: any) => x.ri < from).reduce((a: number, x: any) => a + x.gain[p], 0);
  return (
    <table class="jtab">
      <thead><tr><th />{from > 0 && <th>Varv 1</th>}{KORT.map((k, i) => <th key={k} class={cx(live && from + i === v.ri && 'nu')}>{k}</th>)}<th>Totalt</th></tr></thead>
      <tbody>{[...v.pids].sort((a: string, b: string) => total(a) - total(b)).map((p: string) => <tr key={p}><th>{P(room, p).name}</th>{from > 0 && <td>{tot(before(p))}</td>}{KORT.map((_, i) => { const x = h.find((y: any) => y.ri === from + i); return <td key={i} class={cx(live && from + i === v.ri && 'nu')}>{x ? txt(x.gain[p]) : ''}</td>; })}<td class="tot">{tot(total(p))}</td></tr>)}</tbody>
    </table>
  );
}
const voters = (v: any, room: PhoneProps['room']) => v.pids.filter((p: string) => { const x = P(room, p); return x.on && !x.auto && !x.bot && !x.gone; });
const canEnd = (v: any) => v.kind === 'damer' && v.queens === 4 && (v.phase === 'play' || v.phase === 'trick');
const next = (v: any) => JULIA[(v.ri + 1) % 5];

export function JuliaPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [sel, setSel] = useState<string | null>(null), r = JULIA[v.no - 1];
  useEffect(() => setSel(null), [v.turn, v.phase]);
  if (v.phase === 'roundEnd') return <><h2 class="title">Efter runda {v.no}</h2><JuliaTable v={v} room={room} /><Say>Nästa runda: {next(v).name}. {next(v).sub}.</Say><Next send={send} label="Nästa runda" /></>;
  const led = v.trick[0]?.c[0], must = led && myTurn && v.legal[0]?.[0] === led;
  return (
    <>
      <div class="jround"><h2>{v.no}. {r.name}</h2><p>{r.sub}</p></div>
      <div class="facts"><span>I rundan <b>{txt(v.gain[me])}</b></span><span>{v.kind === 'sjuan' ? 'Kort kvar' : 'Stick'} <b>{v.kind === 'sjuan' ? v.counts[me] : v.sticks[me]}</b></span><span>Totalt <b>{tot(v.scores[me])}</b></span></div>
      {v.kind === 'sjuan' ? <Sju v={v} />
        : v.trick.length > 0 && <div class="hand small">{v.trick.map((t: any) => <div class="lab" key={t.pid}><Card c={t.c} size="sm" on={v.phase === 'trick' && v.trickWinner === t.pid} /><small>{P(room, t.pid).name}</small></div>)}</div>}
      {canEnd(v) && <div class="vote"><span>Alla damer är tagna. {Math.floor(voters(v, room).length / 2) + 1 > 1 && `${v.votes.length} av ${Math.floor(voters(v, room).length / 2) + 1} röster.`}</span><Btn kind="alarm" disabled={v.votes.includes(me)} onClick={() => send({ t: 'end' })}>{v.votes.includes(me) ? 'Du har röstat' : 'Avsluta rundan'}</Btn></div>}
      {myTurn && <Say>{must ? `Du måste lägga ${NAME[led]}.` : v.kind === 'sjuan' ? 'De upplysta korten går att lägga.' : led ? `Du har ingen ${NAME[led]}, lägg vilket kort du vill.` : 'Du börjar. Lägg vilket kort du vill.'}</Say>}
      <Hand id={room.code + room.game!.key + v.ri} kind="julia" cards={v.hand as string[]} keyOf={(c) => c} modes={[FARG, VALOR]} render={(c, fan) => { const ok = v.legal.includes(c); return <Card c={c} on={sel === c} can={myTurn && ok} dim={myTurn && !ok} onClick={ok ? () => (sel === c && !fan ? send({ t: 'play', c }) : setSel(sel === c ? null : c)) : undefined} />; }} />
      <Aside v={v} size="xs2" />
      {myTurn ? <Actions><Btn kind="main" disabled={!sel} onClick={() => send({ t: 'play', c: sel })}>{sel ? `Lägg ${cardName(sel)}` : 'Välj ett kort'}</Btn></Actions>
        : v.phase === 'trick' ? <Say>{v.last}</Say> : v.phase === 'pass' ? <Say>{v.turn === me ? 'Du kan inte lägga och får +1 poäng' : `${P(room, v.turn).name} kan inte lägga och får +1`}</Say> : <Turn room={room} id={v.turn} />}
    </>
  );
}
export function JuliaBoard({ v, room }: BoardProps) {
  const r = JULIA[v.no - 1];
  if (v.phase === 'roundEnd') return <div class="jend"><h3>Efter runda {v.no}, {r.name.toLowerCase()}</h3><JuliaTable v={v} room={room} /><Say>Nästa: {next(v).name}. {next(v).sub}.</Say></div>;
  if (v.kind === 'sjuan') return (
    <div class="jsju">
      <div><Sju v={v} /></div>
      <div class="jside">
      <Scores room={room} title="5. Sjuan" rows={v.pids.map((pid: string) => ({ pid, txt: tot(v.scores[pid] + v.gain[pid]), sub: `${v.counts[pid]} kort, ${txt(v.gain[pid])}`, hot: pid === v.turn }))} />
        <Say>{v.phase === 'pass' ? `${P(room, v.turn).name} kan inte lägga` : v.last ?? ''}</Say>
        <Aside v={v} size="sm" />
      </div>
    </div>
  );
  return (
    <>
      <Aside v={v} size="sm" />
      <Table pids={v.pids} room={room} active={v.phase === 'trick' ? [v.trickWinner] : [v.turn]}
        info={(p) => <>{txt(v.gain[p])} <u>{tot(v.scores[p])} p</u></>}
        near={(p) => { const t = v.trick.find((x: any) => x.pid === p); return t ? <Card c={t.c} size="lg" on={v.phase === 'trick' && v.trickWinner === p} /> : null; }}>
        <div class="jmid"><h3>{v.no}. {r.name}</h3><Say>{r.sub}</Say></div>
        <Say>{canEnd(v) ? `Alla damer är tagna. Rösta på mobilen för att avsluta rundan (${v.votes.length} av ${Math.floor(voters(v, room).length / 2) + 1}).` : v.last}</Say>
      </Table>
    </>
  );
}

// ---------- Sjuan ----------
export function SjuanPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const nyckel = `${v.phase}${v.turn}${v.counts[me]}`, [x, setX] = useState<{ k: string; c: string | null }>({ k: '', c: null }), sel = x.k === nyckel ? x.c : null, setSel = (c: string | null) => setX({ k: nyckel, c }), nm = (p: string) => P(room, p).name;
  if (v.phase === 'roundEnd') return <><h2 class="title">{v.last}</h2><Scores room={room} title={`Runda ${v.round} av ${v.rounds}, lägst leder`} rows={[...v.pids].sort((a: string, b: string) => v.scores[a] - v.scores[b]).map((pid: string) => ({ pid, txt: `${v.scores[pid]} p`, sub: v.gained[pid] ? `+${v.gained[pid]}` : 'Först ut', hot: !v.gained[pid] }))} /><Next send={send} label="Nästa runda" /></>;
  const ska = v.phase === 'skicka' && v.ger.includes(me) && !v.done.includes(me), lagg = v.phase === 'play' && myTurn;
  return (
    <>
      <div class="jround"><h2>{ska ? `Skicka ett kort till ${nm(v.turn)}` : lagg ? 'Din tur' : v.phase === 'pass' ? `${v.turn === me ? 'Du' : nm(v.turn)} måste passa` : v.phase === 'skicka' ? (v.turn === me ? 'Du får kort' : `${nm(v.turn)} får kort`) : `${nm(v.turn)} spelar`}</h2><p>{ska ? 'Välj något som är svårt att bli av med' : v.fick ? `Du fick ${v.fick.map(cardName).join(' och ')}` : lagg ? 'De upplysta korten går att lägga' : v.last ?? `Runda ${v.round} av ${v.rounds}`}</p></div>
      <Sju v={v} />
      <Hand id={room.code + room.game!.key + v.round} kind="julia" cards={v.hand as string[]} keyOf={(c) => c} modes={[FARG, VALOR]} render={(c, fan) => { const ok = ska || v.legal.includes(c); return <Card c={c} on={sel === c} can={lagg && ok} dim={lagg && !ok} onClick={ok ? () => (sel === c && !fan ? send({ t: ska ? 'skicka' : 'play', c }) : setSel(sel === c ? null : c)) : undefined} />; }} />
      {(ska || lagg) && <Actions><Btn kind="main" disabled={!sel} onClick={() => sel && send({ t: ska ? 'skicka' : 'play', c: sel })}>{sel ? `${ska ? 'Skicka' : 'Lägg'} ${cardName(sel)}` : 'Välj ett kort'}</Btn></Actions>}
    </>
  );
}
export function SjuanBoard({ v, room }: BoardProps) {
  const nm = (p: string) => P(room, p).name;
  return <div class="jsju"><div><Sju v={v} /></div><div class="jside"><Scores room={room} title={`Runda ${v.round} av ${v.rounds}`} rows={v.pids.map((pid: string) => ({ pid, txt: `${v.counts[pid]} kort`, sub: v.rounds > 1 ? `${v.scores[pid]} p` : '', hot: pid === v.turn }))} /><Say>{v.phase === 'pass' ? `${nm(v.turn)} kan inte lägga` : v.phase === 'skicka' ? (v.ger.length > 1 ? `Alla skickar ett kort till ${nm(v.turn)}` : `${nm(v.ger[0])} väljer ett kort till ${nm(v.turn)}`) : v.last ?? ''}</Say></div></div>;
}
