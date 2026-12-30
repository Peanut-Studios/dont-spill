// Wires the rules, the picture, the sound and the page together, and keeps time.
import { Shift, RULES } from './logic.js';
import { ROOMS, roomOf } from './rooms.js';
import { Game, tonight } from './career.js';
import { Scene } from './scene.js';
import { Audio } from './audio.js';
import { Saver, SAVE_KEY } from './save.js';
import { Ui, $, usd } from './ui.js';

const params = new URLSearchParams(location.search); const manual = params.has('manual');
const app = { phase: 'load', game: new Game(), shift: null, frames: 0, acc: 0, hz: 60, fps: 0, last: 0, idle: 0 }; // phase: title | play | pause | over
const audio = new Audio(); const saver = new Saver(); const ui = new Ui(app); let scene;
const two = (n) => String(n).padStart(2, '0'); app.day = () => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
app.tech = () => `Screen ${Math.round(app.hz)} Hz, drawing ${Math.round(app.fps || app.hz)} pictures a second at ${scene.r.getPixelRatio().toFixed(2)}x. ${scene.card}`;
const phase = (p) => { app.phase = p; document.body.className = { title: 'title', play: 'play', pause: 'paused', over: 'over' }[p] || ''; };
const save = () => saver.save(app.game);

// ------------------------------------------------ hands
const hand = { x: 0, y: 0, mode: 'mouse', down: false, keys: new Set(), kx: 0, kz: 0, touch: false, moved: false };
const MOVE = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
function steer(dt) {
  const s = app.shift; const w = s.w; let x = 0; let z = 0; for (const k of hand.keys) if (MOVE[k]) { x += MOVE[k][0]; z += MOVE[k][1]; } if (x || z) hand.mode = 'keys';
  if (hand.mode === 'keys') { const l = Math.hypot(x, z) || 1; const q = Math.min(1, dt * 5.5); hand.kx += ((x / l) * 4.1 - hand.kx) * q; hand.kz += ((z / l) * 4.1 - hand.kz) * q; s.walk(hand.kx, hand.kz); } // keys have no in-between, so they start and stop softly by themselves
  else if (!hand.moved || (hand.touch && !hand.down)) s.walk(0, 0);
  else { const p = scene.floor(hand.x, hand.y - (hand.touch ? 70 : 0)); if (p) { const dx = p[0] - w.x; const dz = p[1] - w.z; const d = Math.hypot(dx, dz); const v = d < 0.08 ? 0 : Math.min(RULES.speed, (d - 0.08) * 2.7); s.walk((dx / (d || 1)) * v, (dz / (d || 1)) * v); } }
  s.grab = hand.keys.has('Space') || hand.keys.has('KeyE') || (hand.touch ? hand.down && Math.hypot(w.vx, w.vz) < 1.3 : hand.down);
}
const view = $('view');
view.addEventListener('pointerdown', (e) => { hand.touch = e.pointerType === 'touch'; hand.x = e.clientX; hand.y = e.clientY; hand.down = true; hand.moved = true; hand.mode = 'mouse'; audio.start(); if (app.phase === 'play') { try { view.setPointerCapture(e.pointerId); } catch { /* a made-up pointer */ } } });
window.addEventListener('pointermove', (e) => { app.idle = 0; if (Math.hypot(e.clientX - hand.x, e.clientY - hand.y) > 2 || hand.mode === 'mouse') { hand.mode = 'mouse'; hand.moved = true; hand.x = e.clientX; hand.y = e.clientY; } });
for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, () => { hand.down = false; });
window.addEventListener('contextmenu', (e) => { if (app.phase === 'play') e.preventDefault(); }); window.addEventListener('blur', () => { hand.keys.clear(); hand.down = false; if (app.phase === 'play' && app.shift.began && !manual) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && app.phase === 'play' && !manual) pause(); audio.hush(document.hidden); });
window.addEventListener('keydown', (e) => {
  if (e.target.id === 'code') return; app.idle = 0; if (MOVE[e.code] || e.code === 'Space') { if (app.phase === 'play' || e.code !== 'Space') e.preventDefault(); } if (e.repeat) return; hand.keys.add(e.code); audio.start();
  if (e.code === 'KeyM') { flip('sound'); } if (e.code === 'KeyR' && ['play', 'pause', 'over'].includes(app.phase)) begin(app.shift.room); else if (e.code === 'Escape' || e.code === 'KeyP') { if (app.phase === 'play') pause(); else if (app.phase === 'pause') resume(); else if (app.phase === 'over') act('rooms'); else if (ui.kind) act('home'); }
  else if ((e.code === 'Enter' || e.code === 'Space') && document.activeElement?.tagName !== 'BUTTON') { if (app.phase === 'title' && !ui.kind) act('play'); else if (app.phase === 'over' && e.code === 'Enter') begin(app.shift.room); }
});
window.addEventListener('keyup', (e) => hand.keys.delete(e.code)); window.addEventListener('resize', () => { scene.resize(); app.redraw = 2; });

// ------------------------------------------------ the iris: every scene closes and opens like an old cartoon
const iris = { r: 150, to: 150, then: null };
function wipe(then, at) { if (manual) { then(); return; } const [x, y] = at || [innerWidth / 2, innerHeight / 2]; $('iris').style.setProperty('--ix', `${x}px`); $('iris').style.setProperty('--iy', `${y}px`); $('iris').style.display = 'block'; iris.r = Math.min(iris.r, 80); iris.to = 0; iris.then = then; }
function turnIris(dt) { if (iris.to === 0) { iris.r = Math.max(0, iris.r - dt * 260); if (iris.r <= 0) { const f = iris.then; iris.then = null; iris.to = 110; if (f) f(); if (app.shift) { const [x, y] = scene.screen(app.shift.w.x, 1, app.shift.w.z); $('iris').style.setProperty('--ix', `${x}px`); $('iris').style.setProperty('--iy', `${y}px`); } } } else if (iris.r < iris.to) { iris.r += dt * (60 + iris.r * 3.4); if (iris.r >= iris.to) { iris.r = 150; $('iris').style.display = 'none'; } } $('iris').style.setProperty('--ir', iris.r); }

// ------------------------------------------------ scenes
function title() { // he stands there with far too many plates, and does not fall
  phase('title'); ui.close(); ui.front(); ui.hint(''); const room = roomOf('bistro'); const s = new Shift(room); s.w.x = s.w.px = 1.9; s.w.z = s.w.pz = 0.3; for (let i = 0; i < 24; i++) s.tower.add('plate'); s.tower.items.forEach((it, i) => { it.ox = Math.sin(i * 2.3) * 0.02; it.oz = Math.cos(i * 1.7) * 0.02; }); app.demo = s; scene.open(s); scene.gloom = 0; portrait(); audio.rattle(0); audio.tune(null); app.redraw = 2;
}
function portrait(side) { const wide = innerWidth / innerHeight > 1.1; scene.focus = { x: wide ? (side ? 3.9 : 0.35) : 1.9, z: 0.3, y: 1.7, zoom: wide ? 2.05 : 1.7, full: true }; scene.hat = app.game.hat; scene.plates = app.game.plates; scene.aim(0); }
function demo(dt) { const s = app.demo; app.acc += dt; while (app.acc >= RULES.step) { app.acc -= RULES.step; const t = scene.t; const T = s.tower; s.walk((1.9 - s.w.x) * 2 + Math.sin(t * 1.5) * 0.75 + T.lx * 5, (0.3 - s.w.z) * 2 + Math.sin(t * 1.07 + 1) * 0.45 + T.lz * 5); s.step(); s.drain(); if (T.danger > 0.8) { T.vx *= 0.9; T.vz *= 0.9; T.lx *= 0.99; T.lz *= 0.99; } } { const T = s.tower; const n = ui.kind === 'bets' && app.bare ? 0 : 24; if (T.n > n) T.clear(); else if (T.n < n && (app.addT = (app.addT || 0) + dt) > 0.05) { app.addT = 0; T.add('plate'); } } s.w.face = Math.PI / 2; }

function begin(room) {
  audio.start(); wipe(() => { ui.close(); phase('play'); app.shift = new Shift(room); app.acc = 0; app.demo = null; scene.focus = null; scene.zoom = 1; scene.look = { x: 0, z: 0 }; scene.gloom = 0; scene.hat = app.game.hat; scene.plates = app.game.plates; scene.face = 0; scene.open(app.shift); scene.aim(0); hand.kx = hand.kz = 0; hand.down = false; app.shown = {}; app.tip = 0; app.tipT = 0; $('floats').innerHTML = ''; $('hint').classList.remove('on'); audio.tune(room.base || room.id); audio.hurry = 0; hud(true); if (!app.game.told[room.id] && !room.day) ui.shout(room.name); window.focus(); });
}
function pause() { if (app.phase !== 'play' || app.shift.over) return; phase('pause'); audio.rattle(0); audio.tuneWas = audio.playing; audio.tune(null); ui.settings(true); }
function resume() { ui.close(); phase('play'); hand.down = false; audio.tune(app.shift.room.base || app.shift.room.id); }
function flip(k) { app.game.opts[k] = !app.game.opts[k]; audio.set(k, app.game.opts[k]); save(); if (ui.kind === 'pause' || ui.kind === 'settings') ui.settings(ui.kind === 'pause'); else ui.toast(`${k === 'sound' ? 'Sound' : 'Music'} ${app.game.opts[k] ? 'on' : 'off'}`); }

const HINTS = [ // for the first shift only, each one until it is done
  { html: () => (hand.touch ? '<b>Drag</b> to walk. He keeps just ahead of your finger.' : '<b>Move the mouse</b> and he walks to it. Go to a table with dirty plates.'), done: (s) => s.w.walked > 3 && s.table },
  { html: () => (hand.touch ? 'Stand still at the table and the plates <b>come up one by one</b>.' : '<b>Hold the button</b> at the table. The plates come up one by one.'), done: (s) => s.taken >= 3 },
  { html: () => 'Every plate pays <b>one dollar more</b> than the one under it. Take more, or bring them to <b>the kitchen</b>.', done: (s) => s.towers.length > 0 },
  { html: () => 'Start gently and stop gently. When the top leans away, <b>step under it</b>.', done: (s, t) => t > 7 },
];
const TWIST = { diner: 'Milkshake is <b>slippery</b>: you keep going the way you were going.', wedding: 'The <b>cake</b> pays five times its place, but nothing may stand on it. Take it last.', liner: 'When the ship leans, the tower leans. The <b>lamps</b> show it.', sky: 'The floor turns, and the tables with it. The kitchen is <b>in the middle</b>.', grand: 'A <b>dotted line</b> means a cork is coming. Do not stand on it.' };
function hints(dt) {
  const s = app.shift; app.tipT += dt; if (!app.game.told.basics) { const h = HINTS[app.tip]; if (!h) { app.game.told.basics = true; ui.hint(''); save(); return; } if (h.done(s, app.tipT)) { app.tip++; app.tipT = 0; } else { const html = h.html(); if (app.shown.h !== html) { app.shown.h = html; ui.hint(html); } } return; }
  const id = s.room.day ? null : s.room.id; if (id && TWIST[id] && !app.game.told[id]) { if (app.shown.h !== id) { app.shown.h = id; ui.hint(TWIST[id]); app.tipT = 0; } if (app.tipT > 7.5 && s.began) { app.game.told[id] = true; ui.hint(''); } } else if (app.shown.h && app.shown.h !== 'x' && app.game.told.basics && !TWIST[app.shown.h]) { app.shown.h = 'x'; ui.hint(''); }
}

function hud(fresh) {
  const s = app.shift; const d = app.shown; const secs = Math.ceil(s.left); const top = s.room.stars[2] * 1.06;
  if (fresh) { d.cash = -1; $('ticks').innerHTML = Array.from({ length: 12 }, (_, i) => `<line x1="50" y1="10" x2="50" y2="${i % 3 ? 14 : 18}" transform="rotate(${i * 30} 50 50)" stroke="#1d1512" stroke-width="3"/>`).join(''); [...document.querySelectorAll('#bar s')].forEach((e, i) => { e.style.left = `${(s.room.stars[i] / top) * 100}%`; }); }
  if (d.cash !== s.money) { $('cash').textContent = usd(s.money); if (d.cash >= 0) { $('cash').classList.remove('up'); void $('cash').offsetWidth; $('cash').classList.add('up'); } d.cash = s.money; $('fill').style.width = `${Math.min(100, (s.money / top) * 100)}%`; [...document.querySelectorAll('#bar s')].forEach((e, i) => { const on = s.money >= s.room.stars[i]; if (on && !e.classList.contains('on') && !fresh) audio.play('star', { gain: 0.8, gap: 0.2 }); e.classList.toggle('on', on); }); }
  if (d.secs !== secs) { d.secs = secs; $('secs').textContent = secs; const a = (s.left / 60) * Math.PI * 2; $('wedge').setAttribute('d', a > 6.28 ? 'M50 5A45 45 0 1 1 49.9 5Z' : `M50 50L50 5A45 45 0 ${a > Math.PI ? 1 : 0} 1 ${50 + 45 * Math.sin(a)} ${50 - 45 * Math.cos(a)}Z`); $('clock').classList.toggle('late', secs <= 10 && s.began); if (secs <= 10 && secs > 0 && s.began) audio.play('tick', { gain: 0.9, rate: secs % 2 ? 1 : 0.86 }); }
  const n = s.tower.n; const pay = s.tower.worth; if (d.n !== n || d.pay !== pay) { d.n = n; d.pay = pay; $('tagN').textContent = n; $('tagPay').textContent = usd(pay); $('tag').classList.toggle('on', n > 0); }
  if (n) { const [x, y] = scene.screen(...scene.tag); $('tag').style.transform = `translate(${Math.round(Math.max(60, Math.min(innerWidth - 60, x)))}px, ${Math.round(Math.max(44, y))}px) translate(-50%, -100%)`; const hot = s.tower.danger > 0.72; if (d.hot !== hot) { d.hot = hot; $('tag').classList.toggle('hot', hot); } }
}

let smashN = 0; const panAt = (x) => (x / (app.shift ? app.shift.room.w / 2 : 9)) * 0.6; const PENTA = [0, 2, 4, 7, 9];
function events() {
  const s = app.shift; for (const e of s.drain()) {
    scene.handle(e); const pan = panAt(e.x ?? s.w.x); const at = () => scene.screen(e.x ?? s.w.x, 2.2, e.z ?? s.w.z);
    if (e.t === 'pick') { const i = Math.min(24, e.n - 1); const r = 2 ** ((PENTA[i % 5] + 12 * Math.floor(i / 5) - 14) / 12); audio.play('clink', { gain: 0.62, rate: Math.min(2.6, r), pan, gap: 0 }); if (e.k === 'jelly') audio.play('jelly', { gain: 0.6, pan }); if (e.k === 'pot') audio.play('pot', { gain: 0.6, pan }); if (e.squash) { audio.play('splat', { pan }); ui.float(...at(), 'Splat!', 'bad'); } }
    if (e.t === 'go') audio.play('go', { gain: 0.5 }); if (e.t === 'served') audio.play('served', { gain: 0.22, pan: panAt(e.table.x), gap: 0.3 });
    if (e.t === 'slip') { audio.play('slip', { gain: 0.6, pan }); if (!app.shown.warn) { app.shown.warn = 1; } } if (e.t === 'crash') { audio.play('gasp', { gain: 0.85, gap: 1 }); audio.play('uhoh', { gain: 0.7 }); if (e.n >= 5) ui.float(...at(), `${e.n} gone`, 'bad'); }
    if (e.t === 'bump') { audio.play('bump', { gain: 0.75, pan }); } if (e.t === 'knock') audio.play('knock', { gain: Math.min(1, e.hard * 0.22), pan }); if (e.t === 'slide') audio.play('whee', { gain: 0.7, pan, gap: 0.6 }); if (e.t === 'saved' && e.n >= 8) { audio.play('phew', { gain: 0.75, pan }); ui.float(...at(), 'Phew!'); }
    if (e.t === 'fizz') audio.play('fizz', { gain: 0.6, pan: panAt(e.cork.x0 || 0) }); if (e.t === 'pop') audio.play('pop', { gain: 0.9, pan: panAt(e.cork.x0) }); if (e.t === 'corked') { audio.play('knock', { gain: 1, pan, rate: 1.6 }); ui.float(...at(), 'Pop!', 'bad'); }
    if (e.t === 'bank') { const h = scene.window; ui.float(...scene.screen(h.x, 2.6, h.z), `+${usd(e.pay)}`, 'pay', e.n); audio.play('till', { gain: 0.8, pan: panAt(h.x) }); if (e.n >= 12) audio.play('cheer', { gain: Math.min(1, 0.3 + e.n * 0.03), gap: 0.5 }); const say = e.late ? 'Just in time!' : e.n >= 30 ? 'They will talk about this!' : e.n >= 24 ? 'Magnificent!' : e.n >= 18 ? 'Bravo!' : e.n >= 13 ? 'Lovely!' : ''; if (say) ui.shout(say); }
    if (e.t === 'bell') finish();
  }
}
function finish() { const s = app.shift; const res = app.game.finish(s); save(); audio.rattle(0); audio.tune(null); audio.play('bell', { gain: 0.8 }); ui.hint(''); ui.shout(s.room.eve ? 'Happy New Year!' : 'Closing time!'); app.over = { t: 0, res }; if (s.room.eve) audio.play('cheer', { gain: 1, gap: 0 }); }
function closing(dt) { const o = app.over; o.t += dt; if (o.t > (manual ? 0.1 : app.shift.room.eve ? 2.6 : 1.5) && !o.shown) { o.shown = true; phase('over'); ui.check(app.shift, o.res); audio.play(o.res.stars ? 'win' : 'sad', { gain: 0.75 }); for (let i = 0; i < o.res.stars; i++) setTimeout(() => audio.play('clink', { gain: 0.6, rate: 0.8 + i * 0.25, gap: 0 }), 420 + i * 280); } }

// ------------------------------------------------ buttons
function act(a) {
  if (a === 'play') { const g = app.game; const next = ROOMS.find((r) => g.open(r.id) && !g.stars(r.id)); if (!g.shifts || (next && g.shifts < 3)) begin(next || ROOMS[0]); else ui.rooms(); }
  if (a === 'rooms') { if (app.phase !== 'title') wipe(() => { title(); ui.rooms(); }); else ui.rooms(); } if (a === 'home') { if (app.phase !== 'title') wipe(title); else { ui.close(); ui.front(); portrait(); app.redraw = 2; } }
  if (a === 'bets') { app.bare = false; ui.bets(); portrait(true); scene.focus.x = 3.9; } if (a === 'settings') ui.settings(false); if (a === 'pause') pause(); if (a === 'resume') resume(); if (a === 'again') begin(app.shift.room);
  if (a === 'export') { const c = $('code'); c.value = Saver.exportCode(app.game); c.select(); ui.toast('Copy the code'); } if (a === 'import') { try { const r = Saver.importCode($('code').value); use(r.game); save(); title(); ui.toast('Loaded'); } catch { ui.toast('That code does not work'); } }
  if (a === 'wipe') { const b = document.querySelector('[data-act=wipe]'); if (b.dataset.sure) { use(new Game()); save(); title(); ui.toast('A clean plate'); } else { b.dataset.sure = 1; b.textContent = 'Really?'; } }
}
function use(g) { app.game = g; audio.set('music', g.opts.music); audio.set('sound', g.opts.sound); }
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; audio.start(); audio.play('click', { gain: 0.5 }); const d = b.dataset; b.blur(); if (d.act) act(d.act); if (d.room) begin(d.room === 'tonight' ? tonight(app.day()) : roomOf(d.room)); if (d.opt) flip(d.opt); if (d.tab) { app.bare = d.tab === 'hat'; ui.bets(d.tab); } if (d.wear) { const [k, id] = d.wear.split(':'); app.bare = k === 'hat'; const cur = k === 'hat' ? app.game.hat : app.game.plates; app.game.wear(k, cur === id && ui.kind === 'bets' ? (k === 'hat' ? 'none' : 'plain') : id); scene.hat = app.game.hat; scene.plates = app.game.plates; save(); app.redraw = 2; if (ui.kind === 'bets') ui.bets(ui.tab); else { b.textContent = 'Done'; b.disabled = true; } } });

// ------------------------------------------------ time
function advance(dt) { // one picture's worth
  const s = app.shift; if (app.phase === 'play' && s) {
    if (!s.over) { app.acc += dt; while (app.acc >= RULES.step && !s.over) { app.acc -= RULES.step; if (app.bot) app.bot.step(); else steer(RULES.step); s.step(); events(); } if (!s.over) { audio.hurry = s.left < 10 && s.began ? 1 : 0; const d = s.tower.n > 1 ? Math.max(0, Math.min(1, (s.tower.danger - 0.18) / 0.75)) : 0; audio.rattle(d * d * 0.8 + (s.tower.n > 1 ? Math.min(0.06, Math.hypot(s.w.vx, s.w.vz) * 0.012) : 0)); const st = Math.floor((s.w.walked * 5.2) / Math.PI); if (st !== app.shown.step) { app.shown.step = st; if (s.w.walked > 0.2) audio.play(st % 2 ? 'step0' : 'step1', { gain: 0.3, pan: panAt(s.w.x) }); } hints(dt); hud(); } }
    if (s.over) closing(dt); scene.draw(dt, s.over ? 1 : app.acc / RULES.step);
  } else if (app.phase === 'title' && app.demo) { demo(dt); scene.draw(dt, app.acc / RULES.step); } else scene.draw(dt, 1);
}
let prev = 0; let skip = 0; let sum = 0; let cnt = 0; let slow = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - prev) / 1000; prev = now; if (raw > 0 && raw < 0.2) { sum += raw; if (++cnt >= 60) { const f = cnt / sum; if (app.phase === 'play' && !app.skipping) { app.fps = f; if (f < 50 && ++slow >= 3 && scene.r.getPixelRatio() > 0.7) { slow = 0; scene.px = scene.r.getPixelRatio() * 0.8; scene.resize(); } else if (f >= 50) slow = 0; } app.hz = Math.max(f, app.hz * 0.98); sum = 0; cnt = 0; } }
  const dt = Math.min(0.1, raw); if (iris.r < 150) turnIris(dt); audio.tick(); if (manual) return; app.idle += dt;
  // full speed while playing; on the title half of the screen's pictures; on paper pages and after a minute without a hand, nothing
  const still = app.phase === 'pause' || (app.phase === 'over' && scene.cheer <= 0 && !scene.fx.length) || (app.phase === 'title' && (app.idle > 60 || (ui.kind && ui.kind !== 'bets'))); if (still && !(app.redraw > 0)) { skip = 0; return; } if (app.redraw > 0) app.redraw--;
  if (app.phase !== 'play') { skip += dt; if (skip < 1 / 34) return; advance(Math.min(0.1, skip)); skip = 0; } else advance(dt); app.frames++;
}

// ------------------------------------------------ start
try { scene = new Scene(view, { px: Number(params.get('px')) || 0 }); } catch (e) { document.body.innerHTML = '<p style="color:#fbf0d6;padding:40px;font-size:20px">This game needs WebGL, and this browser has it switched off or cannot do it.</p>'; throw e; }
{ const gl = scene.r.getContext(); const x = gl.getExtension('WEBGL_debug_renderer_info'); scene.card = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).slice(0, 90); }
scene.onSmash = (k) => audio.play(`smash${smashN++ % 3}`, { gain: 0.5, rate: 0.9 + (smashN % 5) * 0.06, gap: 0.035, pan: panAt(app.shift ? app.shift.w.x : 0) }); scene.onCoin = (i) => audio.play('coin', { gain: 0.4, rate: Math.min(2.4, 0.8 * 2 ** (i / 18)), gap: 0.03 });
await Promise.all(['700 40px "Oleo Script"', '40px "Mouse Memoirs"', '500 20px Kreon'].map((f) => document.fonts.load(f).catch(() => 0)));
if (params.has('new')) { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } } const old = await saver.load(); if (old && !params.has('new')) use(old.game); else use(app.game); saver.getGame = () => app.game;
title(); advance(0.016); audio.prepare(); requestAnimationFrame((t) => { prev = t; requestAnimationFrame(frame); });
window.__pw = { app, scene, audio, ui, saver, begin, advance, hand, act, use, Game, Shift, ROOMS, tonight, iris }; // for the browser test
document.body.dataset.ready = '1';
