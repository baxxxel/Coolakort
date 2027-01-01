import '@fontsource/shrikhand/latin-400.css';
import '@fontsource-variable/familjen-grotesk';
import './style.css';
import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import qrcode from 'qrcode-generator';
import type { View } from '../src/core';
import { byId } from '../src/games';
import { Speaker, soundFor } from './audio';
import { UI } from './games';
import { Het } from './games/dryck';
import { clock, connected, newRoomCode, store, useRoom } from './net';
import { Dot, P, Say, Scores, cx, plural, sides } from './ui';

/** Hela TV-vyn ritas i 1280 × 720 och skalas, så att den ser likadan ut på alla boxar. */
function useScale() {
  const calc = () => Math.min(innerWidth / 1280, innerHeight / 720);
  const [s, set] = useState(calc);
  useEffect(() => { const f = () => set(calc()); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  return s;
}
const Qr = ({ url }: { url: string }) => {
  const [d, n] = useMemo(() => { const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; return [d, n] as const; }, [url]);
  return <svg class="qr" viewBox={`-3 -3 ${n + 6} ${n + 6}`} shape-rendering="crispEdges" role="img" aria-label="QR-kod till rummet"><rect x="-3" y="-3" width={n + 6} height={n + 6} fill="#F7EBD0" /><path d={d} fill="#2B1710" /></svg>;
};

const speaker = new Speaker();
/** Hindrar skärmsläckaren: wake lock där det finns, annars en liten osynlig video. */
function keepAwake() {
  const lock = () => (navigator as any).wakeLock?.request('screen').catch(() => {});
  lock(); document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && lock());
  try {
    const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d')!;
    setInterval(() => { x.fillStyle = Date.now() % 2000 < 1000 ? '#17352F' : '#17352E'; x.fillRect(0, 0, 16, 16); }, 1000);
    const v = document.createElement('video'); v.muted = true; v.setAttribute('playsinline', ''); v.srcObject = (c as any).captureStream(1);
    v.style.cssText = 'position:fixed;right:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none'; document.body.appendChild(v as unknown as Node); v.play().catch(() => {});
  } catch { /* stöds inte */ }
}

function App() {
  const [code, setCode] = useState<string | null>(() => { const k = new URLSearchParams(location.search).get('k')?.toUpperCase(); return new URLSearchParams(location.search).has('ny') ? null : k && /^[A-Z]{4}$/.test(k) ? k : store.get('board'); }), [err, setErr] = useState(false), s = useScale();
  const fresh = async () => { try { const c = await newRoomCode(); store.set('board', c); setErr(false); setCode(c); } catch { setErr(true); setTimeout(fresh, 4000); } };
  useEffect(() => { if (!code && connected) fresh(); }, [code]);
  useEffect(() => {
    keepAwake();
    const go = () => { speaker.start(); if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); };
    addEventListener('click', go); addEventListener('keydown', go);
    return () => { removeEventListener('click', go); removeEventListener('keydown', go); };
  }, []);
  return <div class="stage" style={{ transform: `translate(-50%,-50%) scale(${s})` }}>{code && connected ? <Screen key={code} code={code} gone={() => { store.set('board', null); history.replaceState(null, '', location.pathname); setCode(null); }} /> : <div class="center"><h1 class="logo">Soffligan</h1><Say big>{!connected ? 'Spelservern är inte inkopplad än' : err ? 'Når inte servern, försöker igen' : 'Öppnar rummet'}</Say></div>}</div>;
}

function Screen({ code, gone }: { code: string; gone: () => void }) {
  const { room, status } = useRoom(code, () => ({ t: 'board' }));
  useEffect(() => { if (status === 'gone') gone(); }, [status]);
  // Öppnas TV:n igen fortsätter rummet om någon är kvar eller nyss var det. Annars börjar vi om med ett nytt.
  const checked = useRef(new URLSearchParams(location.search).has('k'));
  useEffect(() => { if (!room || checked.current) return; checked.current = true; if (room.idle > 10 * 60_000 && !room.players.some((p) => !p.bot && p.on)) gone(); }, [room]);
  const g = room?.game, over = !!g?.v.over, [result, setResult] = useState(false);
  // Visa sista draget en stund innan resultatet.
  useEffect(() => { setResult(false); if (!over) return; const t = setTimeout(() => { setResult(true); speaker.fx('win'); }, 2600); return () => clearTimeout(t); }, [over, g?.key]);
  const snd = room?.sound; useEffect(() => { if (snd) speaker.apply(snd as any); }, [snd?.fx, snd?.music, snd?.vol, snd?.mute]);
  const test = room?.sound.test; useEffect(() => { const ms = test ? test.until - Date.now() - clock.skew : 0; speaker.preview(ms > 0 ? test!.what : null, ms); }, [test?.id]);
  const prev = useRef<any>(null);
  useEffect(() => { const p = prev.current; if (g && p && p.key === g.key) { const n = soundFor(g.id, p.v, g.v); if (n) speaker.fx(n); } prev.current = g; }, [g?.v]);
  const turn = g?.waiting.length === 1 ? g.waiting[0] : '';
  useEffect(() => { if (turn) speaker.fx('turn', 0.6); }, [turn, g?.key]);
  // Dricklekarna har en egen, hetare scen med snabbare musik, hjärtslag och trumvirvel.
  const dryck = !!g && byId[g.id].cat === 'dryck', heat = dryck ? g!.v.heat ?? 0.3 : 0, spann = dryck && !!g!.v.spann, pulsar = dryck && !over && (spann || heat > 0.75);
  useEffect(() => { document.documentElement.classList.toggle('hets', dryck); return () => document.documentElement.classList.remove('hets'); }, [dryck]);
  useEffect(() => { speaker.fart = dryck ? 1.08 + Math.round(heat * 4) * 0.04 : 1; }, [dryck, heat]);
  useEffect(() => { if (!pulsar) return; const i = setInterval(() => speaker.fx('puls'), spann ? 520 : 760); return () => clearInterval(i); }, [pulsar, spann]);
  useEffect(() => { if (spann && g!.id !== 'lopp') speaker.fx('trumma'); }, [spann]);
  const rid = dryck ? g!.v.rop?.id : 0, hid = dryck ? room?.heja?.n ?? 0 : 0; useEffect(() => { if (rid) speaker.fx('tuta'); }, [rid]); useEffect(() => { if (hid) speaker.fx('heja', 0.3); }, [hid]);
  const het = g?.id === 'potatis' && g.v.phase === 'play'; useEffect(() => { if (!het) return; const i = setInterval(() => speaker.fx('tick'), 620); return () => clearInterval(i); }, [het]);
  if (!room) return <div class="center"><h1 class="logo">Soffligan</h1><Say big>Ansluter</Say></div>;
  const url = `${location.origin}/spela/?k=${code}`;
  if (!g) return <><Lobby room={room} url={url} />{status !== 'open' && <div class="lost">Ansluter igen</div>}<Drinks room={room} /></>;
  const { Board } = UI[g.id], names = g.waiting.map((p) => P(room, p).name);
  return (
    <>
      {dryck && <Het key={g.key} v={g.v} room={room} />}
      <div class="top"><h2>{byId[g.id].name}</h2><p>{over ? '' : names.length === 1 ? `Väntar på ${names[0]}` : names.length && names.length <= 4 ? `Väntar på ${names.slice(0, -1).join(', ')} och ${names[names.length - 1]}` : names.length ? `Väntar på ${names.length} spelare` : ''}</p>{room.drink.on && <span class="pill">Dricklek</span>}<div class="mini"><span>Gå med<b>{code}</b></span><Qr url={url} /></div></div>
      <div class={cx('area', 'b-' + g.id)}>{over && result ? <Result room={room} /> : <Board v={g.v} room={sides(room)} />}</div>
      {status !== 'open' && <div class="lost">Ansluter igen</div>}
      <Drinks room={room} />
    </>
  );
}
function Result({ room }: { room: View }) {
  const o = room.game!.v.over;
  return <div class="result"><div><div class="winners">{o.winners.slice(0, 5).map((p: string) => <Dot key={p} p={P(room, p)} size={110} />)}</div><h1>{o.winners.length > 3 ? `${o.winners.length} vinnare` : o.winners.map((p: string) => P(room, p).name).join(' och ')}<br />{o.winners.length > 3 ? '' : 'vinner!'}</h1></div><Scores room={room} rows={o.rows.map((r: any) => ({ pid: r.pid, txt: r.score, hot: o.winners.includes(r.pid), sub: room.drink.on ? plural(P(room, r.pid).sips, 'klunk', 'klunkar') : '' }))} /></div>;
}
function Lobby({ room, url }: { room: View; url: string }) {
  const g = byId[room.sel], humans = room.players.length;
  return (
    <div class="lobby">
      <div class="left">
        <h1 class="logo">Soffligan</h1>
        <div class="joinbox"><Qr url={url} /><div><span>Skanna eller gå till</span><b class="host">{location.host}/spela</b><span>och skriv koden</span><b class="codebig">{room.code}</b></div></div>
      </div>
      <div class="right">
        <div class={cx('who2', humans > 8 && 'dense')}>{humans ? room.players.map((p) => <span key={p.id} class={cx('pl', !p.on && 'off')}><Dot p={p} size={38} /><b>{p.name}</b>{p.wins > 0 && <em>{p.wins} ★</em>}</span>) : <Say big>Gå med på mobilen, sedan väljer ni spel där.</Say>}</div>
        {humans > 0 && <div class="nextg"><span>Nästa spel</span><h2>{g.name}</h2><p>{g.blurb}{g.like && ` Påminner om ${g.like}.`}</p>{room.drink.on && <span class="pill">Dricklek på</span>}</div>}
      </div>
      {!document.fullscreenElement && <p class="hint">Tryck på mittknappen för helskärm och ljud</p>}
    </div>
  );
}
/** Slår ihop när många dricker lika mycket av samma skäl. */
function crowd(fs: View['feed']) {
  const m = new Map<string, { id: number; ids: number[]; who: string[]; n: number; reason: string }>();
  for (const f of fs) if (f.kind === 'drink' && !f.from) { const k = f.n + f.reason, c = m.get(k) ?? { id: f.id, ids: [], who: [], n: f.n, reason: f.reason }; c.ids.push(f.id); c.who.push(f.pid!); m.set(k, c); }
  return [...m.values()].filter((c) => c.ids.length > 3);
}
function Drinks({ room }: { room: View }) {
  // I dricklekarna går det undan, då får gamla klunkar lämna plats för nya.
  const het = !!room.game && byId[room.game.id].cat === 'dryck';
  const seen = useRef<number | null>(null), [q, setQ] = useState<View['feed'][]>([]);
  const top = room.feed.length ? room.feed[room.feed.length - 1].id : 0;
  useEffect(() => { if (seen.current !== null) { const n = room.feed.filter((f) => f.id > seen.current!); if (n.length) setQ((x) => [...x, n].slice(het ? -2 : -4)); } seen.current = Math.max(seen.current ?? 0, top); }, [top]);
  useEffect(() => { if (!q.length) return; speaker.fx('skal'); const t = setTimeout(() => setQ((x) => x.slice(1)), q[0].some((f) => f.kind === 'dare' || f.kind === 'water') ? 6000 : het ? (q.length > 1 ? 1100 : 3200) : 3800); return () => clearTimeout(t); }, [q[0], het && q.length > 1]);
  if (!q.length || !room.drink.on) return null;
  return <div class="drinks" key={q[0][0].id}>{crowd(q[0]).map((c) => <div key={c.id} class="water"><b>{c.who.length} personer dricker {c.n}</b><span>{c.who.map((p) => P(room, p).name).join(', ')}. {c.reason}</span></div>)}{q[0].filter((f) => !crowd(q[0]).some((c) => c.ids.includes(f.id))).slice(0, 6).map((f) => f.kind === 'water' ? <div key={f.id} class="water"><b>Vattenpaus!</b><span>Alla tar ett glas vatten</span></div> : <div key={f.id}><Dot p={P(room, f.pid!)} size={44} /><b>{P(room, f.pid!).name} {f.kind === 'drink' ? `dricker ${f.n}` : f.kind === 'glas' ? 'tömmer glaset!' : 'får en utmaning'}</b><span>{f.kind === 'dare' ? f.text : f.from ? `Från ${P(room, f.from).name}` : f.reason}</span></div>)}</div>;
}
render(<App />, document.getElementById('app')!);
