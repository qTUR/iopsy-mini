// Reference-angle screenshots. URL=http://localhost:5195/ node tools/shot_ref.mjs <tag>
import { chromium } from 'playwright-core';
const URL = process.env.URL || 'http://localhost:5190/', tag = process.argv[2] || 'v';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
pg.on('pageerror', (e) => console.log('ERR', e.message)); pg.on('console', (m) => m.type() === 'error' && console.log('CON', m.text()));
await pg.goto(URL); await pg.waitForFunction(() => window.__store);
await pg.evaluate(() => { __store.setState({ phase: 'in', myId: 'me', players: { me: { id: 'me', name: 'Me', g: 'f' } } }); });
await pg.waitForTimeout(3500);
const views = [['spawn', 0, 0.2, -2.6, 2.3], ['A', -1.03, 0.12, -2.4, -0.3], ['B', 0, 0.06, 1.0, 3.8], ['C', 1.45, 0.05, -3.3, -1.8], ['D', -0.6, 0.2, -2.6, 2.3], ['E', 2.3, 0.15, 3.0, -1.0]];
for (const [n, yaw, pitch, x, z] of views) { await pg.evaluate(([y, p, x, z]) => { __cam.yaw = y; __cam.pitch = p; __my.x = x; __my.z = z; }, [yaw, pitch, x, z]); await pg.waitForTimeout(1400); await pg.screenshot({ path: `work/${tag}_${n}.png` }); }
await b.close();
