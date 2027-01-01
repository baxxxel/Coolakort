// Mobilens anslutningskod (web/net.ts) mot ett riktigt rum, genom ett nät som beter sig illa.
// npx tsx test/nat.ts
import { Room, newRoom } from '../src/core';
import { Oops } from '../src/types';

let fel = 0; const ok = (c: any, m: string) => { console.log(c ? 'ok  ' : 'FEL ', m); if (!c) fel++; };
const vänta = (ms: number) => new Promise((r) => setTimeout(r, ms));
const nät = { dött: false, tappaSvar: 0, anslutningar: 0, mottagna: [] as any[] };
const uppe = new Map<FalskWS, string | null>();
const room = new Room(newRoom('NATT', Date.now()), Math.random, (pid) => [...uppe.values()].includes(pid));

/** Gör samma sak som worker.ts, men i samma process. */
class FalskWS {
  readyState = 0; onopen: any = null; onmessage: any = null; onclose: any = null;
  constructor(public url: string) { nät.anslutningar++; if (!nät.dött) setTimeout(() => { if (nät.dött || this.readyState) return; this.readyState = 1; uppe.set(this, null); this.onopen?.(); }, 5); }
  ut(x: any) { if (nät.dött) return; if (nät.tappaSvar > 0) { nät.tappaSvar--; return; } const d = typeof x === 'string' ? x : JSON.stringify(x); setTimeout(() => this.onmessage?.({ data: d }), 5); }
  läge() { const pid = uppe.get(this) ?? null; this.ut({ t: 'state', v: room.view(pid), now: Date.now(), ack: pid ? room.player(pid)?.seq ?? 0 : undefined }); }
  send(raw: string) {
    if (nät.dött) return; // ett dött mobilnät säger inte ifrån
    if (raw === 'ping') return this.ut('pong');
    const m = JSON.parse(raw); nät.mottagna.push(m);
    try {
      if (m.t === 'join') uppe.set(this, room.join(m.token, m.name, m.color, Date.now()).id);
      else { const pid = uppe.get(this)!, p = room.player(pid); if (p && typeof m.i === 'number') { if (m.i <= (p.seq ?? 0)) return this.läge(); p.seq = m.i; } room.handle(pid, m, Date.now()); }
    } catch (e) { return this.ut({ t: 'err', ack: m.i, msg: e instanceof Oops ? e.message : 'krasch ' + e }); }
    for (const w of uppe.keys()) w.läge();
  }
  close() { this.readyState = 3; uppe.delete(this); }
  /** Servern eller nätet stänger anslutningen. */
  bryt() { this.close(); this.onclose?.(); }
}
const lyssnare: Record<string, any[]> = {};
const mål = { addEventListener: (n: string, f: any) => (lyssnare[n] ??= []).push(f), removeEventListener() {} };
// Precis så mycket webbläsare som preact behöver för en komponent som inte ritar något.
const nod = (): any => ({ childNodes: [], firstChild: null, nodeType: 1, insertBefore() {}, appendChild() {}, removeChild() {}, addEventListener() {}, setAttribute() {}, removeAttribute() {} });
Object.assign(globalThis, { window: Object.assign(mål, { SPELSERVER: 'http://test' }), document: { ...mål, visibilityState: 'visible', createElement: nod, createElementNS: nod, createTextNode: nod, documentElement: nod() }, WebSocket: FalskWS });

const { h, render } = await import('preact'), { useRoom } = await import('../web/net');
let nu: ReturnType<typeof useRoom>; const klagomål: string[] = [];
render(h(() => { nu = useRoom('NATT', () => ({ t: 'join', token: 'token-token-token-a', name: 'Axel', color: '' }), (m) => klagomål.push(m)); return null; }, {}), nod());
const aktiv = () => [...uppe.keys()].at(-1)!, ring = () => room.r.drink.on;

await vänta(100);
ok(nu!.status === 'open' && nu!.room?.players[0].name === 'Axel', 'ansluter och går med');
nu!.send({ t: 'drink', on: true }); await vänta(20); ok(nu!.room?.drink.on, 'ändringen syns'); await vänta(80); ok(ring() && !nu!.busy, 'och är bekräftad');

// Svaret försvinner: trycket skickas igen på en ny anslutning men får bara räknas en gång.
nät.tappaSvar = 1; const före = room.r.players.length; room.r.bots = true;
nu!.send({ t: 'bot' }); await vänta(3400);
ok(room.r.players.length === före + 1, `tappat svar ger en bot, inte två (${room.r.players.length - före})`);
ok(nät.mottagna.filter((m) => m.t === 'bot').length === 1 && !nu!.busy, 'återanslutningen bekräftar trycket utan att skicka om det');

// Nätet dör utan att säga till och kommer tillbaka.
nät.dött = true; nu!.send({ t: 'drink', on: false }); await vänta(3000); ok(nu!.status === 'connecting' && ring(), 'märker att nätet är dött');
nät.dött = false; lyssnare.online.forEach((f) => f()); await vänta(7800); ok(!ring() && nu!.status === 'open' && !nu!.busy, 'trycket kommer fram när nätet är tillbaka');
ok(room.r.players.filter((p) => !p.bot).length === 1, 'samma spelare, ingen dubblett');

// Servern startar om och stänger alla anslutningar.
const n = nät.anslutningar; aktiv().bryt(); await vänta(700); ok(nu!.status === 'open' && nät.anslutningar === n + 1, 'ansluter igen efter omstart, en gång');

// Mobilens klocka ställs tillbaka en timme.
const äkta = Date.now; Date.now = () => äkta() - 3600_000; room.player(room.r.players[0].id)!.seq = äkta();
aktiv().bryt(); await vänta(700); nu!.send({ t: 'drink', on: true }); await vänta(200); ok(ring(), 'tryck räknas även när klockan gått bakåt'); Date.now = äkta;
ok(!klagomål.length, `inga felmeddelanden (${klagomål})`);
console.log(fel ? `${fel} fel` : 'Nätet: allt godkänt'); process.exit(fel ? 1 : 0);
