// Offline scene screenshots: no server needed. URL=http://localhost:5190/ node tools/shot.mjs [tag]
import { chromium } from 'playwright-core';
const URL = process.env.URL || 'http://localhost:5190/', tag = process.argv[2] || 'v';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const pg = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
pg.on('pageerror', (e) => console.log('ERR', e.message)); pg.on('console', (m) => m.type() === 'error' && console.log('CON', m.text()));
await pg.goto(URL); await pg.waitForFunction(() => window.__store);
await pg.evaluate(() => { __store.setState({ phase: 'in', myId: 'me', players: { me: { id: 'me', name: 'Me', g: 'f' }, bob: { id: 'bob', name: 'Bob', g: 'm' } } }); });
await pg.waitForTimeout(2500); await pg.evaluate(() => __live.set('bob', { x: -1.25, z: -2.4, ry: 0, mv: 0, s: 1 }));
await pg.waitForTimeout(2500);
const views = [['a', 0, 0.28, -2.6, 2.3], ['b', 2.4, 0.25, -2.0, 0.6], ['c', -0.7, 0.2, 1.5, 1.8], ['d', 3.6, 0.3, 0, 0.3], ['e', 1.2, 0.5, -1, 1.6], ['f', 0.3, 0.2, 1.0, 1.0], ['g', 0, 0.08, 1.8, 2.0], ['h', -1.57, 0.1, 0.5, 0.3]];
for (const [n, yaw, pitch, x, z] of views) { await pg.evaluate(([y, p, x, z]) => { __cam.yaw = y; __cam.pitch = p; __my.x = x; __my.z = z; }, [yaw, pitch, x, z]); await pg.waitForTimeout(900); await pg.screenshot({ path: `work/${tag}_${n}.png` }); }
if (process.env.SIT) { await pg.evaluate(() => { __cam.yaw = 0.6; __cam.pitch = 0.15; __my.x = -2.15; __my.z = -1.8; __my.s = 0; }); await pg.waitForTimeout(1800); await pg.screenshot({ path: `work/${tag}_sit.png` }); }
await b.close();
