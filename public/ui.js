// The panels around the 3D house: sign-in gate, character maker, chat + Santa mail drawer,
// house panel (people, invite, host controls), stockings (wishlists) and hint/task forms.
// All text from other people is put on the page with textContent, never as HTML.

const $ = (s) => document.querySelector(s);
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value' || (k in e && typeof v !== 'string')) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : String(k));
  return e;
}
const timeOf = (ts) => new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const COSTUMES = [['reindeer', 'Reindeer'], ['elf', 'Elf'], ['tiger', 'Tiger'], ['bear', 'Bear'], ['bunny', 'Bunny'], ['cat', 'Cat'], ['bob', 'Sweater'], ['tropical', 'Party shirt'], ['office', 'Office']];
const STYLES = [['story', 'Storybook'], ['anime', 'Anime'], ['clay', 'Clay film'], ['paper', 'Folded paper'], ['doll', 'Knitted doll']];
const SKINS = ['#f6d2b8', '#f3c6a2', '#e9b48f', '#d9a27c', '#c98d6a', '#8d5a3b', '#5e3a26'];
async function post(path, data) {
  // a request that never answers must not leave a button greyed out for ever, and "Failed to fetch" tells nobody anything
  let r, j = {};
  try { r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data || {}), signal: AbortSignal.timeout?.(20000) }); }
  catch { throw new Error('Could not reach the server. Check your internet and try again.'); }
  try { j = await r.json(); } catch {}
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
  return j;
}
// a button that asks "tap again" before doing something big
function confirmBtn(label, sure, onYes, cls = '') {
  let armed = 0;
  const b = el('button', { class: cls, type: 'button', text: label, onclick: () => {
    if (armed && Date.now() - armed < 4000) { armed = 0; b.textContent = label; onYes(); return; }
    armed = Date.now(); b.textContent = sure; b.classList.add('armed');
    setTimeout(() => { if (armed && Date.now() - armed >= 3900) { armed = 0; b.textContent = label; b.classList.remove('armed'); } }, 4000);
  } });
  return b;
}

// the how-it-works film: nothing of it is loaded before somebody asks for it
export const FILM = { src: '/how-it-works.mp4', poster: '/how-it-works.jpg', label: '▶ How it works' };
const film = (props = {}) => el('video', { class: 'film', src: FILM.src, poster: FILM.poster, controls: true, playsinline: true, autoplay: true, preload: 'auto', 'aria-label': 'How it works: a film of two minutes', ...props });

export function createUI(app) {
  const S = app.S;
  const games = () => S.room?.kind === 'games';               // a house just for playing: no names, no giftees, no Santa mail
  const mine = () => S.me && S.members.get(S.me.slot);
  const dot = (m) => el('i', { class: 'dot', style: `background:${m?.cfg?.shirt || '#c9c2b8'}` });

  // ───────── sign-in gate ─────────
  const gateEl = $('#gate'), gateCard = $('#gateCard');
  let gsiLoaded = null;
  function loadGsi() {
    gsiLoaded ||= new Promise((res, rej) => { const s = el('script', { src: 'https://accounts.google.com/gsi/client', async: true }); s.onload = res; s.onerror = rej; document.head.append(s); });
    return gsiLoaded;
  }
  function googleButton(clientId, holder, note) {
    loadGsi().then(() => {
      google.accounts.id.initialize({ client_id: clientId, callback: async (resp) => {
        try { note.textContent = 'Signing in…'; await post('/auth/google', { credential: resp.credential }); app.onSignedIn(); }
        catch (e) { note.textContent = e.message; }
      } });
      google.accounts.id.renderButton(holder, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: 280 });
    }).catch(() => { holder.textContent = 'Google sign-in could not load.'; });
  }
  function gate(o) {
    gateEl.classList.remove('hidden'); gateCard.replaceChildren();
    const play = (o.room || S.room)?.kind === 'games', kick = el('span', { class: 'kicker', text: play ? 'a games house' : 'a Secret Santa house' });
    if (o.message) {
      gateCard.append(kick, el('h1', { text: o.signin ? 'Sign in again' : 'Hmm…' }), el('p', { text: o.message }),
        el('div', { class: 'row center' },
          o.reload && el('button', { text: 'Reload', onclick: () => location.reload() }),
          o.signin && el('button', { text: 'Sign in', onclick: () => app.retry() }),
          o.home && el('a', { class: 'btn ghost', href: '/', text: 'Go to the home page' })));
      return;
    }
    const r = o.room, facts = [];
    if (r.budget) facts.push(el('span', {}, '🎁 ', el('b', { text: r.budget }), ' budget'));
    if (r.exchangeAt) facts.push(el('span', {}, '📅 gifts on ', el('b', { text: app.dateText(r.exchangeAt) })));
    facts.push(el('span', {}, '🏠 ', el('b', { text: `${r.count}/10` }), ' inside'));
    const note = el('p', { class: 'note', role: 'status' });
    const watch = el('button', { type: 'button', class: 'ghost tiny watch', text: FILM.label, onclick: () => { const v = film(); watch.replaceWith(v); v.play?.().catch(() => {}); } });
    gateCard.append(kick, el('h1', { text: r.title }), el('p', { class: 'sub', text: `Hosted by ${r.host}` }), el('div', { class: 'facts' }, facts), play ? '' : watch);
    if (r.phase !== 'lobby') gateCard.append(el('p', { class: 'warn', text: 'The names are already drawn. If you are already in this house, sign in the same way you did before (same name and PIN).' }));
    else gateCard.append(el('p', { text: (play ? app.C.play : app.C).intro.text }));
    if (o.googleClientId) {
      const holder = el('div', { class: 'gsi' });
      gateCard.append(holder); googleButton(o.googleClientId, holder, note);
      gateCard.append(el('div', { class: 'or' }, el('span', { text: 'or join as a guest' })));
    }
    const name = el('input', { placeholder: 'Your name', maxlength: 20, autocomplete: 'nickname', value: localStorage.getItem('ss-name') || '' });
    const pin = el('input', { placeholder: '4-digit PIN', inputmode: 'numeric', pattern: '\\d{4}', maxlength: 4, autocomplete: 'off' });
    // the host made a new PIN for you: it lets you in once, then you choose your own
    const own = el('input', { placeholder: 'Your own new PIN', inputmode: 'numeric', pattern: '\\d{4}', maxlength: 4, autocomplete: 'off', 'aria-label': 'Your own new PIN, 4 digits' });
    const go = el('button', { class: 'primary', type: 'submit', text: r.phase === 'lobby' ? 'Join the house' : 'Sign back in' });
    const help = el('p', { class: 'small', text: r.phase === 'lobby' ? 'Make up a PIN and remember it. You stay signed in for 20 days; after that you come back with the same name and PIN.' : 'Forgot your PIN? The host can make you a new one, in the house panel 🏠.' });
    const form = el('form', { class: 'guest', onsubmit: async (e) => {
      e.preventDefault(); if (go.disabled) return; go.disabled = true; note.textContent = 'Opening the door…';     // every extra tap would count as another wrong PIN
      try {
        const a = await post('/auth/guest', { code: S.code, name: name.value, pin: pin.value, own: own.value });
        if (a.choose) {
          name.disabled = pin.disabled = true; form.insertBefore(own, go); go.textContent = 'Save and go in'; note.textContent = '';
          help.textContent = `Hi ${a.name}! That PIN works once. Now choose your own 4 digits. You need them when you come back.`; own.focus(); return;
        }
        localStorage.setItem('ss-name', name.value.trim()); app.onSignedIn();
      } catch (err) { note.textContent = err.message; }
      finally { go.disabled = false; }
    } }, el('div', { class: 'row' }, name, pin), go, help);
    gateCard.append(form);
    if (o.devLogin) {
      const dn = el('input', { placeholder: 'Test host name', maxlength: 20 });
      gateCard.append(el('form', { class: 'dev', onsubmit: async (e) => { e.preventDefault(); const b = e.submitter; if (b) b.disabled = true; try { await post('/auth/dev', { name: dn.value }); app.onSignedIn(); } catch (err) { note.textContent = err.message; } finally { if (b) b.disabled = false; } } },
        el('span', { class: 'small', text: 'Local test sign-in (instead of Google): ' }), dn, el('button', { type: 'submit', text: 'Go' })));
    }
    gateCard.append(note);
    // friends only ever see this page, so the Android app is offered here too (not when they are in it already)
    if (/Android/.test(navigator.userAgent) && !/SecretSantaHouseApp/.test(navigator.userAgent)) gateCard.append(el('p', { class: 'small get-app' }, el('a', { href: '/SecretSantaHouse.apk', download: '', text: 'Get the Android app' }), ' (4 MB). Install it, then tap your invite link again.'));
    setTimeout(() => name.focus(), 100);
  }
  function hideGate() { gateEl.classList.add('hidden'); }

  // ───────── character maker ─────────
  const creatorEl = $('#creator');
  let cState = null, cCanCancel = false, picsT = 0;
  const stylePics = STYLES.map(([id]) => [id, el('i', { class: 'face' })]);
  // the five style pictures show what you are making; they follow a moment after your last change
  function drawStyles(wait) { clearTimeout(picsT); picsT = setTimeout(() => { const { preset, label, ...look } = cState; for (const [style, e] of stylePics) app.styleFace({ ...look, style }, e); }, wait); }
  function creator(cfg, canCancel) {
    cState = { ...cfg, style: cfg.style || 'story' }; cCanCancel = canCancel;
    for (const [, e] of stylePics) e.style.backgroundImage = '';
    creatorEl.classList.remove('hidden'); renderCreator(); app.preview(cState); drawStyles(60);
  }
  function closeCreator(save) {
    creatorEl.classList.add('hidden'); clearTimeout(picsT);
    if (save) { const c = { ...cState }; delete c.label; app.creatorDone(c); } else app.creatorDone(null);
  }
  function renderCreator() {
    const takenBy = new Map();
    for (const m of S.members.values()) if (m.slot !== S.me.slot && m.cfg?.preset) takenBy.set(m.cfg.preset, m.name);
    const set = (patch, keepPreset = false) => { Object.assign(cState, patch); if (!keepPreset) { delete cState.preset; delete cState.label; } app.preview(cState); renderCreator(); if (!patch.style) drawStyles(350); };
    const styles = el('div', { class: 'styles', role: 'group', 'aria-label': 'Style' }, STYLES.map(([id, label], i) => el('button', { type: 'button', class: cState.style === id ? 'on' : '', 'aria-pressed': String(cState.style === id), onclick: () => set({ style: id }, true) }, stylePics[i][1], el('b', { text: label }))));
    const presets = el('div', { class: 'presets' }, app.C.presets.map(p => {
      const who = takenBy.get(p.preset), on = cState.preset === p.preset;
      return el('button', { type: 'button', class: 'preset' + (on ? ' on' : ''), disabled: !!who, title: who ? `${who} picked this one` : p.label,
        onclick: () => { cState = { ...p, style: cState.style }; app.preview(cState); renderCreator(); drawStyles(200); } },
        el('span', { class: 'sw' }, el('i', { style: `background:${p.shirt}` }), el('i', { style: `background:${p.hair}` }), el('i', { style: `background:${p.skin}` })),
        el('b', { text: p.label }), who ? el('small', { text: `taken by ${who}` }) : null);
    }));
    const chips = (list, key) => el('div', { class: 'chips' }, list.map(([v, label]) => el('button', { type: 'button', class: cState[key] === v ? 'on' : '', text: label, onclick: () => set({ [key]: v }) })));
    const color = (key, label) => el('label', { class: 'color' }, el('input', { type: 'color', value: cState[key] || '#ffffff', oninput: (e) => { cState[key] = e.target.value; delete cState.preset; delete cState.label; app.preview(cState); }, onchange: () => { renderCreator(); drawStyles(200); } }), el('span', { text: label }));
    const skins = el('div', { class: 'skins' }, SKINS.map(s => el('button', { type: 'button', class: cState.skin === s ? 'on' : '', style: `background:${s}`, title: 'Skin tone', 'aria-label': 'Skin tone', onclick: () => set({ skin: s }) })));
    creatorEl.replaceChildren(
      el('div', { class: 'cr-head' }, el('span', { class: 'kicker', text: 'your character' }), el('h2', { text: 'Who are you this Christmas?' })),
      el('p', { class: 'small', text: 'Everyone sees your character walking around the house.' }),
      el('h3', { text: 'Pick a style' }), styles,
      el('h3', { text: 'Pick a character' }), presets,
      el('h3', { text: 'Make it your own' }),
      el('div', { class: 'field' }, el('span', { text: 'Outfit' }), chips(COSTUMES, 'costume')),
      ['tiger', 'bear', 'bunny', 'cat', 'reindeer', 'bob', 'elf'].includes(cState.costume) ? el('div', { class: 'field' }, el('span', { text: 'Hair' }), chips([['short', 'Short'], ['long', 'Long']], 'hairStyle')) : null,
      el('div', { class: 'field' }, el('span', { text: 'Skin' }), skins),
      el('div', { class: 'colors' }, color('shirt', 'Top'), color('pants', 'Trousers'), color('shoes', 'Shoes'), color('hair', 'Hair'), color('eyes', 'Eyes'), color('skin', 'Skin')),
      el('div', { class: 'row end' },
        cCanCancel && el('button', { type: 'button', class: 'ghost', text: 'Cancel', onclick: () => closeCreator(false) }),
        el('button', { type: 'button', class: 'primary', text: `This is me! ${games() ? '🎲' : '🎄'}`, onclick: () => closeCreator(true) })),
    );
  }

  // ───────── chat + Santa mail drawer ─────────
  const drawer = $('#drawer'), chatList = $('#chatList'), mailList = $('#mailList'), mailNote = $('#mailNote');
  let tab = 'chat', box = 'giftee';
  const unread = { chat: 0, giftee: 0, santa: 0 };
  function drawerOpen() { return !drawer.classList.contains('hidden'); }
  function openDrawer(t = tab) {
    closeModal(); if (games()) t = 'chat';
    tab = t; drawer.classList.remove('hidden'); app.onDrawer(true);
    if (t === 'mail' && S.room?.phase !== 'lobby' && !unread.giftee && unread.santa) box = 'santa';
    renderTabs();
    setTimeout(() => (t === 'chat' ? $('#chatInput') : $('#mailInput')).focus({ preventScroll: true }), 60);
  }
  function closeDrawer() { if (!drawerOpen()) return; drawer.classList.add('hidden'); app.onDrawer(false); document.activeElement?.blur?.(); }
  function toggleDrawer(t) { if (drawerOpen() && tab === t) closeDrawer(); else openDrawer(t); }
  function renderTabs() {
    drawer.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    $('#chatPane').hidden = tab !== 'chat'; $('#mailPane').hidden = tab !== 'mail';
    if (tab === 'chat') { unread.chat = 0; chatList.scrollTop = chatList.scrollHeight; }
    if (tab === 'mail') { renderMail(); unread[box] = 0; }
    badges();
  }
  drawer.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; renderTabs(); });
  drawer.querySelectorAll('[data-box]').forEach(b => b.onclick = () => { box = b.dataset.box; unread[box] = 0; renderMail(); badges(); });
  $('#drawerClose').onclick = closeDrawer;
  function badges() {
    const set = (sel, n) => { const b = $(sel); b.textContent = n > 9 ? '9+' : n || ''; b.hidden = !n; };
    set('#badgeChat', unread.chat); set('#badgeMail', unread.giftee + unread.santa); set('#badgeHud', unread.chat + unread.giftee + unread.santa);
    set('#badgeGiftee', unread.giftee); set('#badgeSanta', unread.santa);
  }
  function chatRow(msg) {
    const m = S.members.get(msg.slot), me = msg.slot === S.me?.slot;
    return el('div', { class: 'msg' + (me ? ' me' : '') }, el('div', { class: 'who' }, dot(m), el('b', { text: msg.name }), el('time', { text: timeOf(msg.ts) })), el('div', { class: 'text', text: msg.text }));
  }
  function setChat(list) { chatList.replaceChildren(...(list.length ? list.map(chatRow) : [el('p', { class: 'empty', text: 'No messages yet. Say hi! 👋' })])); chatList.scrollTop = chatList.scrollHeight; }
  function addChat(msg) {
    chatList.querySelector('.empty')?.remove();
    const stick = chatList.scrollHeight - chatList.scrollTop - chatList.clientHeight < 60;
    chatList.append(chatRow(msg)); while (chatList.children.length > 200) chatList.firstChild.remove();
    if (stick || msg.slot === S.me?.slot) chatList.scrollTop = chatList.scrollHeight;
    if (msg.slot !== S.me?.slot && !(drawerOpen() && tab === 'chat')) { unread.chat++; badges(); }
  }
  $('#chatForm').onsubmit = (e) => { e.preventDefault(); const i = $('#chatInput'), t = i.value.trim(); if (!t) return; if (app.send({ t: 'chat', text: t }) !== false) i.value = ''; };
  function renderMail() {
    drawer.querySelectorAll('[data-box]').forEach(b => b.classList.toggle('on', b.dataset.box === box));
    const lobby = !S.room || S.room.phase === 'lobby', g = S.giftee;
    $('#mailForm').hidden = lobby;
    if (lobby) { mailNote.textContent = 'Santa mail opens after the host draws names. Then you can send anonymous notes to your giftee, and read what your own Secret Santa sends you.'; mailList.replaceChildren(); return; }
    mailNote.textContent = box === 'giftee'
      ? 'Write to your giftee (tap 🎁 My giftee at the top to see who). They see it signed “your Secret Santa”, never your name.'
      : 'Notes from your Secret Santa. You can write back without knowing who they are.';
    $('#mailInput').placeholder = box === 'giftee' ? `Ask ${g ? g.name : 'them'} something sneaky…` : 'Write back to your Santa…';
    const list = S.mail[box] || [];
    mailList.replaceChildren(...(list.length ? list.map(mailRow) : [el('p', { class: 'empty', text: box === 'giftee' ? 'Nothing sent yet. Ask what they like!' : 'No notes from your Santa yet.' })]));
    mailList.scrollTop = mailList.scrollHeight;
  }
  function mailRow(m) {
    const who = m.mine ? 'You' : box === 'giftee' ? (S.giftee?.name || 'Your giftee') : 'Your Secret Santa 🎅';
    return el('div', { class: 'msg' + (m.mine ? ' me' : ' santa') }, el('div', { class: 'who' }, el('b', { text: who }), el('time', { text: timeOf(m.ts) })), el('div', { class: 'text', text: m.text }));
  }
  function setMail() { renderMail(); }
  function addMail(b, msg) {
    if (drawerOpen() && tab === 'mail' && box === b) { mailList.querySelector('.empty')?.remove(); mailList.append(mailRow(msg)); mailList.scrollTop = mailList.scrollHeight; }
    else if (!msg.mine) { unread[b]++; badges(); }
  }
  $('#mailForm').onsubmit = (e) => { e.preventDefault(); const i = $('#mailInput'), t = i.value.trim(); if (!t) return; if (app.send({ t: 'mail', box, text: t }) !== false) i.value = ''; };

  // ───────── modal sheets ─────────
  const modal = $('#modal'), sheet = $('#sheet');
  let modalKind = null, modalId = null, modalRefresh = null, modalOnClose = null;
  function openModal(kind, build, id = null, onClose = null) {
    const prev = modalOnClose; modalOnClose = null; prev && prev();
    modalKind = kind; modalId = id; modalRefresh = build; modalOnClose = onClose;
    sheet.className = { pins: 'board', dropView: 'bignote', film: 'filmbox', nightPick: 'pick' }[kind] || '';      // the board in the garden, and one note from it
    sheet.replaceChildren(...parts(build()));
    modal.classList.remove('hidden');
  }
  function refreshModal(kind) { if (modalKind === kind && modalRefresh) sheet.replaceChildren(...parts(modalRefresh())); }
  // skip empty slots (an optional line that isn't there) instead of printing "null"
  function parts(x) { return [].concat(x).flat(Infinity).filter(k => k !== null && k !== undefined && k !== false); }
  function closeModal() {
    if (!modalKind) return;
    modal.classList.add('hidden'); modalKind = modalId = modalRefresh = null;
    const done = modalOnClose; modalOnClose = null; done && done();
  }

  // ───────── pop-ups: "are you sure?" and your Secret Santa gift tag ─────────
  function ask({ kicker = 'are you sure?', title, text, yes, no = 'Cancel', onYes, onNo = closeModal }) {
    openModal('ask', () => [el('span', { class: 'kicker', text: kicker }), el('h2', { text: title }), text ? el('p', { class: 'ask-text', text }) : null,
      el('div', { class: 'row end' }, el('button', { type: 'button', class: 'ghost', text: no, onclick: () => onNo() }),
        el('button', { type: 'button', class: 'primary', text: yes, onclick: () => { closeModal(); onYes(); } }))]);
  }
  function giftTag({ giftee, redrawn = false, onClose = null }) {
    const r = S.room, m = S.members.get(giftee.slot), wish = (m?.wish || '').trim();
    const short = wish.length > 140 ? wish.slice(0, 137) + '…' : wish;
    openModal('tag', () => [el('div', { class: 'tag-pop' },
      el('span', { class: 'kicker', text: redrawn ? 'names drawn again' : 'the names are drawn' }),
      el('div', { class: 'tag-emoji', text: '🎅' }),
      el('p', { class: 'tag-lead', text: 'You are the Secret Santa for' }),
      el('div', { class: 'tag-card' }, dot(m), el('b', { text: giftee.name })),
      el('div', { class: 'facts' }, r.budget ? el('span', {}, '🎁 budget ', el('b', { text: r.budget })) : null,
        r.exchangeAt ? el('span', {}, '📅 gifts on ', el('b', { text: app.dateText(r.exchangeAt) })) : null),
      el('p', { class: 'tag-wish', text: short ? `Their wishlist: “${short}”` : `${giftee.name} hasn't written a wishlist yet. Check their stocking 🧦 later.` }),
      el('p', { class: 'small', text: 'Shh! Only you can see this. Leave them sneaky hints signed “your Secret Santa”.' }),
      giftRow(),
      el('div', { class: 'row center' },
        el('button', { type: 'button', class: 'ghost', text: 'Read their wishlist 🧦', onclick: () => { closeModal(); openStockings(giftee.slot); } }),
        el('button', { type: 'button', class: 'primary', text: 'My lips are sealed 🤫', onclick: closeModal })))], null, onClose);
  }
  modal.addEventListener('pointerdown', (e) => { if (e.target === modal) closeModal(); });
  const closeX = () => el('button', { class: 'x', type: 'button', 'aria-label': 'Close', text: '✕', onclick: closeModal });

  // ───────── house panel ─────────
  let shownPeople = 0;                                      // how many people the open panel was built for
  let picking = false; const picked = new Set();              // the host is choosing people to delete (slots)
  function openHouse() { picking = false; picked.clear(); openModal('house', buildHouse); }
  // "Last seen 5 min ago", for people who are offline (only if the host has switched it on: otherwise the server sends no times)
  function seenText(ts) {
    const now = app.now(), min = Math.floor((now - ts) / 60000), d = new Date(ts), day = (t) => new Date(t).setHours(0, 0, 0, 0), days = Math.round((day(now) - day(ts)) / 864e5);
    const date = () => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) });
    return `Last seen ${min < 1 ? 'just now' : min < 60 ? `${min} min ago` : `${days < 1 ? 'today' : days === 1 ? 'yesterday' : date()} at ${timeOf(ts)}`}`;
  }
  setInterval(() => { for (const e of document.querySelectorAll('#peopleBox [data-seen]')) e.textContent = seenText(+e.dataset.seen); }, 20000);
  // the list of people: who is online, and one delete button for the host
  function buildPeople() {
    const me = S.me, all = [...S.members.values()].sort((a, b) => a.slot - b.slot), here = (m) => m.online || m.slot === me.slot;
    const canDelete = me.admin && S.room.phase === 'lobby' && all.length > 1;
    if (!canDelete) picking = false;
    for (const slot of [...picked]) if (!picking || !S.members.has(slot)) picked.delete(slot);
    const setPicking = (on) => { picking = on; picked.clear(); refreshPeople(); $('#pickBtn')?.focus({ preventScroll: true }); };
    const row = (m) => {
      const can = picking && m.slot !== me.slot, on = here(m);
      const box = can ? el('input', { type: 'checkbox', checked: picked.has(m.slot), onchange: (e) => { if (e.target.checked) picked.add(m.slot); else picked.delete(m.slot); count(); } }) : null;
      return el('li', { class: on ? 'on' : '' }, el(can ? 'label' : 'div', { class: 'person' }, box, dot(m),
        el('span', { class: 'who' }, el('span', { class: 'nm', text: m.name + (m.slot === me.slot ? ' (you)' : '') }),
          el('span', { class: 'presence', 'data-seen': !on && m.seen ? m.seen : null, text: on ? 'Online' : m.seen ? seenText(m.seen) : 'Offline' })),
        m.admin ? el('span', { class: 'tag', text: 'host' }) : null,
        m.wish && !games() ? el('span', { class: 'tag soft', title: 'has a wishlist', text: '🧦' }) : null,
        m.stars && !games() ? el('span', { class: 'tag soft', text: `⭐${m.stars}` }) : null,
        me.admin && m.guest && !picking ? el('button', { type: 'button', class: 'ghost tiny', title: `${m.name} forgot their PIN`, text: '🔑 New PIN', onclick: () => ask({ kicker: 'forgot their PIN?', title: `Make a new PIN for ${m.name}?`,
          text: `Their old PIN stops working. You get a new one to give to ${m.name}. Everyone in the house sees that you did this.`, yes: 'Make a new PIN', onYes: () => app.send({ t: 'pin', slot: m.slot }), onNo: openModalAgain }) }) : null));
    };
    const del = el('button', { type: 'button', class: 'primary', onclick: () => {
      const gone = all.filter(m => picked.has(m.slot)), names = gone.map(m => m.name).join(', ');
      if (!gone.length) return;
      ask({ title: gone.length === 1 ? `Delete ${names}?` : `Delete ${gone.length} people?`,
        text: `${gone.length === 1 ? 'They lose their' : `${names} lose their`} place, character, ${games() ? 'coins and wins' : 'wishlist and notes'} in this house. They can join again with the invite link.`,
        yes: 'Yes, delete', onYes: () => { for (const m of gone) if (S.members.get(m.slot)?.name === m.name) app.send({ t: 'kick', slot: m.slot }); openHouse(); }, onNo: openModalAgain });
    } });
    const count = () => { del.disabled = !picked.size; del.textContent = picked.size ? `Delete ${picked.size} ${picked.size === 1 ? 'person' : 'people'}` : 'Tick people to delete'; };
    count();
    return el('div', { id: 'peopleBox' },
      el('div', { class: 'people-head' }, el('h3', { text: `People (${all.length}/10)` }), el('span', { class: 'online-n', text: `${all.filter(here).length} online` }),
        canDelete ? el('button', { id: 'pickBtn', type: 'button', class: 'ghost tiny', text: picking ? 'Cancel' : '🗑 Delete', 'aria-label': picking ? 'Cancel deleting' : 'Delete people', onclick: () => setPicking(!picking) }) : null),
      el('ul', { class: 'people' }, all.map(row)), picking ? el('div', { class: 'people-del' }, del) : null);
  }
  // the new PIN, for the host's eyes only. The house keeps no readable copy, so it is shown once
  function showPin(slot, pin) {
    const who = app.nameOf(slot), text = `Your new PIN for our ${games() ? 'games' : 'Secret Santa'} house: ${pin}. Sign in as "${who}" and choose your own PIN: ${app.inviteLink()}`;
    openModal('pin', () => [closeX(), el('span', { class: 'kicker', text: 'only you see this' }), el('h2', { text: `New PIN for ${who}` }), el('p', { class: 'bigpin', text: pin }),
      el('p', { class: 'ask-text', text: `Send it to ${who} now, because it is shown only once. It lets them in one time, and then they choose their own PIN.` }),
      el('div', { class: 'row end' }, el('button', { type: 'button', class: 'ghost', text: 'Copy the message', onclick: async () => { try { await navigator.clipboard.writeText(text); app.toast('Copied'); } catch { app.toast(pin); } } }),
        el('button', { type: 'button', class: 'green', text: 'Send it', onclick: () => shareText(text) }))]);
  }
  async function shareText(text, url) {                      // the phone's own share sheet, or WhatsApp in a browser. The link goes separately, so it is not in the message twice
    if (navigator.share) { try { await navigator.share(url ? { text, url } : { text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    window.open('https://wa.me/?text=' + encodeURIComponent(url ? `${text} ${url}` : text), '_blank', 'noopener');
  }
  function openFilm() { openModal('film', () => [closeX(), el('h2', { text: 'How it works' }), film(), el('p', { class: 'small', text: 'Two minutes: joining, the draw, secret notes, hints and tasks, and the reveal.' })], null, () => { sheet.querySelector('video')?.pause(); app.filming(false); }); app.filming(true); }
  function openModalAgain() { openModal('house', buildHouse); }   // back to the list with the same people ticked
  function refreshPeople() { $('#peopleBox')?.replaceWith(buildPeople()); }
  function buildHouse() {
    shownPeople = S.members.size;
    const r = S.room, me = S.me, lobby = r.phase === 'lobby', play = games();
    const link = app.inviteLink();
    const share = () => shareText(play ? `Come and play in our games house "${r.title}" 🎲` : `Join our Secret Santa house "${r.title}" 🎄`, link);
    const copy = async () => { try { await navigator.clipboard.writeText(link); app.toast(`Invite link copied ${play ? '🎲' : '🎄'}`); } catch { app.toast(link); } };
    const facts = play ? null : el('div', { class: 'facts' },
      r.budget ? el('span', {}, '🎁 ', el('b', { text: r.budget })) : null,
      r.exchangeAt ? el('span', {}, '📅 gifts ', el('b', { text: app.dateText(r.exchangeAt) })) : null,
      r.revealAt ? el('span', {}, '🎉 reveal ', el('b', { text: app.dateText(r.revealAt) })) : null);
    const out = [closeX(), el('span', { class: 'kicker', text: `hosted by ${r.host}` }), el('h2', { text: r.title }), facts,
      el('div', { class: 'invite' }, el('input', { readonly: true, value: link, onfocus: (e) => e.target.select() }), el('button', { type: 'button', text: 'Copy', onclick: copy }), el('button', { type: 'button', class: 'green', text: 'Share', onclick: share })),
      buildPeople()];
    if (!me.admin && play) out.push(el('p', { class: 'small host-note', text: `Sit down at any game and play. ${r.host} (the host) can start a Game night, or change how the house looks.` }));
    if (!me.admin && !play) {
      // guests only see what the host can do, so nobody hunts for a Draw button they don't have
      const msg = lobby ? `Only ${r.host} (the host) can draw names. When everyone is in, ask them to press Draw on their phone or laptop.`
        : r.phase === 'drawn' ? `Names are drawn. ${r.revealAt ? `The reveal happens at ${app.dateText(r.revealAt)}, or when ${r.host} presses Reveal.` : `${r.host} (the host) starts the reveal when it's gift time.`}`
        : 'Everyone has been revealed. Merry Christmas! 🎄';
      out.push(el('p', { class: 'small host-note', text: msg }));
    }
    if (me.admin) {
      const n = S.members.size, box2 = el('div', { class: 'host-box' }, el('h3', { text: 'Host controls' }));
      if (play) { const on = app.night.on(); box2.append(el('p', { class: 'small', text: on ? 'A Game night is going on. You can skip a game or end it on the games board.' : 'Pick a few games, everybody plays them one after another, and the best one gets the crown.' }), el('button', { type: 'button', class: 'primary', text: on ? '🏆 See the Game night' : '🏆 Start a Game night', onclick: () => (on ? app.night.board() : app.night.pick()) })); }
      if (lobby && !play) box2.append(el('p', { class: 'small', text: n < 3 ? `You need at least 3 people to draw names (now ${n}). Share the invite link!` : 'When everyone is in, draw names. Each person secretly gets one giftee. You play too, and you won\'t see the list either.' }),
        n >= 3 ? el('button', { type: 'button', class: 'primary', text: `🎅 Draw names for ${n} people`, onclick: () => ask({ title: `Draw names for ${n} people?`,
          text: `Everyone, you included, secretly gets one person to buy a gift for, and sees it in a pop-up. Nobody new can join after this.`, yes: 'Yes, draw names!', onYes: () => app.send({ t: 'draw' }) }) })
          : el('button', { class: 'primary', disabled: true, text: 'Draw names' }));
      if (r.phase === 'drawn') box2.append(el('p', { class: 'small', text: r.revealAt ? `The reveal happens by itself at ${app.dateText(r.revealAt)}, or press the button.` : 'When gifts are exchanged, press reveal: everyone watches who had whom.' }),
        el('div', { class: 'row' }, el('button', { type: 'button', class: 'primary', text: 'Reveal everyone now 🎉', onclick: () => ask({ title: 'Reveal everyone now?',
            text: 'Everyone sees who was whose Secret Santa. Do this when the gifts have been given.', yes: 'Yes, reveal! 🎉', onYes: () => app.send({ t: 'reveal' }) }) }),
          el('button', { type: 'button', class: 'ghost', text: 'Redraw names', onclick: () => ask({ title: 'Redraw names?',
            text: 'Everyone loses their giftee and the house opens again, so people can join or be removed. Then you draw again.', yes: 'Yes, redraw', onYes: () => app.send({ t: 'undraw' }) }) })),
        el('p', { class: 'small', text: 'Redraw takes the house back to the waiting stage, so people can join or be removed. Then draw again.' }));
      if (r.phase === 'revealed') box2.append(el('p', { class: 'small', text: 'Everyone has seen the reveal. Want another round with the same people?' }), el('button', { type: 'button', class: 'ghost', text: 'Start a new round', onclick: () => ask({ title: 'Start a new round?', text: 'The house goes back to waiting, then you draw names again.', yes: 'Yes, new round', onYes: () => app.send({ t: 'undraw' }) }) }));
      const ti = el('input', { value: r.title, maxlength: 40 }), bu = el('input', { value: r.budget || '', maxlength: 30, placeholder: 'e.g. ₹500' });
      const ex = el('input', { type: 'date', value: r.exchangeAt ? r.exchangeAt.slice(0, 10) : '' }), rv = el('input', { type: 'datetime-local', value: r.revealAt || '' });
      box2.append(el('form', { class: 'settings', onsubmit: (e) => { e.preventDefault(); if (app.send({ t: 'settings', s: { title: ti.value, budget: bu.value, exchangeAt: ex.value, revealAt: rv.value, tz: new Date().getTimezoneOffset() } }) !== false) app.toast('Saved'); } },
        el('label', {}, el('span', { text: 'House name' }), ti), play ? null : [el('label', {}, el('span', { text: 'Gift budget' }), bu),
        el('label', {}, el('span', { text: 'Gift exchange day' }), ex), el('label', {}, el('span', { text: 'Automatic reveal (optional)' }), rv)],
        el('button', { type: 'submit', class: 'ghost', text: 'Save changes' })), play ? lookPicker() : '',
        el('label', { class: 'switch' }, el('span', {}, el('b', { text: 'Show “last seen”' }), el('span', { class: 'small', text: 'Everyone sees when people who are offline were last here.' })),
          el('input', { id: 'seenOn', type: 'checkbox', role: 'switch', checked: !!r.lastSeen, onchange: (e) => { const q = e.target; app.send({ t: 'lastSeen', on: q.checked }); setTimeout(() => { q.checked = !!S.room.lastSeen; }, 2500); } })),       // no connection? Then it goes back to what is true
        kindRow());
      out.push(box2);
    }
    out.push(el('div', { class: 'row me' },
      play ? null : el('button', { type: 'button', class: 'ghost', text: FILM.label, onclick: openFilm }),
      el('button', { type: 'button', class: 'ghost', text: 'Change my character', onclick: () => { closeModal(); app.openCreator(); } }),
      r.phase === 'revealed' ? el('button', { type: 'button', class: 'green', text: '📸 Group photo by the tree', onclick: () => { closeModal(); app.groupPhoto(); } }) : null,
      r.phase === 'revealed' ? el('button', { type: 'button', class: 'ghost', text: 'Watch the reveal again', onclick: () => { closeModal(); app.replayReveal(); } }) : null,
      el('button', { type: 'button', class: 'ghost', text: 'Sign out', onclick: async () => { await post('/auth/logout'); location.href = '/'; } })));
    return out;
  }

  // how a games house looks: saved at once, and everybody sees it change
  function lookPicker() {
    const pick = (id, icon, label) => el('button', { type: 'button', class: S.room.look === id ? 'on' : '', 'aria-pressed': String(S.room.look === id), text: `${icon} ${label}`, onclick: () => { if (S.room.look !== id) app.send({ t: 'settings', s: { look: id } }); } });
    return el('div', { id: 'lookRow', class: 'lookrow' }, el('span', { text: 'The garden' }), el('div', { class: 'seg' }, pick('snow', '❄️', 'Snowy'), pick('green', '🌿', 'Green')));
  }
  // Secret Santa house ↔ games house. Not while names are drawn, or somebody's secret would be lost
  function kindRow() {
    const play = games(), ph = S.room.phase, go = (kind) => app.send({ t: 'kind', kind });
    const change = () => {
      if (play) ask({ kicker: 'change the house', title: 'Turn this into a Secret Santa house?', text: `The Christmas things come back, and you can draw names when at least 3 people are here. Everybody keeps their character, coins and wins.${app.night?.on() ? ' The Game night that is going on now ends without a champion.' : ''}`, yes: 'Yes, make it Secret Santa 🎁', no: 'No, keep it', onYes: () => go('santa'), onNo: openModalAgain });
      else if (ph === 'drawn') ask({ kicker: 'names are drawn', title: 'First the reveal', text: 'Everybody has a secret giftee now, so the house can\'t be changed yet. Do the reveal first, or cancel the draw. You can already play all the games: take the lift.', yes: 'Cancel the draw', no: 'Keep the draw', onNo: openModalAgain,
        onYes: () => ask({ title: 'Really cancel the draw?', text: 'Everyone loses their giftee, and the notes they sent as a Secret Santa. This can\'t be undone.', yes: 'Yes, cancel the draw', no: 'No, keep it', onYes: () => app.send({ t: 'undraw' }), onNo: openModalAgain }) });
      else ask({ kicker: 'change the house', title: 'Turn this into a games house?', text: `No more names and gifts, just a house to play in. Everybody keeps their character, coins and wins. Wishlists and dates are hidden, and come back if you change it back.${ph === 'revealed' ? '\n\nOne thing is lost: the list of who was whose Secret Santa, with the reveal and the Santa mail. Take the group photo first!' : ''}`, yes: 'Yes, make it a games house 🎲', no: 'No, keep it', onYes: () => go('games'), onNo: openModalAgain });
    };
    return el('div', { class: 'kindrow' }, el('div', {}, el('b', { text: play ? 'Doing a Secret Santa?' : 'Just want to play?' }), el('span', { class: 'small', text: play ? 'Turn this into a Secret Santa house. You can always change it back.' : 'Turn this into a games house. You can always change it back.' })),
      el('button', { type: 'button', class: 'ghost', text: play ? '🎁 Secret Santa' : '🎲 Games house', onclick: change }));
  }

  // ───────── "I bought my gift" (a present appears under the tree) ─────────
  function giftRow() {
    if (!S.giftee || !S.room || S.room.phase === 'lobby') return null;
    const done = !!S.bought, n = S.room.gifts || 0;
    return el('div', { class: 'giftrow' + (done ? ' done' : '') },
      el('div', { class: 'gr-text' }, el('b', { text: done ? 'Your present is under the tree 🎁' : `Got ${S.giftee.name}'s gift yet?` }),
        el('span', { class: 'small', text: `${n} of ${S.members.size} presents under the tree. Nobody sees whose is whose.` })),
      el('button', { type: 'button', class: done ? 'ghost tiny' : 'green', text: done ? 'Undo' : 'I bought it! 🎁', onclick: () => app.send({ t: 'bought', on: !done }) }));
  }
  function giftChanged() { if (modalKind === 'stockings' || modalKind === 'tag') refreshModal(modalKind); }

  // ───────── stockings & wishlists ─────────
  function openStockings(focusSlot = null) { openModal('stockings', () => buildStockings(focusSlot)); }
  function buildStockings(focusSlot) {
    const me = mine(), g = S.giftee && S.room.phase !== 'lobby' ? S.giftee.slot : null;
    const ta = el('textarea', { rows: 4, maxlength: 600, placeholder: 'Things you would love: books, sizes, colours, snacks… and things you DON\'T want.', value: me?.wish || '' });
    const saved = el('span', { class: 'small' });
    const items = [...S.members.values()].filter(m => m.slot !== S.me.slot).sort((a, b) => (b.slot === g) - (a.slot === g) || a.slot - b.slot).map(m => el('li', { class: (m.slot === g ? 'giftee' : '') + (m.slot === focusSlot ? ' focus' : '') },
      el('div', { class: 'who' }, dot(m), el('b', { text: m.name }), m.slot === g ? el('span', { class: 'tag', text: '🎁 your giftee' }) : null),
      el('p', { class: m.wish ? '' : 'empty', text: m.wish || 'Nothing in this stocking yet.' })));
    const out = [closeX(), el('span', { class: 'kicker', text: 'stockings on the mantel' }), el('h2', { text: 'Wishlists' }), giftRow(),
      el('div', { class: 'mywish' }, el('h3', { text: 'Your stocking' }), ta,
        el('div', { class: 'row' }, el('button', { type: 'button', class: 'primary', text: 'Save my wishlist', onclick: () => { saved.textContent = app.send({ t: 'wish', text: ta.value }) !== false ? 'Saved ✓' : ''; } }), saved)),
      el('ul', { class: 'wishes' }, items)];
    if (focusSlot !== null) setTimeout(() => sheet.querySelector('li.focus')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80);
    return out;
  }
  function wishChanged(slot) { if (modalKind === 'stockings' && slot !== S.me.slot) refreshModal('stockings'); }

  // ───────── hints and tasks (older houses may still have notes): only ever for your own giftee, always signed “your Secret Santa” (the group chat is for the rest) ─────────
  const myGiftee = () => (S.room.phase !== 'lobby' && S.giftee) || null;
  function dropForm(spot, preset = {}) {
    const st = { kind: preset.kind || 'hint', text: preset.text || '' };
    const build = () => {
      const giftee = myGiftee();
      if (!giftee) return [closeX(), el('p', { text: 'Names are not drawn yet, so you have no giftee to leave this for.' })];
      const kinds = el('div', { class: 'seg' }, [['hint', 'Hint ?'], ['task', 'Task !']].map(([k, l]) => el('button', { type: 'button', class: st.kind === k ? 'on' : '', text: l, onclick: () => { st.kind = k; refreshModal('dropForm'); } })));
      const text = el('textarea', { rows: 3, maxlength: 280, value: st.text, placeholder: st.kind === 'hint' ? 'A clue about your gift… (“It\'s something you can wear”)' : 'A fun task… (“Send a selfie in a Santa hat to the chat”)', oninput: (e) => { st.text = e.target.value; } });
      const { set, max } = S.tasks, isTask = st.kind === 'task', full = isTask && set >= max;
      const help = { hint: 'Hints are clues about your gift.', task: 'Tasks are little dares. When they do it, you confirm and they get a ⭐.' }[st.kind];
      const top = [closeX(), el('span', { class: 'kicker', text: `leave a ${st.kind} in the house` }), el('h2', { text: !isTask ? 'Drop a hint' : full ? `All ${max} tasks are set` : `Set task ${set + 1} of ${max}` }), kinds];
      if (full) return [...top, el('p', { text: `You can set ${max} tasks for ${giftee.name}, and you have used them all. Hints have no limit.` }),
        el('p', { class: 'small', text: 'Changed your mind? Open a task that is not finished yet and remove it. Then you can set a new one.' }),
        el('div', { class: 'row end' }, el('button', { type: 'button', class: 'primary', text: 'See the tasks', onclick: () => openPins('task') }))];
      return [...top, el('p', { class: 'small', text: help }),
        el('div', { class: 'field' }, el('span', { text: 'For' }), el('b', { class: 'forwho', text: `${giftee.name} 🎁 (your giftee)` }), el('span', { text: 'Something for everyone? Use the group chat 💬' })),
        el('label', { class: 'field' }, el('span', { text: 'Says' }), text),
        el('div', { class: 'field' }, el('span', { text: 'Signed' }), el('b', { class: 'forwho', text: 'Your Secret Santa 🎅' })),
        el('p', { class: 'small warn', text: 'Everyone in the house can read it, but nobody (not even the host) sees it was you. Careful what you write!' }),
        el('div', { class: 'row end' }, el('button', { type: 'button', class: 'ghost', text: 'Pick another spot', onclick: () => { closeModal(); app.beginDrop(); } }),
          el('button', { type: 'button', class: 'primary', text: 'Put it there', onclick: () => {
            if (!st.text.trim()) { text.focus(); return; }
            const g = myGiftee(); if (!g) { refreshModal('dropForm'); return; }
            if (app.send({ t: 'drop', kind: st.kind, to: g.slot, text: st.text, santa: true, L: spot.L, x: spot.x, z: spot.z }) === false) return;       // not sent: keep what was written
            closeModal(); app.toast(isTask ? `🎅 Task ${set + 1} of ${max} dropped. Nobody saw a thing…` : '🎅 Dropped. Nobody saw a thing…');
          } }))];
    };
    openModal('dropForm', build);
  }
  function tasksChanged() { refreshModal('dropForm'); }     // you set or removed a task on another device while the form is open
  // ───────── the poster board in the garden: every hint and task in one list ─────────
  const pinFrom = (d) => (d.santa ? (d.mine ? 'You, signed as Secret Santa 🎅' : d.to === S.me.slot ? 'Your Secret Santa 🎅' : `${app.nameOf(d.to)}'s Secret Santa 🎅`) : d.mine ? 'You' : d.from);
  const pinFor = (d) => (d.to === 'all' ? 'everyone' : d.to === S.me.slot ? 'you' : app.nameOf(d.to));
  let pinTab = 'all';
  function openPins(tab = 'all') { pinTab = tab; openModal('pins', buildPins); }
  // what you can do with a hint or a task: the same buttons on the board and on the single note
  function pinActs(d) {
    const forMe = d.to === 'all' || d.to === S.me.slot, b = (text, cls, m) => el('button', { type: 'button', class: cls, text, onclick: () => app.send(m) });
    if (d.kind !== 'task') return [];
    if (d.status === 'open' && forMe && !d.mine) return [b('I did it ✔', 'primary', { t: 'dropDone', id: d.id })];
    if (d.status === 'done' && d.mine) return [b(`Yes, ${d.doer} did it ⭐`, 'primary', { t: 'dropOk', id: d.id }), b('Not yet', 'ghost', { t: 'dropNo', id: d.id })];
    return [];
  }
  function buildPins() {
    const all = app.pins(), of = (k) => all.filter(d => k === 'all' || d.kind === k), list = of(pinTab), cork = () => sheet.querySelector('.cork');
    const at = cork()?.scrollTop; if (at) requestAnimationFrame(() => { if (cork()) cork().scrollTop = at; });      // a new note comes in: stay where you were reading
    const paper = (cls, n, ...kids) => el('li', { class: 'pnote ' + cls, style: `--r:${((n * 37) % 7 - 3) * 0.55}deg` }, kids);
    const head = (kind, who, me) => el('span', { class: 'pn-head' }, el('b', { text: { hint: 'Hint ?', task: 'Task !' }[kind] || 'Note' }), who ? el('span', { class: me ? 'me' : '', text: `for ${who}` }) : null);
    const note = (d) => {
      const acts = pinActs(d);
      return paper(`${d.kind} ${d.status || ''}`, d.id,
        el('button', { type: 'button', class: 'pn-read', title: 'Open this note', onclick: () => app.openPin(d) }, head(d.kind, pinFor(d), d.to === S.me.slot), el('span', { class: 'pn-text', text: d.text }), el('span', { class: 'pn-from', text: `From ${pinFrom(d).replace(/^You/, 'you')}` })),
        d.kind !== 'task' ? null : d.status === 'ok' ? el('span', { class: 'pn-stamp', text: `Done by ${d.doer} ⭐` }) : el('span', { class: 'pn-state', text: d.status === 'done' ? `${d.doer} says it's done` : 'Not done yet' }),
        acts.length ? el('div', { class: 'pn-acts' }, acts) : null);
    };
    const tabs = all.length ? el('div', { class: 'seg' }, [['all', 'All'], ['hint', 'Hints'], ['task', 'Tasks']].map(([k, l]) => el('button', { type: 'button', class: pinTab === k ? 'on' : '', 'aria-pressed': String(pinTab === k), text: `${l} (${of(k).length})`, onclick: () => { pinTab = k; if (cork()) cork().scrollTop = 0; refreshModal('pins'); } }))) : null;
    const empty = [paper('blank', 3, el('span', { class: 'pn-text', text: all.length ? (pinTab === 'task' ? 'No tasks yet…' : 'No hints yet…') : 'Nothing here yet…' }))];
    if (!all.length) empty.push(paper('hint', 5, head('hint'), el('span', { class: 'pn-text', text: 'A clue about your gift, from your Secret Santa.' })), paper('task', 1, head('task'), el('span', { class: 'pn-text', text: 'A little dare. Do it and you get a ⭐' })));
    return [closeX(), el('div', { class: 'bd-head' }, el('h2', { text: 'Hints & Tasks' }), tabs),
      el('div', { class: 'cork', tabindex: '0', role: 'region', 'aria-label': 'Pinned hints and tasks' }, el('ul', { class: 'pnotes' + (list.length ? '' : ' none') }, list.length ? list.map(note) : empty)),
      el('div', { class: 'bd-foot' }, myGiftee() ? el('button', { type: 'button', class: 'primary', text: '📌 Leave a hint or task', onclick: () => { closeModal(); app.beginDrop(); } }) : el('span', { text: 'After the names are drawn, you can leave hints and tasks for your giftee.' }))];
  }
  function dropView(d, board = false) {
    const build = () => {
      const cur = S.drops.get(d.id); if (!cur) return [closeX(), el('p', { text: 'This was removed.' })];
      const task = cur.kind === 'task';
      const from = pinFrom(cur), to = pinFor(cur);
      const status = !task ? null : cur.status === 'open' ? 'Not done yet' : cur.status === 'done' ? `${cur.doer} says it's done. Waiting for ${cur.mine ? 'you' : 'the author'} to check.` : `Done by ${cur.doer} ⭐`;
      const acts = board ? [el('button', { type: 'button', class: 'ghost', text: '← All hints & tasks', onclick: () => openPins(pinTab) })] : [];
      acts.push(...pinActs(cur));
      if (cur.mine) acts.push(confirmBtn('Remove', 'Tap again to remove', () => { app.send({ t: 'dropDel', id: cur.id }); closeModal(); }, 'ghost'));
      return [closeX(), el('span', { class: 'kicker', text: `${cur.kind}${cur.private ? ' · just for ' + to : ' for ' + to}` }), el('h2', { text: `From ${from}` }),
        el('p', { class: 'droptext', text: cur.text }), status ? el('p', { class: 'small status ' + cur.status, text: status }) : null,
        el('div', { class: 'row end' }, acts)];
    };
    openModal('dropView', build, d.id);
  }
  function dropChanged(d) {
    refreshModal('pins');
    if (modalKind === 'dropView' && modalId === d.id) { if (d.deleted) closeModal(); else refreshModal('dropView'); }
  }

  // ───────── HUD buttons ─────────
  $('#chatBtn').onclick = () => toggleDrawer('chat');
  $('#houseBtn').onclick = () => (modalKind === 'house' ? closeModal() : openHouse());
  $('#stockBtn').onclick = () => (modalKind === 'stockings' ? closeModal() : openStockings());
  $('#dropBtn').onclick = () => { if (app.isPlacing()) { app.cancelDrop(); app.toast('Cancelled'); } else app.beginDrop(); };
  $('#nightChip').onclick = () => (modalKind === 'night' ? closeModal() : app.night.board());
  $('#gifteeChip').onclick = () => { if (!S.giftee) return; if (S.room?.phase === 'revealed') openStockings(S.giftee.slot); else giftTag({ giftee: S.giftee }); };

  // someone coming online or going only redraws the list, so the host's half-typed settings stay
  function renderMembers() {
    if (modalKind === 'house') { if (shownPeople === S.members.size) { refreshPeople(); const q = $('#seenOn'); if (q) q.checked = !!S.room.lastSeen; } else refreshModal('house'); }
    if (modalKind === 'stockings') refreshModal('stockings');
  }
  function renderRoom() { if (games() && tab === 'mail') { tab = 'chat'; if (drawerOpen()) renderTabs(); } refreshModal('house'); refreshModal('pins'); if (tab === 'mail') renderMail(); badges(); }

  return {
    gate, hideGate, creator,
    openDrawer, closeDrawer, toggleDrawer, drawerOpen, drawerTab: () => tab,
    setChat, addChat, setMail, addMail,
    openHouse, openFilm, showPin, openStockings, wishChanged, giftChanged, dropForm, dropView, dropChanged, tasksChanged, openPins, giftTag, ask,
    renderMembers, renderRoom,
    modalOpen: () => !!modalKind || !creatorEl.classList.contains('hidden') || !gateEl.classList.contains('hidden'),
    closeTop: () => { if (modalKind) { closeModal(); return true; } if (drawerOpen()) { closeDrawer(); return true; } if (!creatorEl.classList.contains('hidden') && cCanCancel) { closeCreator(false); return true; } return false; },
    closeAll: () => { closeModal(); closeDrawer(); },
    panel: { el, ask, closeX, open: openModal, close: closeModal, refresh: refreshModal },      // for the panels of the Game night (night.js)
  };
}
