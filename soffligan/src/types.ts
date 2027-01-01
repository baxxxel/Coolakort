export type Rng = () => number;

export interface Ctx {
  rng: Rng;
  now: number;
  name(pid: string): string;
  /** Spelaren ska dricka. Ignoreras när dryckesläget är av. */
  drink(pid: string, n: number, reason: string): void;
  /** Spelaren ska dricka upp det som är kvar i glaset. Räknas som fem klunkar. */
  tom?(pid: string, reason: string): void;
  /** Spelaren får dela ut klunkar. */
  give(pid: string, n: number, reason: string): void;
  /** Botens nivå: 1 lätt, 2 vanlig, 3 svår. */
  lv?: Lv;
  /** Spelar en människa själv just nu? Bottar, autospelade och frånvarande räknas inte. */
  human?(pid: string): boolean;
  /** En viss spelares botnivå, för val som inte görs på den egna turen. */
  level?(pid: string): Lv;
  /** Frågor som rummet redan fått, äldst först, så att de inte kommer tillbaka i nästa parti. */
  seen?(key: string): string[];
  mark?(key: string, id: string): void;
}
export type Lv = 1 | 2 | 3;

export interface Opt {
  id: string;
  label: string;
  choices: [string | number, string][];
  def: string | number;
  /** Flera val samtidigt, sparas som id:n med komma emellan. Minst ett måste vara valt. */
  multi?: boolean;
}

export interface Result {
  winners: string[];
  rows: { pid: string; score: string }[];
}

export interface Base {
  pids: string[];
  over?: Result;
  /** Absolut tid (ms) då tick() ska köras. */
  wake?: number;
  /** Senaste händelsen, visas på TV:n. */
  last?: string;
}

export interface Game<S extends Base = any> {
  id: string;
  name: string;
  blurb: string;
  /** Känt spel som spelsättet påminner om. */
  like?: string;
  /** Var spelet hör hemma i spellistan. */
  cat?: 'kort' | 'fest' | 'brade' | 'dryck';
  /** En klassisk dricklek, till skillnad från partylekarna som vi gjort om till dricklekar. */
  akta?: boolean;
  /** Bara för människor, bottar får inte plats. */
  people?: boolean;
  rules: string[];
  drinkRules: string[];
  min: number;
  max: number;
  options: Opt[];
  /** Maxantal när det beror på inställningarna. */
  maxFor?(opts: Record<string, any>): number;
  /** Regler som går att ändra mitt i spelet, och hur. */
  live?: Record<string, (s: S, v: any) => void>;
  init(pids: string[], opts: Record<string, any>, ctx: Ctx): S;
  view(s: S, pid: string | null): any;
  act(s: S, pid: string, a: any, ctx: Ctx): void;
  /** Vilka spelare väntar vi på just nu? */
  waiting(s: S): string[];
  /** Ska det hållas hemligt vilka vi väntar på? Då får var och en bara veta om den själv. */
  hush?(s: S): boolean;
  /** Går något på tid just nu, så att Klunkhjulet inte får komma i vägen? */
  snabb?(s: S): boolean;
  /** Räcker det att en av dem vi väntar på agerar? Då låter bottar människorna bestämma. */
  shared?(s: S): boolean;
  bot(s: S, pid: string, ctx: Ctx): any;
  tick?(s: S, ctx: Ctx): void;
}

/** Fel som visas för spelaren. */
export class Oops extends Error {}
export function must(cond: any, msg = 'Det går inte just nu'): asserts cond {
  if (!cond) throw new Oops(msg);
}

export function shuffle<T>(a: T[], rng: Rng): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const pick = <T,>(a: T[], rng: Rng): T => a[Math.floor(rng() * a.length)];
export const after = (pids: string[], pid: string, step = 1) =>
  pids[(((pids.indexOf(pid) + step) % pids.length) + pids.length) % pids.length];
export const fromPids = <T,>(pids: string[], f: (p: string) => T): Record<string, T> =>
  Object.fromEntries(pids.map((p) => [p, f(p)]));
export const ranking = (pids: string[], score: (p: string) => number, unit = 'p', lowWins = false): Result => {
  const rows = [...pids].sort((a, b) => (lowWins ? score(a) - score(b) : score(b) - score(a)));
  const best = score(rows[0]);
  return { winners: rows.filter((p) => score(p) === best), rows: rows.map((pid) => ({ pid, score: `${score(pid)} ${unit}` })) };
};
/** Jämför svar utan att bry sig om stora bokstäver, skiljetecken eller en/ett framför. */
export const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/^(en|ett|den|det) /, '').replace(/\s+/g, ' ').trim();
export const text = (t: any, max: number) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
export const isInt = (n: any, lo: number, hi: number): n is number => Number.isInteger(n) && n >= lo && n <= hi;

/** Vanlig kortlek: färg S/H/R/K (spader, hjärter, ruter, klöver) + valör 2–14. */
export type Card = string;
export const suit = (c: Card) => c[0];
/** Kort ur en andra lek slutar på b, till exempel H7b. */
export const rank = (c: Card) => parseInt(c.slice(1), 10);
export const deck52 = (): Card[] =>
  ['S', 'H', 'R', 'K'].flatMap((s) => Array.from({ length: 13 }, (_, i) => s + (i + 2)));
export const sortCards = (cs: Card[]) => cs.sort((a, b) => 'SHKR'.indexOf(suit(a)) - 'SHKR'.indexOf(suit(b)) || rank(b) - rank(a));
