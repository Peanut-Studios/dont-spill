// Plays the game through the real page: a person's mouse and keys first, then the bot works all six restaurants while the page draws,
// with clicks on the real buttons. Fails on any script error, and when the page does not do what the rules say.
// Usage: node tests/smoke.mjs [folder of the web build] [first|whole]   (no part: both)   Screenshots go to build/screens.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from '../tools/serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright'); const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const server = await serve(process.argv[2] || 'game'); const part = process.argv[3] || 'both'; const url = `http://127.0.0.1:${server.address().port}/`; fs.mkdirSync('build/screens', { recursive: true });
const browser = await chromium.launch({ args: GL }); const errors = []; let fails = 0; let count = 0; const began = Date.now();
const ok = (cond, what) => { count++; if (!cond) fails++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); };
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } }); let page;
const open = async (query, from = context) => { const p = await from.newPage(); p.on('pageerror', (e) => errors.push(String(e.stack || e))); p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/ReadPixels|AudioContext/.test(m.text()))) errors.push(m.text()); }); p.setDefaultTimeout(30000); await p.goto(url + query); await p.waitForSelector('[data-ready]', { timeout: 60000 }); return p; };
const sharp = (px) => page.evaluate((v) => { __pw.scene.px = v; __pw.scene.resize(); __pw.scene.draw(0.001, 1); }, px);
const shot = async (n) => { await sharp(1); await page.screenshot({ path: `build/screens/${n}.png`, timeout: 60000 }); await sharp(0.08); }; // no graphics card here: it plays small and takes its pictures large
const soon = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 40000, polling: 60 }).then(() => true, () => false);
const act = async (a) => page.click(`[data-act=${a}]:visible`);

// ------------------------------------------------ a person: mouse, keys, touch, at normal speed
if (part !== 'whole') {
  page = await open('?new&px=0.06'); ok(await page.isVisible('[data-act=play]'), 'the title has a Play button'); await act('play'); ok(await soon(() => __pw.app.phase === 'play' && __pw.iris.r >= 100), 'Play opens the first restaurant'); ok(await page.isVisible('#hint.on'), 'the first hint is there');
  // walk the mouse to a table with plates, around its guests, and hold the button
  const to = async (x, z) => { const [a, b] = await page.evaluate(([p, q]) => __pw.scene.screen(p, 0, q), [x, z]); await page.mouse.move(a, b, { steps: 4 }); };
  const near = (x, z, d) => soon(([a, b, c]) => Math.hypot(__pw.app.shift.w.x - a, __pw.app.shift.w.z - b) < c, [x, z, d]);
  await to(-3.6, 0.3); ok(await near(-3.6, 0.3, 0.6), 'he walks to the mouse'); ok(await page.evaluate(() => !__pw.app.shift.began && document.getElementById('secs').textContent === '60'), 'the clock waits for the first plate');
  await page.mouse.down(); ok(await soon(() => __pw.app.shift.tower.n >= 2), 'holding the button stacks the plates'); await page.mouse.up(); ok(await page.isVisible('#tag.on') && (await page.textContent('#tagPay')) === '$3', 'the label counts them'); await to(-6, 0); await near(-6, 0, 0.7); await to(-5.6, -4.1); ok(await soon(() => __pw.app.shift.money === 3), 'the kitchen pays for them'); ok(await soon(() => document.getElementById('cash').textContent === '$3'), 'and the sign shows it');
  { const n = await page.evaluate(() => __pw.app.frames); ok(await soon((f) => __pw.app.frames > f + 5, n), 'the page keeps drawing'); }
  await page.keyboard.press('Escape'); ok(await page.isVisible('[data-act=resume]'), 'Escape pauses'); { const t = await page.evaluate(() => [__pw.app.shift.t, __pw.app.frames]); await page.waitForTimeout(700); const u = await page.evaluate(() => [__pw.app.shift.t, __pw.app.frames]); ok(t[0] === u[0] && u[1] - t[1] <= 2, 'nothing moves and nothing is drawn while paused'); } await act('resume');
  { const x = await page.evaluate(() => __pw.app.shift.w.x); await page.keyboard.down('d'); ok(await soon((v) => __pw.app.shift.w.x > v + 1, x), 'the keys walk too'); await page.keyboard.up('d'); }
  await page.keyboard.press('r'); ok(await soon(() => __pw.app.shift.money === 0 && !__pw.app.shift.began), 'R starts over'); await page.close();

  const phone = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }); page = await open('?new&px=0.08', phone); await page.tap('[data-act=play]'); await soon(() => __pw.app.phase === 'play');
  const finger = (type, x, z) => page.evaluate(([t, a, b]) => { const [px, py] = __pw.scene.screen(a, 0, b); document.getElementById('view').dispatchEvent(new PointerEvent(t, { bubbles: true, pointerType: 'touch', pointerId: 5, clientX: px, clientY: py + 70 })); }, [type, x, z]);
  await finger('pointerdown', -3.6, 0.2); ok(await soon(() => __pw.app.shift.tower.n >= 2), 'on a phone, holding a finger at a table walks there and stacks'); await finger('pointerup', 0, 0); await page.evaluate(() => __pw.act('pause')); await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing sticks out at the side'); await phone.close();
}

// ------------------------------------------------ the whole career: the bot carries, the page shows it, the buttons are clicked
if (part !== 'first') {
  page = await open('?new&manual&px=0.08'); await shot('01-title');
  const work = (goal) => page.evaluate(async (g) => { const { Bot } = await import('./js/bot.js'); const { app, scene, advance } = __pw; app.bot = new Bot(app.shift, { goal: g, delay: 0.2 }); const draw = scene.draw; let k = 0; scene.draw = function (...a) { if (k++ % 12 === 0) draw.apply(this, a); }; const s = app.shift; let half = false; while (app.phase !== 'over') { advance(1 / 30); if (!half && s.t > 27 && s.tower.n > g * 0.6) { half = true; if (g > 9) break; } } scene.draw = draw; if (app.phase === 'over') app.bot = null; return { money: s.money, over: app.phase === 'over', broken: s.broken }; }, goal);
  await act('play'); await soon(() => __pw.app.phase === 'play'); const names = ['bistro', 'diner', 'wedding', 'liner', 'sky', 'grand'];
  for (let i = 0; i < 6; i++) {
    ok(await page.evaluate((id) => __pw.app.shift.room.id === id, names[i]), `${names[i]} opens`); let r = await work(12); await shot(`0${i + 2}-${names[i]}`); if (!r.over) r = await work(9); const say = await page.textContent('#sheet'); ok(r.over && say.includes(`$${r.money}`) && r.money > 100, `a whole shift there: $${r.money}, ${r.broken} broken`);
    if (i === 0) { await page.waitForTimeout(1500); await shot('08-check'); ok(await page.isVisible('[data-wear="hat:bowler"]'), 'the cook loses his first bet'); await page.click('[data-wear="hat:bowler"]'); ok(await page.evaluate(() => __pw.app.game.hat === 'bowler'), 'and the hat can be put on'); }
    if (i < 5) { await page.click(`[data-room=${names[i + 1]}]`); await soon((id) => __pw.app.phase === 'play' && __pw.app.shift.room.id === id, names[i + 1]); }
  }
  await page.click('#sheet [data-act=rooms]'); ok(await soon(() => document.querySelectorAll('.room:not([disabled])').length === 7), 'all six restaurants and tonight are open'); await page.waitForTimeout(300); await shot('09-restaurants'); await page.click('[data-room=tonight]'); await soon(() => __pw.app.phase === 'play' && __pw.app.shift.room.day); let t = await work(12); if (!t.over) t = await work(9); ok(t.over && await page.evaluate((m) => __pw.app.game.daily.best === m, t.money), `tonight's table: $${t.money}`);
  await page.click('#sheet [data-act=rooms]'); await soon(() => __pw.app.phase === 'title'); await act('home'); await act('bets'); ok((await page.locator('.bet').count()) === 15, 'fifteen bets'); await page.click('[data-tab=hat]'); await page.evaluate(() => { for (let i = 0; i < 10; i++) __pw.advance(0.05); }); await shot('10-hats'); await page.keyboard.press('Escape');
  await act('settings'); await act('export'); const code = await page.inputValue('#code'); ok(code.length > 60, 'settings make a save code'); await page.click('[data-act=wipe]'); await page.click('[data-act=wipe]'); ok(await page.evaluate(() => __pw.app.game.allStars === 0), 'everything can be erased'); await act('settings'); await page.fill('#code', 'nonsense'); await act('import'); ok(/does not work/.test(await page.textContent('#toast')), 'a wrong code is explained'); await page.fill('#code', code); await act('import'); const kept = await page.evaluate(() => [__pw.app.game.allStars, __pw.app.game.hat]); ok(kept[0] >= 6 && kept[1] === 'bowler', 'the right one brings it back');
  await page.waitForTimeout(300); await page.close(); page = await open('?manual&px=0.08'); ok(await page.evaluate((n) => __pw.app.game.allStars === n, kept[0]), 'after a reload everything is still there');
}
ok(!errors.length, `no script errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
await browser.close(); server.close(); console.log(`${fails ? `SMOKE FAIL: ${fails} of ${count}` : `SMOKE PASS: ${count} checks`} in ${Math.round((Date.now() - began) / 1000)} s`); process.exit(fails ? 1 : 0);
