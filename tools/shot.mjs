import { chromium } from 'playwright-core';
const URL = process.env.URL || 'http://localhost:3010/';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const pg = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
pg.on('pageerror', (e) => console.log('ERR', e.message)); pg.on('console', (m) => m.type() === 'error' && console.log('CON', m.text()));
await pg.goto(URL); await pg.fill('input', 'Test'); await pg.click('.gcard:nth-child(1)'); await pg.screenshot({ path: 'work/join.png' }); await pg.click('.go');
await pg.waitForSelector('.bar', { timeout: 20000 }); await pg.waitForTimeout(3500);
const views = [['a', 0, 0.28, -2.6, 2.3], ['b', 2.4, 0.25, -2.0, 0.6], ['c', -0.7, 0.2, 1.5, 1.8], ['d', 3.6, 0.3, 0, 0.3], ['e', 1.2, 0.5, -1, 1.6]];
for (const [n, yaw, pitch, x, z] of views) { await pg.evaluate(([y, p, x, z]) => { __cam.yaw = y; __cam.pitch = p; __my.x = x; __my.z = z; }, [yaw, pitch, x, z]); await pg.waitForTimeout(700); await pg.screenshot({ path: `work/v_${n}.png` }); }
await b.close();
