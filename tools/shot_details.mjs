// Close-up prop screenshots (shelf, frames, table, butterflies). URL=http://localhost:5198/ node tools/shot_details.mjs <tag>
// The game camera always orbits the avatar, so each view parks the avatar beside the subject and crops (2x pixels) around it.
import { chromium } from 'playwright-core';
const URL = process.env.URL || 'http://localhost:5198/', tag = process.argv[2] || 'd';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 })).newPage();
pg.on('pageerror', (e) => console.log('ERR', e.message)); pg.on('console', (m) => m.type() === 'error' && console.log('CON', m.text()));
await pg.goto(URL); await pg.waitForFunction(() => window.__store);
await pg.evaluate(() => { __store.setState({ phase: 'in', myId: 'me', players: { me: { id: 'me', name: 'Me', g: 'f' } } }); });
await pg.waitForTimeout(3500);
// name, yaw, pitch, x, z, clip [x, y, w, h] in CSS px (optional)
const views = [
  ['shelfL', 1.5708, 0.08, -3.3, -2.6, [0, 150, 600, 520]], ['shelfR', 1.5708, 0.08, -3.3, -0.2, [680, 150, 600, 520]], ['shelfWide', 1.2, 0.1, -3.0, -1.2],
  ['frames', 0, 0.1, -2.2, -4.5, [0, 120, 640, 420]], ['table', 0.5, 0.42, -1.9, -3.9, [620, 520, 360, 300]], ['table2', -1.9, 0.3, -1.0, -2.6, [100, 300, 700, 520]],
  ['flyN', 0, -0.12, 2.4, -3.0, [300, 150, 700, 420]], ['flyE', -1.5708, -0.1, 2.6, -2.6, [300, 100, 700, 420]],
];
for (const [n, yaw, pitch, x, z, clip] of views) {
  await pg.evaluate(([y, p, x, z]) => { __cam.yaw = y; __cam.pitch = p; __my.x = x; __my.z = z; }, [yaw, pitch, x, z]); await pg.waitForTimeout(1400);
  await pg.screenshot({ path: `work/${tag}_${n}.png`, ...(clip ? { clip: { x: clip[0], y: clip[1], width: clip[2], height: clip[3] } } : {}) });
}
await b.close();
