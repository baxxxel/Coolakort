import { useEffect, useRef, useState } from 'preact/hooks';
import { NIVA, Steg, TECKEN, kor, narmast, rakna } from '../../src/tal';
import { clock } from '../net';
import { Actions, BoardProps, Btn, Dot, Next, P, PhoneProps, Say, Scores, cx } from '../ui';
import { Klara, scores, useLeft } from './fest';

const Rader = ({ r }: { r: string[] }) => <div class="trader">{r.length ? r.map((x, i) => <p key={i}>{x}</p>) : <p>Talet låg redan på bordet</p>}</div>;
const ifran = (d: number) => (d === 0 ? 'exakt' : `${d} ifrån`);
export function TalPhone({ v, room, me, send }: PhoneProps) {
  const nyckel = `${room.game!.key}.${v.round}`, [lage, setLage] = useState<{ k: string; steg: Steg[]; a: number | null; op: string | null; fel: string }>({ k: '', steg: [], a: null, op: null, fel: '' }), l = lage.k === nyckel ? lage : { k: nyckel, steg: [], a: null, op: null, fel: '' }, left = useLeft(v.phase === 'tid' ? v.ends : undefined), bast = useRef({ k: '', d: 1e9 });
  const small = `Runda ${v.round} av ${v.rounds}, ${NIVA[v.nu].n.toLowerCase()}`;
  if (v.phase === 'val') return <><div class="nfraga"><div><small>{small}</small><h2>{v.turn === me ? 'Välj era sex tal' : `${P(room, v.turn).name} väljer tal`}</h2></div></div>{v.turn === me ? <><Say>Stora tal är 25, 50, 75 och 100. Resten blir små, 1 till 10.</Say><div class="tvalj">{[0, 1, 2, 3, 4].map((n) => <button key={n} onClick={() => send({ t: 'stora', n })}><b>{n}</b> {n === 1 ? 'stort' : 'stora'} och <b>{6 - n}</b> små</button>)}</div></> : <Say>Gör dig redo att räkna.</Say>}</>;
  if (v.phase === 'visa') { const m = v.svar[me]; return <><div class="nfraga"><div><small>{small}, målet var {v.mal}</small><h2>{v.last}</h2></div></div>{m ? <div class="tbox"><b>Du fick {m.v}, {ifran(m.d)}</b><Rader r={m.rader} /></div> : <Say>Du hann inte räkna ut något.</Say>}{m?.d !== 0 && <div class="tbox"><b>{v.facit.exakt ? 'Så här gick det' : 'Gick inte exakt, närmast var'}</b><Rader r={v.facit.rader} /></div>}<Scores room={room} title="Ställning" rows={scores(v)} /><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Nästa runda'} /></>; }
  const k = kor(v.tal, l.steg)!, klar = v.done.includes(me), redan = v.mine ? Math.abs(narmast(v.tal, v.mine, v.mal).v - v.mal) : null;
  const bricka = (i: number) => {
    if (klar) return; if (l.a === null || l.op === null) return setLage({ ...l, a: l.a === i ? null : i, fel: '' }); if (l.a === i) return setLage({ ...l, a: null, op: null, fel: '' });
    const r = rakna(k.v[l.a], l.op, k.v[i]); if (r === null) return setLage({ ...l, op: null, fel: l.op === '/' ? `${Math.max(k.v[l.a], k.v[i])} ÷ ${Math.min(k.v[l.a], k.v[i])} går inte jämnt ut` : 'Det får inte bli noll' });
    const steg = [...l.steg, [l.a, l.op, i] as Steg], nd = Math.abs(narmast(v.tal, steg, v.mal).v - v.mal); setLage({ k: nyckel, steg, a: v.tal.length + steg.length - 1, op: null, fel: '' });
    // Varje gång man kommer närmare sparas svaret, så att inget går förlorat när tiden tar slut.
    if (bast.current.k !== nyckel) bast.current = { k: nyckel, d: 1e9 }; if (nd < bast.current.d) { bast.current.d = nd; send({ t: 'svar', steg }); }
  };
  const bastD = Math.min(redan ?? 1e9, bast.current.k === nyckel ? bast.current.d : 1e9);
  return <><div class="tmal"><div><small>{small}</small><strong>{v.mal}</strong></div><b class={cx('klocka', left <= 10 && 'snart')}>{left}</b></div>
    {klar ? <><Say big>{redan === 0 ? 'Exakt rätt!' : 'Svaret är låst'}</Say><Klara room={room} pids={v.pids} done={v.done} label="är klara" /></> : <><div class="tbrickor">{k.kvar.map((i) => <button key={i} class={cx(l.a === i && 'on', i >= v.tal.length && 'ny', String(k.v[i]).length > 4 && 'lang')} aria-pressed={l.a === i} onClick={() => bricka(i)}>{k.v[i]}</button>)}</div>
      <div class="tops">{Object.entries(TECKEN).map(([op, t]) => <button key={op} class={cx(l.op === op && 'on')} disabled={l.a === null} aria-label={{ '+': 'Plus', '-': 'Minus', '*': 'Gånger', '/': 'Delat med' }[op]} onClick={() => setLage({ ...l, op, fel: '' })}>{t}</button>)}</div>
      <p class={cx('tinfo', l.fel && 'fel')}>{l.fel || (l.a === null ? 'Tryck på ett tal' : l.op === null ? 'Välj räknesätt' : 'Tryck på nästa tal')}</p>
      <div class="tsteg">{l.steg.map(([a, op, b], i) => <span key={i}>{Math.max(k.v[a], k.v[b])} {TECKEN[op]} {Math.min(k.v[a], k.v[b])} = <b>{k.v[v.tal.length + i]}</b></span>)}</div>
      <Actions><div class="row3"><Btn kind="quiet" disabled={!l.steg.length && l.a === null} onClick={() => setLage({ ...l, steg: l.a !== null && !l.op && l.a < v.tal.length ? l.steg : l.op ? l.steg : l.steg.slice(0, -1), a: null, op: null, fel: '' })}>Ångra</Btn><Btn kind="quiet" disabled={!l.steg.length} onClick={() => setLage({ k: nyckel, steg: [], a: null, op: null, fel: '' })}>Börja om</Btn></div><Btn kind="main" disabled={bastD > 1e8} onClick={() => send({ t: 'svar', klar: true })}>{bastD > 1e8 ? 'Räkna dig nära målet' : `Lås svaret, ${ifran(bastD)}`}</Btn></Actions></>}</>;
}
export function TalBoard({ v, room }: BoardProps) {
  const left = useLeft(v.phase === 'tid' ? v.ends : undefined), tot = (v.ends - v.start) / 1000, [snurr, setSnurr] = useState<number | null>(null);
  // Måltalet snurrar fram innan klockan börjar gå.
  useEffect(() => { if (v.phase !== 'tid') { setSnurr(null); return; } const i = setInterval(() => { if (Date.now() + clock.skew > v.start - 500) { setSnurr(null); clearInterval(i); } else setSnurr(100 + Math.floor(Math.random() * 900)); }, 70); return () => clearInterval(i); }, [v.phase, v.start]);
  if (v.phase === 'val') return <div class="fmid"><Say>Runda {v.round} av {v.rounds}, {NIVA[v.nu].n.toLowerCase()}</Say><h1 class="long">{P(room, v.turn).name} väljer tal</h1><Say>Hur många stora och hur många små?</Say></div>;
  const tal = <div class="ttal">{v.tal.map((t: number, i: number) => <b key={`${v.round}${i}`} class={cx(t > 10 && 'stor')} style={{ animationDelay: `${i * 0.22}s` }}>{t}</b>)}</div>;
  if (v.phase === 'tid') { const f = Math.min(1, left / tot), r = 84, o = 2 * Math.PI * r; return <div class="talb"><div class="ttop"><div class="tmalb"><small>Mål</small><strong>{snurr ?? v.mal}</strong></div><svg class="tklocka" viewBox="0 0 200 200" aria-label={`${left} sekunder kvar`}><circle cx="100" cy="100" r={r} fill="#0F4032" stroke="#F7EBD033" stroke-width="18" /><circle cx="100" cy="100" r={r} fill="none" stroke={left <= 10 ? '#E5531A' : '#F2B01E'} stroke-width="18" stroke-dasharray={`${o * f} ${o}`} transform="rotate(-90 100 100)" style={{ transition: 'stroke-dasharray 1s linear' }} /><text x="100" y="122" text-anchor="middle" font-size="64" font-weight="700" fill="#F7EBD0">{Math.min(left, tot)}</text></svg></div>{tal}<div class="nrad"><Say>Runda {v.round} av {v.rounds}, {NIVA[v.nu].n.toLowerCase()}</Say><Klara room={room} pids={v.pids} done={v.done} label="är klara" /></div></div>; }
  const r = v.pids.filter((p: string) => v.svar[p]).sort((a: string, b: string) => v.svar[a].d - v.svar[b].d), t = r[0] && v.svar[r[0]];
  return <div class="tidb talv"><div><div class="tvm"><div class="tmalb"><small>Mål</small><strong>{v.mal}</strong></div><h1>{v.last}</h1></div>{tal}<div class="tlos">{t && <div class="tbox"><b><Dot p={P(room, r[0])} size={30} />{P(room, r[0]).name} fick {t.v}</b><Rader r={t.rader} /></div>}{t?.d !== 0 && <div class="tbox"><b>{v.facit.exakt ? 'Så här gick det' : 'Närmast som gick'}</b><Rader r={v.facit.rader} /></div>}</div></div><Scores room={room} title="Ställning" rows={scores(v).map((x) => ({ ...x, sub: v.svar[x.pid] ? `fick ${v.svar[x.pid].v}` : 'inget svar' }))} /></div>;
}
