import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import type { View } from '../src/core';
import { Face, FACES } from '../src/faces';

export type Send = (a: any) => void;
export interface PhoneProps { v: any; room: View; me: string; send: Send; myTurn: boolean }
export interface BoardProps { v: any; room: View }

export const P = (room: View, id: string) => room.players.find((p) => p.id === id) ?? { id, name: '?', color: '#999', sips: 0, on: false, auto: true, bot: true, wins: 0, dry: false, gone: true };
/** I lagspel visas varje lag som en spelare, med lagets namn. */
export function sides(room: View): View {
  const g = room.game, t: string[][] | null = g?.v.teams && g.v.side !== undefined ? g.v.teams : null;
  if (!g || !t) return room;
  const lead = (p: string) => t.find((x) => x.includes(p))?.[0] ?? p;
  return {
    ...room, game: { ...g, waiting: [...new Set(g.waiting.map(lead))] },
    players: room.players.map((p) => { const m = t.find((x) => x[0] === p.id); return m ? { ...p, name: `Lag ${p.name}`, auto: m.every((x) => P(room, x).auto) } : p; }),
  };
}
export const plural = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`;
export const cx = (...a: any[]) => a.filter(Boolean).join(' ');

const SUIT: Record<string, string> = { S: '♠', H: '♥', R: '♦', K: '♣' };
const RANK: Record<number, string> = { 11: 'Kn', 12: 'D', 13: 'K', 14: 'E' };
export function Card({ c, on, dim, can, onClick, size = '' }: { c: string; on?: boolean; can?: boolean; dim?: boolean; onClick?: () => void; size?: string }) {
  if (!c || c === '?') return <div class={cx('card back', size)} />;
  const s = c[0], r = parseInt(c.slice(1), 10), T: any = onClick ? 'button' : 'div';
  return (
    <T class={cx('card', size, (s === 'H' || s === 'R') && 'red', on && 'on', can && 'can', dim && 'dim')} onClick={onClick} aria-label={`${{ S: 'Spader', H: 'Hjärter', R: 'Ruter', K: 'Klöver' }[s]} ${RANK[r] ?? r}`}>
      <span class="ix"><b>{RANK[r] ?? r}</b><i>{SUIT[s] + '\uFE0E'}</i></span><i class="pip">{SUIT[s] + '\uFE0E'}</i>
    </T>
  );
}
const MARK: Record<string, string> = { r: '●', g: '▲', b: '■', y: '◆', w: '' };
export const Stop = () => <svg viewBox="0 0 24 24" class="stop" aria-label="Stå över"><circle cx="12" cy="12" r="9" /><path d="M6 18L18 6" /></svg>;
/** Färgkort för Uno och Phase 10. Formen hjälper den som är färgblind. */
export function Tile({ c, label, sub, on, dim, onClick, size = '' }: { c: string; label: ComponentChildren; sub?: string; on?: boolean; dim?: boolean; onClick?: () => void; size?: string }) {
  const T: any = onClick ? 'button' : 'div';
  return <T class={cx('tile', 'c-' + c, size, on && 'on', dim && 'dim', sub && 'has-sub')} onClick={onClick}><span class="mk">{MARK[c]}</span><b>{label}</b>{sub && <small>{sub}</small>}</T>;
}
export const Dot = ({ p, size = 28 }: { p: { name: string; color: string }; size?: number }) =>
  <span class="dot" style={{ background: p.color, width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.5}px` }}>{[...p.name.replace(/^Lag /, '')][0]}</span>;

export function Btn({ onClick, children, kind = '', disabled }: { onClick: () => void; children: ComponentChildren; kind?: string; disabled?: boolean }) {
  return <button class={cx('btn', kind)} onClick={onClick} disabled={disabled}>{children}</button>;
}
export const Actions = ({ children }: { children: ComponentChildren }) => <div class="actions">{children}</div>;
export const Say = ({ children, big }: { children: ComponentChildren; big?: boolean }) => <p class={cx('say', big && 'big')}>{children}</p>;
export const Next = ({ send, label = 'Fortsätt' }: { send: Send; label?: string }) => <Actions><Btn kind="main" onClick={() => send({ t: 'next' })}>{label}</Btn></Actions>;
export const Turn = ({ room, id }: { room: View; id: string }) => <Say><Dot p={P(room, id)} size={22} /> {P(room, id).name} spelar</Say>;

/** Ellips med spelare runt om, för kortspelen på TV:n. */
export function Table({ pids, room, active, info, near, children }: {
  pids: string[]; room: View; active: string[]; info: (p: string) => ComponentChildren; near?: (p: string) => ComponentChildren; children?: ComponentChildren;
}) {
  const W = 1208, H = 566, n = pids.length;
  return (
    <div class="table" style={{ width: `${W}px`, height: `${H}px` }}>
      <div class="felt" />
      <div class="mid">{children}</div>
      {pids.map((p, i) => {
        const a = Math.PI / 2 + (i * 2 * Math.PI) / n, cos = Math.cos(a), sin = Math.sin(a);
        return [
          near && <div class="near" key={p + 'n'} style={{ left: `${W / 2 + cos * 330}px`, top: `${H / 2 + sin * 165}px` }}>{near(p)}</div>,
          <div class={cx('seat', active.includes(p) && 'active')} key={p} style={{ left: `${W / 2 + cos * 506}px`, top: `${H / 2 + sin * 246}px` }}>
            <Dot p={P(room, p)} size={40} /><div><b>{P(room, p).name}</b><span>{info(p)}</span></div>
          </div>,
        ];
      })}
    </div>
  );
}

/** Halvcirkel 0–100 med målzon och visare. */
export function Dial({ target, bands, needles, onChange, left, right }: {
  target: number | null; bands: [number, number][]; needles: { v: number; color: string; name?: string }[]; onChange?: (v: number) => void; left: string; right: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const pt = (v: number, r: number) => { const a = Math.PI * (1 - v / 100); return [250 + Math.cos(a) * r, 250 - Math.sin(a) * r]; };
  const wedge = (lo: number, hi: number) => { const a = pt(Math.max(0, lo), 232), b = pt(Math.min(100, hi), 232); return `M250 250L${a}A232 232 0 0 1 ${b}Z`; };
  const move = (e: PointerEvent) => {
    if (!onChange || (e.type === 'pointermove' && !e.buttons)) return;
    const r = ref.current!.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 500 - 250, y = 250 - ((e.clientY - r.top) / r.height) * 290;
    const a = Math.atan2(Math.max(0, y), x); onChange(Math.round((1 - a / Math.PI) * 1000) / 10);
  };
  const cols = ['#E5531A', '#F2B01E', '#A9CDB4'];
  return (
    <div class="dial">
      <svg ref={ref} viewBox="0 0 500 290" onPointerDown={(e) => { (e.currentTarget as any).setPointerCapture?.(e.pointerId); move(e); }} onPointerMove={move} class={onChange ? 'live' : ''}>
        <path d="M10 250A240 240 0 0 1 490 250Z" fill="#0B3329" />
        <path d="M18 250A232 232 0 0 1 482 250Z" fill={target === null ? '#2A6B57' : '#F7EBD0'} />
        {target === null && [20, 40, 60, 80].map((v) => <path key={v} d={`M${pt(v, 232)}L${pt(v, 212)}`} stroke="#F7EBD0" stroke-width="3" opacity=".5" />)}
        {target !== null && [...bands].reverse().map(([w, p], i) => <path key={p} d={wedge(target - w, target + w)} fill={cols[bands.length - 1 - i]} />)}
        {target !== null && bands.map(([w, p], i) => { const at = i ? (w + bands[i - 1][0]) / 2 : 0; return (i ? [-1, 1] : [1]).map((s) => { const v = target + s * at; if (v < 1 || v > 99) return null; const [x, y] = pt(v, 208); return <text key={p + s} x={x} y={y + 7} text-anchor="middle" font-size="19" font-weight="700" fill="#1D1A16">{p}</text>; }); })}
        {needles.map((n, i) => { const [x, y] = pt(n.v, onChange ? 205 : 186 - (i % 4) * 26), [a, b] = pt(n.v, 186 - (i % 4) * 26); return <g key={i}><path d={`M250 250L${x} ${y}`} stroke="#1D1A16" stroke-width={onChange ? 13 : 9} stroke-linecap="round" /><path d={`M250 250L${x} ${y}`} stroke={n.color} stroke-width={onChange ? 8 : 5} stroke-linecap="round" />{n.name && <><circle cx={a} cy={b} r="15" fill={n.color} stroke="#1D1A16" stroke-width="2" /><text x={a} y={b + 6} text-anchor="middle" font-size="17" font-weight="700" fill="#1D1A16">{[...n.name][0]}</text></>}</g>; })}
        <circle cx="250" cy="250" r="26" fill="#7A2434" /><rect x="0" y="250" width="500" height="40" fill="none" />
      </svg>
      <div class="ends"><b>{left}</b><b>{right}</b></div>
    </div>
  );
}

const SKIN = ['#F6D3B8', '#EBBE99', '#CF9A6E', '#A56B43', '#774A2E'];
const HAIR = { svart: '#231C1C', brunt: '#6B4226', blont: '#EBC25C', rött: '#C2502B', grått: '#B9B7B0' };
const HATS = ['#E8622C', '#3E8E9C', '#7A2434', '#F0B437'];
export function FacePic({ f, i }: { f: Face; i: number }) {
  const h = HAIR[f.hair], sk = SKIN[f.skin], e = f.eyes === 'blå' ? '#2F7FC1' : '#5A3418';
  return (
    <svg viewBox="0 0 100 100" class="face" aria-hidden="true">
      <rect width="100" height="100" fill={['#CFE0D3', '#F4DDA6', '#E9C4B0', '#BFD8DC'][i % 4]} />
      {f.style === 'långt' && <path d="M20 46C16 14 84 14 80 46L84 92H16Z" fill={h} />}
      {f.style === 'lockigt' && [[24, 36], [30, 22], [44, 14], [58, 14], [71, 22], [77, 36], [79, 51], [21, 51]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="13" fill={h} />)}
      <path d="M18 100C20 82 36 79 50 79S80 82 82 100Z" fill={['#7A2434', '#3E8E9C', '#6BA368', '#E8622C', '#5B4B8A'][i % 5]} />
      <rect x="42" y="68" width="16" height="17" rx="6" fill={sk} />
      <ellipse cx="25" cy="51" rx="5" ry="7" fill={sk} /><ellipse cx="75" cy="51" rx="5" ry="7" fill={sk} />
      <ellipse cx="50" cy="48" rx="25" ry="29" fill={sk} />
      {f.style === 'kort' && <path d="M24 46C20 12 80 12 76 46C72 32 62 29 50 30S28 32 24 46Z" fill={h} />}
      {f.style === 'långt' && <path d="M24 48C22 14 78 14 76 48C70 30 58 28 46 26C40 34 30 36 24 48Z" fill={h} />}
      {f.style === 'lockigt' && [[32, 27], [44, 23], [57, 23], [68, 28]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="8" fill={h} />)}
      {f.style === 'flint' && <><path d="M25 42Q21 54 27 60Q28 50 29 42Z" fill={h} /><path d="M75 42Q79 54 73 60Q72 50 71 42Z" fill={h} /></>}
      {f.beard && <path d="M26 54C27 86 73 86 74 54C68 64 60 60 50 60S32 64 26 54Z" fill={h} />}
      <path d="M34 41Q40 37 45 41M55 41Q60 37 66 41" stroke={f.hair === 'blont' ? '#B08A2E' : h} stroke-width="2.6" fill="none" stroke-linecap="round" />
      {[40, 60].map((x) => <g key={x}><ellipse cx={x} cy="49" rx="5.4" ry="4.6" fill="#fff" /><circle cx={x} cy="49" r="3.4" fill={e} /><circle cx={x} cy="49" r="1.4" fill="#111" /></g>)}
      <path d="M50 50L47 58H52" stroke="#0004" stroke-width="2" fill="none" />
      {f.freckles && [[33, 58], [37, 61], [33, 64], [63, 61], [67, 58], [67, 64]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.5" fill="#A14F27" />)}
      <path d="M42 67Q50 73 58 67" stroke="#8A2E2E" stroke-width="3" fill="none" stroke-linecap="round" />
      {f.tache && <path d="M50 60C44 57 38 60 35 66C42 67 47 66 50 63C53 66 58 67 65 66C62 60 56 57 50 60Z" fill={f.beard ? '#0003' : h} />}
      {f.glasses && <g stroke="#1D1A16" stroke-width="2.6" fill="#fff3"><circle cx="40" cy="49" r="9" /><circle cx="60" cy="49" r="9" /><path d="M49 49H51M31 48L25 46M69 48L75 46" /></g>}
      {f.ears && <><circle cx="24" cy="61" r="3.6" fill="#F0B437" stroke="#1D1A16" /><circle cx="76" cy="61" r="3.6" fill="#F0B437" stroke="#1D1A16" /></>}
      {f.hat && <><path d="M23 32C24 4 76 4 77 32Z" fill={HATS[i % 4]} /><rect x="17" y="28" width="66" height="8" rx="4" fill={HATS[(i + 2) % 4]} /></>}
    </svg>
  );
}
export const Person = ({ i, down, on, onClick }: { i: number; down?: boolean; on?: boolean; onClick?: () => void }) => {
  const T: any = onClick ? 'button' : 'div';
  return <T class={cx('person', down && 'down', on && 'on')} onClick={onClick}><FacePic f={FACES[i]} i={i} /><span>{FACES[i].name}</span></T>;
};

export function Sea({ ships, shots, last, onCell, sel, size }: { ships: number[][]; shots: { c: number; hit: boolean }[]; last?: number; onCell?: (c: number) => void; sel?: number; size?: any }) {
  const ship = new Set(ships.flat()), sh = new Map(shots.map((x) => [x.c, x.hit]));
  return (
    <div class="sea" style={size}>
      <span />{[...Array(10)].map((_, i) => <span key={i}>{i + 1}</span>)}
      {[...Array(10)].map((_, y) => [<span key={'r' + y}>{'ABCDEFGHIJ'[y]}</span>, ...[...Array(10)].map((_, x) => {
        const c = y * 10 + x, T: any = onCell ? 'button' : 'div';
        return <T key={c} aria-label={'ABCDEFGHIJ'[y] + (x + 1)} class={cx('cell', ship.has(c) && 'ship', sh.has(c) && (sh.get(c) ? 'hit' : 'miss'), last === c && 'last', sel === c && 'sel')} onClick={onCell && (() => onCell(c))} />;
      })])}
    </div>
  );
}
export const Scores = ({ room, rows, title }: { room: View; rows: { pid: string; txt: ComponentChildren; sub?: ComponentChildren; hot?: boolean }[]; title?: string }) => (
  <div class={cx('scores', rows.length > 9 && 'dense')}>{title && <h3>{title}</h3>}{rows.map((r) => <div class={cx('row', r.hot && 'hot')} key={r.pid}><Dot p={P(room, r.pid)} /><b>{P(room, r.pid).name}</b>{r.sub && <span>{r.sub}</span>}<em>{r.txt}</em></div>)}</div>
);
