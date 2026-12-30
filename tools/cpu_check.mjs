// How much work one picture is: script time, draw calls and triangles in each restaurant, with the bot carrying plates.
// The picture is made tiny, so the numbers are about the page's own work and not about the missing graphics card.
// Usage: node tools/cpu_check.mjs
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'); const server = await serve('game'); const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://127.0.0.1:${server.address().port}/?new&manual&px=0.02`); await page.waitForSelector('[data-ready]');
for (const i of [0, 1, 2, 3, 4, 5]) console.log(await page.evaluate(async (k) => {
  const { Bot } = await import('./js/bot.js'); const { app, scene, begin, advance, ROOMS } = __pw; begin(ROOMS[k]); app.bot = new Bot(app.shift, { goal: 16 }); for (let n = 0; n < 200; n++) app.bot.step(), app.shift.step(); app.shift.drain(); app.bot = null; const r = scene.r; const gl = r.getContext(); let js = 0; const N = 150; const each = [];
  for (let n = 0; n < N; n++) { const t = performance.now(); advance(1 / 75); each.push(performance.now() - t); js += each[n]; if (n % 10 === 9) gl.finish(); } each.sort((a, b) => a - b); return `${ROOMS[k].id.padEnd(8)} ${(js / N).toFixed(2)} ms a picture (slowest in twenty ${each[Math.floor(N * 0.95)].toFixed(1)}), ${r.info.render.calls} draw calls, ${Math.round(r.info.render.triangles / 1000)}k triangles`;
}, i));
await browser.close(); server.close();
