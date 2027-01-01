import { useEffect, useRef, useState } from 'preact/hooks';
import { BANOR, BOLL, Bana, HAL, Pt, lage } from '../../src/golf';
import { MAX } from '../../src/games/golf';
import { MAL, STEG } from '../../src/games/hast';
import { clock } from '../net';
import { Actions, BoardProps, Btn, Dot, Next, P, PhoneProps, Say, Scores, cx, plural } from '../ui';
import { Klara, Valj, mmss, scores, useLeft } from './fest';

const Klocka = ({ left }: { left: number }) => <b class={cx('klocka', left <= 5 && 'snart')}>{left}</b>;
const Fraga = ({ small, text, left }: { small: string; text: string; left?: number }) => <div class="nfraga"><div><small>{small}</small><h2 class={cx(text.length > 30 && 'lang')}>{text}</h2></div>{left !== undefined && <Klocka left={left} />}</div>;
const tal = (n: number) => String(n).replace('-', '−');
const nu = () => Date.now() + clock.skew;

// ---------- Jag har aldrig ----------
export function AldrigPhone({ v, room, send }: PhoneProps) {
  const [har, setHar] = useState<boolean | null>(null), [n, setN] = useState<number | null>(null), svar = v.phase === 'svar', left = useLeft(svar ? v.ends : undefined); useEffect(() => { setHar(null); setN(null); }, [v.round]);
  const head = <Fraga small="Jag har aldrig" text={v.ask} left={svar ? left : undefined} />, ok = har !== null && n !== null;
  if (svar && v.mine) return <>{head}<Say big>{v.mine.har ? 'Du har gjort det' : 'Du har aldrig gjort det'}</Say><Say>Du gissade att {v.mine.n} av {v.pids.length} har gjort det.</Say><Klara room={room} pids={v.pids} done={v.done} label="har svarat" /></>;
  if (svar) return <>{head}<div class="tva"><button class={cx(har === true && 'on')} aria-pressed={har === true} onClick={() => setHar(true)}>Det har jag</button><button class={cx(har === false && 'on')} aria-pressed={har === false} onClick={() => setHar(false)}>Aldrig</button></div><div class="grupp"><b>Hur många här har gjort det?</b><Say>Räkna med dig själv.</Say><div class="valorer">{Array.from({ length: v.pids.length + 1 }, (_, i) => <button key={i} class={cx(n === i && 'on')} onClick={() => setN(i)}>{i}</button>)}</div></div><Say>{v.open ? 'Namnen visas på TV:n när alla svarat.' : 'Ingen får veta vad du svarade, bara antalet visas.'}</Say><Actions><Btn kind="main" disabled={!ok} onClick={() => ok && send({ t: 'svar', har, n })}>{har === null ? 'Svara ärligt' : n === null ? 'Gissa ett antal' : 'Skicka'}</Btn></Actions></>;
  return <>{head}<Say big>{v.last}</Say>{v.mine && <Say>Du gissade {v.mine.n}{v.mine.n === v.n ? ', exakt rätt!' : '.'}</Say>}<Scores room={room} rows={scores(v)} title={`Påstående ${v.round} av ${v.rounds}`} /><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Nästa påstående'} /></>;
}
export function AldrigBoard({ v, room }: BoardProps) {
  const left = useLeft(v.phase === 'svar' ? v.ends : undefined), L = v.ask.length > 46;
  if (v.phase === 'svar') return <div class="fmid"><Say>Jag har aldrig</Say><h1 class={cx('long', L && 'mini')}>{v.ask}</h1><div class="nrad"><Klocka left={left} /><Klara room={room} pids={v.pids} done={v.done} label="har svarat" /></div></div>;
  return <div class="tidb aldr"><div class="fmid"><Say>Jag har aldrig {v.ask}</Say><h1>{v.n} av {v.svarat}</h1>{v.vilka ? <div class="vilka">{v.vilka.length ? v.vilka.map((p: string) => <span key={p}><Dot p={P(room, p)} size={v.vilka.length > 8 ? 44 : 64} /><b>{P(room, p).name}</b></span>) : <Say>Ingen höjer handen</Say>}</div> : <Say>{v.last}</Say>}</div><Scores room={room} rows={scores(v)} title={`${v.round} av ${v.rounds}`} /></div>;
}

// ---------- Heta potatisen ----------
const Potatis = ({ boom }: { boom?: boolean }) => <svg class={cx('potatis', boom && 'skak')} viewBox="0 0 200 170" aria-hidden="true">{boom ? <><path d="M100 4L118 42L158 18L150 60L196 66L160 92L186 134L140 126L128 166L100 134L70 166L62 124L14 136L42 94L4 66L50 60L40 18L82 42Z" fill="#E5531A" /><path d="M100 42L112 66L138 54L130 80L158 88L130 98L138 122L112 112L100 134L88 112L62 124L70 98L42 88L70 80L62 54L88 66Z" fill="#F2B01E" /></> : <><path d="M34 62C46 28 92 30 122 38C160 46 190 74 180 110C170 148 124 156 88 150C48 144 20 104 34 62Z" fill="#B97B3C" /><path d="M34 62C46 28 92 30 122 38C138 41 152 49 163 59C130 46 74 44 54 74C40 96 50 124 66 142C36 128 24 92 34 62Z" fill="#D39A57" />{[[74, 84], [112, 66], [140, 96], [98, 118], [150, 124]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="6" ry="3.6" fill="#7C4B25" transform={`rotate(${x} ${x} ${y})`} />)}<path d="M84 24C76 16 92 12 84 2M108 24C100 16 116 12 108 2M132 30C124 22 140 18 132 8" fill="none" stroke="#F7EBD0" stroke-width="5" stroke-linecap="round" /></>}</svg>;
export function PotatisPhone({ v, room, me, send }: PhoneProps) {
  const nm = (p: string) => P(room, p).name, mine = v.who === me, [valj, setValj] = useState(false); useEffect(() => setValj(false), [v.phase, v.round]);
  useEffect(() => { if (v.phase === 'play' && mine) navigator.vibrate?.(180); }, [v.move]);
  const head = <Fraga small={`Runda ${v.round} av ${v.rounds}`} text={v.cat} />;
  if (v.phase === 'redo') return <>{head}<Say big>{mine ? 'Du börjar' : `${nm(v.who)} börjar`}</Say><Say>Säg något som passar och skicka vidare. Ingen vet när det smäller.</Say><Actions>{mine && <Btn kind="main" onClick={() => send({ t: 'start' })}>Starta</Btn>}<Btn kind="quiet" onClick={() => send({ t: 'byt' })}>Byt kategori</Btn></Actions></>;
  if (v.phase === 'boom') return <>{head}<h2 class="title">{v.who === me ? 'Det smällde hos dig' : v.last}</h2>{valj ? <><Say big>Vem skulle ha haft potatisen?</Say><Valj room={room} ids={v.pids} sel={v.who} set={(p) => { if (p !== v.who) send({ t: 'fel', p }); setValj(false); }} /></> : <div><Btn kind="quiet" onClick={() => setValj(true)}>Fel person? Ändra</Btn></div>}<Actions><Btn kind="main" onClick={() => send({ t: 'next', who: v.who })}>{`Stämmer, ${v.round >= v.rounds ? 'visa resultatet' : 'nästa runda'}`}</Btn></Actions></>;
  const back = <Actions><Btn kind="quiet" disabled={!v.back} onClick={() => send({ t: 'back', n: v.move })}>{v.back ? `Backa till ${v.back === me ? 'dig' : nm(v.back)}` : 'Inget att backa än'}</Btn></Actions>;
  if (!mine) return <>{head}<div class="hos"><Potatis /><Say big>{nm(v.who)} har potatisen</Say>{v.last && <Say>{v.last}</Say>}{!v.free && v.next === me && <Say>Du är näst på tur.</Say>}</div>{back}</>;
  return <>{head}<Say big>{v.free ? 'Säg ett ord och välj vem som får den' : 'Säg ett ord och skicka vidare'}</Say>{v.free ? <Valj room={room} ids={v.pids.filter((p: string) => p !== me)} sel={null} set={(to) => send({ t: 'pass', to, n: v.move })} /> : <button class="buzzer" onClick={() => send({ t: 'pass', n: v.move })}>Till {nm(v.next)}</button>}{back}</>;
}
export function PotatisBoard({ v, room }: BoardProps) {
  const nm = P(room, v.who).name, boom = v.phase === 'boom' || v.phase === 'over', rad = <div class={cx('by', v.pids.length > 10 && 'tat')}>{v.pids.map((p: string) => <span key={p} class={cx(p === v.who && 'nu')}><Dot p={P(room, p)} size={v.pids.length > 10 ? 40 : 54} /><b>{P(room, p).name}</b><small>{plural(v.booms[p], 'smäll', 'smällar')}</small></span>)}</div>;
  return <div class="potb"><Say>Runda {v.round} av {v.rounds}</Say><h1 class={cx(v.cat.length > 26 && 'long')}>{v.cat}</h1><div class="pmid"><Potatis boom={boom} /><div><h2>{boom ? 'Pang!' : nm}</h2><Say big>{boom ? v.last : v.phase === 'redo' ? 'Börjar. Tryck på Starta på mobilen.' : v.last ?? (v.free ? 'Säg ett ord och kasta vidare' : `Sedan ${P(room, v.next).name}`)}</Say></div></div>{rad}</div>;
}

// ---------- Hästkapplöpning ----------
const FARG = ['#D2321F', '#1F62A8', '#F2B01E', '#2E8245', '#7A4A9B', '#E86FA0'];
const Nr = ({ i }: { i: number }) => <i class="hnr" style={{ background: FARG[i], color: i === 2 || i === 5 ? '#21140D' : '#fff' }}>{i + 1}</i>;
const PALS = ['#6B4226', '#3A2A22', '#A56B43', '#C9B59A', '#8A5A36', '#54433A'];
const Hast = ({ i }: { i: number }) => <svg viewBox="0 0 120 80" aria-hidden="true"><g fill="none" stroke={PALS[i]} stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"><path class="b1" d="M36 48L22 60L10 58M76 48L92 58L104 52" /><path class="b2" d="M40 50L34 64L22 70M72 50L82 64L94 68" /></g><path d="M24 36C36 26 62 32 74 30C82 26 88 14 94 8L98 3L101 10C108 14 114 22 117 28L112 34L102 28C96 34 92 46 82 52C66 58 42 56 32 52C22 48 18 42 24 36Z" fill={PALS[i]} /><path d="M26 36C14 34 8 44 2 42C6 52 20 50 26 44ZM76 29C82 20 88 10 95 7L91 20L80 32Z" fill="#21140D" /><path d="M44 31H66L68 46H42Z" fill={FARG[i]} /><path d="M50 32C48 20 58 14 68 18L78 26L66 24L64 34Z" fill={FARG[i]} /><circle cx="72" cy="12" r="6.5" fill={FARG[i]} stroke="#F7EBD0" stroke-width="2" /></svg>;
export function HastPhone({ v, room, me, send }: PhoneProps) {
  const [h, setH] = useState<number | null>(null), [n, setN] = useState(2), bet = v.phase === 'bet', left = useLeft(bet ? v.ends : undefined); useEffect(() => { setH(null); setN(2); }, [v.round]); const m = v.mine;
  const head = <Fraga small={`Lopp ${v.round} av ${v.rounds}`} text={bet ? (m ? 'Insatsen är lagd' : 'Vem vinner?') : v.phase === 'race' ? 'Loppet går på TV:n' : v.last ?? ''} left={bet ? left : undefined} />, min = m && <div class="minhast"><Hast i={m.h} /><div><b>{v.horses[m.h].n}</b><Say>{m.n} satsat, {m.n * v.horses[m.h].odds} poäng vid vinst</Say></div></div>;
  if (bet && !m) return <>{head}<div class="hval">{v.horses.map((x: any, i: number) => <button key={i} class={cx(h === i && 'on')} aria-pressed={h === i} onClick={() => setH(i)}><Nr i={i} /><b>{x.n}</b><em>{x.odds} gånger</em></button>)}</div><div class="grupp"><b>{room.drink.on ? 'Hur många klunkar satsar du?' : 'Hur mycket satsar du?'}</b><div class="valorer fem">{[1, 2, 3, 4, 5].map((i) => <button key={i} class={cx(n === i && 'on')} onClick={() => setN(i)}>{i}</button>)}</div></div><Actions><Btn kind="main" disabled={h === null} onClick={() => h !== null && send({ t: 'bet', h, n })}>{h === null ? 'Välj en häst' : `Satsa ${n} på ${v.horses[h].n}`}</Btn></Actions></>;
  if (v.phase === 'race' || bet) return <>{head}{min ?? <Say big>Du hann inte satsa den här gången.</Say>}{bet ? <Klara room={room} pids={v.pids} done={v.done} label="har satsat" /> : m && <Say big>Heja på {v.horses[m.h].n}!</Say>}</>;
  return <>{head}{min}<Say big>{!m ? 'Du satsade inte.' : v.gained[me] > 0 ? `Din häst vann, ${v.gained[me]} poäng!` : `Du förlorade ${m.n}.`}</Say><Scores room={room} rows={scores(v)} title="Ställning" /><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Nästa lopp'} /></>;
}
export function HastBoard({ v, room }: BoardProps) {
  const bet = v.phase === 'bet', left = useLeft(bet ? v.ends : undefined), refs = useRef<(HTMLDivElement | null)[]>([]), [k, setK] = useState(0), path = v.path as number[][], sist = path.length - 1;
  // TV:n spelar upp loppet själv, så att det går jämnt även om nätet hackar.
  useEffect(() => {
    if (!path.length) { setK(0); refs.current.forEach((e) => e && (e.style.transform = 'translateX(0)')); return; } let id = 0, stop = false;
    const rita = () => { const t = v.phase === 'race' ? Math.max(0, Math.min(sist, (nu() - v.at) / STEG)) : sist, a = Math.floor(t), b = Math.min(sist, a + 1), f = t - a; refs.current.forEach((e, i) => { if (e) e.style.transform = `translateX(${(Math.min(MAL + 1.5, path[a][i] + (path[b][i] - path[a][i]) * f) / MAL) * 830}px)`; }); setK(a); if (t < sist && !stop) id = requestAnimationFrame(rita); };
    rita(); return () => { stop = true; cancelAnimationFrame(id); };
  }, [v.phase, v.round, v.at]);
  const mal = v.phase === 'goal' || v.phase === 'over', spring = v.phase === 'race' && k < sist;
  return <div class="hb"><div class="htop"><h1>{bet ? 'Satsa på mobilen' : mal ? v.last : v.notes[k]}</h1>{bet && <Klocka left={left} />}</div>
    <div class={cx('bana', spring && 'spring')}>{v.horses.map((x: any, i: number) => { const s = v.bets ? v.pids.filter((p: string) => v.bets[p]?.h === i) : []; return <div key={i} class={cx('hrad', mal && v.best === i && 'vann')}><span><Nr i={i} /><b>{x.n}</b><em>{x.odds} ggr</em></span><div class="hspar"><div class="hh" ref={(e) => { refs.current[i] = e; }}><Hast i={i} /></div></div><u>{s.slice(0, 4).map((p: string) => <Dot key={p} p={P(room, p)} size={26} />)}{s.length > 4 && <small>+{s.length - 4}</small>}</u></div>; })}</div>
    {bet ? <Klara room={room} pids={v.pids} done={v.done} label="har satsat" /> : <Say>{mal ? [...v.pids].sort((a: string, b: string) => v.scores[b] - v.scores[a]).slice(0, 5).map((p: string) => `${P(room, p).name} ${tal(v.scores[p])}`).join(', ') : `Lopp ${v.round} av ${v.rounds}`}</Say>}</div>;
}

// ---------- Soffgolf ----------
const VX = 2, VY = 4, VW = 196, VH = 92, poly = (p: Pt[]) => p.map((x) => x.join(',')).join(' ');
const Bild = ({ b }: { b: Bana }) => <svg viewBox={`${VX} ${VY} ${VW} ${VH}`} aria-hidden="true"><polygon points={poly(b.ut)} fill="#5A3626" stroke="#5A3626" stroke-width="8" stroke-linejoin="round" /><polygon points={poly(b.ut)} fill="#4E9A55" />{b.sand.map((s, i) => <rect key={i} x={s[0]} y={s[1]} width={s[2] - s[0]} height={s[3] - s[1]} fill="#E6C887" />)}{b.vatten.map((s, i) => <g key={i}><rect x={s[0]} y={s[1]} width={s[2] - s[0]} height={s[3] - s[1]} fill="#2C7F9E" />{[0.3, 0.55, 0.8].map((f) => <path key={f} d={`M${s[0] + 7} ${s[1] + (s[3] - s[1]) * f}q4 -3 8 0t8 0t8 0`} fill="none" stroke="#8CC4D6" stroke-width="1.3" stroke-linecap="round" />)}</g>)}{b.block.map((p, i) => <polygon key={i} points={poly(p)} fill="#5A3626" />)}{b.kulor.map(([x, y, r]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r={r} fill="#E5531A" /><circle cx={x} cy={y} r={r * 0.55} fill="#F7EBD0" /></g>)}<circle cx={b.hal[0]} cy={b.hal[1]} r={HAL} fill="#1B120D" /><path d={`M${b.hal[0]} ${b.hal[1]}V${b.hal[1] - 17}`} stroke="#F7EBD0" stroke-width="1.2" /><path d={`M${b.hal[0]} ${b.hal[1] - 17}l9 3.2l-9 3.2z`} fill="#D2321F" /></svg>;
/** Banan med bollarna ovanpå. Skärmen räknar ut var varje boll är, servern skickar bara slaget. */
function Plan({ v, room, me }: { v: any; room: any; me?: string }) {
  const b = BANOR[v.hole], refs = useRef<Record<string, HTMLElement | null>>({}), sett = useRef<Record<string, { at: number; t0: number }>>({}), cur = useRef(v); cur.current = v;
  const key = v.pids.map((p: string) => v.balls[p].shot?.at ?? 0).join();
  useEffect(() => {
    let id = 0, stop = false;
    const rita = () => {
      let rullar = false; const w = cur.current; for (const p of w.pids) {
        const e = refs.current[p], k = w.balls[p], s = k.shot; if (!e) continue; let x = k.x, y = k.y, borta = false;
        if (s) { if (sett.current[p]?.at !== s.at) { const sen = nu() - s.at; sett.current[p] = { at: s.at, t0: performance.now() - (sen > 1500 ? sen : 0) }; } const t = (performance.now() - sett.current[p].t0) / 1000; if (t < s.t) { rullar = true; ({ x, y } = lage(s.kf, t)); } else borta = s.i; }
        e.style.transform = `translate(${((x - VX) / VW) * e.parentElement!.clientWidth}px,${((y - VY) / VH) * e.parentElement!.clientHeight}px)`; e.style.opacity = borta ? '0' : '1';
      }
      if (rullar && !stop) id = requestAnimationFrame(rita);
    };
    rita(); addEventListener('resize', rita); return () => { stop = true; cancelAnimationFrame(id); removeEventListener('resize', rita); };
  }, [key, v.h]);
  return <div class="plan" style={{ '--b': `${((BOLL * 2) / VW) * 100}%` }}><Bild b={b} />{[...v.pids].sort((a: string, c: string) => +(a === me) - +(c === me)).map((p: string) => <span key={p} class={cx('boll', p === me && 'min')} ref={(e) => { refs.current[p] = e; }}><i style={{ background: P(room, p).color }} /></span>)}</div>;
}
/** Hur långt man drar för full kraft. Börjar man nära skärmens kant räcker det att dra dit, annars 120 punkter. */
function fullt(s: { x: number; y: number; dx: number; dy: number }) {
  const l = Math.hypot(s.dx, s.dy); if (l < 1) return 120; const ux = s.dx / l, uy = s.dy / l, K = 14, tx = ux < 0 ? (s.x - K) / -ux : ux > 0 ? (innerWidth - K - s.x) / ux : 999, ty = uy < 0 ? (s.y - K) / -uy : uy > 0 ? (innerHeight - K - s.y) / uy : 999;
  return Math.max(36, Math.min(120, tx, ty));
}
export function GolfPhone({ v, room, me, send }: PhoneProps) {
  const b = v.balls[me], [s, setS] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null), left = useLeft(v.phase === 'play' ? v.ends : undefined), rullar = v.rolling.includes(me), kan = v.phase === 'play' && !b.klar && !rullar, p = s ? Math.min(1, Math.hypot(s.dx, s.dy) / fullt(s)) : 0, ang = s ? Math.atan2(-s.dy, -s.dx) : 0;
  useEffect(() => { if (!kan) setS(null); }, [kan]);
  const ner = (e: PointerEvent) => { if (!kan) return; (e.currentTarget as any).setPointerCapture?.(e.pointerId); setS({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); }, dra = (e: PointerEvent) => s && setS({ ...s, dx: e.clientX - s.x, dy: e.clientY - s.y }), upp = () => { if (s && p > 0.06) send({ t: 'slag', a: ang, p: Math.round(p * 1000) / 1000 }); setS(null); };
  const head = <Fraga small={`Hål ${v.h + 1} av ${v.of}, par ${BANOR[v.hole].par}`} text={BANOR[v.hole].n} />;
  if (v.phase !== 'play') return <>{head}<Say big>{v.last}</Say><Say>Du behövde {plural(b.n, 'slag', 'slag')}.</Say><Scores room={room} rows={[...v.pids].sort((x: string, y: string) => v.total[x] - v.total[y]).map((pid: string) => ({ pid, txt: `${v.total[pid]}`, sub: `${v.balls[pid].n} på hålet`, hot: pid === me }))} title="Slag totalt" /><Next send={send} label={v.h >= v.of - 1 ? 'Visa resultatet' : 'Nästa hål'} /></>;
  return <>{head}<div class="gstat"><b>{plural(b.n, 'slag', 'slag')}</b><span>{MAX} är max</span><span>{mmss(left)}</span></div>
    <div class={cx('gyta', kan && 'kan')} onPointerDown={ner} onPointerMove={dra} onPointerUp={upp} onPointerCancel={() => setS(null)}>
      <div class="gram"><Plan v={v} room={room} me={me} />{s && p > 0.06 && <svg class="sikte" viewBox={`${VX} ${VY} ${VW} ${VH}`} aria-hidden="true"><path d={`M${b.x + Math.cos(ang) * 4} ${b.y + Math.sin(ang) * 4}L${b.x + Math.cos(ang) * (8 + p * 52)} ${b.y + Math.sin(ang) * (8 + p * 52)}`} stroke="#fff" stroke-width="1.8" stroke-dasharray="4 2.6" stroke-linecap="round" /></svg>}</div>
      <div class="kraft"><i style={{ transform: `scaleX(${p})`, background: p > 0.8 ? 'var(--orange)' : 'var(--mustard)' }} /></div>
      <Say big>{b.klar && !rullar ? (b.shot?.i ? (b.n === 1 ? 'Hål i ett!' : 'I hål!') : 'Slut på slag') : rullar ? 'Bollen rullar' : b.shot?.blot && !s ? 'Plask! Ett extra slag.' : s && p > 0.06 ? 'Släpp för att slå' : 'Dra bakåt och släpp'}</Say><Say>{b.klar && !rullar ? `${v.done.length} av ${v.pids.length} är klara` : kan ? 'Dra var som helst här. Bollen går åt motsatt håll.' : ' '}</Say>
    </div></>;
}
export function GolfBoard({ v, room }: BoardProps) {
  const left = useLeft(v.phase === 'play' ? v.ends : undefined), b = BANOR[v.hole], r = [...v.pids].sort((x: string, y: string) => v.total[x] + (v.phase === 'play' ? v.balls[x].n : 0) - v.total[y] - (v.phase === 'play' ? v.balls[y].n : 0));
  return <div class="golfb"><div><div class="htop"><h1>{v.phase === 'play' ? b.n : v.last}</h1></div><Plan v={v} room={room} /><Say>Hål {v.h + 1} av {v.of}, par {b.par}{v.phase === 'play' ? `. ${mmss(left)} kvar.` : ''}</Say></div><Scores room={room} rows={r.map((pid: string) => ({ pid, txt: `${v.total[pid] + (v.phase === 'play' ? v.balls[pid].n : 0)}`, sub: v.phase === 'play' ? (v.done.includes(pid) ? 'Klar' : `${v.balls[pid].n} här`) : `${v.balls[pid].n} här`, hot: v.done.includes(pid) }))} title="Slag" /></div>;
}
