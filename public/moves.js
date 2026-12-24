// The moves: wave, clap, cheer, a dance, and three special ones from the little shop. A move is a pose that changes with the time.
// It is laid over the normal animation of a character, so it works for all five styles and fades in and out by itself. Everybody dances
// to the same clock (the server's), so two people who dance together really dance together.
import { el } from './ui.js?v=25';
import { MOVES, SHOP } from './shared/shop.js?v=25';

const BEAT = 0.5, TAU = Math.PI * 2, HEAD = { story: 0.36, doll: 0.36, clay: 0.32, paper: 0.28, anime: 0.3 }, STRETCH = { story: 0.5, doll: 0.3, clay: 0.1 };   // the shortest arms grow a little when they go up, like in a cartoon: otherwise the big head hides them
const byId = Object.fromEntries(MOVES.map(m => [m.id, m])), PRICE = Object.fromEntries(SHOP.filter(i => i.kind === 'move').map(i => [i.id, i.price]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, soft = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
// steps through a list of poses, one each beat, and gets to the next one quickly: that is what makes it look like dancing (or like a robot)
const stepped = (list, b, snap) => { const n = list.length, i = Math.floor(b), k = soft((b - i) * snap), p = list[((i - 1) % n + n) % n], q = list[(i % n + n) % n]; return q.map((v, j) => mix(p[j], v, k)); };

// what every joint does. An arm = [shoulder forwards, shoulder sideways, elbow forwards, elbow sideways]; s = which arm (+1 or -1). The heads are big
// and the arms are short, so a raised arm goes out to the side first (up = how far) and only the forearm points at the sky.
const POSES = {
  wave({ e, up }) {
    const w = Math.sin(e * 13); return { arm: (s) => (s > 0 ? [-0.1, up, -0.1, 0.95 + w * 0.5] : null), spineZ: 0.06, head: [0, null, -0.12] };
  },
  clap({ e, inward }) {
    const o = Math.abs(Math.sin(e * 8.5)); return { arm: (s) => [-1.12, s * (o * 0.62 - inward), -0.42], spineX: -0.04, head: [0, null, Math.sin(e * 4.2) * 0.08], bodyY: o * 0.012 };
  },
  cheer({ e, up }) {
    const p = Math.sin(e * 11); return { arm: (s) => [0, s * (up + 0.08 + 0.12 * p), 0, s * (0.36 + 0.26 * p)], spineX: -0.1, head: [-0.16, 0, 0] };
  },
  dance({ b, up }) {                                             // side to side with one arm in the air, change arms after four beats, and a turn on every eighth
    const w = Math.sin(b * Math.PI), dn = Math.abs(Math.cos(b * Math.PI)), side = Math.floor(b / 4) % 2 ? 1 : -1, k = soft((b % 4) * 2), hi = (s) => (s === side ? k : 1 - k), turn = b % 8 > 6 ? soft((b % 8 - 6) / 2) * TAU : 0;
    return { arm: (s) => { const h = hi(s); return [mix(-0.45, 0, h), s * mix(0.62, up + 0.1 + w * 0.12, h), mix(-1.3, -0.1, h), s * mix(0, 0.55 + w * 0.42, h)]; }, leg: (s) => { const lift = Math.max(0, w * s); return [-0.16 * dn - lift * 0.55, 0.34 * dn + lift * 0.95, s * 0.06]; },
      hipX: w * 0.055, hipY: -w * 0.28, spineY: w * 0.34, spineZ: -w * 0.1, bodyZ: w * 0.07, bodyY: -dn * 0.03, turn, head: [0.03, 0, w * 0.14] };
  },
  floss({ b }) {                                                 // straight arms to one side, hips to the other. In front of the body, then behind it
    const p = stepped([[1, 1], [-1, 0], [1, 0], [-1, 1], [1, 1], [-1, 0], [1, 0], [-1, 1]], b * 2, 1.5), [d, front] = p, a = Math.abs(d);
    return { arm: (s) => { const inner = s * d < 0; return [(inner ? mix(0.62, -0.72, front) : mix(-0.3, 0.3, front)) * a, d * (inner ? 0.78 : 0.95), -0.05]; }, leg: (s) => [-0.12, 0.26, s * 0.07], hipX: -d * 0.075, hipY: d * 0.18, spineZ: -d * 0.05, bodyZ: d * 0.055, spineY: 0, bodyY: -0.012, head: [0, 0, -d * 0.06] };
  },
  robot({ b }) {                                                 // elbows at a right angle: [arm: up/down, forwards] twice, turn, head
    const q = stepped([[1.5, 0, -1.5, 0, 0, 0.5], [-1.5, 0, 1.5, 0, 0, -0.5], [1.5, 0, 1.5, 0, 0.4, 0.5], [-1.5, 0, -1.5, 0, 0.4, -0.3], [0, 1, 1.5, 0, 0, -0.5], [1.5, 0, 0, 1, 0, 0.5], [0, 1, 0, 1, -0.4, 0], [-1.5, 0, 1.5, 0, -0.4, 0.5]], b, 4), hit = Math.max(0, 1 - (b % 1) * 5) * 0.05;
    return { arm: (s) => { const [z, f] = s > 0 ? [q[0], q[1]] : [q[2], q[3]]; return [-1.35 * f, s * mix(1.42, 0.12, f), -0.1, s * z]; }, leg: (s) => [-0.05, 0.1, 0], hipX: 0, hipY: 0, spineX: 0.03 + hit, spineY: q[4], spineZ: 0, bodyZ: 0, bodyY: -0.008 - hit * 0.3, turn: q[4] * 0.6, head: [-0.02, q[5], 0] };
  },
  angel({ e, left, up, head }) {                                 // falls over backwards into the snow, flaps, gets up again
    const lie = soft((e - 0.25) / 0.45) * soft(left / 0.7), flap = 0.5 - 0.5 * Math.cos(Math.max(0, e - 0.9) * 4.4), hop = Math.sin(clamp((e - 0.1) / 0.6, 0, 1) * Math.PI) * 0.16;
    return { arm: (s) => [mix(-0.5 * (1 - lie), 0.02, lie), s * mix(1, mix(0.35, up + 0.5, flap), lie), -0.12], leg: (s) => [mix(-0.2, 0.02, lie), mix(0.4, 0, lie), s * mix(0, 0.08 + flap * 0.42, lie)], ankle: 0.2 * lie, tilt: -lie * Math.PI / 2, slide: lie * 0.62, bodyY: lie * head * 0.62 + hop, hipX: 0, hipY: 0, spineX: 0, spineY: 0, spineZ: 0, bodyZ: 0, head: [0.12 * lie, 0, 0], lie };
  },
};

export function createMoves(app) {
  const { me, now } = app;

  function start(c, id) {
    const M = byId[id]; if (!M || !c) return; if (c.mv) finish(c);
    c.mv = { id, M, e: 0, quiet: 0, near: [c.root.position.x, c.root.position.z] };
    if (id === 'cheer' && c.mode !== 'sit') app.jump(c);
  }
  function finish(c) {                                           // back to a normal body: put the joints the walk doesn't use at rest
    c.mv = null; c.body.rotation.x = c.body.rotation.y = 0; c.body.position.x = c.body.position.z = 0; c.spine.rotation.z = 0; for (const l of c.legs) l.thigh.rotation.z = 0; for (const a of c.arms) { a.elbow.rotation.z = 0; a.sh.scale.y = 1; }
  }
  const stop = (c) => { if (c?.mv && c.mv.e < c.mv.M.secs - 0.35) c.mv.e = c.mv.M.secs - 0.35; };

  // called for every character after its normal animation
  function pose(c, dt) {
    const m = c.mv; if (!m) return; m.e += dt; const M = m.M, left = M.secs - m.e, p = c.root.position; if (left <= 0) { finish(c); return; }
    if (c.v > 0.7 && m.e > 0.4) { m.walk = (m.walk || 0) + dt; if (m.walk > 0.12) stop(c); } else m.walk = 0;       // walking off ends it
    const sat = c.mode === 'sit'; if (sat && !M.sit) return;
    const w = soft(m.e / 0.22) * (m.id === 'angel' ? soft(left / 0.25) : soft(left / 0.32)), len = Math.abs(c.arms[0].elbow.position.y) + c.reach, up = c.wave < 1.6 ? 1.4 : 1.72;
    const q = POSES[m.id]({ e: m.e, left, b: (now() / 1000 % 3600) / BEAT, up, inward: Math.asin(clamp((Math.abs(c.arms[0].sh.position.x) - 0.03) / len, 0, 0.9)), head: HEAD[c.style] || 0.32 }); m.q = q;
    const set = (o, k, v) => { if (v !== undefined) o[k] = mix(o[k], v, w); };
    for (const a of c.arms) { const r = q.arm(a.s); if (!r || (c.mug && c.mug.arm === a)) continue; set(a.sh.rotation, 'x', r[0]); set(a.sh.rotation, 'z', r[1]); set(a.elbow.rotation, 'x', r[2]); a.elbow.rotation.z = (r[3] || 0) * w; a.sh.scale.y = 1 + (STRETCH[c.style] || 0) * clamp((Math.abs(r[1]) - 0.8) / 0.45, 0, 1) * w; }
    set(c.spine.rotation, 'x', q.spineX); set(c.spine.rotation, 'y', q.spineY); c.spine.rotation.z = (q.spineZ || 0) * w;
    c.head.rotation.x += q.head[0] * w; c.head.rotation.z += q.head[2] * w; if (q.head[1] !== null) c.head.rotation.y = mix(c.head.rotation.y, q.head[1], w);      // (null = keeps looking at whoever is near)
    if (sat) return;
    if (q.leg) c.legs.forEach((l, i) => { const r = q.leg(i ? 1 : -1); set(l.thigh.rotation, 'x', r[0]); set(l.knee.rotation, 'x', r[1]); set(l.ankle.rotation, 'x', q.ankle ?? -(r[0] + r[1]) * 0.9); l.thigh.rotation.z = r[2] * w; });
    set(c.pelvis.position, 'x', q.hipX); set(c.pelvis.rotation, 'y', q.hipY); set(c.body.rotation, 'z', q.bodyZ);
    c.body.position.y += (q.bodyY || 0) * w; c.body.rotation.y = (q.turn || 0) * w; c.body.rotation.x = (q.tilt || 0) * w; c.body.position.z = (q.slide || 0) * w;
    if (m.id === 'angel') { if (!m.down && q.lie > 0.9) { m.down = 1; app.landed(c); } if (m.down === 1 && left < 0.75) { m.down = 2; app.angel(c); } }
  }

  // while somebody dances: notes in the air, and a quiet little groove if you are close enough to hear it (only when no other music plays)
  let beat = -1, notesIn = 0; const BASS = [131, 131, 196, 196, 175, 175, 196, 147], BELL = [523, 659, 784, 659, 880, 784, 659, 587];
  function update(dt) {
    const P = me(), list = app.dancers().filter(c => c.mv && !c.mv.M.sit && c.mv.id !== 'angel' && c.mode !== 'sit' && c.mv.M.secs - c.mv.e > 0.4); if (!P || !list.length) { beat = -1; return; }
    if ((notesIn -= dt) <= 0) { notesIn = 0.42 / Math.min(3, list.length); app.note(list[Math.random() * list.length | 0]); }
    const d = Math.min(...list.map(c => c.root.position.distanceTo(P.root.position))), vol = clamp(1 - (d - 2) / 9, 0, 1), i = Math.floor(now() / 1000 % 3600 / BEAT * 2); if (i === beat) return; const first = beat < 0; beat = i;
    if (first || vol <= 0 || app.busy()) return; const n = i % 16;
    if (n % 4 === 0) app.tone(70, 0.16, 'sine', 0.12 * vol); if (n % 4 === 2) app.tone(2600, 0.035, 'square', 0.006 * vol); if (n % 2 === 0) app.tone(BASS[n / 2], 0.2, 'triangle', 0.045 * vol); if (![3, 7, 12, 15].includes(n)) app.tone(BELL[(n * 5 >> 1) % 8], 0.18, 'triangle', 0.02 * vol);
  }

  // ───────── the round button and its little tray ─────────
  const btn = el('button', { id: 'moveBtn', type: 'button', class: 'hidden', title: 'Wave or dance (G)', 'aria-label': 'Wave or dance', 'aria-expanded': 'false', 'aria-controls': 'moves' }, el('span', { 'aria-hidden': 'true', text: '💃' }));
  const tray = el('div', { id: 'moves', class: 'hidden', role: 'group', 'aria-label': 'Moves' }); document.body.append(btn, tray);
  let open = false, lastAt = 0;
  const mine = (id) => !(id in PRICE) || id in app.has();
  function draw() {
    tray.replaceChildren(...MOVES.map((m, i) => { const ok = mine(m.id); return el('button', { type: 'button', class: ok ? '' : 'locked', 'data-m': m.id, 'aria-label': ok ? m.name : `${m.name}: ${PRICE[m.id]} coins in the little shop`, onclick: () => pick(m.id) }, el('span', { 'aria-hidden': 'true', text: m.icon }), el('b', { text: m.name }), ok ? el('kbd', { 'aria-hidden': 'true', text: String(i + 1) }) : el('small', {}, el('i', { class: 'coin' }), String(PRICE[m.id]))); }));
  }
  function show(on) { if (on === open) return; open = on; if (on) draw(); tray.classList.toggle('hidden', !on); btn.classList.toggle('on', on); btn.setAttribute('aria-expanded', String(on)); }
  function pick(id) { if (!byId[id]) return; if (!mine(id)) { show(false); app.shop(id); return; } show(false); play(id); }
  function play(id) {
    const P = me(), M = byId[id]; if (!P || !M || !app.can(M) || performance.now() - lastAt < 450) return; lastAt = performance.now();
    if (P.mode === 'sit' && !M.sit) app.standUp(P); start(P, id); app.send(id);
  }
  btn.onclick = () => { if (!open && !app.can(null)) return; show(!open); };
  addEventListener('pointerdown', (e) => { if (open && !tray.contains(e.target) && !btn.contains(e.target)) show(false); }, true);
  function key(k) {                                              // G opens the tray, 1 to 7 pick a move from it
    if (k === 'g') { btn.click(); return true; } if (open && k >= '1' && k <= String(MOVES.length)) { pick(MOVES[k - 1].id); return true; } return false;
  }
  return { start, stop, pose, update, play, key, close: () => show(false), isOpen: () => open, refresh: () => { if (open) draw(); }, show: () => btn.classList.remove('hidden') };
}
