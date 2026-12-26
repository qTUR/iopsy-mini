// Room rules test. Start: npx wrangler dev --var ADMIN_PASSWORD:test123 --var LIVEKIT_URL:wss://x.test --var LIVEKIT_API_KEY:k --var LIVEKIT_API_SECRET:<32+ chars>
// Run:   URL=ws://localhost:8787/ws PW=test123 LK_SECRET=<same> node cloudflare/test.mjs
import WebSocket from 'ws';
import { TokenVerifier } from 'livekit-server-sdk';
const URL = process.env.URL || 'ws://localhost:8787/ws', PW = process.env.PW || 'test123';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const open = () => new Promise((res, rej) => { const ws = new WebSocket(URL); ws.q = []; ws.on('message', (d) => ws.q.push(JSON.parse(d))); ws.on('open', () => res(ws)); ws.on('error', rej); });
const get = async (ws, t, ms = 4000) => { const end = Date.now() + ms; while (Date.now() < end) { const i = ws.q.findIndex((m) => m.t === t); if (i >= 0) return ws.q.splice(i, 1)[0]; await new Promise((r) => setTimeout(r, 15)); } return null; };
const tx = (ws, m) => ws.send(JSON.stringify(m));
const info = async () => (await fetch(URL.replace(/^ws/, 'http').replace(/\/ws$/, '/api/info'))).json();
const join = async (m) => { const ws = await open(); tx(ws, { t: 'join', g: 'm', ...m }); return [ws, await Promise.race([get(ws, 'welcome'), get(ws, 'error')])]; };

{ const [w, r] = await join({ name: 'x', pw: 'nope' }); ok(r?.code === 'pw', 'wrong admin password refused'); w.close(); }
{ const [w, r] = await join({ name: 'x', code: 'WRONG1' }); ok(r?.code === 'code', 'wrong invite refused'); w.close(); }
{ const [w, r] = await join({ name: 'x' }); ok(r?.code === 'code', 'no password and no code refused'); w.close(); }
const [A, a] = await join({ name: '<b>سارة</b>', g: 'f', pw: PW });
ok(a?.t === 'welcome' && a.admin && a.players.length === 1 && a.players[0].name === 'bسارة/b', 'host enters, name cleaned');
if (process.env.LK_SECRET) { const v = await new TokenVerifier('k', process.env.LK_SECRET).verify(a.token); ok(v.sub === a.id && v.video.room === 'iopsy-mini' && v.video.canPublish && v.video.canPublishData === false && v.name === 'bسارة/b', 'LiveKit SDK accepts the token'); }
const invite = async () => { tx(A, { t: 'invite' }); return (await get(A, 'invite')).code; };
const code = await invite();
const [B, b] = await join({ name: 'Omar', code: code.toLowerCase() });
ok(b?.t === 'welcome' && !b.admin && b.players.length === 2, 'guest enters with a code'); ok((await get(A, 'join'))?.p.id === b.id, 'host sees the guest join');
{ const [w, r] = await join({ name: 'y', code }); ok(r?.code === 'code', 'a code works once'); w.close(); }
tx(B, { t: 'move', x: 99, z: 1, ry: 2, mv: 1, s: 3 }); { const m = await get(A, 'move'); ok(m?.id === b.id && m.x === 4.5 && m.s === 3, 'moves relayed and clamped'); }
tx(B, { t: 'move', x: -3.3, z: -5.43, ry: 20, mv: 0, s: 0 }); { const m = await get(A, 'move'); ok(m?.z === -5.43 && m.x === -3.3 && Math.abs(Math.sin(m.ry) - Math.sin(20)) < 1e-6, 'a sofa seat and a full turn arrive unchanged'); }
tx(A, { t: 'move', x: -3.3, z: -5.43, ry: 0, mv: 0, s: 0 }); ok((await get(A, 'stand'))?.s === 0 && (await get(B, 'move'))?.s === -1, 'a taken seat is refused');
tx(A, { t: 'move', x: -2.4, z: -5.43, ry: 0, mv: 0, s: 1 }); ok((await get(B, 'move'))?.s === 1, 'the free seat beside it works');
ok(!(await get(B, 'move', 300)), 'a mover gets no echo');
tx(B, { t: 'sig', to: a.id, d: { x: 'y'.repeat(20000) } }); { const m = await get(A, 'sig'); ok(m?.from === b.id && m.d.x.length === 20000, 'set-up messages reach the person they name'); }
tx(B, { t: 'media', v: 255 }); ok((await get(A, 'media'))?.v === 7, 'mic and camera state is shared');
tx(B, { t: 'invite' }); ok(!(await get(B, 'invite', 500)), 'a guest cannot make codes');
B.send('{"t":"ping"}'); ok(await get(B, 'pong'), 'heartbeat answered');
if (process.env.IDLE) { console.log('idle 15 s, so the room sleeps'); await new Promise((r) => setTimeout(r, 15000)); tx(B, { t: 'move', x: 1, z: 1, ry: 0, mv: 0, s: -1 }); ok((await get(A, 'move'))?.x === 1, 'still works after sleeping'); }
const more = []; for (let i = 0; i < 6; i++) { const [w, r] = await join({ name: 'g' + i, code: await invite() }); more.push(w); if (r?.t !== 'welcome') ok(false, 'guest ' + i + ' ' + JSON.stringify(r)); }
ok((await info()).online === 8, 'eight inside');
const spare = await invite(); { const [w, r] = await join({ name: 'late', code: spare }); ok(r?.code === 'full', 'the ninth is told it is full'); w.close(); }
more[0].close(); ok(await get(A, 'leave'), 'leave announced'); { const [w, r] = await join({ name: 'late', code: spare }); ok(r?.t === 'welcome', 'the code survives a full room'); w.close(); }
B.terminate(); { let l, n = 0; while ((l = await get(A, 'leave', 1500))) if (l.id === b.id) n++; ok(n === 1, 'an abrupt drop is announced once'); }
for (const w of [A, ...more]) w.close(); await new Promise((r) => setTimeout(r, 800)); ok((await info()).online === 0, 'room empty at the end');
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
