import { useEffect, useRef, useState } from 'preact/hooks';
import type { View } from '../../src/core';
import { HJUL } from '../../src/core';
import { FARGER, FLODE, FULLT, LANGD, SNURR } from '../../src/games/dryck2';
import { clock } from '../net';
import { Actions, BoardProps, Btn, Dot, Next, P, PhoneProps, Say, cx, plural } from '../ui';
import { K, Klocka, Mina, Rubrik, Sips, useVal } from './dryck';
import { Klara, Valj, mmss, useLeft } from './fest';

const nu = () => Date.now() + clock.skew;

// ---------- Hjulet ----------
const KUL = ['#F2B01E', '#E5531A', '#F7EBD0', '#2E8245', '#1F62A8', '#E86FA0', '#7A4A9B', '#3E8E9C'];
/** Ett lyckohjul som saktar in och stannar med vinnaren vid pilen. at är när det började snurra, i serverns tid. */
export function Hjul({ items, win, at, ms, size }: { items: { t: string; f?: string }[]; win: number; at: number; ms: number; size: number }) {
  const n = items.length, del = 360 / n, [deg, setDeg] = useState(0), [tid, setTid] = useState(0);
  useEffect(() => {
    setTid(0); setDeg(0); if (win < 0) return; const kvar = Math.max(0, ms - Math.max(0, nu() - at)), mal = 360 * 7 - (win + 0.5) * del + (((at % 97) / 97) - 0.5) * del * 0.7;
    const t = setTimeout(() => { setTid(kvar > 800 ? kvar : 0); setDeg(mal); }, 60); return () => clearTimeout(t);
  }, [at, win]);
  const pt = (d: number, r: number) => [100 + Math.sin((d * Math.PI) / 180) * r, 100 - Math.cos((d * Math.PI) / 180) * r];
  const fs = n > 18 ? 5 : n > 12 ? 6.4 : n > 8 ? 8 : 10, max = n > 18 ? 26 : n > 12 ? 20 : 15;
  return <div class="hjul" style={{ width: `${size}px`, height: `${size}px` }}><svg viewBox="0 0 200 200" style={{ transform: `rotate(${deg}deg)`, transition: tid ? `transform ${tid}ms cubic-bezier(.12,.72,.1,1)` : 'none' }} aria-hidden="true">{items.map((x, i) => { const a = pt(i * del, 96), b = pt((i + 1) * del, 96), f = x.f ?? KUL[(i === n - 1 && n % KUL.length === 1 ? i + 3 : i) % KUL.length], vit = ['#2E8245', '#1F62A8', '#7A4A9B'].includes(f); return <g key={i}><path d={n === 1 ? 'M100 4A96 96 0 1 1 99.9 4Z' : `M100 100L${a}A96 96 0 ${del > 180 ? 1 : 0} 1 ${b}Z`} fill={f} stroke="#26070D" stroke-width=".9" /><text x="190" y="100" transform={`rotate(${(i + 0.5) * del - 90} 100 100)`} text-anchor="end" dominant-baseline="central" font-size={fs} font-weight="700" fill={vit ? '#fff' : '#21140D'}>{x.t.length > max ? `${x.t.slice(0, max - 1).trim()}…` : x.t}</text></g>; })}<circle cx="100" cy="100" r="97" fill="none" stroke="#26070D" stroke-width="6" /><circle cx="100" cy="100" r="13" fill="#26070D" /><circle cx="100" cy="100" r="6" fill="#F2B01E" /></svg><i class="pil" /></div>;
}
/** Klunkhjulet ovanpå vilket spel som helst på TV:n. */
export function KlunkhjulTv({ room }: { room: View }) {
  const h = room.hjul; if (!h) return null; const w = P(room, h.win);
  return <div class="khjul"><Hjul items={h.pids.map((p) => ({ t: P(room, p).name, f: P(room, p).color }))} win={h.pids.indexOf(h.win)} at={h.at} ms={HJUL - 500} size={600} /><div><p>{P(room, h.av).name} snurrar</p><h1 class={cx(!h.klar && 'namn2')}>{h.klar ? w.name : 'Klunkhjulet'}</h1><h2>{h.klar ? (w.dry ? 'får en utmaning!' : 'tar en shot!') : 'Vem får shotten?'}</h2></div></div>;
}
/** Knappen på mobilen, och väntan medan hjulet snurrar. */
export function KlunkhjulMobil({ room, me, send, open, close }: { room: View; me: string; send: (m: any) => void; open: boolean; close: () => void }) {
  const h = room.hjul, med = room.players.filter((p) => !p.bot && !p.gone && p.on);
  if (h && !h.klar) return <div class="sheet hsnurr"><div class="inner"><h2>Hjulet snurrar!</h2><Say>Titta på TV:n. Någon får en shot.</Say></div></div>;
  if (!open) return null;
  return <div class="sheet hsnurr" onClick={(e) => e.target === e.currentTarget && close()}><div class="inner"><div class="sheethead"><h2>Klunkhjulet</h2><button class="menu" onClick={close}>Stäng</button></div><Say>{med.length > 1 ? `${med.length} namn ligger på hjulet. Det väljer vem som får en shot.${room.game ? ' Spelet pausas under tiden.' : ''}` : 'Det behövs minst två med mobil i rummet.'}</Say><div class="chips">{med.map((p) => <span key={p.id} class="chipb on"><Dot p={p} size={24} />{p.id === me ? 'Du' : p.name}</span>)}</div><Btn kind="main" disabled={med.length < 2 || !!h} onClick={() => { send({ t: 'hjul' }); close(); }}>Snurra hjulet</Btn></div></div>;
}

// ---------- Straffhjulet ----------
export function StraffPhone({ v, room, me, send }: PhoneProps) {
  const [a, setA] = useState(''), [b, setB] = useState(''), [n, setN] = useVal<number | null>(`${v.phase}${v.round}`, null), left = useLeft(['skriv', 'val', 'rost'].includes(v.phase) ? v.ends : undefined), jag = v.who === me, nm = v.who && P(room, v.who).name, s = v.hjul[v.i];
  if (v.phase === 'skriv') return v.mine ? <><Rubrik small="Dina straff ligger på hjulet" text="Väntar på de andra" left={left} /><Say big>{v.mine[0]}</Say><Say big>{v.mine[1]}</Say><Klara room={room} pids={v.pids} done={v.done} label="har skrivit" /></> : <><Rubrik small="Någon här kommer få göra dem" text="Skriv två straff" left={left} /><textarea rows={2} maxLength={60} value={a} placeholder="Till exempel: dansa utan musik" aria-label="Första straffet" onInput={(e) => setA((e.target as HTMLTextAreaElement).value)} /><textarea rows={2} maxLength={60} value={b} placeholder="Till exempel: ring en kompis och sjung" aria-label="Andra straffet" onInput={(e) => setB((e.target as HTMLTextAreaElement).value)} /><Say>Ingen får veta vem som skrev vad. Du kan åka på dina egna.</Say><Actions><Btn kind="main" disabled={!a.trim() || !b.trim()} onClick={() => send({ t: 'skriv', a, b })}>{a.trim() && b.trim() ? 'Lägg på hjulet' : 'Skriv två straff'}</Btn></Actions></>;
  const small = `Snurr ${v.round} av ${v.rounds}`;
  if (v.phase === 'redo') return <><Rubrik small={small} text={v.snurrar === me ? 'Du snurrar!' : `${P(room, v.snurrar).name} snurrar`} />{v.snurrar === me ? <button class="buzzer" onClick={() => send({ t: 'snurra' })}>Snurra</button> : <Say big>{v.hjul.length} straff kvar på hjulet.</Say>}</>;
  if (v.phase === 'snurr') return <><Rubrik small={small} text="Titta på TV:n" /><Say big>Vem blir det, och vad får hen göra?</Say></>;
  const kort = <div class="hemlig straffk"><small>{jag ? 'Ditt straff' : `${nm} ska`}</small><b>{s}</b></div>;
  if (v.phase === 'val') return <><Rubrik small={small} text={jag ? 'Det blev du!' : `Det blev ${nm}!`} left={left} />{kort}{jag ? <div class="storval"><button class="v-inne" onClick={() => send({ t: 'gor' })}>Jag gör det</button><button class="v-rod" onClick={() => send({ t: 'nej' })}>Vägra<small>De andra röstar</small></button></div> : <Say big>Gör {nm} det?</Say>}</>;
  if (v.phase === 'gor') return <><Rubrik small={small} text={jag ? 'Kör!' : `${nm} kör!`} />{kort}{!jag && <Actions><Btn kind="main" onClick={() => send({ t: 'klart' })}>Godkänt!</Btn></Actions>}</>;
  if (v.phase === 'rost') return <><Rubrik small={small} text={jag ? 'De andra bestämmer' : `${nm} vägrar`} left={left} />{kort}{jag || v.mine !== null ? <Klara room={room} pids={v.pids.filter((p: string) => p !== v.who)} done={v.done} label="har röstat" /> : <><Say big>Hur många klunkar är det värt?</Say><div class="valorer fem">{Array.from({ length: 10 }, (_, i) => i + 1).map((i) => <button key={i} class={cx(n === i && 'on')} onClick={() => setN(i)}>{i}</button>)}</div><Actions><Btn kind="main" disabled={n === null} onClick={() => send({ t: 'rost', n })}>{n === null ? 'Välj ett antal' : `Rösta på ${n}`}</Btn></Actions></>}</>;
  return <><Rubrik small={small} text={v.last ?? ''} />{kort}<Mina v={v} me={me} /><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Nästa snurr'} /></>;
}
export function StraffBoard({ v, room }: BoardProps) {
  const left = useLeft(['skriv', 'val', 'rost'].includes(v.phase) ? v.ends : undefined), [andra, setAndra] = useState(false), nm = v.who && P(room, v.who).name, s = v.hjul[v.i];
  useEffect(() => { setAndra(false); if (v.phase !== 'snurr') return; const t = setTimeout(() => setAndra(true), Math.max(0, SNURR + 1100 - (nu() - v.at))); return () => clearTimeout(t); }, [v.phase, v.at]);
  if (v.phase === 'skriv') return <div class="fmid"><Say>Ladda hjulet</Say><h1 class="long">Skriv två straff på mobilen</h1><div class="nrad"><Klocka left={left} /><Klara room={room} pids={v.pids} done={v.done} label="har skrivit" /></div></div>;
  const ut = v.phase === 'snurr', folk = v.pids.map((p: string) => ({ t: P(room, p).name, f: P(room, p).color })), straffen = v.hjul.map((t: string) => ({ t }));
  const t = v.phase === 'redo' ? `${P(room, v.snurrar).name} snurrar` : ut ? (andra ? nm : 'Vem blir det?') : v.phase === 'visa' ? v.last : s;
  return <div class="strb">{ut && !andra ? <Hjul key={`a${v.at}`} items={folk} win={v.pids.indexOf(v.who)} at={v.at} ms={SNURR} size={540} /> : <Hjul key={`b${v.round}`} items={straffen} win={v.phase === 'redo' ? -1 : v.i} at={v.at + SNURR + 1100} ms={SNURR} size={540} />}
    <div><Say>Snurr {v.round} av {v.rounds}</Say><h1 class={cx((t ?? '').length > 20 && 'lang')}>{t}</h1><Say big>{v.phase === 'redo' ? 'Tryck på mobilen' : ut ? (andra ? 'ska göra det här…' : '') : v.phase === 'val' ? `${nm}, gör du det? ${left}` : v.phase === 'gor' ? `${nm} kör! Godkänn på mobilen.` : v.phase === 'rost' ? `${nm} vägrar. Hur många klunkar?` : s}</Say>{v.phase === 'rost' && <Klara room={room} pids={v.pids.filter((p: string) => p !== v.who)} done={v.done} label="har röstat" />}{v.votes && Object.keys(v.votes).length > 0 && <div class="roster">{Object.entries<number>(v.votes).map(([p, n]) => <span key={p}><Dot p={P(room, p)} size={34} /><b>{n}</b></span>)}</div>}</div></div>;
}

// ---------- Båten sjunker ----------
export function BatenPhone({ v, room, me, send }: PhoneProps) {
  const tur = v.turn === me, nm = P(room, v.turn).name, ner = useRef(false), slapp = () => { if (ner.current) { ner.current = false; send({ t: 'slapp' }); } };
  // Släpper man utanför knappen ska det räknas ändå.
  useEffect(() => { const f = () => slapp(); addEventListener('pointerup', f); addEventListener('pointercancel', f); addEventListener('blur', f); return () => { removeEventListener('pointerup', f); removeEventListener('pointercancel', f); removeEventListener('blur', f); }; });
  useEffect(() => { if (v.phase !== 'haller' && v.phase !== 'tur') ner.current = false; }, [v.phase]);
  const small = `Runda ${v.round} av ${v.rounds}, ${v.pott} i potten`;
  if (v.phase === 'sjunk') return <><Rubrik small={small} text={v.loser === me ? 'Du sänkte båten!' : v.last} /><Say big>{v.loser === me ? `Drick ${v.pott}.` : `${P(room, v.loser).name} dricker ${v.pott}.`}</Say><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Ny båt'} /></>;
  if (!tur || v.phase === 'lugn') return <><Rubrik small={small} text={v.phase === 'lugn' ? v.last : v.phase === 'haller' ? `${nm} häller!` : `${nm} ska hälla`} /><Mina v={v} me={me} /></>;
  return <><Rubrik small={small} text="Din tur att hälla" /><button class={cx('buzzer hall', v.phase === 'haller' && 'nu')} onContextMenu={(e) => e.preventDefault()} onPointerDown={(e) => { e.preventDefault(); if (ner.current || v.phase !== 'tur') return; ner.current = true; send({ t: 'hall' }); }}>{v.phase === 'haller' ? 'Släpp!' : 'Håll inne'}</button><Say>Håll knappen nere så rinner vattnet. Släpp när du vågar.</Say></>;
}
export function BatenBoard({ v, room }: BoardProps) {
  const [w, setW] = useState(v.vatten), nm = P(room, v.turn).name, sjunk = v.phase === 'sjunk' || v.phase === 'over';
  useEffect(() => { if (v.phase !== 'haller') { setW(v.vatten); return; } const i = setInterval(() => setW(v.vatten + (Math.max(0, nu() - v.at) / 1000) * FLODE), 60); return () => clearInterval(i); }, [v.phase, v.vatten, v.at]);
  const niva = Math.min(1, w / FULLT), djup = sjunk ? 150 : niva * 46;
  return <div class="batb"><div class="bpott"><span>I potten</span><strong key={v.pott}>{v.pott}</strong><Say>Runda {v.round} av {v.rounds}</Say></div><div class="hav"><h1>{sjunk ? v.last : v.phase === 'haller' ? `${nm} häller!` : v.phase === 'lugn' ? v.last : `${nm}, din tur`}</h1>
    <svg viewBox="-110 0 980 420" aria-hidden="true"><defs><clipPath id="skrov"><path d="M170 150H590L540 276Q536 288 522 288H238Q224 288 220 276Z" /></clipPath></defs>{v.phase === 'haller' && <path class="strale" d="M380 0V210" stroke="#8CC4D6" stroke-width="20" stroke-linecap="round" />}
      <g style={{ transform: `translateY(${djup}px) rotate(${sjunk ? 13 : 0}deg)`, transformOrigin: '380px 220px', transition: sjunk ? 'transform 2.2s ease-in' : 'transform .25s' }}><g class={cx(!sjunk && 'gunga')}><path d="M170 150H590L540 276Q536 288 522 288H238Q224 288 220 276Z" fill="#8A4B22" /><g clip-path="url(#skrov)"><rect x="160" y={290 - niva * 136} width="440" height="160" fill="#2C7F9E" /><path d={`M160 ${290 - niva * 136}q28 -12 56 0t56 0t56 0t56 0t56 0t56 0t56 0t56 0v12h-448z`} fill="#8CC4D6" /></g><path d="M170 150H590L540 276Q536 288 522 288H238Q224 288 220 276Z" fill="none" stroke="#26070D" stroke-width="9" stroke-linejoin="round" /><path d="M152 150H608" stroke="#F2B01E" stroke-width="16" stroke-linecap="round" /></g></g>
      <path class="vag" d="M-270 300q40 -26 80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0V440H-270Z" fill="#14505F" opacity=".92" /></svg></div><Sips v={v} room={room} hot={v.turn} /></div>;
}

// ---------- Domaren ----------
export function DomarenPhone({ v, room, me, send }: PhoneProps) {
  const [dolt, setDolt] = useVal(`${v.round}`, true), [val, setVal] = useVal(`${v.round}${v.phase}`, false), left = useLeft(v.phase === 'prat' || v.phase === 'dom' ? v.ends : undefined), small = `Runda ${v.round} av ${v.rounds}`, andra = v.pids.filter((p: string) => p !== me);
  if (v.phase === 'prat') {
    const kort = <button class="hemlig" onClick={() => setDolt(!dolt)}>{dolt ? <><b>Ditt kort</b><small>Tryck för att se om du har ett uppdrag. Alla har ett kort.</small></> : v.jag ? <><b>{v.uppdrag}</b><small>Tryck för att dölja</small></> : <><b>Håll utkik</b><small>Du har inget uppdrag. Någon annan försöker lura er.</small></>}</button>;
    return <><Rubrik small={small} text="Prata på!" left={left} />{kort}{val ? <><Say big>{v.jag ? 'Vem gick på det?' : 'Vem har uppdraget?'}</Say><Valj room={room} ids={andra} sel={null} set={(p) => { send({ t: v.jag ? 'klart' : 'anklaga', p }); setVal(false); }} /><button class="link" onClick={() => setVal(false)}>Ångra</button></> : v.anklagat.includes(me) ? <Say>Du har använt din chans att anklaga.</Say> : <><Actions><Btn kind={dolt || !v.jag ? 'quiet' : 'main'} onClick={() => setVal(true)}>{!dolt && v.jag ? 'Jag lyckades!' : dolt ? 'Nu vet jag!' : 'Anklaga någon'}</Btn></Actions>{dolt && <Say>Titta på ditt kort först.</Say>}</>}</>;
  }
  const upp = <div class="hemlig straffk"><small>{P(room, v.agent).name} skulle</small><b>{v.uppdrag}</b></div>;
  if (v.phase === 'dom') return <><Rubrik small={small} text={v.last} left={left} />{upp}{v.agent === me ? <Say big>De andra dömer.</Say> : v.mine === null ? <div class="storval"><button class="v-inne" onClick={() => send({ t: 'dom', ok: true })}>Godkänt</button><button class="v-rod" onClick={() => send({ t: 'dom', ok: false })}>Bu!</button></div> : <Klara room={room} pids={v.pids.filter((p: string) => p !== v.agent)} done={v.done} label="har dömt" />}</>;
  return <><Rubrik small={small} text={v.last} />{upp}<Mina v={v} me={me} /><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Nästa runda'} /></>;
}
export function DomarenBoard({ v, room }: BoardProps) {
  const left = useLeft(v.phase === 'prat' || v.phase === 'dom' ? v.ends : undefined);
  if (v.phase === 'prat') return <div class="domb"><strong class={cx(left <= 10 && 'snart')}>{mmss(left)}</strong><Say>Någon här har ett hemligt uppdrag. Prata om:</Say><h1>{v.amne}</h1><Say big>{v.last ?? 'Misstänker du någon? Anklaga på mobilen.'}</Say></div>;
  return <div class="domb"><Dot p={P(room, v.agent)} size={110} /><Say>{P(room, v.agent).name} skulle</Say><h1>{v.uppdrag}</h1><Say big>{v.last}</Say>{v.phase === 'dom' ? <Klara room={room} pids={v.pids.filter((p: string) => p !== v.agent)} done={v.done} label="har dömt" /> : <Sips v={v} room={room} hot={v.agent} />}</div>;
}

// ---------- Rysk roulette ----------
const Glas = ({ tom, chili, nr }: { tom?: boolean; chili?: boolean; nr: number }) => <svg viewBox="0 0 100 130" aria-hidden="true"><path d="M14 14H86L74 118Q73 124 66 124H34Q27 124 26 118Z" fill="#ffffff2e" stroke="#F7EBD0" stroke-width="6" stroke-linejoin="round" />{!tom && <path d="M20 42H80L72 114Q71 118 66 118H34Q29 118 28 114Z" fill={chili ? '#D2321F' : '#F2B01E'} />}{chili && <path d="M36 62C52 56 66 72 62 96C54 90 38 84 36 62ZM37 63Q30 58 32 50" fill="#8C2130" stroke="#2E8245" stroke-width="5" stroke-linecap="round" />}<text x="50" y={tom ? 84 : 92} text-anchor="middle" font-size="34" font-weight="700" fill={tom ? '#F7EBD0' : chili ? 'none' : '#21140D'}>{nr}</text></svg>;
export function RoulettePhone({ v, room, me, send }: PhoneProps) {
  const [g, setG] = useVal<number | null>(`${v.round}.${v.tagna.length}${v.turn}`, null), tur = v.turn === me, nm = P(room, v.turn).name, kvar = v.n - v.tagna.length, small = `Bricka ${v.round} av ${v.rounds}, insatsen är ${v.insats}`;
  if (v.phase === 'pang') return <><Rubrik small={small} text={tur ? 'Chili!' : v.last} /><Say big>{tur ? `Drick ${v.insats}.` : `${nm} dricker ${v.insats}.`}</Say><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Ny bricka'} /></>;
  if (!tur || v.phase !== 'val') return <><Rubrik small={small} text={v.last ?? `${nm} väljer glas`} /><Say big>{v.phase === 'spann' ? 'Håll andan.' : `${plural(kvar, 'glas', 'glas')} kvar, ett är laddat.`}</Say><Mina v={v} me={me} /></>;
  return <><Rubrik small={small} text="Välj ett glas" /><div class="gval">{Array.from({ length: v.n }, (_, i) => { const t = v.tagna.some((x: any) => x.g === i); return <button key={i} disabled={t} aria-label={`Glas ${i + 1}`} class={cx(g === i && 'on')} onClick={() => setG(i)}><Glas nr={i + 1} tom={t} /></button>; })}</div><Say>Risken är 1 på {kvar}.</Say><Actions><div class="row3"><Btn kind="quiet" disabled={v.pass.includes(me)} onClick={() => send({ t: 'pass' })}>{v.pass.includes(me) ? 'Redan skickat vidare' : 'Skicka vidare, +2'}</Btn><Btn kind="main" disabled={g === null} onClick={() => send({ t: 'glas', g })}>{g === null ? 'Välj ett glas' : `Ta glas ${g + 1}`}</Btn></div></Actions></>;
}
export function RouletteBoard({ v, room }: BoardProps) {
  const nm = P(room, v.turn).name, t = v.last ?? `${nm} väljer glas`;
  return <div class="roub"><div class="htop"><h1 class={cx(t.length > 30 && 'lang')}>{t}</h1><mark>{plural(v.insats, 'klunk', 'klunkar')}</mark></div><div class="bricka">{Array.from({ length: v.n }, (_, i) => { const x = v.tagna.find((y: any) => y.g === i), pang = v.ladd === i; return <div key={i} class={cx(v.g === i && v.phase === 'spann' && 'skaka vald', pang && 'pang')}><Glas nr={i + 1} tom={!!x && !pang} chili={pang} />{x && <Dot p={P(room, x.p)} size={38} />}</div>; })}</div><Say big>{v.phase === 'pang' ? `${nm} dricker ${v.insats}` : v.phase === 'spann' ? 'Är det laddat?' : `${nm} är på tur. ${plural(v.n - v.tagna.length, 'glas', 'glas')} kvar, ett är laddat.`}</Say><Sips v={v} room={room} hot={v.turn} /></div>;
}

// ---------- Plankan ----------
export function PlankanPhone({ v, room, me, send }: PhoneProps) {
  const left = useLeft(v.phase === 'val' ? v.ends : undefined), kvar = v.ute.includes(me), slut = v.slut[me], small = `Runda ${v.round} av ${v.rounds}, steg ${v.steg}`;
  if (v.phase === 'visa') return <><Rubrik small={small} text={v.foll.includes(me) ? 'Knak! Du trillade i' : slut ? 'Du klarade dig' : v.last} /><Say big>{v.foll.includes(me) ? `Drick ${slut}.` : slut ? `Du fick dela ut ${slut}.` : ''}</Say><Mina v={v} me={me} /><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Ny planka'} /></>;
  if (!kvar) return <><Rubrik small={small} text={`Du hoppade av vid steg ${slut}`} /><Say big>{v.last ?? 'Se hur det går för de andra.'}</Say></>;
  if (v.phase === 'spann') return <><Rubrik small={small} text="Ett steg till…" /><Say big>Håller den?</Say></>;
  return <><Rubrik small={small} text={v.steg === 1 ? 'Du står på plankan' : 'Den höll!'} left={left} />{v.mine === null ? <><Say big>Hoppar du av nu får du dela ut {v.steg}. Knäcks nästa steg dricker du {v.steg + 1}.</Say><div class="storval"><button class="v-rod" onClick={() => send({ t: 'val', ga: true })}>Ett steg till</button><button class="v-ute" onClick={() => send({ t: 'val', ga: false })}>Hoppa av<small>Dela ut {v.steg}</small></button></div></> : <Klara room={room} pids={v.ute} done={v.done} label="har valt" />}</>;
}
export function PlankanBoard({ v, room }: BoardProps) {
  const left = useLeft(v.phase === 'val' ? v.ends : undefined), knak = v.foll.length > 0, X = (s: number) => 150 + s * 84, L = X(LANGD) + 30, av = v.pids.filter((p: string) => p in v.slut && !v.foll.includes(p)), pa = knak ? v.foll : v.ute, steg = v.phase === 'spann' ? v.steg + 0.55 : v.steg;
  return <div class="plb"><div class="htop"><h1 class={cx((v.last ?? '').length > 34 && 'lang')}>{v.last ?? 'Ett steg till, eller hoppa av?'}</h1>{v.phase === 'val' ? <Klocka left={left} /> : <mark>Steg {v.steg}</mark>}</div><div class="plscen"><svg viewBox="0 0 1208 360" aria-hidden="true"><path d="M0 130H170V360H0Z" fill="#26070D" /><path d="M0 130H182V152H0Z" fill="#F2B01E" />{knak ? <><path d={`M60 108H${X(v.steg) - 40}L${X(v.steg) - 22} 120L${X(v.steg) - 46} 130H60Z`} fill="#B97B3C" /><path class="brast" d={`M${X(v.steg) - 30} 108H${L}V130H${X(v.steg) - 36}L${X(v.steg) - 14} 120Z`} fill="#B97B3C" /></> : <path class={cx(v.phase === 'spann' && 'svajar')} d={`M60 108H${L}V130H60Z`} fill="#B97B3C" />}{Array.from({ length: LANGD }, (_, i) => i + 1).map((i) => <text key={i} x={X(i)} y="168" text-anchor="middle" font-size="26" font-weight="700" fill={i <= v.steg ? '#F2B01E' : '#ffffff66'}>{knak && i >= v.steg ? '' : i}</text>)}<path class="vag" d="M100 318q40 -24 80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0V370H100Z" fill="#14505F" /></svg>
    <div class={cx('pfolk', knak && 'faller', v.phase === 'spann' && 'skaka')} style={{ transform: `translate(${X(steg)}px,${knak ? 260 : 58}px)` }}>{pa.slice(0, 12).map((p: string, i: number) => <span key={p} style={{ marginTop: `${(i % 3) * -12}px` }}><Dot p={P(room, p)} size={pa.length > 6 ? 34 : 46} /></span>)}</div></div><div class="avhopp"><b>{av.length ? 'Hoppade av:' : 'Ingen har hoppat av än'}</b>{av.map((p: string) => <span key={p}><Dot p={P(room, p)} size={30} />{P(room, p).name}<em>{v.slut[p]}</em></span>)}</div></div>;
}

// ---------- Dela eller sno ----------
const UTF: [string, string][] = [['dela', 'Båda delar'], ['en', 'En blir lurad'], ['sno', 'Båda snor']];
export function DelaPhone({ v, room, me, send }: PhoneProps) {
  const left = useLeft(v.phase === 'prat' ? v.ends : undefined), med = v.par.includes(me), mot = P(room, v.par[0] === me ? v.par[1] : v.par[0]).name, [a, b] = v.par.map((p: string) => P(room, p).name), small = `Runda ${v.round} av ${v.rounds}, ${v.pott} i potten`;
  if (v.phase === 'visa') return <><Rubrik small={small} text={v.last} /><Say big>{med ? (v.utfall === 'dela' ? 'Ni slipper båda.' : v.utfall === 'sno' || v.val[me] === 'dela' ? `Drick ${v.pott}.` : 'Du kom undan!') : v.tips?.[me] ? (v.tips[me] === v.utfall ? 'Du tippade rätt!' : 'Fel tips, drick 1.') : ''}</Say><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Nästa par'} /></>;
  if (v.phase === 'spann') return <><Rubrik small={small} text="Båda har valt" /><Say big>Titta på TV:n.</Say></>;
  if (med) return <><Rubrik small={small} text={`Du mot ${mot}`} left={left} />{v.mine ? <Say big>Du valde i smyg. Håll masken tills {mot} är klar.</Say> : <><Say>Prata först, lova vad du vill. Bara du ser vad du väljer.</Say><div class="storval"><button class="v-inne" onClick={() => send({ t: 'val', v: 'dela' })}>Dela</button><button class="v-rod" onClick={() => send({ t: 'val', v: 'sno' })}>Sno</button></div></>}</>;
  return <><Rubrik small={small} text={`${a} mot ${b}`} left={left} />{v.mine ? <Say big>Du tippar: {UTF.find((x) => x[0] === v.mine)![1].toLowerCase()}.</Say> : <><Say big>Hur går det?</Say><div class="svar">{UTF.map(([k, t]) => <button key={k} onClick={() => send({ t: 'tips', v: k })}><span>{t}</span></button>)}</div><Say>Fel tips kostar en klunk.</Say></>}</>;
}
export function DelaBoard({ v, room }: BoardProps) {
  const left = useLeft(v.phase === 'prat' ? v.ends : undefined), open = !!v.val, sida = (p: string) => <div class={cx('dsida', open && v.val[p])}><Dot p={P(room, p)} size={104} /><b>{P(room, p).name}</b><div class={cx('dkort', v.spann && 'skaka', open && 'vand')} key={open ? 'o' : 'd'}>{open ? (v.val[p] === 'dela' ? 'Delar' : 'Snor') : v.done.includes(p) ? 'Har valt' : '?'}</div></div>;
  return <div class="delb"><div class="dpar">{sida(v.par[0])}<div class="bpott"><span>I potten</span><strong key={v.pott}>{v.pott}</strong><Say>Runda {v.round} av {v.rounds}</Say></div>{sida(v.par[1])}</div><h1>{open ? v.last : v.spann ? 'Vem kan man lita på?' : 'Prata ihop er'}</h1>{v.phase === 'prat' ? <div class="nrad"><Klocka left={left} /><Klara room={room} pids={v.pids} done={v.done} label="är klara" /></div> : open && v.tips && Object.keys(v.tips).length > 0 ? <div class="roster">{Object.entries<string>(v.tips).map(([p, t]) => <span key={p} class={cx(t === v.utfall && 'ok')}><Dot p={P(room, p)} size={32} /><b>{t === v.utfall ? 'Rätt' : 'Fel'}</b></span>)}</div> : null}</div>;
}

// ---------- Fem på fem ----------
const ORD = ['', 'En', 'Två', 'Tre', 'Fyra', 'Fem'];
export function FemPaPhone({ v, room, me, send }: PhoneProps) {
  const tur = v.turn === me, nm = P(room, v.turn).name, left = useLeft(v.phase === 'tid' || v.phase === 'dom' ? v.ends : undefined), small = `${ORD[v.n]} på ${ORD[v.n].toLowerCase()}, tema ${v.tema.toLowerCase()}`;
  if (v.phase === 'redo') return <><Rubrik small={small} text={tur ? 'Din tur' : `${nm} gör sig redo`} />{tur ? <><Say big>Du får {v.n === 1 ? 'en sekund' : `${v.n} sekunder`} på dig att nämna {ORD[v.n].toLowerCase()}. Hinner du inte dricker du {6 - v.n}.</Say><button class="buzzer" onClick={() => send({ t: 'start' })}>Starta</button></> : v.efter === me ? <Say big>Du är näst på tur.</Say> : <Mina v={v} me={me} />}</>;
  if (v.phase === 'tid') return <><Rubrik small={small} text={`Nämn ${ORD[v.n].toLowerCase()} ${v.ask}`} left={Math.min(left, v.n)} /><Say big>{tur ? 'Kör!' : `Räkna åt ${nm}.`}</Say></>;
  if (v.phase === 'dom') return <><Rubrik small={small} text={`${ORD[v.n]} ${v.ask}`} left={left} />{tur ? <Say big>De andra dömer.</Say> : v.mine === null ? <><Say big>Hann {nm}?</Say><div class="storval"><button class="v-inne" onClick={() => send({ t: 'dom', ok: true })}>Ja</button><button class="v-rod" onClick={() => send({ t: 'dom', ok: false })}>Nej</button></div></> : <Klara room={room} pids={v.pids.filter((p: string) => p !== v.turn)} done={v.done} label="har dömt" />}</>;
  return <><Rubrik small={small} text={v.last} /><Say big>{v.bra ? '' : tur ? `Drick ${6 - v.n}.` : `${nm} dricker ${6 - v.n}.`}</Say><Next send={send} label={v.efter ? `Nästa, ${v.efter === me ? 'du' : P(room, v.efter).name}` : v.n === 1 ? 'Visa resultatet' : `Vidare till ${ORD[v.n - 1].toLowerCase()} på ${ORD[v.n - 1].toLowerCase()}`} /></>;
}
export function FemPaBoard({ v, room }: BoardProps) {
  const [, t] = useState(0), nm = P(room, v.turn).name; useEffect(() => { if (v.phase !== 'tid') return; const i = setInterval(() => t((x) => x + 1), 60); return () => clearInterval(i); }, [v.phase]);
  const kvar = v.phase === 'tid' ? Math.min(v.n, Math.max(0, (v.ends - nu()) / 1000)) : 0;
  return <div class="femp"><div class="niva">{[5, 4, 3, 2, 1].map((n) => <b key={n} class={cx(n === v.n && 'nu', n > v.n && 'klar')}>{n}</b>)}</div><div class="snamn"><Dot p={P(room, v.turn)} size={70} /><h2>{nm}</h2><mark>{plural(6 - v.n, 'klunk', 'klunkar')}</mark></div><h1 class={cx((v.ask ?? '').length > 26 && 'lang')}>{v.phase === 'redo' ? `${ORD[v.n]} på ${v.n === 1 ? 'en sekund' : `${ORD[v.n].toLowerCase()} sekunder`}` : v.phase === 'visa' || v.phase === 'over' ? v.last : `${ORD[v.n]} ${v.ask}`}</h1>{v.phase === 'tid' ? <div class="tidrad"><i style={{ transform: `scaleX(${kvar / v.n})` }} /><strong>{kvar.toFixed(1).replace('.', ',')}</strong></div> : v.phase === 'dom' ? <><Say big>Hann {nm}? Döm på mobilen.</Say><Klara room={room} pids={v.pids.filter((p: string) => p !== v.turn)} done={v.done} label="har dömt" /></> : <><Say big>{v.phase === 'redo' ? `Tema: ${v.tema.toLowerCase()}. ${nm} startar på mobilen.` : v.ask ? `${ORD[v.n]} ${v.ask}` : ''}</Say><Sips v={v} room={room} hot={v.turn} /></>}</div>;
}

// ---------- Tvärtom ----------
const GOR = { farg: 'Tryck på färgen', ord: 'Tryck på ordet' } as Record<string, string>;
export function TvartPhone({ v, room, me, send }: PhoneProps) {
  const small = `Runda ${v.round} av ${v.rounds}`, klar = v.done.includes(me);
  if (v.phase === 'visa') { const d = v.dricker[me], m = v.svar?.[me]; return <><Rubrik small={small} text={v.snabbast === me ? 'Snabbast!' : d === 2 ? (v.tjuv.includes(me) ? 'Tjuvstart!' : m ? 'Fel!' : 'För sent!') : d ? 'Långsammast!' : 'Rätt!'} /><Say big>{d ? `Drick ${d}.` : 'Du klarade dig.'}{m ? ` ${(m.ms / 1000).toFixed(2).replace('.', ',')} s` : ''}</Say><Say>{v.last}</Say><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Nästa'} /></>; }
  return <><Rubrik small={small} text={GOR[v.efter]} /><div class="tknapp">{v.ordning.map((i: number) => <button key={i} disabled={klar} style={{ background: FARGER[i][2], color: i === 3 ? '#21140D' : '#fff' }} onPointerDown={() => send({ t: 'tryck', v: i, r: v.round })}>{FARGER[i][1]}</button>)}</div><Say>{klar ? (v.tjuv.includes(me) ? 'Tjuvstart! Du är ute den här rundan.' : 'Tryckt!') : v.phase === 'redo' ? 'Titta på TV:n. Tryck inte än.' : 'Nu!'}</Say></>;
}
export function TvartBoard({ v, room }: BoardProps) {
  const ratt = v.phase === 'visa' || v.phase === 'over' ? (v.efter === 'farg' ? v.farg : v.ord) : null;
  return <div class="tvb"><div class="tvad">{GOR[v.efter]}</div><div class={cx('truta', v.phase === 'redo' && 'vantar')}>{v.ord === null ? <b class="vant">Vänta</b> : <b style={{ color: FARGER[v.farg][2] }}>{FARGER[v.ord][1]}</b>}</div>{ratt !== null ? <><Say big>Rätt var {FARGER[ratt][1].toLowerCase()}. {v.last}</Say><div class="roster">{v.pids.map((p: string) => <span key={p} class={cx(!v.dricker[p] && 'ok')}><Dot p={P(room, p)} size={32} /><b>{v.dricker[p] ? `Dricker ${v.dricker[p]}` : v.snabbast === p ? 'Snabbast' : 'Rätt'}</b></span>)}</div></> : <Klara room={room} pids={v.pids} done={v.done} label="har tryckt" />}</div>;
}

// ---------- Musikstoppet ----------
const Dansare = ({ fryst }: { fryst: boolean }) => <svg class={cx('dansare', fryst && 'fryst')} viewBox="0 0 200 260" aria-hidden="true"><g class="d1"><circle cx="100" cy="42" r="27" fill="#F7EBD0" /><path d="M76 34Q100 6 126 34Q112 26 100 28Q88 26 76 34Z" fill="#21140D" /><path d="M86 42h9M106 42h9" stroke="#21140D" stroke-width="7" stroke-linecap="round" /><path d="M72 76H128L120 160H80Z" fill="#F2B01E" /></g><g fill="none" stroke="#F7EBD0" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"><path class="d2" d="M78 86L44 64L58 26" /><path class="d3" d="M122 86L158 108L142 142" /></g><g fill="none" stroke="#E5531A" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"><path class="d4" d="M92 160L74 202L86 246" /><path class="d5" d="M108 160L132 200L120 246" /></g></svg>;
export function MusikPhone({ v, room, me, send }: PhoneProps) {
  const small = `Runda ${v.round} av ${v.rounds}`, tjuv = v.tjuv.includes(me), klar = v.tryckt.includes(me);
  if (v.phase === 'redo') return <><Rubrik small={small} text={v.turn === me ? 'Du är dj' : 'Ställ er upp!'} />{v.turn === me ? <><Say big>Starta när alla står upp.</Say><button class="buzzer" onClick={() => send({ t: 'start' })}>Starta musiken</button></> : <Say big>{P(room, v.turn).name} startar musiken.</Say>}<Say>Har TV:n inget ljud? Öppna Meny, Ljud och välj den här mobilen som högtalare.</Say></>;
  if (v.phase === 'visa') return <><Rubrik small={small} text={v.last} /><Say big>{v.sist.includes(me) ? 'Drick 3.' : tjuv ? 'Du tjuvstartade.' : 'Du klarade dig!'}</Say><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Nästa låt'} /></>;
  return <><Rubrik small={small} text={tjuv ? 'Tjuvstart!' : klar ? 'Du hann!' : v.phase === 'stopp' ? 'Stopp!' : 'Dansa!'} /><button class={cx('buzzer lava', v.phase === 'stopp' && !tjuv && !klar && 'nu')} disabled={tjuv || klar} onPointerDown={() => send({ t: 'tryck', r: v.round })}>{tjuv ? 'Ute' : klar ? 'Klar' : v.phase === 'stopp' ? 'Tryck!' : 'Vänta'}</button></>;
}
export function MusikBoard({ v, room }: BoardProps) {
  const dans = v.phase === 'dans', stopp = v.phase === 'stopp';
  return <div class={cx('disko', dans && 'dans', stopp && 'stopp')}>{dans && <div class="ljus" aria-hidden="true"><i /><i /><i /><i /></div>}<Dansare fryst={!dans} /><div><Say>Runda {v.round} av {v.rounds}</Say><h1 class={cx(v.phase === 'visa' && 'lang')}>{stopp ? 'Stopp!' : dans ? 'Dansa!' : v.phase === 'redo' ? 'Alla upp!' : v.last}</h1><Say big>{stopp ? 'Tryck på mobilen' : dans ? v.last ?? 'Tryck inte förrän det står Stopp' : v.phase === 'redo' ? `${P(room, v.turn).name} startar musiken` : 'Sist dricker 3'}</Say>{stopp ? <Klara room={room} pids={v.pids} done={v.tryckt} label="har tryckt" /> : !dans && <Sips v={v} room={room} />}</div><Dansare fryst={!dans} /></div>;
}

// ---------- Piskan ----------
const Piska = ({ smal }: { smal: boolean }) => <svg class={cx('piska', smal && 'smal')} viewBox="0 0 420 300" aria-hidden="true"><path d="M34 282L92 196" stroke="#5A3626" stroke-width="24" stroke-linecap="round" /><path d="M40 273L60 243" stroke="#F2B01E" stroke-width="26" /><path class="rem" d={smal ? 'M92 196C150 110 250 190 396 60' : 'M92 196C70 90 190 30 250 90S210 210 160 150S250 20 330 70'} fill="none" stroke="#F7EBD0" stroke-width="9" stroke-linecap="round" />{smal && <path d="M396 60l-30 -34M396 60l4 -48M396 60l20 -30M396 60l14 22" stroke="#8C2130" stroke-width="9" stroke-linecap="round" />}</svg>;
export function PiskanPhone({ v, room, me, send }: PhoneProps) {
  const har = v.har === me, nm = P(room, v.har).name, left = useLeft(v.ends || undefined), andra = v.pids.filter((p: string) => p !== me), small = v.ends ? `${mmss(left)} kvar av låten` : 'Alla behöver plats att svinga';
  if (v.phase === 'redo') return <><Rubrik small={small} text={har ? 'Du har piskan' : `${nm} har piskan`} />{har ? <><Say big>Snurra armen i luften. Tryck på någon precis när det smäller på TV:n.</Say><button class="buzzer" onClick={() => send({ t: 'start' })}>Starta låten</button></> : <Say big>Håll dig väl med {nm}.</Say>}</>;
  if (!har) return <><Rubrik small={small} text={v.phase === 'traff' ? v.last : `${nm} snurrar piskan`} /><Say big>{v.phase === 'pisk' ? 'Det smäller!' : v.fran === me ? 'Snyggt!' : 'Blir det du?'}</Say></>;
  return <><Rubrik small={small} text={v.phase === 'traff' ? (v.miss ?? 'Du blev piskad!') : v.phase === 'pisk' ? 'NU!' : 'Vänta på smällen'} />{v.phase === 'traff' ? <Say big>{v.miss ? 'Drick 2, du har kvar piskan.' : 'Drick 1. Nu är piskan din.'}</Say> : <div class={cx('piskval', v.phase === 'pisk' && 'nu')}>{andra.map((p: string) => <button key={p} onPointerDown={() => send({ t: 'pisk', p, n: v.n })}><Dot p={P(room, p)} size={38} /><b>{P(room, p).name}</b></button>)}</div>}</>;
}
export function PiskanBoard({ v, room }: BoardProps) {
  const left = useLeft(v.ends || undefined), smal = v.phase === 'pisk', nm = P(room, v.har).name;
  return <div class={cx('pskb', smal && 'smaller')}><Piska smal={smal || v.phase === 'traff'} /><div><Say>{v.ends ? `${mmss(left)} kvar av låten` : 'Ställ er i ring'}</Say><h1 class={cx(!smal && (v.phase === 'traff' || v.phase === 'over' ? (v.last ?? '').length > 22 : nm.length > 9) && 'lang')}>{smal ? 'Pisk!' : v.phase === 'traff' || v.phase === 'over' ? v.last : nm}</h1><Say big>{smal ? `${nm}, välj någon!` : v.phase === 'traff' ? (v.miss ?? `Nu har ${nm} piskan`) : v.phase === 'redo' ? 'har piskan och startar låten' : 'snurrar piskan'}</Say>{!smal && <Sips v={v} room={room} hot={v.har} />}</div></div>;
}

// ---------- Högre lägre ----------
export function HogrePhone({ v, room, me, send }: PhoneProps) {
  const tur = v.turn === me, nm = P(room, v.turn).name, c = v.rad[v.rad.length - 1], small = `${v.left} kort kvar, kedjan är ${v.kedja}`;
  const kort = <div class="minkort"><K key={c + v.left} c={c} w={118} cls="vand" /></div>;
  if (!tur || v.phase !== 'val') return <><Rubrik small={small} text={v.last ?? `${nm} gissar`} />{kort}<Mina v={v} me={me} /></>;
  return <><Rubrik small={small} text="Högre eller lägre?" />{kort}<div class="storval"><button class="v-over" onClick={() => send({ t: 'g', v: 'over' })}>Högre</button><button class="v-under" onClick={() => send({ t: 'g', v: 'under' })}>Lägre</button></div><Say>Fel kostar {plural(v.kedja + 1, 'klunk', 'klunkar')}.{v.egna < 3 ? ` ${3 - v.egna} rätt till innan du får skicka vidare.` : ''}</Say>{v.egna >= 3 && <Actions><Btn kind="quiet" onClick={() => send({ t: 'pass' })}>Skicka vidare kedjan</Btn></Actions>}</>;
}
export function HogreBoard({ v, room }: BoardProps) {
  const nm = P(room, v.turn).name, rad = v.rad as string[], full = v.pids.length > 8, stor = full ? 128 : 170;
  return <div class={cx('hogb', full && 'full')}><div class="bpott"><span>Kedjan</span><strong key={v.kedja}>{v.kedja}</strong><Say>Rekord {v.rekord}</Say></div><div class="hmid"><h1 class={cx((v.last ?? '').length > 24 && 'lang')}>{v.last ?? `${nm} börjar`}</h1><div class="hrad2">{rad.slice(0, -1).slice(-4).map((c, i, l) => <div key={c} style={{ opacity: 0.35 + (i / l.length) * 0.5 }}><K c={c} w={full ? 62 : 78} /></div>)}<K key={rad[rad.length - 1]} c={rad[rad.length - 1]} w={stor} cls="vand nu" /><div class={cx(v.spann && 'skaka')}><K c="?" w={stor} /></div></div><Say big>{v.phase === 'val' ? `${nm}: högre eller lägre?` : v.phase === 'vand' ? 'Kortet vänds…' : ' '}</Say></div><div class="kvark"><b>{v.left}</b><span>kort kvar</span></div><Sips v={v} room={room} hot={v.turn} /></div>;
}
