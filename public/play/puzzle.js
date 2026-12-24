// Puzzle Rush on the phone: a Christmas picture printed on cardboard and cut into square pieces. Drag a piece onto another one (or tap both) until
// the picture is whole again; then the pieces melt together and it turns into a postcard with a stamp.
// Your own moves show at once. They are numbered, so the server notices when one got lost on the way, and then the phone sends it again.
import { el, fill, part, people, signed } from './kit.js?v=25';
import { NAMES, picture, small } from './puzzle-pictures.js?v=25';
import { LEVELS, SAYS, play, fits, right, unpack } from '../shared/puzzle.js';
export const css = true;

const CUT = -1000, DEAL = -650, GO = -80;                                              // before the start: when the picture is cut, when the pieces fly, when you may touch them
const PLACE = ['1st', '2nd', '3rd', '4th', '5th', '6th'], LIGHTS = ['#e0463c', '#f0b02c', '#3c9a58', '#3b7fc6', '#c9589b'];
const parts = (ms) => { const s = Math.round(ms / 1000); return [Math.floor(s / 60), s % 60]; };
const long = (ms) => (ms < 59950 ? (ms / 1000).toFixed(1) + ' seconds' : parts(ms)[0] + ' min ' + parts(ms)[1] + ' s');
const brief = (ms) => (ms < 59950 ? (ms / 1000).toFixed(1) + ' s' : parts(ms)[0] + ':' + String(parts(ms)[1]).padStart(2, '0'));
const set = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const art = (cls, html) => { const e = el('div', { class: cls, 'aria-hidden': 'true' }); e.innerHTML = html; return e; };
// paper torn along a ruler: the edge goes in and out a little
const TORN = (() => {
  let q = 11; const R = () => (q = q * 48271 % 2147483647) / 2147483647 * 0.9, N = 32, p = [], up = Array.from({ length: N }, (_, i) => i / N * 100), down = up.map(a => 100 - a);
  for (const a of up) p.push([a, R()]); for (const a of up) p.push([100 - R(), a]); for (const a of down) p.push([a, 100 - R()]); for (const a of down) p.push([R(), a]);
  return `polygon(${p.map(([x, y]) => x.toFixed(2) + '% ' + y.toFixed(2) + '%').join(',')})`;
})();
const MARK = `<svg viewBox="60 0 90 76"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="112" cy="38" r="34"/><circle cx="112" cy="38" r="24"/><path d="M112 23v30M99 30.5l26 15M125 30.5l-26 15"/>${[17, 31, 45, 59].map(y => `<path d="M62 ${y}q9.5 -8 19 0t19 0"/>`).join('')}</g></svg>`;
const LENS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="10" cy="10" r="6.2"/><path d="M15 15l5.5 5.5"/></svg>';
const STAR = '<svg viewBox="-12 -12 24 24" width="40" height="40"><path d="M0-10 2.9-3.6 9.8-2.9 4.6 1.7 6.1 8.5 0 5-6.1 8.5-4.6 1.7-9.8-2.9-2.9-3.6Z" fill="#f0b02c" stroke="#b97a12" stroke-width="1" stroke-linejoin="round"/></svg>';

export default (ctx) => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, tone = (...a) => ctx.sound.tone(...a);
  let v = null, me = -1, L = LEVELS[0], side = 3, all = 9, round = -1, home = null, tiles = [], ang = [];      // tiles[k] = the piece that belongs in place k
  let mine = null, sent = [], no = 0, again = 0;                                       // my pieces with all my moves, and the moves that are not confirmed yet
  let eye = -1, wish = -1, picked = -1, held = null, peeking = false, peekT = 0, last = 0, lay = '', shown = 0, step = '', shut = false, W = 0, run = '', wire = '';

  const shot = el('span', { class: 'pz-shot' }), mini = el('button', { type: 'button', class: 'pz-mini', 'aria-label': 'Hold to see the finished picture large' }, shot, el('span', { class: 'pz-hold', text: 'hold to look' }), art('pz-lens', LENS));
  const count = el('small', { class: 'pz-no' }), head = el('b', { class: 'pz-head', 'aria-live': 'polite' }), note = el('p', { class: 'pz-note' });
  const bed = el('div', { class: 'pz-bed' }), torn = el('i'), cap = el('div', { class: 'pz-cap' }), stamp = part(el('div', { class: 'pz-stamp' })); torn.style.clipPath = TORN;
  const stage = el('div', { class: 'pz-stage', role: 'group', 'aria-label': 'The pieces' }, el('div', { class: 'pz-card' }, torn), el('div', { class: 'pz-print' }, el('div', { class: 'pz-tray' }), bed), cap, el('div', { class: 'pz-post' }, stamp.node), art('pz-mark', MARK));
  const goal = el('span', { class: 'pz-goal' }), string = art('pz-string', ''), runners = Array.from({ length: ctx.count() }, (_, i) => el('button', { type: 'button', class: 'pz-who', onclick: () => { wish = i === me ? -1 : i; draw(); } }, ctx.face(i), el('b')));
  const line = el('div', { class: 'pz-line', role: 'group', 'aria-label': 'How far everybody is' }, string, goal, ...runners), strip = people(ctx, ctx.count()), foot = el('div', { class: 'pz-foot' }, line, strip.node);
  const root = el('div', { class: 'p-root pz' }, el('div', { class: 'pz-top' }, mini, el('div', { class: 'pz-words' }, count, head, note)), stage, foot);

  // ── what the server says
  function update(g, pub, own) {
    v = own || g; me = v.me ?? -1; L = LEVELS[v.r]; side = L.side; all = side * side;
    if (v.r !== round) begin();
    if (me >= 0) sync();
    draw();
  }
  function begin() {
    end(null, false); round = v.r; home = { o: Array.from({ length: all }, (_, i) => i), t: Array(all).fill(0) }; mine = null; sent = []; picked = wish = -1; tiles = []; lay = run = ''; fill(bed);
    const now = round; setTimeout(() => { if (!shut && round === now) { build(); draw(); } }, 30);      // the words first: painting the picture takes a moment
  }
  function build() {
    const px = Math.min(1080, Math.max(600, Math.ceil(stage.clientWidth * Math.min(3, devicePixelRatio || 1) / 60) * 60)), big = picture(v.pic, px), u = big.width / side, more = Math.round(u * 0.015), q = more / u * 100;
    big.className = 'pz-whole'; ang = Array(all).fill(0);
    tiles = home.o.map(k => {                                                          // every piece is cut a little too large, so that there is no gap where two of them grow together
      const c = document.createElement('canvas'); c.width = c.height = u + more * 2; c.getContext('2d').drawImage(big, more - k % side * u, more - Math.floor(k / side) * u); c.style.cssText = `left:${-q}%;top:${-q}%;width:${100 + q * 2}%;height:${100 + q * 2}%`;
      const e = el('button', { type: 'button', class: 'pz-t' }, el('i', { class: 'pz-s' }), el('span', { class: 'pz-f' }, c, el('i', { class: 'pz-e' }))); e.style.setProperty('--k', k); return e;
    });
    bed.style.setProperty('--n', side); fill(bed, ...tiles, big); fill(shot, small(v.pic, 320)); fill(goal, small(v.pic, 108)); set(cap, NAMES[v.pic[0]]);
  }
  // the server's pieces, and on top of that my moves it has not seen yet
  function sync() {
    sent = v.done[me] !== null || v.phase === 'show' ? [] : sent.filter(m => m.n > v.seq); mine = { o: unpack(v.b[me]), t: v.t ? unpack(v.t[me]) : Array(all).fill(0) };
    for (const m of sent) play(mine, m); no = sent.length ? sent[sent.length - 1].n : v.seq;
  }
  const clock = () => ctx.now() - v.from, whole = () => !!mine && v.phase === 'play' && right(mine) === all, ready = () => me >= 0 && (v.done[me] !== null || whole());
  const can = () => tiles.length > 0 && me >= 0 && eye === me && !!mine && !v.out[me] && !peeking && !ready() && (v.phase === 'play' || (v.phase === 'look' && clock() > GO));
  const fixed = (i) => clock() > L.hint && fits(mine, i);                              // lies where it belongs, and by now the phone may show it: nobody can drag it away by accident

  // ── drawing. Runs with every message and a few times a second, and only touches what is different
  function draw() {
    if (!v) return; const t = clock(), over = v.phase === 'show', done = ready(), open = (i) => !v.out[i] && v.done[i] === null;
    if (me >= 0 && !done) { eye = me; wish = -1; } else if (wish >= 0 && !v.out[wish]) eye = wish; else if (me >= 0) eye = me;
    else if (eye < 0 || !open(eye)) eye = v.b.map((_, i) => i).filter(open).sort((a, b) => v.right[b] - v.right[a])[0] ?? v.order[0] ?? 0;
    const card = over || (v.phase === 'play' && (v.done[eye] !== null || (eye === me && done))), marks = card || eye !== me || t > L.hint, still = v.phase === 'look' && t < DEAL, now = card ? 'card' : v.phase === 'look' ? (t < CUT ? 'see' : 'deal') : 'play';
    if (picked >= 0 && (!can() || fixed(picked))) picked = -1;
    if (held && !can()) end(null, false);
    if (card && step !== 'card') stage.style.setProperty('--wait', shown === all ? '.28s' : '.7s');
    const cls = `pz-stage ${now}${peeking ? ' peek' : ''}${can() ? ' on' : ''}`; if (stage.className !== cls) stage.className = cls;
    const b = card || still || !mine && eye === me ? home : eye === me ? mine : { o: unpack(v.b[eye]), t: v.t ? unpack(v.t[eye]) : home.t }, key = [b.o, b.t, marks, picked].join('|');
    if (tiles.length && key !== lay) { lay = key; put(b, marks); }
    if (now !== step) { hear(now, over); step = now; }
    words(t, over, done);
    const s = over ? v.order[0] ?? -1 : eye; stamp([card, s, s < 0 ? null : v.done[s]], () => (!card ? [] : [s < 0 ? art('pz-pic', STAR) : el('span', { class: 'pz-pic' }, ctx.face(s)), el('b', { text: s < 0 || v.done[s] === null ? 'air mail' : brief(v.done[s]) })]));
    foot.classList.toggle('sum', over); if (over) strip.draw((i) => ({ note: v.score[i], badge: v.gain[i] ? signed(v.gain[i]) : null, on: i === v.order[0], dim: v.out[i] })); else runs(t, done);
  }
  function put(b, marks) {
    const ok = b.o.map((_, i) => marks && fits(b, i)); shown = right(b);
    b.o.forEach((k, i) => {
      const e = tiles[k], x = i % side, y = Math.floor(i / side), near = { t: y && ok[i - side], b: y < side - 1 && ok[i + side], l: x && ok[i - 1], r: x < side - 1 && ok[i + 1] };
      ang[k] += ((b.t[i] - ang[k]) % 4 + 4) % 4; e.children[1].style.transform = `rotate(${ang[k] * 90}deg)`;      // only ever turns forwards
      if (!held?.on || held.k !== k) e.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
      e.style.setProperty('--z', y + 1); for (const d in near) e.style.setProperty('--j' + d, ok[i] && near[d] ? 1 : 0);      // two that belong together and lie side by side lose the edge between them
      e.classList.toggle('in', ok[i]); e.classList.toggle('up', picked === i); e.setAttribute('aria-label', `Row ${y + 1}, column ${x + 1}${b.t[i] ? ', turned' : ''}${ok[i] ? ', in the right place' : ''}${picked === i ? ', picked up' : ''}`);
    });
  }
  function words(t, over, done) {
    const n = v.b.length, first = v.order[0] ?? -1, next = LEVELS[v.r + 1], name = ctx.name; let h, p;
    if (v.phase === 'look') { h = 'Have a good look'; p = `In a moment it falls into ${all} pieces${L.turned ? ', and some of them turn' : ''}.`; }
    else if (over) {
      h = n < 2 ? (first < 0 ? 'Time is up' : `Done in ${long(v.done[0])}`) : first < 0 ? 'Nobody finished this one' : `${first === me ? 'You were' : name(first) + ' was'} first`;
      p = [first >= 0 && n > 1 ? `In ${long(v.done[first])}.` : '', me < 0 || me === first ? '' : v.done[me] !== null ? `You took ${long(v.done[me])}.` : `You had ${v.right[me]} of ${all} in place.`, next ? `Next: ${next.side ** 2} pieces${next.turned ? ', and some are turned' : ''}.` : 'That was the last picture.'].filter(Boolean).join(' ');
    } else if (eye !== me) { h = v.done[eye] !== null ? `${name(eye)} is done` : `${name(eye)}’s pieces`; p = (v.done[eye] !== null ? `In ${long(v.done[eye])}.` : `${v.right[eye]} of ${all} are in the right place.`) + (me >= 0 ? ' Tap your own face to go back.' : n > 1 ? ' Tap a face to look at somebody else.' : ''); }
    else if (done) {
      const at = v.order.indexOf(me), busy = v.b.some((_, i) => i !== me && !v.out[i] && v.done[i] === null);
      h = v.done[me] === null ? 'Done' : `Done in ${long(v.done[me])}`; p = n < 2 ? 'The picture is whole again.' : (at < 0 ? '' : at ? `You are ${PLACE[at]}.` : 'You were first.') + (busy ? ' Tap a face to see how they are doing.' : '');
    } else if (first >= 0) { h = `${name(first)} is done`; p = `Keep going, every piece counts.${t > L.hint ? ` You have ${right(mine)} of ${all}.` : ''}`; }
    else if (t > L.hint) { h = `${right(mine)} of ${all} in place`; p = t < L.hint + 7000 ? 'Pieces in the right place stick together now.' : mine.t.some(Boolean) ? 'Tap a turned piece until it stands upright.' : 'Drag a piece onto another, or tap both.'; }
    else { h = 'Put it back together'; p = L.turned ? 'Some pieces are turned. Tap those until they stand upright.' : v.r ? 'Swap two pieces at a time until all of them fit.' : 'Drag a piece onto another to swap them, or tap both.'; }
    set(count, `Picture ${v.r + 1} of ${v.count} · ${all} pieces`); set(head, h); set(note, p);
  }
  // the string of lights: one lamp for every piece, and everybody's face walks along it towards the finished picture
  function runs(t, done) {
    if (!W) return; const tap = me < 0 || done, shy = me >= 0 && !done && t < L.hint;      // in the first seconds your own face waits: it would give away which pieces are right
    const has = (i) => (i === me && shy ? 0 : v.done[i] !== null ? all : i === me && mine ? right(mine) : v.right[i]), row = v.b.map((_, i) => i).filter(i => !v.out[i]).sort((a, b) => has(a) - has(b) || v.order.indexOf(b) - v.order.indexOf(a) || b - a);
    const key = JSON.stringify([W, all, row, row.map(has), v.order, tap, eye, shy]); if (key === run) return; run = key;
    const X = (k) => 24 + (W - 90) * k / all, u = (W - 8) / 4, Y = (x) => { const q = (x - 4) / u % 1; return 36 + 36 * q * (1 - q); };
    if (wire !== W + ':' + all) {
      wire = W + ':' + all; string.innerHTML = `<svg width="${W}" height="60"><path d="M4 36${`q${u / 2} 18 ${u} 0`.repeat(4)}" fill="none" stroke="#5d6b4a" stroke-width="2.2" stroke-linecap="round"/>${[0, 1, 2, 3, 4].map(i => `<circle cx="${4 + u * i}" cy="36" r="3.2" fill="#c79a4b"/>`).join('')}${home.o.map(k => { const x = X(k + 1); return `<g class="pz-b" style="--c:${LIGHTS[k % 5]}" transform="translate(${x.toFixed(1)} ${Y(x).toFixed(1)})"><circle cy="8" r="8"/><path d="M0 3.2c3.3 2.3 3.7 5.7 0 9.6c-3.7-3.9-3.3-7.3 0-9.6z"/><rect x="-1.9" width="3.8" height="4.2" rx="1"/></g>`; }).join('')}</svg>`;
    }
    const lit = has(tap ? eye : me); [...string.querySelectorAll('.pz-b')].forEach((e, i) => e.classList.toggle('on', i < lit));
    const gap = Math.min(37, (W - 90) / Math.max(1, row.length - 1)), xs = row.map(i => X(has(i))); for (let i = xs.length - 2; i >= 0; i--) xs[i] = Math.min(xs[i], xs[i + 1] - gap);
    if (xs[0] < 24) { xs[0] = 24; for (let i = 1; i < xs.length; i++) xs[i] = Math.max(xs[i], xs[i - 1] + gap); }
    runners.forEach((e, i) => {
      const at = row.indexOf(i), place = v.order.indexOf(i); e.hidden = at < 0; if (at < 0) return; e.disabled = !tap; e.className = 'pz-who' + (i === me ? ' me' : '') + (place >= 0 ? ' done' : '') + (tap && i === eye ? ' eye' : '');
      e.style.transform = `translate(${xs[at].toFixed(1)}px, ${(Y(xs[at]) - 37).toFixed(1)}px)`; set(e.lastChild, place >= 0 ? PLACE[place] : has(i) ? String(has(i)) : ''); e.setAttribute('aria-label', `${ctx.name(i)}, ${place >= 0 ? PLACE[place] : i === me && shy ? 'playing' : has(i) + ' of ' + all}`);
    });
  }
  function hear(now, over) {
    if (!step) return; if (now === 'deal') for (let i = 0; i < 6; i++) tone(260 + i % 3 * 70, 0.35 + i * 0.055, 0.035, 'triangle', 0.03);      // the pieces rattle
    if (now === 'card') { if (!over || ready()) ctx.chime(); tone(105, shown === all ? 1.15 : 1.55, 0.09, 'sine', 0.12); }                    // the stamp comes down
  }

  // ── my moves
  const click = (hz = 190) => { tone(hz, 0.11, 0.045, 'triangle', 0.09); tone(hz * 2.9, 0.115, 0.025, 'triangle', 0.03); }, lift = () => tone(430, 0, 0.03, 'triangle', 0.03);
  const fly = (k) => { const e = tiles[k]; if (!e) return; e.classList.add('fly'); clearTimeout(e.fly); e.fly = setTimeout(() => e.classList.remove('fly'), 270); };
  const shake = (k) => { tone(150, 0, 0.05, 'triangle', 0.04); if (!calm) tiles[k].animate([{ translate: '0' }, { translate: '-4px' }, { translate: '4px' }, { translate: '-2px' }, { translate: '0' }], 260); };
  function go(m) {
    const before = right(mine); if (!play(mine, m)) return; const x = { ...m, n: ++no, r: v.r }; sent.push({ ...x, at: performance.now() }); ctx.act(x);
    const ok = right(mine), more = ok > before && clock() > L.hint; click(m.k === 'turn' ? 240 : 190); if (more && ok < all) tone(392 * 2 ** (ok / all), 0.15, 0.16, 'triangle', 0.045); draw();
  }
  function swap(a, b) { fly(mine.o[a]); fly(mine.o[b]); go({ k: 'swap', a, b }); }
  function tap(i) {
    if (!can()) return; if (fixed(i)) return shake(mine.o[i]);
    if (picked >= 0 && picked !== i) { const a = picked; picked = -1; swap(a, i); } else if (picked === i) { picked = -1; draw(); } else if (mine.t[i]) go({ k: 'turn', i }); else { picked = i; lift(); draw(); }
  }
  const aim = (to) => { if (to === held.to) return; for (const i of [held.to, to]) if (i >= 0) tiles[mine.o[i]].classList.toggle('over', i === to); held.to = to; };
  function move(e) {
    const h = held; if (!h || e.pointerId !== h.id) return; const dx = e.clientX - h.x, dy = e.clientY - h.y, t = tiles[h.k]; h.far = Math.hypot(dx, dy);
    if (!h.on) { if (h.far < h.slack) return; h.on = true; if (picked >= 0) { picked = -1; draw(); } t.style.setProperty('--lift', h.lift + 'px'); t.classList.add('drag'); lift(); }
    const c = h.i % side, r = Math.floor(h.i / side), x = c + 0.5 + dx / h.u, y = r + 0.5 + (dy - h.lift / 2) / h.u, near = Math.min(x, y, side - x, side - y) > -0.4, q = (a) => Math.max(0, Math.min(side - 1, Math.floor(a))), to = near ? q(y) * side + q(x) : -1;
    t.style.transform = `translate(${(c * h.u + dx).toFixed(1)}px, ${(r * h.u + dy).toFixed(1)}px)`; aim(to >= 0 && to !== h.i && !fixed(to) ? to : -1);
  }
  function end(e, ok) {
    const h = held; if (!h || (e && e.pointerId !== h.id)) return; if (ok && h.on) move(e); const to = h.to; if (tiles.length && mine) aim(-1); held = null; tiles[h.k]?.classList.remove('drag', 'touch');
    if (h.on) { fly(h.k); lay = ''; if (ok && to >= 0 && can() && !fixed(h.i)) swap(h.i, to); else if (ok && h.far < 16) tap(h.i); if (v && tiles.length && !lay) draw(); } else if (ok) tap(h.i);
  }
  stage.addEventListener('pointerdown', (e) => {
    last = performance.now(); if (e.button || held) return; if (peeking) peek(false); if (!can()) return;
    const box = bed.getBoundingClientRect(), u = box.width / side, x = Math.floor((e.clientX - box.left) / u), y = Math.floor((e.clientY - box.top) / u), i = y * side + x, touch = e.pointerType !== 'mouse'; if (x < 0 || y < 0 || x >= side || y >= side) return;
    if (fixed(i)) return shake(mine.o[i]); try { stage.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ }
    held = { id: e.pointerId, i, k: mine.o[i], x: e.clientX, y: e.clientY, u, lift: touch ? Math.min(40, u * 0.45) : 5, slack: touch ? 8 : 4, far: 0, to: -1, on: false }; tiles[held.k].classList.add('touch');
  });
  stage.addEventListener('pointermove', move); stage.addEventListener('pointerup', (e) => { last = performance.now(); end(e, true); }); stage.addEventListener('pointercancel', (e) => end(e, false));
  stage.addEventListener('click', (e) => { if (wish >= 0) { wish = -1; return draw(); } const k = tiles.indexOf(e.target.closest?.('.pz-t')); if (k >= 0 && mine && performance.now() - last > 500) tap(mine.o.indexOf(k)); });      // the keyboard, or somebody whose phone reads the screen aloud
  stage.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -side, ArrowDown: side }[e.key], k = tiles.indexOf(document.activeElement); if (!d || k < 0 || !mine) return; const i = mine.o.indexOf(k) + d; e.preventDefault(); if (i >= 0 && i < all) tiles[mine.o[i]].focus(); });
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  // ── the small picture: hold it to see it large. A short tap keeps it there for a moment
  function peek(on) { clearTimeout(peekT); if (on === peeking) return; peeking = on; mini.classList.toggle('on', on); draw(); }
  let since = 0; const press = () => { since = performance.now(); peek(true); }, off = () => { const short = performance.now() - since < 300; clearTimeout(peekT); if (peeking) { if (short) peekT = setTimeout(() => peek(false), 1300); else peek(false); } };
  mini.addEventListener('pointerdown', (e) => { if (e.button) return; try { mini.setPointerCapture(e.pointerId); } catch { /* same */ } press(); }); mini.addEventListener('pointerup', off); mini.addEventListener('pointercancel', off); mini.addEventListener('blur', off);
  mini.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) press(); }); mini.addEventListener('keyup', off);
  mini.addEventListener('click', () => { if (performance.now() - since > 1200 && !peeking) { press(); peekT = setTimeout(() => peek(false), 2500); } });

  const beat = setInterval(() => {
    if (!v || !root.isConnected) return; const n = performance.now();
    if (sent.length && n > again && n - sent[0].at > 1500) { again = n + 900; for (const m of sent.slice(0, 6)) { const { at, ...x } = m; m.at = n; ctx.act(x); } }
    draw();
  }, 90), eyes = new ResizeObserver(() => { W = Math.round(line.clientWidth); if (v) draw(); }); eyes.observe(line);

  return {
    root, update,
    until: () => (v ? [v.phase === 'look' ? v.from : v.until, v.span] : 0),
    wants: () => !!v && v.phase === 'play' && me >= 0 && !v.out[me] && !ready(),
    refused(text) {
      if (text === SAYS.lost || text === SAYS.wait) { if (sent.length) sent[0].at = Math.min(sent[0].at, performance.now() - 1300); return true; }      // send it again in a moment
      if (text === SAYS.late) return true; sent = []; if (v && me >= 0) { sync(); draw(); } return false;
    },
    stop() { shut = true; clearInterval(beat); clearTimeout(peekT); eyes.disconnect(); },
  };
};

// after the game: tonight's postcards on a string
const hung = new Map();
export const result = (g, ctx) => ({
  kids: g.seen?.length ? [el('div', { class: 'pz-wall' }, g.seen.map(x => {
    const key = x.p.join(':'); if (!hung.has(key)) hung.set(key, small(x.p, 270)); if (hung.size > 6) hung.delete(hung.keys().next().value);
    return el('figure', { class: 'pz-hung' }, hung.get(key), el('figcaption', {}, el('b', { text: x.w < 0 ? 'Nobody' : ctx.name(x.w) }), x.w < 0 ? null : el('span', { text: brief(x.ms) })));
  }))] : [],
});
