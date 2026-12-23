// The lift. Its panel is a cutaway of the whole tower: every floor is a room you can press, with the friends who are up there
// and how many people are waiting at which game. Then the doors close, the needle swings round, and they open on the new floor.
// (house.js decides what happens behind the closed doors.)
import { el } from './ui.js?v=24';

const flake = () => {                                          // one big brass snowflake across both doors; each door shows its half
  const arm = 'M0 0V-92M0 -30L-17 -47M0 -30L17 -47M0 -54L-21 -75M0 -54L21 -75M0 -78L-9 -87M0 -78L9 -87', NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '-100 -100 200 200'); s.setAttribute('class', 'flake');
  for (let i = 0; i < 6; i++) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', arm); p.setAttribute('transform', `rotate(${i * 60})`); s.append(p); }
  const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', '11'); s.append(c); return s;
};
const wait = (ms) => new Promise(r => setTimeout(r, ms));

export function createLift(app) {
  const { C, S } = app, FLOORS = C.floors, top = FLOORS.length - 1, short = (n) => (n ? String(n) : 'G');
  // ───────── the panel ─────────
  const car = el('div', { class: 'car' }), rooms = el('div', { class: 'rooms' }), box = el('div', { class: 'lift-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'The lift' },
    el('header', {}, el('h2', { text: 'Which floor?' }), el('button', { type: 'button', class: 'icon', 'aria-label': 'Close', text: '✕', onclick: () => close() })),
    el('div', { class: 'cut' }, el('div', { class: 'roofline', 'aria-hidden': 'true' }), el('div', { class: 'shaft', 'aria-hidden': 'true' }, car), rooms));
  const panel = el('div', { id: 'lift', class: 'hidden' }, box); document.body.append(panel);
  panel.addEventListener('pointerdown', (e) => { if (e.target === panel) close(); });
  let open = false, going = false, askedFor = null;

  function render() {
    const at = app.floor(), who = app.people();
    rooms.replaceChildren(...[...FLOORS].reverse().map(f => {
      const heads = who.filter(p => p.n === f.n), busy = f.games.map(id => [id, app.seated(id)]), names = f.games.map(id => C.games[id].name).concat(f.has || []).join(', '), call = (id) => C.games[id].tag || C.games[id].name;
      return el('button', { type: 'button', class: 'room' + (f.n === at ? ' here' : '') + (f.n === askedFor ? ' go' : ''), style: `--c:${f.color};--i:${f.ink}`, 'data-n': f.n, onclick: () => press(f.n),
        'aria-label': `${f.n ? 'Floor ' + f.n : 'Ground floor'}, ${f.name}. ${names}.${f.n === at ? ' You are here.' : ''}${heads.length ? ` ${heads.length} here.` : ''}` },
        el('b', { class: 'plate', text: short(f.n) }),
        el('span', { class: 'r-text' }, el('strong', { text: f.name }), el('small', {}, busy.map(([id, n], i) => [i ? ' · ' : '', n ? el('mark', { text: `${call(id)} (${n})` }) : el('span', { class: C.games[id].soon ? 'soon' : '', text: call(id) })]), (f.has || []).join(' · '))),
        el('span', { class: 'r-who' }, heads.slice(0, 5).map(p => el('i', { style: `background:${p.color}`, class: p.me ? 'me' : '', text: p.name[0]?.toUpperCase() || '?' })), heads.length > 5 ? el('i', { class: 'more', text: '+' + (heads.length - 5) }) : null));
    }));
    park(askedFor ?? at);
  }
  function park(n) { const r = rooms.querySelector(`[data-n="${n}"]`); if (r) car.style.transform = `translateY(${r.offsetTop + r.offsetHeight / 2}px)`; }
  function show() { if (going) return; open = true; askedFor = null; panel.classList.remove('hidden'); render(); car.style.transition = 'none'; park(app.floor()); void car.offsetWidth; car.style.transition = ''; rooms.querySelector('.here')?.focus({ preventScroll: true }); app.onOpen(true); }
  function close() { if (!open) return; open = false; panel.classList.add('hidden'); document.activeElement?.blur?.(); app.onOpen(false); }
  async function press(n) {
    if (going) return; if (n === app.floor()) { close(); app.stay?.(n); return; }
    askedFor = n; app.click(); render(); await wait(app.reduced ? 60 : 420); close(); app.go(n);
  }

  // ───────── the ride ─────────
  const NS = 'http://www.w3.org/2000/svg', svg = (t, a, text) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (text !== undefined) e.textContent = text; return e; };
  const deg = (n) => -78 + (n / top) * 156, needle = svg('g', { class: 'needle' }), dial = svg('svg', { viewBox: '-110 -108 220 124', class: 'dial', 'aria-hidden': 'true' });
  needle.append(svg('path', { d: 'M-4 0L0 -74L4 0Z' }), svg('circle', { r: 9 }));
  dial.append(svg('path', { class: 'face', d: 'M-104 6A104 104 0 0 1 104 6Z' }), svg('path', { class: 'rim', d: 'M-90 0A90 90 0 0 1 90 0' }));
  FLOORS.forEach((f, i) => { const a = (deg(i) - 90) * Math.PI / 180, x = Math.cos(a), y = Math.sin(a); dial.append(svg('line', { x1: x * 84, y1: y * 84, x2: x * 96, y2: y * 96 }), svg('text', { x: x * 68, y: y * 68 + 6 }, short(f.n))); });
  dial.append(needle);
  const dFloor = el('p', { class: 'd-floor' }), dName = el('p', { class: 'd-name' }), dLine = el('p', { class: 'd-line' });
  const over = el('div', { id: 'ride', class: 'hidden', role: 'status' }, el('div', { class: 'door l' }, flake()), el('div', { class: 'door r' }, flake()), el('div', { class: 'd-top' }, dial, dFloor, dName, dLine)); document.body.append(over);
  // work() runs while the doors are shut; they only open again when it is finished
  async function ride(from, to, work) {
    if (going) return; going = true; const f = FLOORS[to], quick = app.reduced; let failed = null;
    needle.style.transition = 'none'; needle.style.transform = `rotate(${deg(from)}deg)`; dFloor.textContent = ''; dName.textContent = ''; dLine.textContent = '';
    over.classList.remove('hidden'); void over.offsetWidth; over.classList.add('shut'); app.sound('shut'); await wait(quick ? 120 : 520);
    const span = quick ? 80 : 620 + Math.abs(to - from) * 130; app.sound('hum', span / 1000);
    needle.style.transition = `transform ${span}ms cubic-bezier(.45,.05,.3,1.02)`; needle.style.transform = `rotate(${deg(to)}deg)`; over.classList.add('moving');
    dFloor.textContent = to ? `Floor ${to}` : 'Ground floor'; dName.textContent = f.name; dLine.textContent = f.line; over.style.setProperty('--c', f.color);
    await Promise.all([wait(span), Promise.resolve().then(work).catch(e => { failed = e; console.error(e); })]);
    over.classList.remove('moving'); app.sound('ding'); await wait(quick ? 60 : 260);
    over.classList.remove('shut'); going = false; await wait(quick ? 120 : 480); if (!going) over.classList.add('hidden'); if (failed) throw failed;
  }
  return { show, close, ride, isOpen: () => open, riding: () => going, refresh: () => { if (open && askedFor === null) render(); } };
}
