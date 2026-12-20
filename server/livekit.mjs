// LiveKit glue: spawns the SFU, issues tokens, proxies /lk to it so everything sits behind one HTTPS port.
// Safety rule: nothing here can switch on anyone's mic/cam/screen remotely.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import net from 'node:net';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { AccessToken } from 'livekit-server-sdk';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
export const LK_PORT = Number(process.env.LIVEKIT_PORT || 7900);
export const LK_TCP = Number(process.env.LIVEKIT_TCP || LK_PORT + 1);
export const LK_UDP = Number(process.env.LIVEKIT_UDP || LK_PORT + 2);
const KEYS_FILE = path.join(__dirname, 'lk-keys.json');

function loadKeys() {
  if (process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET) return { key: process.env.LIVEKIT_API_KEY, secret: process.env.LIVEKIT_API_SECRET };
  if (fs.existsSync(KEYS_FILE)) return JSON.parse(fs.readFileSync(KEYS_FILE, 'utf8'));
  const k = { key: 'mini' + crypto.randomBytes(5).toString('hex'), secret: crypto.randomBytes(24).toString('base64url') };
  fs.writeFileSync(KEYS_FILE, JSON.stringify(k));
  return k;
}
const KEYS = loadKeys();

let child = null;
export function startLiveKit() {
  if (process.env.NO_LIVEKIT || process.env.LIVEKIT_URL) return null;
  const exe = process.env.LIVEKIT_BIN || path.join(ROOT, 'bin', process.platform === 'win32' ? 'livekit-server.exe' : 'livekit-server');
  if (!fs.existsSync(exe)) { console.log('[livekit] binary not found at ' + exe + ' — voice/video disabled (see HOSTING.md)'); return null; }
  let yml = fs.readFileSync(path.join(ROOT, 'livekit.yaml'), 'utf8')
    .replace(/^port: \d+/m, `port: ${LK_PORT}`).replace(/tcp_port: \d+/, `tcp_port: ${LK_TCP}`).replace(/udp_port: \d+/, `udp_port: ${LK_UDP}`);
  if (process.env.LK_EXTERNAL_IP === '1') yml = yml.replace('use_external_ip: false', 'use_external_ip: true');
  const cfg = path.join(__dirname, 'livekit.runtime.yaml'); fs.writeFileSync(cfg, yml);
  const args = ['--config', cfg, '--keys', `${KEYS.key}: ${KEYS.secret}`];
  if (process.env.NODE_IP) args.push('--node-ip', process.env.NODE_IP);
  const log = fs.openSync(path.join(__dirname, 'livekit.log'), 'a');
  child = spawn(exe, args, { stdio: ['ignore', log, log], windowsHide: true });
  child.on('exit', (c) => { console.log('[livekit] exited, code', c); child = null; });
  const stop = () => { try { child?.kill(); } catch { /* */ } };
  process.on('exit', stop); process.on('SIGINT', () => { stop(); process.exit(0); }); process.on('SIGTERM', () => { stop(); process.exit(0); });
  console.log(`[livekit] up on ${LK_PORT} (media: TCP ${LK_TCP}, UDP ${LK_UDP})`);
  return child;
}
// Hosted mode (LiveKit Cloud): set LIVEKIT_URL=wss://<project>.livekit.cloud + LIVEKIT_API_KEY + LIVEKIT_API_SECRET; no local binary, no /lk proxy.
export const LK_PUBLIC_URL = process.env.LIVEKIT_URL || null;
export const livekitRunning = () => !!child || !!LK_PUBLIC_URL;

/** Everyone may publish mic/cam/screen; nobody can be switched on remotely. */
export async function makeToken(room, id, name) {
  const at = new AccessToken(KEYS.key, KEYS.secret, { identity: id, name, ttl: '6h' });
  at.addGrant({ roomJoin: true, room, canSubscribe: true, canPublish: true, canPublishData: false });
  return at.toJwt();
}

export function proxyHttp(req, res) {
  const up = http.request({ host: '127.0.0.1', port: LK_PORT, path: req.url.replace(/^\/lk/, '') || '/', method: req.method, headers: { ...req.headers, host: `127.0.0.1:${LK_PORT}` } }, (r) => { res.writeHead(r.statusCode || 502, r.headers); r.pipe(res); });
  up.on('error', () => { res.writeHead(502); res.end('livekit unavailable'); });
  req.pipe(up);
}
export function proxyUpgrade(req, socket, head) {
  const up = net.connect(LK_PORT, '127.0.0.1', () => {
    let raw = `${req.method} ${req.url.replace(/^\/lk/, '') || '/'} HTTP/1.1\r\n`;
    for (let i = 0; i < req.rawHeaders.length; i += 2) { const h = req.rawHeaders[i], host = h.toLowerCase() === 'host'; raw += `${host ? 'Host' : h}: ${host ? `127.0.0.1:${LK_PORT}` : req.rawHeaders[i + 1]}\r\n`; }
    up.write(raw + '\r\n'); if (head?.length) up.write(head);
    socket.pipe(up).pipe(socket);
  });
  up.on('error', () => socket.destroy()); socket.on('error', () => up.destroy());
}
