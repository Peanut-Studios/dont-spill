// The paper parts of the page: title, restaurants, the guest check, the cook's bets, settings. It asks the career and calls back into main.js.
import { ROOMS } from './rooms.js';
import { BETS, tonight } from './career.js';
import { HATS } from './people.js';
import { PLATES } from './scene.js';
export const $ = (id) => document.getElementById(id);
export const usd = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
const stars = (n, huge) => `<span class="stars${huge ? ' huge' : ''}">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}"${huge ? ` style="animation-delay:${0.35 + i * 0.28}s"` : ''}></i>`).join('')}</span>`;
const prizeName = (b) => (b.prize[0] === 'hat' ? HATS : PLATES)[b.prize[1]].name;
const back = (act = 'home') => `<button class="btn small" data-act="${act}">Back<kbd>Esc</kbd></button>`;

export class Ui {
  constructor(app) { this.app = app; this.kind = ''; }
  get g() { return this.app.game; }
  sheet(html, cls = '', side = false) { const s = $('sheet'); s.className = cls; s.innerHTML = html; s.style.animation = 'none'; void s.offsetWidth; s.style.animation = ''; $('page').className = `on${side ? ' side' : ''}`; s.scrollTop = 0; }
  close() { $('page').className = ''; this.kind = ''; }
  front() { const n = this.g.allStars; $('frontRow').innerHTML = `<button class="btn go big" data-act="play">Play</button>${this.g.shifts ? `<button class="btn" data-act="rooms">Restaurants</button><button class="btn" data-act="bets">Cook's bets</button>` : ''}<button class="btn" data-act="settings">Settings</button>${n ? `<span class="btn small" style="pointer-events:none">${stars(1).replace(/<i class=""><\/i>/g, '')} ${n} of 18</span>` : ''}`; }

  rooms() {
    this.kind = 'rooms'; const g = this.g; const day = this.app.day(); const t = tonight(day); const best = g.daily.day === day ? g.daily.best : 0;
    this.sheet(`<div class="top"><h2>Restaurants</h2><div class="row"><span class="count">${g.allStars} of 18 stars</span>${back()}</div></div><div class="rooms">${ROOMS.map((r, i) => { const open = g.open(r.id); return `<button class="room" data-room="${r.id}"${open ? '' : ' disabled'}><img src="assets/rooms/${r.id}.jpg" alt=""><div><b>${r.name}</b><small>${open ? `${stars(g.stars(r.id))}<span>${g.best(r.id) ? `best ${usd(g.best(r.id))}` : 'new'}</span>` : `Opens with one star at ${ROOMS[i - 1].name}`}</small></div></button>`; }).join('')}</div>
      <button class="room night" data-room="tonight"><div><b>Tonight's table</b><small>${t.name}, with the food moved around${t.flip === -1 ? ' and the room turned about' : ''}. A new one every day.</small></div><span class="count">${best ? `best ${usd(best)}` : 'not played yet'}</span></button>`);
  }
  // The guest check at the end of a shift.
  check(s, res) {
    this.kind = 'check'; const g = this.g; const r = s.room; const big = s.towers.reduce((a, t) => (a && a.pay >= t.pay ? a : t), null); const next = r.stars.find((x) => s.money < x); const i = ROOMS.findIndex((x) => x.id === r.id); const following = r.day ? null : ROOMS[i + 1]; const canNext = following && g.open(following.id); const lost = s.tower.n; const room = Math.max(2, 6 - 2 * res.bets.length); const show = s.towers.length > room ? [...s.towers].sort((a, b) => b.pay - a.pay).slice(0, room - 1) : s.towers; const rest = s.towers.length - show.length;
    const say = !s.towers.length ? (s.broken ? 'The cook has swept up in silence.' : 'The cook is still waiting.') : lost >= 8 ? `${lost} more were still in your hand when the bell went.` : s.broken > 30 ? 'There are no plates left for tomorrow.' : !s.broken && s.money > 100 ? 'Not a chip. The cook looked twice.' : s.tallest >= 25 ? 'The guests have started to applaud before you arrive.' : next ? `${usd(next - s.money)} more for the next star.` : 'The cook took off his hat.';
    this.sheet(`<h2>${r.day ? "Tonight's table" : r.name}</h2>${stars(res.stars, true)}<div class="lines">${show.map((t) => `<div><span>Tower of ${t.n}${t === big && show.length > 1 ? ' <small>(best)</small>' : ''}</span><span>${usd(t.pay)}</span></div>`).join('')}${rest > 0 ? `<div class="dim"><span>${rest} more</span><span>${usd(s.towers.filter((t) => !show.includes(t)).reduce((a, t) => a + t.pay, 0))}</span></div>` : ''}${s.towers.length ? '' : '<div class="dim"><span>Nothing reached the kitchen</span><span>$0</span></div>'}<div class="dim"><span>Broken</span><span>${s.broken}</span></div></div>
      <div class="sum"><span>Total${res.record && s.money ? '<span class="new">Record</span>' : ''}</span><span>${usd(s.money)}</span></div>${res.bets.length ? '' : `<p class="say">${say}</p>`}${res.bets.map((b) => `<div class="won"><span><b>The cook lost a bet: ${prizeName(b)}</b>${b.text}</span><button class="btn small" data-wear="${b.prize.join(':')}">Use it</button></div>`).join('')}
      <div class="row foot"><button class="btn go" data-act="again">Again<kbd>R</kbd></button>${canNext ? `<button class="btn${res.opened ? ' go' : ''}" data-room="${following.id}">${res.opened ? 'Next: ' : ''}${following.name.split(',')[0]}</button>` : ''}<button class="btn" data-act="rooms">All rooms</button></div>`, 'check');
  }
  bets(tab = 'bets') {
    this.kind = 'bets'; const g = this.g; const done = BETS.filter((b) => g.bets[b.id]).length; const tabs = `<div class="row tabs"><button class="pick${tab === 'bets' ? ' on' : ''}" data-tab="bets">Bets</button><button class="pick${tab === 'hat' ? ' on' : ''}" data-tab="hat">Hats</button><button class="pick${tab === 'plates' ? ' on' : ''}" data-tab="plates">Plates</button></div>`; let body;
    if (tab === 'bets') body = `<div class="bets">${BETS.map((b) => { const won = g.bets[b.id]; const on = (b.prize[0] === 'hat' ? g.hat : g.plates) === b.prize[1]; return `<div class="bet${won ? ' done' : ''}"><i></i><span>${b.text}</span>${won ? `<button class="pick${on ? ' on' : ''}" data-wear="${b.prize.join(':')}">${prizeName(b)}</button>` : `<em>${prizeName(b)}</em>`}</div>`; }).join('')}</div>`;
    else { const all = tab === 'hat' ? HATS : PLATES; const cur = tab === 'hat' ? g.hat : g.plates; body = `<div class="bets">${Object.keys(all).map((k) => { const have = g.has(tab, k); const b = BETS.find((x) => x.prize[0] === tab && x.prize[1] === k); return `<div class="bet${have ? ' done' : ''}"><span>${have ? `<button class="pick${cur === k ? ' on' : ''}" data-wear="${tab}:${k}">${all[k].name}</button>` : `<em>${all[k].name}</em>`}</span>${b && !have ? `<small>${b.text}</small>` : ''}</div>`; }).join('')}</div>`; }
    const top = $('sheet').scrollTop; const same = $('page').classList.contains('side'); this.sheet(`<div class="top"><h2>Cook's bets</h2><div class="row"><span class="count">${done} of ${BETS.length}</span>${back()}</div></div><p style="margin:-6px 0 12px">The cook says you can't. Every bet he loses costs him a hat or a set of plates.</p>${tabs}${body}`, 'pick6', true); if (same) { $('sheet').style.animation = 'none'; $('sheet').scrollTop = top; } this.tab = tab;
  }
  settings(paused) {
    this.kind = paused ? 'pause' : 'settings'; const o = this.g.opts; const a = this.app;
    this.sheet(`<div class="top"><h2>${paused ? 'Paused' : 'Settings'}</h2>${paused ? '' : back()}</div>${paused ? `<div class="row" style="margin-bottom:14px"><button class="btn go" data-act="resume">Go on<kbd>Esc</kbd></button><button class="btn" data-act="again">Start over<kbd>R</kbd></button><button class="btn" data-act="home">Leave</button></div>` : ''}
      <div class="how"><div><b>Move the mouse</b>: he walks to it, faster when it is far away. Arrow keys or WASD work too.</div><div><b>Hold the button</b> (or Space) at a table to stack. Let go when you have enough.</div><div><b>Bring it to the kitchen.</b> The first plate pays $1, the second $2, the twentieth $20.</div><div>Start and stop <b>gently</b>. When the top leans away, step under it.</div></div>
      <div class="set"><span>Sound</span><button class="pick${o.sound ? ' on' : ''}" data-opt="sound">${o.sound ? 'On' : 'Off'}</button></div><div class="set"><span>Music</span><button class="pick${o.music ? ' on' : ''}" data-opt="music">${o.music ? 'On' : 'Off'}</button></div>
      ${paused ? '' : `<div class="set"><span>Move your progress<br><small>Copy this code to another browser, or paste one here.</small></span><span class="row" style="flex-wrap:nowrap"><button class="pick" data-act="export">Show</button><button class="pick" data-act="import">Load</button></span></div><textarea id="code" spellcheck="false" aria-label="Save code"></textarea><div class="set"><span>Start from nothing<br><small>Stars, records and bets are gone for good.</small></span><button class="pick" data-act="wipe">Erase</button></div>`}
      <p style="margin-top:12px;color:var(--faint);font-size:15px" id="tech">${a.tech()}</p>`, 'slim');
  }
  toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => e.classList.remove('on'), 2200); }
  shout(t) { const e = $('shout'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  hint(html) { const e = $('hint'); if (html) e.innerHTML = html; e.classList.toggle('on', !!html); }
  float(x, y, text, cls = '', n = 0) { const e = document.createElement('div'); e.className = `float ${cls}`; e.textContent = text; e.style.left = `${Math.max(70, Math.min(innerWidth - 70, x))}px`; e.style.top = `${Math.max(120, y)}px`; e.style.setProperty('--n', Math.min(30, n)); $('floats').append(e); setTimeout(() => e.remove(), 1500); }
}
