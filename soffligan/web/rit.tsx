import { useEffect, useRef, useState } from 'preact/hooks';
import { store } from './net';
import { cx } from './ui';

export const INK = ['#1B1512', '#D2321F', '#E5831A', '#F2B01E', '#2E8245', '#1F62A8', '#8C4A9E', '#FFFCF3'];
/** Visar en teckning. */
export const Pic = ({ v }: { v: string }) => (
  <svg class="pic" viewBox="0 0 300 300" role="img" aria-label="Teckning"><rect width="300" height="300" fill="#FFFCF3" />{v.split('|').map((s, i) => { const [c, w, p] = s.split(':'); return <Stroke key={i} c={+c} w={+w} p={p ?? ''} />; })}</svg>
);
const Stroke = ({ c, w, p }: { c: number; w: number; p: string }) => { const n = p.split(',').map(Number); return n.length < 4 ? <circle cx={n[0]} cy={n[1]} r={w / 2} fill={INK[c]} /> : <polyline points={p} fill="none" stroke={INK[c]} stroke-width={w} stroke-linecap="round" stroke-linejoin="round" />; };

/** Ritytan. Utkastet sparas så att det finns kvar om sidan laddas om. */
export function Rita({ id, onChange }: { id: string; onChange: (v: string) => void }) {
  const [v, setV] = useState<string[]>(() => { const o = (store.get('rit') ?? '').split('#'); return o[0] === id && o[1] ? o[1].split('|') : []; }), [c, setC] = useState(0), [w, setW] = useState(6);
  const now = useRef<number[] | null>(null), box = useRef<HTMLDivElement>(null), [, tick] = useState(0);
  const full = v.join('|').length > 17000;
  useEffect(() => { const s = v.join('|'); store.set('rit', `${id}#${s}`); onChange(s); }, [v]);
  const at = (e: PointerEvent) => { const r = box.current!.getBoundingClientRect(), f = (n: number, a: number, b: number) => Math.max(0, Math.min(300, Math.round(((n - a) / b) * 300))); return [f(e.clientX, r.left, r.width), f(e.clientY, r.top, r.height)]; };
  const down = (e: PointerEvent) => { if (full || now.current) return; box.current!.setPointerCapture(e.pointerId); now.current = at(e); tick((x) => x + 1); };
  const move = (e: PointerEvent) => { const n = now.current; if (!n || n.length > 1600) return; for (const x of (e as any).getCoalescedEvents?.().length ? (e as any).getCoalescedEvents() : [e]) { const [a, b] = at(x), l = n.length; if (Math.hypot(a - n[l - 2], b - n[l - 1]) >= 3) n.push(a, b); } tick((x) => x + 1); };
  const up = () => { const n = now.current; now.current = null; if (n) setV((o) => [...o, `${c}:${w}:${n.join(',')}`]); };
  return (
    <div class="rita">
      <div ref={box} class="yta" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><Pic v={[...v, ...(now.current ? [`${c}:${w}:${now.current.join(',')}`] : [])].join('|') || '7:1:0,0'} /></div>
      <div class="farger">{INK.map((x, i) => <button key={x} class={cx(i === c && 'on')} style={{ background: x }} aria-label={['Svart', 'Röd', 'Orange', 'Gul', 'Grön', 'Blå', 'Lila', 'Sudd'][i]} onClick={() => setC(i)}>{i === 7 && 'Sudd'}</button>)}</div>
      <div class="pennor"><div class="seg">{[[3, 'Tunn'], [6, 'Mellan'], [16, 'Tjock']].map(([n, l]) => <button key={n} class={cx(w === n && 'on')} onClick={() => setW(n as number)}>{l}</button>)}</div><button class="link" disabled={!v.length} onClick={() => setV(v.slice(0, -1))}>Ångra</button><button class="link" disabled={!v.length} onClick={() => setV([])}>Rensa</button></div>
      {full && <p class="hintp">Nu är bilden full. Ångra något om du vill rita mer.</p>}
    </div>
  );
}
