import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { deckOf } from '../../src/decks';
import { FLEET, clash, randomFleet, shipCells } from '../../src/games/skepp';
import { Actions, BoardProps, Btn, Dial, Dot, Next, P, Mark, Person, PhoneProps, Say, Scores, Sea, Turn, cx } from '../ui';

// ---------- Fyra i rad ----------
function Grid({ v, room, onCol }: { v: any; room: any; onCol?: (c: number) => void }) {
  return (
    <div class="grid4">{[...Array(7)].map((_, x) => {
      const T: any = onCol ? 'button' : 'div';
      return <T class="col" key={x} aria-label={`Kolumn ${x + 1}`} onClick={onCol && (() => onCol(x))}>{[...Array(6)].map((_, y) => {
        const i = y * 7 + x, o = v.grid[i];
        return <span key={y} class={cx('hole4', v.line.includes(i) && 'win')}>{o && <i class={v.lastCell === i ? 'drop' : ''} style={{ background: P(room, o).color, '--from': `${-(y + 1) * 108}%` } as any} />}</span>;
      })}</T>;
    })}</div>
  );
}
export function FyraPhone({ v, room, send, myTurn }: PhoneProps) {
  return <><Say big>{v.phase === 'roundEnd' ? v.last : myTurn ? 'Din tur, tryck på en kolumn' : `${P(room, v.turn).name} spelar`}</Say><Grid v={v} room={room} onCol={myTurn ? (col) => send({ t: 'drop', col }) : undefined} />{v.phase === 'roundEnd' && <Next send={send} label="Nästa omgång" />}</>;
}
const Mates = ({ v, room, pid }: any) => v.teams ? <small class="mlist">{v.teams.find((t: string[]) => t[0] === pid).map((p: string) => P(room, p).name.replace(/^Lag /, '')).join(', ')}</small> : null;
const Vs = ({ room, pid, on, children }: any) => <div class={cx('vs', on && 'active')}><Dot p={P(room, pid)} size={72} /><b>{P(room, pid).name}</b>{children}</div>;
export function FyraBoard({ v, room }: BoardProps) {
  const [a, b] = v.pids;
  return <div class="duel"><Vs room={room} pid={a} on={v.turn === a}><span>{v.wins[a]} av {v.need}</span><Mates v={v} room={room} pid={a} /></Vs><Grid v={v} room={room} /><Vs room={room} pid={b} on={v.turn === b}><span>{v.wins[b]} av {v.need}</span><Mates v={v} room={room} pid={b} /></Vs></div>;
}

// ---------- Sänka skepp ----------
export function SkeppPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [fleet, setFleet] = useState(() => randomFleet(Math.random)), [sel, setSel] = useState<number | null>(null), [aim, setAim] = useState<number | null>(null), [msg, setMsg] = useState('');
  useEffect(() => setAim(null), [v.turn, v.lastShot?.cell]);
  const foe = v.pids.find((p: string) => p !== me);
  if (v.phase === 'place') {
    if (v.ready[me]) return <><Say big>Klart! Väntar på {P(room, foe).name}.</Say><Sea ships={v.sea[me].ships} shots={[]} /></>;
    const put = (i: number, cell: number, vert: boolean) => {
      const sh = shipCells(cell, FLEET[i], vert);
      if (!sh) return setMsg('Skeppet får inte plats där');
      if (fleet.some((f, k) => k !== i && clash(f, sh))) return setMsg('Skeppen får inte nudda varandra');
      setMsg(''); setFleet(fleet.map((f, k) => (k === i ? sh : f)));
    };
    const isV = (i: number) => fleet[i][1] - fleet[i][0] === 10;
    const tap = (c: number) => { const i = fleet.findIndex((f) => f.includes(c)); if (i >= 0) { setSel(i); setMsg(''); } else if (sel !== null) put(sel, c, isV(sel)); };
    return (
      <>
        <Say big>Göm dina skepp</Say><Say>{msg || (sel === null ? 'Tryck på ett skepp för att flytta det.' : 'Tryck på en ruta för att flytta skeppet dit.')}</Say>
        <Sea ships={fleet} shots={[]} onCell={tap} sel={sel === null ? undefined : fleet[sel][0]} />
        <Actions><div class="row3"><Btn onClick={() => { setFleet(randomFleet(Math.random)); setSel(null); setMsg(''); }}>Slumpa</Btn><Btn disabled={sel === null} onClick={() => put(sel!, fleet[sel!][0], !isV(sel!))}>Vrid</Btn></div><Btn kind="main" onClick={() => send({ t: 'place', fleet })}>Klar</Btn></Actions>
      </>
    );
  }
  const enemy = v.sea[foe], shot = enemy.shots.map((x: any) => x.c);
  return (
    <>
      <Say big>{myTurn ? 'Var skjuter du?' : `${P(room, v.turn).name} siktar`}</Say>
      {v.last && <Say>{v.last}</Say>}
      {myTurn ? <Sea ships={enemy.ships} shots={enemy.shots} last={v.lastShot?.on === foe ? v.lastShot.cell : undefined} sel={aim ?? undefined} onCell={(c) => !shot.includes(c) && setAim(c)} />
        : <Sea ships={v.sea[me].ships} shots={v.sea[me].shots} last={v.lastShot?.on === me ? v.lastShot.cell : undefined} />}
      {myTurn ? <Actions><Btn kind="main" disabled={aim === null} onClick={() => send({ t: 'shoot', cell: aim })}>{aim === null ? 'Välj en ruta' : `Skjut på ${'ABCDEFGHIJ'[(aim / 10) | 0]}${(aim % 10) + 1}`}</Btn></Actions> : <Say>Det här är ditt eget hav.</Say>}
    </>
  );
}
export function SkeppBoard({ v, room }: BoardProps) {
  return (
    <div class="duel seas">{v.pids.map((p: string) => {
      const foe = v.pids.find((x: string) => x !== p);
      return (
        <div class={cx('half', v.phase === 'play' && v.turn === foe && 'target')} key={p}>
          <h3><Dot p={P(room, p)} size={30} /> {P(room, p).name} <Mates v={v} room={room} pid={p} /></h3>
          <Sea ships={v.sea[p].ships} shots={v.sea[p].shots} last={v.lastShot?.on === p ? v.lastShot.cell : undefined} />
          <div class="fleet">{v.phase === 'place' ? (v.ready[p] ? 'Flottan är gömd' : 'Gömmer flottan') : v.sea[p].sunk.map((s: any, i: number) => <span key={i} class={s.sunk ? 'sunk' : ''} style={{ width: `${s.len * 18}px` }} />)}</div>
        </div>);
    })}</div>
  );
}

// ---------- Vem där? ----------
export function VemPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const deck = deckOf(v.deck), FACES = deck.people, QUESTIONS = deck.questions;
  const [mode, setMode] = useState<'flip' | 'ask' | 'guess'>('flip'), [g, setG] = useState<number | null>(null);
  useEffect(() => { setMode('flip'); setG(null); }, [v.turn, v.phase]);
  const foe = v.pids.find((p: string) => p !== me), down: number[] = v.down[me] ?? [];
  const last = [...v.log].reverse().find((l: any) => l.pid === me && l.q && l.yes !== null);
  const auto = useMemo(() => { if (!last) return []; const q = QUESTIONS.find((x) => x.id === last.q)!; return FACES.map((_, i) => i).filter((i) => q.test(FACES[i]) !== last.yes && !down.includes(i)); }, [v]);
  const asked = v.log.filter((l: any) => l.pid === me).map((l: any) => l.q);
  if (v.phase === 'roundEnd') return <><Say big>{v.last}</Say><Next send={send} label="Nästa omgång" /></>;
  return (
    <>
      <div class="secret"><Person deck={deck} i={v.secret[me]} /><div><small>Din hemliga person</small><Say>{v.phase === 'answer' && myTurn ? `${P(room, foe).name} frågar dig högt. Vad är svaret?` : myTurn ? 'Din tur: fråga eller gissa' : v.phase === 'answer' ? `Väntar på svar från ${P(room, foe).name}` : `${P(room, foe).name} funderar`}</Say></div></div>
      {last && <div class="qa"><span>{last.text}</span><b>{last.yes ? 'Ja' : 'Nej'}</b></div>}
      {mode === 'ask' ? (
        <div class="qs">{QUESTIONS.map((q) => <button key={q.id} disabled={asked.includes(q.id)} onClick={() => { send({ t: 'ask', q: q.id }); setMode('flip'); }}>{q.icon && <Mark id={q.icon} />}{q.text}</button>)}{!P(room, foe).auto && <button class="own" onClick={() => { send({ t: 'ask', q: null }); setMode('flip'); }}>Jag frågar något eget högt</button>}</div>
      ) : <div class={cx("people", deck.id !== "klassiska" && "long")}>{FACES.map((_, i) => <Person key={i} deck={deck} i={i} down={down.includes(i)} on={g === i} onClick={() => (mode === 'guess' ? setG(i) : send({ t: 'flip', ids: [i] }))} />)}</div>}
      {v.phase === 'answer' && myTurn ? <Actions><div class="row3"><Btn onClick={() => send({ t: 'answer', yes: false })}>Nej</Btn><Btn kind="main" onClick={() => send({ t: 'answer', yes: true })}>Ja</Btn></div></Actions> : (
        <Actions>
          {mode === 'flip' && auto.length > 0 && <Btn kind="done" onClick={() => send({ t: 'flip', ids: auto, down: true })}>Fäll {auto.length} som inte stämmer</Btn>}
          {myTurn && (mode === 'flip' ? <div class="row3"><Btn onClick={() => setMode('guess')}>Gissa</Btn><Btn kind="main" onClick={() => setMode('ask')}>Ställ en fråga</Btn></div>
            : <div class="row3"><Btn kind="quiet" onClick={() => setMode('flip')}>Tillbaka</Btn>{mode === 'guess' && <Btn kind="main" disabled={g === null} onClick={() => send({ t: 'guess', i: g })}>{g === null ? 'Välj en person' : `Det är ${FACES[g].name}`}</Btn>}</div>)}
        </Actions>
      )}
    </>
  );
}
export function VemBoard({ v, room }: BoardProps) {
  const show = v.phase === 'roundEnd' || v.phase === 'over', deck = deckOf(v.deck), FACES = deck.people;
  return (
    <div class="vemb">
      <div class={cx("people", deck.id !== "klassiska" && "long")}>{FACES.map((_, i) => <Person key={i} deck={deck} i={i} />)}</div>
      <div class="log">{v.deck !== "klassiska" && <h3>{deck.name}</h3>}
        {v.pids.map((p: string) => <div class={cx('vsrow', room.game!.waiting.includes(p) && 'active')} key={p}><Dot p={P(room, p)} size={36} /><b>{P(room, p).name}<Mates v={v} room={room} pid={p} /></b><span>{show ? FACES[v.secret[p]].name : `${v.left[p]} kvar`}</span></div>)}
        <div class="lines">{v.log.slice(-6).map((l: any, i: number) => <p key={v.log.length + i}><Dot p={P(room, l.pid)} size={22} /><span>{l.text}</span><b>{l.yes === null ? '…' : l.yes ? 'Ja' : 'Nej'}</b></p>)}{!v.log.length && <Say>Frågorna och svaren hamnar här.</Say>}</div>
      </div>
    </div>
  );
}

// ---------- Wavelength ----------
export function VagPhone({ v, room, me, send }: PhoneProps) {
  const [clue, setClue] = useState(''), [val, setVal] = useState(50), t = useRef(0), pend = useRef<any>(null);
  useEffect(() => { setClue(''); setVal(50); clearTimeout(pend.current); }, [v.ti, v.card]);
  const [l, r] = v.spectrum, name = (p: string) => P(room, p).name;
  const push = (x: number) => { setVal(x); clearTimeout(pend.current); const go = () => { t.current = Date.now(); send({ t: 'dial', v: x }); }; if (Date.now() - t.current > 120) go(); else pend.current = setTimeout(go, 130); };
  if (v.phase === 'reveal') return <><Dial left={l} right={r} bands={v.bands} target={v.target} needles={v.teams ? [{ v: v.teamDial, color: '#F7EBD0' }] : Object.entries(v.dials).map(([p, x]) => ({ v: x as number, color: P(room, p).color, name: name(p) }))} /><Say big>{v.teams ? v.last : `Du får ${v.gained[me] ?? 0} poäng`}</Say><Next send={send} label="Nästa runda" /></>;
  if (v.phase === 'clue') return me === v.psychic ? (
    <>
      <Say>Du ger ledtråden. Bara du ser målet.</Say>
      <Dial left={l} right={r} bands={v.bands} target={v.target} needles={[]} />
      <Actions>
        <input class="text" value={clue} maxLength={60} placeholder="Din ledtråd" onInput={(e) => setClue((e.target as HTMLInputElement).value)} />
        <div class="row3">{!v.swapped && <Btn kind="quiet" onClick={() => send({ t: 'swap' })}>Byt kort</Btn>}<Btn kind="main" onClick={() => send({ t: 'clue', text: clue })}>{clue.trim() ? 'Visa ledtråden' : 'Jag säger den högt'}</Btn></div>
      </Actions>
    </>
  ) : <><Dial left={l} right={r} bands={v.bands} target={null} needles={[]} /><Say big>{name(v.psychic)} funderar på en ledtråd</Say></>;
  const mine = v.guessers.includes(me), head = <Say big>{v.clue ? `”${v.clue}”` : `Lyssna på ${name(v.psychic)}`}</Say>;
  if (v.phase === 'counter') return <>{head}<Dial left={l} right={r} bands={v.bands} target={null} needles={[{ v: v.teamDial, color: '#F0B437' }]} />{v.team === 1 - v.activeTeam ? <Actions><Say>Ligger målet till vänster eller höger om visaren?</Say><div class="row3"><Btn onClick={() => send({ t: 'counter', side: 'L' })}>Vänster</Btn><Btn onClick={() => send({ t: 'counter', side: 'R' })}>Höger</Btn></div></Actions> : <Say>Motståndarna gissar vänster eller höger</Say>}</>;
  const locked = v.locked[me], shown = v.teams ? v.teamDial : locked ? v.dials[me] : val;
  return (
    <>{head}
      {mine ? <Dial left={l} right={r} bands={v.bands} target={null} needles={[{ v: v.teams ? (Date.now() - t.current < 600 ? val : shown) : shown, color: P(room, me).color }]} onChange={locked ? undefined : push} /> : <Dial left={l} right={r} bands={v.bands} target={v.target} needles={v.teams ? [{ v: v.teamDial, color: '#F0B437' }] : []} />}
      {mine && !locked ? <Actions><Say>{v.teams ? 'Laget delar på visaren. Dra den och kom överens.' : 'Dra visaren dit du tror att målet är.'}</Say><Btn kind="main" onClick={() => { clearTimeout(pend.current); if (!v.teams) send({ t: 'dial', v: val }); send({ t: 'lock' }); }}>Lås svaret</Btn></Actions> : <Say>{me === v.psychic ? 'Håll masken!' : locked ? 'Låst! Väntar på de andra.' : 'Det andra laget gissar'}</Say>}
    </>
  );
}
export function VagBoard({ v, room }: BoardProps) {
  const [l, r] = v.spectrum, rev = v.phase === 'reveal';
  const rows = v.teams ? v.teams.map((t: string[], i: number) => ({ i, t })) : null;
  return (
    <div class="vagb">
      <div>
        <Say big>{v.clue ? `”${v.clue}”` : v.phase === 'clue' ? `${P(room, v.psychic).name} funderar på en ledtråd` : `Lyssna på ${P(room, v.psychic).name}`}</Say>
        <Dial left={l} right={r} bands={v.bands} target={v.target} needles={v.teams ? (v.phase === 'clue' ? [] : [{ v: v.teamDial, color: '#F0B437' }]) : Object.entries(v.dials).map(([p, x]) => ({ v: x as number, color: P(room, p).color, name: P(room, p).name }))} />
      </div>
      {rows ? <div class="scores">{rows.map(({ i, t }: any) => <div class={cx('team', v.activeTeam === i && 'hot')} key={i}><b>Lag {i + 1}</b><em>{v.teamScores[i]} av 10</em><span>{t.map((p: string) => P(room, p).name).join(', ')}</span></div>)}{v.last && <Say>{v.last}</Say>}</div>
        : <Scores room={room} title={v.last} rows={[...v.pids].sort((a: string, b: string) => v.scores[b] - v.scores[a]).map((pid: string) => ({ pid, txt: v.scores[pid], hot: v.locked[pid] || pid === v.psychic, sub: rev ? `+${v.gained[pid] ?? 0}` : pid === v.psychic ? 'Ledtråd' : v.locked[pid] ? 'Låst' : '' }))} />}
    </div>
  );
}
