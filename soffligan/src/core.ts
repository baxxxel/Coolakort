import { GAMES, byId } from './games';
import { Base, Ctx, Lv, Rng, must, pick, shuffle } from './types';

export const COLORS = ['#E4572E', '#F2B134', '#6BA368', '#3E8E9C', '#B75D9B', '#D98E73', '#8FB8DE', '#C9D56B', '#A06CD5', '#F28AA5', '#5FC9A8', '#C98B3C', '#E0D2B4', '#7C93C3', '#D64550', '#9BA17B'];
const BOTS = ['Göran', 'Lisbet', 'Kjell', 'Gunvor', 'Roffe', 'Maggan', 'Uffe', 'Birgit', 'Lasse', 'Gittan', 'Conny', 'Anki', 'Benke', 'Solveig', 'Stickan'];
const DARES = [
  'Säg något snällt till personen till vänster', 'Tala som en sportkommentator till nästa runda', 'Res dig och buga', 'Prata utan bokstaven S till nästa runda',
  'Gör din bästa djurimitation', 'Berätta om din sämsta frisyr', 'Skåla åt alla i rummet', 'Håll upp fem saker som börjar på K, fort',
  'Nynna en låt tills någon gissar den', 'Dansa i tio sekunder', 'Säg alfabetet baklänges från G', 'Ge laget ett nytt lagnamn', 'Avslöja en onödig talang',
  'Gör en tyst segergest i slow motion', 'Härma någon i rummet tills någon gissar vem', 'Hämta något att dricka åt den som vill ha',
];
export const LEVELS = {
  calm: { name: 'Lugnt', hint: 'Hälften så många klunkar', scale: 0.5 },
  normal: { name: 'Vanligt', hint: 'Alla klunkar räknas', scale: 1 },
};
export const MUSIC: [string, string][] = [['off', 'Av'], ['soffa', 'Soffjazz'], ['disco', 'Disco'], ['arkad', 'Arkad'], ['lofi', 'Lofi'], ['spanning', 'Spänning'], ['hets', 'Hets']];
export const BOT_LV: [Lv, string][] = [[1, 'Lätt'], [2, 'Vanlig'], [3, 'Svår']];
/** Klunkhjulet snurrar så här länge, och visar sedan vem det blev. */
export const HJUL = 6000, HJULVISA = 4000;
const WATER_EVERY = 30 * 60_000, MAX_PLAYERS = 16;

export interface Player {
  id: string; token: string; name: string; color: string; bot?: boolean; lv?: Lv;
  /** Servern spelar åt en frånvarande spelare. */
  auto?: boolean; gone?: boolean;
  /** Senaste numrerade tryck som servern tagit emot. */
  seq?: number; dry?: boolean; sips: number;
}
export interface Feed { id: number; pid: string | null; kind: 'drink' | 'dare' | 'water' | 'glas' | 'shot'; n: number; reason: string; text?: string; from?: string }
export interface RoomState {
  code: string; players: Player[]; nid: number;
  /** Den som ensam får välja spel och ändra regler. null: alla får. */
  host: string | null;
  game: { id: string; s: Base; key: number } | null;
  sel: string; opts: Record<string, Record<string, any>>; seats: string[] | null;
  drink: { on: boolean; level: keyof typeof LEVELS; water: number; auto?: boolean };
  /** Hejarop från mobilerna i dricklekarna. Räknaren gör att TV:n ser när det kommer ett nytt. */
  heja?: { n: number; pid: string; at: number };
  sound: { fx: boolean; music: string; vol: number; mute?: boolean; test?: { id: number; what: string; until: number } };
  /** Klunkhjulet: vem som helst kan snurra det mitt i ett spel. Spelet väntar så länge. */
  hjul?: { id: number; pids: string[]; win: string; av: string; at: number; klar: boolean };
  /** Mobilen som spelar ljudet i stället för TV:n, och om TV:n fått igång sitt ljud. */
  hogtalare?: string; tvljud?: string;
  feed: Feed[]; gives: { id: number; pid: string; n: number; reason: string }[];
  played: Record<string, number>; lastWinners: string[]; trophies: Record<string, number>;
  /** Bottar på eller av. benched: de som väntar tills bottar slås på igen. */
  bots: boolean; benched: Player[]; botLv?: Lv;
  botAt?: number; touched: number;
  /** Frågor som redan varit med i rummet, per spel. */
  seen?: Record<string, string[]>;
}
export const newRoom = (code: string, now: number): RoomState => ({
  code, players: [], host: null, nid: 1, game: null, sel: GAMES[0].id, opts: {}, seats: null,
  drink: { on: false, level: 'calm', water: 0 }, sound: { fx: true, music: 'off', vol: 2 }, feed: [], gives: [], played: {}, lastWinners: [], trophies: {}, bots: false, benched: [], touched: now,
});

export class Room {
  constructor(public r: RoomState, public rng: Rng, public online: (pid: string) => boolean) {}

  player = (id: string | null) => this.r.players.find((p) => p.id === id);
  private id = () => this.r.nid++;

  ctx(now: number): Ctx {
    return {
      rng: this.rng, now,
      human: (p) => { const x = this.player(p); return !!x && !x.bot && !x.auto && !x.gone && this.online(p); },
      level: (p) => this.player(p)?.lv ?? 2,
      seen: (k) => [...(this.r.seen?.[k] ?? [])],
      mark: (k, id) => { const s = (this.r.seen ??= {}); s[k] = [...(s[k] ?? []).filter((x) => x !== id), id].slice(-500); },
      name: (p) => this.player(p)?.name ?? 'Någon',
      drink: (p, n, reason) => this.sip(p, n, reason, now),
      tom: (p, reason) => { const x = this.player(p); if (!this.r.drink.on || !x || x.bot || x.auto || x.gone) return; if (!x.dry) x.sips += 5; this.r.feed = [...this.r.feed, { id: this.id(), pid: p, kind: 'glas' as const, n: 0, reason }].slice(-14); },
      give: (p, n, reason) => {
        const pl = this.player(p);
        if (!this.r.drink.on || !pl || pl.bot || pl.auto || n < 1) return;
        if (!this.takers(p).length) return;
        this.r.gives.push({ id: this.id(), pid: p, n: Math.max(1, Math.round(n * this.skala())), reason });
      },
    };
  }
  /** I rena dricklekar är siffran på skärmen alltid det man dricker. Annars kan rummet välja hälften. */
  private skala = () => (this.r.game && byId[this.r.game.id].cat === 'dryck' ? 1 : LEVELS[this.r.drink.level].scale);
  private hjulOk = () => this.r.drink.on || byId[this.r.game?.id ?? this.r.sel].cat === 'dryck';
  private takers = (from: string) => this.r.players.filter((p) => p.id !== from && !p.bot && !p.gone);

  private sip(pid: string, n: number, reason: string, now: number, from?: string) {
    const { drink, feed } = this.r, p = this.player(pid);
    if (!drink.on || !p || p.bot || p.auto || p.gone || n < 1) return;
    n = from ? n : Math.max(1, Math.round(n * this.skala()));
    const push = (f: Omit<Feed, 'id'>) => { feed.push({ id: this.id(), ...f }); this.r.feed = feed.slice(-14); };
    if (p.dry) push({ pid, kind: 'dare', n: 0, reason, text: pick(DARES, this.rng), from });
    else { p.sips += n; push({ pid, kind: 'drink', n, reason, from }); }
    if (now >= drink.water) { drink.water = now + WATER_EVERY; this.r.feed.push({ id: this.id(), pid: null, kind: 'water', n: 0, reason: 'Vattenpaus för alla' }); }
  }

  join(token: string, name: string, color: string, now: number): Player {
    this.r.touched = now;
    name = clean(name);
    const old = this.r.players.find((p) => p.token === token && !p.bot);
    if (old) { old.auto = false; old.gone = false; if (name) old.name = this.unique(name, old.id); return old; }
    must(name, 'Skriv ditt namn');
    must(this.r.players.length < MAX_PLAYERS, 'Rummet är fullt');
    const p: Player = { id: 'p' + this.id(), token, name: this.unique(name), color: this.freeColor(color), sips: 0 };
    this.r.players.push(p);
    return p;
  }
  private unique(name: string, self?: string) {
    let n = name, i = 2;
    while (this.r.players.some((p) => p.id !== self && p.name.toLowerCase() === n.toLowerCase())) n = `${name} ${i++}`;
    return n;
  }
  private freeColor(c: string) {
    const used = this.r.players.map((p) => p.color);
    return COLORS.includes(c) && !used.includes(c) ? c : COLORS.find((x) => !used.includes(x)) ?? COLORS[0];
  }

  options(id: string) {
    return Object.fromEntries(byId[id].options.map((o) => [o.id, this.r.opts[id]?.[o.id] ?? o.def]));
  }
  private max() { const g = byId[this.r.sel]; return g.maxFor?.(this.options(g.id)) ?? g.max; }
  /** Vilka som får plats. Vinnaren stannar, sedan de som spelat minst. */
  seats(): string[] {
    const max = this.max(), all = this.r.players.filter((p) => !p.gone && !(p.bot && byId[this.r.sel].people)).map((p) => p.id);
    const chosen = this.r.seats?.filter((p) => all.includes(p));
    if (chosen?.length) return chosen.slice(0, max);
    if (all.length <= max) return all;
    const key = (p: string) => (this.r.lastWinners.includes(p) ? -1 : this.r.played[p] ?? 0) + (this.player(p)!.bot ? 1000 : 0);
    const inn = [...all].sort((a, b) => key(a) - key(b)).slice(0, max);
    return all.filter((p) => inn.includes(p));
  }

  /** Kastar Oops om det inte går. */
  handle(pid: string, m: any, now: number) {
    const r = this.r, me = this.player(pid);
    must(me && !me.gone, 'Du är inte med i rummet');
    r.touched = now;
    const host = () => must(!r.host || r.host === pid, `Bara ${this.player(r.host)?.name} kan göra det`);
    switch (m.t) {
      case 'g': {
        must(r.game && !r.game.s.over && r.game.s.pids.includes(pid) && m.a && typeof m.a === 'object', 'Det går inte just nu');
        me.auto = false;
        // Kör på en kopia så att ett avbrutet drag aldrig lämnar halva ändringar.
        this.atomic(() => byId[r.game!.id].act(this.r.game!.s, pid, m.a, this.ctx(now)));
        this.settle(now);
        return;
      }
      case 'select': host(); must(!r.game && typeof m.id === 'string' && Object.hasOwn(byId, m.id)); r.sel = m.id; r.seats = null; return;
      case 'opt': {
        host(); const live = r.game && !r.game.s.over ? byId[r.game.id].live?.[m.k] : null;
        must(!r.game || live, 'Den regeln går bara att ändra före start');
        const o = byId[r.sel].options.find((x) => x.id === m.k); const ids = o?.multi && typeof m.v === 'string' ? m.v.split(',') : [m.v]; must(o && new Set(ids).size === ids.length && ids.every((v) => o.choices.some((c) => c[0] === v)), 'Välj minst ett');
        (r.opts[r.sel] ??= {})[o.id] = m.v; if (live) live(r.game!.s, m.v); else r.seats = null; return;
      }
      case 'seat': {
        host(); must(!r.game && this.player(m.pid));
        const cur = this.seats(), max = this.max();
        r.seats = cur.includes(m.pid) ? cur.filter((x) => x !== m.pid) : [...cur, m.pid].slice(-max);
        if (!r.seats.length) r.seats = null;
        return;
      }
      case 'start': host(); must(!r.game || r.game.s.over, 'Ett spel pågår redan'); this.atomic(() => { this.endGame(); this.start(now); }); return;
      case 'end': host(); this.endGame(); return;
      case 'drink':
        host();
        if (typeof m.on === 'boolean') { if (m.on && !r.drink.on) r.drink.water = now + WATER_EVERY; r.drink.on = m.on; r.drink.auto = undefined; if (!m.on) r.gives = []; }
        if (typeof m.level === 'string' && Object.hasOwn(LEVELS, m.level)) r.drink.level = m.level;
        return;
      case 'sound':
        host(); r.sound ??= { fx: true, music: 'off', vol: 2 };
        if (typeof m.fx === 'boolean') r.sound.fx = m.fx;
        if (MUSIC.some((x) => x[0] === m.music)) r.sound.music = m.music;
        if ([1, 2, 3].includes(m.vol)) r.sound.vol = m.vol;
        if (typeof m.mute === 'boolean') r.sound.mute = m.mute;
        if (m.test !== undefined || m.music) r.sound.test = m.test === 'fx' || (m.test !== 'off' && MUSIC.some((x) => x[0] === m.test)) ? { id: this.id(), what: m.test, until: now + 10_000 } : undefined;
        return;
      case 'give': {
        const g = r.gives.find((x) => x.id === m.id && x.pid === pid); must(g, 'Redan utdelat');
        must(this.takers(pid).some((p) => p.id === m.to));
        r.gives = r.gives.filter((x) => x !== g);
        this.sip(m.to, g.n, g.reason, now, pid); return;
      }
      case 'skipGive': r.gives = r.gives.filter((x) => !(x.id === m.id && x.pid === pid)); return;
      case 'heja': if (r.game && byId[r.game.id].cat === 'dryck' && now - (r.heja?.at ?? 0) > 250) r.heja = { n: (r.heja?.n ?? 0) + 1, pid: pid!, at: now }; return;
      case 'hjul': {
        const g = r.game && byId[r.game.id]; must(this.hjulOk(), 'Slå på drickleken först'); must(!r.hjul, 'Hjulet snurrar redan'); must(!g?.snabb?.(r.game!.s) || r.game!.s.over, 'Vänta tills rundan är klar');
        const med = r.players.filter((p) => !p.bot && !p.gone && (p.id === pid || this.online(p.id))).map((p) => p.id); must(med.length > 1, 'Det behövs minst två');
        r.hjul = { id: this.id(), pids: med, win: pick(med, this.rng), av: pid, at: now, klar: false };
        // Spelet pausas: allt som väntar på klockan flyttas fram lika länge.
        const s: any = r.game?.s; if (s && !s.over) for (const k of ['wake', 'ends', 'since']) if (typeof s[k] === 'number' && s[k] > 0) s[k] += HJUL + HJULVISA; if (r.botAt) r.botAt += HJUL + HJULVISA; return;
      }
      case 'hogtalare': r.hogtalare = m.on ? pid : r.hogtalare === pid || !r.hogtalare || !this.online(r.hogtalare) ? undefined : r.hogtalare; return;
      case 'dry': me.dry = !!m.on; return;
      case 'me': {
        const n = clean(m.name); if (n) me.name = this.unique(n, pid);
        if (COLORS.includes(m.color) && !r.players.some((p) => p.id !== pid && p.color === m.color)) me.color = m.color;
        return;
      }
      case 'bots':
        host(); must(typeof m.on === 'boolean');
        r.bots = m.on;
        // Mitt i ett spel får bottarna spela klart, sedan försvinner de.
        if (!r.game) { this.applyBots(); if (m.on && !r.players.some((p) => p.bot)) this.addBot(); }
        return;
      case 'botlv': {
        host(); must(BOT_LV.some((x) => x[0] === m.lv));
        if (m.pid) { const p = this.player(m.pid); must(p?.bot); p.lv = m.lv; return; }
        r.botLv = m.lv; [...r.players, ...r.benched].forEach((p) => { if (p.bot) p.lv = m.lv; }); return;
      }
      case 'bot': host(); must(r.bots, 'Slå på bottar först'); this.addBot(); return;
      case 'unbot': { host(); must(!r.game, 'Det går mellan spelen'); const b = r.players.filter((p) => p.bot).pop(); must(b, 'Det finns inga bottar'); this.remove(b.id); r.seats = null; return; }
      case 'auto': host(); { const p = this.player(m.pid); must(p && !p.bot); p.auto = !!m.on; r.gives = r.gives.filter((g) => g.pid !== p.id); } this.plan(now); return;
      case 'kick': host(); must(m.pid !== pid); this.remove(m.pid); this.plan(now); return;
      case 'kickall': host(); must(!r.game, 'Avsluta spelet först'); r.players = [me]; r.benched = []; r.bots = false; r.seats = null; r.gives = []; r.host = r.host && me.id; return;
      case 'leave': this.remove(pid); this.plan(now); return;
      case 'host': {
        must(!r.host || r.host === pid || !this.online(r.host), `${this.player(r.host)?.name} bestämmer just nu`);
        if (m.pid === null) { r.host = null; return; }
        const p = this.player(m.pid ?? pid); must(p && !p.bot && !p.gone); r.host = p.id; return;
      }
      default: must(false, 'Okänt kommando');
    }
  }
  private addBot() {
    const r = this.r;
    must(r.players.length < MAX_PLAYERS, 'Rummet är fullt');
    const name = shuffle(BOTS.filter((b) => ![...r.players, ...r.benched].some((p) => p.name === b)), this.rng)[0] ?? 'Bot';
    r.players.push({ id: 'p' + this.id(), token: '', name, color: this.freeColor(''), bot: true, auto: true, sips: 0, lv: r.botLv ?? 2 });
    r.seats = null;
  }
  private applyBots() {
    const r = this.r;
    if (r.bots) {
      for (const b of r.benched.splice(0)) if (r.players.length < MAX_PLAYERS) r.players.push({ ...b, color: this.freeColor(b.color) });
    } else { r.benched.push(...r.players.filter((p) => p.bot)); r.players = r.players.filter((p) => !p.bot); }
    r.seats = null;
  }
  private atomic(f: () => void) {
    const back = JSON.stringify(this.r);
    try { f(); } catch (e) { this.r = JSON.parse(back); throw e; }
  }
  private remove(id: string) {
    const r = this.r, p = this.player(id); if (!p) return;
    r.gives = r.gives.filter((g) => g.pid !== id);
    if (r.game?.s.pids.includes(id)) { p.gone = true; p.auto = true; } else r.players = r.players.filter((x) => x.id !== id);
    r.seats = r.seats?.filter((x) => x !== id) ?? null;
    if (r.host === id) r.host = null;
  }
  private start(now: number) {
    const r = this.r, g = byId[r.sel], pids = this.seats();
    must(pids.length >= g.min, `${g.name} kräver minst ${g.min} spelare`);
    // I en ren dricklek räknas klunkarna alltid. Efteråt gäller det vanliga valet igen.
    if (g.cat === 'dryck' && !r.drink.on) { r.drink.on = true; r.drink.auto = true; r.drink.water = now + WATER_EVERY; }
    r.game = { id: g.id, s: g.init(pids, this.options(g.id), this.ctx(now)), key: this.id() };
    pids.forEach((p) => (r.played[p] = (r.played[p] ?? 0) + 1));
    r.gives = []; r.seats = null; r.botAt = undefined;
    this.plan(now);
  }
  private endGame() {
    if (this.r.drink.auto) { this.r.drink.on = false; this.r.drink.auto = undefined; this.r.gives = []; }
    this.r.game = null; this.r.botAt = undefined;
    this.r.players = this.r.players.filter((p) => !p.gone);
    if (this.r.seats) this.r.seats = this.r.seats.filter((p) => this.player(p));
    if (this.r.players.some((p) => p.bot) !== this.r.bots) this.applyBots();
  }
  private settle(now: number) {
    const s = this.r.game?.s;
    if (s?.over) {
      s.wake = undefined;
      this.r.lastWinners = s.over.winners;
      s.over.winners.forEach((p) => (this.r.trophies[p] = (this.r.trophies[p] ?? 0) + 1));
    }
    this.plan(now);
  }
  private autos() {
    const g = this.r.game; if (!g || g.s.over) return [];
    const w = byId[g.id].waiting(g.s), a = w.filter((id) => { const p = this.player(id); return !p || !!p.auto; });
    return byId[g.id].shared?.(g.s) && a.length < w.length ? [] : a;
  }
  private plan(now: number) {
    if (!this.autos().length) this.r.botAt = undefined;
    // Ska flera svara samtidigt behöver ingen följa ordningen, då går det undan.
    else this.r.botAt ??= now + (this.autos().length > 1 ? 200 + this.rng() * 250 : 750 + this.rng() * 650);
  }
  /** Nästa tidpunkt då servern själv behöver göra något. */
  nextAt(): number | null {
    const h = this.r.hjul, t = [this.r.game?.s.wake, this.r.botAt, h && h.at + HJUL + (h.klar ? HJULVISA : 0)].filter((x): x is number => typeof x === 'number');
    return t.length ? Math.min(...t) : null;
  }
  /** Kör förfallna timers. Returnerar true om något ändrades. */
  run(now: number): boolean {
    const g = this.r.game, h = this.r.hjul; let did = false;
    if (h && !h.klar && now >= h.at + HJUL) { h.klar = did = true; const p = this.player(h.win); if (p) this.r.feed = [...this.r.feed, { id: this.id(), pid: p.id, kind: p.dry ? ('dare' as const) : ('shot' as const), n: 0, reason: 'Klunkhjulet', text: p.dry ? pick(DARES, this.rng) : undefined }].slice(-14); }
    else if (h?.klar && now >= h.at + HJUL + HJULVISA) { this.r.hjul = undefined; did = true; }
    if (!g) return did;
    if (g.s.wake !== undefined && g.s.wake <= now) { g.s.wake = undefined; byId[g.id].tick!(g.s, this.ctx(now)); this.settle(now); did = true; }
    if (this.r.botAt !== undefined && this.r.botAt <= now) {
      this.r.botAt = undefined; did = true;
      const pid = this.autos()[0];
      if (pid) {
        const a = byId[g.id].bot(g.s, pid, { ...this.ctx(now), lv: this.player(pid)?.lv ?? 2 });
        this.atomic(() => byId[g.id].act(this.r.game!.s, pid, a, this.ctx(now)));
        this.settle(now);
      }
    }
    return did;
  }

  view(pid: string | null) {
    const r = this.r, g = r.game;
    return {
      code: r.code, idle: Math.max(0, Date.now() - r.touched), you: pid, host: r.host, hostOnline: !r.host || this.online(r.host),
      players: r.players.filter((p) => !p.gone || g?.s.pids.includes(p.id)).map((p) => ({
        id: p.id, name: p.name, color: p.color, bot: !!p.bot, lv: p.lv ?? 2, auto: !!p.auto, dry: !!p.dry, gone: !!p.gone, sips: p.sips, on: !!p.bot || this.online(p.id), wins: r.trophies[p.id] ?? 0,
      })),
      sel: r.sel, opts: this.options(r.sel), seats: this.seats(),
      bots: r.bots, botLv: r.botLv ?? 2, sound: r.sound ?? { fx: true, music: 'off', vol: 2 }, drink: { on: r.drink.on, level: r.drink.level },
      hjul: r.hjul ? { ...r.hjul, win: pid && !r.hjul.klar ? '' : r.hjul.win } : null, hjulOk: this.hjulOk(), hogtalare: r.hogtalare && this.online(r.hogtalare) ? r.hogtalare : null, tvljud: r.tvljud ?? null,
      heja: r.heja ? { n: r.heja.n, pid: r.heja.pid } : null,
      feed: r.feed, gives: r.gives.filter((x) => pid === null || x.pid === pid),
      game: g ? { id: g.id, key: g.key, v: byId[g.id].view(g.s, pid), waiting: g.s.over ? [] : byId[g.id].waiting(g.s).filter((p) => p === pid || !byId[g.id].hush?.(g.s)) } : null,
    };
  }
}
export type View = ReturnType<Room['view']>;
const clean = (n: any) => String(n ?? '').replace(/\s+/g, ' ').trim().slice(0, 14);
