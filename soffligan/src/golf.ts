/** Soffgolf: banor och fysik. Planen är 200 × 100. */
export type Pt = [number, number];
export interface Bana { n: string; par: number; ut: Pt[]; block: Pt[][]; sand: [number, number, number, number][]; vatten: [number, number, number, number][]; kulor: [number, number, number][]; start: Pt; hal: Pt }
const ruta = (a: number, b: number, c: number, d: number): Pt[] => [[a, b], [c, b], [c, d], [a, d]];
const B = (n: string, par: number, start: Pt, hal: Pt, x: Partial<Bana> = {}): Bana => ({ n, par, start, hal, ut: ruta(8, 12, 192, 88), block: [], sand: [], vatten: [], kulor: [], ...x });
export const BANOR: Bana[] = [
  B('Raka spåret', 2, [25, 50], [168, 50], { ut: ruta(8, 30, 192, 70) }),
  B('Hörnet', 2, [25, 30], [168, 74], { ut: [[8, 10], [192, 10], [192, 90], [144, 90], [144, 50], [8, 50]] }),
  B('Mitt i vägen', 2, [25, 50], [172, 50], { block: [ruta(94, 34, 106, 66)] }),
  B('Sandlådan', 3, [25, 60], [172, 60], { sand: [[78, 34, 126, 88]] }),
  B('Sicksack', 3, [30, 28], [168, 74], { block: [ruta(66, 12, 72, 62), ruta(128, 38, 134, 88)] }),
  B('Dammen', 3, [25, 35], [172, 35], { vatten: [[82, 12, 122, 58]] }),
  B('Studsbollarna', 3, [25, 50], [172, 50], { kulor: [[78, 34, 8], [78, 66, 8], [104, 50, 8], [130, 32, 8], [130, 68, 8]] }),
  B('U-svängen', 3, [25, 29], [25, 71], { block: [ruta(8, 46, 148, 54)] }),
  B('Tratten', 2, [25, 50], [180, 50], { ut: [[8, 10], [112, 10], [150, 38], [192, 38], [192, 62], [150, 62], [112, 90], [8, 90]], block: [ruta(62, 38, 68, 62)] }),
];
export const BOLL = 2.4, HAL = 4.6;
/** Läget vid en tidpunkt (s), fart och inbromsning fram till nästa. */
export type Kf = [number, number, number, number, number, number];
export interface Slag { kf: Kf[]; t: number; x: number; y: number; i: boolean; blot: boolean }
const sidor = (p: Pt[]) => p.map((a, i) => [a, p[(i + 1) % p.length]] as [Pt, Pt]), vagg = new Map<Bana, [Pt, Pt][]>();
const vaggar = (b: Bana) => { let v = vagg.get(b); if (!v) vagg.set(b, (v = [b.ut, ...b.block].flatMap(sidor))); return v; };
const inom = ([a, b, c, d]: number[], x: number, y: number) => x > a && x < c && y > b && y < d;
/** Var är bollen vid tiden t? Samma räkning på servern och på skärmarna. */
export function lage(kf: Kf[], t: number): { x: number; y: number; vx: number; vy: number; v: number } {
  let k = kf[0]; for (const f of kf) { if (f[0] <= t) k = f; else break; } const [t0, x, y, vx, vy, a] = k, v0 = Math.hypot(vx, vy); if (!v0) return { x, y, vx: 0, vy: 0, v: 0 };
  const d = Math.min(t - t0, v0 / a), s = v0 * d - (a * d * d) / 2, v = v0 - a * d; return { x: x + (vx / v0) * s, y: y + (vy / v0) * s, vx: (vx / v0) * v, vy: (vy / v0) * v, v };
}
export const fart = (p: number) => 22 + p * 178;
export function sla(b: Bana, [x0, y0]: Pt, ang: number, p: number): Slag {
  const r3 = (n: number) => Math.round(n * 1000) / 1000, sand = (x: number, y: number) => b.sand.some((s) => inom(s, x, y)), broms = (s: boolean) => (s ? 170 : 44), V = vaggar(b), dt = 0.005;
  let iSand = sand(x0, y0), t = 0; const kf: Kf[] = [], ny = (x: number, y: number, vx: number, vy: number) => kf.push([r3(t), r3(x), r3(y), r3(vx), r3(vy), broms(iSand)]); ny(x0, y0, Math.cos(ang) * fart(p), Math.sin(ang) * fart(p));
  for (let n = 0; n < 2600; n++) {
    t += dt; const k = kf[kf.length - 1]; let { x, y, vx, vy, v } = lage([k], t);
    if (Math.hypot(x - b.hal[0], y - b.hal[1]) < HAL - 0.6 && v < 100) return { kf, t: r3(t), x: b.hal[0], y: b.hal[1], i: true, blot: false };
    if (b.vatten.some((w) => inom(w, x, y))) return { kf, t: r3(t), x: r3(x), y: r3(y), i: false, blot: true };
    if (v <= 0.01) return { kf, t: r3(t), x: r3(x), y: r3(y), i: false, blot: false };
    const stut = (cx: number, cy: number, r: number, e: number) => { const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy); if (d >= r || d < 1e-6) return false; const nx = dx / d, ny2 = dy / d, dot = vx * nx + vy * ny2; x = cx + nx * r; y = cy + ny2 * r; if (dot >= 0) return false; vx -= (1 + e) * dot * nx; vy -= (1 + e) * dot * ny2; return true; };
    let traff = false; for (const [[ax, ay], [bx, by]] of V) { const wx = bx - ax, wy = by - ay, q = Math.max(0, Math.min(1, ((x - ax) * wx + (y - ay) * wy) / (wx * wx + wy * wy))); traff = stut(ax + q * wx, ay + q * wy, BOLL, 0.76) || traff; } for (const [cx, cy, r] of b.kulor) traff = stut(cx, cy, r + BOLL, 0.95) || traff;
    const nu = sand(x, y); if (traff || nu !== iSand) { iSand = nu; ny(x, y, vx, vy); }
  }
  const e = lage(kf, t); return { kf, t: r3(t), x: r3(e.x), y: r3(e.y), i: false, blot: false };
}
/** Hur långt det är kvar att rulla till hålet, runt hinder. För bottarna. */
const kartor = new Map<Bana, Float32Array>();
export function kvar(b: Bana, x: number, y: number) {
  let m = kartor.get(b); const S = 4, W = 50, Hh = 25;
  if (!m) {
    m = new Float32Array(W * Hh).fill(999); const fri = (i: number) => { const X = (i % W) * S + 2, Y = Math.floor(i / W) * S + 2; let inne = false; const P = b.ut; for (let a = 0, c = P.length - 1; a < P.length; c = a++) if (P[a][1] > Y !== P[c][1] > Y && X < ((P[c][0] - P[a][0]) * (Y - P[a][1])) / (P[c][1] - P[a][1]) + P[a][0]) inne = !inne; return inne && !b.block.some((p) => inom([p[0][0] - 2, p[0][1] - 2, p[2][0] + 2, p[2][1] + 2], X, Y)) && !b.vatten.some((w) => inom(w, X, Y)); };
    const ok = Array.from({ length: W * Hh }, (_, i) => fri(i)), g = Math.floor(b.hal[1] / S) * W + Math.floor(b.hal[0] / S); m[g] = 0; const q = [g]; for (let h = 0; h < q.length; h++) { const i = q[h], cx = i % W, cy = Math.floor(i / W); for (let dx = -1; dx < 2; dx++) for (let dy = -1; dy < 2; dy++) { const a = cx + dx, c = cy + dy, j = c * W + a; if (a < 0 || c < 0 || a >= W || c >= Hh || !ok[j]) continue; const d = m[i] + S * Math.hypot(dx, dy); if (d < m[j] - 0.01) { m[j] = d; q.push(j); } } }
    kartor.set(b, m);
  }
  const rak = Math.hypot(x - b.hal[0], y - b.hal[1]); return Math.max(rak, Math.min(999, m[Math.min(Hh - 1, Math.max(0, Math.floor(y / S))) * W + Math.min(W - 1, Math.max(0, Math.floor(x / S)))]));
}
