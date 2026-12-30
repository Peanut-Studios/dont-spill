// The tower of plates: how it leans, bends, slides and falls. Pure rules, no DOM, no luck: the same walk always gives the same wobble.
// A short tower stands up by itself. A tall one is a broom on a palm: it keeps falling the way it leans until you step under it.
export const KINDS = {
  plate: { h: 0.075, pay: 1, name: 'Plate' },
  jelly: { h: 0.15, pay: 2, name: 'Jelly', wobble: 1 }, // pays double its place, and shakes
  pot: { h: 0.225, pay: 3, name: 'Soup pot', weight: 1 }, // pays three times its place, and slows your feet
  cake: { h: 0.2, pay: 5, name: 'Cake', soft: true }, // pays five times its place, but whatever lands on it squashes it
};
export const TOWER = { slip: 0.3, crash: 0.6, steady: 32, every: 0.11 };
const len = (x, z) => Math.hypot(x, z);

export class Tower {
  constructor() { this.items = []; this.lx = this.lz = this.vx = this.vz = 0; this.bx = this.bz = this.wx = this.wz = 0; this.px = this.pz = this.pbx = this.pbz = 0; this.slipT = 0; }

  get n() { return this.items.length; }
  // Height in metres, and the same height counted in plates.
  get height() { let h = 0; for (const it of this.items) h += KINDS[it.k].h; return h; }
  get size() { return this.height / KINDS.plate.h; }
  get weight() { let w = 0; for (const it of this.items) w += KINDS[it.k].weight || 0; return w; }
  // What the kitchen would pay right now: each thing pays its place in the tower, the first 1, the second 2 and so on.
  get worth() { let s = 0; this.items.forEach((it, i) => { s += this.pays(i); }); return s; }
  pays(i) { const it = this.items[i]; return it.squashed ? 0 : (i + 1) * KINDS[it.k].pay; }
  // How far it leans, bend included. 0 is upright, 1 is where the top starts to slide.
  get danger() { return len(this.lx + this.bx * 0.5, this.lz + this.bz * 0.5) / TOWER.slip; }

  // Takes a thing on top. `mx, mz`: how sloppily it lands (the speed of the hand and of the top).
  add(k, mx = 0, mz = 0) {
    const top = this.items[this.items.length - 1]; let squashed = false;
    if (top && KINDS[top.k].soft && !top.squashed) { top.squashed = true; squashed = true; }
    const slop = (v) => Math.max(-0.07, Math.min(0.07, v * 0.016));
    this.items.push({ k, ox: slop(mx) - this.vx * 0.02, oz: slop(mz) - this.vz * 0.02 });
    this.wx += mx * 0.03; this.wz += mz * 0.03;
    return squashed;
  }

  clear() { const all = this.items; this.items = []; this.lx = this.lz = this.vx = this.vz = this.bx = this.bz = this.wx = this.wz = 0; this.slipT = 0; return all; }

  // Where the thing number i stands, seen from the hand: sideways offset and height of its underside.
  at(i, lx = this.lx, lz = this.lz, bx = this.bx, bz = this.bz) {
    let y = 0; let x = 0; let z = 0; for (let j = 0; j < i; j++) y += KINDS[this.items[j].k].h;
    const H = Math.max(0.3, this.height); const s = y / H; const f = H * s ** 1.35; const b = H * 0.55 * Math.sin(s * Math.PI * 1.15) + H * 0.3 * s * s;
    const it = this.items[i]; if (it) { x += it.ox; z += it.oz; }
    return { x: x + lx * f + bx * b, y, z: z + lz * f + bz * b, s };
  }

  // One step. ax, az: how hard the hand is pushed; gx, gz: a sloping floor. Returns what fell: [] or things from the top down.
  step(dt, ax, az, gx = 0, gz = 0) {
    this.px = this.lx; this.pz = this.lz; this.pbx = this.bx; this.pbz = this.bz;
    const n = this.size; if (!this.items.length) return [];
    // Below TOWER.steady plates it rights itself, above it falls, but never faster than a hand can answer.
    const u = n < TOWER.steady ? -12 * Math.max(0, 1 - n / 26) ** 1.5 - 0.5 * Math.min(1, (TOWER.steady - n) / 10) : 1.1 * (1 - Math.exp(-(n - TOWER.steady) / 14));
    const damp = 1.5 + 1.6 * Math.max(0, 1 - n / 10);
    const c = 0.07 + 0.11 * Math.min(1, n / 20);
    let ox = 0; let oz = 0; let jelly = 0; for (const it of this.items) { ox += it.ox; oz += it.oz; jelly += KINDS[it.k].wobble || 0; } ox /= this.items.length; oz /= this.items.length;
    const H = Math.max(0.3, this.height); const off = Math.min(1, n / 14) * 2.2 / H;
    const fx = u * this.lx - damp * this.vx - c * ax + 0.32 * gx + off * ox * 0.5; const fz = u * this.lz - damp * this.vz - c * az + 0.32 * gz + off * oz * 0.5;
    this.vx += fx * dt; this.vz += fz * dt; this.lx += this.vx * dt; this.lz += this.vz * dt;
    // The bend: a quick shiver on top of the lean. Jelly keeps it going.
    const w = Math.max(5.2, 15 - n * 0.28); const d2 = Math.max(0.9, 4.2 - n * 0.05 - jelly * 0.7); const c2 = (0.035 + 0.002 * Math.min(25, n)) * (1 + 0.25 * Math.min(4, jelly));
    this.wx += (-w * w * this.bx - d2 * this.wx - c2 * ax * 3) * dt; this.wz += (-w * w * this.bz - d2 * this.wz - c2 * az * 3) * dt; this.bx += this.wx * dt; this.bz += this.wz * dt;
    const b = len(this.bx, this.bz); if (b > 0.22) { this.bx *= 0.22 / b; this.bz *= 0.22 / b; }
    const lean = len(this.lx, this.lz);
    if (lean > TOWER.crash) return this.clear().reverse();
    this.slipT -= dt;
    if (this.danger > 1 && this.slipT <= 0) { // the top slides off, and what is left gets a little push back: a chance to save it
      this.slipT = TOWER.every; const it = this.items.pop(); const l = lean || 1; const back = 0.05 + 0.5 / (4 + this.items.length);
      const out = Math.max(0, (this.vx * this.lx + this.vz * this.lz) / l); this.vx -= (this.lx / l) * (out * 0.35 + back); this.vz -= (this.lz / l) * (out * 0.35 + back);
      if (!this.items.length) this.clear();
      return [it];
    }
    return [];
  }
}
