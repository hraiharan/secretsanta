// The game panel: who is at the table, your cards, whose turn it is, and the buttons.
// The rules live on the server (src/games/). This file only shows what the server sent and sends back what you pressed.
import { el } from './ui.js?v=26';
import { fill, part, listed, rank } from './play/kit.js?v=26';
import { createBanter } from './banter.js?v=26';
import { createVoice } from './voice.js?v=26';

// ───────── shared looks: card colours, pictures and the race board (tabletop.js draws the same things in 3D) ─────────
export const SUIT = { r: { c: '#cf3b3b', name: 'red', mark: '●' }, g: { c: '#2c8a50', name: 'green', mark: '▲' }, y: { c: '#b97a08', name: 'gold', mark: '★' }, b: { c: '#2f86b8', name: 'ice blue', mark: '❄' }, w: { c: '#2b2c44', name: 'wild', mark: '✦' } };
export const FACE = { S: '⊘', R: '⇄', D: '+2', W: '✦', F: '+4' };
const FACE_NAME = { S: 'skip', R: 'turn back', D: 'draw two', W: 'wild', F: 'wild draw four' };
export const cardName = (c) => (c[0] === 'w' ? FACE_NAME[c[1]] : `${SUIT[c[0]].name} ${FACE_NAME[c[1]] || c[1]}`);
export const PICS = ['🎄', '🎅', '⛄', '🦌', '🎁', '🔔', '⭐', '🧦', '🍪', '🕯️', '🧣', '🛷', '🍭', '❄️', '🎶', '🧸', '🍊', '🏠'];
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RANK_WORD = ['ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king'];
const PIPS = ['♠', '♥', '♦', '♣'];
const rankSay = (x, r) => `${['', 'One', 'Two', 'Three', 'Four'][x]} ${RANK_WORD[r]}${x > 1 ? 's' : ''}`;
// the race board is a 15 × 15 grid; every cell is [row, column]
const RING = [];
{
  const go = (r0, c0, r1, c1) => { const n = Math.max(Math.abs(r1 - r0), Math.abs(c1 - c0)); for (let k = 0; k <= n; k++) RING.push([r0 + Math.sign(r1 - r0) * k, c0 + Math.sign(c1 - c0) * k]); };
  go(6, 1, 6, 5); go(5, 6, 0, 6); go(0, 7, 0, 7); go(0, 8, 5, 8); go(6, 9, 6, 14); go(7, 14, 7, 14); go(8, 14, 8, 9); go(9, 8, 14, 8); go(14, 7, 14, 7); go(14, 6, 9, 6); go(8, 5, 8, 0); go(7, 0, 6, 0);
}
const turnCell = ([r, c], side) => { for (let i = 0; i < side; i++) [r, c] = [c, 14 - r]; return [r, c]; };
export const RACE = { ring: RING, colors: ['#cf3b3b', '#2c8a50', '#b97a08', '#2f86b8'], stars: [8, 21, 34, 47],
  lane: (side) => [1, 2, 3, 4, 5].map(c => turnCell([7, c], side)),
  yard: (side, i) => turnCell([1.5 + (i >> 1) * 2, 1.5 + (i & 1) * 2], side),
  // where snowman i of a side stands; ones that got home line up in the middle
  cell: (side, at, i) => (at < 0 ? turnCell([1.5 + (i >> 1) * 2, 1.5 + (i & 1) * 2], side) : at <= 50 ? RING[(side * 13 + at) % 52] : at < 56 ? turnCell([7, at - 50], side) : turnCell([6.55 + i * 0.3, 6.1], side)) };

// app: { S, C, send, toast, say(slot, text), chime, blip, pop, nameOf(slot), face(slot), standUp(), onOpen(open), changed(id, pub), won(), join(id), stage }
// The four games of the hall are drawn in this file (VIEW, below). Every game up in the tower has a file of its own in play/, which is only
// loaded when somebody opens that game. Such a file makes one node per round and keeps it, so typing and drawing are never interrupted:
//   export default (ctx) => ({ root, update(g, pub, mine) })   and if it needs them: live(p, a), extra(x), until(g), quiet(), stop()
//   export const result = (g, ctx) => ({ title, kids })        what the lobby shows when the round is over
//   export const css = true                                    it has styles of its own in play/<id>.css
export function createGames(app) {
  const S = app.S, info = app.C.games, panel = document.querySelector('#game'), chip = document.querySelector('#gameChip');
  const empty = () => ({ phase: 'waiting', seats: [], players: [], winners: [], round: 0 }), tables = {};     // id → { pub, mine, ends, heard }. The server only sends tables where something is going on
  for (const id in info) tables[id] = { pub: empty(), mine: null, ends: 0, heard: 0, round: 0 };
  let shown = null, open = false, rules = false, picked = new Set(), wild = null, flipLock = 0, hush = 0;
  const my = () => S.me?.slot;
  const seatedAt = () => Object.keys(tables).find(id => tables[id].pub.seats.includes(my())) || null;
  const playingAt = () => Object.keys(tables).find(id => tables[id].pub.phase === 'playing' && tables[id].mine) || null;
  const floorOf = (id) => app.C.floors.find(f => f.games.includes(id)) || app.C.floors[0], title = (id) => info[id].tag || info[id].name;
  const send = (op, a) => app.send({ t: 'table', id: shown, op, a });
  let sentAt = 0;                                           // a double tap should not send the same move twice
  const act = (a) => { if (a.k !== 'jingle' && Date.now() - sentAt < 400) return; sentAt = a.k === 'jingle' ? 0 : Date.now(); send('act', a); };
  const btn = (text, onclick, cls = '', x = {}) => el('button', { type: 'button', class: cls, text, onclick, ...x });
  // the server's clock: every message says what time it is there, and the quickest message of the last few is the most exact one
  const clocks = []; let ahead = 0; const now = () => Date.now() + ahead;
  function setClock(t) { if (!t) return; clocks.push(t - Date.now()); if (clocks.length > 16) clocks.shift(); ahead = Math.max(...clocks); }

  // the silly talk of the people in one round (banter.js)
  const banter = createBanter({ send: app.send, face: app.face, name: app.nameOf, my, info, ids: Object.keys(info), pub: (id) => tables[id].pub, staged: () => staged(), pop: app.pop, say: app.say });
  // and the voice call of the same people (voice.js)
  const voice = createVoice({ send: app.send, face: app.face, name: app.nameOf, my, pub: (id) => tables[id].pub, toast: app.toast, blip: app.blip, ctx: app.sound.ctx, panelOpen: () => open, staged: () => staged(), opens: () => { if (!banter.wide()) banter.close(); } });
  const talkSync = () => { banter.sync(); voice.sync(banter.here()); };

  // ───────── messages from the server ─────────
  function setTable(id, pub, mine, first = false) {
    const t = tables[id] || (tables[id] = { heard: 0, round: -1, pub: empty() }), before = t.pub, wasMine = before.phase === 'playing' && t.mine && before.g?.turn === t.mine.me;
    setClock(pub.now); t.pub = pub; t.ends = pub.ms ? Date.now() + pub.ms : 0;
    if (mine !== undefined) t.mine = mine; else if (pub.phase !== 'playing' && pub.phase !== 'over') t.mine = null;
    if (pub.phase === 'playing' && !pub.players.includes(my())) t.mine = null;
    if (first) { t.heard = pub.g ? pub.g.n : 0; t.round = pub.round; }
    if (pub.round !== t.round) { t.round = pub.round; t.heard = 0; picked.clear(); wild = null; }
    if (pub.g) { for (const e of pub.g.log) if (e.n > t.heard) hear(id, pub, e); t.heard = pub.g.n; }
    if (!first && before.phase === 'playing' && pub.phase === 'over') finished(id, pub);
    if (!first && before.phase !== 'playing' && pub.phase === 'playing' && pub.players.includes(my())) app.begins();   // my round starts: the chat makes room
    app.changed(id, pub); talkSync();
    if (!VIEW[id]) run(id, !first && before.phase !== 'playing' && pub.phase === 'playing');
    return wasMine;
  }
  function onTable(m) { if (m.tv) { if (want !== m.id) return; tv = m.id; } setTable(m.id, m.pub, m.mine); if (m.mine !== undefined || !waitsForHand(m.id)) after(m.id); }
  // your own cards arrive right behind the table message: draw both at once
  const waitsForHand = (id) => { const p = tables[id].pub; return p.phase !== 'waiting' && p.players.includes(my()); };
  function onHand(m) {
    sentAt = 0; const t = tables[m.id]; if (!t) return; const was = t.turnWas; t.mine = m.view;
    const yours = t.pub.phase === 'playing' && !!m.view && m.view.turn === m.view.me; t.turnWas = yours;
    if (m.view?.hand) picked = new Set([...picked].filter(c => m.view.hand.includes(c))); if (!yours) { wild = null; if (m.id !== 'bluff') picked.clear(); }
    if (yours && !was) { app.blip(); if (!open && !staged()) app.toast(`Your turn at ${info[m.id].name}!`, () => show(m.id), 5000); }
    if (m.id === 'bluff' && t.pub.g?.last) { const key = t.pub.g.last.p + ':' + t.pub.g.n; if (t.lastKey !== key) { t.lastKey = key; hush = Date.now() + 2600; setTimeout(() => open && render(), 2700); } }
    if (!VIEW[m.id]) run(m.id, false);
    after(m.id);
  }
  // ───────── the television: watch a game live while your character stays where it is ─────────
  let want = null, tv = null;                              // want = the channel I asked for, tv = the channel that is really on (the server has answered)
  function tune(id) { if (playingAt() === id) { show(id); return; } endPlay(); want = id; tv = null; app.send({ t: 'watch', id }); show(id); }
  function untune() { if (!want) return; const id = want; want = tv = null; app.send({ t: 'watch' }); if (play?.id === id) endPlay(); }
  function closeTV(list) { untune(); hide(); if (list) app.television(); }
  function after(id) { talkSync(); if (open && shown === id) render(); syncChip(); }
  function onWelcome(list) {
    const here = new Set((list || []).map(x => x.id)); for (const id in tables) if (!here.has(id) && tables[id].pub.round + tables[id].pub.seats.length) setTable(id, empty(), null, true);
    if (want) app.send({ t: 'watch', id: want });          // the line was gone for a moment: ask for my channel again
    for (const x of list || []) { setTable(x.id, x.pub, x.mine, true); tables[x.id].turnWas = !!x.mine && x.mine.turn === x.mine.me; if (x.x) onExtra(x); if (x.talk) banter.load(x.id, x.talk); } voice.back(list); if (open) render(); syncChip();
  }
  function onError(m) { sentAt = 0; if (play?.api?.refused?.(m.text)) return; app.toast(m.text); if (open) render(); }

  // ───────── games with a file of their own ─────────
  // a game can bring a stylesheet of its own: play/<id>.css, with "export const css = true" in its file
  const styles = (id) => new Promise((ok) => { const l = el('link', { rel: 'stylesheet', href: `/play/${id}.css?v=26` }); l.onload = l.onerror = ok; document.head.append(l); });
  const mods = {}; let play = null, early = [];             // play = the round this phone is showing: { id, round, M, api }. early = fast messages that came in before the file was there
  function need(id) {
    if (mods[id]?.default) return mods[id]; if (VIEW[id] || info[id].soon) return null;
    if (!mods[id]) mods[id] = import(`./play/${id}.js?v=26`).then(async (m) => { await Promise.all([m.stage && app.stage.load(), m.css && styles(id)]); mods[id] = m; run(id, false); after(id); }).catch((e) => { console.error(e); delete mods[id]; app.toast('That game did not load. Check your internet and open it again.'); });
    return null;
  }
  const staged = () => !!(play?.M.stage && play.api.shown());
  function context(id) {
    const pub = () => tables[id].pub, slot = (i) => pub().players[i];
    return { id, info: info[id], C: app.C, now, el, btn, touch: app.touch, sound: app.sound, blip: app.blip, pop: app.pop, chime: app.chime, toast: app.toast, floor: floorOf(id),
      act: (a) => { const k = JSON.stringify(a); if (k === context.last && Date.now() - context.at < 350) return; context.last = k; context.at = Date.now(); const sent = app.send({ t: 'table', id, op: 'act', a }); if (!sent) context.last = null; return sent; },     // false = the line is gone, so a form keeps what was typed
      live: (a) => app.send({ t: 'live', id, a }), slot, me: () => tables[id].mine?.me ?? -1, name: (i) => pname(pub(), i), color: (i) => app.look(slot(i))?.shirt || '#c9c2b8', look: (i) => app.look(slot(i)),
      face: (i, small) => app.face(slot(i), small), say: (i, text) => { if (slot(i) !== null && slot(i) !== undefined) app.say(slot(i), text); }, count: () => pub().players.length, leave: () => app.standUp(), again: () => after(id), opts: () => pub().opts || {} };
  }
  function endPlay() { if (!play) return; const p = play; play = null; early = []; try { p.api.stop?.(); } catch (e) { console.error(e); } }
  // keep the running round up to date. It also runs while the panel is hidden, so no line of a drawing gets lost
  function run(id, fresh) {
    const t = tables[id], p = t.pub, here = p.seats.includes(my()) || (p.phase === 'playing' && !!t.mine) || tv === id, on = p.phase === 'playing' && here;
    if (play && play.id === id && (!on || play.round !== p.round)) { if (play.M.stage && p.phase === 'over' && here) { play.api.end(p.g, p, () => { if (play?.id === id) endPlay(); if (tables[id].pub.phase !== 'playing' && (p.seats.includes(my()) || tv === id)) show(id); else if (tv === id) run(id, false); }); return; } endPlay(); if (staged()) return; }
    if (!on) return; if (play && play.id !== id) endPlay();
    const M = need(id); if (!M) { if (fresh && t.mine && !open) show(id); return; }
    if (!play) {
      if (M.stage && !t.mine && p.players.includes(my()) && !p.g?.out?.[p.players.indexOf(my())]) return;                    // I am in this game, but my own view is still on its way (turn games send it right behind)
      const c = context(id); play = { id, round: p.round, M, api: M.stage ? app.stage.open(M, c, () => (tv === id ? closeTV(true) : show(id))) : M.default(c) };
      play.api.update(p.g, p, t.mine); for (const f of early.splice(0)) f(play.api);
      if (M.stage ? t.mine || tv === id : fresh) { if (M.stage) { if (open) hide(); play.api.show(); } else show(id); } return;
    }
    play.api.update(p.g, p, t.mine);
  }
  function onLive(m) { if (play?.id === m.id) play.api.live?.(m.p, m.a); else if (early.length < 400) early.push((api) => api.live?.(m.p, m.a)); }
  function onExtra(m) { if (play?.id === m.id) play.api.extra?.(m.x); else early.unshift((api) => api.extra?.(m.x)); }
  function onCall(m) { const n = floorOf(m.id); app.chime(); app.invite(m.slot, `${app.nameOf(m.slot)} is calling you!`, `Come and play ${title(m.id)}, floor ${n.n}, ${n.name}.`, () => app.join(m.id)); }
  const pname = (pub, i) => (pub.players[i] === my() ? 'You' : pub.players[i] === null || pub.players[i] === undefined ? 'Someone' : app.nameOf(pub.players[i]));
  const cardsN = (n) => (n === 1 ? '1 card' : `${n} cards`);
  function phrase(pub, e) {
    const a = pname(pub, e.p), you = a === 'You', q = e.q === undefined ? '' : pname(pub, e.q), qq = q === 'You' ? 'you' : q, v = (one, many) => `${a} ${you ? many : one}`;
    switch (e.k) {
      case 'play': return `${v('plays', 'play')} ${cardName(e.card)}${e.card[0] === 'w' ? ` and ${you ? 'pick' : 'picks'} ${SUIT[e.color].name}` : ''}`;
      case 'draw': return `${v('draws', 'draw')} ${e.x === 1 ? 'a card' : e.x + ' cards'}`;
      case 'skip': return `${v('misses', 'miss')} a turn`;
      case 'jingle': return `${v('says', 'say')} “Jingle!”`;
      case 'catch': return `${v('caught', 'caught')} ${qq} not saying “Jingle!” (+2)`;
      case 'quit': return `${a} left the game`;
      case 'pair': return `${v('found', 'found')} a pair: ${PICS[e.pic]}`;
      case 'miss': return `${a}: no match`;
      case 'slow': return `${v('was', 'were')} too slow`;
      case 'claim': return `${v('says', 'say')}: “${rankSay(e.x, e.rank)}”`;
      case 'call': return e.lie ? `${v('calls', 'call')} bluff, and it was! ${q} ${q === 'You' ? 'take' : 'takes'} ${cardsN(e.x)}` : `${v('calls', 'call')} bluff, but it was true. ${v('takes', 'take')} ${cardsN(e.x)}`;
      case 'believe': return `${v('believes', 'believe')} ${qq}`;
      case 'roll': return `${v('rolls', 'roll')} a ${e.x}`;
      case 'bump': return `${v('sends', 'send')} ${qq === 'you' ? 'your' : qq + '\'s'} snowman back to the start!`;
      case 'home': return `${v('gets', 'get')} a snowman home`;
      case 'sixes': return `Three sixes in a row: ${v('misses', 'miss')} the rest of the turn`;
      default: return '';
    }
  }
  function hear(id, pub, e) {                                // a new move: characters say the fun ones out loud
    const slot = pub.players[e.p], here = open && shown === id;
    const line = { jingle: 'Jingle!', catch: 'Caught you!', call: 'Bluff!', claim: e.k === 'claim' ? rankSay(e.x, e.rank) : '', pair: e.k === 'pair' ? `${PICS[e.pic]} Got it!` : '', bump: 'Off you go!', home: 'Home!', roll: e.k === 'roll' && e.x === 6 ? 'A six!' : '' }[e.k];
    if (line && slot !== null && slot !== undefined) app.say(slot, line);
    if (here) app.pop();
  }
  function finished(id, pub) {
    if (pub.winners.includes(my())) app.won();
    if ((open && shown === id) || staged()) return;             // an action game shows its own ending
    if (pub.players.includes(my()) && pub.winners.length) app.toast(`${pub.winners.map(app.nameOf).join(' and ')} won ${info[id].name}!`, () => show(id));
  }

  // for the television in the common room: every table where people are playing or waiting
  function onAir() {
    return Object.keys(tables).flatMap((id) => { const p = tables[id].pub, live = p.phase === 'playing', who = live ? p.players.filter(s => p.seats.includes(s)) : p.seats, I = info[id]; return who.length ? [{ id, live, who, floor: floorOf(id), icon: I.icon, name: I.name, min: I.min }] : []; })
      .sort((a, b) => b.live - a.live || b.who.length - a.who.length);
  }

  // ───────── opening and closing ─────────
  function show(id) {
    if (play?.id === id && play.M.stage && (tables[id].mine || tv === id)) { play.api.show(); return; }                 // an action game fills the whole screen
    if (shown !== id) { picked.clear(); wild = null; rules = false; sure = ''; } shown = id; open = true; panel.classList.remove('hidden'); need(id); app.onOpen(true); render(); syncChip();
  }
  function hide() { if (!open) return; open = false; banter.close(); panel.classList.add('hidden'); app.onOpen(false); syncChip(); document.activeElement?.blur?.(); }
  function sitDown(id) { shown = id; app.send({ t: 'table', id, op: 'sit' }); show(id); }
  function getUp() { untune(); const id = seatedAt(); if (id) app.send({ t: 'table', id, op: 'leave' }); endPlay(); hide(); }     // called when your character stands up
  function syncChip() {
    const id = seatedAt(), t = id && tables[id], mineNow = t && t.pub.phase === 'playing' && t.mine && (play?.id === id && play.api.wants ? play.api.wants() : t.mine.turn === t.mine.me);
    chip.hidden = open || !id || staged(); if (id) chip.textContent = mineNow ? `${info[id].icon} Your turn: ${title(id)}` : `${info[id].icon} Back to ${title(id)}`;
    chip.classList.toggle('turn', !!mineNow); voice.draw();
  }
  chip.onclick = () => { const id = seatedAt(); if (id) show(id); };

  // ───────── drawing the panel ─────────
  const head = part(el('header')), bar = el('div', { class: 'g-bar', 'aria-hidden': 'true' }, el('i')), body = el('div', { class: 'g-body' }), feet = part(el('footer')); panel.append(head.node, bar, body, feet.node);
  function render() {
    const t = tables[shown]; if (!t) return; const p = t.pub, I = info[shown], old = !!VIEW[shown], hand = body.querySelector('.hand'), keep = hand ? hand.scrollTop : 0, f = floorOf(shown);
    const focus = document.activeElement?.closest?.('#game') ? document.activeElement.dataset.f : null, playing = p.phase === 'playing', mine = playing ? t.mine : null, own = playing && !old;
    panel.style.setProperty('--fc', f.color); panel.style.setProperty('--fi', f.ink); panel.classList.toggle('tall', own && !need(shown)?.stage); panel.dataset.game = shown;
    head([shown, rules, playing, own, !!banter.button(shown)], () => [el('div', {}, el('span', { class: 'kicker', text: f.name }), el('h2', { text: own ? title(shown) : I.name })), own ? el('time', { class: 'g-time' }) : null, banter.button(shown),
      btn('?', () => { rules = !rules; render(); }, 'icon' + (rules ? ' on' : ''), { 'aria-label': 'How to play', 'aria-expanded': rules ? 'true' : 'false', 'data-f': 'rules' }), btn('✕', () => closeTV(false), 'icon', { 'aria-label': 'Hide this panel', 'data-f': 'close' })]);
    body.className = 'g-body' + (playing ? ' g-' + shown : ''); const how = rules ? el('ul', { class: 'rules' }, I.rules.map(r => el('li', { text: r }))) : null;
    if (own) {
      const M = need(shown), mineToo = p.seats.includes(my());
      if (play?.id === shown && !M?.stage) fill(body, how, play.api.root);
      else fill(body, how, el('p', { class: 'g-short', text: !M || (want === shown && !play) ? 'Getting the game ready…' : mineToo ? 'A round is going on right now.' : `${p.players.filter(s => s !== null).length} people are playing right now.` }), room(p, I), M?.stage && play?.id === shown ? btn('👀 Watch', () => { hide(); play.api.show(); }, 'primary') : null);
    } else fill(body, how, playing ? [people(p), el('p', { class: 'g-log', 'aria-live': 'polite', text: [...p.g.log].reverse().slice(0, 2).map(e => phrase(p, e)).reverse().join(' · ') || 'Here we go!' }), VIEW[shown](p, p.g, mine)] : lobby(p, I));
    feet([shown, p.phase, p.seats.length, p.seats.includes(my()), !!mine, sure, app.atTable(shown), p.round, want === shown, !!voice.button(shown)], () => foot(p, I, mine));
    const h2 = body.querySelector('.hand'); if (h2) h2.scrollTop = keep;
    if (focus && !panel.contains(document.activeElement)) panel.querySelector(`[data-f="${focus}"]`)?.focus({ preventScroll: true });
    clock();
  }
  const dot = (slot) => el('i', { class: 'dot', style: `background:${app.look(slot)?.shirt || '#c9c2b8'}` });
  // who is here, with empty chairs up to the number the game needs
  function room(p, I) {
    const gap = Math.max(p.seats.length < I.max ? 1 : 0, I.min - p.seats.length);
    return el('div', { class: 'g-room' }, p.seats.map(s => el('div', { class: 'g-seat' }, app.face(s), el('span', { text: s === my() ? 'You' : app.nameOf(s) }))), Array.from({ length: Math.min(gap, 4) }, () => el('div', { class: 'g-seat free' }, el('i', { class: 'face', text: '+' }), el('span', { text: 'free' }))));
  }
  function lobby(p, I) {
    const over = p.phase === 'over', here = p.seats.includes(my()), more = I.min - p.seats.length;
    return [
      over && p.g ? results(p) : null, rules || over ? null : el('p', { class: 'g-short', text: I.short }), el('p', { class: 'g-facts' }, el('span', { text: `${I.min === I.max ? I.min : I.min + '–' + I.max} people` }), el('span', { text: `about ${I.time}` })), room(p, I),
      here && I.opts ? Object.entries(I.opts).map(([k, [name, list]]) => el('div', { class: 'g-opts', role: 'group', 'aria-label': name }, el('span', { class: 'small', text: name }), Object.entries(list).map(([v, text]) => btn(text, () => app.send({ t: 'table', id: shown, op: 'opt', k, v }), 'opt' + ((p.opts?.[k] ?? Object.keys(list)[0]) === v ? ' on' : ''), { 'aria-pressed': String((p.opts?.[k] ?? Object.keys(list)[0]) === v), 'data-f': k + v })))) : null,
      here && p.seats.length < I.max ? el('div', { class: 'g-call' }, more > 0 ? el('p', { class: 'small', text: `${more} more ${more === 1 ? 'person' : 'people'} needed${I.solo ? ', or practise by yourself' : ''}.` }) : el('p', { class: 'small', text: 'Everybody here? Then start!' }), btn('📣 Call everyone', () => app.send({ t: 'call', id: shown }), 'ghost', { 'data-f': 'call' })) : null,
    ];
  }
  const pay = (p) => { const m = app.paid(shown, p.round); return m ? el('span', { class: 'g-paid' + (m.lucky ? ' lucky' : '') }, el('i', { class: 'coin', 'aria-hidden': 'true' }), `+${m.n} coins`, m.lucky ? el('small', { text: 'good luck doubled it!' }) : null) : null; };
  // the end of a round: who won, and the scores
  function results(p) {
    const special = mods[shown]?.result?.(p.g, context(shown)), alone = p.players.length < 2, score = p.g.score, won = p.winners.map(s => (s === my() ? 'You' : app.nameOf(s)));
    const line = special?.title || (alone && score ? `You got ${score[0].toLocaleString()} points` : won.length ? `${listed(won)} won!` : 'It is a draw!');
    const order = Array.isArray(score) && !alone ? rank(score, p.g.out) : [];
    return el('div', { class: 'g-win' }, p.winners.length && !alone ? el('div', { class: 'g-crowned' }, p.winners.slice(0, 6).map(s => app.face(s))) : null, el('b', { text: line }), pay(p), shown === 'memory' ? el('span', { text: `${Math.max(...score)} pairs` }) : null, special?.kids,
      shown !== 'memory' && order.length ? el('ol', { class: 'g-table' }, order.map((i, n) => el('li', { class: p.players[i] === my() ? 'me' : '' }, el('i', { text: String(1 + order.filter(j => score[j] > score[i]).length) }), app.face(p.players[i], true), el('span', { text: pname(p, i) }), el('b', { text: score[i].toLocaleString() })))) : null);
  }
  function foot(p, I, mine) {
    const here = p.seats.includes(my());
    if (want === shown) return [p.phase === 'playing' ? el('span', { class: 'small', text: '📺 You are watching on TV.' }) : btn('Go and join', () => { closeTV(false); app.join(shown); }, 'ghost', { 'data-f': 'join' }), btn('Back to the TV', () => closeTV(true), 'primary', { 'data-f': 'tv' })];
    if (!here) return [el('span', { class: 'small', text: p.phase === 'playing' ? 'You are watching this game.' : '' }), app.atTable(shown) ? btn('Join the table', () => send('sit'), 'primary', { 'data-f': 'join' }) : btn('Sit down here', () => { hide(); app.join(shown); }, 'primary', { 'data-f': 'join' })];
    if (p.phase === 'playing') return [voice.button(shown), el('span', { class: 'small', text: mine ? '' : 'A game is going. You\'re in the next one!' }), btn(sure === 'leave' ? 'Tap again to leave' : 'Leave the game', () => { if (mine && sure !== 'leave') { sure = 'leave'; render(); setTimeout(() => { sure = ''; if (open) render(); }, 3500); return; } sure = ''; app.standUp(); }, 'ghost' + (sure ? ' armed' : ''), { 'data-f': 'leave' })];
    const enough = p.seats.length >= I.min, alone = I.solo && p.seats.length === 1;
    return [voice.button(shown), btn('Get up', () => app.standUp(), 'ghost', { 'data-f': 'leave' }), btn(alone ? 'Practise alone' : p.phase === 'over' ? 'Play again' : 'Start the game', () => send('start'), 'primary', { disabled: !enough && !alone, 'data-f': 'start' })];
  }
  let sure = '';
  function people(p) {
    const g = p.g, num = (i) => (shown === 'memory' ? `${g.score[i]} ${g.score[i] === 1 ? 'pair' : 'pairs'}` : shown === 'race' ? `${g.men[i].filter(x => x === 56).length}/4` : `${g.counts[i]} ${g.counts[i] === 1 ? 'card' : 'cards'}`);
    return el('div', { class: 'g-people' }, p.players.map((s, i) => (g.out[i] ? null : el('span', { class: 'g-who' + (g.turn === i ? ' turn' : ''), style: shown === 'race' ? `--side:${RACE.colors[g.side[i]]}` : '' },
      shown === 'race' ? el('i', { class: 'dot', style: `background:${RACE.colors[g.side[i]]}` }) : dot(s), el('b', { text: s === my() ? 'You' : pname(p, i) }), el('span', { text: num(i) }), g.turn === i ? el('time', { class: 'g-time' }) : null))));
  }
  // the time left: a number, and for the games in the tower also a bar that runs empty
  let barKey = '';
  function clock() {
    const e = panel.querySelector('.g-time'), t = tables[shown]; if (!t) return; const own = play && play.id === shown && !play.M.stage && t.pub.phase === 'playing';
    let left = t.ends ? t.ends - Date.now() : 0, span = 0; if (own) { const u = play.api.until ? play.api.until() : t.pub.g.until; [left, span] = Array.isArray(u) ? [u[0] - now(), u[1]] : [u ? u - now() : 0, 0]; }
    if (e) { const s = Math.max(0, Math.ceil(left / 1000)); e.textContent = left > 0 || !own ? s + (own ? '' : 's') : ''; e.classList.toggle('late', left > 0 && s <= (own ? 5 : 10)); }
    const key = own && span ? `${shown}:${Math.round((left + Date.now()) / 200)}` : ''; if (key === barKey) return; barKey = key; const i = bar.firstChild; bar.classList.toggle('on', !!key); if (!key) return;
    i.style.transition = 'none'; i.style.transform = `scaleX(${Math.max(0, Math.min(1, left / span))})`; i.getBoundingClientRect(); i.style.transition = `transform ${Math.max(0, left)}ms linear`; i.style.transform = 'scaleX(0)';
  }
  setInterval(() => { if (open) clock(); }, 250);
  const status = (p, g, mine, yours, wait) => el('p', { class: 'g-turn' + (mine && g.turn === mine.me ? ' you' : ''), text: mine && g.turn === mine.me ? yours : wait || `Waiting for ${pname(p, g.turn)}…` });

  function face(c, x = {}, tag = 'button') {                 // one Jingle card
    const s = SUIT[c[0]], v = FACE[c[1]] || c[1];
    return el(tag, { class: 'jc ' + (x.class || ''), style: `--c:${s.c}`, 'aria-label': cardName(c), type: tag === 'button' ? 'button' : null, disabled: x.disabled, onclick: x.onclick, 'data-f': x.f }, el('i', { text: s.mark }), el('b', { text: v }), el('i', { text: s.mark }));
  }
  const VIEW = {
    cards(p, g, m) {
      const yours = m && g.turn === m.me, canSay = m && !m.called[m.me] && (m.hand.length === 1 || (m.hand.length === 2 && yours)), risky = g.risk !== null && (!m || g.risk !== m.me);
      const order = 'rgybw', hand = m ? [...m.hand].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]) || a.localeCompare(b)) : [];
      return [
        el('div', { class: 'g-mid' }, el('button', { type: 'button', class: 'jc back', 'aria-label': 'Draw a card', disabled: !yours || !!m.drew, onclick: () => act({ k: 'draw' }), 'data-f': 'draw' }, el('b', { text: '❄' }), el('span', { text: 'Draw' })),
          face(g.top, { class: 'top' }, 'div'),
          el('div', { class: 'g-color' }, el('i', { style: `background:${SUIT[g.color].c}`, text: SUIT[g.color].mark }), el('span', { text: SUIT[g.color].name }), el('span', { class: 'small', text: g.dir > 0 ? '↻ turns go round' : '↺ turned back' }))),
        status(p, g, m, m?.drew ? 'You can play the card you drew, or keep it.' : m?.can.length ? 'Your turn! Play a card that matches.' : 'Your turn! Nothing matches: draw a card.'),
        wild ? el('div', { class: 'g-row' }, el('span', { text: 'Pick a colour:' }), ['r', 'g', 'y', 'b'].map(c => btn(`${SUIT[c].mark} ${SUIT[c].name}`, () => { act({ k: 'play', card: wild, color: c }); wild = null; }, 'tint', { style: `background:${SUIT[c].c}`, 'data-f': 'col' + c })), btn('Cancel', () => { wild = null; render(); }, 'ghost')) : null,
        el('div', { class: 'g-row' }, yours && m.drew ? btn('Keep it', () => act({ k: 'pass' }), 'ghost', { 'data-f': 'pass' }) : null, canSay ? btn('🔔 Jingle!', () => act({ k: 'jingle' }), 'primary', { 'data-f': 'jingle' }) : null,
          m && risky ? btn(`Catch ${pname(p, g.risk)}!`, () => act({ k: 'catch' }), 'green', { 'data-f': 'catch' }) : null),
        m ? el('div', { class: 'hand' }, hand.map((c, i) => face(c, { f: 'c' + i, class: m.can.includes(c) ? 'can' : '', disabled: !yours || !m.can.includes(c), onclick: () => { if (c[0] === 'w') { wild = c; render(); } else act({ k: 'play', card: c }); } }))) : null,
      ];
    },
    bluff(p, g, m) {
      const yours = m && g.turn === m.me, wait = Date.now() < hush && !!g.last, done = g.done !== null;
      const pc = (c, x = {}, tag = 'button') => el(tag, { class: `pc ${[1, 2].includes(Math.floor(c / 13) % 4) ? 'red' : ''} ${x.class || ''}`, type: tag === 'button' ? 'button' : null, disabled: x.disabled, onclick: x.onclick, 'data-f': x.f, 'aria-pressed': x.pressed === undefined ? null : String(x.pressed), 'aria-label': `${RANK_WORD[c % 13]} of ${['spades', 'hearts', 'diamonds', 'clubs'][Math.floor(c / 13) % 4]}` }, el('b', { text: RANKS[c % 13] }), el('i', { text: PIPS[Math.floor(c / 13) % 4] }));
      return [
        el('div', { class: 'g-mid' }, el('div', { class: 'jc back' }, el('b', { text: g.pile }), el('span', { text: 'in the pile' })),
          el('div', { class: 'g-claim' }, g.shown ? [el('span', { text: `${pname(p, g.shown.q)} played${g.shown.lie ? ' (a bluff!)' : ' (all true)'}` }), el('div', { class: 'g-row' }, g.shown.cards.map(c => pc(c, {}, 'div')))]
            : g.last ? [el('span', { text: `${pname(p, g.last.p)} ${g.last.p === m?.me ? 'said' : 'says'}` }), el('b', { text: rankSay(g.last.x, g.last.rank) })] : [el('span', { text: 'This turn' }), el('b', { text: `Play ${RANK_WORD[g.rank]}s` })])),
        status(p, g, m, done ? `${pname(p, g.done)} played the last card! Do you believe it?` : `Your turn! Pick 1 to 4 cards and call them ${RANK_WORD[g.rank]}s. (They don't have to be.)`),
        el('div', { class: 'g-row' }, m && g.last && g.last.p !== m.me ? btn('Bluff!', () => act({ k: 'bluff' }), 'primary', { 'data-f': 'bluff' }) : null,
          yours && done ? btn('I believe it', () => act({ k: 'ok' }), 'ghost', { disabled: wait, 'data-f': 'ok' }) : null,
          yours && !done ? btn(picked.size ? `Play as “${rankSay(picked.size, g.rank)}”` : 'Pick your cards', () => { act({ k: 'play', cards: [...picked] }); }, 'green', { disabled: !picked.size || wait, 'data-f': 'play' }) : null),
        m ? el('div', { class: 'hand' }, m.hand.map(c => pc(c, { f: 'p' + c, pressed: picked.has(c), class: (picked.has(c) ? 'on ' : '') + (yours && c % 13 === g.rank ? 'can' : ''), onclick: () => { if (picked.has(c)) picked.delete(c); else if (picked.size < 4) picked.add(c); else app.toast('Four cards at most'); render(); } }))) : null,
      ];
    },
    memory(p, g, m) {
      const yours = m && g.turn === m.me, shut = g.open.length === 2, locked = Date.now() < flipLock;
      if (shut && tables.memory.shut !== g.n) { tables.memory.shut = g.n; flipLock = Date.now() + 1400; setTimeout(() => open && shown === 'memory' && render(), 1450); }
      return [status(p, g, m, g.open.length === 1 ? 'Now find the other one!' : 'Your turn! Turn over two cards.'),
        el('div', { class: 'mem' }, g.cards.map((c, i) => el('button', { type: 'button', 'data-f': 'm' + i, class: 'mc' + (c !== null ? ' up' : '') + (g.owner[i] >= 0 ? ' won' : ''), disabled: !yours || g.owner[i] >= 0 || locked || Date.now() < flipLock || (g.open.length === 1 && g.open[0] === i), 'aria-label': c === null ? `Card ${i + 1}, face down` : `Card ${i + 1}: ${PICS[c]}`, onclick: () => act({ k: 'flip', i }), text: c === null ? '❄' : PICS[c] })))];
    },
    race(p, g, m) {
      const yours = m && g.turn === m.me, pct = (v) => ((v + 0.5) / 15 * 100).toFixed(2) + '%', used = {};
      const men = g.men.flatMap((l, q) => (g.out[q] ? [] : l.map((at, i) => {
        const [r, c] = RACE.cell(g.side[q], at, i), k = r + ',' + c, n = used[k] = (used[k] || 0) + 1, can = yours && q === m.me && g.moves.includes(i);
        return el('button', { type: 'button', class: 'man' + (can ? ' can' : ''), 'data-f': `n${q}${i}`, disabled: !can, 'aria-label': `${pname(p, q)}: snowman ${i + 1}`, style: `--c:${RACE.colors[g.side[q]]};left:${pct(c + (n - 1) * 0.28)};top:${pct(r - (n - 1) * 0.2)}`, onclick: () => act({ k: 'move', i }), text: '⛄' });
      })));
      return [el('div', { class: 'g-mid' }, el('div', { class: 'die', 'aria-label': g.die ? `Dice: ${g.die}` : 'Dice' }, Array.from({ length: 9 }, (_, i) => el('i', { class: (DIE[g.die] || '').includes(i) ? 'on' : '' }))), el('div', { class: 'g-claim' }, el('span', { text: g.die ? `${pname(p, g.by)} rolled` : 'Roll a 6 to bring a snowman out' }), g.die ? el('b', { text: g.die }) : null),
        yours && !g.moves.length ? btn('🎲 Roll', () => act({ k: 'roll' }), 'primary', { 'data-f': 'roll' }) : null),
        status(p, g, m, g.moves.length ? 'Tap the snowman you want to move.' : 'Your turn! Roll the dice.'),
        el('div', { class: 'race' }, boardImg(), men)];
    },
  };
  const DIE = { 1: '4', 2: '08', 3: '048', 4: '0268', 5: '02468', 6: '023568' };
  let board = null; const boardImg = () => { if (!board) board = drawBoard(document.createElement('canvas'), 600); return board; };

  return { onBanter: banter.hear, onVoice: voice.hear, hangUp: () => voice.stop(false), voice, onAir, refresh: () => { if (open) render(); }, onTable, onHand, onWelcome, onError, onLive, onExtra, onCall, show, hide: () => closeTV(false), tune, watching: () => want, sitDown, getUp, seatedAt, playingAt, staged, endPlay, now, isOpen: () => open, isTall: () => open && panel.classList.contains('tall'), quiet: () => !!play?.api.quiet?.(), table: (id) => tables[id]?.pub,
    stage: () => (play?.M.stage ? play.api : null), refresh: () => { if (open) render(); } };
}

export function rounded(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill(); }
// the race board, drawn once for the panel and once for the 3D table
export function drawBoard(cv, W) {
  cv.width = cv.height = W; const g = cv.getContext('2d'), u = W / 15;
  g.fillStyle = '#fdf8ee'; g.fillRect(0, 0, W, W);
  const cell = ([r, c], fill) => { g.fillStyle = fill; g.fillRect(c * u, r * u, u, u); g.strokeStyle = '#cdbfa6'; g.lineWidth = Math.max(1, W / 500); g.strokeRect(c * u, r * u, u, u); };
  RACE.ring.forEach(c => cell(c, '#ffffff'));
  for (let s = 0; s < 4; s++) {
    const col = RACE.colors[s], ys = [0, 1, 2, 3].map(i => RACE.yard(s, i)), r0 = Math.min(...ys.map(y => y[0])) - 1.5, c0 = Math.min(...ys.map(y => y[1])) - 1.5;
    g.fillStyle = col; g.fillRect(c0 * u, r0 * u, 6 * u, 6 * u); g.fillStyle = '#fdf8ee'; rounded(g, (c0 + 0.8) * u, (r0 + 0.8) * u, 4.4 * u, 4.4 * u, u * 0.7);
    for (const [r, c] of ys) { g.fillStyle = col; g.globalAlpha = 0.28; g.beginPath(); g.arc((c + 0.5) * u, (r + 0.5) * u, u * 0.72, 0, 7); g.fill(); g.globalAlpha = 1; }
    RACE.lane(s).forEach(c => cell(c, col)); cell(RACE.ring[s * 13], col);
    g.fillStyle = col; g.beginPath(); const mid = 7.5 * u, corner = [[6, 6], [6, 9], [9, 9], [9, 6]], a = corner[(s + 3) % 4], b = corner[s]; g.moveTo(mid, mid); g.lineTo(a[1] * u, a[0] * u); g.lineTo(b[1] * u, b[0] * u); g.fill();
  }
  g.fillStyle = '#8f7f66'; g.font = `${u * 0.8}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const i of RACE.stars) { const [r, c] = RACE.ring[i]; g.fillText('★', (c + 0.5) * u, (r + 0.55) * u); }
  return cv;
}
