// Home page: sign in as a host, see your houses, build a new one.
const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
async function api(path, data, method = 'POST') {
  // a request that never answers must not leave a button greyed out for ever, and "Failed to fetch" tells nobody anything
  let r, j = {};
  try {
    r = await fetch(path, { signal: AbortSignal.timeout?.(20000), ...(data === undefined ? { cache: 'no-store' } : { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }) });
  } catch { throw new Error('Could not reach the server. Check your internet and try again.'); }
  try { j = await r.json(); } catch {}
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong.'), { status: r.status });
  return j;
}
const dateText = (iso) => (iso ? new Date(iso.length === 10 ? iso + 'T00:00' : iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '');
const PHASE = { lobby: 'waiting for the draw', drawn: 'names drawn 🤫', revealed: 'revealed 🎉' };
const about = (r) => (r.kind === 'games' ? 'games house 🎲' : `${PHASE[r.phase] || r.phase}${r.exchangeAt ? ' · gifts ' + dateText(r.exchangeAt) : ''}`);

// the film is only loaded when somebody presses play
$('#filmPlay').onclick = () => {
  const v = el('video', { src: '/how-it-works.mp4', poster: '/how-it-works.jpg', controls: true, playsInline: true, autoplay: true }), button = $('#filmPlay');
  // no internet, or it broke off: bring the play button back instead of leaving a dead box
  v.onerror = () => { button.querySelector('.film-t b').textContent = 'The film did not load'; button.querySelector('.film-t small').textContent = 'tap to try again'; $('#film').replaceChildren(button); };
  v.setAttribute('aria-label', 'How it works: a film of two minutes'); $('#film').replaceChildren(v); v.focus(); v.play().catch(() => {});
};

// the Android app: no use on an iPhone, and not needed when you are in it already
$('#app').hidden = /iPhone|iPad|iPod|SecretSantaHouseApp/.test(navigator.userAgent);

async function main() {
  let me;
  try { me = await api('/api/me'); }
  catch (e) {                                    // not the same as "signed out": say so and let them try again
    const box = el('section', { className: 'card' }, el('p', { className: 'note', textContent: e.message }), el('button', { type: 'button', textContent: 'Try again', onclick: () => { box.remove(); main(); } }));
    box.firstChild.setAttribute('role', 'alert'); $('footer').before(box); return;
  }
  const host = me.user && (me.user.kind === 'google' || me.user.kind === 'dev');
  if (!host) return showAuth(me);
  $('#dash').hidden = false;
  $('#hello').textContent = `Hi ${me.user.name} 👋`;
  $('#logout').onclick = async () => { try { await api('/auth/logout', {}); location.reload(); } catch (e) { $('#roomsNote').textContent = e.message; } };
  loadRooms();
  // Secret Santa or games: each has its own questions. What is hidden is switched off as well, so it isn't sent along
  const form = $('#create'), choose = () => {
    const kind = form.elements.kind.value;
    for (const q of form.querySelectorAll('[data-kind]')) { const on = q.dataset.kind === kind; q.hidden = !on; for (const i of q.querySelectorAll('input')) i.disabled = !on; }
    form.elements.title.placeholder = kind === 'games' ? 'Friday Night Games' : 'The Office Elves'; $('#build').textContent = kind === 'games' ? 'Build the house 🎲' : 'Build the house 🎄';
  };
  form.addEventListener('change', (e) => { if (e.target.name === 'kind') choose(); }); choose();
  // back button from a house: the browser shows this page as it was, so ask again
  addEventListener('pageshow', (e) => { if (e.persisted) loadRooms(); });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const go = $('#build'); if (go.disabled) return;          // a double tap built two houses
    const f = new FormData(e.target), body = Object.fromEntries(f.entries()), play = body.kind === 'games'; go.disabled = true;
    body.title = body.title.trim() || (play ? 'Our games house' : 'Our Secret Santa');
    body.tz = new Date().getTimezoneOffset();
    $('#createNote').textContent = 'Building…';
    try {
      const { code } = await api('/api/rooms', body);
      const link = `${location.origin}/h/${code}`;
      $('#createNote').textContent = '';
      $('#made').hidden = false; $('#madeTitle').textContent = body.title;
      $('#copyLink').textContent = 'Copy'; $('#copyNote').textContent = '';
      $('#madeLink').value = link; $('#openHouse').href = `/h/${code}`;
      $('#copyLink').onclick = async () => { try { await navigator.clipboard.writeText(link); $('#copyLink').textContent = 'Copied ✓'; } catch { $('#madeLink').focus(); $('#madeLink').setSelectionRange(0, link.length); $('#copyNote').textContent = 'Could not copy by itself: press and hold the selected link, then copy.'; } };
      $('#shareLink').onclick = async () => {
        const text = play ? `Come and play in our games house "${body.title}" 🎲` : `Join our Secret Santa house "${body.title}" 🎄`;        // the link goes separately, so it is not in the message twice
        if (navigator.share) { try { await navigator.share({ text, url: link }); return; } catch (e) { if (e.name === 'AbortError') return; } }
        open('https://wa.me/?text=' + encodeURIComponent(`${text} ${link}`), '_blank', 'noopener');
      };
      form.reset(); choose(); $('#made').scrollIntoView({ behavior: 'smooth', block: 'center' }); loadRooms();
    } catch (err) {
      if (err.status === 401) return location.reload();            // the sign-in ran out: show it again
      $('#createNote').textContent = err.message;
    } finally { go.disabled = false; }
  };
}

async function loadRooms() {
  const list = $('#rooms');
  try {
    const { rooms } = await api('/api/rooms');
    // an empty list is also what a run-out sign-in gets
    if (!rooms.length) { const { user } = await api('/api/me'); if (!user || user.kind === 'guest') return location.reload(); }
    list.replaceChildren(...(rooms.length ? rooms.map(room) : [el('li', { className: 'muted', textContent: 'No houses yet. Build one below!' })]));
  } catch { list.replaceChildren(el('li', { className: 'muted' }, 'Could not load your houses. ', el('button', { type: 'button', className: 'ghost small-btn', textContent: 'Try again', onclick: loadRooms }))); }
}
// one house in the list. Its host can delete it: the row then first asks if they are sure
function room(r) {
  const li = el('li'), bin = r.role === 'host' ? el('button', { type: 'button', className: 'bin', textContent: 'Delete', onclick: () => sure(li, r, show) }) : null;
  bin?.setAttribute('aria-label', `Delete ${r.title}`);
  function show(back) {
    li.className = ''; li.onkeydown = null; li.replaceChildren(
      el('a', { href: `/h/${r.code}` },
        el('b', { textContent: r.title }),
        el('span', { className: 'muted small', textContent: `${r.role === 'host' ? 'you host' : `hosted by ${r.host}`} · ${r.count}/10 · ${about(r)}` })),
      el('span', { className: 'go', textContent: '→' }), ...(bin ? [bin] : []));
    if (back) bin.focus();
  }
  show(); return li;
}
function sure(li, r, show) {
  const note = el('p', { className: 'note' }), no = el('button', { type: 'button', className: 'ghost small-btn', textContent: 'Keep it', onclick: () => show(true) });
  const yes = el('button', { type: 'button', className: 'primary small-btn', textContent: 'Yes, delete', onclick: async () => {
    yes.disabled = no.disabled = true; yes.textContent = 'Deleting…'; note.textContent = '';
    try { await api(`/api/rooms/${r.code}`, {}, 'DELETE'); }
    catch (e) { if (e.status !== 404) { yes.disabled = no.disabled = false; yes.textContent = 'Yes, delete'; note.textContent = e.message; return; } }       // 404: it was already gone
    if ($('#madeLink').value.endsWith('/' + r.code)) $('#made').hidden = true;
    $('#roomsNote').textContent = `“${r.title}” is deleted.`; await loadRooms(); $('#roomsTitle').focus();
  } });
  note.setAttribute('role', 'alert');
  li.className = 'sure'; li.onkeydown = (e) => { if (e.key === 'Escape' && !no.disabled) show(true); };
  li.replaceChildren(el('b', { textContent: `Delete “${r.title}”?` }),
    el('span', { className: 'small', textContent: `Everything in it is gone for ${r.count > 1 ? `all ${r.count} people` : 'good'}: characters, ${r.kind === 'games' ? 'coins, wins, trophies and the chat' : 'wishlists, chat, hints and secret notes'}${r.phase === 'lobby' ? '' : ', and who drew whom'}. The invite link stops working. You can't undo this.` }),
    el('div', { className: 'sure-btns' }, no, yes), note);
  no.focus();
}

function showAuth(me) {
  $('#auth').hidden = false;
  if (me.user && me.user.kind === 'guest' && me.user.room) {
    $('#authNote').replaceChildren('You are signed in as a guest (', el('b', { textContent: me.user.name }), '). ', el('a', { href: `/h/${me.user.room}`, textContent: 'Back to your house →' }));
  }
  if (me.googleClientId) {
    const s = el('script', { src: 'https://accounts.google.com/gsi/client', async: true });
    s.onerror = () => { $('#authNote').textContent = 'Google sign-in could not load. Check your internet (or your ad blocker) and reload the page.'; };
    s.onload = () => {
      google.accounts.id.initialize({ client_id: me.googleClientId, callback: async (resp) => {
        try { $('#authNote').textContent = 'Signing in…'; await api('/auth/google', { credential: resp.credential }); location.reload(); }
        catch (e) { $('#authNote').textContent = e.message; }
      } });
      google.accounts.id.renderButton($('#gsi'), { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with', width: 280 });
    };
    document.head.append(s);
  } else $('#noGoogle').hidden = false;
  if (me.devLogin) {
    $('#devForm').hidden = false;
    $('#devForm').onsubmit = async (e) => { e.preventDefault(); try { await api('/auth/dev', { name: $('#devName').value }); location.reload(); } catch (err) { $('#authNote').textContent = err.message; } };
  }
}
main();
