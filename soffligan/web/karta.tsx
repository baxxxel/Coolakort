import { useEffect, useRef, useState } from 'preact/hooks';
import { cx } from './ui';

type Pin = [number, number];
export interface Nal { at: Pin; color: string; label?: string; name?: string; ratt?: boolean }
interface Land { cc: string | null; path: Path2D; box: [number, number, number, number] }
interface Karta { land: Land[]; sjo: Path2D; box: [number, number, number, number] }

// Mercator i enheter där hela jorden är 1000 bred. Kartan börjar mitt i Berings sund, så att Ryssland hänger ihop.
const VANSTER = -169, R = Math.PI / 180;
export const px = (lon: number) => (((lon < VANSTER ? lon + 360 : lon) - VANSTER) / 360) * 1000;
export const py = (lat: number) => (500 / Math.PI) * -Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * R) / 2));
const lonAt = (x: number) => { const l = (x / 1000) * 360 + VANSTER; return l > 180 ? l - 360 : l; }, latAt = (y: number) => (2 * Math.atan(Math.exp((-y * Math.PI) / 500)) - Math.PI / 2) / R;
/** Det synliga området från början: [väst, söder, öst, norr]. */
const RUTA: Record<string, [number, number, number, number]> = { varld: [-168, -56, 190, 77], sverige: [9.5, 55, 25.5, 69.3] };
const ram = (k: string): [number, number, number, number] => { const [a, b, c, d] = RUTA[k]; return [((a - VANSTER) / 360) * 1000, py(d), ((c - VANSTER) / 360) * 1000, py(b)]; };

const hamtat: Record<string, Promise<Karta>> = {};
function hamta(namn: string): Promise<Karta> {
  return (hamtat[namn] ??= fetch(`/spela/karta/${namn}.json`).then((r) => { if (!r.ok) throw new Error('karta'); return r.json(); }).then((j: any) => {
    const bana = (rings: number[][]) => {
      const p = new Path2D(), box: [number, number, number, number] = [1e9, 1e9, -1e9, -1e9];
      for (const r of rings) {
        let x = 0, y = 0; const pts: Pin[] = []; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; pts.push([x / j.q, y / j.q]); }
        // Hela ringen flyttas om den ligger väster om kartans kant, annars skulle den dras tvärs över.
        const over = pts.reduce((a, q) => a + q[0], 0) / pts.length < VANSTER ? 360 : 0;
        pts.forEach(([lo, la], i) => { const X = ((lo + over - VANSTER) / 360) * 1000, Y = py(la); if (i) p.lineTo(X, Y); else p.moveTo(X, Y); box[0] = Math.min(box[0], X); box[1] = Math.min(box[1], Y); box[2] = Math.max(box[2], X); box[3] = Math.max(box[3], Y); }); p.closePath();
      }
      return { path: p, box };
    };
    return { land: j.land.map((l: any) => ({ cc: l.cc, ...bana(l.r) })), sjo: bana(j.sjo).path, box: ram(namn) };
  }).catch((e) => { delete hamtat[namn]; throw e; }));
}
export const forladda = (namn: string) => { hamta(namn).catch(() => {}); };

interface Vy { k: number; x: number; y: number }
/** Kartan. Med onPick går den att zooma, dra och sätta nålar i. fit visar en del så att alla punkter får plats. */
export function KartVy({ karta, pins, onPick, fit, mark, lines, class: cl }: { karta: string; pins: Nal[]; onPick?: (p: Pin) => void; fit?: Pin[]; mark?: string[] | null; lines?: [Pin, Pin, string][]; class?: string }) {
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), vy = useRef<Vy>({ k: 1, x: 500, y: 0 }), data = useRef<Karta | null>(null), rita = useRef<() => void>(() => {}), [, omrita] = useState(0), [fel, setFel] = useState(false), size = useRef({ w: 1, h: 1 }), fri = useRef(!!onPick);
  const minK = () => { const r = ram(karta), { w, h } = size.current; return karta === 'varld' ? w / (r[2] - r[0]) : Math.min(w / (r[2] - r[0]), h / (r[3] - r[1])) * 0.92; }, maxK = () => (karta === 'varld' ? 90 : 130);
  const klam = () => { if (fit && !fri.current) return; const v = vy.current, r = ram(karta), { w, h } = size.current; v.k = Math.max(minK(), Math.min(maxK(), v.k)); const a = (lo: number, hi: number, c: number, half: number) => (hi - lo < half * 2 ? (lo + hi) / 2 : Math.max(lo + half, Math.min(hi - half, c))); const m = karta === 'varld' ? 0 : 6; v.x = a(r[0] - m, r[2] + m, v.x, w / 2 / v.k); v.y = a(r[1] - m, r[3] + m, v.y, h / 2 / v.k); };
  const hem = () => {
    const r = ram(karta), { w, h } = size.current, f = fit?.length ? fit : null; if (!f) { vy.current = { k: minK(), x: (r[0] + r[2]) / 2, y: karta === 'varld' ? py(30) : (r[1] + r[3]) / 2 }; return klam(); }
    const xs = f.map((p) => px(p[1])), ys = f.map((p) => py(p[0])), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys), min = karta === 'varld' ? 40 : 7, W = Math.max(b - a, min) * 1.3, H = Math.max(d - c, min * 0.6) * 1.3; vy.current = { k: Math.min(maxK(), w / W, (h - 60) / H), x: (a + b) / 2, y: (c + d) / 2 - 20 / Math.min(w / W, (h - 60) / H) }; klam();
  };
  rita.current = () => {
    const c = cv.current, m = data.current; if (!c) return; const g = c.getContext('2d')!, { w, h } = size.current, dpr = Math.min(2, devicePixelRatio || 1), v = vy.current; if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2F7F88'; g.fillRect(0, 0, c.width, c.height); if (!m) return;
    g.setTransform(v.k * dpr, 0, 0, v.k * dpr, (w / 2 - v.x * v.k) * dpr, (h / 2 - v.y * v.k) * dpr); const a = v.x - w / 2 / v.k, b = v.y - h / 2 / v.k, e = v.x + w / 2 / v.k, f = v.y + h / 2 / v.k;
    g.lineWidth = Math.min(1.1, 0.55 + v.k * 0.03) / v.k; g.lineJoin = 'round'; g.strokeStyle = '#8A6F4E';
    for (const l of m.land) { if (l.box[0] > e || l.box[2] < a || l.box[1] > f || l.box[3] < b) continue; g.fillStyle = mark && l.cc && mark.includes(l.cc) ? '#F2B01E' : karta === 'sverige' && l.cc !== 'SE' ? '#CDBE9C' : '#F7EBD0'; g.fill(l.path); g.stroke(l.path); }
    g.fillStyle = '#2F7F88'; g.fill(m.sjo);
  };
  const tick = useRef(0), uppdatera = () => { if (!tick.current) tick.current = requestAnimationFrame(() => { tick.current = 0; rita.current(); omrita((n) => n + 1); }); };
  const key = JSON.stringify([karta, fit, mark]);
  useEffect(() => {
    let bort = false, igen: any; fri.current = false; const matt = () => { const b = box.current; if (!b || !b.clientWidth) return; const w = b.clientWidth, h = b.clientHeight; if (w === size.current.w && h === size.current.h) return; size.current = { w, h }; if (fri.current) klam(); else hem(); uppdatera(); };
    size.current = { w: 1, h: 1 }; matt(); const ladda = () => hamta(karta).then((m) => { if (bort) return; data.current = m; setFel(false); uppdatera(); }).catch(() => { if (bort) return; setFel(true); igen = setTimeout(ladda, 2500); }); data.current = null; ladda();
    const ro = new ResizeObserver(matt); ro.observe(box.current!); return () => { bort = true; clearTimeout(igen); ro.disconnect(); cancelAnimationFrame(tick.current); tick.current = 0; };
  }, [key]);
  // Ett finger drar, två zoomar, ett kort tryck sätter nålen.
  const pek = useRef(new Map<number, Pin>()), start = useRef<{ x: number; y: number; t: number; flytt: boolean } | null>(null);
  const plats = (e: PointerEvent): Pin => { const r = box.current!.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * size.current.w, ((e.clientY - r.top) / r.height) * size.current.h]; };
  const zoom = (f: number, [x, y]: Pin) => { const v = vy.current, { w, h } = size.current, wx = v.x + (x - w / 2) / v.k, wy = v.y + (y - h / 2) / v.k; v.k = Math.max(minK(), Math.min(maxK(), v.k * f)); v.x = wx - (x - w / 2) / v.k; v.y = wy - (y - h / 2) / v.k; fri.current = true; klam(); uppdatera(); };
  const ner = (e: PointerEvent) => { if (!onPick || (e.target as Element).closest('button')) return; try { box.current!.setPointerCapture(e.pointerId); } catch { /* gammal webbläsare */ } const p = plats(e); pek.current.set(e.pointerId, p); start.current = pek.current.size === 1 ? { x: p[0], y: p[1], t: Date.now(), flytt: false } : null; };
  const dra = (e: PointerEvent) => {
    const P = pek.current, old = P.get(e.pointerId); if (!old) return; const p = plats(e), v = vy.current;
    if (P.size === 1) { const s = start.current; if (s && !s.flytt && Math.hypot(p[0] - s.x, p[1] - s.y) < 9) return; if (s) s.flytt = true; v.x -= (p[0] - old[0]) / v.k; v.y -= (p[1] - old[1]) / v.k; fri.current = true; klam(); uppdatera(); P.set(e.pointerId, p); return; }
    const o = [...P].find(([id]) => id !== e.pointerId)![1], d0 = Math.hypot(old[0] - o[0], old[1] - o[1]), d1 = Math.hypot(p[0] - o[0], p[1] - o[1]); v.x -= (p[0] - old[0]) / 2 / v.k; v.y -= (p[1] - old[1]) / 2 / v.k; P.set(e.pointerId, p); zoom(d1 / Math.max(1, d0), [(p[0] + o[0]) / 2, (p[1] + o[1]) / 2]);
  };
  const upp = (e: PointerEvent) => { const s = start.current, had = pek.current.delete(e.pointerId); start.current = null; if (!had || e.type === 'pointercancel' || !s || s.flytt || Date.now() - s.t > 700) return; const [x, y] = plats(e), v = vy.current, { w, h } = size.current, lat = latAt(v.y + (y - h / 2) / v.k), lon = lonAt(v.x + (x - w / 2) / v.k); onPick!([Math.round(Math.max(-84, Math.min(84, lat)) * 1000) / 1000, Math.round(lon * 1000) / 1000]); };
  const v = vy.current, { w, h } = size.current, pos = ([la, lo]: Pin): Pin => [(px(lo) - v.x) * v.k + w / 2, (py(la) - v.y) * v.k + h / 2];
  return (
    <div ref={box} class={cx('karta', onPick && 'aktiv', cl)} onPointerDown={ner} onPointerMove={dra} onPointerUp={upp} onPointerCancel={upp} onWheel={onPick && ((e: WheelEvent) => { e.preventDefault(); const r = box.current!.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * 0.002), [e.clientX - r.left, e.clientY - r.top]); })}>
      <canvas ref={cv} aria-hidden="true" />
      <svg class="nalar" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        {lines?.map(([a, b, c], i) => { const [x, y] = pos(a), [X, Y] = pos(b); return <path key={i} d={`M${x} ${y}L${X} ${Y}`} stroke={c} stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round" />; })}
        {pins.map((p, i) => { const [x, y] = pos(p.at); return <g key={i} class={cx('nal', p.ratt && 'ratt')} transform={`translate(${x} ${y})`}>{p.ratt ? <><circle r="17" fill="#21140D" /><circle r="13" fill="#F7EBD0" /><circle r="7.5" fill="#D2321F" /></> : <><path d="M0 0L-4 -14H4Z" fill="#21140D" /><circle cy="-24" r="15" fill={p.color} stroke="#21140D" stroke-width="2.5" /><text y="-18.5" text-anchor="middle">{p.label}</text></>}</g>; })}
      </svg>
      {onPick && <div class="zoom"><button aria-label="Zooma in" onClick={() => zoom(1.8, [w / 2, h / 2])}>+</button><button aria-label="Zooma ut" onClick={() => zoom(1 / 1.8, [w / 2, h / 2])}>−</button></div>}
      {fel && <p class="kartfel">Kartan laddas inte. Försöker igen.</p>}
    </div>
  );
}
