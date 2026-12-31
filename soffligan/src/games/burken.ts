import { Base, Game, Rng, after, fromPids, isInt, must, pick, shuffle } from '../types';

export type K = 'bomb' | 'defuse' | 'attack' | 'skip' | 'favor' | 'shuffle' | 'future' | 'nope' | 'k0' | 'k1' | 'k2' | 'k3' | 'k4';
export interface C { id: number; k: K }
export const KORT: Record<K, { n: string; t: string }> = {
  bomb: { n: 'Buktande burk', t: 'Den sprutar. Du är ute om du inte har en klädnypa' }, defuse: { n: 'Klädnypa', t: 'Klarar dig från burken. Göm den i leken igen' }, attack: { n: 'Skicka vidare', t: 'Sluta utan att dra. Nästa tar två turer' },
  skip: { n: 'Smit ut', t: 'Sluta turen utan att dra' }, favor: { n: 'Får jag smaka?', t: 'Någon måste ge dig ett kort' }, shuffle: { n: 'Rör om', t: 'Blanda hela leken' }, future: { n: 'Sniffa', t: 'Se de tre översta korten' }, nope: { n: 'Stopp!', t: 'Stoppa det någon just gjorde' },
  k0: { n: 'Tunnbröd', t: 'Tillbehör, lägg två lika' }, k1: { n: 'Mandelpotatis', t: 'Tillbehör, lägg två lika' }, k2: { n: 'Rödlök', t: 'Tillbehör, lägg två lika' }, k3: { n: 'Gräddfil', t: 'Tillbehör, lägg två lika' }, k4: { n: 'Snaps', t: 'Tillbehör, lägg två lika' },
};
const COUNT: [K, number][] = [['attack', 4], ['skip', 4], ['favor', 4], ['shuffle', 4], ['future', 5], ['nope', 5], ['k0', 4], ['k1', 4], ['k2', 4], ['k3', 4], ['k4', 4]];
export const cat = (k: K) => /^k\d$/.test(k);
type What = 'attack' | 'skip' | 'favor' | 'shuffle' | 'future' | 'par' | 'tre' | 'fem';
interface S extends Base {
  phase: 'play' | 'nope' | 'give' | 'insert' | 'boom' | 'over'; hands: Record<string, C[]>; deck: C[]; out: C[]; dead: string[]; turn: string;
  /** Turer kvar för den som spelar, och om de kommer från en attack. */
  turns: number; under: boolean; combo: boolean; secs: number; ends: number;
  move: { by: string; what: What; cards: K[]; to?: string; want?: K; nopes: number; by2: string } | null; peek: { pid: string; k: K[] } | null; drew: { pid: string; c: C } | null; boom: { pid: string; saved: boolean } | null;
}
const alive = (s: S) => s.pids.filter((p) => !s.dead.includes(p));
const nextUp = (s: S, p: string) => { let n = after(s.pids, p); while (s.dead.includes(n)) n = after(s.pids, n); return n; };
const has = (s: S, p: string, k: K) => s.hands[p].some((c) => c.k === k);
const ORD: K[] = ['defuse', 'nope', 'attack', 'skip', 'future', 'shuffle', 'favor', 'k0', 'k1', 'k2', 'k3', 'k4', 'bomb'];
const sort = (h: C[]) => h.sort((a, b) => ORD.indexOf(a.k) - ORD.indexOf(b.k));
function lose(s: S, p: string, k: K) { const i = s.hands[p].findIndex((c) => c.k === k); return s.hands[p].splice(i, 1)[0]; }
function endTurn(s: S) {
  s.wake = undefined; s.move = null; s.phase = 'play'; s.turns--; if (s.turns > 0 && !s.dead.includes(s.turn)) return;
  s.turn = nextUp(s, s.turn); s.turns = 1; s.under = false; s.peek = null;
}
/** Vilken kombination korten är, eller null. */
export function what(ks: K[], combo: boolean): What | null {
  if (ks.length === 1) return (['attack', 'skip', 'favor', 'shuffle', 'future'] as K[]).includes(ks[0]) ? (ks[0] as What) : null;
  const same = ks.every((k) => k === ks[0]), ok = combo || ks.every(cat);
  return same && ok && ks.length === 2 ? 'par' : same && ok && ks.length === 3 ? 'tre' : combo && ks.length === 5 && new Set(ks).size === 5 ? 'fem' : null;
}
function resolve(s: S, ctx: any) {
  const m = s.move!; s.wake = undefined; s.move = null; s.phase = 'play';
  if (m.nopes % 2) { s.last = `Stopp! ${KORT[m.cards[0]].n} stoppades`; return; }
  const to = m.to && !s.dead.includes(m.to) ? m.to : null, by = ctx.name(m.by);
  if (m.what === 'attack') { const n = (s.under ? s.turns : 0) + 2; s.turn = nextUp(s, m.by); s.turns = n; s.under = true; s.peek = null; s.last = `${ctx.name(s.turn)} måste ta ${n} turer`; ctx.drink(s.turn, 1, 'Fick turer skickade till sig'); }
  else if (m.what === 'skip') { s.last = `${by} hoppar över`; endTurn(s); }
  else if (m.what === 'shuffle') { shuffle(s.deck, ctx.rng); s.peek = null; s.last = 'Leken är blandad'; }
  else if (m.what === 'future') { s.peek = { pid: m.by, k: s.deck.slice(-3).reverse().map((c) => c.k) }; s.last = `${by} kikar på de tre översta korten`; }
  else if (m.what === 'fem') { const i = s.out.findIndex((c) => c.k === m.want); if (i >= 0) { s.hands[m.by].push(...s.out.splice(i, 1)); sort(s.hands[m.by]); s.last = `${by} tar ${KORT[m.want!].n.toLowerCase()} från slänghögen`; } }
  else if (!to || !s.hands[to].length) s.last = 'Det fanns inget kort att ta';
  else if (m.what === 'favor') { s.move = m; s.phase = 'give'; s.last = `${ctx.name(to)} måste ge ${by} ett kort`; }
  else if (m.what === 'par') { const c = pick(s.hands[to], ctx.rng); move(s, to, m.by, c); s.last = `${by} snor ett kort från ${ctx.name(to)}`; }
  else { const c = s.hands[to].find((x) => x.k === m.want); if (c) move(s, to, m.by, c); s.last = c ? `${by} får ${KORT[m.want!].n.toLowerCase()} av ${ctx.name(to)}` : `${ctx.name(to)} hade ingen ${KORT[m.want!].n.toLowerCase()}`; }
}
const move = (s: S, a: string, b: string, c: C) => { s.hands[a].splice(s.hands[a].indexOf(c), 1); s.hands[b].push(c); sort(s.hands[b]); };
function deckOf(n: number, rng: Rng) {
  let id = 0; const packs = n > 5 ? 2 : 1, d: C[] = []; for (let i = 0; i < packs; i++) for (const [k, m] of COUNT) for (let j = 0; j < m; j++) d.push({ id: id++, k });
  shuffle(d, rng); const hands = Array.from({ length: n }, () => [...d.splice(0, 7), { id: id++, k: 'defuse' as K }]);
  // Två spelare får två desarmeringar i leken, annars alla som är kvar.
  for (let i = 0; i < (n === 2 ? 2 : packs * 6 - n); i++) d.push({ id: id++, k: 'defuse' }); for (let i = 0; i < n - 1; i++) d.push({ id: id++, k: 'bomb' });
  return { hands, d: shuffle(d, rng), total: id };
}

export const burken: Game<S> = {
  id: 'burken', name: 'Surströmming', min: 2, max: 10, cat: 'kort',
  like: 'Exploding Kittens', blurb: 'Dra kort tills någon får den buktande burken. Sist kvar vid bordet vinner.',
  rules: ['Alla får sju kort och en klädnypa. I leken ligger en burk färre än antalet spelare.', 'På din tur lägger du hur många kort du vill, eller inga. Sedan avslutar du genom att dra ett kort.', 'Drar du en burk är du ute, om du inte har en klädnypa. Då stoppar du tillbaka burken var du vill i leken, utan att någon ser.', 'Skicka vidare: du slutar utan att dra och nästa tar två turer. Skickar den personen också vidare läggs turerna ihop.', 'Smit ut: sluta utan att dra. Har du flera turer gäller det bara en av dem.', 'Får jag smaka: välj någon som måste ge dig ett kort. De väljer vilket.', 'Sniffa: se de tre översta korten. Rör om: blanda leken.', 'Stopp! stoppar allt utom burkar och klädnypor, innan tiden går ut. Ett Stopp! kan stoppas av ett nytt Stopp!', 'Två lika tillbehör: sno ett slumpat kort. Tre lika: be om ett visst kort, och få det om personen har det.', 'Specialkombinationer: då räcker två eller tre lika av vilket kort som helst, och fem olika kort låter dig ta ett kort ur slänghögen.'],
  drinkRules: ['Får burken: 3 klunkar', 'Får turer skickade till sig: 1 klunk', 'Vinnaren delar ut 3 klunkar'],
  options: [{ id: 'secs', label: 'Tid att säga stopp', choices: [[3, '3 s'], [5, '5 s'], [8, '8 s']], def: 5 }, { id: 'combo', label: 'Specialkombinationer', choices: [['nej', 'Nej'], ['ja', 'Ja']], def: 'nej' }],
  live: { secs: (s, v) => { s.secs = v; }, combo: (s, v) => { s.combo = v === 'ja'; } },
  init(pids, o, ctx) {
    const { hands, d } = deckOf(pids.length, ctx.rng);
    return { pids, phase: 'play', hands: Object.fromEntries(pids.map((p, i) => [p, sort(hands[i])])), deck: d, out: [], dead: [], turn: pick(pids, ctx.rng), turns: 1, under: false, combo: o.combo === 'ja', secs: +o.secs, ends: 0, move: null, peek: null, drew: null, boom: null };
  },
  view(s, pid) {
    const { hands, deck, out, peek, drew, move: m, ...pub } = s;
    return { ...pub, move: m, hand: pid ? hands[pid] ?? null : null, counts: fromPids(s.pids, (p) => hands[p].length), deckLeft: deck.length, bombs: alive(s).length - 1, top: out[out.length - 1] ?? null, outKinds: s.combo ? [...new Set(out.map((c) => c.k))] : [], peek: peek && peek.pid === pid ? peek.k : null, drew: drew && drew.pid === pid ? drew.c : null };
  },
  waiting: (s) => (s.phase === 'play' || s.phase === 'insert' ? [s.turn] : s.phase === 'give' ? [s.move!.to!] : []),
  act(s, pid, a, ctx) {
    must(!s.dead.includes(pid), 'Du är ute');
    if (a.t === 'nope') {
      must(s.phase === 'nope', 'För sent'); must(has(s, pid, 'nope'), 'Du har inget Stopp!'); must(s.move!.by2 !== pid, 'Du kan inte stoppa dig själv');
      s.out.push(lose(s, pid, 'nope')); s.move!.nopes++; s.move!.by2 = pid; s.last = `${ctx.name(pid)}: Stopp!`; s.ends = s.wake = ctx.now + s.secs * 1000; return;
    }
    if (a.t === 'give') {
      must(s.phase === 'give' && s.move!.to === pid); const c = s.hands[pid].find((x) => x.id === a.id); must(c, 'Välj ett kort'); const by = s.move!.by;
      move(s, pid, by, c); s.drew = { pid: by, c }; s.move = null; s.phase = 'play'; s.last = `${ctx.name(pid)} gav ${ctx.name(by)} ett kort`; return;
    }
    if (a.t === 'insert') {
      must(s.phase === 'insert' && s.turn === pid && isInt(a.pos, 0, s.deck.length)); const i = s.hands[pid].findIndex((c) => c.k === 'bomb');
      s.deck.splice(s.deck.length - a.pos, 0, ...s.hands[pid].splice(i, 1)); s.peek = null; s.boom = null; s.last = `${ctx.name(pid)} gömde burken i leken`; endTurn(s); return;
    }
    must(s.phase === 'play' && s.turn === pid, 'Vänta på din tur');
    if (a.t === 'draw') {
      const c = s.deck.pop()!; s.peek = null; s.drew = null;
      if (c.k !== 'bomb') { s.hands[pid].push(c); sort(s.hands[pid]); s.drew = { pid, c }; s.last = `${ctx.name(pid)} drog ett kort`; endTurn(s); return; }
      if (has(s, pid, 'defuse')) { s.out.push(lose(s, pid, 'defuse')); s.hands[pid].push(c); s.boom = { pid, saved: true }; s.phase = 'insert'; s.last = `${ctx.name(pid)} fick burken men hade klädnypa!`; return; }
      s.out.push(...s.hands[pid].splice(0), c); s.dead.push(pid); s.boom = { pid, saved: false }; s.last = `${ctx.name(pid)} fick burken i ansiktet!`; ctx.drink(pid, 3, 'Fick burken'); s.phase = 'boom'; s.wake = ctx.now + 3800; return;
    }
    must(a.t === 'play' && Array.isArray(a.ids) && new Set(a.ids).size === a.ids.length); const cs = a.ids.map((i: any) => s.hands[pid].find((c) => c.id === i)) as C[]; must(cs.length && cs.every(Boolean), 'Välj kort');
    const w = what(cs.map((c) => c.k), s.combo); must(w, 'De korten går inte att spela så'); const aim = w === 'favor' || w === 'par' || w === 'tre';
    if (aim) must(typeof a.to === 'string' && a.to !== pid && alive(s).includes(a.to) && s.hands[a.to].length, 'Välj någon som har kort');
    if (w === 'tre') must(a.want in KORT && a.want !== 'bomb', 'Välj vilket kort du vill ha'); if (w === 'fem') must(s.out.some((c) => c.k === a.want) && a.want !== 'bomb', 'Det kortet finns inte i slänghögen');
    s.hands[pid] = s.hands[pid].filter((c) => !cs.includes(c)); s.out.push(...cs); s.drew = null; s.move = { by: pid, what: w, cards: cs.map((c) => c.k), to: aim ? a.to : undefined, want: w === 'tre' || w === 'fem' ? a.want : undefined, nopes: 0, by2: pid };
    s.last = undefined; s.phase = 'nope'; s.ends = s.wake = ctx.now + s.secs * 1000;
  },
  tick(s, ctx) {
    s.wake = undefined;
    if (s.phase === 'boom') {
      s.boom = null; const left = alive(s);
      if (left.length === 1) { ctx.give(left[0], 3, 'Sist kvar'); const r = [left[0], ...[...s.dead].reverse()]; s.phase = 'over'; s.over = { winners: left, rows: r.map((pid, i) => ({ pid, score: i ? `Plats ${i + 1}` : 'Sist kvar' })) }; return; }
      s.turns = 0; endTurn(s); return;
    }
    if (s.phase !== 'nope') return;
    // Bottarna säger nej först när tiden är ute.
    const m = s.move!;
    for (const p of shuffle(alive(s).filter((x) => x !== m.by2 && has(s, x, 'nope') && !(ctx.human?.(x) ?? false)), ctx.rng)) {
      const hurt = m.to === p || (m.what === 'attack' && nextUp(s, m.by) === p), off = m.nopes % 2 === 1, lv = ctx.level?.(p) ?? 2;
      const chance = off ? (p === m.by ? [0.3, 0.6, 0.8][lv - 1] : 0) : p === m.by ? 0 : hurt ? [0.35, 0.65, 0.85][lv - 1] : [0.1, 0.05, 0.02][lv - 1];
      if (ctx.rng() < chance) return burken.act(s, p, { t: 'nope' }, ctx);
    }
    resolve(s, ctx);
  },
  bot(s, pid, ctx) {
    const h = s.hands[pid], lv = ctx.lv ?? 2, foes = alive(s).filter((p) => p !== pid), rich = foes.filter((p) => s.hands[p].length), worth = (c: C) => ({ defuse: 9, nope: 6, attack: 5, skip: 5, future: 4, shuffle: 3, favor: 3 } as Record<string, number>)[c.k] ?? (h.filter((x) => x.k === c.k).length > 1 ? 2 : 0);
    if (s.phase === 'give') return { t: 'give', id: (lv === 1 ? pick(h, ctx.rng) : [...h].sort((a, b) => worth(a) - worth(b))[0]).id };
    if (s.phase === 'insert') return { t: 'insert', pos: lv === 1 || ctx.rng() < 0.4 ? Math.floor(ctx.rng() * (s.deck.length + 1)) : s.turns > 1 ? s.deck.length : Math.min(s.deck.length, ctx.rng() < 0.6 ? 0 : 1) };
    const one = (k: K) => h.find((c) => c.k === k), play = (cs: C[], more = {}) => ({ t: 'play', ids: cs.map((c) => c.id), ...more }), risk = (alive(s).length - 1) / s.deck.length, know = s.peek?.pid === pid ? s.peek.k[0] : null, target = () => [...rich].sort((a, b) => s.hands[b].length - s.hands[a].length)[0];
    if (lv === 1) { const c = h.filter((x) => what([x.k], false) && (x.k !== 'favor' || rich.length)); return c.length && ctx.rng() < 0.22 ? play([pick(c, ctx.rng)], { to: rich.length ? pick(rich, ctx.rng) : undefined }) : { t: 'draw' }; }
    const flee = one('attack') ?? one('skip') ?? (know === 'bomb' ? one('shuffle') : undefined);
    if (know === 'bomb') return flee ? play([flee]) : { t: 'draw' };
    if (know) return { t: 'draw' };
    if (rich.length) {
      const groups = [0, 1, 2, 3, 4].map((i) => h.filter((c) => c.k === `k${i}`)), three = groups.find((g) => g.length >= 3), two = groups.find((g) => g.length === 2);
      if (three && lv === 3) return play(three.slice(0, 3), { to: target(), want: 'defuse' }); if (two && ctx.rng() < 0.5) return play(two, { to: target() }); if (one('favor') && ctx.rng() < 0.4) return play([one('favor')!], { to: target() });
    }
    if (one('future') && risk > (lv === 3 ? 0.08 : 0.14)) return play([one('future')!]);
    if (flee && risk > (one('defuse') ? 0.34 : lv === 3 ? 0.13 : 0.2)) return play([flee]);
    return { t: 'draw' };
  },
};
