// Measures the on-screen FPS from the ?perf=1 overlay under 4x CPU throttling.
// Usage: node scripts/measure-fps.mjs [baseUrl]
// Requires the dev/prod server to be running and the `chrome` channel available.
import { chromium } from '@playwright/test';

const BASE = process.argv[2] || process.env.BASE || 'http://127.0.0.1:8787';
const ROUTES = process.env.ROUTES
  ? process.env.ROUTES.split(',')
  : [
      '/?quality=high&perf=1',
      '/?quality=low&perf=1',
      '/e/PjVHTtz?quality=high&perf=1',
      '/e/PjVHTtz?quality=low&perf=1',
    ];

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', headless: true });

async function sample(path, throttle) {
  const context = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.goto(BASE + path, { waitUntil: 'load' });
  // let the scene settle, then collect several overlay readings
  await page.waitForTimeout(2500);
  const readings = [];
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(700);
    const text = await page
      .locator('button[aria-label="Hide performance overlay"]')
      .innerText()
      .catch(() => '');
    const m = /(\d+)\s*fps/i.exec(text);
    if (m) readings.push(Number(m[1]));
  }
  await context.close();
  const avg = readings.length ? Math.round(readings.reduce((a, b) => a + b, 0) / readings.length) : null;
  return { avg, min: readings.length ? Math.min(...readings) : null, readings };
}

for (const route of ROUTES) {
  const result = await sample(route, 4);
  console.log(
    `${route.padEnd(40)} 4x CPU  avg ${result.avg ?? '—'} fps  min ${result.min ?? '—'}  [${result.readings.join(', ')}]`,
  );
}

await browser.close();
