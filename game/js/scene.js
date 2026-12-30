// Draws a shift: the room, the cast, the tower and everything that falls off it. It reads the rules and never changes them.
import * as THREE from 'three';
import { Kit, Shadows, shared, painted, ID, frame, inside, INK } from './kit.js';
import { penguin, sitter, walker, dog, PAL, head, coat, glove, HATS } from './people.js';
import { LOOKS, floorTexture, wallTexture, kitchenTexture, ringTexture, WALL } from './decor.js';
import { KINDS } from './tower.js';
import { SEAT, RULES } from './logic.js';
const TAU = Math.PI * 2; const mix = (a, b, q) => a + (b - a) * q; const clamp = (v, a, b) => Math.max(a, Math.min(b, v)); const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const HAND = 1.72; const PR = 0.3; // height of the tray, size of a plate
export const PLATES = {
  plain: { name: 'House white', body: ['#fffaf0'], rim: ['#d9472b'] }, willow: { name: 'Blue willow', body: ['#eef4f2'], rim: ['#2f62a0'] }, diner: { name: 'Diner mix', body: ['#efa892', '#a5cdb8', '#f3c95c'], rim: ['#fffaf0'] },
  mended: { name: 'Mended', body: ['#d9d3c4', '#fbf0d6'], rim: ['#c79a2e', '#80502f'] }, night: { name: 'Midnight', body: ['#3a4468'], rim: ['#f3c95c'] }, gold: { name: 'Solid gold', body: ['#f0c04a'], rim: ['#b9821f'] },
};
const F = new THREE.Matrix4(); const F2 = new THREE.Matrix4(); const V = new THREE.Vector3();

export class Scene {
  constructor(canvas, { px = 0, shadows = true } = {}) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.toneMapping = THREE.NoToneMapping; this.r.setClearColor('#1a1218'); this.r.info.autoReset = true; this.px = px;
    this.s = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(24, 16 / 9, 1, 80); this.still = new Kit(0.8); this.kit = new Kit(1); this.shadow = new Shadows(); this.s.add(this.still.group, this.kit.group, this.shadow.mesh); this.room = null; this.flat = new THREE.Group(); this.s.add(this.flat);
    this.t = 0; this.fx = []; this.floats = []; this.fright = 0; this.cheer = 0; this.shake = 0; this.hat = 'none'; this.plates = 'plain'; this.look = { x: 0, z: 0 }; this.gloom = 0; this.blink = 2; this.pull = 0; this.zoom = 1; this.focus = null; this.onSmash = () => {}; this.onCoin = () => {}; this.guide = null; this.resize();
  }
  resize() { const w = window.innerWidth; const h = window.innerHeight; this.w = w; this.h = h; const ratio = this.px || Math.min(window.devicePixelRatio || 1, 2, Math.max(1, 2560 / w)); this.r.setPixelRatio(ratio); this.r.setSize(w, h, false); shared.uPx.value.set(Math.floor(w * ratio), Math.floor(h * ratio)); shared.uLine.value = Math.max(1.1, (h / 720) * 1.75) * ratio; this.cam.aspect = w / h; if (this.room) this.fit(); }
  // The camera stands where the whole room fits, with space for a tall tower at the back.
  fit() {
    const { w, d, hatch } = this.room; const pitch = 0.74; const dir = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch)); const side = hatch.side ? (hatch.side === -1 ? 1 : -1) : 0; const l = side < 0 ? 0.85 : 0; const r = side > 0 ? 0.85 : 0; const cx = (r - l) / 2; const front = [cx, 0, d / 2 + 0.35]; const half = this.cam.aspect < 0.95 ? Math.min(w / 2, 6.2) : w / 2; this.pan = w / 2 - half; const pts = [[-half - 0.1, 0, d / 2], [half + 0.1, 0, d / 2], [-half - l, 1, -1], [half + r, 1, -1], [cx, 2.7, -d / 2]]; let lo = 8; let hi = 110; let best = { m: 26, cz: 0 }; this.cam.updateProjectionMatrix();
    const see = (m, cz, p) => { this.cam.position.set(cx, 0, cz).addScaledVector(dir, m); this.cam.lookAt(cx, 0, cz); this.cam.updateMatrixWorld(); return V.set(...p).project(this.cam); };
    for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; let a = -9; let b = 9; for (let j = 0; j < 16; j++) { const c = (a + b) / 2; if (see(m, c, front).y > -0.985) b = c; else a = c; } let cz = (a + b) / 2; const spare = 1 - see(m, cz, pts[4]).y; if (spare > 0.12) { cz += 0; } if (pts.every((p) => { const v = see(m, cz, p); return Math.abs(v.x) < 0.995 && v.y < 1; })) { hi = m; best = { m, cz }; } else lo = m; }
    this.base = { ...best, cx, dir }; this.aim(0);
  }
  aim(dt) {
    const b = this.base; const f = this.focus; const q = dt ? 1 - Math.exp(-dt * 2.4) : 1; this.look.x += ((f ? f.x : 0) - this.look.x) * q; this.look.z += ((f ? f.z : 0) - this.look.z) * q; const z = f ? f.zoom || 1 : 1; this.zoom += (z - this.zoom) * q; const s = this.shake * 0.12; const sx = Math.sin(this.t * 61) * s; const sy = Math.cos(this.t * 47) * s;
    const k = f && f.full ? 1 : 0.05; const cx = b.cx * (f && f.full ? 0 : 1) + this.look.x * k + sx + (this.pan && !f && this.shift ? this.panX = (this.panX || 0) + (clamp(this.shift.w.x, -this.pan, this.pan) - (this.panX || 0)) * (dt ? 1 - Math.exp(-dt * 5) : 1) : 0); const cz = b.cz + (f && f.full ? this.look.z - b.cz : this.look.z * 0.03) + sy; const cy = f && f.y ? f.y * (this.zoom - 1) : 0; this.cam.position.set(cx, cy, cz).addScaledVector(b.dir, b.m / this.zoom); this.cam.lookAt(cx, cy, cz); if (this.roll) this.cam.rotateZ(this.roll); this.cam.updateMatrixWorld();
  }
  screen(x, y, z) { V.set(x, y, z).project(this.cam); return [(V.x * 0.5 + 0.5) * this.w, (-V.y * 0.5 + 0.5) * this.h]; }
  // The place on the floor under a point of the screen.
  floor(px, py) { V.set((px / this.w) * 2 - 1, -(py / this.h) * 2 + 1, 0.5).unproject(this.cam).sub(this.cam.position); const q = -this.cam.position.y / V.y; return V.y < -0.01 ? [this.cam.position.x + V.x * q, this.cam.position.z + V.z * q] : null; }

  open(shift) {
    const room = shift.room; this.shift = shift; this.fx = []; this.fright = this.cheer = this.shake = 0; this.roll = 0; this.ate = 0;
    if (this.room === room) return; this.room = room; const L = this.L = LOOKS[room.id]; shared.uShade.value.set(L.shade); for (const m of [...this.flat.children]) { m.material.uniforms.map.value.dispose(); m.material.dispose(); m.geometry.dispose(); this.flat.remove(m); }
    const W = room.w + 9; const D = room.d + 4; const add = (g, t, lit) => { const m = new THREE.Mesh(g, painted(t, lit)); this.flat.add(m); return m; };
    const fl = add(new THREE.PlaneGeometry(W, D), floorTexture(room, W, D)); fl.rotation.x = -Math.PI / 2; fl.position.z = 2; const wl = add(new THREE.PlaneGeometry(W, WALL), wallTexture(room, W)); wl.position.set(0, WALL / 2, -room.d / 2 - 0.02); this.ring = null;
    if (room.ring) { const m = add(new THREE.RingGeometry(room.ring.r0, room.ring.r1, 90, 1), ringTexture(room.id)); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; this.ring = m; }
    const h = room.hatch; if (!h.side && !h.middle) { const k = add(new THREE.PlaneGeometry(3.4, 2.1), kitchenTexture()); k.position.set(h.x, 1.6, -room.d / 2 - 1.1); }
    this.furnish(room); this.fit();
  }
  // Things that never move, put down once.
  furnish(room) {
    const k = this.still; const L = this.L; k.begin(); const { w, d, hatch: h } = room; const f = F.identity();
    const palm = (x, z, s = 1) => { frame(F, x, 0, z, 0, s); k.put('cup', F, 0, 0.24, 0, 0.27, 0.46, 0.27, L.trim); k.put('can', F, 0, 0.47, 0, 0.29, 0.07, 0.29, L.trim); for (let i = 0; i < 7; i++) { const a = i * 0.9; k.hose(F, [0, 0.5, 0], [Math.cos(a) * 0.25, 1.35, Math.sin(a) * 0.25], [Math.cos(a) * 0.75, 0.95 + (i % 3) * 0.15, Math.sin(a) * 0.6], 0.05, i % 2 ? '#4d8a5c' : '#3a7558', 0.012); } F.identity(); };
    if (!h.side && !h.middle) { const x = h.x; const z = -d / 2; k.put('box', f, x, 0.93, z + 0.06, 3.0, 0.1, 0.62, L.trim); k.put('box', f, x, 0.46, z + 0.02, 2.8, 0.9, 0.36, '#80502f'); for (const s of [-1, 1]) k.put('can', f, x + s * 1.42, 1.72, z + 0.03, 0.08, 1.6, 0.08, L.trim); for (let i = 0; i < 9; i++) k.put('ball', f, x - 1.4 + i * 0.35, 2.52, z + 0.2, 0.19, 0.17, 0.3, i % 2 ? PAL.cream : PAL.red); } // an awning over the hatch
    if (h.side) { const s = h.side === -1 ? 1 : -1; const x = (s * w) / 2; k.put('box', f, x + s * 0.35, 0.93, h.z, 0.95, 0.1, 3.1, L.trim); k.put('box', f, x + s * 0.42, 0.46, h.z, 0.7, 0.9, 2.9, '#80502f'); for (const q of [-1, 1]) k.put('can', f, x + s * 0.6, 1.3, h.z + q * 1.45, 0.07, 2.6, 0.07, L.trim); for (let i = 0; i < 9; i++) k.put('ball', f, x + s * 0.5, 2.6, h.z - 1.4 + i * 0.35, 0.36, 0.17, 0.19, i % 2 ? PAL.cream : PAL.red); }
    if (h.middle) { k.put('can', f, 0, 0.46, 0, 1.0, 0.92, 1.0, '#80502f'); k.put('ring', f, 0, 0.94, 0, 0.98, 0.98, 0.75, L.trim, Math.PI / 2); k.put('can', f, 0, 0.9, 0, 0.9, 0.04, 0.9, '#5a3626'); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; k.put('ball', f, Math.cos(a) * 1.0, 0.62, Math.sin(a) * 1.0, 0.1, 0.16, 0.1, i % 2 ? PAL.cream : PAL.red); } }
    for (const s of [-1, 1]) { if (!(h.side)) palm(s * (w / 2 + 0.45), -d / 2 + 0.5, 1.1); if (room.id !== 'sky') palm(s * (w / 2 + 0.5), d / 2 - 0.1, 0.9); }
    if (h.side) palm((h.side === -1 ? -1 : 1) * (w / 2 + 0.45), -d / 2 + 0.5, 1.1);
    for (const p of room.puddles || []) if (p) { frame(F, p.x + p.r * 0.9, 0, p.z - p.r * 0.75, 0.5); for (const s of [-1, 1]) k.put('box', F, 0, 0.22, s * 0.09, 0.3, 0.46, 0.03, PAL.mustard, s * -0.28); F.identity(); }
    k.end();
  }

  add(o) { this.fx.push(o); if (this.fx.length > 420) this.fx.shift(); return o; }
  // What the rules reported, turned into things to see. Sounds are made in main.js.
  handle(e) {
    const s = this.shift; const w = s.w; const T = s.tower;
    if (e.t === 'slip' || e.t === 'crash') { this.fright = Math.max(this.fright, e.n > 4 ? 1.6 : 0.75); this.shake = Math.max(this.shake, Math.min(1, e.n / 14)); e.items.forEach((it, i) => { const idx = e.left + e.items.length - 1 - i; const q = (idx + 1) / Math.max(1, e.from); const y = HAND + 0.05 + idx * 0.075; const a = Math.atan2(e.lz, e.lx) + Math.sin(idx * 7.3) * 0.5; const sp = 0.8 + q * 2.4 + Math.sin(idx * 3.1) * 0.4; this.add({ k: 'fall', it, x: e.x + e.lx * y * 0.5 * q, y, z: e.z + e.lz * y * 0.5 * q, vx: Math.cos(a) * sp + e.vx * 0.35, vz: Math.sin(a) * sp + e.vz * 0.35, vy: 0.9 + q * 0.8, spin: Math.sin(idx * 5) * 9, a: idx, t: 0, late: e.n > 3 ? i * 0.02 : 0 }); }); }
    if (e.t === 'bank') { this.cheer = Math.max(this.cheer, e.n >= 20 ? 2.2 : e.n >= 12 ? 1.4 : e.n >= 6 ? 0.8 : 0.3); const h = this.window; e.items.forEach((it, i) => this.add({ k: 'fly', it, i, x: w.x, y: HAND + 0.05 + i * 0.075, z: w.z, tx: h.x, ty: 1.15 + (i % 5) * 0.05, tz: h.z, t: -i * Math.min(0.045, 0.9 / e.n), sent: false })); }
    if (e.t === 'pick') { const q = e.table; this.add({ k: 'hop', t: 0, i: T.n - 1, x: q.x, y: 0.86 + q.dishes.length * 0.075, z: q.z }); if (e.squash) this.splat(w.x, HAND + 0.2, w.z, '#fffaf0', 10); }
    if (e.t === 'bump') { this.puff(e.x, 0.9, e.z, 5); e.who.fright = 1; }
    if (e.t === 'knock') { this.puff(e.x, 0.7, e.z, 3); }
    if (e.t === 'slide') for (let i = 0; i < 6; i++) this.add({ k: 'drop', x: e.x, y: 0.1, z: e.z, vx: Math.cos(i) * 1.4, vy: 1.6, vz: Math.sin(i) * 1.4, c: PAL.white, s: 0.05, t: 0 });
    if (e.t === 'corked') { this.puff(e.x, 1.5, e.z, 6); this.fright = Math.max(this.fright, 0.4); }
    if (e.t === 'pop') { const c = e.cork; for (let i = 0; i < 12; i++) this.add({ k: 'drop', x: c.x0, y: 1.3, z: c.z0, vx: Math.cos(c.a + (i - 6) * 0.12) * (2 + (i % 4)), vy: 2 + (i % 3), vz: Math.sin(c.a + (i - 6) * 0.12) * (2 + (i % 4)), c: '#fdf3cf', s: 0.045, t: 0 }); }
    if (e.t === 'bell') { this.cheer = 3; if (this.room.eve) for (let i = 0; i < 150; i++) this.add({ k: 'confetti', x: (Math.sin(i * 12.9) * 0.5) * this.room.w, y: 4 + (i % 13) * 0.35, z: Math.sin(i * 4.7) * this.room.d * 0.5, c: [PAL.red, PAL.teal, PAL.mustard, PAL.cream][i % 4], t: 0, a: i }); }
  }
  puff(x, y, z, n) { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; this.add({ k: 'star', x, y, z, vx: Math.cos(a) * 2.2, vz: Math.sin(a) * 2.2, vy: 1.6, t: 0, a }); } }
  splat(x, y, z, c, n) { for (let i = 0; i < n; i++) { const a = i * 2.4; this.add({ k: 'drop', x, y, z, vx: Math.cos(a) * (0.8 + (i % 4) * 0.5), vy: 1.5 + (i % 3), vz: Math.sin(a) * (0.8 + (i % 4) * 0.5), c, s: 0.06, t: 0 }); } }
  get window() { const h = this.room.hatch; const { w, d } = this.room; return h.middle ? { x: 0, z: 0 } : h.side ? { x: (h.side === -1 ? 1 : -1) * (w / 2 + 0.4), z: h.z } : { x: h.x, z: -d / 2 - 0.1 }; }

  // One plate, jelly, pot or cake, standing on (x, y, z), leaning by rx and rz.
  dish(it, i, x, y, z, rx, rz, parent = ID, s = 1, ry = 0) {
    const k = this.kit; const set = PLATES[this.plates]; const b = set.body[i % set.body.length]; const c = set.rim[i % set.rim.length]; const h = KINDS[it.k].h * s; const r = PR * s;
    if (it.k === 'pot') { k.put('can', parent, x, y + h * 0.42, z, r * 0.85, h * 0.8, r * 0.85, '#c25b34', rx, ry, rz); k.put('can', parent, x, y + h * 0.86, z, r * 0.92, h * 0.12, r * 0.92, '#d9764b', rx, ry, rz); k.put('can', parent, x, y + h * 0.4, z, r * 0.87, h * 0.12, r * 0.87, PAL.mustard, rx, ry, rz, 0); for (const q of [-1, 1]) k.put('ring', parent, x + q * r * 0.95, y + h * 0.55, z, 0.055 * s, 0.055 * s, 0.1 * s, INK, 0, 0, 0, 0.5); return; }
    k.put('plate', parent, x, y, z, r, 0.088 * s, r, b, rx, ry, rz); k.put('rim', parent, x, y, z, r, 0.088 * s, r, c, rx, ry, rz, 0);
    if (it.k === 'jelly') { const wob = Math.sin(this.t * 9 + i) * 0.05; if (it.squashed) k.put('ball', parent, x, y + 0.07, z, 0.2, 0.03, 0.2, PAL.red); else { k.put('jelly', parent, x, y + 0.05 * s, z, 0.16 * s, 0.125 * s, 0.16 * s, '#d8434a', rx + wob, ry, rz - wob * 0.7); k.put('ball', parent, x, y + 0.175 * s, z, 0.03 * s, 0.03 * s, 0.03 * s, PAL.mustard, 0, 0, 0, 0.6); } }
    if (it.k === 'cake') { if (it.squashed) { k.put('ball', parent, x, y + 0.06, z, 0.25, 0.045, 0.24, PAL.white); k.put('ball', parent, x + 0.05, y + 0.08, z + 0.05, 0.12, 0.03, 0.1, PAL.pink); } else { for (const [q, yy] of [[0.2, 0.09], [0.14, 0.19], [0.085, 0.285]]) { k.put('can', parent, x, y + yy * s, z, q * s, 0.1 * s, q * s, PAL.white, rx, ry, rz); k.put('can', parent, x, y + (yy - 0.035) * s, z, q * s * 1.05, 0.025 * s, q * s * 1.05, PAL.pink, rx, ry, rz, 0.4); } k.put('ball', parent, x, y + 0.37 * s, z, 0.035 * s, 0.045 * s, 0.035 * s, PAL.red, 0, 0, 0, 0.7); } }
  }

  // dt: seconds since the last picture. q: how far between the last two steps of the rules (0..1).
  draw(dt, q = 1) {
    const s = this.shift; const k = this.kit; const sh = this.shadow; const room = this.room; const L = this.L; this.t += dt; const t = this.t; shared.uBoil.value = Math.floor(t * 8) % 3; k.begin(); sh.begin();
    const dec = (v, r) => Math.max(0, v - dt * r); this.fright = dec(this.fright, 0.9); this.cheer = dec(this.cheer, 0.9); this.shake = dec(this.shake, 2.6); shared.uGloom.value = this.gloom; this.blink -= dt; if (this.blink < -0.12) this.blink = 1.6 + ((t * 7) % 3);
    const w = s.w; const wx = mix(w.px, w.x, q); const wz = mix(w.pz, w.z, q); const T = s.tower; const lx = mix(T.px, T.lx, q); const lz = mix(T.pz, T.lz, q); const bx = mix(T.pbx, T.bx, q); const bz = mix(T.pbz, T.bz, q); const fear = T.n > 2 ? clamp((T.danger - 0.3) / 0.6, 0, 1) : 0; if (!this.focus || !this.focus.full) this.focus = { x: wx, z: wz };
    const tilt = room.tilt ? s.tx : 0; this.roll = room.tilt ? -tilt * 0.022 : 0; if (this.ring) this.ring.rotation.z = -room.ring.speed * s.t; this.aim(dt);
    this.floorThings(s, t, q);
    // tables, chairs and the people on them
    for (const tb of s.tables) {
      const x = tb.x; const z = tb.z; sh.add(x + 0.1, z + 0.12, 0.92, 0.86, 0.28); k.put('can', ID, x, 0.38, z, 0.09, 0.72, 0.09, L.chair); k.put('can', ID, x, 0.04, z, 0.32, 0.07, 0.32, L.chair); k.put('cup', ID, x, 0.63, z, tb.r * 0.985, 0.26, tb.r * 0.985, L.cloth2); k.put('can', ID, x, 0.79, z, tb.r, 0.06, tb.r, L.cloth); k.put('can', ID, x, 0.822, z, tb.r * 0.62, 0.012, tb.r * 0.62, L.cloth2, 0, 0, 0, 0); k.put('can', ID, x, 0.827, z, tb.r * 0.55, 0.012, tb.r * 0.55, L.cloth, 0, 0, 0, 0);
      const near = s.table === tb && !s.over; tb.lift = (tb.lift || 0) + ((near ? 1 : 0) - (tb.lift || 0)) * Math.min(1, dt * 14); if (tb.lift > 0.02) { const p = 1 + Math.sin(t * 7) * 0.02; k.put('hoop', ID, x, 0.8, z, (tb.r + 0.1) * p, (tb.r + 0.1) * p, 1.2 * tb.lift, PAL.mustard, Math.PI / 2, 0, 0, 0.7); }
      let y = 0.83; tb.dishes.forEach((d, i) => { const o = Math.sin(i * 5.1 + tb.i) * 0.018; this.dish({ k: d }, i, x + o, y, z + Math.cos(i * 3.7) * 0.018, 0, 0); y += KINDS[d].h; }); if (!tb.dishes.length && !tb.cake) { k.put('cup', ID, x, 0.9, z, 0.05, 0.16, 0.05, PAL.teal); k.put('ball', ID, x, 1.02, z, 0.075, 0.07, 0.075, PAL.red); }
      for (const st of tb.seats) {
        const p = s.seatAt(st); const back = 0.3 * st.up; const cx = p.x + Math.cos(p.a) * back; const cz = p.z + Math.sin(p.a) * back; const ry = Math.atan2(-Math.cos(p.a), -Math.sin(p.a)); frame(F2, cx, 0, cz, ry); sh.add(cx + 0.06, cz + 0.06, 0.36, 0.33, 0.25);
        for (const a of [-1, 1]) for (const b of [-1, 1]) k.hose(F2, [a * 0.2, 0.42, b * 0.17], [a * 0.21, 0.2, b * 0.18], [a * 0.24, 0.0, b * 0.22], 0.028, L.chair); k.put('can', F2, 0, 0.44, 0, 0.27, 0.07, 0.26, L.chair); k.hose(F2, [-0.24, 0.45, -0.2], [0, 1.7, -0.36], [0.24, 0.45, -0.2], 0.032, L.chair);
        if (st.away) continue; const ang = turnTo(ry, Math.atan2(wx - cx, wz - cz)); const dist = Math.hypot(wx - cx, wz - cz); const mood = clamp(this.fright * (1.3 - dist / 14) + (dist < 2.2 ? fear * 0.9 : 0), 0, 1); st.m = mix(st.m || 0, mood, Math.min(1, dt * 12)); st.tu = mix(st.tu || 0, clamp(ang, -1.15, 1.15), Math.min(1, dt * 5));
        frame(F, cx, 0, cz, ry); if (st.up) inside(F, F2, 0, 0, 0); sitter(k, F, st.who, st.i * 2 + st.k, { t, up: st.up, mood: st.m, turn: st.tu, look: [clamp(ang - st.tu, -1, 1) * 0.8 + clamp(ang, -1, 1) * 0.3, clamp(0.15 + T.n * 0.03, 0, 0.9)], shut: ((t * 0.31 + st.i * 0.37 + st.k * 0.5) % 1) < 0.03 ? 1 : 0, cheer: Math.min(1, this.cheer) * (((st.i + st.k) % 3) ? 1 : 0.4) });
        if (st.up && !st.away) this.sign(cx, 2.1 + Math.sin(t * 16) * 0.05, cz);
      }
      if (tb.cake) for (const a of [-0.45, 0.45]) k.put('can', ID, x + a, 0.88, z + 0.2, 0.05, 0.1, 0.05, PAL.white);
    }
    for (const c of s.crew) this.crew(c, t, q, wx, wz, dt);
    for (const c of s.corks) if (c.state === 'warn' || (c.state === 'wait' && s.t > c.at - 3)) { const j = c.state === 'warn' ? Math.sin(t * 46) * 0.04 : 0; k.put('can', ID, c.x0 + 0.34 + j, 1.0, c.z0 + 0.28, 0.075, 0.32, 0.075, '#2f6b4c'); k.put('can', ID, c.x0 + 0.34 + j, 1.24, c.z0 + 0.28, 0.034, 0.2, 0.034, PAL.mustard); } else if (c.state === 'fly') { k.put('can', ID, c.x0 + Math.cos(c.a) * c.s, 1.9, c.z0 + Math.sin(c.a) * c.s, 0.07, 0.17, 0.07, '#c99a62', 0, 0, t * 20); sh.add(c.x0 + Math.cos(c.a) * c.s, c.z0 + Math.sin(c.a) * c.s, 0.12, 0.1, 0.4); }
    this.cook(t, fear);
    // the waiter and the tower
    const danger = T.danger; const speed = clamp(Math.hypot(w.vx - s.floorAt(w.x, w.z)[0], w.vz - s.floorAt(w.x, w.z)[1]) / RULES.speed, 0, 1); this.face = (this.face ?? 0) + turnTo(this.face ?? 0, Math.PI / 2 - w.face) * Math.min(1, dt * 16); const ry = this.face; const top = HAND + Math.abs(Math.cos(w.walked * 5.2)) * 0.03 * speed; const cr = Math.cos(ry); const sr = Math.sin(ry);
    const toC = this.cheer > 0.3 && !T.n ? Math.min(1, this.cheer) : 0; const front = clamp(turnTo(ry, 0), -1, 1);
    frame(F, wx, 0, wz, ry, 1.06); sh.add(wx + 0.08, wz + 0.08, 0.46, 0.4, 0.34); if (T.n) { const p = T.at(T.n - 1, lx, lz, bx, bz); sh.add(wx + p.x, wz + p.z, 0.32, 0.29, 0.2); }
    penguin(k, F, { walk: w.walked, speed, hold: T.n > 0, top: top / 1.06, danger: fear, lean: [lx * cr - lz * sr, lx * sr + lz * cr], look: T.n ? [clamp(front * 0.6 + (lx * cr) * 3, -1, 1), 0.7] : [front * 0.7, 0.1], hat: this.hat, t, cheer: toC, stun: Math.max(0, w.stun) * 1.6, blink: this.blink < 0 ? 1 : 0 });
    if (T.n) {
      k.put('can', ID, wx, top + 0.01, wz, 0.33, 0.035, 0.33, '#c9c3b8', lz * 0.35, 0, -lx * 0.35); let prev = null; const n = T.n; const hop = this.fx.filter((o) => o.k === 'hop'); const tl = clamp(1, 0, 1);
      for (let i = 0; i < n; i++) { const p = T.at(i, lx, lz, bx, bz); const p2 = T.at(i + 1 < n ? i + 1 : i, lx, lz, bx, bz); const hgt = KINDS[T.items[i].k].h; let dx = i + 1 < n ? (p2.x - T.items[i + 1].ox - (p.x - T.items[i].ox)) / hgt : prev ? prev[0] : 0; let dz = i + 1 < n ? (p2.z - T.items[i + 1].oz - (p.z - T.items[i].oz)) / hgt : prev ? prev[1] : 0; prev = [dx, dz]; const ho = hop.find((o) => o.i === i); const x = wx + p.x; const y = top + 0.03 + p.y; const z = wz + p.z; if (ho) { const u = clamp(ho.t / 0.15, 0, 1); this.dish(T.items[i], i, mix(ho.x, x, u), mix(ho.y, y, u) + Math.sin(u * Math.PI) * 0.7, mix(ho.z, z, u), u * TAU * 0, 0, ID); } else this.dish(T.items[i], i, x, y, z, clamp(dz, -0.6, 0.6) * tl, -clamp(dx, -0.6, 0.6) * tl); }
      // the ring round his feet: the dot is where the top of the tower stands, the rim is where it starts to slide
      if (n >= 4) { const R = 0.72; const v = clamp(danger, 0, 1.25); const hot = v > 0.72 ? PAL.red : v > 0.45 ? PAL.mustard : PAL.cream; k.put('hoop', ID, wx, 0.03, wz, R, R, 0.5, hot, Math.PI / 2, 0, 0, 0.7); const a = Math.atan2(lz + bz * 0.5, lx + bx * 0.5); k.put('ball', ID, wx + Math.cos(a) * R * v, 0.05, wz + Math.sin(a) * R * v, 0.1, 0.04, 0.1, hot, 0, 0, 0, 1.2); }
    }
    this.tag = [wx + (T.n ? T.at(T.n - 1, lx, lz, bx, bz).x : 0), top + T.height + 0.32, wz + (T.n ? T.at(T.n - 1, lx, lz, bx, bz).z : 0)];
    this.effects(dt, wx, wz, top); k.end(); sh.end(); this.r.render(this.s, this.cam);
  }
  sign(x, y, z) { this.kit.put('soft', ID, x, y + 0.13, z, 0.1, 0.34, 0.08, PAL.red); this.kit.put('ball', ID, x, y - 0.14, z, 0.065, 0.065, 0.05, PAL.red); }

  floorThings(s, t, q) {
    const k = this.kit; const sh = this.shadow; for (const p of s.puddles) { const c = p.c === 'berry' ? '#e58aa0' : '#fffaf0'; for (const [a, b, r] of [[0, 0, 1], [0.55, 0.3, 0.55], [-0.6, 0.25, 0.5], [0.1, -0.5, 0.5]]) sh.add(p.x + a * p.r, p.z + b * p.r, p.r * r * 1.02 + 0.03, (p.r * r + 0.03) * 0.86, 1, 0.014, INK); for (const [a, b, r] of [[0, 0, 1], [0.55, 0.3, 0.55], [-0.6, 0.25, 0.5], [0.1, -0.5, 0.5]]) sh.add(p.x + a * p.r, p.z + b * p.r, p.r * r, p.r * r * 0.84, 1, 0.02, c); }
    for (const c of s.corks) if (c.state === 'warn') for (let d = 0.95, i = 0; d < 15; d += 0.5, i++) { const x = c.x0 + Math.cos(c.a) * d; const z = c.z0 + Math.sin(c.a) * d; if (Math.abs(x) < this.room.w / 2 && Math.abs(z) < this.room.d / 2) sh.add(x, z, 0.1, 0.09, 0.9, 0.03, (Math.floor(t * 8) + i) % 3 ? PAL.red : PAL.cream); }
    if (s.tower.n && !s.over) { const h = this.window; const m = this.room.hatch; const y = 2.62 + Math.abs(Math.sin(t * 5)) * 0.16; const z = m.middle ? 0 : h.z + 0.4; const x = h.x; const yy = m.middle ? y + 0.1 : y + 0.35; k.put('cone', ID, x, yy, z, 0.26, 0.34, 0.12, PAL.mustard, Math.PI); k.put('box', ID, x, yy + 0.3, z, 0.2, 0.32, 0.14, PAL.mustard); }
    // lamps hang over the ship and say which way it goes
    if (this.room.tilt) for (const x of [-6, 0, 6]) { const a = s.tx * 0.32; const y0 = 4.2; const l = 1.0; const z = -4.7; const X = x + Math.sin(a) * l; const Y = y0 - Math.cos(a) * l; k.hose(ID, [x, y0, z], [mix(x, X, 0.5), mix(y0, Y, 0.5), z], [X, Y, z], 0.015, INK); k.put('bell', ID, X, Y - 0.2, z, 0.27, 0.3, 0.27, PAL.red, 0, 0, a); k.put('ball', ID, X, Y - 0.22, z, 0.12, 0.12, 0.12, '#fde6a0', 0, 0, 0, 0.6); }
  }
  cook(t, fear) { // the cook in the hatch
    const h = this.window; const m = this.room.hatch; const T = this.shift.tower; const w = this.shift.w; const z = m.middle ? 0 : h.z - (m.side ? 0 : 0.42); const x = m.side ? h.x + (m.side === -1 ? 0.4 : -0.4) : h.x; const base = m.side ? Math.PI / 2 * (m.side === -1 ? -1 : 1) : 0; const to = Math.atan2(w.x - x, w.z - z); const ry = m.middle ? to : base + clamp(turnTo(base, to), -0.8, 0.8); frame(F, x, m.middle ? 0.35 : 0.3, z, ry, 1.05); const k = this.kit; const up = Math.min(1, this.cheer); const y = 0.55 + Math.abs(Math.sin(t * 9)) * 0.06 * up;
    k.put('ball', F, 0, y + 0.1, 0, 0.36, 0.42, 0.3, PAL.white); for (const b of [0, 0.15]) for (const q of [-1, 1]) k.put('ball', F, q * 0.09, y + 0.12 + b, 0.28 - b * 0.15, 0.025, 0.025, 0.02, INK, 0, 0, 0, 0); inside(F2, F, 0, y + 0.72, 0.03, 0, 0, 0, 1.05); head(k, F2, 'bear', { look: [0, 0.1], mood: clamp(fear + this.fright * 0.8, 0, 1), shut: 0, cheer: up, t }); const hat = new THREE.Matrix4(); inside(hat, F2, 0, 0.24, 0); HATS.toque.draw(k, hat, t);
    k.hose(F2, [-0.14, -0.13, 0.33], [-0.05, -0.17, 0.42], [0, -0.12, 0.38], 0.03, INK, 0.035); k.hose(F2, [0.14, -0.13, 0.33], [0.05, -0.17, 0.42], [0, -0.12, 0.38], 0.03, INK, 0.035); for (const q of [-1, 1]) { const wave = T.n > 0 ? Math.sin(t * 7 + q) * 0.1 : 0; const p = [q * (0.52 + wave * 0.4), y + 0.22 + (T.n ? 0.12 : 0) + up * 0.7, 0.3 - up * 0.2]; k.hose(F, [q * 0.3, y + 0.33, 0.02], [q * 0.56, y + 0.2 + up * 0.2, 0.1], p, 0.055, PAL.white); glove(k, F, p, 0.095, T.n || up > 0.3 ? 1 : 0); }
  }
  crew(c, t, q, wx, wz, dt) {
    if (!c.on) return; const k = this.kit; const sh = this.shadow; const x = mix(c.px ?? c.x, c.x, q); const z = mix(c.pz ?? c.z, c.z, q); c.walked = (c.walked || 0) + Math.hypot(c.vx, c.vz) * dt; if (Math.hypot(c.vx, c.vz) > 0.1) { const to = Math.atan2(c.vx, c.vz); c.ry = (c.ry ?? to) + turnTo(c.ry ?? to, to) * Math.min(1, dt * 9); } const ry = c.ry ?? 0; c.fright = Math.max(0, (c.fright || 0) - dt * 1.2); const ang = turnTo(ry, Math.atan2(wx - x, wz - z)); const near = Math.hypot(wx - x, wz - z) < 4; const turn = near ? clamp(ang, -0.8, 0.8) : 0; const mood = clamp(c.fright * 1.4 + this.fright * 0.5, 0, 1); const go = c.stun > 0 ? 0 : 1; const s = { t, walk: c.walked, turn, look: [near ? clamp(ang, -1, 1) * 0.7 : 0, 0.1], mood, cheer: 0 };
    if (c.kind === 'trolley') { sh.add(x, z, 0.6, 0.42, 0.3); const roll = c.vx * 0.02; frame(F, x, 0, z, 0, 1, 0, -roll); for (const y of [0.3, 0.74]) k.put('soft', F, 0, y, 0, 0.98, 0.07, 0.62, PAL.mustard); for (const a of [-1, 1]) for (const b of [-1, 1]) { k.put('can', F, a * 0.44, 0.5, b * 0.26, 0.025, 0.72, 0.025, PAL.mustard, 0, 0, 0, 0.8); k.put('can', F, a * 0.42, 0.09, b * 0.27, 0.09, 0.05, 0.09, INK, Math.PI / 2, c.x * 9); } k.hose(F, [0.46, 0.76, -0.24], [0.68, 1.05, 0], [0.46, 0.76, 0.24], 0.025, PAL.mustard); this.dish({ k: 'cake' }, 0, -0.2, 0.78, 0, 0, 0, F, 1.1); k.put('dome', F, 0.24, 0.78, 0.02, 0.2, 0.19, 0.2, '#c9c3b8'); k.put('ball', F, 0.24, 0.99, 0.02, 0.035, 0.035, 0.035, PAL.mustard); if (this.shift.t < 6) this.arrow(x, z, c.vx); return; }
    if (c.kind === 'dog') { sh.add(x, z, 0.26, 0.4, 0.28); frame(F, x, 0, z, ry, 1.05); dog(k, F, { ...s, speed: go }); return; }
    if (c.kind === 'dancers') { const a = t * 1.9; sh.add(x, z, 0.62, 0.55, 0.28); for (const p of [0, 1]) { const b = a + p * Math.PI; frame(F, x + Math.sin(b) * -0.3, 0, z + Math.cos(b) * -0.3, b, 0.98); walker(k, F, p ? 'cat' : 'croc', c.i + p * 3, { ...s, walk: t * 0.9, speed: go * 0.6, turn: 0, look: [0, 0], arms: 'hold', dress: !!p, coat: p ? PAL.red : '#3b3038', shut: mood > 0.3 ? 0 : p }); } return; }
    if (c.kind === 'conga') { const all = [{ x, z }, ...c.tail.map((o) => ({ x: mix(o.px ?? o.x, o.x, q), z: mix(o.pz ?? o.z, o.z, q) }))]; const who = ['duck', 'pig', 'rabbit', 'croc', 'cat', 'bear', 'mouse']; c.rys = c.rys || []; all.forEach((o, i) => { const to = i ? Math.atan2(all[i - 1].x - o.x, all[i - 1].z - o.z) : ry; const r = c.rys[i] = (c.rys[i] ?? to) + turnTo(c.rys[i] ?? to, to) * Math.min(1, dt * 9); const beat = Math.sin(t * 6.4); sh.add(o.x, o.z, 0.36, 0.32, 0.28); frame(F, o.x, 0, o.z, r, 0.98); walker(k, F, who[i % 7], c.i + i, { ...s, turn: i ? Math.sin(t * 3.2 + i) * 0.3 : turn, look: i ? [0, 0] : s.look, walk: c.walked + i * 0.4, speed: go, arms: i ? 'hips' : 'swing', kick: go ? (Math.sin(t * 3.2) > 0.6 ? beat : 0) : 0, sway: Math.sin(t * 6.4) * 0.1, hat: this.room.eve && i % 2 === 0 ? 'party' : undefined, coat: coat(i) }); }); return; }
    const kid = c.kind === 'kid'; const who = c.kind === 'skater' ? 'duck' : kid ? 'mouse' : c.who; const size = kid ? 0.72 : 1; sh.add(x, z, 0.38 * size, 0.33 * size, 0.28); frame(F, x, 0, z, ry, size); walker(k, F, who, kid ? 2 : c.kind === 'skater' ? 4 : c.seat.i * 2 + c.seat.k, { ...s, speed: go * (c.kind === 'skater' ? 0.55 : kid ? 1 : 0.8), walk: c.walked * (c.kind === 'skater' ? 0.45 : 1), skates: c.kind === 'skater', apron: c.kind === 'skater', arms: c.kind === 'skater' ? 'tray' : 'swing', leanF: c.kind === 'skater' ? 0.14 : 0, coat: c.kind === 'skater' ? PAL.teal : kid ? PAL.red : undefined, hat: kid ? 'prop' : undefined, cheer: kid ? 0.7 : 0 }); if (kid) { k.hose(F, [0.45, 0.95, 0.1], [0.5, 1.6, -0.1], [0.55, 2.0, -0.35], 0.008, INK); k.put('ball', F, 0.55, 2.3, -0.38, 0.26, 0.31, 0.26, c.i % 2 ? PAL.mustard : PAL.red); }
  }
  arrow() {}

  effects(dt, wx, wz, top) {
    const k = this.kit; const sh = this.shadow; const keep = [];
    for (const o of this.fx) {
      if (o.late > 0) { o.late -= dt; keep.push(o); this.dish(o.it, o.a, o.x, o.y, o.z, 0, 0); continue; } o.t += dt;
      if (o.k === 'hop') { if (o.t < 0.15) keep.push(o); continue; }
      if (o.k === 'fly') { if (o.t < 0) { this.dish(o.it, o.i, wx, top + 0.03 + o.i * 0.075 - 0 * o.t, wz, 0, 0); keep.push(o); continue; } const u = Math.min(1, o.t / 0.34); this.dish(o.it, o.i, mix(o.x, o.tx, u), mix(o.y, o.ty, u) + Math.sin(u * Math.PI) * 0.9, mix(o.z, o.tz, u), -u * TAU, 0); if (u < 1) keep.push(o); else this.onCoin(o.i); continue; }
      if (o.k === 'fall') { o.vy -= 12.5 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const a = o.t * o.spin; if (o.y > 0.04) { this.dish(o.it, o.a, o.x, o.y, o.z, a, a * 0.7); sh.add(o.x, o.z, 0.24, 0.2, 0.18); keep.push(o); } else { this.onSmash(o.it.k); const set = PLATES[this.plates]; const c = o.it.k === 'pot' ? '#c25b34' : set.body[o.a % set.body.length]; for (let i = 0; i < (o.it.k === 'pot' ? 3 : 5); i++) { const b = i * 1.257 + o.a; const v = 0.9 + ((i * 7 + o.a) % 5) * 0.35; this.add({ k: 'shard', x: o.x, y: 0.06, z: o.z, vx: Math.cos(b) * v + o.vx * 0.3, vz: Math.sin(b) * v + o.vz * 0.3, vy: 1.4 + (i % 3) * 0.7, c, s: 0.075 + (i % 3) * 0.028, a: b, t: 0, spin: 8 + i }); } if (o.it.k === 'jelly') this.splat(o.x, 0.1, o.z, '#d8434a', 9); if (o.it.k === 'cake') this.splat(o.x, 0.1, o.z, PAL.white, 14); } continue; }
      if (o.k === 'shard') { if (!o.lie) { o.vy -= 12 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.y < 0.03) { o.y = 0.03; if (o.vy < -1.2) { o.vy *= -0.35; o.vx *= 0.5; o.vz *= 0.5; } else o.lie = 1; } } const s = o.s * clamp((7 - o.t) * 2, 0, 1); k.put('shard', ID, o.x, o.y, o.z, s, s * 0.8, s, o.c, o.lie ? 0 : o.t * o.spin, o.a, 0, 0.8); if (o.t < 7) keep.push(o); continue; }
      if (o.k === 'drop') { if (!o.lie) { o.vy -= 10 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.y < 0.02) o.lie = o.t; } if (o.lie) { sh.add(o.x, o.z, o.s * 1.6, o.s * 1.3, clamp((o.lie + 3 - o.t) * 2, 0, 1), 0.02, o.c); if (o.t < o.lie + 3) keep.push(o); } else { k.put('ball', ID, o.x, o.y, o.z, o.s, o.s, o.s, o.c, 0, 0, 0, 0.8); keep.push(o); } continue; }
      if (o.k === 'star') { const u = o.t / 0.45; if (u < 1) { const s = 0.09 * (1 - u); k.put('shard', ID, o.x + o.vx * o.t, o.y + o.vy * o.t, o.z + o.vz * o.t, s, s, s, PAL.mustard, 0.6, o.a + o.t * 9, 0, 0.9); keep.push(o); } continue; }
      if (o.k === 'confetti') { o.y = Math.max(0.02, o.y - dt * 1.5); const f = o.y > 0.03; k.put('box', ID, o.x + (f ? Math.sin(o.t * 2 + o.a) * 0.3 : Math.sin(o.a) * 0.3), o.y, o.z, 0.1, 0.012, 0.07, o.c, f ? o.t * 4 + o.a : 0, o.a, 0, 0); if (o.t < 12) keep.push(o); }
    }
    this.fx = keep;
  }
}
