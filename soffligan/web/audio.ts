/** Allt ljud skapas här i TV:ns webbläsare. Inga ljudfiler, och telefonerna är tysta. */
export type Style = 'off' | 'soffa' | 'disco' | 'arkad' | 'lofi' | 'spanning' | 'hets';
export interface Sound { fx: boolean; music: Style; vol: 1 | 2 | 3; mute?: boolean }

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
let noise: AudioBuffer | null = null;
function hiss(ac: BaseAudioContext) {
  if (noise && noise.sampleRate === ac.sampleRate) return noise;
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}
function tone(ac: BaseAudioContext, out: AudioNode, t: number, f: number, dur: number, vol: number, type: OscillatorType = 'triangle', to?: number, attack = 0.008) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function burst(ac: BaseAudioContext, out: AudioNode, t: number, dur: number, vol: number, f: number, type: BiquadFilterType = 'highpass', to?: number) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss(ac); b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.5, dur + 0.02);
}

const FX: Record<string, (ac: BaseAudioContext, o: AudioNode, t: number) => void> = {
  card: (a, o, t) => { burst(a, o, t, 0.07, 0.5, 1800, 'bandpass', 900); tone(a, o, t + 0.03, 190, 0.05, 0.18, 'sine', 120); },
  chip: (a, o, t) => [0, 0.05, 0.11].forEach((d, i) => tone(a, o, t + d, 2100 + i * 260, 0.06, 0.12, 'square')),
  drop: (a, o, t) => { tone(a, o, t, 520, 0.22, 0.2, 'sine', 170); tone(a, o, t + 0.24, 160, 0.09, 0.4, 'triangle', 90); },
  splash: (a, o, t) => { burst(a, o, t, 0.55, 0.45, 1600, 'bandpass', 320); tone(a, o, t, 420, 0.25, 0.12, 'sine', 130); },
  boom: (a, o, t) => { burst(a, o, t, 0.8, 0.9, 900, 'lowpass', 90); tone(a, o, t, 130, 0.6, 0.6, 'sine', 38); },
  flip: (a, o, t) => tone(a, o, t, 620, 0.06, 0.14, 'triangle', 420),
  turn: (a, o, t) => { tone(a, o, t, hz(76), 0.18, 0.2); tone(a, o, t + 0.1, hz(81), 0.26, 0.2); },
  skal: (a, o, t) => [0, 0.09].forEach((d) => [2350, 3170, 4420].forEach((f, i) => tone(a, o, t + d, f * (1 + d), 0.7 - i * 0.15, 0.13 / (i + 1), 'sine'))),
  tick: (a, o, t) => burst(a, o, t, 0.03, 0.35, 3200, 'bandpass'),
  putt: (a, o, t) => { burst(a, o, t, 0.03, 0.5, 2600, 'bandpass'); tone(a, o, t, 880, 0.05, 0.2, 'triangle', 420); },
  galopp: (a, o, t) => { [60, 64, 67, 72, 67, 72].forEach((m, i) => tone(a, o, t + i * 0.13, hz(m), i === 5 ? 0.5 : 0.12, 0.16, 'square')); for (let i = 0; i < 24; i++) [0, 0.09, 0.2].forEach((d) => burst(a, o, t + 1.8 + i * 0.4 + d, 0.05, 0.22 + i * 0.008, 420, 'bandpass')); },
  tuta: (a, o, t) => [0, 0.16, 0.32].forEach((d, i) => [[392, 1], [494, 0.8], [587, 0.7]].forEach(([f, v]) => tone(a, o, t + d, f, i === 2 ? 0.55 : 0.12, 0.13 * v, 'sawtooth', f * 0.97))),
  trumma: (a, o, t) => { for (let i = 0; i < 26; i++) burst(a, o, t + i * 0.055, 0.05, 0.08 + i * 0.011, 1500 + i * 30, 'bandpass'); },
  puls: (a, o, t) => { tone(a, o, t, 74, 0.13, 0.7, 'sine', 44); tone(a, o, t + 0.19, 64, 0.16, 0.5, 'sine', 40); },
  heja: (a, o, t) => { burst(a, o, t, 0.5, 0.22, 1100, 'bandpass', 1700); burst(a, o, t + 0.05, 0.4, 0.14, 620, 'bandpass', 900); },
  snurr: (a, o, t) => { for (let i = 0; i < 46; i++) { const x = i / 45, d = 5.3 * (1 - Math.pow(1 - x, 0.34)); burst(a, o, t + d, 0.02, 0.3, 2600 + (i % 2) * 500, 'bandpass'); } },
  hall: (a, o, t) => { burst(a, o, t, 0.45, 0.2, 900, 'bandpass', 1500); [0, 0.12, 0.26].forEach((d) => tone(a, o, t + d, 260 + Math.random() * 260, 0.09, 0.1, 'sine', 560)); },
  pisk: (a, o, t) => { burst(a, o, t, 0.16, 0.25, 900, 'bandpass', 5200); burst(a, o, t + 0.15, 0.09, 1, 4200, 'highpass'); tone(a, o, t + 0.15, 1500, 0.05, 0.4, 'square', 200); },
  tarning: (a, o, t) => [0, 0.07, 0.12, 0.2, 0.25, 0.36].forEach((d, i) => burst(a, o, t + d, 0.03, 0.4 - i * 0.04, 2100 + (i % 3) * 700, 'bandpass')),
  good: (a, o, t) => [72, 76, 79].forEach((m, i) => tone(a, o, t + i * 0.09, hz(m), 0.3, 0.2)),
  bad: (a, o, t) => [58, 57, 56, 55].forEach((m, i) => tone(a, o, t + i * 0.16, hz(m), i === 3 ? 0.55 : 0.18, 0.18, 'sawtooth')),
  win: (a, o, t) => { [67, 72, 76, 79, 76, 79, 84].forEach((m, i) => { tone(a, o, t + i * 0.12, hz(m), i === 6 ? 0.9 : 0.2, 0.22, 'square'); tone(a, o, t + i * 0.12, hz(m - 12), 0.25, 0.16); }); burst(a, o, t + 0.72, 1.1, 0.25, 5000); },
};

interface Tune { bpm: number; swing: number; chords: number[][]; bars: number; play(ac: BaseAudioContext, o: AudioNode, t: number, step: number, chord: number[], beat: number, r: () => number): void }
const kick = (a: BaseAudioContext, o: AudioNode, t: number, v = 0.55) => tone(a, o, t, 125, 0.2, v, 'sine', 42, 0.002);
const hat = (a: BaseAudioContext, o: AudioNode, t: number, v = 0.1, d = 0.04) => burst(a, o, t, d, v, 7500);
const snare = (a: BaseAudioContext, o: AudioNode, t: number, v = 0.25) => { burst(a, o, t, 0.13, v, 1700, 'bandpass'); tone(a, o, t, 210, 0.07, v * 0.5, 'triangle', 140); };
/** Alla slingor är egna. Melodin väljs i stunden ur ackordet, så musiken går inte på repeat. */
const TUNES: Record<Exclude<Style, 'off'>, Tune> = {
  soffa: { bpm: 104, swing: 0.3, bars: 1, chords: [[50, 65, 69, 72, 76], [55, 65, 69, 71, 76], [48, 64, 67, 71, 74], [45, 64, 67, 71, 72]],
    play(a, o, t, s, c, b, r) { if (s % 4 === 0) tone(a, o, t, hz(s === 0 ? c[0] : s === 8 ? c[0] + 7 : c[0] + (r() < 0.5 ? 3 : 10)), b * 0.9, 0.3, 'triangle'); if (s === 3 || s === 10) c.slice(1).forEach((m) => tone(a, o, t, hz(m), b * 1.6, 0.055, 'sine')); if (s % 4 === 0 || s === 7 || s === 15) hat(a, o, t, 0.06, 0.09); if (s % 8 === 4) burst(a, o, t, 0.16, 0.05, 3000); if (s % 2 === 0 && r() < 0.3) tone(a, o, t, hz(c[1 + Math.floor(r() * 4)] + 12), b * 0.8, 0.09, 'sine'); } },
  disco: { bpm: 118, swing: 0, bars: 1, chords: [[45, 57, 60, 64, 67], [50, 57, 62, 65, 69], [43, 59, 62, 65, 67], [48, 60, 64, 67, 71]],
    play(a, o, t, s, c, b, r) { if (s % 4 === 0) kick(a, o, t); if (s % 8 === 4) snare(a, o, t); if (s % 4 === 2) hat(a, o, t, 0.13, 0.1); else hat(a, o, t, 0.04); if (s % 2 === 0) tone(a, o, t, hz(c[0] - 12 + (s % 4 ? 12 : 0)), b * 0.42, 0.24, 'sawtooth'); if (s === 3 || s === 6 || s === 11 || s === 14) c.slice(1).forEach((m) => tone(a, o, t, hz(m + 12), b * 0.3, 0.045, 'sawtooth')); if (s % 4 === 2 && r() < 0.35) tone(a, o, t, hz(c[1 + Math.floor(r() * 4)] + 24), b * 0.7, 0.05, 'triangle'); } },
  arkad: { bpm: 138, swing: 0, bars: 1, chords: [[48, 60, 64, 67, 72], [45, 57, 60, 64, 69], [41, 57, 60, 65, 69], [43, 59, 62, 67, 71]],
    play(a, o, t, s, c, b, r) { tone(a, o, t, hz(c[1 + (s % 4)] + (s > 7 ? 12 : 0)), b * 0.22, 0.05, 'square'); if (s % 4 === 0 || s === 6 || s === 14) tone(a, o, t, hz(c[0] - (s === 6 ? 0 : 12)), b * 0.45, 0.2, 'triangle'); if (s % 4 === 0) kick(a, o, t, 0.3); if (s % 8 === 4) burst(a, o, t, 0.08, 0.14, 2500); if (s % 2 === 0 && r() < 0.4) tone(a, o, t, hz(c[1 + Math.floor(r() * 4)] + 24), b * 0.45, 0.06, 'square'); } },
  hets: { bpm: 140, swing: 0, bars: 1, chords: [[45, 57, 60, 64, 69], [41, 57, 60, 65, 69], [48, 55, 60, 64, 67], [43, 55, 59, 62, 67]],
    play(a, o, t, s, c, b, r) { if (s % 4 === 0) kick(a, o, t, 0.7); if (s % 8 === 4) snare(a, o, t, 0.3); hat(a, o, t, s % 4 === 2 ? 0.15 : 0.05, s % 4 === 2 ? 0.09 : 0.03); if (s % 4 !== 0) tone(a, o, t, hz(c[0] - 12), b * 0.2, 0.24, 'sawtooth'); if ([0, 3, 6, 10, 12].includes(s)) c.slice(1).forEach((m) => tone(a, o, t, hz(m + 12), b * 0.18, 0.045, 'sawtooth')); if (s % 2 === 0 && r() < 0.55) tone(a, o, t, hz(c[1 + Math.floor(r() * 4)] + 24), b * 0.2, 0.05, 'square'); } },
  lofi: { bpm: 76, swing: 0.22, bars: 1, chords: [[41, 60, 64, 69, 72], [40, 59, 62, 67, 71], [38, 57, 60, 65, 69], [43, 57, 60, 65, 71]],
    play(a, o, t, s, c, b, r) { if (s === 0 || s === 7 || s === 10) kick(a, o, t, 0.42); if (s % 8 === 4) snare(a, o, t, 0.16); if (s % 2 === 0) hat(a, o, t, 0.035 + r() * 0.03); if (s === 0) { c.slice(1).forEach((m, i) => tone(a, o, t + i * 0.02, hz(m), b * 3.6, 0.07, 'sine', undefined, 0.03)); tone(a, o, t, hz(c[0]), b * 1.8, 0.28, 'sine'); } if (s === 10) tone(a, o, t, hz(c[0]), b, 0.22, 'sine'); if (s % 2 === 0 && r() < 0.22) tone(a, o, t, hz(c[1 + Math.floor(r() * 4)] + 12), b * 1.4, 0.07, 'triangle'); } },
  spanning: { bpm: 90, swing: 0, bars: 2, chords: [[38, 57, 62, 65, 69], [34, 58, 62, 65, 70], [31, 55, 58, 62, 67], [33, 57, 61, 64, 67]],
    play(a, o, t, s, c, b, r) { if (s % 2 === 0) tone(a, o, t, hz(c[0]), b * 0.3, s % 8 === 0 ? 0.26 : 0.13, 'sawtooth', hz(c[0]) * 0.98); if (s % 4 === 0) burst(a, o, t, 0.03, 0.12, 5200, 'bandpass'); if (s === 0) { c.slice(1, 4).forEach((m) => tone(a, o, t, hz(m), b * 4, 0.04, 'triangle', undefined, b)); kick(a, o, t, 0.5); } if (s === 6) kick(a, o, t, 0.3); if (s % 4 === 2 && r() < 0.22) tone(a, o, t, hz(c[1 + Math.floor(r() * 4)] + 12), b * 1.8, 0.05, 'sine'); } },
};
/** Schemalägger en sextondel. Delas av TV:n och provrenderingen. */
export function step(ac: BaseAudioContext, out: AudioNode, style: Exclude<Style, 'off'>, n: number, t: number, fart = 1): number {
  const T = TUNES[style], b = 60 / (T.bpm * fart), s = n % 16, c = T.chords[Math.floor(n / (16 * T.bars)) % T.chords.length];
  T.play(ac, out, t + (s % 2 ? (b / 4) * T.swing : 0), s, c, b, Math.random);
  return b / 4;
}

export class Speaker {
  ac: AudioContext | null = null;
  /** Hur mycket fortare musiken går, för dricklekarna. */
  fart = 1;
  /** Sant på TV:n när en mobil spelar ljudet i stället. */
  tyst = false; private krav: Style | null = null;
  /** En lek som själv bestämmer när musiken ska gå. null lämnar tillbaka valet till rummet. */
  tvinga(s: Style | null) { if (s === this.krav) return; this.krav = s; this.apply(this.base); }
  get status() { return typeof AudioContext === 'undefined' ? 'saknas' : this.on ? 'på' : 'väntar'; }
  private music!: GainNode; private fxs!: GainNode; private n = 0; private at = 0; private last: Record<string, number> = {};
  private set: Sound = { fx: true, music: 'off', vol: 2 }; private base: Sound = this.set; private over: Partial<Sound> | null = null; private timers: any[] = [];
  /** Spelar en stil eller alla spelljud en stund, sedan gäller det vanliga valet igen. */
  preview(what: string | null, ms = 0) {
    this.timers.forEach(clearTimeout); this.timers = []; this.over = what ? (what === 'fx' ? { music: 'off', fx: true } : { music: what as Style }) : null; this.apply(this.base); if (!what) return;
    if (what === 'fx') ['card', 'flip', 'chip', 'turn', 'drop', 'good', 'bad', 'splash', 'boom', 'win'].forEach((n, i) => i * 950 < ms && this.timers.push(setTimeout(() => this.fx(n), 200 + i * 950)));
    this.timers.push(setTimeout(() => this.preview(null), ms));
  }
  /** Kräver ett knapptryck på TV:n i de flesta webbläsare. */
  start() {
    if (!this.ac) {
      this.ac = new AudioContext(); const lim = this.ac.createDynamicsCompressor(); lim.connect(this.ac.destination);
      this.music = this.ac.createGain(); this.fxs = this.ac.createGain(); this.music.connect(lim); this.fxs.connect(lim); this.apply(this.set);
      setInterval(() => this.tick(), 120);
    }
    this.ac.resume();
  }
  get on() { return this.ac?.state === 'running'; }
  apply(base: Sound) {
    this.base = base; const s = { ...base, ...this.over, ...(this.krav ? { music: this.krav } : {}) };
    if (s.music !== this.set.music) this.n = 0;
    this.set = s; if (!this.ac) return;
    const v = s.mute || this.tyst ? 0 : [0, 0.35, 0.7, 1.1][s.vol], t = this.ac.currentTime;
    this.music.gain.setTargetAtTime(s.music === 'off' ? 0 : v * 0.85, t, this.krav === 'off' ? 0.015 : 0.15); this.fxs.gain.setTargetAtTime(s.fx ? v : 0, t, 0.05);
  }
  private tick() {
    const ac = this.ac!; if (this.set.music === 'off' || ac.state !== 'running') { this.at = 0; return; }
    if (this.at < ac.currentTime) this.at = ac.currentTime + 0.08;
    // Långt framförhåll, så att en långsam TV-sticka inte hackar.
    while (this.at < ac.currentTime + 0.6) this.at += step(ac, this.music, this.set.music, this.n++, this.at, this.fart);
  }
  fx(name: keyof typeof FX | string, gap = 0.09) {
    if (!this.on || !this.set.fx || !FX[name]) return;
    const t = this.ac!.currentTime; if (t - (this.last[name] ?? -9) < gap) return;
    this.last[name] = t; FX[name](this.ac!, this.fxs, t + 0.01);
  }
}
export const FX_NAMES = Object.keys(FX);

/** Vilket ljud ett nytt läge ska ge. Får bara det som syns på TV:n. */
export function soundFor(id: string, a: any, b: any): string | null {
  if (b.phase !== a.phase && b.phase === 'roundEnd') return 'good';
  const changed = (...k: string[]) => k.some((x) => JSON.stringify(a[x]) !== JSON.stringify(b[x]));
  switch (id) {
    case 'skepp': return b.lastShot && changed('lastShot') ? (b.lastShot.hit ? 'boom' : 'splash') : null;
    case 'fyra': return b.lastCell !== null && a.lastCell !== b.lastCell ? 'drop' : null;
    case 'vem': return b.log.length > a.log.length && b.log[b.log.length - 1].guess !== undefined ? (b.log[b.log.length - 1].yes ? 'good' : 'bad') : changed('left', 'log') ? 'flip' : null;
    case 'vaglangd': return b.phase === 'reveal' && a.phase !== 'reveal' ? (Math.max(0, ...Object.values<number>(b.gained)) >= 3 ? 'good' : 'bad') : changed('locked') ? 'flip' : null;
    case 'poker': return changed('put') && b.pot > a.pot ? 'chip' : changed('board', 'hand') ? 'card' : null;
    case 'blackjack': return changed('bets') && Object.keys(b.bets).length ? 'chip' : changed('hands', 'dealer') ? 'card' : null;
    case 'sjon': return changed('quads') ? 'good' : b.ask && changed('ask', 'counts') ? (b.ask.got ? 'card' : 'splash') : null;
    case 'rapp': case 'bedrag': case 'spyfall': case 'flock': return b.phase !== a.phase ? (b.phase === 'reveal' ? 'good' : 'flip') : changed('done', 'voted') ? 'flip' : null;
    case 'klotter': return changed('ci', 'ii') ? 'card' : b.phase !== a.phase || changed('step') ? 'good' : changed('done') ? 'flip' : null;
    case 'buzz': return b.phase !== a.phase ? (b.phase === 'answer' ? 'turn' : b.phase === 'reveal' ? (Object.values<number>(b.gained).some((x) => x > 0) ? 'good' : 'bad') : 'flip') : changed('round') ? 'flip' : changed('locked') ? 'bad' : null;
    case 'bluff': return b.phase === 'reveal' && a.phase !== 'reveal' ? (b.show.bluff ? 'bad' : 'good') : changed('pile', 'counts') ? 'card' : null;
    case 'flip': return b.seven && !a.seven ? 'good' : b.lastCard && changed('lastCard') ? (b.lastCard.bust ? 'bad' : 'card') : changed('rows') ? 'flip' : null;
    case 'aldrig': case 'siffran': case 'avoss': case 'tid': return b.phase !== a.phase ? (b.phase === 'reveal' || b.phase === 'show' ? 'good' : 'flip') : b.done.length > a.done.length ? 'chip' : null;
    case 'tal': return b.phase !== a.phase ? (b.phase === 'visa' ? (Object.values<any>(b.svar).some((x) => x.d === 0) ? 'good' : 'bad') : b.phase === 'tid' ? 'flip' : null) : b.done.length > a.done.length ? 'chip' : null;
    case 'straff': return b.phase !== a.phase ? (b.phase === 'snurr' ? 'snurr' : b.phase === 'val' ? 'good' : null) : b.done.length > a.done.length ? 'chip' : null;
    case 'baten': return b.phase !== a.phase ? (b.phase === 'sjunk' ? 'splash' : b.phase === 'lugn' ? 'drop' : null) : null;
    case 'domaren': case 'dela': return b.done.length > a.done.length ? 'chip' : null;
    case 'roulette': return b.phase !== a.phase ? (b.phase === 'pang' ? 'boom' : b.phase === 'puh' ? 'good' : null) : null;
    case 'plankan': return b.phase !== a.phase ? (b.foll.length && !a.foll.length ? 'splash' : b.phase === 'val' ? 'drop' : null) : b.done.length > a.done.length ? 'chip' : null;
    case 'fem': return b.phase !== a.phase ? (b.phase === 'visa' ? (b.bra ? 'good' : 'bad') : null) : null;
    case 'tvart': return b.phase !== a.phase ? (b.phase === 'tryck' ? 'turn' : b.phase === 'visa' ? (b.snabbast ? 'good' : 'bad') : null) : b.done.length > a.done.length ? 'chip' : null;
    case 'musik': return b.phase === 'stopp' && a.phase !== 'stopp' ? 'tuta' : b.tryckt.length > a.tryckt.length ? 'chip' : null;
    case 'piskan': return b.phase === 'pisk' && a.phase !== 'pisk' ? 'pisk' : null;
    case 'hogre': return b.phase !== a.phase ? (b.phase === 'ratt' ? 'good' : b.phase === 'fel' ? 'bad' : null) : null;
    case 'lopp': return b.phase === 'goal' && a.phase !== 'goal' ? 'win' : b.flip && changed('flip') ? 'bad' : changed('card', 'shown') && b.card ? 'card' : b.done.length > a.done.length ? 'chip' : null;
    case 'buss': return b.ok.length !== a.ok.length || changed('pi', 'row', 'hand') ? 'card' : b.done.length > a.done.length ? 'chip' : null;
    case 'chauffor': return b.phase !== a.phase ? (b.phase === 'ratt' ? 'good' : b.phase === 'fel' ? 'bad' : b.phase === 'framme' ? 'win' : changed('row') ? 'card' : null) : null;
    case 'ring': if (b.phase !== a.phase && b.phase === 'lagt') return b.fall ? 'boom' : 'drop'; return changed('card') && b.card ? 'card' : b.tryckt.length > a.tryckt.length || b.done.length > a.done.length ? 'chip' : null;
    case 'given': return changed('kort') ? 'card' : b.phase === 'g2' && a.phase !== 'g2' ? 'bad' : null;
    case 'logn': return b.phase === 'sag' && a.phase !== 'sag' ? 'tarning' : b.kedja.length > a.kedja.length ? 'chip' : null;
    case 'sanning': return b.done.length > a.done.length ? 'chip' : null;
    case 'hast': return b.phase !== a.phase ? (b.phase === 'race' ? 'galopp' : b.phase === 'goal' ? 'win' : 'flip') : b.done.length > a.done.length ? 'chip' : null;
    case 'potatis': return b.phase !== a.phase ? (b.phase === 'boom' ? 'boom' : 'flip') : null;
    case 'golf': { const slog = b.pids.filter((p: string) => b.balls[p].shot && b.balls[p].shot.at !== a.balls[p].shot?.at); return b.phase !== a.phase ? (b.phase === 'show' ? 'good' : 'flip') : slog.length ? 'putt' : b.rolling.length < a.rolling.length ? (a.rolling.some((p: string) => !b.rolling.includes(p) && b.balls[p].shot?.blot) ? 'splash' : b.done.length > a.done.length ? 'good' : null) : null; }
    case 'maffia': return b.phase !== a.phase ? (b.phase === 'natt' ? 'splash' : b.phase === 'morgon' || b.phase === 'dom' ? (b.fell ? 'bad' : 'good') : 'turn') : null;
    case 'nalen': return b.phase !== a.phase ? (b.phase === 'show' ? 'good' : 'turn') : b.done.length > a.done.length ? 'chip' : null;
    case 'tarta': return b.out.length > a.out.length ? 'bad' : b.phase !== a.phase ? (b.phase === 'seen' ? (b.log[b.log.length - 1].shown ? 'flip' : 'good') : b.phase === 'show' ? 'card' : 'turn') : null;
    case 'burken': return b.phase !== a.phase && b.phase === 'boom' ? 'boom' : b.phase === 'insert' && a.phase !== 'insert' ? 'good' : b.move && b.move.nopes > (a.move?.nopes ?? 0) ? 'bad' : changed('turn') ? 'turn' : changed('counts', 'move') ? 'card' : null;
    case 'kvarter': return Object.keys(b.fulls).some((p) => b.fulls[p] > a.fulls[p]) ? 'good' : b.shown?.cards[0]?.t === 'no' && changed('shown') ? 'bad' : changed('bank') ? 'chip' : changed('sets', 'counts', 'shown') ? 'card' : null;
    default: return changed('trick', 'top', 'counts', 'laid', 'build', 'disc', 'pile', 'melds', 'deckLeft') ? 'card' : null;
  }
}
