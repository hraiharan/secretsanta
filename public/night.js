// The games board of a games house, and Game night: the host picks a few games, everybody plays them one after another,
// a win gives 3 points and playing to the end gives 1, and at the end the best one gets a crown.
// The server counts (src/night.js). This file only shows it: the board, the picker, the standings and the words on the signs.
const MIN = 2, MAX = 8;
const minutes = (g) => parseInt(g.time) || 5;
const listed = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

export function createGameNight(app) {
  const { S, C } = app, { el } = app.panel, games = C.games;
  let night = null, champs = [], picks = [], nextTimer = 0;
  const on = () => night?.state === 'on', nowId = () => (on() ? night.games[night.at] : null), floor = (id) => C.floors.find(f => f.games.includes(id));
  const name = (id) => games[id]?.name || id, host = () => !!S.me?.admin, you = (slot) => (slot === S.me?.slot ? 'You' : app.nameOf(slot));
  const btn = (text, onclick, cls = 'ghost', more = {}) => el('button', { type: 'button', class: cls, text, onclick, ...more });
  const names = (list) => listed(list.map(w => (w.slot === null ? w.name : app.nameOf(w.slot))));
  const fits = (g, n = app.online()) => n >= g.min && n <= g.max;
  const go = (id) => { app.panel.close(); app.join(id); };

  // ───────── small pieces ─────────
  const tile = (id, more = {}, kids = []) => { const g = games[id], f = floor(id); return el(more.onclick ? 'button' : 'div', { type: more.onclick ? 'button' : null, ...more, class: 'gn-game ' + (more.class || ''), style: `--fc:${f?.color || '#888'};--fi:${f?.ink || '#fff'}` }, el('i', { class: 'gn-ico', text: g.icon }), el('b', { text: g.tag || g.name }), kids); };
  const table = (rows, got = null) => el('ol', { class: 'gn-table' }, rows.map(p => el('li', { class: (p.slot === S.me?.slot ? 'me' : '') + (p.place === 1 ? ' first' : '') }, el('i', { text: String(p.place) }), app.face(p.slot, true), el('span', { text: you(p.slot) }),
    got?.has(p.slot) ? el('em', { text: `+${got.get(p.slot)}` }) : null, el('b', { text: `${p.pts}` }))));
  const track = () => el('ol', { class: 'gn-track' }, night.games.map((id, i) => { const past = i < night.at; return el('li', { class: past ? 'past' : i === night.at && on() ? 'now' : '' }, tile(id, {}, el('small', { text: past ? 'played' : i === night.at && on() ? 'now' : `${minutes(games[id])} min` }))); }));

  // ───────── the board: what is going on, and where you can join in ─────────
  function board() { app.panel.open('night', build); }
  function build() {
    const out = [app.panel.closeX()], air = app.onAir();
    if (on()) {
      const id = nowId(), last = night.at === night.games.length - 1, f = floor(id);
      out.push(el('span', { class: 'kicker', text: `game night · game ${night.at + 1} of ${night.games.length}` }), el('h2', { text: `${games[id].icon} ${name(id)}` }),
        el('p', { class: 'gn-lead', text: `${last ? 'The last game! ' : ''}It is on floor ${f.n}, ${f.name}. ${games[id].short}` }), track(),
        night.table.length ? [el('h3', { text: 'Points' }), table(night.table)] : el('p', { class: 'small', text: 'A win gives 3 points. Playing to the end gives 1.' }),
        el('div', { class: 'row end' }, host() ? [btn('End it now', stop), btn('Skip this game', skip)] : null, btn('Go and play', () => go(id), 'primary')));
      return out;
    }
    out.push(el('span', { class: 'kicker', text: 'the games board' }), el('h2', { text: air.length ? 'Who is playing?' : 'What shall we play?' }));
    if (air.length) out.push(el('ul', { class: 'gn-air' }, air.slice(0, 6).map(a => el('li', {}, tile(a.id, {}, el('small', { text: `${a.live ? 'playing' : 'waiting'}: ${listed(a.who.map(you))}` })), btn(a.live ? 'Look' : 'Join', () => go(a.id), a.live ? 'ghost' : 'green')))));
    else out.push(el('p', { class: 'gn-lead', text: 'Nobody is at a game right now. Take the lift, sit down somewhere, and call the others with 📣.' }));
    out.push(el('div', { class: 'gn-invite' }, el('i', { text: '🏆' }), el('div', {}, el('b', { text: 'Game night' }), el('span', { text: host() ? 'Pick a few games. Everybody plays them one after another, and the best one gets the crown.' : `A few games in a row, points for everybody, and a crown for the best. ${S.room?.host || 'The host'} can start it.` })), host() ? btn('Pick the games', picker, 'primary') : null));
    const top = (S.wins?.list || []).slice(0, 5); let place = 0, was = -1;
    if (top.length) out.push(el('h3', { text: 'Most wins in this house' }), table(top.map((w, i) => { if (w.wins !== was) { place = i + 1; was = w.wins; } return { slot: w.slot, pts: w.wins, place }; })));
    out.push(el('div', { class: 'row end' }, champs.length ? btn('🏆 Trophies', trophies) : null, btn('Take the lift', () => { app.panel.close(); app.lift(); }, on() ? 'ghost' : 'primary')));
    return out;
  }
  const skip = () => { const id = nowId(); app.panel.ask({ kicker: 'game night', title: `Skip ${name(id)}?`, text: night.at === night.games.length - 1 ? 'It is the last game, so the Game night is over then.' : `Nobody gets points for it. The next game is ${name(night.games[night.at + 1])}.`, yes: 'Skip it', no: 'Back', onYes: () => app.send({ t: 'night', op: 'skip', id }), onNo: board }); };
  const stop = () => app.panel.ask({ kicker: 'game night', title: 'End the Game night now?', text: night.played ? `Whoever has the most points now is the champion: ${listed(night.table.filter(p => p.place === 1).map(p => you(p.slot)))}.` : 'No game was finished yet, so nobody gets the crown.', yes: 'End it', no: 'Keep playing', onYes: () => app.send({ t: 'night', op: 'stop' }), onNo: board });

  // ───────── the host picks the games ─────────
  function picker() { picks = []; app.panel.open('nightPick', buildPicker); }
  function surprise() {                                       // four games that fit, from four different floors if there are that many
    const pool = Object.keys(games).filter(id => fits(games[id])).map(id => [Math.random(), id]).sort((a, b) => a[0] - b[0]).map(x => x[1]), used = new Set(); picks = [];
    for (const id of pool) if (picks.length < 4 && !used.has(floor(id).n)) { picks.push(id); used.add(floor(id).n); }
    for (const id of pool) if (picks.length < 4 && !picks.includes(id)) picks.push(id);
  }
  function buildPicker() {
    const n = app.online(), draw = () => app.panel.refresh('nightPick'); picks = picks.filter(id => fits(games[id], n));
    const pick = (id) => { const i = picks.indexOf(id); if (i >= 0) picks.splice(i, 1); else if (picks.length < MAX) picks.push(id); else { app.toast(`${MAX} games at most`); return; } app.blip(); draw(); };
    const total = picks.reduce((s, id) => s + minutes(games[id]), 0), few = n < 2;
    return [app.panel.closeX(), el('span', { class: 'kicker', text: `game night · ${n} ${n === 1 ? 'person is' : 'people are'} here` }), el('h2', { text: 'Pick the games' }),
      el('p', { class: 'gn-lead', text: few ? 'You are alone in the house. Call your friends first: a Game night needs at least two people.' : `${MIN} to ${MAX} games, in the order you tap them. The grey ones don't fit the number of people who are here now.` }),
      el('div', { class: 'gn-pick' }, C.floors.filter(f => f.games.length).map(f => el('section', { style: `--fc:${f.color}` }, el('h3', { text: f.name }), el('div', {}, f.games.map(id => {
        const g = games[id], ok = fits(g, n), at = picks.indexOf(id);
        return tile(id, { onclick: () => pick(id), disabled: !ok, class: at >= 0 ? 'on' : '', 'aria-pressed': String(at >= 0), 'data-f': id }, [el('small', { text: ok ? `${g.min}–${g.max} people · ${g.time}` : n < g.min ? `needs ${g.min} people` : `only for up to ${g.max}` }), at >= 0 ? el('u', { text: String(at + 1) }) : null]);
      }))))),
      el('div', { class: 'gn-foot' }, el('span', { text: picks.length ? `${picks.length} ${picks.length === 1 ? 'game' : 'games'} · about ${total} min` : 'Nothing picked yet' }), btn('🎲 Surprise me', () => { surprise(); app.blip(); draw(); }, 'ghost', { disabled: few }),
        btn('Start', () => { app.send({ t: 'night', op: 'start', games: picks }); app.panel.close(); }, 'primary', { disabled: picks.length < MIN }))];
  }

  // ───────── the trophy shelf, and who is the champion of each game ─────────
  const day = (ts) => new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  function trophies() {
    app.panel.open('trophies', () => [app.panel.closeX(), el('span', { class: 'kicker', text: 'the trophy shelf' }), el('h2', { text: champs.length ? 'Champions of the Game night' : 'Still empty' }),
      champs.length ? el('ol', { class: 'gn-shelf' }, champs.map((c, i) => el('li', { class: i ? '' : 'new' }, el('i', { class: 'gn-cup', text: '🏆' }), el('div', {}, el('b', { text: names(c.who) }), el('span', { text: `${c.who[0].pts} points in ${c.n} ${c.n === 1 ? 'game' : 'games'}` }), el('small', { text: day(c.ts) }))))) : el('p', { class: 'gn-lead', text: 'The champion of every Game night gets a trophy here. Who will be the first?' }),
      host() && !on() ? el('div', { class: 'row end' }, btn('Start a Game night', picker, 'primary')) : null]);
  }
  function champions() {
    const by = S.wins?.by || {};
    app.panel.open('champions', () => [app.panel.closeX(), el('span', { class: 'kicker', text: 'the champions board' }), el('h2', { text: 'Who is the best at what?' }),
      el('ul', { class: 'gn-best' }, C.floors.flatMap(f => f.games).sort((a, b) => !!by[b] - !!by[a]).map(id => el('li', {}, tile(id, { onclick: () => go(id), class: by[id] ? '' : 'none' }, el('small', { text: by[id] ? `${by[id].name} · ${by[id].wins} ${by[id].wins === 1 ? 'win' : 'wins'}` : 'nobody yet' })))))]);
  }

  // ───────── messages from the server ─────────
  function set(n, c) { night = n || null; if (c) champs = c; clearTimeout(nextTimer); app.changed(night, champs); }
  function onNight(m) {
    const was = night, mine = app.justPlayed(was?.state === 'on' ? was.games[was.at] : null); set(m.night, m.champs); app.panel.refresh('night'); app.panel.refresh('trophies');
    if (!night || m.what === 'gone') return;
    if (m.what === 'start') { app.panel.close(); app.chime(); call('Game night!', `First game: ${name(nowId())}, floor ${floor(nowId()).n}. A win gives 3 points, playing to the end gives 1.`); return; }
    if (m.what === 'skip') { app.chime(); call('The next game', `${name(night.last.id)} was skipped. Now: ${name(nowId())}, floor ${floor(nowId()).n}.`); return; }
    // a game is over: whoever played it first sees the ending of the game itself
    nextTimer = setTimeout(m.what === 'end' ? end : standings, m.what === 'end' && !(night.last && !night.last.skipped && was.at === night.at - 1) ? 600 : mine ? 6500 : 2500);
  }
  const call = (title, text) => app.invite(S.room.hostSlot ?? app.hostSlot(), title, text, () => go(nowId()));
  function standings() {
    if (!on()) return; const id = nowId(), f = floor(id), last = night.last, title = `Next: ${name(id)}`;
    if (!app.free()) { call(title, `Floor ${f.n}, ${f.name}. ${night.table[0] ? `${you(night.table[0].slot)} ${night.table[0].slot === S.me.slot ? 'lead' : 'leads'} with ${night.table[0].pts}.` : ''}`); return; }
    app.chime(); app.panel.open('nightNext', () => [app.panel.closeX(), el('span', { class: 'kicker', text: `game night · after game ${night.at} of ${night.games.length}` }), el('h2', { text: last.won.length ? `${listed(last.won.map(you))} won ${name(last.id)}` : `${name(last.id)}: nobody won` }),
      table(night.table, new Map(last.got)), el('div', { class: 'gn-next' }, el('span', { text: night.at === night.games.length - 1 ? 'The last game' : 'Next game' }), tile(id, {}, el('small', { text: `floor ${f.n} · ${f.name}` }))),
      el('div', { class: 'row end' }, btn('Later', () => app.panel.close()), btn('Go there', () => go(id), 'primary', { autofocus: true }))]);
  }
  function end() {
    if (!night || night.state !== 'done') return; const list = night.champs;
    if (!list.length) { app.toast('The Game night is over. No game was finished, so nobody gets the crown this time.', null, 6000); return; }
    const text = [...night.table].map(p => `${p.place}.  ${app.nameOf(p.slot)}   ${p.pts}`).join('\n');
    if (!app.ceremony(list, { title: `${listed(list.map(app.nameOf))} ${list.length > 1 ? 'share the crown' : 'wins the Game night'}!`, text })) app.toast(`👑 ${listed(list.map(you))} won the Game night!`, trophies, 7000);
  }

  // ───────── the words on the signs in the house ─────────
  const leader = () => { const t = night?.table || []; return t.length && t[0].pts > (t[1]?.pts || 0) ? app.nameOf(t[0].slot) : ''; };
  return { set, onNight, on, board, picker, trophies, champions, get: () => night, champs: () => champs, best: () => (champs[0] ? champs[0].who.map(w => w.slot).filter(s => s !== null) : []), names,
    peopleChanged: () => app.panel.refresh('nightPick'), airChanged: () => app.panel.refresh('night'),
    chip: () => (on() ? `🏆 ${night.at + 1}/${night.games.length} · ${games[nowId()].tag || name(nowId())}` : `🎲 ${app.online()} here · ${S.members.size}/10`),
    sign: () => (on() ? { big: `${night.at + 1}/${night.games.length}`, mid: 'Game night', small: 'now playing', foot: name(nowId()) } : champs[0] ? { big: 'Hooray', mid: 'for the champion', small: 'of the Game night', foot: names(champs[0].who) } : { big: 'Hello!', mid: 'Come and play', small: `${Object.keys(games).length} games`, foot: 'take the lift to the tower' }),
    tv: () => (on() ? ['GAME NIGHT', `GAME ${night.at + 1} OF ${night.games.length}`, name(nowId()).toUpperCase(), ...(leader() ? [`${leader().toUpperCase()} LEADS`] : [])] : [String(S.room?.title || 'HELLO').toUpperCase(), 'LET\'S PLAY', `${app.online()} HERE NOW`, ...(champs[0] ? [`👑 ${names(champs[0].who).toUpperCase()}`] : [])]),
    news: () => (on() ? [['🏆', `Game night: game ${night.at + 1} of ${night.games.length}, ${name(nowId())}`], ...(leader() ? [['⭐', `${leader()} is in the lead`]] : [])] : [champs[0] ? ['👑', `${names(champs[0].who)} won the last Game night`] : ['🎲', `${Object.keys(games).length} games are waiting in the tower`]]) };
}
