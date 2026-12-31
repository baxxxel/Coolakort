import { useEffect, useRef, useState } from 'preact/hooks';
import type { View } from '../src/core';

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

/** Håller anslutningen vid liv och återansluter av sig själv. */
export function useRoom(code: string | null, hello: () => any, onErr?: (m: string) => void) {
  const [room, setRoom] = useState<View | null>(null);
  const [status, setStatus] = useState<Status>('connecting');
  const ws = useRef<WebSocket | null>(null);
  useEffect(() => {
    if (!code) return;
    let dead = false, tries = 0, retry: any, beat: any, lastPong = Date.now();
    setRoom(null); setStatus('connecting');
    const open = () => {
      clearTimeout(retry);
      if (dead) return;
      const s = new WebSocket(`${SERVER!.replace(/^http/, 'ws')}/api/ws/${code}`);
      ws.current = s;
      s.onopen = () => { tries = 0; lastPong = Date.now(); s.send(JSON.stringify(hello())); };
      s.onmessage = (e) => {
        lastPong = Date.now();
        if (e.data === 'pong') return;
        const m = JSON.parse(e.data);
        if (m.t === 'state') { if (m.now) clock.skew = m.now - Date.now(); setRoom(m.v); setStatus('open'); }
        else if (m.t === 'err') onErr?.(m.msg);
        else if (m.t === 'gone' || m.t === 'left') { dead = true; setStatus(m.t); s.close(); }
      };
      s.onclose = () => { if (dead || ws.current !== s) return; setStatus('connecting'); retry = setTimeout(open, Math.min(4000, 300 * 2 ** tries++)); };
    };
    open();
    beat = setInterval(() => {
      const s = ws.current;
      if (s?.readyState === 1) { if (Date.now() - lastPong > 35000) s.close(); else s.send('ping'); }
    }, 12000);
    // Mobiler fryser anslutningen när skärmen släcks.
    const wake = () => { if (document.visibilityState === 'visible' && ws.current && ws.current.readyState > 1 && !dead) open(); };
    document.addEventListener('visibilitychange', wake);
    return () => { dead = true; clearInterval(beat); clearTimeout(retry); document.removeEventListener('visibilitychange', wake); ws.current?.close(); };
  }, [code]);
  const send = (m: any) => { if (ws.current?.readyState === 1) ws.current.send(JSON.stringify(m)); else onErr?.('Ingen anslutning, försöker igen'); };
  return { room, status, send };
}
