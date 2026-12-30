// The playtest: rules, fairness, and waiters made of code who work whole shifts. Runs in Node, no browser.
import assert from 'node:assert/strict';
import { ROOMS, LETTER, roomOf } from '../game/js/rooms.js';
import { Shift, RULES, Path, SEAT } from '../game/js/logic.js';
import { Tower, KINDS, TOWER } from '../game/js/tower.js';
import { Game, BETS, tonight } from '../game/js/career.js';
import { play } from '../game/js/bot.js';

let n = 0; let bad = 0;
const check = (name, f) => { n++; try { const more = f(); console.log(`  ok  ${name}${more ? `: ${more}` : ''}`); } catch (e) { bad++; console.log(`FAIL  ${name}: ${String(e.message).slice(0, 400)}`); } };
const days = Array.from({ length: 40 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i * 9)).toISOString().slice(0, 10));
const strip = (more = {}) => ({ ...ROOMS[0], id: 'strip', w: 40, d: 14, hatch: { x: 18 }, tables: [], crew: [], ...more });
const holding = (k, x = 0, more) => { const s = new Shift(strip(more)); s.w.x = x; for (let i = 0; i < k; i++) s.tower.add('plate'); return s; };

console.log('Rules');
check('a tower pays each thing its place', () => {
  const t = new Tower(); for (let i = 0; i < 20; i++) t.add('plate'); assert.equal(t.worth, 210);
  const u = new Tower(); for (const k of ['plate', 'jelly', 'pot', 'cake']) u.add(k); assert.equal(u.worth, 1 + 4 + 9 + 20); return '20 plates pay $210';
});
check('a cake that something stands on pays nothing', () => { const t = new Tower(); t.add('cake'); assert.equal(t.worth, 5); assert.equal(t.add('plate'), true); assert.equal(t.worth, 2); });
check('standing still with an upright tower is always safe', () => { for (const k of [5, 15, 25, 40]) { const s = holding(k); for (let i = 0; i < 600; i++) s.step(); assert.equal(s.tower.n, k); } });
check(`below ${TOWER.steady} plates a tower rights itself`, () => { for (const k of [6, 14, 20]) { const t = new Tower(); for (let i = 0; i < k; i++) t.add('plate'); t.lx = 0.2; for (let i = 0; i < 600; i++) t.step(RULES.step, 0, 0); assert.ok(t.n === k && t.danger < 0.25, `${k}: ${t.danger}`); } });
check('above that it falls, slowly enough to answer', () => { const t = new Tower(); for (let i = 0; i < 36; i++) t.add('plate'); t.lx = 0.08; let s = 0; while (t.n === 36 && s < 60) { t.step(RULES.step, 0, 0); s += RULES.step; } assert.ok(s > 2.5 && s < 20, `${s}`); return `36 plates that lean a little hold ${s.toFixed(1)} s`; });
check('stepping under the lean saves the tower', () => { const s = holding(20); s.tower.lx = 0.27; for (let i = 0; i < 40; i++) { s.walk(s.tower.lx > 0.02 ? 3 : 0, 0); s.step(); } assert.ok(s.tower.n === 20 && s.tower.danger < 0.5, `${s.tower.n} ${s.tower.danger}`); });
check('with a wall in the way, leaning into the wall saves it too', () => { const s = holding(28, -20 + RULES.r); s.tower.lx = -0.2; for (let i = 0; i < 240; i++) { s.walk(s.tower.lx < -0.04 ? -2 : 0, 0); s.step(); } assert.ok(s.tower.n === 28 && s.tower.danger < 0.4, `${s.tower.n} ${s.tower.danger}`); });
check('turning around at full speed costs plates, walking gently does not', () => {
  const run = (soft) => { const s = holding(20, -10); for (let i = 0; i < 420; i++) { s.walk(soft ? Math.min(2, i * 0.025, Math.max(0, (300 - i) * 0.02)) : i < 90 ? 5 : i < 180 ? -5 : 0, 0); s.step(); } return s.broken; };
  const hard = run(false); const soft = run(true); assert.ok(hard > 3 && soft === 0, `${hard} ${soft}`); return `${hard} broken against ${soft}`;
});
check('nothing gets lost: taken is brought, broken or in the hand', () => { for (const r of ROOMS) { const s = play(Shift, r, { goal: 20, balance: false }); assert.equal(s.taken, s.broken + s.towers.reduce((a, t) => a + t.n, 0) + s.tower.n, r.id); } });
check('the clock waits for the first plate', () => { const s = new Shift(ROOMS[0]); for (let i = 0; i < 300; i++) { s.walk(1, 0); s.step(); } assert.equal(s.left, RULES.time); });
check('the kitchen takes the tower by itself, and the last second counts', () => { const s = holding(3, 17.5); s.began = true; s.t = 59.5; s.w.z = -6.5; s.step(); assert.ok(s.money === 6 && s.close); });

console.log('Restaurants');
check('nothing is random: the same walk gives the same shift', () => { for (const r of ROOMS) { const [a, b] = [1, 2].map(() => play(Shift, r, { goal: 14 })); assert.deepEqual([a.money, a.broken, a.bumps, a.w.x, a.tower.lx], [b.money, b.broken, b.bumps, b.w.x, b.tower.lx]); } });
check('nobody walks through a table or somebody on a chair', () => {
  const found = new Set(); for (const r of ROOMS) {
    const s = new Shift(r); for (let i = 0; i < 3599; i++) {
      s.t += RULES.step; s.place(RULES.step); if (i % 3) continue;
      for (const c of s.crew) if (c.on) for (const p of [c, ...(c.tail || [])]) for (const t of s.tables) {
        const own = c.kind === 'guest' && c.seat.i === t.i; if (Math.hypot(p.x - t.x, p.z - t.z) < t.r + c.r - 0.16) found.add(`${r.id}: ${c.kind} and table ${t.i}`);
        for (const q of t.seats) { if (q.away || (own && c.s < 1.2)) continue; const o = s.seatAt(q); if (Math.hypot(p.x - o.x, p.z - o.z) < 0.33 + c.r - 0.2) found.add(`${r.id}: ${c.kind} and the ${q.who} at table ${t.i}`); }
      }
    }
  } assert.deepEqual([...found], []);
});
check('every table can be reached', () => {
  for (const r of [...ROOMS, ...days.map(tonight)]) for (const t of r.tables) {
    assert.ok(Math.abs(t.x) + t.r < r.w / 2 && Math.abs(t.z) + t.r < r.d / 2, r.id); for (const f of t.food.split(' ')) for (const c of f.split(':')[1]) assert.ok(LETTER[c]);
    const free = Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12).filter((a) => { const x = t.x + Math.cos(a) * 1.25; const z = t.z + Math.sin(a) * 1.25; return Math.abs(x) < r.w / 2 - 0.34 && Math.abs(z) < r.d / 2 - 0.34 && t.seats.every(([d]) => Math.hypot(x - t.x - Math.cos((d * Math.PI) / 180) * SEAT, z - t.z - Math.sin((d * Math.PI) / 180) * SEAT) > 0.67); }); assert.ok(free.length >= 6, `${r.id} ${t.x} ${free.length}`);
  }
});
check('a cork is announced and flies once', () => { const s = new Shift(roomOf('grand')); s.began = true; const warn = new Map(); let least = 9; while (!s.over) { s.step(); for (const e of s.drain()) { if (e.t === 'fizz') warn.set(e.cork, s.t); if (e.t === 'pop') least = Math.min(least, s.t - warn.get(e.cork)); } } assert.ok(warn.size === s.corks.length && least > 1.3); return `${warn.size} corks, each ${least.toFixed(1)} s after its dotted line`; });
check('being bumped is never the end of a tower of ten', () => { let worst = 10; for (const a of [0, 1, 2, 3, 4, 5]) { const s = holding(10, 0, { crew: [{ kind: 'skater', path: [[-3, 0], [3, 0]], loop: true, speed: 3.6 }] }); s.began = true; s.w.z = 0.1 * a; for (let i = 0; i < 180; i++) s.step(); assert.ok(s.bumps); worst = Math.min(worst, s.tower.n); } assert.ok(worst >= 6, `${worst}`); return `the worst one leaves ${worst}`; });
check("tonight's table is the same for everybody and changes daily", () => { assert.deepEqual(tonight('2027-01-04'), tonight('2027-01-04')); const all = new Set(days.map((d) => { const t = tonight(d); return JSON.stringify([t.base, t.flip, t.tables.map((x) => x.food)]); })); assert.ok(all.size > 36); return `${all.size} of ${days.length} are different`; });
check('a round route goes on where it began', () => { const p = new Path([[0, 0], [4, 0], [4, 4], [0, 4]], true); assert.equal(p.length, 16); const [x, z] = p.at(20); assert.ok(Math.hypot(x - 4, z) < 0.5); });

console.log('Waiters made of code');
const table = {}; for (const r of ROOMS) table[r.id] = { gentle: [6, 10, 14, 20].map((goal) => play(Shift, r, { goal, delay: 0.2, shake: 0.4 })), wild: [6, 14, 20].map((goal) => play(Shift, r, { goal, balance: false })) };
for (const r of ROOMS) check(r.name, () => {
  const { gentle, wild } = table[r.id]; const most = Math.max(...gentle.map((s) => s.money)); const say = `gently $${gentle.map((s) => s.money).join(', $')}; running $${wild.map((s) => s.money).join(', $')} and ${wild[2].broken} broken; stars at $${r.stars.join(', $')}`;
  assert.ok(gentle[0].money >= r.stars[0], `six at a time must earn a star. ${say}`); assert.ok(gentle[0].money < r.stars[1], `six at a time must not be enough for two. ${say}`); assert.ok(most >= r.stars[2], `three stars must be possible. ${say}`); assert.ok(wild[2].money <= most, `running must not pay more than walking. ${say}`); return say;
});
check('running with a tall tower breaks far more than walking', () => { const sum = (f) => ROOMS.reduce((a, r) => a + f(table[r.id]).broken, 0); const [w, g] = [sum((t) => t.wild[2]), sum((t) => t.gentle[3])]; assert.ok(w > 60 && w > g * 2, `${w} ${g}`); return `${w} against ${g} in six restaurants`; });
check('30 in one go can be done', () => { const s = play(Shift, roomOf('bistro'), { goal: 30, delay: 0.06, care: 0.4 }); assert.ok(s.tallest >= 30, `${s.tallest}`); return `${s.tallest} for $${s.money}`; });
check('$700 in one shift can be done', () => { const s = play(Shift, roomOf('diner'), { goal: 20, delay: 0.28, shake: 1 }); assert.ok(s.money >= 700, `${s.money}`); return `$${s.money}`; });
check("tonight's table can be played", () => { const m = days.slice(0, 10).map((d) => play(Shift, tonight(d), { goal: 10, delay: 0.2 }).money); assert.ok(Math.min(...m) >= 180, m.join()); return `$${Math.min(...m)} to $${Math.max(...m)} with ten at a time`; });

console.log('What is kept');
check('one star opens the next restaurant', () => { const g = new Game(); ROOMS.forEach((r, i) => { assert.ok(g.open(r.id), r.id); if (ROOMS[i + 1]) assert.ok(!g.open(ROOMS[i + 1].id)); const res = g.finish(table[r.id].gentle[0]); assert.equal(res.opened, ROOMS[i + 1]?.id ?? null); }); });
check('every bet has its own prize and can be won, and none by doing nothing', () => {
  assert.equal(new Set(BETS.map((b) => b.prize.join())).size, BETS.length); const s = { tallest: 31, towers: [{ n: 31, cake: true }], money: 900, broken: 0, bumps: 0, bigSaves: 2, close: true, log: {}, room: roomOf('liner') }; const g = new Game(); for (const r of ROOMS) g.rooms[r.id] = { stars: 3, best: 1, tall: 1 };
  const won = new Set(); for (const x of [s, { ...s, room: roomOf('diner') }, { ...s, room: roomOf('grand') }, { ...s, broken: 41 }, { ...s, towers: Array(6).fill({ n: 5 }) }]) for (const b of BETS) if (b.won(x, 3, g)) won.add(b.id);
  assert.deepEqual(BETS.filter((b) => !won.has(b.id)).map((b) => b.id), []); assert.equal(new Game().finish(new Shift(ROOMS[0])).bets.length, 0);
});
check('only what was won can be worn', () => { const g = new Game(); assert.equal(g.wear('hat', 'crown'), false); g.bets.king = true; assert.equal(g.wear('hat', 'crown'), true); });
check('a save survives, a broken one is repaired', () => { const g = new Game(); g.finish(table.bistro.gentle[2]); g.wear('hat', 'bowler'); assert.deepEqual(Game.fromJSON(JSON.parse(JSON.stringify(g))).toJSON(), g.toJSON()); const b = Game.fromJSON({ rooms: { bistro: { stars: 99, best: 'x' }, moon: {} }, hat: 'crown', opts: { music: 'loud' }, bets: null }); assert.ok(b.stars('bistro') === 3 && b.best('bistro') === 0 && b.hat === 'none' && b.opts.music === true); assert.throws(() => Game.fromJSON(null)); });
check('no dashes as punctuation in the texts', () => { for (const t of [...ROOMS.flatMap((r) => [r.name, r.where]), ...BETS.map((b) => b.text), ...Object.values(KINDS).map((k) => k.name)]) assert.ok(!/[–—]| - /.test(t), t); });
console.log(bad ? `PLAYTEST FAIL (${bad} of ${n})` : `PLAYTEST PASS (${n} checks)`); process.exit(bad ? 1 : 0);
