// Home page: sign in as a host, see your houses, build a new one.
const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
async function api(path, data) {
  const r = await fetch(path, data === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  let j = {}; try { j = await r.json(); } catch {}
  if (!r.ok) throw new Error(j.error || 'Something went wrong.');
  return j;
}
const dateText = (iso) => (iso ? new Date(iso.length === 10 ? iso + 'T00:00' : iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '');
const PHASE = { lobby: 'waiting for the draw', drawn: 'names drawn 🤫', revealed: 'revealed 🎉' };

// the film is only loaded when somebody presses play
$('#filmPlay').onclick = () => {
  const v = el('video', { src: '/how-it-works.mp4', poster: '/how-it-works.jpg', controls: true, playsInline: true, autoplay: true });
  v.setAttribute('aria-label', 'How it works: a film of two minutes'); $('#film').replaceChildren(v); v.focus(); v.play().catch(() => {});
};

// the Android app: no use on an iPhone, and not needed when you are in it already
$('#app').hidden = /iPhone|iPad|iPod|SecretSantaHouseApp/.test(navigator.userAgent);

async function main() {
  const me = await api('/api/me').catch(() => ({ user: null }));
  const host = me.user && (me.user.kind === 'google' || me.user.kind === 'dev');
  if (!host) return showAuth(me);
  $('#dash').hidden = false;
  $('#hello').textContent = `Hi ${me.user.name} 👋`;
  $('#logout').onclick = async () => { await api('/auth/logout', {}); location.reload(); };
  loadRooms();
  $('#create').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), body = Object.fromEntries(f.entries());
    body.tz = new Date().getTimezoneOffset();
    $('#createNote').textContent = 'Building…';
    try {
      const { code } = await api('/api/rooms', body);
      const link = `${location.origin}/h/${code}`;
      $('#createNote').textContent = '';
      $('#made').hidden = false; $('#madeTitle').textContent = body.title || 'Our Secret Santa';
      $('#madeLink').value = link; $('#openHouse').href = `/h/${code}`;
      $('#copyLink').onclick = async () => { try { await navigator.clipboard.writeText(link); $('#copyLink').textContent = 'Copied ✓'; } catch { $('#madeLink').select(); } };
      $('#shareLink').onclick = async () => {
        const text = `Join our Secret Santa house "${body.title}" 🎄`;        // the link goes separately, so it is not in the message twice
        if (navigator.share) { try { await navigator.share({ text, url: link }); return; } catch (e) { if (e.name === 'AbortError') return; } }
        open('https://wa.me/?text=' + encodeURIComponent(`${text} ${link}`), '_blank', 'noopener');
      };
      e.target.reset(); $('#made').scrollIntoView({ behavior: 'smooth', block: 'center' }); loadRooms();
    } catch (err) { $('#createNote').textContent = err.message; }
  };
}

async function loadRooms() {
  const list = $('#rooms');
  try {
    const { rooms } = await api('/api/rooms');
    list.replaceChildren(...(rooms.length ? rooms.map(r => el('li', {},
      el('a', { href: `/h/${r.code}` },
        el('b', { textContent: r.title }),
        el('span', { className: 'muted small', textContent: `${r.role === 'host' ? 'you host' : `hosted by ${r.host}`} · ${r.count}/10 · ${PHASE[r.phase] || r.phase}${r.exchangeAt ? ' · gifts ' + dateText(r.exchangeAt) : ''}` })),
      el('span', { className: 'go', textContent: '→' }))) : [el('li', { className: 'muted', textContent: 'No houses yet. Build one below!' })]));
  } catch { list.replaceChildren(el('li', { className: 'muted', textContent: 'Could not load your houses.' })); }
}

function showAuth(me) {
  $('#auth').hidden = false;
  if (me.user && me.user.kind === 'guest' && me.user.room) {
    $('#authNote').replaceChildren('You are signed in as a guest (', el('b', { textContent: me.user.name }), '). ', el('a', { href: `/h/${me.user.room}`, textContent: 'Back to your house →' }));
  }
  if (me.googleClientId) {
    const s = el('script', { src: 'https://accounts.google.com/gsi/client', async: true });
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
