// A waiter made of rules, for the tests: it plans a round, walks it, and keeps the tower up with late, imperfect hands.
import { RULES } from './logic.js';
import { TOWER } from './tower.js';
const CELL = 0.25;

export class Bot {
  // goal: plates to carry home at a time. delay: how late it sees the tower, in seconds. calm: how gently it walks (1 = no care at all).
  constructor(shift, { goal = 14, delay = 0.16, care = 1, shake = 0, balance = true } = {}) { this.s = shift; this.goal = goal; this.delay = delay; this.care = care; this.balance = balance; this.shake = shake; this.seen = []; this.path = []; this.planT = 0; this.target = null; this.a = { x: 0, z: 0 }; this.n = 0; }

  solids() { return this.s.solids(); }
  // The way around the furniture: A* on a grid, asked again a few times a second.
  route(tx, tz, stop) {
    const { room, w } = this.s; const nx = Math.round(room.w / CELL); const nz = Math.round(room.d / CELL); const cell = (x, z) => [Math.max(0, Math.min(nx - 1, Math.floor((x + room.w / 2) / CELL))), Math.max(0, Math.min(nz - 1, Math.floor((z + room.d / 2) / CELL)))]; const cost = new Float32Array(nx * nz).fill(1);
    const mark = (x, z, r, c) => { const [a0, b0] = cell(x - r, z - r); const [a1, b1] = cell(x + r, z + r); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const px = (a + 0.5) * CELL - room.w / 2; const pz = (b + 0.5) * CELL - room.d / 2; if (Math.hypot(px - x, pz - z) < r) cost[b * nx + a] = Math.max(cost[b * nx + a], c); } };
    for (const p of this.s.puddles) mark(p.x, p.z, p.r + 0.1, 5);
    for (const o of this.solids()) { if (!o.still) { for (const q of [0, 0.35, 0.7, 1.05]) mark(o.x + o.vx * q, o.z + o.vz * q, o.r + RULES.r + 0.25, 9 - q * 5); } else { mark(o.x, o.z, o.r + RULES.r + 0.3, 3); mark(o.x, o.z, o.r + RULES.r - 0.02, 400); } }
    for (const c of this.s.corks) if (c.state === 'warn') for (let q = 0.8; q < 14; q += 0.4) mark(c.x0 + Math.cos(c.a) * q, c.z0 + Math.sin(c.a) * q, 0.7, 8);
    const [sx, sz] = cell(w.x, w.z); const start = sz * nx + sx; const g = new Float32Array(nx * nz).fill(1e9); const from = new Int32Array(nx * nz).fill(-1); g[start] = 0; const heap = [[0, start]]; let end = -1; const h = (i) => Math.max(0, Math.hypot(((i % nx) + 0.5) * CELL - room.w / 2 - tx, (Math.floor(i / nx) + 0.5) * CELL - room.d / 2 - tz) - stop) / CELL;
    const push = (e) => { let i = heap.length; heap.push(e); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; }; const pop = () => { const top = heap[0]; const e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
    while (heap.length) { const [, i] = pop(); if (h(i) <= 0) { end = i; break; } const x = i % nx; const z = (i - x) / nx; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const a = x + dx; const b = z + dz; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const j = b * nx + a; const c = g[i] + cost[j] * (dx && dz ? 1.414 : 1); if (c < g[j]) { g[j] = c; from[j] = i; push([c + h(j), j]); } } }
    const path = []; for (let i = end; i >= 0; i = from[i]) path.push([((i % nx) + 0.5) * CELL - room.w / 2, (Math.floor(i / nx) + 0.5) * CELL - room.d / 2]); return path.reverse();
  }

  choose() {
    const s = this.s; const { w, tower, hatch } = s; const home = { x: hatch.x, z: hatch.z, stop: hatch.reach - 0.15, home: true }; const dist = (t) => Math.hypot(t.x - w.x, t.z - w.z); const back = Math.hypot(hatch.x - w.x, hatch.z - w.z) / 2.2 + 1.8;
    if (tower.n && (tower.n >= this.goal || s.left < back + 1)) return home;
    let best = null; let bs = -1e9; for (const t of s.tables) { if (!t.dishes.length) continue; const m = Math.min(t.dishes.length, this.goal - tower.n) * 1.5 - dist(t) * 0.55 - (t === this.last ? -0.8 : 0); const trip = (dist(t) + Math.hypot(t.x - hatch.x, t.z - hatch.z)) / 2.4 + 2; if (trip > s.left) continue; if (m > bs) { bs = m; best = t; } }
    if (best) { this.last = best; return { table: best, get x() { return best.x; }, get z() { return best.z; }, stop: best.r + RULES.r + 0.45 }; } return tower.n ? home : null;
  }

  step() {
    const s = this.s; const { w, tower } = s; this.n++; this.planT -= RULES.step;
    this.seen.push([tower.lx, tower.lz, tower.vx, tower.vz]); const late = Math.round(this.delay / RULES.step); const see = this.seen[Math.max(0, this.seen.length - 1 - late)]; if (this.seen.length > 60) this.seen.shift();
    if (this.planT <= 0) { this.planT = 0.3; this.target = this.choose(); this.path = this.target ? this.route(this.target.x, this.target.z, this.target.stop) : []; }
    const near = this.target && this.target.table ? s.table : null; s.grab = !!near && tower.n < this.goal && (near === this.target.table || near.dishes.length > 0) && (!this.balance || tower.danger < 0.55);
    // where the feet would like to go
    let gx = 0; let gz = 0; const top = s.top * (this.balance ? Math.max(0.42, 1 - tower.size * 0.022 * this.care) : 1);
    if (this.path.length > 1 && !(s.grab && this.balance)) { let k = 1; while (k < this.path.length - 1 && Math.hypot(this.path[k][0] - w.x, this.path[k][1] - w.z) < 0.55) k++; const p = this.path[k]; const dx = p[0] - w.x; const dz = p[1] - w.z; const d = Math.hypot(dx, dz) || 1; let rest = 0; for (let i = k; i < this.path.length - 1; i++) rest += CELL; const v = Math.min(top, (this.target.home ? 99 : 0.6 + (d + rest) * 1.9)); gx = (dx / d) * v; gz = (dz / d) * v; }
    if (!this.balance || tower.size < 4) { s.walk(gx, gz); return; }
    // above the steady height nothing rights itself: to walk one way, first let the top lean that way, then walk under it
    if (tower.size > TOWER.steady) { this.still = Math.hypot(w.vx, w.vz) < 0.12 && Math.hypot(gx, gz) > 0.2 ? (this.still || 0) + 1 : 0; if (this.still > 24) { this.kick = 80; this.still = 0; } if (this.kick > 0) { this.kick--; const g = Math.hypot(gx, gz) || 1; s.walk((gx / g) * 0.8, (gz / g) * 0.8); return; } const f = [0.06, 0.09, 40, 22, 1.3, 0.05]; const g = Math.hypot(gx, gz) || 1; const v = Math.min(g, f[4]); this.hx = (this.hx || 0) + ((gx / g) * v - (this.hx || 0)) * f[5]; this.hz = (this.hz || 0) + ((gz / g) * v - (this.hz || 0)) * f[5]; const lead = (q) => Math.max(-f[1], Math.min(f[1], q * f[0])); const push = (i, go, now) => Math.max(-14, Math.min(14, f[2] * (see[i] - lead(go - now)) + f[3] * see[i + 2])); s.walk(w.vx + push(0, this.hx, w.vx) / 9, w.vz + push(1, this.hz, w.vz) / 9); return; }
    // the broom on the palm: walk gently, and when the top gets away, step under it
    const wob = this.shake ? Math.sin(this.n * 0.11) * this.shake * 0.04 : 0; const c = 0.07 + 0.11 * Math.min(1, tower.size / 20); const soft = 9 / (1 + tower.size * 0.06 * this.care);
    const l = Math.hypot(see[0], see[1]) || 1; const over = Math.max(0, l - 0.07) / l; if (tower.danger > 0.5) this.fix = true; else if (tower.danger < 0.22) this.fix = false; if (this.fix && l > 0.02) { gx = (see[0] / l) * 2.2 + (tower.danger < 0.4 ? gx * 0.4 : 0); gz = (see[1] / l) * 2.2 + (tower.danger < 0.4 ? gz * 0.4 : 0); } let ax = (gx - w.vx) * 5; let az = (gz - w.vz) * 5; const m = Math.hypot(ax, az); if (m > soft) { ax *= soft / m; az *= soft / m; }
    const p = 5.5; const d = 1.6; ax += ((see[0] * over + wob) * p + see[2] * d) / c; az += ((see[1] * over + wob) * p + see[3] * d) / c; const a = Math.hypot(ax, az); if (a > 14) { ax *= 14 / a; az *= 14 / a; }
    s.walk(w.vx + ax / 9, w.vz + az / 9);
  }
}
export function play(Shift, room, how = {}) { const s = new Shift(room); const b = new Bot(s, how); while (!s.over) { b.step(); s.step(); } return s; }
