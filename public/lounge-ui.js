// The panels of the common room. The piano: a keyboard for your fingers that everybody in the room can hear, with lights that
// show you the next key if you would like to learn a tune. The drinks: pick one and your character carries the mug around.
// The television: who is playing what, with a button that takes you there. The little shop: what your coins can buy.
import { el } from './ui.js?v=24';
import { DRINKS } from './lounge.js?v=24';
import { SHOP, PAY } from './shared/shop.js?v=24';

const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, NAMES = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'], BLACK = [1, 3, 6, 8, 10];
const midi = (n) => { const m = /^([A-G])(#|b)?(\d)$/.exec(n); return STEPS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); };
const tune = (name, src) => ({ name, notes: src.trim().split(/\s+/).map(midi) });
const MORE = [                                                 // on top of the carols from the gramophone
  tune('Happy Birthday', 'G4 G4 A4 G4 C5 B4 G4 G4 A4 G4 D5 C5 G4 G4 G5 E5 C5 B4 A4 F5 F5 E5 C5 D5 C5'),
  tune('Twinkle Twinkle', 'C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4 G4 G4 F4 F4 E4 E4 D4 G4 G4 F4 F4 E4 E4 D4 C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4'),
  tune('Ode to Joy', 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4 D4 D4 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4 C4 C4'),
];
const PC = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16, "'": 17 };   // the letters of a computer keyboard

// one string being struck: a rich wave through a filter that closes, like a felt hammer on a string
let wave = null;
export function pianoNote(a, m, when = 0, vol = 1) {
  if (!wave || wave.ctx !== a) { const n = [0, 1, 0.42, 0.3, 0.16, 0.09, 0.07, 0.035, 0.02]; wave = { ctx: a, w: a.createPeriodicWave(new Float32Array(n.length), Float32Array.from(n)) }; }
  const t = a.currentTime + when, hz = 440 * Math.pow(2, (m - 69) / 12), len = Math.min(2.6, 1.1 + 180 / hz), g = a.createGain(), f = a.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.setValueAtTime(Math.min(9000, hz * 7 + 900), t); f.frequency.exponentialRampToValueAtTime(hz * 1.6 + 250, t + 0.55); f.Q.value = 0.3;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.17 * vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.055 * vol, t + 0.32); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  for (const d of [-2, 2.5]) { const o = a.createOscillator(); o.setPeriodicWave(wave.w); o.frequency.value = hz; o.detune.value = d; o.connect(f); o.start(t); o.stop(t + len + 0.05); }
  f.connect(g).connect(a.destination);
}

const NS = 'http://www.w3.org/2000/svg', svg = (t, at, ...kids) => { const e = document.createElementNS(NS, t); for (const k in at) e.setAttribute(k, at[k]); e.append(...kids.filter(Boolean)); return e; };
function mugPic(d) {
  const top = { marsh: [[33, 28], [44, 31], [48, 27]].map(([x, y]) => svg('rect', { x, y, width: 7, height: 6, rx: 1.6, fill: '#fffaf2', transform: `rotate(${x} ${x} ${y})` })), foam: [svg('ellipse', { cx: 40, cy: 29, rx: 14, ry: 3.8, fill: '#f3e3cb' })], spice: [[33, 29], [42, 32], [48, 28]].map(([cx, cy]) => svg('circle', { cx, cy, r: 1.6, fill: '#8a4a1a' })),
    stick: [svg('path', { d: 'M36 32L60 6', stroke: '#7a4322', 'stroke-width': 5, 'stroke-linecap': 'round' })], cane: [svg('path', { d: 'M38 32L52 10q4-7 9-3t1 9', stroke: '#fffaf6', 'stroke-width': 5, fill: 'none', 'stroke-linecap': 'round' }), svg('path', { d: 'M38 32L52 10q4-7 9-3t1 9', stroke: '#d94141', 'stroke-width': 5, fill: 'none', 'stroke-dasharray': '4 5' })] }[d.top] || [];
  return svg('svg', { viewBox: '0 0 86 80', 'aria-hidden': 'true' }, svg('g', { class: 'steam' }, svg('path', { d: 'M30 20q-6-6 0-11t0-9' }), svg('path', { d: 'M46 18q-6-6 0-10t0-8' })), svg('path', { d: 'M61 38h7a10 10 0 0 1 0 21h-8', fill: 'none', stroke: d.cup, 'stroke-width': 6.5 }), svg('path', { d: 'M17 30h46v31a15 15 0 0 1-15 15H32a15 15 0 0 1-15-15z', fill: d.cup }),
    svg('path', { d: 'M17 30h9v44q-9-4-9-14z', fill: '#fff', opacity: 0.22 }), svg('ellipse', { cx: 40, cy: 30, rx: 23, ry: 6.4, fill: d.cup }), svg('ellipse', { cx: 40, cy: 30, rx: 23, ry: 6.4, fill: '#000', opacity: 0.14 }), svg('ellipse', { cx: 40, cy: 30.6, rx: 19, ry: 4.7, fill: d.drink }), ...top);
}

// little pictures for the shop
const pic = (...kids) => svg('svg', { viewBox: '0 0 120 74', 'aria-hidden': 'true' }, ...kids), star = (x, y, s, fill) => svg('path', { d: 'M0-10 2-2 10 0 2 2 0 10-2 2-10 0-2-2z', transform: `translate(${x} ${y}) scale(${s})`, fill });
const oval = (cx, cy, rx, ry, fill, turn = 0) => svg('ellipse', { cx, cy, rx, ry, fill, transform: `rotate(${turn} ${cx} ${cy})` }), path = (d, fill) => svg('path', { d, fill });
const PICS = {
  cocoa: () => mugPic(DRINKS[0]),
  sky: () => pic(...[[34, 31, 24, '#ffcf4a'], [87, 25, 18, '#ff7466'], [73, 55, 13, '#7fdcff']].flatMap(([x, y, R, stroke]) => Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 + R, p = (k) => `${(x + Math.cos(a) * R * k).toFixed(1)} ${(y + Math.sin(a) * R * k).toFixed(1)}`; return svg('path', { d: `M${p(0.38)}L${p(i % 2 ? 1 : 0.78)}`, stroke, 'stroke-width': 2.8, 'stroke-linecap': 'round' }); }))),
  gold: (name) => el('span', { class: 'sh-tag', text: name || 'You' }),
  trail: () => pic(...[[18, 61], [35, 51], [52, 58], [69, 46], [87, 50]].flatMap(([x, y], i) => [oval(x, y, 5.5, 3.4, 'rgba(255,255,255,.3)', -20), oval(x - 6.5, y + 2, 2.6, 2.3, 'rgba(255,255,255,.3)'), star(x + 3, y - 15 - (i % 2) * 5, 0.5 + i * 0.13, ['#ffd35c', '#fff3c4', '#bfe9ff'][i % 3])]), star(103, 26, 1.35, '#ffd35c'), star(20, 20, 0.45, '#bfe9ff'), star(62, 16, 0.5, '#ffd35c')),
  pet: () => pic(oval(41, 50, 4.6, 12, '#2d3654', 22), oval(79, 50, 4.6, 12, '#2d3654', -22), oval(52, 71, 7, 3, '#f0993c'), oval(68, 71, 7, 3, '#f0993c'), oval(60, 52, 18, 19, '#2d3654'), oval(60, 54, 13, 16, '#fff8ea'), oval(60, 25, 14.5, 14, '#2d3654'), oval(54.4, 26, 7, 7.6, '#fff8ea'), oval(65.6, 26, 7, 7.6, '#fff8ea'), oval(55.6, 25, 2, 2.2, '#15161f'), oval(64.4, 25, 2, 2.2, '#15161f'), path('M56 29.5h8l-4 5.5z', '#f0993c'),
    svg('rect', { x: 45, y: 36.5, width: 30, height: 7, rx: 3.5, fill: '#cf3b33' }), svg('rect', { x: 65, y: 40, width: 7, height: 14, rx: 2, fill: '#cf3b33' }), path('M48 14Q56-3 72 6L72 14z', '#cf3b33'), svg('rect', { x: 45.5, y: 11.5, width: 29, height: 6, rx: 3, fill: '#ffffff' }), oval(73, 7, 3.6, 3.6, '#ffffff')),
  wish: () => pic(path('M0 53q10-7 20 0t20 0 20 0 20 0 20 0 20 0V74H0z', '#4fa9c4'), path('M0 61q10-6 20 0t20 0 20 0 20 0 20 0 20 0V74H0z', '#3f93ad'), oval(60, 27, 16.5, 16.5, '#c98d27'), oval(60, 26, 16, 16, '#f0bd4c'), oval(60, 26, 12, 12, '#ffe19a'), star(60, 26, 0.95, '#c98d27'), ...[[37, 41], [83, 41], [44, 32], [78, 33]].map(([x, y]) => oval(x, y, 2.4, 3.4, '#8fd3e6'))),
};

export function createLoungeUI(app) {
  // ───────── the piano ─────────
  const songs = [...app.carols.map(c => ({ name: c.name, notes: c.notes.filter(n => n[0]).map(n => Math.round(69 + 12 * Math.log2(n[0] / 440))) })), ...MORE];
  const chips = el('div', { class: 'pi-songs', role: 'group', 'aria-label': 'Learn a tune' }), hint = el('p', { class: 'pi-hint', role: 'status' }), bar = el('i'), keysBox = el('div', { class: 'pi-keys' });
  const pi = el('div', { id: 'piano', class: 'hidden', role: 'dialog', 'aria-label': 'The piano' }, el('header', {}, chips, el('button', { type: 'button', class: 'icon', 'aria-label': 'Get up from the piano', text: '✕', onclick: () => app.getUp() })), el('div', { class: 'pi-line' }, hint, el('span', { class: 'pi-bar' }, bar)), el('div', { class: 'pi-felt' }), keysBox); document.body.append(pi);
  let open = false, lo = 60, hi = 77, song = -1, step = 0, shift = 0, out = [], timer = 0; const keyEl = new Map(), held = new Map();

  function layout() {
    const w = innerWidth, n = Math.max(11, Math.min(22, Math.floor(Math.min(w, 1100) / (w < 640 ? 35 : 40)))), first = n >= 18 ? 48 : 60, whites = []; for (let m = first; whites.length < n; m++) if (!BLACK.includes(m % 12)) whites.push(m);
    lo = first; hi = whites[n - 1]; keyEl.clear(); keysBox.replaceChildren(...whites.map((m) => { const k = el('div', { class: 'wk', 'data-m': m, title: NAMES[m % 12] }, m % 12 === 0 ? el('small', { text: 'C' }) : null); keyEl.set(m, k); return k; }));
    whites.forEach((m, i) => { if (i < n - 1 && whites[i + 1] - m === 2) { const k = el('div', { class: 'bk', 'data-m': m + 1, style: `left:${(i + 1) / n * 100}%;width:${62 / n}%`, title: NAMES[(m + 1) % 12] }); keyEl.set(m + 1, k); keysBox.append(k); } });
    if (song >= 0) learn(song);
  }
  function learn(i) {                                          // move the tune up or down until it fits on these keys, with as few black keys as possible
    song = i; step = 0; if (i >= 0) { const N = songs[i].notes, a = Math.min(...N), b = Math.max(...N); let best = null; for (let s = lo - a; s <= hi - b; s++) { const cost = N.filter(m => BLACK.includes((m + s) % 12)).length * 3 + Math.abs(s % 12 ? 6 : 0) + Math.abs(a + s - lo) * 0.1; if (!best || cost < best[0]) best = [cost, s]; } shift = best ? best[1] : 0; }
    paintSong();
  }
  function paintSong() {
    chips.replaceChildren(...[-1, ...songs.keys()].map(i => el('button', { type: 'button', class: i === song ? 'on' : '', 'aria-pressed': String(i === song), text: i < 0 ? 'Just play' : songs[i].name, onclick: () => learn(i) })));
    const on = chips.children[song + 1]; on?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: app.reduced ? 'auto' : 'smooth' });
    const N = song >= 0 ? songs[song].notes : null; hint.textContent = N ? (step ? `${step} of ${N.length}` : 'Press the key that lights up') : 'Everybody in the room can hear you'; bar.style.width = N ? `${step / N.length * 100}%` : '0';
    for (const k of keyEl.values()) k.classList.remove('next', 'then'); if (N && step < N.length) { keyEl.get(N[step] + shift)?.classList.add('next'); if (N[step + 1] !== N[step]) keyEl.get(N[step + 1] + shift)?.classList.add('then'); }
  }
  function press(m) {
    if (!keyEl.has(m)) return; const k = keyEl.get(m); k.classList.remove('down'); void k.offsetWidth; k.classList.add('down'); if (app.sound()) pianoNote(app.ac(), m); app.played(m);
    const now = performance.now(); if (!out.length) { out.t = now; timer = setTimeout(flush, 130); } if (out.length < 22) out.push(m, Math.round(now - out.t));
    if (song >= 0 && m === songs[song].notes[step] + shift) { step++; if (step >= songs[song].notes.length) { const name = songs[song].name; paintSong(); hint.textContent = `That was ${name}. Bravo!`; app.finished(name); song = -1; setTimeout(() => { if (song < 0) paintSong(); }, 3500); } else paintSong(); }
  }
  const lift = (m) => keyEl.get(m)?.classList.remove('down');
  function flush() { timer = 0; if (out.length) app.send({ t: 'piano', n: out }); out = []; }
  const at = (e) => { const k = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-m]'); return k && keysBox.contains(k) ? +k.dataset.m : null; };
  keysBox.addEventListener('pointerdown', (e) => { e.preventDefault(); const m = at(e); if (m === null) return; held.set(e.pointerId, m); press(m); });
  addEventListener('pointermove', (e) => { if (!held.has(e.pointerId)) return; const m = at(e), was = held.get(e.pointerId); if (m === was) return; if (was !== null) lift(was); held.set(e.pointerId, m); if (m !== null) press(m); });   // slide along the keys
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (held.has(e.pointerId)) { const m = held.get(e.pointerId); if (m !== null) lift(m); held.delete(e.pointerId); } });
  keysBox.addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('resize', () => { if (open) layout(); });
  function show() { if (open) return; open = true; pi.classList.remove('hidden'); layout(); if (song < 0) paintSong(); app.onOpen('piano', true); if (app.sound()) app.ac().resume?.(); }
  function hide() { if (!open) return; open = false; pi.classList.add('hidden'); held.clear(); if (timer) { clearTimeout(timer); flush(); } app.onOpen('piano', false); }
  function key(e) {                                            // returns true if the piano used it
    if (!open || e.ctrlKey || e.metaKey || e.altKey) return false; const k = e.key.toLowerCase(); if (k === 'escape') { app.getUp(); return true; } if (!(k in PC)) return false;
    e.preventDefault(); if (e.repeat) return true; const m = Math.max(lo, 60) + PC[k]; press(m); addEventListener('keyup', function up(u) { if (u.key.toLowerCase() === k) { lift(m); removeEventListener('keyup', up); } }); return true;
  }

  // ───────── the drinks ─────────
  const grid = el('div', { class: 'dr-grid' }), back = el('button', { type: 'button', class: 'ghost', text: 'Put my mug back', onclick: () => { shut(); app.drink(null); } });
  const dr = el('div', { id: 'drinks', class: 'hidden' }, el('div', { class: 'dr-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Hot drinks' }, el('header', {}, el('h2', { text: 'Something warm?' }), el('button', { type: 'button', class: 'icon', 'aria-label': 'Close', text: '✕', onclick: () => shut() })), grid, back)); document.body.append(dr);
  grid.append(...DRINKS.map(d => el('button', { type: 'button', style: `--c:${d.cup}`, onclick: () => { shut(); app.drink(d.id); } }, mugPic(d), el('strong', { text: d.name }), el('small', { text: d.note }))));
  dr.addEventListener('pointerdown', (e) => { if (e.target === dr) shut(); });
  let menu = false;
  function serve(holding) { unpop(); menu = true; back.classList.toggle('hidden', !holding); dr.classList.remove('hidden'); app.onOpen('drinks', true); }
  function shut() { if (!menu) return; menu = false; dr.classList.add('hidden'); app.onOpen('drinks', false); }

  // ───────── one box for two more things: what is on television, and the little shop ─────────
  const sheet = el('div', { class: 'dr-box', role: 'dialog', 'aria-modal': 'true', tabindex: '-1' }), pop = el('div', { id: 'popup', class: 'hidden' }, sheet); document.body.append(pop);
  let what = '', sure = '', sureT = 0; const coin = () => el('i', { class: 'coin', 'aria-hidden': 'true' }), b = (text, cls, onclick, x = {}) => el('button', { type: 'button', class: cls, text, onclick, ...x });
  pop.addEventListener('pointerdown', (e) => { if (e.target === pop) unpop(); });
  function popup(k) { shut(); what = k; sure = ''; draw(); pop.classList.remove('hidden'); sheet.scrollTop = 0; sheet.focus({ preventScroll: true }); app.onOpen(k, true); }
  function unpop() { if (!what) return; const k = what; what = ''; pop.classList.add('hidden'); app.onOpen(k, false); }
  function draw() {
    if (!what) return; const keep = sheet.scrollTop, had = sheet.contains(document.activeElement) ? document.activeElement.dataset.f : null; sheet.className = 'dr-box is-' + what; sheet.setAttribute('aria-label', { tv: 'Who is playing', shop: 'The little shop', gallery: 'The gallery' }[what]);
    sheet.replaceChildren(...({ tv: tvKids, shop: shopKids, gallery: artKids }[what]()).flat(3).filter(Boolean)); sheet.scrollTop = keep; if (had) sheet.querySelector(`[data-f="${had}"]`)?.focus({ preventScroll: true });
  }
  const top = (title, ...more) => el('header', {}, el('h2', { text: title }), ...more, b('✕', 'icon', unpop, { 'aria-label': 'Close', 'data-f': 'x' }));
  function tvKids() {
    const air = app.onAir(), best = app.top().slice(0, 5);
    return [top('On TV'),
      air.length ? el('ul', { class: 'tv-list' }, ...air.map(a => { const gap = a.min - a.who.length; return el('li', { style: `--fc:${a.floor.color};--fi:${a.floor.ink}` }, el('i', { class: 'tv-ic', text: a.icon, 'aria-hidden': 'true' }),
        el('div', { class: 'tv-what' }, el('strong', { text: a.name }), el('small', { text: `Floor ${a.floor.n}, ${a.floor.name}` })), b(a.live ? '👀 Watch' : 'Join', 'tv-go', () => { unpop(); (a.live ? app.watch : app.join)(a.id); }, { 'data-f': a.id }),
        el('div', { class: 'tv-who' }, el('em', { class: a.live ? 'live' : '', text: a.live ? 'Playing' : gap > 0 ? `Waiting for ${gap} more` : 'Ready to start' }), ...a.who.map(s => el('span', {}, app.face(s, true), app.nameOf(s))))); }))
        : el('div', { class: 'tv-none' }, el('p', { text: 'Nobody is playing right now. When somebody starts a game, you see here who it is and where.' }), b('Take the lift', 'tv-go', () => { unpop(); app.lift(); }, { 'data-f': 'lift' })),
      best.length ? [el('h3', { text: 'Most wins' }), el('ol', { class: 'tv-top' }, ...best.map(w => el('li', {}, app.face(w.slot, true), el('span', { text: app.nameOf(w.slot) }), el('b', { text: `⭐ ${w.wins}` }))))] : null];
  }
  function artKids() {
    const list = app.gallery(), day = (ts) => new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    return [top('The gallery'), list.length ? el('div', { class: 'ga-grid' }, ...list.map(q => el('figure', {}, app.mini(q.d, 300), el('figcaption', {}, el('strong', { text: q.word }), el('small', { text: `${q.name}, ${day(q.ts)}` })))))
      : el('p', { class: 'sh-how', text: 'The best build of every round of Build It Together gets a frame here. The wall is still empty: go and build something!' })];
  }
  function shopKids() {
    const P = app.purse(), has = P.has || {}, coins = P.coins || 0, later = (k) => { sure = k; clearTimeout(sureT); sureT = setTimeout(() => { sure = ''; draw(); }, 3500); draw(); };
    const price = (i, go) => { const gap = i.price - coins, ask = sure === i.id;
      return el('button', { type: 'button', class: 'sh-buy' + (gap > 0 ? ' short' : '') + (ask ? ' ask' : ''), 'aria-label': `${i.name}, ${i.price} ${i.price === 1 ? 'coin' : 'coins'}`, 'data-f': i.id, onclick: () => (gap > 0 || (!ask && !i.go) ? later(i.id) : (sure = '', go())) }, ...(ask ? [gap > 0 ? `${gap} more to go` : 'Tap again to buy'] : [coin(), String(i.price)])); };
    const card = (i, button) => el('div', { class: 'sh-item', 'data-id': i.id }, el('div', { class: 'sh-pic' }, PICS[i.id](P.name)), el('strong', { text: i.name }), el('small', { text: i.note }), button);
    return [el('div', { class: 'sh-awning', 'aria-hidden': 'true' }), top('The little shop', el('span', { class: 'sh-sum' }, coin(), el('b', { text: String(coins) }), el('span', { class: 'sr', text: ' coins' }))),
      el('p', { class: 'sh-how', text: P.luck ? `🍀 Good luck: your next win pays ${PAY.win * PAY.luck} coins!` : `A win pays ${PAY.win} coins, and just playing pays ${PAY.play}.` }),
      el('div', { class: 'sh-grid' }, ...SHOP.map(i => card(i, i.id in has ? b(has[i.id] ? 'On' : 'Off', 'sh-own' + (has[i.id] ? ' on' : ''), () => app.send({ t: 'buy', id: i.id, on: has[i.id] ? 0 : 1 }), { role: 'switch', 'aria-checked': String(!!has[i.id]), 'aria-label': i.name, 'data-f': i.id }) : price(i, () => app.send({ t: 'buy', id: i.id })))),
        card({ id: 'wish', name: 'Good luck', note: 'Toss a coin in the fountain, and your next win pays double' }, price({ id: 'wish', name: 'Good luck', price: 1, go: true }, () => { unpop(); app.wish(); })))];
  }

  return { piano: show, serve, tv: () => popup('tv'), shop: () => popup('shop'), gallery: () => popup('gallery'), refresh: draw, key, isOpen: () => open || menu || !!what, playing: () => open, close: () => { hide(); shut(); unpop(); }, hide,
    hear(list, vol) { if (vol <= 0.02 || !app.sound()) return; for (let i = 0; i + 1 < list.length; i += 2) pianoNote(app.ac(), list[i], Math.max(0, list[i + 1]) / 1000 + 0.03, vol); } };
}
