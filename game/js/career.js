// What is kept between shifts: stars, records, the cook's bets, what you wear and what you carry. Pure rules, no DOM.
import { ROOMS } from './rooms.js';
import { rng } from './rng.js';

// The cook bets you cannot do it. Every lost bet costs him a hat or a set of plates.
export const BETS = [
  { id: 'ten', text: 'Bring 10 in one go', prize: ['hat', 'bowler'], won: (s) => s.tallest >= 10 },
  { id: 'cake', text: 'Bring a whole wedding cake', prize: ['hat', 'top'], won: (s) => s.towers.some((t) => t.cake) },
  { id: 'clean', text: 'Make $250 and break nothing', prize: ['plates', 'willow'], won: (s) => s.money >= 250 && !s.broken },
  { id: 'twenty', text: 'Bring 20 in one go', prize: ['hat', 'fez'], won: (s) => s.tallest >= 20 },
  { id: 'smash', text: 'Break 40 things in one shift', prize: ['plates', 'mended'], won: (s) => s.broken >= 40 },
  { id: 'five', text: 'Bring 6 towers in one shift', prize: ['hat', 'sailor'], won: (s) => s.towers.length >= 6 },
  { id: 'polite', text: 'Three stars at The Wide Awake without bumping into anybody', prize: ['hat', 'prop'], won: (s, n) => s.room.id === 'diner' && n >= 3 && !s.bumps },
  { id: 'edge', text: 'Save a tower of 15 or more from falling, twice in one shift', prize: ['hat', 'flower'], won: (s) => (s.bigSaves || 0) >= 2 },
  { id: 'sea', text: 'Bring 18 in one go on the S.S. Umbrella', prize: ['hat', 'captain'], won: (s) => s.room.id === 'liner' && s.tallest >= 18 },
  { id: 'late', text: 'Bring a tower in the very last second', prize: ['hat', 'toque'], won: (s) => s.close },
  { id: 'one', text: 'Make $200 with one tower, and bring no other', prize: ['plates', 'diner'], won: (s) => s.towers.length === 1 && s.money >= 200 },
  { id: 'eve', text: "Two stars on New Year's Eve without being hit by a cork", prize: ['hat', 'party'], won: (s, n) => s.room.id === 'grand' && n >= 2 && !s.log.corked },
  { id: 'thirty', text: 'Bring 30 in one go', prize: ['plates', 'night'], won: (s) => s.tallest >= 30 },
  { id: 'all', text: 'Three stars in every restaurant', prize: ['plates', 'gold'], won: (s, n, g) => ROOMS.every((r) => g.stars(r.id) >= 3) },
  { id: 'king', text: 'Make $700 in one shift', prize: ['hat', 'crown'], won: (s) => s.money >= 700 },
];

export class Game {
  constructor() { this.rooms = {}; this.bets = {}; this.hat = 'none'; this.plates = 'plain'; this.shifts = 0; this.total = { brought: 0, broken: 0, money: 0 }; this.daily = { day: '', best: 0, tall: 0 }; this.opts = { music: true, sound: true }; this.told = {}; }
  stars(id) { return this.rooms[id]?.stars || 0; }
  best(id) { return this.rooms[id]?.best || 0; }
  tall(id) { return this.rooms[id]?.tall || 0; }
  get allStars() { return ROOMS.reduce((s, r) => s + this.stars(r.id), 0); }
  // One star opens the next restaurant.
  open(id) { const i = ROOMS.findIndex((r) => r.id === id); return i <= 0 ? i === 0 : this.stars(ROOMS[i - 1].id) > 0; }
  static starsFor(room, money) { return room.stars.filter((x) => money >= x).length; }
  has(kind, id) { return id === 'none' || id === 'plain' || BETS.some((b) => this.bets[b.id] && b.prize[0] === kind && b.prize[1] === id); }
  wear(kind, id) { if (!this.has(kind, id)) return false; if (kind === 'hat') this.hat = id; else this.plates = id; return true; }
  // Books a finished shift. Returns what is new.
  finish(s) {
    const { room } = s; const n = Game.starsFor(room, s.money); this.shifts++; this.total.brought += s.towers.reduce((a, t) => a + t.n, 0); this.total.broken += s.broken; this.total.money += s.money; let record; let opened = null; let had = 0;
    if (room.day) { if (this.daily.day !== room.day) this.daily = { day: room.day, best: 0, tall: 0 }; record = s.money > this.daily.best; this.daily.best = Math.max(this.daily.best, s.money); this.daily.tall = Math.max(this.daily.tall, s.tallest); }
    else { const r = this.rooms[room.id] || (this.rooms[room.id] = { stars: 0, best: 0, tall: 0 }); had = r.stars; record = s.money > r.best; const next = ROOMS[ROOMS.findIndex((x) => x.id === room.id) + 1]; if (next && !r.stars && n) opened = next.id; r.stars = Math.max(r.stars, n); r.best = Math.max(r.best, s.money); r.tall = Math.max(r.tall, s.tallest); }
    const bets = BETS.filter((b) => !this.bets[b.id] && b.won(s, n, this)); for (const b of bets) this.bets[b.id] = true;
    return { stars: n, had, record, opened, bets };
  }
  toJSON() { return { v: 1, rooms: this.rooms, bets: this.bets, hat: this.hat, plates: this.plates, shifts: this.shifts, total: this.total, daily: this.daily, opts: this.opts, told: this.told }; }
  static fromJSON(d) {
    if (!d || typeof d !== 'object') throw new Error('not a save'); const g = new Game(); const num = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
    for (const r of ROOMS) { const o = d.rooms?.[r.id]; if (o) g.rooms[r.id] = { stars: Math.min(3, num(o.stars)), best: num(o.best), tall: num(o.tall) }; } for (const b of BETS) if (d.bets?.[b.id]) g.bets[b.id] = true;
    g.shifts = num(d.shifts); for (const k of ['brought', 'broken', 'money']) g.total[k] = num(d.total?.[k]); if (typeof d.daily?.day === 'string') g.daily = { day: d.daily.day, best: num(d.daily.best), tall: num(d.daily.tall) }; for (const k of ['music', 'sound']) if (typeof d.opts?.[k] === 'boolean') g.opts[k] = d.opts[k]; if (d.told && typeof d.told === 'object') g.told = { ...d.told }; g.wear('hat', d.hat); g.wear('plates', d.plates); return g;
  }
}

// Tonight's table: one of the six rooms, perhaps the other way around, with the food moved about. The same for everybody on the same day.
export function tonight(day) {
  let seed = 7; for (const c of day) seed = (seed * 31 + c.charCodeAt(0)) >>> 0; const r = rng(seed); const base = r.pick(ROOMS); const flip = r() < 0.5 ? -1 : 1; const m = (x) => x * flip; const foods = r.shuffle(base.tables.filter((t) => !t.cake).map((t) => t.food)); let k = 0;
  const h = base.hatch; return { ...base, day, base: base.id, flip, hatch: h.side ? { ...h, x: m(h.x), side: flip === -1 ? -1 : true } : { ...h, x: m(h.x) }, ring: base.ring && { ...base.ring, speed: base.ring.speed * flip }, tables: base.tables.map((t) => ({ ...t, x: m(t.x), food: t.cake ? t.food : foods[k++], seats: t.seats.map(([a, who]) => [flip === -1 ? 180 - a : a, who]) })), crew: base.crew.map((c) => ({ ...c, x: c.x === undefined ? undefined : m(c.x), reach: c.reach, path: c.path && c.path.map(([x, z]) => [m(x), z]) })), puddles: base.puddles && base.puddles.map((p) => ({ ...p, x: m(p.x) })), corks: base.corks && base.corks.map(([t, i, a]) => [t, i, flip === -1 ? 180 - a : a]) };
}
