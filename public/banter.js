// Vetti Pechu ("idle talk"): the silly chat of the people who are in a game together. It has nothing to do with the group chat of the house:
// only who plays this round can open it, it is mostly ready-made lines (public/shared/banter.js), and it is empty again when the next round starts.
// The server decides who gets what (talkers in src/games/tables.js). This file shows it, over the game panel as well as over the action games.
import { el } from './ui.js?v=26';
import { fill, part } from './play/kit.js?v=26';
import { MOODS, NO_TYPING, MAX, linesFor, meaning } from './shared/banter.js?v=26';

// app: { send, face(slot, small), name(slot), my(), info, pub(id), ids, staged(), pop(), say(slot, text) }
export function createBanter(app) {
  const wide = matchMedia('(min-width: 900px) and (min-height: 501px)');           // enough room to leave it open next to the game
  let id = null, round = -1, lines = [], open = false, unread = 0, mood = '', sentAt = 0;
  const buttons = [];

  // ───────── the parts ─────────
  const who = el('span', { class: 'bt-who' }), log = el('div', { class: 'bt-log', role: 'log', tabindex: '0', 'aria-label': 'What was said' }), tabs = part(el('div', { class: 'bt-tabs', role: 'group', 'aria-label': 'Kinds of lines' })), list = part(el('div', { class: 'bt-lines' }));
  const input = el('input', { class: 'bt-input', placeholder: 'Or type your own…', 'aria-label': 'Type your own line', maxlength: String(MAX), autocomplete: 'off', enterkeyhint: 'send' }), go = el('button', { type: 'submit', class: 'bt-send', text: 'Send' });
  go.addEventListener('pointerdown', (e) => e.preventDefault());                   // keeps the phone's keyboard open
  const form = el('form', { class: 'bt-type', onsubmit: (e) => { e.preventDefault(); const t = input.value.trim(); if (t && send(t)) input.value = ''; } }, input, go);
  const note = el('p', { class: 'bt-note', text: 'Only ready-made lines while this game is running, so nobody gives anything away.' });
  const sheet = el('aside', { id: 'banter', class: 'hidden', tabindex: '-1', 'aria-label': 'Vetti Pechu: talk to the people in this game' },
    el('header', {}, el('div', {}, el('b', {}, 'Vetti Pechu', el('i', { lang: 'ta', text: 'வெட்டிப் பேச்சு' })), who), el('button', { type: 'button', class: 'bt-x', 'aria-label': 'Close the talk', text: '✕', onclick: () => close() })), log, tabs.node, list.node, form, note);
  const pops = el('div', { id: 'banterPops', 'aria-live': 'polite' }); document.body.append(sheet, pops);
  // with the keyboard up there is only room for what was said and the line you type
  input.addEventListener('focus', () => { sheet.classList.add('typing'); log.scrollTop = log.scrollHeight; }); input.addEventListener('blur', () => sheet.classList.remove('typing'));

  function button() {                                        // the yellow button: one in the head of the game panel, one at the top of an action game
    const b = el('button', { type: 'button', class: 'icon bt-open', title: 'Vetti Pechu: talk to the people in this game (T)', 'data-f': 'talk', onclick: () => { b.blur(); if (open) close(); else show(); } }, el('span', { 'aria-hidden': 'true', text: '😜' }), el('i', { class: 'badge' })); buttons.push(b); return b;
  }
  const inPanel = button(), inStage = button();
  function badge() { for (const b of buttons) { const n = b.lastChild; n.hidden = !unread; n.textContent = unread > 9 ? '9+' : unread; b.setAttribute('aria-label', `Talk to the people in this game${unread ? `, ${unread} new` : ''}`); b.setAttribute('aria-expanded', String(open)); } }

  // ───────── who can talk where ─────────
  const can = (q) => { const p = app.pub(q), i = p.players.indexOf(app.my()); return p.phase !== 'waiting' && p.players.length > 1 && i >= 0 && p.seats.includes(app.my()) && !p.g?.out?.[i]; };
  function sync() {                                          // after every change at a table
    const now = app.ids.find(can) || null, r = now ? app.pub(now).round : -1;
    if (now !== id || r !== round) { const moved = now !== id; id = now; round = r; lines = []; unread = 0; mood = ''; fill(log); pops.replaceChildren(); if (moved || !wide.matches) close(); }
    const bar = document.querySelector('#stage .st-top'); if (bar && inStage.parentNode !== bar) bar.insertBefore(inStage, bar.lastChild);
    inStage.hidden = !id; badge(); if (open) draw();
  }

  // ───────── drawing ─────────
  const row = (l, small) => { const slot = app.pub(id).players[l.p], mine = slot === app.my(), m = meaning(l.text); return el('p', { class: mine ? 'me' : '' }, app.face(slot, true), el('span', {}, el('b', { text: mine ? 'You' : app.name(slot) }), ' ', l.text, m ? el('small', { text: m }) : null)); };
  function add(l) { log.querySelector('.bt-empty')?.remove(); const near = log.scrollHeight - log.scrollTop - log.clientHeight < 60; log.append(row(l)); while (log.children.length > 30) log.firstChild.remove(); if (near) log.scrollTop = log.scrollHeight; }
  function draw() {
    if (!id) return; const p = app.pub(id), n = p.players.filter((s, i) => p.seats.includes(s) && !p.g?.out?.[i]).length, kinds = [{ id: 'game', icon: app.info[id].icon, name: 'This game', means: 'lines for this game', lines: linesFor(id) }, ...MOODS], M = kinds.find(k => k.id === mood) || kinds[0];
    const quiet = p.phase === 'playing' && NO_TYPING.includes(id); form.hidden = quiet; note.hidden = !quiet; if (quiet && document.activeElement === input) input.blur();
    const text = n > 1 ? `Only the ${n} of you in this game can see this` : 'Everybody else has left the game'; if (who.textContent !== text) who.textContent = text;
    tabs([id, M.id], () => kinds.map(k => el('button', { type: 'button', class: k === M ? 'on' : '', 'aria-pressed': String(k === M), 'aria-label': `${k.name}: ${k.means}`, onclick: () => { mood = k.id; draw(); list.node.scrollTop = 0; tabs.node.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }, el('span', { 'aria-hidden': 'true', text: k.icon }), k === M ? el('b', { text: k.name }) : null)));
    list([id, M.id], () => M.lines.map(l => { const [say, means] = Array.isArray(l) ? l : [l]; return el('button', { type: 'button', onclick: (e) => { e.currentTarget.blur(); if (send(say) && !wide.matches) close(); } }, say, means ? el('small', { text: means }) : null); }));
    if (!log.childElementCount) log.append(el('p', { class: 'bt-empty', text: 'Nobody has said anything yet. Tap a line and start!' }));
  }
  function show() { if (!id || open) return; open = true; unread = 0; pops.replaceChildren(); draw(); sheet.classList.remove('hidden'); log.scrollTop = log.scrollHeight; sheet.focus({ preventScroll: true }); badge(); }
  function close() { if (!open) return; open = false; input.blur(); if (sheet.contains(document.activeElement)) document.activeElement.blur(); sheet.classList.add('hidden'); badge(); }

  // ───────── saying and hearing ─────────
  function send(text) { if (!id || Date.now() - sentAt < 500) return false; const ok = app.send({ t: 'banter', id, text }) !== false; if (ok) sentAt = Date.now(); return ok; }
  function hear(m) {
    if (m.id !== id || m.round !== round || lines.some(l => l.n === m.line.n)) return; const l = m.line, slot = app.pub(id).players[l.p], mine = slot === app.my();
    lines.push(l); add(l); if (!mine) app.pop(); if (wide.matches && !app.staged()) app.say(slot, l.text);      // on a phone the panel covers the characters
    if (open) return; if (!mine) unread++; badge();
    const e = row(l); pops.append(e); while (pops.children.length > (innerWidth < 640 ? 2 : 3)) pops.firstChild.remove(); setTimeout(() => e.classList.add('gone'), 4200); setTimeout(() => e.remove(), 4600);
  }
  // the page was opened again, or the line was gone for a moment: what was said so far
  function load(q, talk) { sync(); if (q !== id || !talk) return; for (const l of talk) if (!lines.some(x => x.n === l.n)) { lines.push(l); add(l); } }

  // T opens it on a computer, Escape closes it (before anything behind it hears the key)
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (open && e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); }
    else if (!open && id && e.key.toLowerCase() === 't' && !e.repeat && !e.target.closest?.('input, textarea, select') && (app.staged() || inPanel.isConnected) && !document.querySelector('#modal:not(.hidden), .st-menu:not([hidden])')) { e.stopPropagation(); e.preventDefault(); show(); }
  }, true);

  return { here: () => id, wide: () => wide.matches, sync, hear, load, close, isOpen: () => open, button: (q) => (q === id ? inPanel : null) };
}
