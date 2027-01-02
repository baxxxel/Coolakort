import { DurableObject } from 'cloudflare:workers';
import { Room, RoomState, newRoom } from './core';
import { Oops } from './types';

interface Env { ROOMS: DurableObjectNamespace<PartyRoom>; ASSETS: Fetcher }
const ALPHA = 'ABCDEFGHJKLMNPRSTUVXYZ';
// Webbsidorna får ligga på en annan domän än spelservern, till exempel hos Vercel.
const CORS = { 'access-control-allow-origin': '*' };
const IDLE = 12 * 3600_000;

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/api/rooms' && req.method === 'POST') {
      for (let i = 0; i < 8; i++) {
        const code = [...crypto.getRandomValues(new Uint8Array(4))].map((b) => ALPHA[b % ALPHA.length]).join('');
        if (await env.ROOMS.getByName(code).create(code)) return Response.json({ code }, { headers: CORS });
      }
      return new Response('Försök igen', { status: 503 });
    }
    const m = url.pathname.match(/^\/api\/ws\/([A-Z]{4})$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket krävs', { status: 426 });
      return env.ROOMS.getByName(m[1]).fetch(req);
    }
    if (url.pathname === '/') return Response.redirect(`${url.origin}/spela/${url.search}`, 302);
    if (url.pathname.startsWith('/api/')) return new Response('Finns inte', { status: 404 });
    return env.ASSETS.fetch(req);
  },
};

type Tag = { board?: true; pid?: string };

export class PartyRoom extends DurableObject<Env> {
  room: Room | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      const r = await ctx.storage.get<RoomState>('room');
      if (r) this.room = this.wrap(r);
    });
  }
  private wrap(r: RoomState) {
    const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
    return new Room(r, rng, (pid) => this.ctx.getWebSockets().some((w) => w.readyState === 1 && (w.deserializeAttachment() as Tag)?.pid === pid));
  }
  async create(code: string): Promise<boolean> {
    if (this.room) return false;
    this.room = this.wrap(newRoom(code, Date.now()));
    await this.save();
    return true;
  }
  async fetch(): Promise<Response> {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({});
    if (!this.room) { server.send(JSON.stringify({ t: 'gone' })); server.close(4004, 'Rummet finns inte'); }
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (!this.room || typeof raw !== 'string' || raw.length > 24000) return;
    let m: any;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const tag = (ws.deserializeAttachment() ?? {}) as Tag;
    try {
      if (m.t === 'board') ws.serializeAttachment({ board: true });
      else if (m.t === 'tvljud' && tag.board) { if (!['på', 'väntar', 'saknas'].includes(m.s) || this.room.r.tvljud === m.s) { this.state(ws); return; } this.room.r.tvljud = m.s; }
      else if (m.t === 'join') {
        if (typeof m.token !== 'string' || m.token.length < 16) return;
        const p = this.room.join(m.token.slice(0, 64), m.name, m.color, Date.now());
        ws.serializeAttachment({ pid: p.id });
      } else {
        if (!tag.pid) return;
        // Samma tryck kan komma två gånger när mobilen har bytt anslutning.
        const p = this.room.player(tag.pid);
        if (p && typeof m.i === 'number') { if (m.i <= (p.seq ?? 0)) { this.state(ws); return; } p.seq = m.i; }
        this.room.handle(tag.pid, m, Date.now());
        if (m.t === 'leave') { ws.serializeAttachment({}); ws.send(JSON.stringify({ t: 'left' })); }
      }
    } catch (e) {
      if (!(e instanceof Oops)) console.error(e);
      ws.send(JSON.stringify({ t: 'err', ack: m.i, msg: e instanceof Oops ? e.message : 'Något gick fel, försök igen' }));
      return;
    }
    // Visaren dras många gånger i sekunden, den behöver inte sparas varje gång.
    if (!(m.t === 'g' && m.a?.t === 'dial')) await this.save();
    this.broadcast();
  }
  async webSocketClose(ws: WebSocket) { ws.serializeAttachment({}); this.broadcast(); }
  async webSocketError(ws: WebSocket) { ws.serializeAttachment({}); this.broadcast(); }

  async alarm() {
    if (!this.room) return;
    const now = Date.now();
    if (now - this.room.r.touched > IDLE) {
      this.ctx.getWebSockets().forEach((w) => { w.send(JSON.stringify({ t: 'gone' })); w.close(4004, 'Rummet stängdes'); });
      this.room = null;
      await this.ctx.storage.deleteAll();
      return;
    }
    let did = false;
    try { did = this.room.run(now); } catch (e) { console.error(e); this.room.r.botAt = now + 3000; }
    await this.save();
    if (did) this.broadcast();
  }
  private async save() {
    const r = this.room!;
    await this.ctx.storage.put('room', r.r);
    await this.ctx.storage.setAlarm(Math.max(Date.now() + 20, r.nextAt() ?? r.r.touched + IDLE + 1000));
  }
  private broadcast() {
    for (const w of this.ctx.getWebSockets()) {
      if (w.readyState !== 1) continue;
      const tag = w.deserializeAttachment() as Tag;
      if (!tag?.board && !tag?.pid) continue;
      const me = tag.pid && this.room!.player(tag.pid);
      if (tag.pid && (!me || me.gone)) { w.serializeAttachment({}); w.send(JSON.stringify({ t: 'left' })); continue; }
      this.state(w);
    }
  }
  private state(w: WebSocket) {
    const pid = (w.deserializeAttachment() as Tag)?.pid ?? null;
    w.send(JSON.stringify({ t: 'state', v: this.room!.view(pid), now: Date.now(), ack: pid ? this.room!.player(pid)?.seq ?? 0 : undefined }));
  }
}
