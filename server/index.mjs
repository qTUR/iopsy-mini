// IOPsy mini — one small room (max 8). Join with a name + woman/man; positions relay over WebSocket; voice/cam/screen go through LiveKit.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { startLiveKit, livekitRunning, LK_PUBLIC_URL, makeToken, proxyHttp, proxyUpgrade } from './livekit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 3010);
const MAX = Number(process.env.MAX_PLAYERS || 8);
const ROOM = 'iopsy-mini';
// Admin password lives only in the server env (never in the frontend). Without it the room stays closed to everyone.
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const CODE_TTL = 12 * 3600_000;
/** invite code -> expiry (single use) */
const invites = new Map();
const newCode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c = ''; for (const b of crypto.randomBytes(6)) c += A[b % A.length]; return c; };
const sameStr = (a, b) => { const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest(); return crypto.timingSafeEqual(x, y); };
const takeCode = (c) => { c = String(c || '').toUpperCase().trim(); const e = invites.get(c); if (!e) return false; invites.delete(c); return e > Date.now(); };
const ORIGINS = (process.env.ALLOWED_ORIGIN || '').split(',').map((x) => x.trim()).filter(Boolean);
const originOk = (o) => !ORIGINS.length || !o || ORIGINS.includes(o) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };

startLiveKit();

/** @type {Map<string, {id:string,name:string,g:'f'|'m',x:number,z:number,ry:number,mv:number,s:number,admin:boolean,ws:any}>} */
const players = new Map();
let nextId = 1;
const clean = (s) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || 'Guest';
const pub = (p) => ({ id: p.id, name: p.name, g: p.g, x: p.x, z: p.z, ry: p.ry, mv: p.mv, s: p.s, admin: p.admin });
const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
const all = (m, except) => { const s = JSON.stringify(m); for (const p of players.values()) if (p.id !== except && p.ws.readyState === 1) p.ws.send(s); };

const hits = new Map();
const rate = (ip, limit, ms) => { const n = Date.now(), b = hits.get(ip); if (!b || b.r < n) { hits.set(ip, { c: 1, r: n + ms }); return true; } return ++b.c <= limit; };
setInterval(() => { const n = Date.now(); for (const [k, b] of hits) if (b.r < n) hits.delete(k); }, 60_000).unref();

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/lk')) return proxyHttp(req, res);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (url.pathname === '/api/info') {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', ...(originOk(req.headers.origin) && req.headers.origin ? { 'access-control-allow-origin': req.headers.origin } : {}) });
    return res.end(JSON.stringify({ name: 'IOPsy mini', online: players.size, max: MAX, media: livekitRunning() }));
  }
  let file = path.join(DIST, decodeURIComponent(url.pathname));
  if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end('Run "npm run build" first.'); }
  const ext = path.extname(file);
  res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': /\/assets\/|\.glb$/.test(file.replace(/\\/g, '/')) ? 'public, max-age=31536000, immutable' : 'no-cache' });
  fs.createReadStream(file).pipe(res);
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
server.on('upgrade', (req, socket, head) => {
  if (req.url.startsWith('/lk')) return proxyUpgrade(req, socket, head);
  if (!req.url.startsWith('/ws') || !originOk(req.headers.origin)) return socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
});

wss.on('connection', (ws, req) => {
  const ip = req.socket.remoteAddress || '?';
  let me = null;
  ws.isAlive = true; ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', async (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'join' && !me) {
      if (!rate(ip, 30, 60_000)) return send(ws, { t: 'error', code: 'rate' });
      let admin = false;
      if (m.pw) { if (!ADMIN_PASSWORD || !sameStr(m.pw, ADMIN_PASSWORD)) return send(ws, { t: 'error', code: 'pw' }); admin = true; }
      else if (!takeCode(m.code)) return send(ws, { t: 'error', code: 'code' });
      if (players.size >= MAX) { if (!admin) invites.set(String(m.code).toUpperCase().trim(), Date.now() + CODE_TTL); return send(ws, { t: 'error', code: 'full' }); }
      const id = 'p' + nextId++;
      const p = { id, name: clean(m.name), g: m.g === 'f' ? 'f' : 'm', x: 0.6 + Math.random() * 0.8, z: 3.4 + Math.random() * 0.8, /* just inside the door, so the first view is framed by the doorway */ ry: Math.PI, mv: 0, s: -1, admin, ws };
      me = p; players.set(id, p);
      let token = null; try { if (livekitRunning()) token = await makeToken(ROOM, id, p.name); } catch (e) { console.log('token', e.message); }
      send(ws, { t: 'welcome', id, token, lkUrl: LK_PUBLIC_URL, players: [...players.values()].map(pub), max: MAX, admin });
      all({ t: 'join', p: pub(p) }, id);
    } else if (m.t === 'move' && me) {
      const f = (v, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : 0);
      me.x = f(m.x, -4.5, 4.5); me.z = f(m.z, -6, 6); me.ry = f(Math.atan2(Math.sin(m.ry), Math.cos(m.ry)), -4, 4); me.mv = m.mv ? 1 : 0; // the room's walls, see ROOM in Office.tsx
      let s = Number.isInteger(m.s) ? Math.max(-1, Math.min(31, m.s)) : -1;
      if (s >= 0 && s !== me.s && [...players.values()].some((q) => q !== me && q.s === s)) { send(ws, { t: 'stand', s }); s = -1; } // two people pressed Sit at once: the first keeps the seat
      me.s = s;
      all({ t: 'move', id: me.id, x: me.x, z: me.z, ry: me.ry, mv: me.mv, s: me.s }, me.id);
    } else if (m.t === 'invite' && me?.admin) {
      for (const [k, e] of invites) if (e < Date.now()) invites.delete(k);
      const code = newCode(); invites.set(code, Date.now() + CODE_TTL); send(ws, { t: 'invite', code });
    }
  });
  ws.on('close', () => { if (me) { players.delete(me.id); all({ t: 'leave', id: me.id }); } });
  ws.on('error', () => {});
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); } }, 20_000).unref();

server.listen(PORT, '0.0.0.0', () => console.log(`[iopsy-mini] http://localhost:${PORT}  (max ${MAX})`));
