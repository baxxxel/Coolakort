import { useEffect, useRef, useState } from 'preact/hooks';
import type { View } from '../src/core';
import { byId } from '../src/games';

export const store = {
  get(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string | null) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* privat läge */ } },
};
/** Adressen står i /spel-server.js, så att den kan bytas utan att bygga om. null = inte inkopplad än. */
const SERVER = (window as any).SPELSERVER as string | null;
export const connected = !!SERVER;
export async function newRoomCode(): Promise<string> {
  const r = await fetch(SERVER + '/api/rooms', { method: 'POST' });
  if (!r.ok) throw new Error('Rummet kunde inte skapas');
  return ((await r.json()) as { code: string }).code;
}
/** Skillnaden mellan serverns klocka och den här enhetens. */
export const clock = { skew: 0 };
export type Status = 'connecting' | 'open' | 'gone' | 'left';

/** Visar enkla val direkt, utan att vänta på servern. Servern har alltid sista ordet. */
export function guess(v: View, m: any): View {
  const mine = !v.host || v.host === v.you; if (m.t === 'dry') return { ...v, players: v.players.map((p) => (p.id === v.you ? { ...p, dry: m.on } : p)) }; if (!mine) return v;
  switch (m.t) {
    case 'bots': return { ...v, bots: m.on, players: m.on || v.game ? v.players : v.players.filter((p) => !p.bot) };
    case 'botlv': return { ...v, botLv: m.lv, players: v.players.map((p) => (p.bot && (!m.pid || p.id === m.pid) ? { ...p, lv: m.lv } : p)) };
    case 'drink': return { ...v, drink: { on: m.on ?? v.drink.on, level: m.level ?? v.drink.level } };
    case 'sound': { const { t, i, test, ...x } = m; return { ...v, sound: { ...v.sound, ...x } }; }
    case 'kickall': return v.game ? v : { ...v, bots: false, players: v.players.filter((p) => p.id === v.you) };
    case 'kick': return v.game ? v : { ...v, players: v.players.filter((p) => p.id !== m.pid) };
    case 'opt': return { ...v, opts: { ...v.opts, [m.k]: m.v } };
    case 'select': return v.game || !byId[m.id] || m.id === v.sel ? v : { ...v, sel: m.id, opts: Object.fromEntries(byId[m.id].options.map((o) => [o.id, o.def])) };
    default: return v;
  }
}
type Sent = { i: number; at: number; m: any };
/** Äldre tryck än så skickas inte om, läget kan ha hunnit ändras. */
const KEEP = 20000;

/**
 * Håller anslutningen vid liv. Mobiler kan tappa nätet utan att säga till, så varje tryck
 * numreras och sparas tills servern bekräftat det. Uteblir svaret öppnas en ny anslutning
 * och trycket skickas igen. Servern hoppar över nummer den redan sett.
 */
export function useRoom(code: string | null, hello: () => any, onErr?: (m: string) => void) {
  const [server, setServer] = useState<View | null>(null), [status, setStatus] = useState<Status>('connecting'), [wait, setWait] = useState<Sent[]>([]), [slow, setSlow] = useState(false);
  const ws = useRef<WebSocket | null>(null), queue = useRef<Sent[]>([]), seq = useRef(0), probe = useRef<(ms: number) => void>(() => {});
  const put = (q: Sent[]) => { queue.current = q; setWait(q); };
  useEffect(() => {
    if (!code) return;
    let dead = false, tries = 0, retry: any, check: any, heard = 0, joined = false;
    setServer(null); setStatus('connecting'); put([]);
    const again = (ms: number) => { clearTimeout(retry); clearTimeout(check); if (!dead) retry = setTimeout(open, ms); };
    /** Släpper en anslutning utan att vänta på att den stängs, det kan ta minuter om nätet är borta. */
    const drop = () => { const s = ws.current; ws.current = null; if (s) { s.onopen = s.onmessage = s.onclose = null; try { s.close(); } catch { /* redan stängd */ } } setStatus('connecting'); };
    const open = () => {
      clearTimeout(retry); clearTimeout(check); if (dead) return; drop(); joined = false;
      const s = new WebSocket(`${SERVER!.replace(/^http/, 'ws')}/api/ws/${code}`); ws.current = s;
      check = setTimeout(() => { drop(); again(Math.min(4000, 300 * 2 ** tries++)); }, 7000);
      s.onopen = () => { heard = Date.now(); s.send(JSON.stringify(hello())); };
      s.onmessage = (e) => {
        heard = Date.now(); clearTimeout(check); check = null;
        if (e.data === 'pong') return;
        const m = JSON.parse(e.data);
        if (typeof m.ack === 'number' && queue.current.some((x) => x.i <= m.ack)) put(queue.current.filter((x) => x.i > m.ack));
        if (m.t === 'state') {
          if (m.now) clock.skew = m.now - Date.now();
          setServer(m.v); setStatus('open'); tries = 0;
          if (!joined) { joined = true; const q = queue.current.filter((x) => Date.now() - x.at < KEEP); if (q.length !== queue.current.length) put(q); q.forEach((x) => s.send(JSON.stringify(x.m))); if (q.length) probe.current(3000); }
        } else if (m.t === 'err') onErr?.(m.msg);
        else if (m.t === 'gone' || m.t === 'left') { dead = true; clearTimeout(retry); setStatus(m.t); s.close(); }
      };
      s.onclose = () => { if (dead || ws.current !== s) return; drop(); again(Math.min(4000, 300 * 2 ** tries++)); };
    };
    // Hörs inget inom ms är anslutningen död, även om webbläsaren tror att den lever.
    probe.current = (ms) => { if (check || dead || ws.current?.readyState !== 1) return; const s = ws.current, t = Date.now(); check = setTimeout(() => { check = null; if (ws.current === s && heard < t) open(); }, ms); };
    const ping = (ms: number) => { if (ws.current?.readyState === 1) { ws.current.send('ping'); probe.current(ms); } };
    open();
    const beat = setInterval(() => ping(5000), 8000);
    const wake = () => { if (dead || document.visibilityState !== 'visible') return; if (!ws.current || ws.current.readyState > 1) open(); else ping(1500); };
    const evs: [EventTarget, string][] = [[document, 'visibilitychange'], [window, 'pageshow'], [window, 'focus'], [window, 'online']];
    evs.forEach(([t, n]) => t.addEventListener(n, wake));
    return () => { dead = true; clearInterval(beat); clearTimeout(retry); clearTimeout(check); evs.forEach(([t, n]) => t.removeEventListener(n, wake)); drop(); };
  }, [code]);
  useEffect(() => { if (!wait.length) { setSlow(false); return; } const t = setTimeout(() => setSlow(true), Math.max(0, 900 - (Date.now() - wait[0].at))); return () => clearTimeout(t); }, [wait]);
  const send = (m: any) => {
    // Visaren dras många gånger i sekunden. Där räcker det att den sista kommer fram.
    if (m.t === 'g' && m.a?.t === 'dial') { if (ws.current?.readyState === 1) ws.current.send(JSON.stringify(m)); return; }
    seq.current = Math.max(seq.current + 1, Date.now()); const x = { i: seq.current, at: Date.now(), m: { ...m, i: seq.current } }; put([...queue.current, x]);
    if (ws.current?.readyState === 1 && status === 'open') { ws.current.send(JSON.stringify(x.m)); probe.current(2500); }
  };
  const room = server && wait.reduce((v, x) => guess(v, x.m), server);
  return { room, status, send, slow };
}
