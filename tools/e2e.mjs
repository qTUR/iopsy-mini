// Real Chrome, fake mic/cam/screen devices: gender join, voice, camera, screen share, desktop + phone emulation.
import { chromium, devices } from 'playwright-core';
const URL = process.env.URL || 'http://localhost:3010/';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--auto-select-desktop-capture-source=Entire screen', '--enable-usermedia-screen-capturing', '--allow-http-screen-capture', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const until = async (pg, fn, arg, ms = 15000) => { try { await pg.waitForFunction(fn, arg, { timeout: ms }); return true; } catch { return false; } };
const PW = process.env.E2E_PW || 'test123';
const mk = async (opts = {}, name, g, auth) => {
  const ctx = await b.newContext({ permissions: ['microphone', 'camera'], viewport: { width: 1200, height: 760 }, ...opts });
  const pg = await ctx.newPage(); pg.on('pageerror', (e) => console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')));
  await pg.goto(URL); await pg.fill('input', name);
  if (auth.pw) { await pg.click('.mode button:nth-child(2)'); await pg.fill('input[type=password]', auth.pw); } else await pg.fill('input[placeholder^="Invite"]', auth.code);
  ok(await pg.isDisabled('.go'), name + ': Enter is disabled until a gender is chosen');
  await pg.click(`.gcard:nth-child(${g === 'f' ? 1 : 2})`); await pg.click('.go'); await pg.waitForSelector('.bar', { timeout: 20000 });
  ok(await until(pg, () => window.__store.getState().media.state === 'on', null, 20000), name + ': LiveKit connected');
  return pg;
};
const A = await mk({}, 'Sara', 'f', { pw: PW });
ok(await A.evaluate(() => window.__store.getState().admin), 'Sara is the host/admin');
const invite = async () => { const old = await A.evaluate(() => window.__store.getState().invite); await A.click('.invite>button'); await until(A, (o) => window.__store.getState().invite && window.__store.getState().invite !== o, old); return A.evaluate(() => window.__store.getState().invite); };
// a guest without a valid code is refused
{ const ctx = await b.newContext(); const pg = await ctx.newPage(); await pg.goto(URL); await pg.fill('input', 'Eve'); await pg.click('.gcard:nth-child(1)'); await pg.fill('input[placeholder^="Invite"]', 'WRONG1'); await pg.click('.go');
  ok(await until(pg, () => document.querySelector('.err'), null, 8000) && !(await pg.$('.bar')), 'wrong invite code is refused'); await ctx.close(); }
const codeB = await invite(), B = await mk({}, 'Omar', 'm', { code: codeB });
{ const ctx = await b.newContext(); const pg = await ctx.newPage(); await pg.goto(URL); await pg.fill('input', 'Eve'); await pg.click('.gcard:nth-child(1)'); await pg.fill('input[placeholder^="Invite"]', codeB); await pg.click('.go');
  ok(await until(pg, () => document.querySelector('.err'), null, 8000) && !(await pg.$('.bar')), 'an invite code works only once'); await ctx.close(); }
const C = await mk({ ...devices['Pixel 7'], permissions: ['microphone', 'camera'] }, 'Noor', 'f', { code: await invite() });
ok(!(await B.evaluate(() => window.__store.getState().admin)), 'guest is not admin');
await until(A, () => Object.keys(window.__store.getState().players).length === 3);
const gs = await A.evaluate(() => Object.values(window.__store.getState().players).map((p) => p.name + ':' + p.g).sort().join(','));
ok(gs === 'Noor:f,Omar:m,Sara:f', 'gender per player is synced: ' + gs);
const id = (p) => p.evaluate(() => window.__store.getState().myId);
const [ia, ic] = [await id(A), await id(C)];
// voice
await A.click('[data-t=mic]');
ok(await until(A, () => window.__store.getState().media.mic), 'A mic on');
ok(await until(B, (i) => window.__store.getState().media.micOn[i], ia), 'B sees A speaking-capable mic');
const audioBytes = (p, i) => p.evaluate(async (i) => { const r = window.__room(), pub = r.remoteParticipants.get(i)?.getTrackPublication('microphone'); const s = await pub?.track?.getReceiverStats?.(); return s?.bytesReceived ?? -1; }, i);
await B.waitForTimeout(2500); const b1 = await audioBytes(B, ia); await B.waitForTimeout(1500); const b2 = await audioBytes(B, ia);
ok(b2 > b1 && b1 > 0, `B receives A's voice packets (${b1} -> ${b2} bytes)`);
// camera
await A.click('[data-t=cam]');
ok(await until(B, () => [...document.querySelectorAll('.tile[data-kind=cam] video')].some((v) => v.videoWidth > 0)), 'B sees A camera video (videoWidth>0)');
ok(await until(C, () => [...document.querySelectorAll('.tile[data-kind=cam] video')].some((v) => v.videoWidth > 0)), 'phone C sees A camera video');
// screen share (desktop)
await A.click('[data-t=screen]');
ok(await until(B, () => [...document.querySelectorAll('.tile[data-kind=screen] video')].some((v) => v.videoWidth > 0)), 'B sees A screen share (videoWidth>0)');
ok(await until(C, () => [...document.querySelectorAll('.tile[data-kind=screen] video')].some((v) => v.videoWidth > 0)), 'phone C sees A screen share');
await B.screenshot({ path: 'work/e2e_B.png' });
// phone as sender
await C.tap('[data-t=mic]'); ok(await until(C, () => window.__store.getState().media.mic), 'phone C mic on');
ok(await until(B, (i) => window.__store.getState().media.micOn[i], ic), 'B hears phone C mic');
await C.tap('[data-t=cam]'); ok(await until(C, () => window.__store.getState().media.cam), 'phone C camera on');
ok(await until(B, () => document.querySelectorAll('.tile[data-kind=cam] video').length >= 2 && [...document.querySelectorAll('.tile[data-kind=cam] video')].every((v) => v.videoWidth > 0)), 'B sees A and phone C cameras');
ok(await C.evaluate(() => !!document.querySelector('.joy')), 'phone shows the touch joystick');
await C.screenshot({ path: 'work/e2e_C.png' });
// leave cleans up
await A.click('[data-t=leave]'); ok(await until(B, () => Object.keys(window.__store.getState().players).length === 2), 'leave removes the player for others');
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
