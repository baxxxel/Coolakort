import { useEffect, useState } from 'preact/hooks';
import { clock } from '../net';
import { Pic, Rita } from '../rit';
import { Actions, BoardProps, Btn, Dot, Next, P, PhoneProps, Say, Scores, cx, plural } from '../ui';

/** Sekunder kvar till en tidpunkt på servern. */
export function useLeft(ends: number | undefined) {
  const [, t] = useState(0); useEffect(() => { if (!ends) return; const i = setInterval(() => t((x) => x + 1), 250); return () => clearInterval(i); }, [ends]);
  return ends ? Math.max(0, Math.ceil((ends - Date.now() - clock.skew) / 1000)) : 0;
}
export const mmss = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
const who = (room: any, ids: string[]) => ids.map((p) => P(room, p).name).join(', ').replace(/, ([^,]*)$/, ' och $1');
export const Klara = ({ room, pids, done, label = 'klara' }: { room: any; pids: string[]; done: string[]; label?: string }) => <div class="klara">{pids.map((p) => <span key={p} class={cx(done.includes(p) && 'ok')}><Dot p={P(room, p)} size={34} /></span>)}<b>{done.length} av {pids.length} {label}</b></div>;
export const scores = (v: any) => [...v.pids].sort((a: string, b: string) => v.scores[b] - v.scores[a]).map((pid: string) => ({ pid, txt: `${String(v.scores[pid]).replace('-', '−')} p`, sub: v.gained?.[pid] ? `${v.gained[pid] > 0 ? '+' : '−'}${Math.abs(v.gained[pid])}` : '', hot: v.gained?.[pid] > 0 }));
function Skriv({ id, max, placeholder, label = 'Skicka', onSend }: { id: string; max: number; placeholder: string; label?: string; onSend: (t: string) => void }) {
  const [t, setT] = useState(''); useEffect(() => setT(''), [id]);
  return <form class="skriv" onSubmit={(e) => { e.preventDefault(); if (t.trim()) onSend(t); }}><textarea rows={max > 40 ? 3 : 1} maxLength={max} value={t} placeholder={placeholder} aria-label={placeholder} enterkeyhint="send" onInput={(e) => setT((e.target as HTMLTextAreaElement).value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (t.trim()) onSend(t); } }} /><Actions><Btn kind="main" disabled={!t.trim()} onClick={() => onSend(t)}>{label}</Btn></Actions></form>;
}
export const Valj = ({ room, ids, sel, set }: { room: any; ids: string[]; sel: string | null; set: (p: string) => void }) => <div class="valj">{ids.map((p) => <button key={p} class={cx(sel === p && 'on')} onClick={() => set(p)}><Dot p={P(room, p)} size={34} /><b>{P(room, p).name}</b></button>)}</div>;
const ABC = 'ABCDEFGHIJKLMNOP';

// ---------- Rappakalja ----------
export function RappPhone({ v, room, send }: PhoneProps) {
  const [sel, setSel] = useState<number | null>(null); useEffect(() => setSel(null), [v.phase, v.round]);
  const head = <div class="jround"><h2>{v.word}</h2><p>{v.fun ? 'Skriv det roligaste svaret' : 'Vad betyder ordet?'}</p></div>;
  if (v.phase === 'write') return <>{head}{v.mine ? <><Say big>”{v.mine}”</Say><Klara room={room} pids={v.pids} done={v.done} /></> : <Skriv id={`${v.round}`} max={90} placeholder={v.fun ? 'Ditt svar' : 'Hitta på en förklaring'} onSend={(text) => send({ t: 'write', text })} />}</>;
  if (v.phase === 'vote') return <>{head}<div class="svar">{v.opts.map((o: any, i: number) => <button key={i} disabled={o.own || v.vote !== null} class={cx((v.vote ?? sel) === i && 'on')} onClick={() => setSel(i)}><b>{ABC[i]}</b><span>{o.text}{o.own && <small>Ditt svar</small>}</span></button>)}</div>{v.vote === null ? <Actions><Btn kind="main" disabled={sel === null} onClick={() => send({ t: 'vote', i: sel })}>{sel === null ? 'Välj ett svar' : `Rösta på ${ABC[sel]}`}</Btn></Actions> : <Klara room={room} pids={v.pids} done={v.done} label="har röstat" />}</>;
  return <>{head}{v.truth && <Say big>{v.truth}</Say>}<Scores room={room} rows={scores(v)} title={`Runda ${v.round} av ${v.rounds}`} /><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Nästa ord'} /></>;
}
export function RappBoard({ v, room }: BoardProps) {
  const open = v.phase === 'reveal' || v.phase === 'over';
  if (v.phase === 'write') return <div class="fmid"><Say>{v.fun ? 'Skriv det roligaste svaret på mobilen' : 'Hitta på en förklaring på mobilen'}</Say><h1 class={cx(v.word.length > 16 && 'long')}>{v.word}</h1><Klara room={room} pids={v.pids} done={v.done} /></div>;
  return (
    <div class="fsvar"><h1>{v.word}</h1>
      <div class={cx('lista', v.opts.length > 7 && 'two')}>{v.opts.map((o: any, i: number) => <div key={i} class={cx(o.truth && 'ratt', open && v.fun && o.votes.length === Math.max(...v.opts.map((x: any) => x.votes.length)) && o.votes.length > 0 && 'ratt')}><b>{ABC[i]}</b><span>{o.text}{open && <small>{o.truth ? 'Rätt svar' : who(room, o.by)}</small>}</span>{open && <i>{o.votes.map((p: string) => <Dot key={p} p={P(room, p)} size={30} />)}</i>}</div>)}</div>
      {open ? <Say>{v.last ?? 'Prickarna visar vem som röstade'}</Say> : <Klara room={room} pids={v.pids} done={v.done} label="har röstat" />}
    </div>
  );
}

// ---------- Klotterviskan ----------
export function KlotterPhone({ v, room, me, send }: PhoneProps) {
  const [pic, setPic] = useState('');
  if (v.phase === 'show') {
    const it = v.items[v.items.length - 1], L = v.likes[`${v.ci}.${v.ii}`] ?? [], end = v.ii === v.len - 1;
    return <><h2 class="title">Kedja {v.ci + 1} av {v.n}</h2><Say>{it.by ? `${P(room, it.by).name} ${it.kind === 'bild' ? 'ritade det här' : 'gissade'}` : `Ordet som ${P(room, v.pids[v.ci]).name} fick`}</Say>{it.kind === 'bild' ? <Pic v={it.v} /> : <Say big>”{it.v}”</Say>}
      {it.by && it.by !== me && <button class={cx('gilla', L.includes(me) && 'on')} aria-pressed={L.includes(me)} onClick={() => send({ t: 'like' })}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 15 2 12 2 8C2 3 9 2 12 7C15 2 22 3 22 8C22 12 19 15 12 21Z" /></svg>{L.length ? plural(L.length, 'hjärta', 'hjärtan') : 'Ge ett hjärta'}</button>}
      <Actions><Btn kind="main" onClick={() => send({ t: 'next', at: `${v.ci}.${v.ii}` })}>{!end ? 'Visa nästa' : v.ci < v.n - 1 ? 'Nästa kedja' : 'Visa resultatet'}</Btn></Actions></>;
  }
  if (!v.task) return <><h2 class="title">Skickat!</h2><Klara room={room} pids={v.pids} done={v.done} /></>;
  const id = `${room.code}${room.game!.key}.${v.step}`, s = v.task.show;
  if (v.step < 0) return <><h2 class="title">Hitta på något att rita</h2><Say>Till exempel ”älg på rulltrappa”.</Say><Skriv id={id} max={50} placeholder="Ditt ord" onSend={(t) => send({ t: 'send', v: t })} /></>;
  if (v.draw) return <><div class="jround"><p>Rita, utan bokstäver och siffror</p><h2>{s.v}</h2></div><Rita key={id} id={id} onChange={setPic} /><Actions><Btn kind="main" disabled={!pic} onClick={() => send({ t: 'send', v: pic })}>Skicka teckningen</Btn></Actions></>;
  return <><h2 class="title">Vad är det här?</h2><Pic v={s.v} /><Skriv id={id} max={50} placeholder="Din gissning" onSend={(t) => send({ t: 'send', v: t })} /></>;
}
export function KlotterBoard({ v, room }: BoardProps) {
  if (v.phase === 'work') return <div class="fmid"><Say>Steg {v.step + 1} av {v.steps}</Say><h1>{v.step < 0 ? 'Hitta på ett ord' : v.draw ? 'Rita!' : 'Gissa!'}</h1><Klara room={room} pids={v.pids} done={v.done} /></div>;
  const it = v.items[v.items.length - 1], prev = v.items.slice(-4, -1), L = v.likes[`${v.ci}.${v.ii}`] ?? [];
  return (
    <div class="kshow"><div class="fore"><h3>{P(room, v.pids[v.ci]).name}s ord</h3>{prev.map((x: any, i: number) => <div key={i}>{x.kind === 'bild' ? <Pic v={x.v} /> : <b>{x.v}</b>}</div>)}</div>
      <div class="nu2" key={`${v.ci}.${v.ii}`}>{it.kind === 'bild' ? <Pic v={it.v} /> : <h1 class={cx(it.v.length > 16 && 'long')}>{it.v}</h1>}</div>
      <div class="vem2">{it.by ? <><Dot p={P(room, it.by)} size={64} /><b>{P(room, it.by).name}</b><Say>{it.kind === 'bild' ? 'ritade' : 'gissade'}</Say></> : <Say big>Så här började det</Say>}{L.length > 0 && <strong>{L.length} ♥</strong>}</div></div>
  );
}

// ---------- Bedragaren ----------
export function BedragPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [peek, setPeek] = useState(true), [sel, setSel] = useState<string | null>(null); useEffect(() => { setSel(null); setPeek(true); }, [v.phase, v.round]);
  if (v.phase === 'reveal') return <><Say big>{v.last}</Say><Say>Ordet var <b>{v.word}</b>. {who(room, v.bad)} var {v.bad.length > 1 ? 'bedragare' : 'bedragaren'}.</Say><Scores room={room} rows={scores(v)} title={`Runda ${v.round} av ${v.rounds}`} /><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Nästa runda'} /></>;
  const card = <button class={cx('hemlig', peek && v.imp && 'bad')} onClick={() => setPeek(!peek)}>{peek ? <><small>{v.imp ? (v.topic ? `Ämne: ${v.topic}` : 'Du får inget ord') : `Ämne: ${v.topic}`}</small><b>{v.imp ? 'Du är bedragaren' : v.word}</b></> : <b>Dolt</b>}<small>{peek ? 'Tryck för att dölja' : 'Tryck för att visa'}</small></button>;
  if (v.phase === 'talk') return <>{card}<Say>{v.imp ? 'Lyssna på de andra och säg något som passar in.' : 'Säg ett ord som hör ihop med ordet, men avslöja det inte för bedragaren.'}</Say><Say>Du är nummer <b>{v.order.indexOf(me) + 1}</b> i turordningen.</Say><Actions><Btn onClick={() => send({ t: 'tovote' })}>Alla är klara, börja rösta</Btn></Actions></>;
  if (v.phase === 'vote') return <><h2 class="title">Vem är bedragaren?</h2>{v.vote ? <Klara room={room} pids={v.pids} done={v.voted} label="har röstat" /> : <><Valj room={room} ids={v.pids.filter((p: string) => p !== me)} sel={sel} set={setSel} /><Actions><Btn kind="main" disabled={!sel} onClick={() => send({ t: 'vote', p: sel })}>{sel ? `Rösta på ${P(room, sel).name}` : 'Välj en person'}</Btn></Actions></>}</>;
  if (myTurn) return <><h2 class="title">Du blev avslöjad!</h2><Say>Gissa rätt ord för att rädda ett poäng.</Say><div class="svar">{v.opts.map((w: string) => <button key={w} class={cx(sel === w && 'on')} onClick={() => setSel(w)}><span>{w}</span></button>)}</div><Actions><Btn kind="main" disabled={!sel} onClick={() => send({ t: 'guess', w: sel })}>{sel ? `Gissa ${sel}` : 'Välj ett ord'}</Btn></Actions></>;
  return <Say big>{P(room, v.out).name} är avslöjad och får gissa ordet.</Say>;
}
export function BedragBoard({ v, room }: BoardProps) {
  if (v.phase === 'talk') return <div class="fmid"><h1>Säg ett ord var</h1><div class="ordning">{v.order.map((p: string, i: number) => <span key={p}><em>{i + 1}</em><Dot p={P(room, p)} size={44} /><b>{P(room, p).name}</b></span>)}</div><Say>{v.count > 1 ? 'Två av er är bedragare.' : 'En av er är bedragaren.'} {v.topic && `Ämnet är ${v.topic.toLowerCase()}.`} Kör gärna två varv innan ni röstar.</Say></div>;
  if (v.phase === 'vote') return <div class="fmid"><h1>Vem är bedragaren?</h1><Klara room={room} pids={v.pids} done={v.voted} label="har röstat" /></div>;
  if (v.phase === 'guess') return <div class="fmid"><Dot p={P(room, v.out)} size={110} /><h1>{P(room, v.out).name}</h1><Say big>är avslöjad och får en chans att gissa ordet</Say></div>;
  return <div class="result"><div><Say big>{v.last}</Say><h1>{v.word}</h1><Say>{who(room, v.bad)} var {v.bad.length > 1 ? 'bedragare' : 'bedragaren'}{v.guess ? ` och gissade ${v.guess}` : ''}</Say><div class="rost">{v.pids.map((p: string) => { const n = v.pids.filter((x: string) => v.votes[x] === p); return n.length > 0 && <span key={p}><b>{P(room, p).name}</b>{n.map((x: string) => <Dot key={x} p={P(room, x)} size={30} />)}</span>; })}</div></div><Scores room={room} rows={scores(v)} title={`Runda ${v.round} av ${v.rounds}`} /></div>;
}

// ---------- Spyfall ----------
export function SpyPhone({ v, room, me, send }: PhoneProps) {
  const [mode, setMode] = useState<'' | 'anklaga' | 'gissa'>(''), [sel, setSel] = useState<string | null>(null), [peek, setPeek] = useState(true), [cut, setCut] = useState<string[]>([]), left = useLeft(v.phase === 'play' ? v.ends : undefined);
  useEffect(() => { setMode(''); setSel(null); }, [v.phase]); useEffect(() => { setCut([]); setPeek(true); }, [v.round]);
  if (v.phase === 'reveal') return <><Say big>{v.last}</Say><Say>Platsen var <b>{v.place}</b> och {P(room, v.spy).name} var spionen.</Say><Scores room={room} rows={scores(v)} title={`Runda ${v.round} av ${v.rounds}`} /><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Nästa runda'} /></>;
  const others = v.pids.filter((p: string) => p !== me);
  if (v.phase === 'accuse') return me === v.who ? <Say big>{P(room, v.by).name} anklagar dig. De andra röstar.</Say> : <><h2 class="title">Är {P(room, v.who).name} spionen?</h2><Say>{P(room, v.by).name} anklagar. Alla måste vara överens.</Say>{v.vote ? <Klara room={room} pids={v.pids.filter((p: string) => p !== v.who)} done={v.voted} label="har röstat" /> : <Actions><div class="row3"><Btn onClick={() => send({ t: 'vote', v: 'nej' })}>Nej</Btn><Btn kind="main" onClick={() => send({ t: 'vote', v: 'ja' })}>Ja</Btn></div></Actions>}</>;
  if (mode === 'gissa') return <><h2 class="title">Var är ni?</h2><Say>Du har en gissning. Fel svar och rundan är förlorad.</Say><div class="platser">{v.places.map((x: string) => <button key={x} class={cx(sel === x && 'on')} onClick={() => setSel(x)}>{x}</button>)}</div><Actions><div class="row3"><Btn kind="quiet" onClick={() => setMode('')}>Tillbaka</Btn><Btn kind="main" disabled={!sel} onClick={() => send({ t: 'place', p: sel })}>{sel ? `Gissa ${sel}` : 'Välj plats'}</Btn></div></Actions></>;
  if (v.phase === 'final' || mode === 'anklaga') return <><h2 class="title">{v.phase === 'final' ? 'Tiden är ute. Vem är spionen?' : 'Vem anklagar du?'}</h2>{v.phase === 'final' && v.vote ? <Klara room={room} pids={v.pids} done={v.voted} label="har röstat" /> : <><Valj room={room} ids={others} sel={sel} set={setSel} /><Actions><div class="row3">{mode && <Btn kind="quiet" onClick={() => setMode('')}>Tillbaka</Btn>}<Btn kind="main" disabled={!sel} onClick={() => send(v.phase === 'final' ? { t: 'vote', v: sel } : { t: 'accuse', p: sel })}>{!sel ? 'Välj en person' : v.phase === 'final' ? `Rösta på ${P(room, sel).name}` : `Anklaga ${P(room, sel).name}`}</Btn></div></Actions></>}</>;
  return (
    <>
      <button class={cx('hemlig', peek && v.isSpy && 'bad')} onClick={() => setPeek(!peek)}><small>{peek ? (v.isSpy ? 'Lista ut platsen utan att avslöja dig' : 'Ni är på') : ''}</small><b>{!peek ? 'Dolt' : v.isSpy ? 'Du är spionen' : v.place}</b><small>{peek ? 'Tryck för att dölja' : 'Tryck för att visa'}</small></button>
      <Say>{P(room, v.first).name} börjar fråga. {mmss(left)} kvar.</Say>
      <div class="opt"><span>Möjliga platser, tryck för att stryka</span><div class="platser">{v.places.map((x: string) => <button key={x} class={cx(cut.includes(x) && 'cut')} onClick={() => setCut(cut.includes(x) ? cut.filter((y) => y !== x) : [...cut, x])}>{x}</button>)}</div></div>
      <Actions><div class="row3"><Btn disabled={v.accused.includes(me)} onClick={() => setMode('anklaga')}>{v.accused.includes(me) ? 'Du har anklagat' : 'Anklaga'}</Btn>{v.isSpy && <Btn kind="main" onClick={() => setMode('gissa')}>Gissa platsen</Btn>}</div></Actions>
    </>
  );
}
export function SpyBoard({ v, room }: BoardProps) {
  const left = useLeft(v.phase === 'play' ? v.ends : undefined);
  if (v.phase === 'reveal') return <div class="result"><div><Say big>{v.last}</Say><h1>{v.place}</h1><Say>{P(room, v.spy).name} var spionen</Say></div><Scores room={room} rows={scores(v)} title={`Runda ${v.round} av ${v.rounds}`} /></div>;
  if (v.phase === 'accuse') return <div class="fmid"><Say big>{P(room, v.by).name} anklagar</Say><h1>{P(room, v.who).name}</h1><div class="rost">{v.pids.filter((p: string) => p !== v.who).map((p: string) => <span key={p}><Dot p={P(room, p)} size={40} /><b>{v.votes[p] === 'ja' ? 'Ja' : v.votes[p] === 'nej' ? 'Nej' : '…'}</b></span>)}</div><Say>Alla måste vara överens</Say></div>;
  return <div class="spion"><div><strong class={cx(v.phase === 'play' && left < 31 && 'brad')}>{v.phase === 'final' ? 'Rösta!' : mmss(left)}</strong><Say big>{v.phase === 'final' ? 'Vem är spionen?' : `${P(room, v.first).name} börjar fråga`}</Say>{v.phase === 'final' && <Klara room={room} pids={v.pids} done={v.voted} label="har röstat" />}{v.last && v.phase === 'play' && <Say>{v.last}</Say>}</div><ul>{v.places.map((x: string) => <li key={x}>{x}</li>)}</ul></div>;
}

// ---------- Herd Mentality ----------
export function FlockPhone({ v, room, me, send }: PhoneProps) {
  const [sel, setSel] = useState<string | null>(null); useEffect(() => setSel(null), [v.phase, v.round]);
  const head = <div class="jround"><h2>{v.q}</h2></div>, i = v.groups.findIndex((g: string[]) => g[0] === sel);
  if (v.phase === 'write') return <>{head}{v.mine ? <><Say big>”{v.mine}”</Say><Klara room={room} pids={v.pids} done={v.done} /></> : <Skriv id={`${v.round}`} max={30} placeholder="Vad svarar flocken?" onSend={(text) => send({ t: 'write', text })} />}</>;
  if (v.phase === 'judge') return <>{head}<Say>{i >= 0 ? 'Tryck på gruppen som betyder samma sak.' : 'Betyder två svar samma sak? Tryck på dem efter varandra så slås de ihop.'}</Say><div class="svar">{v.groups.map((g: string[], k: number) => <button key={g.join()} class={cx(sel === g[0] && 'on')} onClick={() => { if (i >= 0 && i !== k) { send({ t: 'merge', a: i, b: k }); setSel(null); } else setSel(sel === g[0] ? null : g[0]); }}><b>{g.length}</b><span>{[...new Set(g.map((p) => v.texts[p]))].join(' / ')}<small>{who(room, g)}</small></span></button>)}</div><Actions><div class="row3">{i >= 0 && v.groups[i].length > 1 && <Btn kind="quiet" onClick={() => { send({ t: 'split', a: i }); setSel(null); }}>Dela upp</Btn>}<Btn kind="main" onClick={() => send({ t: 'ok' })}>Grupperna stämmer</Btn></div></Actions></>;
  return <>{head}<Say big>{v.last}</Say>{v.gained.includes(me) && <Say>Du fick 1 poäng.</Say>}{v.cow && <Say>{P(room, v.cow).name} har den rosa kon.</Say>}<Scores room={room} rows={flockRows(v)} title={`Först till ${v.goal}`} /><Next send={send} label="Nästa fråga" /></>;
}
const Ko = () => <svg class="ko" viewBox="0 0 48 34" role="img" aria-label="Rosa kon"><path d="M9 12H36Q41 12 41 18V24H9Z" fill="#E98BB0" /><path d="M12 23V32H16V23M33 23V32H37V23" fill="#E98BB0" /><path d="M34 6L46 8L45 18L37 19L33 13Z" fill="#E98BB0" /><path d="M34 7L30 5M44 8L47 5" stroke="#F7EBD0" stroke-width="2.4" stroke-linecap="round" /><path d="M41 15L46 15L45 19H40Z" fill="#F7CBD9" /><circle cx="40" cy="11" r="1.3" fill="#21140D" /><path d="M16 13Q22 13 21 18Q16 20 15 16ZM27 17Q32 16 31 21Q27 22 26 19Z" fill="#8C2130" /><path d="M9 14Q4 15 5 22" stroke="#E98BB0" stroke-width="2.4" fill="none" /></svg>;
const flockRows = (v: any) => [...v.pids].sort((a: string, b: string) => v.scores[b] - v.scores[a]).map((pid: string) => ({ pid, txt: `${v.scores[pid]} p`, sub: v.cow === pid ? <Ko /> : '', hot: v.gained.includes(pid) }));
export function FlockBoard({ v, room }: BoardProps) {
  if (v.phase === 'write') return <div class="fmid"><Say>Svara som flocken</Say><h1 class="long">{v.q}</h1><Klara room={room} pids={v.pids} done={v.done} />{v.cow && <Say><Ko /> {P(room, v.cow).name} har den rosa kon</Say>}</div>;
  return <div class="fgrupp"><div><h1 class="long">{v.q}</h1><div class={cx('lista', v.groups.length > 6 && 'two')}>{v.groups.map((g: string[]) => <div key={g.join()} class={cx(v.phase !== 'judge' && g.some((p) => v.gained.includes(p)) && 'ratt')}><b>{g.length}</b><span>{[...new Set(g.map((p) => v.texts[p]))].join(' / ')}</span><i>{g.map((p) => <Dot key={p} p={P(room, p)} size={30} />)}</i></div>)}</div><Say>{v.phase === 'judge' ? 'Slå ihop svar som betyder samma sak på mobilen' : v.last}</Say></div>{v.phase !== 'judge' && <Scores room={room} rows={flockRows(v)} title={`Först till ${v.goal}`} />}</div>;
}

// ---------- Buzzer ----------
export function BuzzPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const left = useLeft(v.phase === 'reveal' ? undefined : v.ends);
  const head = <div class="jround"><p>{v.topic}, fråga {v.round} av {v.rounds}</p><h2 class="fraga">{v.q}</h2></div>;
  const alt = (on: boolean) => <div class="alt">{v.opts.map((o: string, i: number) => <button key={o} disabled={!on} class={cx('a' + i, v.right && (o === v.right ? 'ratt' : 'fel'), v.mine === i && 'min')} onClick={() => send({ t: 'pick', i })}>{o}</button>)}</div>;
  if (v.phase === 'reveal') return <>{head}{alt(false)}<Say>{v.last}</Say><div class="facts"><span>Dina poäng <b>{v.scores[me]}</b></span><span>Den här frågan <b>{v.gained[me] > 0 ? '+' : v.gained[me] < 0 ? '−' : ''}{Math.abs(v.gained[me])}</b></span></div><Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Nästa fråga'} /></>;
  if (v.alla) return <>{head}{alt(v.mine === null)}<Say>{v.mine === null ? `${left} sekunder kvar` : 'Låst! Väntar på de andra.'}</Say></>;
  if (v.phase === 'answer') return <>{head}{myTurn ? <>{alt(true)}<Say big>{left} sekunder</Say></> : <Say big>{P(room, v.who).name} svarar</Say>}</>;
  return <>{head}<button class="buzzer" disabled={v.locked.includes(me)} onPointerDown={() => send({ t: 'buzz' })} onKeyDown={(e) => e.key === 'Enter' && send({ t: 'buzz' })}>{v.locked.includes(me) ? 'Du svarade fel' : 'Tryck!'}</button></>;
}
export function BuzzBoard({ v, room }: BoardProps) {
  const left = useLeft(v.phase === 'reveal' ? undefined : v.ends);
  return (
    <div class="quiz"><div><Say>{v.topic}, fråga {v.round} av {v.rounds}</Say><h1>{v.q}</h1>
      {v.opts ? <div class="alt">{v.opts.map((o: string, i: number) => <div key={o} class={cx('a' + i, v.right && (o === v.right ? 'ratt' : 'fel'))}>{o}<i>{v.picks && Object.entries(v.picks).filter(([, x]) => x === i).map(([p]) => <Dot key={p} p={P(room, p)} size={30} />)}</i></div>)}</div> : <Say big>Tryck på knappen i mobilen när du kan svaret</Say>}
      <div class="qfot">{v.phase === 'answer' ? <><Dot p={P(room, v.who)} size={56} /><b>{P(room, v.who).name} svarar</b></> : <b>{v.phase === 'reveal' || v.last ? v.last : ''}</b>}{v.phase !== 'reveal' && v.phase !== 'over' && <strong class={cx(left < 6 && 'brad')}>{left}</strong>}</div></div>
      <Scores room={room} rows={scores(v).slice(0, 10)} title="Ställning" /></div>
  );
}
