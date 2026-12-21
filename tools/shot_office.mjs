// Office artist shots. URL=http://localhost:5197/ node tools/shot_office.mjs <tag>   (spawn view untouched + ref angles + seated views)
import { chromium } from 'playwright-core';
const URL = process.env.URL || 'http://localhost:5197/', tag = process.argv[2] || 'o';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
pg.on('pageerror', (e) => console.log('ERR', e.message)); pg.on('console', (m) => m.type() === 'error' && console.log('CON', m.text()));
await pg.goto(URL); await pg.waitForFunction(() => window.__store);
await pg.evaluate(() => { __store.setState({ phase: 'in', myId: 'me', players: { me: { id: 'me', name: 'Me', g: 'f' } } }); });
await pg.waitForTimeout(4000); await pg.screenshot({ path: `work/${tag}_door.png` });
// [name, yaw, pitch, x, z, seat]
const views = [['A', -1.03, 0.12, -2.4, -0.3, -1], ['B', 0, 0.06, 1.0, 3.8, -1], ['C', 1.45, 0.05, -3.3, -1.8, -1], ['sofa', 0.25, 0.1, -1.5, -3.6, -1], ['plant', -0.9, 0.25, 2.2, -3.6, -1], ['desk', -1.9, 0.2, 2.6, 2.4, -1],
  ['sit0', 0.5, 0.12, 0, 0, 0], ['sit2', 2.6, 0.15, 0, 0, 2], ['sit3', 0.6, 0.15, 0, 0, 3]];
for (const [n, yaw, pitch, x, z, s] of views) { await pg.evaluate(([y, p, x, z, s]) => { __cam.yaw = y; __cam.pitch = p; if (s < 0) { __my.s = -1; __my.x = x; __my.z = z; } else __my.s = s; }, [yaw, pitch, x, z, s]); await pg.waitForTimeout(1500); await pg.screenshot({ path: `work/${tag}_${n}.png` }); }
await b.close();
