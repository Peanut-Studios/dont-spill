// One shift: sixty seconds in one restaurant. Pure rules: no DOM, no clock of its own, no luck. main.js steps it, scene.js draws it.
import { Tower, KINDS } from './tower.js';
import { LETTER } from './rooms.js';

export const RULES = { time: 60, step: 1 / 60, r: 0.34, speed: 5, push: 17, reach: 0.95, grab: 0.17, rise: 1.3, warn: 1.4 };
const TAU = Math.PI * 2; const rad = (d) => (d * Math.PI) / 180;
export const SEAT = 0.98; // how far a chair stands from the middle of its table

// A route: corners with rounded ends, asked for by distance.
export class Path {
  constructor(points, loop) { this.p = points; this.loop = !!loop; this.l = [0]; const n = points.length + (loop ? 0 : -1); for (let i = 0; i < n; i++) { const a = points[i]; const b = points[(i + 1) % points.length]; this.l.push(this.l[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } this.length = this.l[n]; }
  raw(s) { if (this.loop) s = ((s % this.length) + this.length) % this.length; else s = Math.max(0, Math.min(this.length, s)); let i = 1; while (i < this.l.length - 1 && this.l[i] < s) i++; const a = this.p[i - 1]; const b = this.p[i % this.p.length]; const q = (s - this.l[i - 1]) / (this.l[i] - this.l[i - 1] || 1); return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; }
  at(s) { let x = 0; let z = 0; for (let k = -2; k <= 2; k++) { const p = this.raw(s + k * 0.22); x += p[0] / 5; z += p[1] / 5; } return [x, z]; } // corners are cut a little
}

export class Shift {
  constructor(room) {
    this.room = room; this.t = 0; this.over = false; this.events = []; this.log = {}; this.money = 0; this.towers = []; this.broken = 0; this.best = 0; this.bumps = 0; this.taken = 0; this.began = false; this.squashed = 0; this.saves = 0; this.close = false;
    this.tower = new Tower(); const { w, d, hatch } = room;
    this.hatch = hatch.middle ? { x: 0, z: 0, r: 1.12, reach: 2.05 } : hatch.side ? { x: -w / 2, z: hatch.z, reach: 1.5 } : { x: hatch.x, z: -d / 2, reach: 1.5 };
    const door = hatch.middle ? [0, 2.0] : hatch.side ? [-w / 2 + 1, hatch.z] : [hatch.x, -d / 2 + 1];
    this.w = { x: door[0], z: door[1], vx: 0, vz: 0, px: door[0], pz: door[1], face: Math.PI / 2, stun: 0, walked: 0, idle: 0 }; this.want = { x: 0, z: 0 }; this.grab = false; this.grabT = 0;
    this.tables = room.tables.map((t, i) => {
      const food = t.food.split(' ').map((s) => { const [at, what] = s.split(':'); return { at: Number(at), items: [...what].map((c) => LETTER[c]) }; });
      const tb = { i, x: t.x, z: t.z, r: t.r, ring: !!t.ring, cake: !!t.cake, food, dishes: [], seats: t.seats.map(([deg, who], k) => ({ a: rad(deg), who, k, i, up: 0, away: false })) };
      if (tb.ring) { tb.dist = Math.hypot(t.x, t.z); tb.a0 = Math.atan2(t.z, t.x); } return tb;
    });
    this.crew = room.crew.map((c, i) => {
      if (c.kind === 'trolley') return { ...c, i, r: 0.5, x: c.x, z: c.z, home: c.x, stun: 0, vx: 0, vz: 0, on: true, hits: 0 };
      if (c.kind === 'guest') { const tb = this.tables[c.seat[0]]; const seat = tb.seats[c.seat[1]]; const p = this.seatAt(seat); const path = new Path([[p.x, p.z], ...c.path]); return { ...c, i, who: seat.who, seat, path, s: 0, r: 0.33, x: p.x, z: p.z, vx: 0, vz: 0, stun: 0, on: false, phase: 'sit', hits: 0 }; }
      const path = new Path(c.path, c.loop); const [x, z] = path.at(0); const r = { skater: 0.33, kid: 0.27, dog: 0.3, conga: 0.33, dancers: 0.55 }[c.kind]; return { ...c, i, path, s: 0, r, x, z, vx: 0, vz: 0, stun: 0, on: true, hits: 0, tail: [] };
    });
    this.corks = (room.corks || []).map(([at, table, deg]) => ({ at, table, a: rad(deg), state: 'wait', s: 0 }));
    this.puddles = room.puddles || []; this.tx = this.tz = 0; this.place(0);
  }

  say(t, more) { this.log[t] = (this.log[t] || 0) + 1; this.events.push({ t, ...more }); }
  drain() { const e = this.events; this.events = []; return e; }
  seatAt(s) { const t = this.tables[s.i]; const a = s.a + (t.ring ? t.turn || 0 : 0); return { x: t.x + Math.cos(a) * SEAT, z: t.z + Math.sin(a) * SEAT, a }; }

  // Puts everything that moves by the clock where it is at time t.
  place(dt) {
    const { ring, tilt } = this.room;
    if (ring) for (const t of this.tables) if (t.ring) { t.turn = ring.speed * this.t; const a = t.a0 + t.turn; t.x = Math.cos(a) * t.dist; t.z = Math.sin(a) * t.dist; }
    // the ship leans slowly from side to side, and says so early: the lamps swing first
    this.tx = tilt ? tilt.size * Math.sin((this.t / tilt.every) * TAU) * Math.min(1, this.t / 6) : 0; this.tz = 0;
    for (const c of this.crew) {
      c.px = c.x; c.pz = c.z; if (c.stun > 0) { c.stun -= dt; c.vx = c.vz = 0; if (c.kind !== 'trolley') continue; }
      if (c.kind === 'trolley') { const to = c.home + c.reach * Math.sin(((this.t - 1.6) / tilt.every) * TAU) * Math.min(1, this.t / 6); c.vx = c.stun > 0 ? 0 : Math.max(-3.4, Math.min(3.4, (to - c.x) * 3)); c.x += c.vx * dt; continue; }
      if (c.kind === 'guest') {
        if (c.phase === 'sit' && this.t >= c.at - RULES.rise) { c.phase = 'rise'; this.say('rise', { who: c }); }
        if (c.phase === 'rise') { c.seat.up = Math.min(1, (this.t - c.at + RULES.rise) / RULES.rise); if (this.t >= c.at) { c.phase = 'go'; c.on = true; c.seat.away = true; } }
        if (c.phase === 'go') { c.s += c.speed * dt; if (c.s >= c.path.length) { c.phase = 'out'; c.on = false; c.back = this.t + c.gone; } }
        else if (c.phase === 'out' && this.t >= c.back) { c.phase = 'home'; c.on = true; }
        else if (c.phase === 'home') { c.s -= c.speed * dt; if (c.s <= 0) { c.phase = 'done'; c.on = false; c.seat.away = false; c.seat.up = 0; } }
      } else c.s += c.speed * dt;
      const [x, z] = c.path.at(c.s); if (dt) { c.vx = (x - c.x) / dt; c.vz = (z - c.z) / dt; } c.x = x; c.z = z;
      if (c.kind === 'conga') for (let k = 1; k < c.n; k++) { const [a, b] = c.path.at(c.s - k * 0.8); const o = c.tail[k - 1] || (c.tail[k - 1] = { x: a, z: b }); o.px = o.x; o.pz = o.z; o.x = a; o.z = b; }
    }
  }

  // Everything round that is in the way: { x, z, r, vx, vz, who }.
  solids() {
    const out = []; const { ring } = this.room; if (this.hatch.r) out.push({ x: 0, z: 0, r: this.hatch.r, still: true });
    for (const t of this.tables) { const rv = t.ring ? ring.speed : 0; out.push({ x: t.x, z: t.z, r: t.r, vx: -t.z * rv, vz: t.x * rv, still: true, table: t }); for (const s of t.seats) { const p = this.seatAt(s); out.push({ x: p.x, z: p.z, r: s.away ? 0.24 : 0.33, vx: -p.z * rv, vz: p.x * rv, still: true, seat: s }); } }
    for (const c of this.crew) if (c.on) { out.push({ x: c.x, z: c.z, r: c.r, vx: c.vx, vz: c.vz, who: c }); for (const o of c.tail || []) out.push({ x: o.x, z: o.z, r: c.r, vx: c.vx, vz: c.vz, who: c }); }
    return out;
  }

  // How the hand wants to go: metres a second. Anything faster than the feet can go is cut.
  walk(vx, vz) { const v = Math.hypot(vx, vz); const top = this.top; const q = v > top ? top / v : 1; this.want.x = vx * q; this.want.z = vz * q; }
  get top() { return RULES.speed * Math.max(0.55, 1 - this.tower.weight * 0.09); }
  get left() { return Math.max(0, RULES.time - this.t); }
  get table() { let best = null; let bd = RULES.reach; for (const t of this.tables) { if (!t.dishes.length) continue; const d = Math.hypot(this.w.x - t.x, this.w.z - t.z) - t.r - RULES.r; if (d < bd) { bd = d; best = t; } } return best; }
  floorAt(x, z) { const g = this.room.ring; if (!g) return [0, 0]; const d = Math.hypot(x, z); return d > g.r0 && d < g.r1 ? [-z * g.speed, x * g.speed] : [0, 0]; }

  step() {
    if (this.over) return; const dt = RULES.step; const { w, tower } = this; if (this.began) this.t += dt; // the clock starts with the first plate
    w.px = w.x; w.pz = w.z; this.place(dt);
    for (const tb of this.tables) for (const f of tb.food) if (!f.done && this.t >= f.at) { f.done = true; tb.dishes.push(...f.items); if (f.at > 0) this.say('served', { table: tb, n: f.items.length }); }
    // feet
    const [fx, fz] = this.floorAt(w.x, w.z); const slick = this.puddles.find((p) => Math.hypot(p.x - w.x, p.z - w.z) < p.r); if (slick && !this.slick && Math.hypot(w.vx, w.vz) > 1.5) this.say('slide', { x: w.x, z: w.z }); this.slick = slick || null;
    const ox = w.vx; const oz = w.vz; const grip = slick ? 0.9 : 9; let ax = (this.want.x + fx - w.vx) * grip; let az = (this.want.z + fz - w.vz) * grip; const a = Math.hypot(ax, az); if (a > RULES.push) { ax *= RULES.push / a; az *= RULES.push / a; }
    w.vx += ax * dt; w.vz += az * dt; w.x += w.vx * dt; w.z += w.vz * dt;
    // walls and people
    const { w: W, d: D } = this.room; let stuck = false; const lim = (p, v, m) => { if (Math.abs(w[p]) > m - RULES.r) stuck = true; if (w[p] > m - RULES.r) { w[p] = m - RULES.r; if (w[v] > 0) w[v] *= 0; } if (w[p] < -m + RULES.r) { w[p] = -m + RULES.r; if (w[v] < 0) w[v] *= 0; } }; lim('x', 'vx', W / 2); lim('z', 'vz', D / 2);
    for (const s of this.solids()) {
      const dx = w.x - s.x; const dz = w.z - s.z; const r = s.r + RULES.r; const d = Math.hypot(dx, dz); if (d >= r) continue; const nx = d ? dx / d : 1; const nz = d ? dz / d : 0; w.x = s.x + nx * r; w.z = s.z + nz * r; stuck = true;
      const vn = (w.vx - (s.vx || 0)) * nx + (w.vz - (s.vz || 0)) * nz; if (vn < 0) { w.vx -= vn * nx; w.vz -= vn * nz; }
      const hit = -vn; if (s.who && hit > 0.5) { if (s.who.stun <= 0) { s.who.stun = 0.75; s.who.hits++; this.bumps++; const k = Math.min(1.6, 0.4 + hit * 0.22); w.vx += nx * k; w.vz += nz * k; this.say('bump', { who: s.who, hard: hit, x: w.x - nx * 0.3, z: w.z - nz * 0.3 }); } } else if (hit > 2.2) this.say('knock', { hard: hit, seat: s.seat, x: w.x - nx * 0.3, z: w.z - nz * 0.3 });
    }
    // corks: a dotted line on the floor first, then the cork
    for (const c of this.corks) {
      const tb = this.tables[c.table]; if (c.state === 'wait' && this.t >= c.at - RULES.warn) { c.state = 'warn'; this.say('fizz', { cork: c }); } if (c.state === 'warn' && this.t >= c.at) { c.state = 'fly'; this.say('pop', { cork: c }); } c.x0 = tb.x; c.z0 = tb.z;
      if (c.state === 'fly') { const s0 = c.s; c.s += 11 * dt; for (let s = s0; s < c.s; s += 0.1) { const x = tb.x + Math.cos(c.a) * s; const z = tb.z + Math.sin(c.a) * s; if (!c.hit && s > 0.8 && Math.hypot(x - w.x, z - w.z) < 0.42) { c.hit = true; c.state = 'gone'; if (tower.n) { tower.vx += Math.cos(c.a) * 0.55; tower.vz += Math.sin(c.a) * 0.55; tower.wx += Math.cos(c.a) * 1.2; tower.wz += Math.sin(c.a) * 1.2; } this.say('corked', { x: w.x, z: w.z, tower: tower.n }); } } if (c.s > 24) c.state = 'gone'; }
    }
    const v = Math.hypot(w.vx - fx, w.vz - fz); w.walked += v * dt; w.idle = v < 0.2 ? w.idle + dt : 0; if (v > 0.35) { const to = Math.atan2(w.vz - fz, w.vx - fx); let q = to - w.face; q = Math.atan2(Math.sin(q), Math.cos(q)); w.face += q * Math.min(1, dt * 11); }
    // the tower feels every change of speed, whatever caused it
    let jx = (w.vx - ox) / dt; let jz = (w.vz - oz) / dt; const j = Math.hypot(jx, jz); if (j > 190) { jx *= 190 / j; jz *= 190 / j; } const before = tower.n; const shaky = tower.danger;
    // no room to step under it (a wall, a chair): leaning into the thing rights the tower slowly, so nobody is ever stuck with a lost tower
    const lean = Math.hypot(tower.lx, tower.lz); if (stuck && lean > 0.05) { const lx = tower.lx / lean; const lz = tower.lz / lean; if (this.want.x * lx + this.want.z * lz > 0.7 && (w.vx - fx) * lx + (w.vz - fz) * lz < 0.25) { const go = Math.min(0.16, lean); tower.vx -= (tower.vx + lx * go) * 6 * dt; tower.vz -= (tower.vz + lz * go) * 6 * dt; } }
    const fell = tower.step(dt, jx, jz, this.tx, this.tz);
    if (fell.length) { this.broken += fell.length; this.say(fell.length > 1 ? 'crash' : 'slip', { items: fell, n: fell.length, left: tower.n, x: w.x, z: w.z, lx: tower.px, lz: tower.pz, vx: w.vx, vz: w.vz, from: before }); this.edge = false; if (fell.length > 3) w.stun = 0.5; }
    else if (shaky > 0.8 && tower.n >= 5) this.edge = true; else if (this.edge && tower.danger < 0.3) { this.edge = false; this.saves++; if (tower.n >= 15) this.bigSaves = (this.bigSaves || 0) + 1; this.say('saved', { n: tower.n }); }
    if (w.stun > 0) { w.stun -= dt; }
    // stacking: hold, and the plates come one by one
    this.grabT -= dt; const near = this.grab && this.grabT <= 0 && w.stun <= 0 ? this.table : null;
    if (near) { const k = near.dishes.pop(); this.grabT = RULES.grab; const squash = tower.add(k, w.vx - fx, w.vz - fz); this.taken++; if (!this.began) { this.began = true; this.say('go'); } if (squash) this.squashed++; this.best = Math.max(this.best, tower.n); this.say('pick', { k, n: tower.n, table: near, squash }); if (!near.dishes.length) this.say('cleared', { table: near }); }
    // the kitchen
    if (tower.n && this.atHatch()) { const pay = tower.worth; const items = tower.items.slice(); const late = this.left < 1; tower.clear(); this.edge = false; this.money += pay; this.towers.push({ n: items.length, pay, at: this.t, cake: items.some((i) => i.k === 'cake' && !i.squashed) }); if (late) this.close = true; this.say('bank', { pay, items, n: items.length, late }); }
    if (this.t >= RULES.time - 1e-9) { this.over = true; this.say('bell', { lost: tower.n }); }
  }
  atHatch() { const { w, hatch: h } = this; return Math.hypot(w.x - h.x, w.z - h.z) < h.reach; }
  get dishesLeft() { return this.tables.reduce((s, t) => s + t.dishes.length, 0); }
  get tallest() { return this.towers.reduce((m, t) => Math.max(m, t.n), 0); }
}
export { KINDS };
