import { useEffect, useState } from 'preact/hooks';
import { C, K, KORT, cat, what } from '../../src/games/burken';
import { Hand } from '../hand';
import { Actions, BoardProps, Btn, Dot, P, PhoneProps, Say, Table, Turn, cx } from '../ui';
import { useLeft } from './fest';

const INK = '#21140D';
/** Egna bilder, ritade i 60 × 60. */
const ART: Record<K, any> = {
  bomb: <><path d="M10 22Q30 6 50 22V44Q30 60 10 44Z" fill="#F2B01E" /><path d="M10 28H50V38H10Z" fill="#D2321F" /><ellipse cx="30" cy="20" rx="20" ry="8" fill="#F7EBD0" /><path d="M42 16L50 5M47 19L58 13M36 12L38 2" stroke="#6BA368" stroke-width="4" /></>,
  defuse: <><path d="M20 6L28 6L30 26L25 55L17 55L20 30Z" fill="#E0A96A" /><path d="M40 6L32 6L30 26L35 55L43 55L40 30Z" fill="#C98A48" /><path d="M20 27H40" stroke="#7B6652" stroke-width="5" /></>,
  attack: <><path d="M6 24H34V12L55 30L34 48V36H6Z" fill="#E5531A" /></>,
  skip: <><path d="M12 6H40V54H12Z" fill="#5A3626" /><path d="M20 12L40 6V54L20 48Z" fill="#A9CDB4" /><circle cx="25" cy="31" r="2.5" fill={INK} /><path d="M44 30H57M51 23L58 30L51 37" stroke="#E5531A" stroke-width="4" fill="none" /></>,
  favor: <><path d="M36 38L36 56" stroke="#7B6652" stroke-width="0" /><ellipse cx="22" cy="18" rx="12" ry="14" fill="#C9CED0" /><path d="M29 28L52 54" stroke="#8E979A" stroke-width="7" /><ellipse cx="20" cy="17" rx="6" ry="8" fill="#F7EBD0" /></>,
  shuffle: <><path d="M8 28H52Q50 52 30 52T8 28Z" fill="#1F62A8" /><path d="M14 28Q22 20 30 28T46 28" fill="#A9CDB4" /><path d="M34 26L46 4" stroke="#C98A48" stroke-width="6" /></>,
  future: <><path d="M30 8Q34 26 44 36Q50 48 36 48Q30 54 24 48Q10 48 16 36Q26 26 30 8Z" fill="#EBBE99" /><circle cx="24" cy="42" r="3" fill={INK} /><circle cx="36" cy="42" r="3" fill={INK} /><path d="M50 28Q56 22 50 16T50 4" stroke="#6BA368" stroke-width="4" fill="none" /></>,
  nope: <><path d="M20 6H40L54 20V40L40 54H20L6 40V20Z" fill="#D2321F" /><path d="M17 30H43" stroke="#F7EBD0" stroke-width="8" /></>,
  k0: <><path d="M8 16Q30 4 52 16L48 48Q30 56 12 48Z" fill="#EBC98C" /><path d="M20 22L22 24M34 18L36 20M40 34L42 36M24 38L26 40M32 28L34 30M16 32L18 34" stroke="#9A6234" stroke-width="4" /></>,
  k1: <><ellipse cx="26" cy="34" rx="18" ry="13" fill="#D9B15A" transform="rotate(-20 26 34)" /><ellipse cx="42" cy="22" rx="11" ry="8" fill="#EBC25C" transform="rotate(-30 42 22)" /><circle cx="21" cy="33" r="2" fill="#7C4B25" /><circle cx="32" cy="36" r="2" fill="#7C4B25" /></>,
  k2: <><path d="M30 6Q34 16 46 22Q56 38 42 50Q30 56 18 50Q4 38 14 22Q26 16 30 6Z" fill="#8C2750" /><path d="M30 18Q14 34 26 50M30 18Q46 34 34 50" stroke="#F0B8CC" stroke-width="3" fill="none" /></>,
  k3: <><path d="M12 18H48L43 54H17Z" fill="#fff" /><path d="M14 30H46L45 42H15Z" fill="#1F62A8" /><path d="M9 12H51V20H9Z" fill="#A9CDB4" /></>,
  k4: <><path d="M16 8H44L33 32V48H42V54H18V48H27V32Z" fill="#fff" /><path d="M20 15H40L32 31H28Z" fill="#F2B01E" /></>,
};
const TON: Partial<Record<K, string>> = { bomb: '#2B1710', defuse: '#CFE0D3', nope: '#F3C9B8', attack: '#F9D9A0', skip: '#F9D9A0' };
export function Burk({ k, size = '', on, onClick }: { k: K; size?: string; on?: boolean; onClick?: () => void }) {
  const T: any = onClick ? 'button' : 'div';
  return <T class={cx('kk burk', size, k, on && 'on')} style={{ background: TON[k] ?? '#F7EBD0' }} onClick={onClick}><svg viewBox="0 0 60 60" aria-hidden="true" stroke-linejoin="round">{ART[k]}</svg><b lang="sv">{KORT[k].n}</b></T>;
}
const Bak = ({ size = '' }: { size?: string }) => <div class={cx('kk burk bak', size)}><svg viewBox="0 0 60 60" aria-hidden="true">{ART.bomb}</svg></div>;
const ORD: K[] = ['defuse', 'nope', 'attack', 'skip', 'future', 'shuffle', 'favor', 'k0', 'k1', 'k2', 'k3', 'k4', 'bomb'];
const SORT: [string, (c: C[]) => C[]] = ['Sort', (c) => [...c].sort((a, b) => ORD.indexOf(a.k) - ORD.indexOf(b.k))];
const lagt = (m: any) => (m.what === 'par' ? `två ${KORT[m.cards[0] as K].n.toLowerCase()}` : m.what === 'tre' ? `tre ${KORT[m.cards[0] as K].n.toLowerCase()}` : m.what === 'fem' ? 'fem olika kort' : KORT[m.cards[0] as K].n.replace('?', ''));
const PLATS = (n: number): [string, number][] => ([['Överst', 0], ['Som tvåa', 1], ['Som trea', 2], ['I mitten', Math.round(n / 2)], ['Längst ner', n]] as [string, number][]).filter(([, p], i, a) => p <= n && a.findIndex((x) => x[1] === p) === i);

export function BurkenPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [sel, setSel] = useState<number[]>([]), [to, setTo] = useState<string | null>(null), left = useLeft(v.phase === 'nope' ? v.ends : undefined);
  const hand = (v.hand ?? []) as C[], clear = () => { setSel([]); setTo(null); };
  useEffect(clear, [v.phase, v.turn, hand.length]);
  const dead = v.dead.includes(me), m = v.move, picked = hand.filter((c) => sel.includes(c.id)), w = picked.length ? what(picked.map((c) => c.k), v.combo) : null, aim = w === 'favor' || w === 'par' || w === 'tre';
  const play = (more = {}) => { send({ t: 'play', ids: sel, ...more }); clear(); }, mayPlay = v.phase === 'play' && myTurn, giving = v.phase === 'give' && m.to === me;
  const tap = (c: C) => (giving ? setSel([c.id]) : setSel(sel.includes(c.id) ? sel.filter((x) => x !== c.id) : [...sel, c.id]));
  if (dead) return <><Say big>Du fick burken och är ute.</Say>{v.last && <Say>{v.last}</Say>}<Say>{v.pids.length - v.dead.length} är kvar vid bordet.</Say></>;
  return (
    <>
      <div class="facts"><span>I leken <b>{v.deckLeft}</b></span><span>Burkar <b>{v.bombs}</b></span>{v.turn === me && v.turns > 1 && <span>Dina turer <b>{v.turns}</b></span>}</div>
      {v.phase === 'nope' ? <><div class="pastar"><Burk k={m.cards[0]} /><Say big>{m.by === me ? 'Du' : P(room, m.by).name} la {lagt(m)}{m.to ? ` mot ${m.to === me ? 'dig' : P(room, m.to).name}` : ''}{m.nopes % 2 ? '. Stoppat!' : ''}</Say></div>
        {hand.some((c) => c.k === 'nope') && m.by2 !== me ? <button class="buzzer stopp" onClick={() => send({ t: 'nope' })}>Stopp! ({left})</button> : <Say>{left} s att säga stopp</Say>}</>
        : v.phase === 'boom' ? <Say big>{v.last}</Say>
          : v.peek && myTurn ? <div class="opt"><span>Överst i leken, i ordning</span><div class="frad">{v.peek.map((k: K, i: number) => <Burk key={i} k={k} />)}</div></div>
            : v.drew ? <div class="pastar"><Burk k={v.drew.k} /><Say big>Du fick {KORT[v.drew.k as K].n.toLowerCase()}</Say></div> : v.last && <Say>{v.last}</Say>}
      {v.phase === 'insert' && myTurn ? <><h2 class="title">Klädnypan räddade dig</h2><Say>Var ska burken ligga? Ingen annan får veta.</Say><div class="valorer plats">{PLATS(v.deckLeft).map(([n, p]) => <button key={n} onClick={() => send({ t: 'insert', pos: p })}>{n}</button>)}<button onClick={() => send({ t: 'insert', pos: Math.floor(Math.random() * (v.deckLeft + 1)) })}>Slumpa</button></div></>
        : <Hand id={room.code + room.game!.key} kind="burken" cards={hand} keyOf={(c) => String(c.id)} modes={[SORT]} render={(c) => <Burk k={c.k} on={sel.includes(c.id)} onClick={mayPlay || giving ? () => tap(c) : undefined} />} />}
      {giving ? <Actions><Say>{P(room, m.by).name} vill smaka. Välj ett kort att ge bort.</Say><Btn kind="main" disabled={!sel.length} onClick={() => { send({ t: 'give', id: sel[0] }); clear(); }}>{sel.length ? `Ge ${KORT[picked[0]?.k]?.n.toLowerCase()}` : 'Välj ett kort'}</Btn></Actions>
        : mayPlay ? <Actions>
          {!sel.length ? <Btn kind="main" onClick={() => send({ t: 'draw' })}>Dra ett kort{v.turns > 1 ? ` (${v.turns} turer kvar)` : ' och avsluta'}</Btn>
            : !w ? <Say>{picked.length === 1 ? (cat(picked[0].k) ? 'Tillbehör läggs två eller tre lika.' : KORT[picked[0].k].t) : 'De korten går inte att lägga ihop.'}</Say>
              : <><Say>{w === 'par' ? 'Sno ett slumpat kort från:' : w === 'tre' ? (to ? 'Vilket kort vill du ha?' : 'Be om ett visst kort av:') : w === 'fem' ? 'Vilket kort vill du ta ur slänghögen?' : KORT[picked[0].k].t}</Say>
                {aim && !(w === 'tre' && to) && <div class="valj">{v.pids.filter((p: string) => p !== me && !v.dead.includes(p) && v.counts[p]).map((p: string) => <button key={p} onClick={() => (w === 'tre' ? setTo(p) : play({ to: p }))}><Dot p={P(room, p)} size={30} /><b>{P(room, p).name}</b><small>{v.counts[p]} kort</small></button>)}</div>}
                {((w === 'tre' && to) || w === 'fem') && <div class="platser">{(w === 'fem' ? (v.outKinds as K[]) : ORD).filter((k) => k !== 'bomb').map((k) => <button key={k} onClick={() => play({ to: to ?? undefined, want: k })}>{KORT[k].n}</button>)}</div>}
                {!aim && w !== 'fem' && <Btn kind="main" onClick={() => play()}>Lägg {KORT[picked[0].k].n.toLowerCase()}</Btn>}</>}
        </Actions> : v.phase === 'play' && <Turn room={room} id={v.turn} />}
    </>
  );
}
export function BurkenBoard({ v, room }: BoardProps) {
  const left = useLeft(v.phase === 'nope' ? v.ends : undefined), m = v.move;
  return (
    <Table pids={v.pids} room={room} active={[v.phase === 'give' ? m.to : v.turn]} info={(p) => (v.dead.includes(p) ? 'Ute' : <>{v.counts[p]} kort{p === v.turn && v.turns > 1 && <> <mark>{v.turns} turer</mark></>}</>)}>
      {v.phase === 'boom' || v.phase === 'insert' ? <><div class={cx('small', v.phase === 'boom' && 'skak')}><Burk k="bomb" size="xl" />{v.phase === 'insert' && <Burk k="defuse" size="xl" />}</div><Say big>{v.last}</Say></>
        : v.phase === 'nope' || v.phase === 'give' ? <><div class="small">{m.cards.map((k: K, i: number) => <Burk key={i} k={k} size="lg" />)}{v.phase === 'nope' && <div class="big">{left}</div>}</div><Say big>{P(room, m.by).name}: {lagt(m)}{m.to ? ` mot ${P(room, m.to).name}` : ''}</Say><Say>{m.nopes ? `${P(room, m.by2).name}: Stopp! ${m.nopes % 2 ? 'Det stoppas' : 'Det gäller igen'}` : v.phase === 'give' ? 'Väljer kort att ge bort' : 'Säger någon stopp?'}</Say></>
          : <><div class="small"><div class="lagt"><Bak size="lg" /><b>{v.deckLeft}</b></div>{v.top && <Burk k={v.top.k} size="lg" />}</div><Say big>{v.last ?? `${P(room, v.turn).name} börjar`}</Say>{v.bombs > 0 && <Say>{v.bombs} {v.bombs === 1 ? 'burk' : 'burkar'} bland {v.deckLeft} kort</Say>}</>}
    </Table>
  );
}
