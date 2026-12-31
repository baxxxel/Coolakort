import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Card, rank, suit } from '../src/types';
import { store } from './net';
import { cx } from './ui';

type Mode<T> = [string, (cards: T[]) => T[]];
const by = <T,>(f: (a: T, b: T) => number) => (cs: T[]) => [...cs].sort(f);
const S = 'SHKR';
export const FARG: Mode<Card> = ['Färg', by((a, b) => S.indexOf(suit(a)) - S.indexOf(suit(b)) || rank(b) - rank(a))];
export const VALOR: Mode<Card> = ['Valör', by((a, b) => rank(b) - rank(a) || S.indexOf(suit(a)) - S.indexOf(suit(b)))];

/** Solfjädern: högst nio kort per båge, fler blir flera bågar bakom varandra. */
const FW = 78, FH = 111, ROW = 70;
const fanRows = (n: number) => Math.max(1, Math.ceil(n / 9));
const fanHeight = (n: number) => 40 + FH + 44 + (fanRows(n) - 1) * ROW;
function fanStyle(i: number, n: number) {
  const rows = fanRows(n), per = Math.ceil(n / rows), row = Math.floor(i / per), m = Math.min(per, n - row * per), t = m > 1 ? ((i - row * per) / (m - 1)) * 2 - 1 : 0;
  const deg = t * Math.min(17, m * 2.4), drop = t * t * Math.min(38, m * 4.5);
  return { left: `calc(50% + ${t} * min(${((m - 1) * FW * 0.55) / 2}px, 50% - 54px))`, top: `${36 + row * ROW + drop}px`, transform: `translateX(-50%) rotate(${deg}deg)`, zIndex: i + 1 };
}

/**
 * Spelhanden. Låst sortering håller korten i ordning av sig själv.
 * Upplåst drar man korten dit man vill, och nya kort hamnar sist.
 */
export function Hand<T>({ id, kind, cards, keyOf, modes, render, cls }: {
  id: string; kind: string; cards: T[]; keyOf: (c: T) => string; modes: Mode<T>[]; render: (c: T, fan: boolean) => ComponentChildren; cls?: string;
}) {
  const K = 'hand:' + kind, box = useRef<HTMLDivElement>(null), drag = useRef<{ key: string; x: number; y: number; on: boolean; pid: number } | null>(null);
  const [locked, setLocked] = useState(store.get(K + ':fri') !== '1'), [mode, setMode] = useState(Math.min(+(store.get(K + ':mode') ?? 0) || 0, modes.length - 1));
  const [fan, setFan] = useState(store.get('hand:vy') === 'fan');
  const [held, setHeld] = useState<string | null>(null);
  const [order, setOrder] = useState<string[]>(() => { try { const o = JSON.parse(store.get('hand:order') ?? '{}'); return o.id === id ? o.keys : []; } catch { return []; } });
  const sorted = modes[mode][1](cards);
  const free = () => { const m = new Map(cards.map((c) => [keyOf(c), c])); return [...order.filter((k) => m.has(k)), ...sorted.map(keyOf).filter((k) => !order.includes(k))].map((k) => m.get(k)!); };
  const shown = locked ? sorted : free();
  const live = useRef<string[]>([]); live.current = shown.map(keyOf);
  const save = (keys: string[]) => { setOrder(keys); store.set('hand:order', JSON.stringify({ id, keys })); };
  // Kom ihåg var nya kort hamnade, så att de inte hoppar när nästa kommer.
  useEffect(() => { if (!locked && live.current.join() !== order.filter((k) => live.current.includes(k)).join()) save(live.current); }, [cards.length, locked]);

  const down = (e: PointerEvent) => {
    if (locked) return;
    const el = (e.target as Element).closest<HTMLElement>('[data-k]'); if (!el) return;
    drag.current = { key: el.dataset.k!, x: e.clientX, y: e.clientY, on: false, pid: e.pointerId };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current; if (!d || e.pointerId !== d.pid) return;
    if (!d.on) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return;
      d.on = true; setHeld(d.key); box.current!.setPointerCapture(e.pointerId);
    }
    const slots = [...box.current!.querySelectorAll<HTMLElement>('[data-k]')].map((el) => { const r = el.getBoundingClientRect(); return { k: el.dataset.k!, d: Math.hypot(e.clientX - (r.left + r.width / 2), (e.clientY - (r.top + r.height / 2)) * 1.3) }; });
    const to = slots.reduce((a, b) => (b.d < a.d ? b : a)).k;
    if (to === d.key) return;
    const keys = [...live.current], i = keys.indexOf(d.key), j = keys.indexOf(to);
    keys.splice(j, 0, ...keys.splice(i, 1)); live.current = keys; save(keys);
  };
  const up = () => { if (drag.current?.on) setHeld(null); drag.current = null; };
  const toggle = () => { if (locked) save(sorted.map(keyOf)); store.set(K + ':fri', locked ? '1' : null); setLocked(!locked); };

  return (
    <div class="handbox">
      <div class="handbar">
        <button class={cx('lock', !locked && 'open')} onClick={toggle} aria-pressed={locked} aria-label={locked ? 'Sorteringen är låst. Lås upp för att flytta korten själv' : 'Lås sorteringen'}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2" /><path d={locked ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M8 11V7a4 4 0 0 1 7.6-1.7'} /></svg>
          {locked ? 'Låst' : 'Dra korten'}
        </button>
        {locked && modes.length > 1 && <div class="seg mini-seg">{modes.map(([n], i) => <button key={n} class={cx(i === mode && 'on')} onClick={() => { setMode(i); store.set(K + ':mode', String(i)); }}>{n}</button>)}</div>}
        <button class="vy" onClick={() => { store.set('hand:vy', fan ? null : 'fan'); setFan(!fan); }} aria-label={fan ? 'Visa korten i rader' : 'Visa korten som en solfjäder'}>
          <svg viewBox="0 0 28 24" aria-hidden="true">{fan ? <path d="M3 3h6v8H3zM11 3h6v8h-6zM19 3h6v8h-6zM3 13h6v8H3zM11 13h6v8h-6z" /> : <><rect x="10.5" y="2" width="7" height="13" rx="1" transform="rotate(-32 14 24)" /><rect x="10.5" y="2" width="7" height="13" rx="1" /><rect x="10.5" y="2" width="7" height="13" rx="1" transform="rotate(32 14 24)" /></>}</svg>{fan ? 'Rader' : 'Solfjäder'}
        </button>
      </div>
      <div ref={box} class={cx(fan ? 'vifta' : 'hand', cls, !locked && 'free')} style={fan ? { height: `${fanHeight(shown.length)}px` } : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {shown.map((c, i) => { const k = keyOf(c); return <div key={k} data-k={k} class={cx('cardslot', held === k && 'held')} style={fan ? fanStyle(i, shown.length) : undefined}>{render(c, fan)}</div>; })}
      </div>
    </div>
  );
}
