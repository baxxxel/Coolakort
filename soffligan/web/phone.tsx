import type { Opt } from '../src/types';
import '@fontsource/shrikhand/latin-400.css';
import '@fontsource-variable/familjen-grotesk';
import './style.css';
import { Hetsa } from './games/dryck';
import { KlunkhjulMobil } from './games/dryck2';
import { speaker, useLjud, useLjudstatus, vidTryck } from './ljud';
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { COLORS, BOT_LV, LEVELS, MUSIC, View } from '../src/core';
import { GAMES, byId } from '../src/games';
import { Standings } from './standings';
import { UI } from './games';
import { useLeft } from './games/fest';
import { connected, newRoomCode, store, useRoom } from './net';
import { Actions, Btn, Dot, P, Say, Scores, cx, plural, sides } from './ui';

const token = (() => { let t = store.get('token'); if (!t) { t = [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, '0')).join(''); store.set('token', t); } return t; })();
const codeFromUrl = () => (new URLSearchParams(location.search).get('k') ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

function App() {
  const urlCode = codeFromUrl(), last = store.get('code');
  // Bara den som redan varit med i rummet hoppar rakt in.
  const [code, setCode] = useState<string | null>(last && (!urlCode || urlCode === last) && store.get('name') ? last : null);
  const [note, setNote] = useState('');
  if (!connected) return <main class="wait"><h1 class="logo">Soffligan</h1><Say big>Spelservern är inte inkopplad än</Say><a class="link" href="/">Till startsidan</a></main>;
  if (!code) return <Join preset={urlCode} note={note} go={(c) => { store.set('code', c); setNote(''); setCode(c); }} />;
  return <InRoom key={code} code={code} exit={(m) => { store.set('code', null); history.replaceState(null, '', location.pathname); setNote(m); setCode(null); }} />;
}

function Join({ preset, note, go }: { preset: string; note: string; go: (c: string) => void }) {
  const [code, setCode] = useState(preset), [name, setName] = useState(store.get('name') ?? ''), [color, setColor] = useState(store.get('color') ?? COLORS[Math.floor(Math.random() * COLORS.length)]);
  const [err, setErr] = useState('');
  const submit = (e: Event) => {
    e.preventDefault();
    if (code.length !== 4) return setErr('Koden är fyra bokstäver och står på TV:n.');
    if (!name.trim()) return setErr('Skriv ditt namn.');
    store.set('name', name.trim()); store.set('color', color); go(code);
  };
  const create = async () => {
    if (!name.trim()) return setErr('Skriv ditt namn först.');
    store.set('name', name.trim()); store.set('color', color);
    try { go(await newRoomCode()); } catch { setErr('Det gick inte att skapa ett rum. Kontrollera nätet och försök igen.'); }
  };
  return (
    <main class="join">
      <h1 class="logo">Soffligan</h1>
      <form onSubmit={submit}>
        {(err || note) && <p class="error" role="alert">{err || note}</p>}
        <label>Rumskod<input class="code" value={code} autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck={false} maxLength={4} placeholder="ABCD" onInput={(e) => setCode((e.target as HTMLInputElement).value.toUpperCase().replace(/[^A-Z]/g, ''))} /></label>
        <label>Ditt namn<input value={name} maxLength={14} autocomplete="nickname" onInput={(e) => setName((e.target as HTMLInputElement).value)} /></label>
        <Swatches color={color} set={setColor} />
        <button class="btn main">Gå med</button>
      </form>
      <Say>Koden får du genom att öppna <b>{location.host}/tv</b> på TV:n.</Say>
      <div><button class="link" onClick={create}>Spela utan TV</button><a class="link" href="/">Till startsidan</a></div>
    </main>
  );
}
const Swatches = ({ color, set, taken = [] }: { color: string; set: (c: string) => void; taken?: string[] }) => (
  <div class="swatches" role="group" aria-label="Färg">{COLORS.map((c) => <button type="button" key={c} class={cx(c === color && 'on')} disabled={taken.includes(c)} style={{ background: c }} aria-label={`Färg ${COLORS.indexOf(c) + 1}`} onClick={() => set(c)} />)}</div>
);

/** Lekar där alla ska trycka samtidigt. Då får inget ligga i vägen för knappen. */
const TRYCK = ['ring', 'tvart', 'musik'];
function InRoom({ code, exit }: { code: string; exit: (m: string) => void }) {
  const [toast, setToast] = useState(''), tt = useRef<any>(null), [menu, setMenu] = useState(false);
  const { room, status, send, slow, busy, starting } = useRoom(code, () => ({ t: 'join', token, name: store.get('name'), color: store.get('color') }), (m) => { setToast(m); clearTimeout(tt.current); tt.current = setTimeout(() => setToast(''), 2600); });
  useEffect(() => { if (status === 'gone') exit(`Rummet ${code} finns inte. Kolla koden på TV:n.`); if (status === 'left') exit('Du är inte längre med i rummet.'); }, [status]);

  // Knappen man tryckte på ser nedtryckt ut tills servern svarat, så att det alltid syns att trycket tog.
  const last = useRef<HTMLElement | null>(null);
  useEffect(() => { const f = (e: Event) => { const b = (e.target as Element).closest?.('button'); last.current?.classList.remove('tryckt'); last.current = b as HTMLElement | null; b?.classList.add('tryckt'); }; document.addEventListener('click', f); return () => document.removeEventListener('click', f); }, []);
  useEffect(() => { if (busy) return; const t = setTimeout(() => last.current?.classList.remove('tryckt'), 120); return () => clearTimeout(t); }, [busy, room]);
  const me = room?.you ?? '', g = room?.game, myTurn = !!g?.waiting.includes(me);
  const dryck = !!g && byId[g.id].cat === 'dryck'; useEffect(() => { document.documentElement.classList.toggle('hets', dryck); return () => document.documentElement.classList.remove('hets'); }, [dryck]);
  const [hjul, setHjul] = useState(false), hogt = !!room && room.hogtalare === me; useLjud(room, hogt); useEffect(() => (hogt ? vidTryck(() => speaker.start()) : undefined), [hogt]);
  const [stand, setStand] = useState(false);
  useEffect(() => { if (myTurn) navigator.vibrate?.(60); }, [myTurn, g?.key]);
  // Håll skärmen tänd under spelet.
  useEffect(() => {
    if (!g) return; let lock: any;
    const get = async () => { try { lock = await (navigator as any).wakeLock?.request('screen'); } catch { /* stöds inte */ } };
    get(); const f = () => document.visibilityState === 'visible' && get(); document.addEventListener('visibilitychange', f);
    return () => { document.removeEventListener('visibilitychange', f); lock?.release?.(); };
  }, [!!g]);

  if (!room || !me) return <main class="wait"><h1 class="logo">Soffligan</h1><Say>Ansluter till {code}</Say><button class="link" onClick={() => exit('')}>Avbryt</button></main>;
  const mine = P(room, me), host = !room.host || room.host === me;
  return (
    <>
      <header class="bar"><Dot p={mine} size={30} /><b>{mine.name}</b>{room.drink.on && <span class="sips" aria-label={mine.dry ? 'Alkoholfritt' : plural(mine.sips, 'klunk', 'klunkar')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3H19L17 21H7Z" />{!mine.dry && <path class="fyll" d="M6.2 10H17.8L16.5 20H7.5Z" />}</svg>{mine.dry ? 'Fri' : mine.sips}</span>}{room.hjulOk && <button class="menu mute hjulk" aria-label="Öppna Klunkhjulet" onClick={() => setHjul(true)}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 3V21M3 12H21M5.6 5.6L18.4 18.4M18.4 5.6L5.6 18.4" /></svg></button>}{host && <button class={cx('menu', 'mute', room.sound.mute && 'off')} aria-pressed={!!room.sound.mute} aria-label={room.sound.mute ? 'Slå på ljudet på TV:n' : 'Tysta TV:n'} onClick={() => send({ t: 'sound', mute: !room.sound.mute })}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9Z" />{room.sound.mute ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M17 8.5a5 5 0 0 1 0 7M19.5 6a9 9 0 0 1 0 12" />}</svg></button>}{g && <button class="menu mute" aria-label="Ställning" onClick={() => setStand(true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 21V14H8.8V21M8.8 21V7H15.2V21M15.2 21V11H21.5V21M1 21H23" /></svg></button>}<button class="menu" onClick={() => setMenu(true)}>Meny</button></header>
      {status !== 'open' && <div class="offline">Tappade kontakten, ansluter igen</div>}
      {!room.hostOnline && !host && <div class="offline">{P(room, room.host!).name} bestämmer men är borta. <button onClick={() => send({ t: 'host', pid: null })}>Låt alla bestämma</button></div>}
      <main class={cx('game', g && 'g-' + g.id)}>{g ? <Playing room={room} me={me} send={send} host={host} myTurn={myTurn} /> : <Lobby room={room} send={send} host={host} starting={starting} />}</main>
      {stand && <Standings room={room} close={() => setStand(false)} />}
      {menu && <Menu room={room} me={me} host={host} send={send} close={() => setMenu(false)} />}
      <KlunkhjulMobil room={room} me={me} send={send} open={hjul} close={() => setHjul(false)} />
      <Drinks room={room} me={me} send={send} dold={(!!room.hjul && !room.hjul.klar) || (dryck && !g!.v.over && !!byId[g!.id].snabb?.(g!.v) && (myTurn || TRYCK.includes(g!.id) || g!.v.har === me))} />
      {slow && !toast && status === 'open' && <div class="toast vantar" role="status">Skickar</div>}
      {toast && <div class="toast" role="alert">{toast}</div>}
    </>
  );
}

function Playing({ room, me, send, host, myTurn }: { room: View; me: string; send: (m: any) => void; host: boolean; myTurn: boolean }) {
  const g = room.game!, { Phone } = UI[g.id], v = g.v;
  if (v.over) return (
    <>
      <h2 class="title">{v.over.winners.length > 3 ? `${v.over.winners.length} delar på vinsten${v.over.winners.includes(me) ? ', du också!' : ''}` : <>{v.over.winners.map((p: string) => P(room, p).name).join(' och ')} vinner{v.over.winners.includes(me) && ', det är du!'}</>}</h2>
      <Scores room={room} rows={v.over.rows.map((r: any) => ({ pid: r.pid, txt: r.score, hot: v.over.winners.includes(r.pid) }))} />
      {host ? <Actions><div class="row3"><Btn onClick={() => send({ t: 'end' })}>Välj nytt spel</Btn><Btn kind="main" onClick={() => send({ t: 'start' })}>Spela igen</Btn></div></Actions> : <Say>{P(room, room.host!).name} väljer nästa spel</Say>}
    </>
  );
  if (!(v.all ?? v.pids).includes(me)) return <><h2 class="title">{byId[g.id].name}</h2><Say big>Du tittar på den här gången. Följ spelet på TV:n så är du med nästa runda.</Say></>;
  const mates = v.teams?.find((t: string[]) => t.includes(me)), now = g.waiting.filter((p) => mates?.includes(p));
  const note = mates && <div class="mates"><b>Lag {P(room, mates[0]).name}</b><span>{myTurn ? 'Du spelar för laget nu' : now.length === 1 ? `${P(room, now[0]).name} spelar för laget, hjälp till` : `Med ${mates.filter((p: string) => p !== me).map((p: string) => P(room, p).name).join(', ') || 'bara dig'}`}</span></div>;
  if (mates && v.phase === 'place' && !myTurn && !v.ready[v.side]) return <>{note}<Say big>{P(room, now[0]).name} gömmer lagets skepp</Say></>;
  return <>{note}<Phone key={g.key} v={v} room={sides(room)} me={v.side ?? me} myTurn={myTurn} send={(a) => send({ t: 'g', a })} />{byId[g.id].cat === 'dryck' && !myTurn && !(TRYCK.includes(g.id) && byId[g.id].snabb?.(v)) && !(g.id === 'piskan' && v.har === me) && <Hetsa send={send} />}</>;
}

const DrinkSwitch = ({ room, send }: { room: View; send: (m: any) => void }) => (
  <div class={cx('drinkbox', room.drink.on && 'on')}>
    <button class="switch" role="switch" aria-checked={room.drink.on} onClick={() => send({ t: 'drink', on: !room.drink.on })}><b>Dricklek</b><i /></button>
    {room.drink.on && <div class="seg">{(Object.keys(LEVELS) as (keyof typeof LEVELS)[]).map((k) => <button key={k} class={cx(room.drink.level === k && 'on')} onClick={() => send({ t: 'drink', level: k })}>{LEVELS[k].name}<small>{LEVELS[k].hint}</small></button>)}</div>}
  </div>
);

const SoundBox = ({ room, send }: { room: View; send: (m: any) => void }) => {
  const har = room.hogtalare === room.you, st = useLjudstatus();
  const s = room.sound, left = useLeft(s.test?.until), now = left > 0 ? s.test!.what : null;
  const prov = (k: string, n: string) => <button class={cx('prov', now === k && 'on')} disabled={s.mute} aria-label={now === k ? `Stoppa ${n}` : `Provlyssna på ${n} i tio sekunder`} onClick={() => send({ t: 'sound', test: now === k ? 'off' : k })}>{now === k ? `Stoppa (${left})` : 'Provlyssna'}</button>;
  return (
    <details class="soundbox"><summary>Ljud på TV:n<em>{s.mute ? 'Tystat' : [s.fx && 'Spelljud', s.music !== 'off' && MUSIC.find((m) => m[0] === s.music)![1]].filter(Boolean).join(', ') || 'Av'}</em></summary>
      <button class={cx('switch', s.fx && 'yes')} role="switch" aria-checked={s.fx} onClick={() => send({ t: 'sound', fx: !s.fx })}><b>Spelljud</b><i /></button>
      {s.fx && <div class="ljudrad"><span>Kort, marker, smällar och vinst</span>{prov('fx', 'spelljuden')}</div>}
      <button class={cx('switch', s.music !== 'off' && 'yes')} role="switch" aria-checked={s.music !== 'off'} onClick={() => { if (s.music !== 'off') store.set('stil', s.music); send({ t: 'sound', music: s.music !== 'off' ? 'off' : store.get('stil') ?? 'soffa' }); }}><b>Musik</b><i /></button>
      {s.music !== 'off' && <div class="ljud">{MUSIC.filter(([k]) => k !== 'off').map(([k, n]) => <div class="ljudrad" key={k}><button class={cx('stil', s.music === k && 'on')} aria-pressed={s.music === k} onClick={() => send({ t: 'sound', music: k })}>{n}</button>{prov(k, n)}</div>)}</div>}
      <button class={cx('switch', har && 'yes')} role="switch" aria-checked={har} onClick={() => { if (!har) speaker.start(); send({ t: 'hogtalare', on: !har }); }}><b>Spela ljudet från den här mobilen</b><i /></button>
      <p class="hintp">{s.mute ? 'Ljudet är tystat. Tryck på högtalaren högst upp för att höra något.' : har ? (st === 'på' ? 'Allt ljud kommer från din mobil, TV:n är tyst. Koppla gärna till en högtalare. Hörs inget på iPhone? Slå av ljudlöst läge och låt skärmen vara tänd.' : 'Tryck var som helst på skärmen så startar ljudet.') : room.hogtalare ? `${P(room, room.hogtalare).name} spelar ljudet från sin mobil.` : room.tvljud === 'saknas' ? 'TV:ns webbläsare kan inte spela ljud. Använd en mobil i stället.' : room.tvljud === 'väntar' ? 'TV:n väntar på ett tryck. Tryck på mittknappen på fjärrkontrollen. Fungerar det inte, använd en mobil.' : 'TV:n säger att ljudet är igång. Hörs inget ändå? Höj volymen på TV:n eller använd en mobil.'}</p>
    </details>
  );
};
const BotSwitch = ({ room, send }: { room: View; send: (m: any) => void }) => {
  const n = room.players.filter((p) => p.bot).length;
  return (
    <div class={cx('drinkbox', room.bots && 'on')}>
      <button class="switch" role="switch" aria-checked={room.bots} onClick={() => send({ t: 'bots', on: !room.bots })}><b>Bottar</b><i /></button>
      {room.game ? (!room.bots && n > 0 ? <p class="hintp">Bottarna spelar klart och försvinner sedan.</p> : room.bots && !n ? <p class="hintp">Bottarna kommer med i nästa spel.</p> : null)
        : room.bots && <div class="step"><Btn disabled={!n} onClick={() => send({ t: 'unbot' })}>− Bot</Btn><b>{plural(n, 'bot', 'bottar')}</b><Btn disabled={room.players.length >= 16} onClick={() => send({ t: 'bot' })}>+ Bot</Btn></div>}
      {room.bots && n > 0 && <div class="seg" role="group" aria-label="Bottarnas nivå">{BOT_LV.map(([k, l]) => <button key={k} class={cx(room.players.every((p) => !p.bot || p.lv === k) && 'on')} onClick={() => send({ t: 'botlv', lv: k })}>{l}</button>)}</div>}
    </div>
  );
};

/** Flera val samtidigt. Det sista valda går inte att ta bort. */
const Flerval = ({ o, v, set }: { o: Opt; v: string; set: (v: string) => void }) => {
  const on = v.split(','), ids = o.choices.map((c) => String(c[0])), alla = on.length === ids.length;
  return <div class="opt"><span>{o.label} ({on.length} av {ids.length})</span><div class="flerval">{o.choices.map(([k, l]) => { const x = on.includes(String(k)); return <button key={k} class={cx(x && 'on')} aria-pressed={x} onClick={() => { const n = ids.filter((i) => (i === k ? !x : on.includes(i))); if (n.length) set(n.join(',')); }}>{l}</button>; })}<button class="alla" onClick={() => set(alla ? String(o.def) : ids.join(','))}>{alla ? 'Återställ' : 'Välj alla'}</button></div></div>;
};
const Options = ({ room, send, g, only }: { room: View; send: (m: any) => void; g: (typeof GAMES)[number]; only?: string[] }) => <>{g.options.filter((o) => !only || only.includes(o.id)).map((o) => o.multi ? <Flerval key={g.id + o.id} o={o} v={String(room.opts[o.id])} set={(v) => send({ t: 'opt', k: o.id, v })} /> : <div class="opt" key={g.id + o.id}><span>{o.label}</span><div class={o.choices.length > 4 ? 'nums three' : 'seg'}>{o.choices.map(([k, l]) => <button key={k} class={cx(o.choices.length > 4 && 'chipb', room.opts[o.id] === k && 'on')} onClick={() => send({ t: 'opt', k: o.id, v: k })}>{l}</button>)}</div></div>)}</>;

/** Vem som får välja spel och ändra regler: alla, eller en utvald. */
const Control = ({ room, send, host }: { room: View; send: (m: any) => void; host: boolean }) => (
  <div class="opt"><span>{host ? 'Vem får välja spel och ändra regler?' : `${P(room, room.host!).name} väljer spel och regler`}</span>
    {host && <div class="nums three">{[{ id: null, name: 'Alla' }, ...room.players.filter((p) => !p.bot && !p.gone)].map((p) => <button key={p.id ?? 'alla'} class={cx('chipb', room.host === p.id && 'on')} onClick={() => send({ t: 'host', pid: p.id })}>{p.id === room.you ? 'Bara jag' : p.name}</button>)}</div>}
  </div>
);

type Kat = [string, (g: (typeof GAMES)[number]) => boolean];
/** Spelväljarens två flikar, med rubrikerna i var och en. */
const FLIKAR: { n: string; om: string; dryck: boolean; kat: Kat[] }[] = [
  { n: 'Spel', om: 'Fest, kort och bräde', dryck: false, kat: [['Fest och ord', (g) => g.cat === 'fest'], ['Kortspel', (g) => g.cat === 'kort'], ['Brädspel', (g) => g.cat === 'brade']] },
  { n: 'Dricklekar', om: 'Med klunkar', dryck: true, kat: [['Dricklekar', (g) => g.cat === 'dryck' && !!g.akta], ['Partylekar med klunkar', (g) => g.cat === 'dryck' && !g.akta]] },
];
/** Regler med bilder från TV:n och mobilen. Går att öppna när som helst. */
const Rules = ({ g, drink, close }: { g: (typeof GAMES)[number]; drink: boolean; close: () => void }) => (
  <div class="sheet regler" onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) close(); }}>
    <div class="inner">
      <div class="sheethead"><h2>{g.name}</h2><button class="menu" onClick={close}>Stäng</button></div>
      {g.like && <Say>Påminner om {g.like}.</Say>}<Say>{g.blurb} {g.min === g.max ? `${g.min}` : `${g.min}–${g.max}`} spelare{g.people ? ', utan bottar' : ''}.</Say>
      <div class="bilder"><figure><img src={`/spela/bilder/${g.id}-tv.webp`} width="640" height="360" alt={`${g.name} på TV:n`} loading="lazy" /><figcaption>På TV:n</figcaption></figure><figure><img src={`/spela/bilder/${g.id}-mobil.webp`} width="300" height="610" alt={`${g.name} på mobilen`} loading="lazy" /><figcaption>På mobilen</figcaption></figure></div>
      <ol>{g.rules.map((r) => <li key={r}>{r}</li>)}</ol>
      {(drink || g.cat === 'dryck') && <><b>{g.cat === 'dryck' ? 'Klunkar' : 'Dricklek'}</b><ul>{g.drinkRules.map((r) => <li key={r}>{r}</li>)}</ul></>}
    </div>
  </div>
);

function Lobby({ room, send, host, starting }: { room: View; send: (m: any) => void; host: boolean; starting: boolean }) {
  const g = byId[room.sel], here = room.players, me = P(room, room.you!), seats = room.seats, few = seats.length < g.min, [rules, setRules] = useState(false);
  // Fliken följer det valda spelet tills man själv byter.
  const [vald, setVald] = useState<boolean | null>(null), flik = FLIKAR.find((f) => f.dryck === (vald ?? g.cat === 'dryck'))!;
  return (
    <>
      <h2 class="title">{host ? 'Välj spel' : g.name}</h2>
      {host ? <><div class="seg" role="group" aria-label="Typ av spel">{FLIKAR.map((f) => <button key={f.n} class={cx(f === flik && 'on')} aria-pressed={f === flik} onClick={() => setVald(f.dryck)}>{f.n}<small>{f.om}</small></button>)}</div>{flik.kat.map(([l, med]) => <div key={l}><h3 class="cat">{l}</h3><div class="games">{GAMES.filter(med).map((x) => <button key={x.id} class={cx('gbtn', x.id === g.id && 'on')} onClick={() => send({ t: 'select', id: x.id })}><b>{x.name}{x.like && <span>som {x.like}</span>}</b><small>{x.min === x.max ? x.min : `${x.min}–${x.max}`}</small></button>)}</div></div>)}</> : <Say>{P(room, room.host!).name} väljer spel och startar.</Say>}
      <Say>{g.blurb}{g.like && ` Påminner om ${g.like}.`}</Say>
      <Btn kind="quiet" onClick={() => setRules(true)}>Regler och bilder</Btn>
      {rules && <Rules g={g} drink={room.drink.on} close={() => setRules(false)} />}
      {host && <Options room={room} send={send} g={g} />}
      <div class="opt"><span>{host && here.length > g.min ? 'Med i spelet, tryck för att ändra' : 'I rummet'}</span>
        <div class="chips">{here.map((p) => <button key={p.id} disabled={!host} class={cx('chipb', seats.includes(p.id) && 'on', !p.on && 'off')} onClick={() => send({ t: 'seat', pid: p.id })}><Dot p={p} size={24} />{p.name}{p.wins > 0 && <em>{p.wins} ★</em>}</button>)}</div></div>
      {host && <People room={room} me={me.id} send={send} />}
      {host && <Control room={room} send={send} host={host} />}
      {host && <BotSwitch room={room} send={send} />}
      {host && <SoundBox room={room} send={send} />}
      {g.cat === 'dryck' ? <div class="drinkbox on"><Say>I dricklekar räknas klunkarna alltid. Siffran på skärmen är precis det man dricker.</Say></div> : host && <DrinkSwitch room={room} send={send} />}
      {(room.drink.on || g.cat === 'dryck') && <label class="check"><input type="checkbox" checked={me.dry} onChange={(e) => send({ t: 'dry', on: (e.target as HTMLInputElement).checked })} />Jag kör alkoholfritt och får utmaningar i stället</label>}
      {g.people && here.some((p) => p.bot) && <Say>Bottar kan inte vara med i det här spelet.</Say>}
      {host && <Actions><Btn kind="main" disabled={few || starting} onClick={() => send({ t: 'start' })}>{starting ? 'Startar' : few ? `Kräver minst ${g.min} spelare` : `Starta ${g.name}`}</Btn></Actions>}
    </>
  );
}

/** Alla andra i rummet. Den som bestämmer kan ta bort dem, även mitt i ett spel. */
function People({ room, me, send }: { room: View; me: string; send: (m: any) => void }) {
  const [sure, setSure] = useState<string | null>(null), folk = room.players.filter((p) => p.id !== me && !p.gone); if (!folk.length) return null;
  return (
    <div class="opt folk"><span>Spelare i rummet</span>
      {folk.map((p) => <div class="prow" key={p.id}><Dot p={p} /><b>{p.name}</b>
        {sure === p.id ? <><small>{room.game ? 'Servern spelar klart åt spelaren.' : 'Lämnar rummet.'}</small><button onClick={() => setSure(null)}>Ångra</button><button class="bort" onClick={() => { send({ t: 'kick', pid: p.id }); setSure(null); }}>Ja, ta bort</button></> : <><small>{p.bot ? `Bot, ${BOT_LV[p.lv - 1][1].toLowerCase()}` : p.on ? (p.auto ? 'Autospelas' : '') : 'Borta'}</small>
          {!p.bot && room.game && <button onClick={() => send({ t: 'auto', pid: p.id, on: !p.auto })}>{p.auto ? 'Låt spela själv' : 'Autospela'}</button>}
          {p.bot && <button onClick={() => send({ t: 'botlv', pid: p.id, lv: (p.lv % 3) + 1 })}>Byt nivå</button>}
          <button onClick={() => setSure(p.id)}>Ta bort</button></>}</div>)}
      {!room.game && (sure === 'alla' ? <div class="vote"><span>Alla utom du lämnar rummet, även bottarna. De kan gå med igen med koden.</span><div class="row3"><Btn kind="quiet" onClick={() => setSure(null)}>Ångra</Btn><Btn kind="main" onClick={() => { send({ t: 'kickall' }); setSure(null); }}>Ja, ta bort alla</Btn></div></div> : <Btn kind="quiet" onClick={() => setSure('alla')}>Ta bort alla</Btn>)}
    </div>
  );
}

function Menu({ room, me, host, send, close }: { room: View; me: string; host: boolean; send: (m: any) => void; close: () => void }) {
  const g = room.game && byId[room.game.id], mine = P(room, me), [name, setName] = useState(mine.name), [sure, setSure] = useState(false), [rules, setRules] = useState(false), live = g && !room.game!.v.over ? Object.keys(g.live ?? {}) : [];
  return (
    <div class="sheet" onClick={(e) => e.target === e.currentTarget && close()}>
      <div class="inner">
        <div class="sheethead"><h2>Rum {room.code}</h2><button class="menu" onClick={close}>Stäng</button></div>
        {g && <Btn kind="quiet" onClick={() => setRules(true)}>Regler för {g.name}</Btn>}
        {rules && g && <Rules g={g} drink={room.drink.on} close={() => setRules(false)} />}
        {host && g && (sure ? <div class="vote"><span>Spelet avslutas för alla i rummet.</span><div class="row3"><Btn kind="quiet" onClick={() => setSure(false)}>Ångra</Btn><Btn kind="main" onClick={() => { send({ t: 'end' }); close(); }}>Ja, avsluta</Btn></div></div> : <Btn onClick={() => setSure(true)}>Avsluta spelet</Btn>)}
        {host && live.length > 0 && <Options room={room} send={send} g={g!} only={live} />}
        <Control room={room} send={send} host={host} />
        {host && <DrinkSwitch room={room} send={send} />}
        {host && <BotSwitch room={room} send={send} />}
      {host && <SoundBox room={room} send={send} />}
        {room.drink.on && <label class="check"><input type="checkbox" checked={mine.dry} onChange={(e) => send({ t: 'dry', on: (e.target as HTMLInputElement).checked })} />Jag kör alkoholfritt</label>}
        {host && <People room={room} me={me} send={send} />}
        <form class="opt" onSubmit={(e) => { e.preventDefault(); store.set('name', name.trim()); send({ t: 'me', name }); close(); }}>
          <span>Ditt namn och din färg</span><div class="row3"><input value={name} maxLength={14} aria-label="Ditt namn" onInput={(e) => setName((e.target as HTMLInputElement).value)} /><button class="btn">Spara</button></div>
          <Swatches color={mine.color} taken={room.players.filter((p) => p.id !== me).map((p) => p.color)} set={(c) => { store.set('color', c); send({ t: 'me', color: c }); }} />
        </form>
        <div class="row3"><Btn kind="quiet" onClick={() => send({ t: 'leave' })}>Lämna rummet</Btn></div>
      </div>
    </div>
  );
}

function Drinks({ room, me, send, dold }: { room: View; me: string; send: (m: any) => void; dold: boolean }) {
  const seen = useRef<number | null>(null), [q, setQ] = useState<View['feed']>([]);
  const top = room.feed.length ? room.feed[room.feed.length - 1].id : 0;
  useEffect(() => {
    if (seen.current !== null) { const n = room.feed.filter((f) => f.id > seen.current! && f.pid === me); if (n.length) { setQ((x) => [...x, ...n]); navigator.vibrate?.([80, 60, 80]); } }
    seen.current = Math.max(seen.current ?? 0, top);
  }, [top]);
  useEffect(() => { if (!room.drink.on) setQ([]); }, [room.drink.on]);
  // När det gäller att trycka först får inget ligga i vägen.
  if (dold) return null;
  if (q.length) {
    const sips = q.filter((f) => f.kind === 'drink'), n = sips.reduce((a, f) => a + f.n, 0), dare = q.find((f) => f.kind === 'dare'), glas = q.some((f) => f.kind === 'glas');
    return <div class="sheet drink"><div class="inner"><h2>{q.some((f) => f.kind === 'shot') ? 'Ta en shot!' : glas ? 'Töm glaset!' : n ? `Drick ${plural(n, 'klunk', 'klunkar')}` : dare?.text}</h2><Say>{[...new Set(q.map((f) => (f.from ? `Från ${P(room, f.from).name}` : f.reason)))].join('. ')}</Say><Btn kind="main" onClick={() => setQ([])}>{n || !dare ? 'Skål!' : 'Klart'}</Btn></div></div>;
  }
  const g = room.gives[0];
  if (!g) return null;
  return <div class="sheet drink"><div class="inner"><h2>Dela ut {plural(g.n, 'klunk', 'klunkar')}</h2><Say>{g.reason}</Say><div class="chips">{room.players.filter((p) => p.id !== me && !p.bot && !p.gone).map((p) => <button class="chipb on" key={p.id} onClick={() => send({ t: 'give', id: g.id, to: p.id })}><Dot p={p} size={24} />{p.name}{p.dry && <em>utmaning</em>}</button>)}</div><button class="link" onClick={() => send({ t: 'skipGive', id: g.id })}>Hoppa över</button></div></div>;
}
document.addEventListener('touchstart', () => {}, { passive: true }); // iPhone visar annars inte att knappen trycks ner
render(<App />, document.getElementById('app')!);
