// IOPsy mini on Cloudflare: the built site is served as static assets, and one Durable Object is the room.
// Same messages as server/index.mjs, so the client and the Node/Render server keep working unchanged.
// Secrets (never in code): ADMIN_PASSWORD; TURN_KEY_ID + TURN_KEY_API_TOKEN (Cloudflare Realtime) for voice, camera and screen between people (src/mesh.ts).
// If LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET are all set, LiveKit carries the media instead.
import { DurableObject } from 'cloudflare:workers';

const ROOM = 'iopsy-mini';
const CODE_TTL = 12 * 3600_000;
const STALE = 150_000; // no heartbeat for this long = the phone or tab is gone
const SWEEP = 60_000;
const PING = '{"t":"ping"}', PONG = '{"t":"pong"}';

const enc = new TextEncoder();
const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const mediaOn = (env) => !!(env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET);
const maxPlayers = (env) => Number(env.MAX_PLAYERS || 8);
const clean = (s) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || 'Guest';
const normCode = (c) => String(c || '').toUpperCase().trim();
const newCode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c = ''; for (const b of crypto.getRandomValues(new Uint8Array(6))) c += A[b % A.length]; return c; };
async function sameStr(a, b) {
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', enc.encode(String(s)))));
  return crypto.subtle.timingSafeEqual(x, y);
}
/** LiveKit access token (HS256 JWT). Everyone may publish mic/cam/screen; nobody can be switched on remotely. */
export async function makeToken(env, id, name) {
  const now = Math.floor(Date.now() / 1000);
  const part = (o) => b64u(enc.encode(JSON.stringify(o)));
  const body = part({ alg: 'HS256', typ: 'JWT' }) + '.' + part({
    iss: env.LIVEKIT_API_KEY.trim(), sub: id, name, nbf: now - 10, exp: now + 6 * 3600,
    video: { roomJoin: true, room: ROOM, canSubscribe: true, canPublish: true, canPublishData: false },
  });
  const key = await crypto.subtle.importKey('raw', enc.encode(env.LIVEKIT_API_SECRET.trim()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return body + '.' + b64u(await crypto.subtle.sign('HMAC', key, enc.encode(body)));
}

/** Addresses that help two browsers reach each other. Without the TURN key, or if Cloudflare doesn't answer, direct links still work on most networks. */
async function iceServers(env) {
  if (env.TURN_KEY_ID && env.TURN_KEY_API_TOKEN) try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, { method: 'POST', headers: { authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'content-type': 'application/json' }, body: '{"ttl":86400}', signal: AbortSignal.timeout(4000) });
    if (r.ok) return (await r.json()).iceServers;
    console.log('turn', r.status);
  } catch (e) { console.log('turn', e.message); }
  return [{ urls: ['stun:stun.cloudflare.com:3478'] }];
}

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS invites (code TEXT PRIMARY KEY, exp INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS hits (ip TEXT PRIMARY KEY, c INTEGER NOT NULL, r INTEGER NOT NULL)');
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
  }

  /** everyone inside: [socket, player] */
  inside() {
    const out = [];
    for (const ws of this.ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a?.p && ws.readyState === 1) out.push([ws, a.p]); }
    return out;
  }
  send(ws, m) { try { ws.send(JSON.stringify(m)); } catch { /* closing */ } }
  all(m, except) { const s = JSON.stringify(m); for (const [ws] of this.inside()) if (ws !== except) try { ws.send(s); } catch { /* closing */ } }

  rate(ip, limit, ms) {
    const n = Date.now();
    this.sql.exec('DELETE FROM hits WHERE r < ?', n);
    this.sql.exec('INSERT INTO hits (ip, c, r) VALUES (?, 1, ?) ON CONFLICT(ip) DO UPDATE SET c = c + 1', ip, n + ms);
    return this.sql.exec('SELECT c FROM hits WHERE ip = ?', ip).one().c <= limit;
  }
  putCode(c) { this.sql.exec('INSERT OR REPLACE INTO invites (code, exp) VALUES (?, ?)', c, Date.now() + CODE_TTL); }
  takeCode(c) { const r = this.sql.exec('DELETE FROM invites WHERE code = ? RETURNING exp', normCode(c)).toArray(); return !!r.length && r[0].exp > Date.now(); }

  /** Drops people whose phone or tab vanished without closing, so they don't hold a place. */
  sweep() {
    const n = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment(); if (!a) continue;
      const seen = Math.max(a.at || 0, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() || 0);
      if (n - seen < STALE) continue;
      this.gone(ws); try { ws.close(4000, 'timeout'); } catch { /* */ }
    }
  }
  async alarm() { this.sweep(); if (this.ctx.getWebSockets().some((w) => w.readyState === 1)) await this.ctx.storage.setAlarm(Date.now() + SWEEP); }

  /** Announces a leave once per player. */
  gone(ws) {
    const a = ws.deserializeAttachment(); if (!a?.p) return;
    ws.serializeAttachment({ ...a, p: null });
    this.all({ t: 'leave', id: a.p.id }, ws);
  }

  async fetch(req) {
    if (new URL(req.url).pathname === '/api/info') return Response.json({ name: 'IOPsy mini', online: this.inside().length, max: maxPlayers(this.env), media: mediaOn(this.env) ? 'livekit' : 'direct', relay: !!(this.env.TURN_KEY_ID && this.env.TURN_KEY_API_TOKEN) }, { headers: { 'cache-control': 'no-store' } });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ ip: req.headers.get('cf-connecting-ip') || '?', at: Date.now(), p: null });
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + SWEEP);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 65536) return ws.close(1009, 'too big');
    const a = ws.deserializeAttachment(); if (!a) return;
    const me = a.p;
    if (!me && raw.length > 4096) return ws.close(1009, 'too big');
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m) return;
    if (m.t === 'join' && !me) return this.join(ws, a, m);
    if (m.t === 'move' && me) {
      const f = (v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0);
      me.x = f(m.x, -4.5, 4.5); me.z = f(m.z, -6, 6); me.ry = f(Math.atan2(Math.sin(m.ry), Math.cos(m.ry)), -4, 4); me.mv = m.mv ? 1 : 0; // the room's walls, see ROOM in Office.tsx
      let s = Number.isInteger(m.s) ? Math.max(-1, Math.min(31, m.s)) : -1;
      if (s >= 0 && s !== me.s && this.inside().some(([w, q]) => w !== ws && q.s === s)) { this.send(ws, { t: 'stand', s }); s = -1; } // two people pressed Sit at once: the first keeps the seat
      me.s = s;
      ws.serializeAttachment({ ...a, at: Date.now(), p: me });
      this.all({ t: 'move', id: me.id, x: me.x, z: me.z, ry: me.ry, mv: me.mv, s: me.s }, ws);
    } else if (m.t === 'sig' && me && typeof m.to === 'string') { // WebRTC set-up, only for the person it names
      const to = this.inside().find(([w, q]) => w !== ws && q.id === m.to); if (to) this.send(to[0], { t: 'sig', from: me.id, d: m.d });
    } else if (m.t === 'media' && me) { // which of mic (1), camera (2), screen (4) are on
      me.md = Number.isInteger(m.v) ? m.v & 7 : 0; ws.serializeAttachment({ ...a, at: Date.now(), p: me }); this.all({ t: 'media', id: me.id, v: me.md }, ws);
    } else if (m.t === 'invite' && me?.admin) {
      this.sql.exec('DELETE FROM invites WHERE exp < ?', Date.now());
      const code = newCode(); this.putCode(code); this.send(ws, { t: 'invite', code });
    }
  }

  async join(ws, a, m) {
    if (!this.rate(a.ip, 30, 60_000)) return this.send(ws, { t: 'error', code: 'rate' });
    const id = 'p' + crypto.randomUUID().slice(0, 8), name = clean(m.name), admin = !!m.pw;
    if (admin && !(this.env.ADMIN_PASSWORD && await sameStr(m.pw, this.env.ADMIN_PASSWORD))) return this.send(ws, { t: 'error', code: 'pw' });
    if (!admin && !this.sql.exec('SELECT 1 FROM invites WHERE code = ? AND exp > ?', normCode(m.code), Date.now()).toArray().length) return this.send(ws, { t: 'error', code: 'code' });
    let token = null, ice = null;
    if (mediaOn(this.env)) try { token = await makeToken(this.env, id, name); } catch (e) { console.log('token', e.message); } else ice = await iceServers(this.env);
    // No awaits from here on: the code check, the head count and taking the place happen in one step.
    if (ws.readyState !== 1 || ws.deserializeAttachment()?.p) return;
    if (!admin && !this.takeCode(m.code)) return this.send(ws, { t: 'error', code: 'code' });
    this.sweep();
    const max = maxPlayers(this.env);
    if (this.inside().length >= max) { if (!admin) this.putCode(normCode(m.code)); return this.send(ws, { t: 'error', code: 'full' }); }
    const p = { id, name, g: m.g === 'f' ? 'f' : 'm', x: 0.6 + Math.random() * 0.8, z: 3.4 + Math.random() * 0.8, /* just inside the door */ ry: Math.PI, mv: 0, s: -1, md: 0, admin };
    ws.serializeAttachment({ ...a, at: Date.now(), p });
    this.send(ws, { t: 'welcome', id, token, lkUrl: this.env.LIVEKIT_URL?.trim() || null, ice, players: this.inside().map(([, q]) => q), max, admin });
    this.all({ t: 'join', p }, ws);
  }

  webSocketClose(ws) { this.gone(ws); }
  webSocketError(ws) { this.gone(ws); }
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    const room = () => env.ROOM.get(env.ROOM.idFromName(ROOM)).fetch(req);
    if (pathname === '/api/info') return room();
    if (pathname === '/ws') return req.headers.get('upgrade')?.toLowerCase() === 'websocket' ? room() : new Response('Expected a WebSocket', { status: 426 });
    return new Response('Not found', { status: 404 });
  },
};
