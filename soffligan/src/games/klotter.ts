import { RITA } from '../ord';
import { Base, Game, fromPids, must, norm, ranking, shuffle, text } from '../types';

interface Item { by: string | null; kind: 'ord' | 'bild'; v: string }
interface S extends Base { phase: 'work' | 'show' | 'over'; chains: Item[][]; step: number; steps: number; sub: Record<string, string>; ci: number; ii: number; likes: Record<string, string[]> }
/** Vilken kedja spelaren har just nu. */
const at = (s: S, pid: string) => { const n = s.pids.length; return (((s.pids.indexOf(pid) - s.step) % n) + n) % n; };
const drawing = (s: S) => s.step % 2 === 0;
/** En teckning är streck åtskilda av |, varje streck är färg:tjocklek:x,y,x,y på en yta av 300 x 300. */
export const okPic = (v: any) => typeof v === 'string' && v.length < 20000 && /^(\d:\d{1,2}:\d{1,3}(,\d{1,3})*)(\|\d:\d{1,2}:\d{1,3}(,\d{1,3})*)*$/.test(v);

export const klotter: Game<S> = {
  id: 'klotter', name: 'Klotterviskan', min: 3, max: 12, cat: 'fest', people: true,
  like: 'Gartic Phone', blurb: 'Viskleken med teckningar. Rita ett ord, nästa gissar, nästa ritar gissningen.',
  rules: ['Alla får varsitt hemligt ord och ritar det på mobilen.', 'Teckningen skickas till nästa person, som skriver vad den föreställer. Den gissningen ritas av personen efter, och så vidare.', 'Till sist visas varje kedja på TV:n, från ordet till det helt fel resultatet. Ge hjärtan till det bästa. Flest hjärtan vinner.'],
  drinkRules: ['Kedjan slutade fel: den som skrev sist dricker 1 klunk', 'Kedjan slutade rätt: den som hade ordet delar ut 2 klunkar'],
  options: [{ id: 'own', label: 'Orden', choices: [['nej', 'Slumpas fram'], ['ja', 'Alla hittar på själva']], def: 'nej' }],
  init(pids, o, ctx) {
    const n = pids.length, d = shuffle([...RITA], ctx.rng), own = o.own === 'ja';
    return { pids, phase: 'work', chains: pids.map((_, i) => (own ? [] : [{ by: null, kind: 'ord', v: d[i] }])), step: own ? -1 : 0, steps: n === 3 ? 3 : Math.min(8, n - (n % 2)), sub: {}, ci: 0, ii: 0, likes: {} };
  },
  view(s, pid) {
    const { chains, sub, ...pub } = s, show = s.phase !== 'work', c = pid && !show && !(pid in sub) ? chains[s.step < 0 ? s.pids.indexOf(pid) : at(s, pid)] : null;
    return { ...pub, done: Object.keys(sub), draw: drawing(s), task: c ? { show: c[c.length - 1] ?? null } : null, items: show ? chains[s.ci].slice(0, s.ii + 1) : null, len: show ? chains[s.ci].length : 0, n: chains.length };
  },
  waiting: (s) => (s.phase === 'work' ? s.pids.filter((p) => !(p in s.sub)) : []),
  act(s, pid, a, ctx) {
    if (a.t === 'next') { must(s.phase === 'show' && (a.at === undefined || a.at === `${s.ci}.${s.ii}`)); return this.tick!(s, ctx); }
    if (a.t === 'like') { must(s.phase === 'show'); const it = s.chains[s.ci][s.ii]; must(it.by && it.by !== pid, 'Du kan inte gilla ditt eget'); const L = (s.likes[`${s.ci}.${s.ii}`] ??= []); if (L.includes(pid)) L.splice(L.indexOf(pid), 1); else L.push(pid); return; }
    must(a.t === 'send' && s.phase === 'work' && !(pid in s.sub), 'Du har redan skickat');
    const pic = s.step >= 0 && drawing(s), v = pic ? a.v : text(a.v, 50); must(pic ? okPic(v) : v.length > 1, pic ? 'Rita något först' : 'Skriv något');
    s.sub[pid] = v; if (!s.pids.every((p) => p in s.sub)) return;
    for (const p of s.pids) s.chains[s.step < 0 ? s.pids.indexOf(p) : at(s, p)].push({ by: p, kind: pic ? 'bild' : 'ord', v: s.sub[p] });
    s.sub = {}; s.step++;
    if (s.step >= s.steps) { s.phase = 'show'; s.ci = 0; s.ii = 0; s.wake = ctx.now + 12000; }
  },
  tick(s, ctx) {
    const c = s.chains[s.ci];
    if (s.ii < c.length - 1) {
      s.ii++; s.wake = ctx.now + 25000; const e = c[s.ii];
      if (s.ii === c.length - 1 && e.kind === 'ord') { if (norm(e.v) === norm(c[0].v)) ctx.give(s.pids[s.ci], 2, 'Ordet kom fram'); else ctx.drink(e.by!, 1, 'Kedjan slutade fel'); }
      return;
    }
    if (s.ci < s.chains.length - 1) { s.ci++; s.ii = 0; s.wake = ctx.now + 12000; return; }
    const got = fromPids(s.pids, () => 0); for (const [k, L] of Object.entries(s.likes)) { const [a, b] = k.split('.').map(Number), by = s.chains[a][b].by; if (by) got[by] += L.length; }
    s.phase = 'over'; s.over = ranking(s.pids, (p) => got[p]); s.over.rows.forEach((r) => (r.score = `${got[r.pid]} ${got[r.pid] === 1 ? 'hjärta' : 'hjärtan'}`));
  },
  bot: (s) => ({ t: 'send', v: s.step >= 0 && drawing(s) ? '0:6:60,150,100,90,150,150,200,90,240,150' : 'Ingen aning' }),
};
