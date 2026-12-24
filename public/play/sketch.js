// Draw & Guess on the phone. The page is 1000 × 1000 units on every screen; the artist's lines travel as small batches of points.
import { el, box, part, people, talk, typeLine, signed } from './kit.js?v=26';
const INKS = ['#23243a', '#d63a3a', '#ef8128', '#f3c52c', '#2f8a4e', '#8fce5c', '#8b5a3c', '#48a9de', '#2b50b4', '#8d51c4', '#f089ac', '#ffffff'], NAMES = ['black', 'red', 'orange', 'yellow', 'green', 'light green', 'brown', 'light blue', 'blue', 'purple', 'pink', 'eraser'];
const PENS = [7, 17, 42], FULL = 8600;

export default (ctx) => {
  const word = box('s-word'), wrap = el('div', { class: 's-wrap' }), cv = el('canvas', { 'aria-label': 'The drawing' }), over = part(el('div')), paper = el('div', { class: 's-paper' }, cv, over.node), tools = box('s-tools'), near = el('p', { class: 's-near', 'aria-live': 'polite' }), crowd = people(ctx, ctx.count());
  const chat = talk(ctx, { empty: 'Guesses show up here.' }), line = typeLine(ctx, { hint: 'What is it?', button: 'Guess', max: 40, onsend: (t) => { last = t; near.textContent = ''; return ctx.act({ k: 'guess', t }); } }); line.input.autocapitalize = 'off'; line.input.spellcheck = false;
  const root = el('div', { class: 'p-root p-sketch' }, word.node, wrap, tools.node, near, chat.node, line.node, crowd.node); wrap.append(paper);
  const g2 = cv.getContext('2d'); let v = null, lines = [], used = 0, ink = 0, pen = 1, size = 0, last = '', turn = -1, phase = '', heard = -1, todo = [], batch = null, sender = 0, mine = false, shownNear = 0;

  // ── the page
  const mid = (l, i) => [(l[i] + l[i + 2]) / 2, (l[i + 1] + l[i + 3]) / 2];
  function stroke(l, from = 2) {                              // l = [colour, width, x, y, x, y, …]; draws from point `from` on, with soft corners
    const k = cv.width / 1000; g2.setTransform(k, 0, 0, k, 0, 0); g2.strokeStyle = g2.fillStyle = INKS[l[0]] || INKS[0]; g2.lineWidth = l[1]; g2.lineCap = g2.lineJoin = 'round';
    if (l.length === 4) { g2.beginPath(); g2.arc(l[2], l[3], l[1] / 2, 0, 7); g2.fill(); return; }
    g2.beginPath(); let i = Math.max(2, from - 4); const a = i === 2 ? [l[2], l[3]] : mid(l, i - 2); g2.moveTo(...a);
    for (; i + 3 < l.length; i += 2) g2.quadraticCurveTo(l[i], l[i + 1], ...mid(l, i)); g2.lineTo(l[l.length - 2], l[l.length - 1]); g2.stroke();
  }
  function repaint() { g2.setTransform(1, 0, 0, 1, 0, 0); g2.fillStyle = '#ffffff'; g2.fillRect(0, 0, cv.width, cv.height); for (const l of lines) stroke(l); }
  function fit() { const s = Math.floor(Math.min(wrap.clientWidth - 4, wrap.clientHeight - 4)); if (s < 40 || s === size) return; size = s; cv.style.width = cv.style.height = s + 'px'; cv.width = cv.height = Math.round(s * Math.min(2, devicePixelRatio || 1)); repaint(); }
  const watch = new ResizeObserver(fit); watch.observe(wrap);
  function clear() { lines = []; used = 0; todo = []; batch = null; repaint(); }
  function apply(a) {
    if (a[0] === 4) { clear(); return; } if (a[0] === 3) { const l = lines.pop(); if (l) used -= l.length; repaint(); return; }
    if (a[0] === 1) { lines.push(a.slice(1)); used += a.length; stroke(lines[lines.length - 1]); } else if (lines.length) { const l = lines[lines.length - 1], n = l.length; l.push(...a.slice(1)); used += a.length; stroke(l, n); }
  }
  // other people's lines arrive ten times a second: they are drawn point by point in between, so it looks like a moving pen
  function flow() { if (!todo.length) return; const n = Math.max(1, Math.ceil(todo.length / 7)); for (const a of todo.splice(0, n)) apply(a); if (todo.length) requestAnimationFrame(flow); }
  function queue(a) { const idle = !todo.length; if (a[0] > 2) todo.push(a); else { const start = a[0] === 1; let i = start ? 5 : 1; if (start) todo.push(a.slice(0, 5)); for (; i < a.length; i += 2) todo.push([2, a[i], a[i + 1]]); } if (idle) requestAnimationFrame(flow); }

  // ── drawing with a finger
  const spot = (e) => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 1000), Math.round((e.clientY - r.top) / r.height * 1000)]; };
  const flush = () => { if (!batch || batch.length < 2) return; const a = batch; batch = [2]; for (let i = 0; i < a.length; i += 150) { const c = a.slice(i, i + 150); ctx.live(i ? [2, ...c] : c); } };
  cv.addEventListener('pointerdown', (e) => {
    if (!mine || v.phase !== 'draw' || batch) return; e.preventDefault(); if (used > FULL) { ctx.toast('The page is full. Undo something first.'); return; }
    cv.setPointerCapture(e.pointerId); const [x, y] = spot(e); batch = [1, ink, PENS[pen], x, y]; cv.dataset.id = e.pointerId; lines.push([ink, PENS[pen], x, y]); used += 5; stroke(lines[lines.length - 1]); clearInterval(sender); sender = setInterval(flush, 90);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!batch || String(e.pointerId) !== cv.dataset.id) return; const l = lines[lines.length - 1]; if (!l) return; const n = l.length;
    for (const q of e.getCoalescedEvents?.() || [e]) { const [x, y] = spot(q); if (Math.hypot(x - l[l.length - 2], y - l[l.length - 1]) < 5 || used > FULL + 300) continue; l.push(x, y); batch.push(x, y); used += 2; } if (l.length > n) stroke(l, n);
  });
  const lift = (e) => { if (!batch || String(e.pointerId) !== cv.dataset.id) return; clearInterval(sender); flush(); batch = null; }; cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);

  function draw() {
    const art = ctx.name(v.by), done = v.me !== undefined && v.got[v.me], show = v.phase === 'show', pick = v.phase === 'pick'; mine = v.me !== undefined && v.me === v.by; paper.classList.toggle('mine', mine && v.phase === 'draw');
    word([v.phase, v.by, v.mask, v.word, mine, v.turn], () => [ctx.face(v.by), el('div', {}, el('small', { text: mine ? (pick ? 'Your turn to draw' : show ? 'Time is up' : 'Draw this. No letters!') : pick ? 'Next artist' : show ? 'The word was' : `${art} is drawing` }), pick ? el('b', { text: mine ? 'Pick a word' : art }) : mine || show || done ? el('b', { text: v.word }) : el('b', { class: 'mask', text: v.mask })), el('span', { text: `${v.turn} / ${v.turns}` })]);
    if (over.node.parentNode !== (pick ? wrap : paper)) (pick ? wrap : paper).append(over.node); over.node.className = pick ? 's-over' : show ? 's-over end' : ''; over.node.hidden = v.phase === 'draw';
    over([v.phase, v.turn, mine, v.gain], () => (pick ? (mine ? [el('b', { text: 'What will you draw?' }), v.words.map((w, i) => ctx.btn(w, () => ctx.act({ k: 'pick', i })))] : [ctx.face(v.by), el('b', { text: `${art} is picking a word…` })])
      : show ? [el('b', { text: v.word }), el('span', { class: 'small', text: v.got.some(Boolean) ? `${v.got.filter(Boolean).length} of ${v.got.filter((x, i) => i !== v.by && !v.out[i]).length} got it${v.me !== undefined && v.gain[v.me] ? `, and you scored ${signed(v.gain[v.me])}` : ''}` : 'Nobody got that one!' })] : null));
    tools.node.hidden = !mine || v.phase !== 'draw'; if (mine) tools([ink, pen], () => [el('div', { class: 's-inks' }, INKS.map((c, i) => el('button', { type: 'button', class: i === ink ? 'on' : '', style: `--c:${c}`, 'aria-label': NAMES[i], title: NAMES[i], onclick: () => { ink = i; if (i === 11 && !pen) pen = 1; draw(); } }))),
      el('div', { class: 's-pens' }, PENS.map((w, i) => el('button', { type: 'button', class: i === pen ? 'on' : '', 'aria-label': ['thin', 'normal', 'thick'][i] + ' pen', onclick: () => { pen = i; draw(); } }, el('i', { style: `width:${[6, 12, 22][i]}px;height:${[6, 12, 22][i]}px` }))), ctx.btn('↶', () => { if (lines.length && !batch) { apply([3]); ctx.live([3]); } }, '', { 'aria-label': 'Undo' }), ctx.btn('Clear', () => { if (lines.length && !batch) { clear(); ctx.live([4]); } }, 'wide'))]);
    const guess = v.me !== undefined && !mine; line.node.hidden = !guess; line.lock(!!done || v.phase !== 'draw'); line.set(done ? 'You got it! Shh…' : v.phase === 'draw' ? 'What is it?' : 'Wait for the drawing…'); chat.node.hidden = mine && (pick || root.clientHeight < 560);
    crowd.draw((i) => (v.out[i] ? { dim: true, note: 'left' } : { note: String(v.score[i]), on: i === v.by, badge: i === v.by ? '✎' : show && v.gain[i] ? signed(v.gain[i]) : v.got[i] ? '✓' : '' })); requestAnimationFrame(fit);
  }
  return { root, until: () => [v.end, v.phase === 'pick' ? 12000 : v.phase === 'show' ? 5500 : v.time], wants: () => v?.phase === 'draw' && v.me !== undefined && v.me !== v.by && !v.got[v.me],
    live: (p, a) => { if (!mine) queue(a); }, extra: (x) => { lines = (x.ink || []).map(l => [...l]); used = lines.reduce((n, l) => n + l.length, 0); todo = []; repaint(); }, stop() { watch.disconnect(); clearInterval(sender); },
    update(g, pub, m) {
      v = m || g; if (v.turn !== turn) { if (turn >= 0 || v.phase === 'pick') clear(); turn = v.turn; chat.node.replaceChildren(); near.textContent = ''; last = ''; }
      if (v.phase !== phase) { phase = v.phase; clearInterval(sender); batch = null; if (phase === 'pick' && v.me === v.by) ctx.chime(); else if (phase === 'draw') ctx.blip(); else if (phase === 'show') ctx.pop(); }
      if (heard < 0) heard = v.n; for (const e of v.log) if (e.n > heard) { heard = e.n; if (e.k === 'got') { chat.add(el('p', { class: 'good' }, ctx.face(e.p, true), `${ctx.name(e.p)} got it!`)); if (ctx.name(e.p) === 'You') { ctx.chime(); near.textContent = ''; } else ctx.pop(); ctx.say(e.p, 'Got it!'); } else if (e.k === 'quit') chat.add(el('p', { class: 'news', text: `${ctx.name(e.p)} left the game` })); }
      chat.draw(v.chat); if (v.near && v.near !== shownNear) { shownNear = v.near; near.textContent = ''; requestAnimationFrame(() => { near.textContent = `“${last}” is very close!`; }); ctx.blip(); } draw();
    } };
};
