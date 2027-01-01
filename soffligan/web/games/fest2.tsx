import { useEffect, useState } from 'preact/hooks';
import { ROLL, Roll } from '../../src/games/maffia';
import { Actions, BoardProps, Btn, Dot, Next, P, PhoneProps, Say, Scores, cx, plural } from '../ui';
import { Klara, Valj, mmss, scores, useLeft } from './fest';

const tal = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const Klocka = ({ left }: { left: number }) => <b class={cx('klocka', left <= 5 && 'snart')}>{left}</b>;
const Fraga = ({ small, text, left }: { small: string; text: string; left?: number }) => <div class="nfraga"><div><small>{small}</small><h2 class={cx(text.length > 30 && 'lang')}>{text}</h2></div>{left !== undefined && <Klocka left={left} />}</div>;

// ---------- Gissa siffran ----------
export function SiffranPhone({ v, room, me, send }: PhoneProps) {
  const [t, setT] = useState(''), [sel, setSel] = useState<number | null>(null), left = useLeft(v.phase === 'reveal' ? undefined : v.ends), n = t ? Number(t) : null; useEffect(() => { setT(''); setSel(null); }, [v.round]);
  const head = <Fraga small={`Fråga ${v.round} av ${v.rounds}`} text={v.ask} left={v.phase === 'reveal' ? undefined : left} />;
  if (v.phase === 'guess') return <>{head}{v.mine !== null ? <><Say big>Du gissade {tal(v.mine)} {v.unit}</Say><Klara room={room} pids={v.pids} done={v.done} label="har gissat" /></> : <form class="skriv" onSubmit={(e) => { e.preventDefault(); if (n !== null) send({ t: 'num', n }); }}><input class="talruta" inputMode="numeric" autocomplete="off" aria-label="Din gissning" placeholder="0" value={t && tal(Number(t))} onInput={(e) => { const x = (e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 12); setT(x); (e.target as HTMLInputElement).value = x && tal(Number(x)); }} />{v.unit && <Say>{v.unit}</Say>}<Actions><Btn kind="main" disabled={n === null} onClick={() => n !== null && send({ t: 'num', n })}>{n === null ? 'Skriv ett tal' : `Gissa ${tal(n)}`}</Btn></Actions></form>}</>;
  if (v.phase === 'bet') return <>{head}<Say>{v.myBet === null ? 'Vilken gissning är närmast? Satsa på en.' : `Du satsade på ${tal(v.myBet)}.`}</Say><div class="svar">{v.opts.map((o: number) => <button key={o} disabled={v.myBet !== null} class={cx((v.myBet ?? sel) === o && 'on')} onClick={() => setSel(o)}><span>{tal(o)} {v.unit}{o === v.mine && <small>Din gissning</small>}</span></button>)}</div>{v.myBet === null ? <Actions><Btn kind="main" disabled={sel === null} onClick={() => send({ t: 'bet', n: sel })}>{sel === null ? 'Välj en gissning' : `Satsa på ${tal(sel)}`}</Btn></Actions> : <Klara room={room} pids={v.pids} done={v.done} label="har satsat" />}</>;
  return <>{head}<div class="jround"><p>Rätt svar</p><h2>{tal(v.answer)} {v.unit}</h2></div><Say>{me in v.nums ? `Du gissade ${tal(v.nums[me])}${v.nums[me] === v.answer ? ', exakt rätt!' : `, ${tal(Math.abs(v.nums[me] - v.answer))} för ${v.nums[me] > v.answer ? 'mycket' : 'lite'}.`}` : 'Du gissade inte.'}</Say><Scores room={room} rows={scores(v)} title={`Fråga ${v.round} av ${v.rounds}`} /><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Nästa fråga'} /></>;
}
export function SiffranBoard({ v, room }: BoardProps) {
  const left = useLeft(v.phase === 'reveal' ? undefined : v.ends), open = v.phase === 'reveal' || v.phase === 'over';
  if (v.phase === 'guess') return <div class="fmid"><Say>Fråga {v.round} av {v.rounds}. Närmast vinner.</Say><h1 class="long">{v.ask}</h1><div class="nrad"><Klocka left={left} /><Klara room={room} pids={v.pids} done={v.done} label="har gissat" /></div></div>;
  const who = (src: any, o: number) => v.pids.filter((p: string) => src[p] === o), ring = open ? Math.min(...v.opts.map((o: number) => Math.abs(o - v.answer))) : null;
  return (
    <div class="siff"><Say>{v.ask}</Say>{open ? <h1>{tal(v.answer)} <small>{v.unit}</small></h1> : <h2>Vilken gissning är närmast?</h2>}
      <div class={cx('siffkort', v.opts.length > 8 && 'tat')}>{v.opts.map((o: number) => <div key={o} class={cx(open && Math.abs(o - v.answer) === ring && 'ratt')}><strong>{tal(o)}</strong>{open && <><span>{who(v.nums, o).map((p: string) => <Dot key={p} p={P(room, p)} size={34} />)}</span>{who(v.bet, o).length > 0 && <em>Satsade: {who(v.bet, o).map((p: string) => <Dot key={p} p={P(room, p)} size={22} />)}</em>}</>}</div>)}</div>
      {open ? <Say big>{v.last}</Say> : <div class="nrad"><Klocka left={left} /><Klara room={room} pids={v.pids} done={v.done} label="har satsat" /></div>}
    </div>
  );
}

// ---------- Vem av oss? ----------
export function AvossPhone({ v, room, me, send }: PhoneProps) {
  const [sel, setSel] = useState<string | null>(null); useEffect(() => setSel(null), [v.round]); const head = <Fraga small="Vem av oss" text={`${v.ask}?`} />;
  if (v.phase === 'vote') return <>{head}{v.mine ? <><Say big>Du röstade på {v.mine === me ? 'dig själv' : P(room, v.mine).name}</Say><Klara room={room} pids={v.pids} done={v.done} label="har röstat" /></> : <><Valj room={room} ids={v.pids} sel={sel} set={setSel} /><Actions><Btn kind="main" disabled={!sel} onClick={() => send({ t: 'vote', p: sel })}>{!sel ? 'Välj en person' : sel === me ? 'Rösta på dig själv' : `Rösta på ${P(room, sel).name}`}</Btn></Actions></>}</>;
  return <>{head}<Say big>{v.last}</Say><Say>{v.count[me] ? `Du fick ${plural(v.count[me], 'röst', 'röster')}.` : 'Du fick inga röster.'}{v.gained[me] ? ' Du röstade som de flesta, 1 poäng.' : ''}</Say><Scores room={room} rows={scores(v)} title={`Fråga ${v.round} av ${v.rounds}`} /><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Nästa fråga'} /></>;
}
export function AvossBoard({ v, room }: BoardProps) {
  if (v.phase === 'vote') return <div class="fmid"><Say>Vem av oss</Say><h1 class="long">{v.ask}?</h1><Klara room={room} pids={v.pids} done={v.done} label="har röstat" /></div>;
  const r = v.pids.filter((p: string) => v.count[p]).sort((a: string, b: string) => v.count[b] - v.count[a]), max = Math.max(1, ...r.map((p: string) => v.count[p]));
  return <div class="avoss"><div><Say>Vem av oss {v.ask}?</Say><h1 class={cx((v.last ?? '').length > 26 && 'long')}>{v.last}</h1></div><div class={cx('staplar', r.length > 6 && 'tat')}>{r.map((p: string) => <div key={p} class={cx(v.top.includes(p) && 'ratt')}><b>{P(room, p).name}</b><span><i style={{ width: `${(v.count[p] / max) * 100}%`, background: P(room, p).color }}>{v.count[p]}</i></span>{v.votes && <em>{v.pids.filter((x: string) => v.votes[x] === p).map((x: string) => <Dot key={x} p={P(room, x)} size={28} />)}</em>}</div>)}</div></div>;
}

// ---------- Tidslinjen ----------
export function TidPhone({ v, room, me, send }: PhoneProps) {
  const [at, setAt] = useState<number | null>(null), left = useLeft(v.phase === 'place' ? v.ends : undefined), row = v.row as { e: string; y: number }[]; useEffect(() => setAt(null), [v.round]);
  const val = v.mine ?? at, ratt = v.right.includes(me), lucka = (i: number) => (val === i ? <div class="tkort ny" key={`n${i}`}><b>?</b><span>{v.event}</span></div> : v.mine === null && <button class="lucka" key={`l${i}`} onClick={() => setAt(i)}>{i === 0 ? `Före ${row[0].y}` : i === row.length ? `Efter ${row[i - 1].y}` : row[i - 1].y === row[i].y ? `Samma år, ${row[i].y}` : `Mellan ${row[i - 1].y} och ${row[i].y}`}</button>);
  if (v.phase === 'place') return <><Fraga small={v.mine === null ? 'När hände det?' : 'Väntar på de andra'} text={v.event} left={left} />{v.mine !== null && <Klara room={room} pids={v.pids} done={v.done} label="har valt" />}<div class="tlinje">{lucka(0)}{row.map((k, i) => [<div class="tkort" key={k.e}><b>{k.y}</b><span>{k.e}</span></div>, lucka(i + 1)])}</div>{v.mine === null && <Actions><Btn kind="main" disabled={at === null} onClick={() => send({ t: 'put', at })}>{at === null ? 'Välj var den ska ligga' : 'Lägg den här'}</Btn></Actions>}</>;
  return <><Fraga small={ratt ? 'Rätt! Kortet är ditt' : v.mine === null ? 'Du hann inte' : 'Fel plats'} text={`${v.event}, ${v.year}`} /><Say>Du har {row.length} av {v.goal} kort.</Say><div class="tlinje">{row.map((k) => <div class={cx('tkort', ratt && k.e === v.event && 'ny')} key={k.e}><b>{k.y}</b><span>{k.e}</span></div>)}</div><Next send={send} label={Object.values<number>(v.counts).some((n) => n >= v.goal) ? 'Visa resultatet' : 'Nästa händelse'} /></>;
}
export function TidBoard({ v, room }: BoardProps) {
  const left = useLeft(v.phase === 'place' ? v.ends : undefined), open = v.phase !== 'place', r = [...v.pids].sort((a: string, b: string) => v.counts[b] - v.counts[a]);
  return <div class="tidb"><div class="fmid"><Say>{open ? v.last : 'Var hamnar den på din tidslinje?'}</Say>{open && <h1>{v.year}</h1>}<h1 class={cx('long', open && 'mini')}>{v.event}</h1>{!open && <div class="nrad"><Klocka left={left} /><Klara room={room} pids={v.pids} done={v.done} label="har valt" /></div>}</div>
    <Scores room={room} rows={r.map((pid: string) => ({ pid, txt: `${v.counts[pid]}`, sub: open ? (v.right.includes(pid) ? 'Rätt' : 'Fel') : '', hot: open && v.right.includes(pid) }))} title={`Först till ${v.goal} kort`} /></div>;
}

// ---------- Maffia ----------
const Roller = ({ v }: { v: any }) => <Say>{plural(v.count, 'maffia', 'maffia')} i byn{v.kinds.includes('polis') ? ', en polis' : ''}{v.kinds.includes('lakare') ? ', en läkare' : ''}.</Say>;
export function MaffiaPhone({ v, room, me, send }: PhoneProps) {
  const [dolt, setDolt] = useState(true), [sel, setSel] = useState<string | null>(null), dead = v.dead.includes(me), left = useLeft(v.phase === 'dag' || v.phase === 'rost' ? v.ends : undefined), r = v.role as Roll; useEffect(() => { setSel(null); setDolt(true); }, [v.phase, v.night]);
  const L = v.pids.filter((p: string) => !v.dead.includes(p)), nm = (p: string) => P(room, p).name, mates = (v.mates ?? []).filter((p: string) => p !== me);
  // Alla kort ser likadana ut, så att färgen inte avslöjar rollen för den som sitter bredvid.
  const kort = <button class="hemlig" onClick={() => setDolt(!dolt)}>{dolt ? <><b>Din roll</b><small>Tryck för att visa. Håll mobilen för dig själv.</small></> : <><b>{ROLL[r].n}</b><small>{ROLL[r].t}</small>{mates.length > 0 && <small>Med dig i maffian: {mates.map(nm).join(', ')}</small>}{v.clues?.map((c: any) => <small key={c.p}>{nm(c.p)}: {c.bad ? 'maffia' : 'inte maffia'}</small>)}<small>Tryck för att dölja</small></>}</button>;
  if (dead && v.phase !== 'over') return <><h2 class="title">Du är utslagen</h2><Say>Säg inget om vad du vet. Följ resten på TV:n.</Say>{v.last && <Say>{v.last}</Say>}{(v.phase === 'morgon' || v.phase === 'dom') && <Next send={send} />}</>;
  if (v.phase === 'roll') return <><h2 class="title">Din hemliga roll</h2>{kort}<Roller v={v} />{v.ready.includes(me) ? <Klara room={room} pids={v.pids} done={v.ready} label="är redo" /> : <Actions><Btn kind="main" onClick={() => send({ t: 'redo' })}>Jag vet min roll</Btn></Actions>}</>;
  if (v.phase === 'natt') {
    const ids = L.filter((p: string) => (r === 'lakare' ? p !== v.avoid : p !== me) && !(r === 'maffia' && v.mates.includes(p))), q = r === 'maffia' ? 'Vem ska bort i natt?' : r === 'polis' ? 'Vem ska undersökas?' : r === 'lakare' ? 'Vem ska skyddas?' : 'Vem misstänker du?', klar = v.pick && r !== 'maffia';
    return <><h2 class="title">Natt {v.night}</h2><Say big>{klar ? `Du valde ${v.pick === me ? 'dig själv' : nm(v.pick)}` : q}</Say>{klar ? <Say>{v.valt} av {L.length} har valt</Say> : <><Valj room={room} ids={ids} sel={sel ?? v.pick} set={setSel} />{mates.some((p: string) => v.matePicks?.[p]) && <Say>{mates.filter((p: string) => v.matePicks[p]).map((p: string) => `${nm(p)} valde ${nm(v.matePicks[p])}`).join('. ')}.</Say>}<Actions><Btn kind="main" disabled={!sel || sel === v.pick} onClick={() => send({ t: 'pick', p: sel })}>{sel && sel !== v.pick ? `Välj ${sel === me ? 'dig själv' : nm(sel)}` : v.pick ? 'Väntar på de andra' : 'Välj en person'}</Btn></Actions></>}</>;
  }
  if (v.phase === 'morgon') return <><h2 class="title">Morgon</h2><Say big>{v.last}</Say>{kort}<Next send={send} label="Börja dagen" /></>;
  if (v.phase === 'dag') return <><h2 class="title">Vem är skyldig?</h2><Say big>{mmss(left)} kvar att diskutera</Say>{kort}<Say>{L.length} är kvar. {v.ready.length} av {Math.floor(L.length / 2) + 1} vill rösta nu.</Say><Actions><Btn disabled={v.ready.includes(me)} onClick={() => send({ t: 'redo' })}>{v.ready.includes(me) ? 'Du är redo att rösta' : 'Rösta nu'}</Btn></Actions></>;
  if (v.phase === 'rost') return <><h2 class="title">Vem ska ut?</h2>{v.vote ? <><Say big>{v.vote === 'ingen' ? 'Du röstade på ingen' : `Du röstade på ${nm(v.vote)}`}</Say><Klara room={room} pids={L} done={v.done} label="har röstat" /></> : <><Say>{left} sekunder kvar</Say><Valj room={room} ids={L.filter((p: string) => p !== me)} sel={sel} set={setSel} /><Actions><div class="row3"><Btn kind="quiet" onClick={() => send({ t: 'vote', p: 'ingen' })}>Ingen</Btn><Btn kind="main" disabled={!sel} onClick={() => send({ t: 'vote', p: sel })}>{sel ? `Rösta på ${nm(sel)}` : 'Välj en person'}</Btn></div></Actions></>}</>;
  return <><h2 class="title">Byn har talat</h2><Say big>{v.last}</Say>{v.phase === 'dom' && <Next send={send} />}</>;
}
const Sol = ({ natt }: { natt?: boolean }) => <svg class="himmel" viewBox="0 0 120 120" aria-hidden="true">{natt ? <path d="M78 16A46 46 0 1 0 104 82A38 38 0 0 1 78 16Z" fill="#F7EBD0" /> : <><circle cx="60" cy="60" r="27" fill="#F2B01E" />{Array.from({ length: 8 }, (_, i) => <path key={i} d="M60 8V22" stroke="#F2B01E" stroke-width="8" stroke-linecap="round" transform={`rotate(${i * 45} 60 60)`} />)}</>}</svg>;
export function MaffiaBoard({ v, room }: BoardProps) {
  const left = useLeft(v.phase === 'dag' || v.phase === 'rost' ? v.ends : undefined), L = v.pids.filter((p: string) => !v.dead.includes(p)), natt = v.phase === 'natt', n = (p: string) => v.pids.filter((x: string) => v.votes?.[x] === p).length;
  const by = <div class={cx('by', v.pids.length > 10 && 'tat')}>{v.pids.map((p: string) => <span key={p} class={cx(v.dead.includes(p) && 'ute', v.fell === p && (v.phase === 'morgon' || v.phase === 'dom') && 'nu')}><Dot p={P(room, p)} size={v.pids.length > 10 ? 40 : 54} /><b>{P(room, p).name}</b><small>{v.known[p] ? ROLL[v.known[p] as Roll].n : v.dead.includes(p) ? 'Utslagen' : v.phase === 'dom' && n(p) ? plural(n(p), 'röst', 'röster') : ' '}</small></span>)}</div>;
  const rub = v.phase === 'roll' ? 'Kolla din roll på mobilen' : natt ? 'Byn sover' : v.phase === 'dag' ? mmss(left) : v.phase === 'rost' ? 'Rösta på mobilen' : v.last;
  return <div class={cx('maff', natt && 'natt')}><div class="mtop"><Sol natt={natt || v.phase === 'roll'} /><div><Say>{v.phase === 'roll' ? 'Visa den inte för någon' : natt ? `Natt ${v.night}. Alla gör ett val på mobilen.` : v.phase === 'morgon' ? `Morgonen efter natt ${v.night}` : v.phase === 'dag' ? 'Vem är skyldig? Diskutera.' : v.phase === 'rost' ? `${left} sekunder kvar` : 'Byn har talat'}</Say><h1 class={cx((rub ?? '').length > 30 && 'long')}>{rub}</h1>{v.phase === 'roll' && <Roller v={v} />}</div></div>{by}{natt && <Say big>{v.valt} av {L.length} har valt</Say>}{(v.phase === 'roll' || v.phase === 'rost') && <Klara room={room} pids={v.phase === 'roll' ? v.pids : L} done={v.done} label={v.phase === 'rost' ? 'har röstat' : 'är redo'} />}</div>;
}
