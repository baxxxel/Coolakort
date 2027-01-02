import { useEffect, useRef, useState } from 'preact/hooks';
import type { View } from '../src/core';
import { byId } from '../src/games';
import { Speaker, soundFor } from './audio';
import { clock } from './net';

export const speaker = new Speaker();
/** Webbläsare kräver ett tryck innan de får låta. Olika fjärrkontroller skickar olika händelser, så vi lyssnar på alla. */
const TRYCK = ['click', 'keydown', 'pointerdown', 'pointerup', 'touchend', 'mousedown'];
export function vidTryck(f: () => void) { TRYCK.forEach((t) => addEventListener(t, f)); return () => TRYCK.forEach((t) => removeEventListener(t, f)); }
/** 'på', 'väntar' på ett tryck eller 'saknas' om webbläsaren inte kan spela ljud alls. */
export function useLjudstatus(): string { const f = () => speaker.status, [s, set] = useState(f); useEffect(() => { const i = setInterval(() => set(f()), 700); return () => clearInterval(i); }, []); return s; }

/** Allt ljud till spelet. Körs på TV:n, eller på den mobil som valts som högtalare. */
export function useLjud(room: View | null, aktiv: boolean) {
  const g = aktiv ? room?.game : null, v = g?.v, over = !!v?.over, prev = useRef<any>(null), fx = (n: string, gap?: number) => aktiv && speaker.fx(n, gap);
  useEffect(() => { speaker.tyst = !aktiv; speaker.apply((room?.sound ?? { fx: true, music: 'off', vol: 2 }) as any); }, [aktiv, room?.sound.fx, room?.sound.music, room?.sound.vol, room?.sound.mute]);
  useEffect(() => { if (!over) return; const t = setTimeout(() => fx('win'), 2600); return () => clearTimeout(t); }, [over, g?.key]);
  const test = aktiv ? room?.sound.test : undefined; useEffect(() => { const ms = test ? test.until - Date.now() - clock.skew : 0; speaker.preview(ms > 0 ? test!.what : null, ms); }, [test?.id]);
  useEffect(() => { const p = prev.current; if (g && p && p.key === g.key) { const n = soundFor(g.id, p.v, g.v); if (n) fx(n); } prev.current = g; }, [g?.v]);
  const hush = !!g && byId[g.id].hush, turn = !hush && g?.waiting.length === 1 ? g.waiting[0] : ''; useEffect(() => { if (turn) fx('turn', 0.6); }, [turn, g?.key]);
  const dryck = !!g && byId[g.id].cat === 'dryck', heat = dryck ? v.heat ?? 0.3 : 0, spann = dryck && !!v.spann, pulsar = dryck && !over && (spann || heat > 0.75);
  useEffect(() => { speaker.fart = dryck ? 1.08 + Math.round(heat * 4) * 0.04 : 1; }, [dryck, heat]);
  useEffect(() => { if (!pulsar) return; const i = setInterval(() => fx('puls'), spann ? 520 : 760); return () => clearInterval(i); }, [pulsar, spann]);
  useEffect(() => { if (spann && !['lopp', 'baten', 'tvart'].includes(g!.id)) fx('trumma'); }, [spann]);
  const rid = dryck ? v.rop?.id : 0, hid = dryck ? room?.heja?.n ?? 0 : 0, fid = aktiv && room?.drink.on && room.feed.length ? room.feed[room.feed.length - 1].id : 0, forst = useRef(0);
  useEffect(() => { if (rid) fx('tuta'); }, [rid]); useEffect(() => { if (hid) fx('heja', 0.3); }, [hid]); useEffect(() => { if (forst.current && fid > forst.current) fx('skal'); forst.current = fid; }, [fid]);
  const potatis = g?.id === 'potatis' && v.phase === 'play', haller = g?.id === 'baten' && v.phase === 'haller', klocka = (g?.id === 'domaren' && v.phase === 'prat') || ((g?.id === 'fem' || g?.id === 'tal') && v.phase === 'tid');
  useEffect(() => { if (!potatis && !klocka) return; const i = setInterval(() => fx('tick'), klocka ? 1000 : 620); return () => clearInterval(i); }, [potatis, klocka]);
  useEffect(() => { if (!haller) return; fx('hall'); const i = setInterval(() => fx('hall'), 380); return () => clearInterval(i); }, [haller]);
  // Musikleken spelar alltid musik medan man dansar och tystnar tvärt vid stopp, vilken stil rummet än valt.
  const m = room?.sound.music, egen = m && m !== 'off' ? m : 'hets', tvinga = g?.id === 'musik' && !over ? (v.phase === 'dans' ? egen : 'off') : g?.id === 'piskan' && !over && v.phase !== 'redo' ? egen : null;
  useEffect(() => { speaker.tvinga(tvinga as any); return () => speaker.tvinga(null); }, [tvinga]);
  const hjul = aktiv ? room?.hjul : null; useEffect(() => { if (hjul && !hjul.klar) fx('snurr'); }, [hjul?.id]); useEffect(() => { if (hjul?.klar) fx('win'); }, [hjul?.klar]);
}
