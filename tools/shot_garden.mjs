// Reference-angle screenshots. URL=http://localhost:5195/ node tools/shot_ref.mjs <tag>
import { chromium } from 'playwright-core';
const URL = process.env.URL || 'http://localhost:5190/', tag = process.argv[2] || 'v';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
pg.on('pageerror', (e) => console.log('ERR', e.message)); pg.on('console', (m) => m.type() === 'error' && console.log('CON', m.text()));
await pg.goto(URL); await pg.waitForFunction(() => window.__store);
await pg.evaluate(() => { __store.setState({ phase: 'in', myId: 'me', players: { me: { id: 'me', name: 'Me', g: 'f' } } }); });
await pg.waitForTimeout(3500);
const views = [['gN', 0, 0.08, 1.8, -3.2], ['gE', -1.57, 0.08, 2.2, -0.5], ['gNE', -0.8, 0.05, 2.4, -3.4], ['gSE', -2.25, 0.08, 2.0, -4.0], ['gNW', 0.75, 0.05, 3.2, -1.5]];
for (const [n, yaw, pitch, x, z] of views) { await pg.evaluate(([y, p, x, z]) => { __cam.yaw = y; __cam.pitch = p; __my.x = x; __my.z = z; }, [yaw, pitch, x, z]); await pg.waitForTimeout(1400); await pg.screenshot({ path: `work/${tag}_${n}.png` }); }
await b.close();
