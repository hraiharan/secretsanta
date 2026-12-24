// Build It Together on the phone: a plate of 8 by 8 by 8 blocks that you build on with one thumb. Tap = put a block there. Hold = the block floats above
// your thumb so that you can aim. Drag = turn the plate. Then every plate turns on a stage and gets stars.
// It is drawn on a normal 2D canvas, from the back to the front: with blocks on a grid that order is always right, and there is no second 3D view to pay for.
import { el, fill, part } from './kit.js?v=25';
import { SIDE, CELLS, COLOURS, cell, place, inPlate, pack, unpack, blocks } from '../shared/build.js';
export const css = true;

// ───────── drawing blocks ─────────
const FACE = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]], AXES = [[[0, 0, 1], [0, 1, 0]], [[0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, 1]]], SUN = [-0.62, 1, 0.42], H = SIDE / 2;
const RGB = COLOURS.map(([, c]) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))), tones = new Map();
// a colour in more or less light: shade goes towards dark violet, light towards warm white
const tone = (c, k) => { const q = Math.round(k * 40), id = c * 200 + q; let s = tones.get(id); if (!s) { const to = q < 40 ? [34, 22, 66] : [255, 250, 236], t = Math.min(1, Math.abs(q / 40 - 1)); s = `rgb(${RGB[c - 1].map((v, i) => Math.round(v + (to[i] - v) * t)).join()})`; tones.set(id, s); } return s; };
const filled = (b, x, y, z) => inPlate(x, y, z) && b[cell(x, y, z)] > 0;
const shaded = (b, x, y, z) => { for (let t = 0.35; t < 13; t += 0.45) { const X = Math.floor(x + SUN[0] * t), Y = Math.floor(y + SUN[1] * t), Z = Math.floor(z + SUN[2] * t); if (Y >= SIDE) return false; if (filled(b, X, Y, Z)) return true; } return false; };
// what of a build can be seen at all, and how light it is there. Only worked out again when a block changes
function solid(b) {
  const m = { b, faces: [], floor: [], top: 0 };
  for (let i = 0; i < CELLS; i++) {
    if (!b[i]) continue; const [x, y, z] = place(i), l = []; m.top = Math.max(m.top, y + 1);
    FACE.forEach((n, f) => { if (filled(b, x + n[0], y + n[1], z + n[2])) return; const [u, w] = AXES[f], near = [[u, -1], [u, 1], [w, -1], [w, 1]].map(([a, s]) => (filled(b, x + n[0] + a[0] * s, y + n[1] + a[1] * s, z + n[2] + a[2] * s) || (f < 4 && a[1] && s < 0 && y === 0) ? 1 : 0)); l.push([f, shaded(b, x + 0.5 + n[0] * 0.52, y + 0.5 + n[1] * 0.52, z + 0.5 + n[2] * 0.52) ? 1 : 0, near, near.some(Boolean)]); });
    if (l.length) m.faces[i] = l;
  }
  for (let z = 0; z < 8; z++) for (let x = 0; x < 8; x++) if (!b[cell(x, 0, z)] && shaded(b, x + 0.5, 0.02, z + 0.5)) m.floor.push([x, z]);
  return m;
}
// the eye: turn and tilt, how large one block is, and where the middle of the plate lies on the canvas
const eye = (yaw, pitch, s, ox, oy) => { const c = Math.cos(yaw), n = Math.sin(yaw), p = Math.sin(pitch), q = Math.cos(pitch); return { yaw, pitch, s, p, ox, oy, x: [c * s, -n * p * s], z: [n * s, c * p * s], y: [0, -q * s], see: [-n > 0, n > 0, c > 0, c < 0, true], dx: -n >= 0 ? 1 : -1, dz: c >= 0 ? 1 : -1, lit: [c, -c, n, -n] }; };
const at = (e, X, Y, Z) => [e.ox + (X - H) * e.x[0] + (Z - H) * e.z[0], e.oy + (X - H) * e.x[1] + (Z - H) * e.z[1] + Y * e.y[1]];
const order = (e, f) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) for (let y = 0; y < 8; y++) if (f(e.dx > 0 ? i : 7 - i, y, e.dz > 0 ? j : 7 - j)) return; };
const back = (e, f) => { for (let i = 7; i >= 0; i--) for (let j = 7; j >= 0; j--) for (let y = 7; y >= 0; y--) if (f(e.dx > 0 ? i : 7 - i, y, e.dz > 0 ? j : 7 - j)) return; };
const vec = (e, a) => [a[0] * e.x[0] + a[2] * e.z[0], a[0] * e.x[1] + a[1] * e.y[1] + a[2] * e.z[1]];
function patch(g, o, u, w, a0, b0, a1, b1) { g.beginPath(); g.moveTo(o[0] + u[0] * a0 + w[0] * b0, o[1] + u[1] * a0 + w[1] * b0); g.lineTo(o[0] + u[0] * a1 + w[0] * b0, o[1] + u[1] * a1 + w[1] * b0); g.lineTo(o[0] + u[0] * a1 + w[0] * b1, o[1] + u[1] * a1 + w[1] * b1); g.lineTo(o[0] + u[0] * a0 + w[0] * b1, o[1] + u[1] * a0 + w[1] * b1); g.closePath(); }
function block(g, e, x, y, z, c, l, k = 1) {
  const s = e.s * k;
  for (const [f, dark, near, any] of l) {
    if (!e.see[f]) continue; const n = FACE[f], [A, B] = AXES[f], u = vec(e, A), w = vec(e, B), o = at(e, x + 0.5 + n[0] * k / 2 - (A[0] + B[0]) * k / 2, y + 0.5 + n[1] * k / 2 - (A[1] + B[1]) * k / 2, z + 0.5 + n[2] * k / 2 - (A[2] + B[2]) * k / 2), L = (f === 4 ? 1.03 : 0.9 - 0.11 * e.lit[f]) * (dark ? 0.85 : 1);
    if (k !== 1) for (const v of [u, w]) { v[0] *= k; v[1] *= k; }
    patch(g, o, u, w, -0.006, -0.006, 1.006, 1.006); g.fillStyle = g.strokeStyle = tone(c, L * 0.87); g.fill(); g.lineWidth = 0.7; g.stroke(); patch(g, o, u, w, 0.055, 0.055, 0.945, 0.945); g.fillStyle = tone(c, L); g.fill();
    if (s > 9) { patch(g, o, u, w, 0.055, f === 4 ? 0.055 : 0.88, 0.945, f === 4 ? 0.12 : 0.945); g.fillStyle = tone(c, L + 0.12); g.fill(); }
    if (any) { g.fillStyle = 'rgba(34,18,66,.13)'; for (const d of [0.3, 0.13]) { if (near[0]) { patch(g, o, u, w, 0, 0, d, 1); g.fill(); } if (near[1]) { patch(g, o, u, w, 1 - d, 0, 1, 1); g.fill(); } if (near[2]) { patch(g, o, u, w, 0, 0, 1, d); g.fill(); } if (near[3]) { patch(g, o, u, w, 0, 1 - d, 1, 1); g.fill(); } } }
    if (f === 4 && s > 7) { const m = at(e, x + 0.5, y + 0.5 + k / 2, z + 0.5), r = 0.29 * s, h = 0.13 * -e.y[1] * k; g.fillStyle = tone(c, L * 0.78); g.beginPath(); g.ellipse(m[0], m[1], r, r * e.p, 0, 0, Math.PI); g.lineTo(m[0] - r, m[1] - h); g.ellipse(m[0], m[1] - h, r, r * e.p, 0, Math.PI, 0, true); g.closePath(); g.fill(); g.fillStyle = tone(c, L + 0.07); g.beginPath(); g.ellipse(m[0], m[1] - h, r, r * e.p, 0, 0, 7); g.fill(); }
  }
}
function plate(g, e, m, R = 7.3) {
  const P = (X, Y, Z) => at(e, X, Y, Z), poly = (l, c) => { g.beginPath(); l.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fillStyle = c; g.fill(); }, d = -0.42, a = -0.18, b = 8.18; let q = P(H, d, H); g.save(); g.translate(q[0], q[1] + e.s * 0.4); g.scale(1, e.p); const s = g.createRadialGradient(0, 0, e.s * 3, 0, 0, e.s * R); s.addColorStop(0, 'rgba(34,18,50,.42)'); s.addColorStop(1, 'rgba(34,18,50,0)'); g.fillStyle = s; g.beginPath(); g.arc(0, 0, e.s * R, 0, 7); g.fill(); g.restore();
  const side = [[b, a, b, b], [a, a, a, b], [a, b, b, b], [a, a, b, a]]; side.forEach(([x0, z0, x1, z1], f) => { if (e.see[f]) poly([P(x0, 0, z0), P(x1, 0, z1), P(x1, d, z1), P(x0, d, z0)], e.lit[f] > 0.2 ? '#a88a62' : '#c4a578'); }); poly([P(a, 0, a), P(b, 0, a), P(b, 0, b), P(a, 0, b)], '#ecdab6');
  g.strokeStyle = 'rgba(120,88,48,.26)'; g.lineWidth = Math.max(0.6, e.s * 0.03); g.beginPath(); for (let i = 0; i <= 8; i++) { g.moveTo(...P(i, 0, 0)); g.lineTo(...P(i, 0, 8)); g.moveTo(...P(0, 0, i)); g.lineTo(...P(8, 0, i)); } g.stroke();
  if (e.s > 9) { g.fillStyle = 'rgba(255,250,232,.75)'; g.beginPath(); for (let z = 0; z < 8; z++) for (let x = 0; x < 8; x++) { q = P(x + 0.5, 0, z + 0.5); g.moveTo(q[0] + e.s * 0.2, q[1]); g.ellipse(q[0], q[1], e.s * 0.2, e.s * 0.2 * e.p, 0, 0, 7); } g.fill(); }
  g.fillStyle = 'rgba(52,26,66,.2)'; for (const [x, z] of m.floor) { const o = P(x, 0, z); patch(g, o, e.x, e.z, 0, 0, 1, 1); g.fill(); }
}
function scene(g, e, m, born, R) { plate(g, e, m, R); order(e, (x, y, z) => { const i = cell(x, y, z), l = m.faces[i]; if (l) block(g, e, x, y, z, m.b[i], l, born?.get(i)); }); }
const HOUSE = [0, 1, 2, 3, 4].map(f => [f, 0, [0, 0, 0, 0], false]);
// a picture of a packed build, for the gallery and the results. Needs no running game
export function mini(d, px) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), m = solid(unpack(d)); c.width = c.height = px; let e = eye(-0.6, 0.5, 1, 0, 0); const pts = [[-0.2, -0.5, -0.2], [8.2, -0.5, -0.2], [-0.2, -0.5, 8.2], [8.2, -0.5, 8.2], [0, 0, 0]]; m.faces.forEach((_, i) => { const [x, y, z] = place(i); for (const a of [0, 1]) for (const b of [0, 1]) pts.push([x + a, y + 1.15, z + b]); });
  const q = pts.map(p => at(e, ...p)), lo = [0, 1].map(k => Math.min(...q.map(p => p[k]))), hi = [0, 1].map(k => Math.max(...q.map(p => p[k]))), s = Math.min(px * 0.94 / (hi[0] - lo[0]), px * 0.9 / (hi[1] - lo[1])); e = eye(-0.6, 0.5, s, px / 2 - (lo[0] + hi[0]) / 2 * s, px * 0.49 - (lo[1] + hi[1]) / 2 * s); g.lineJoin = 'round'; scene(g, e, m, null, 6); return c;
}

// ───────── one canvas that shows a build ─────────
function viewer(cv) {
  const g = cv.getContext('2d'), V = { m: solid(unpack('')), yaw: -0.6, pitch: 0.56, zoom: 1, px: 0, py: 0, top: 3, spin: 0, ghost: null, born: new Map(), e: null }; let raf = 0, w = 0, h = 0, k = 1, then = 0, dead = false;
  const size = () => { k = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight; const a = Math.round(w * k), b = Math.round(h * k); if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; } V.kick(); }, eyes = new ResizeObserver(size); eyes.observe(cv);
  V.kick = () => { if (!raf && !dead) raf = requestAnimationFrame(paint); };
  function paint(now) {
    raf = 0; if (!w || !h || !cv.isConnected) return; const dt = Math.min(0.05, (now - then) / 1000 || 0.016); then = now; let more = false; if (V.spin) { V.yaw += V.spin * dt; more = true; }
    const want = Math.max(3.4, V.m.top + (V.room ?? 1.3)); if (Math.abs(want - V.top) > 0.01) { V.top += (want - V.top) * Math.min(1, dt * 7); more = true; }
    const p = Math.sin(V.pitch), q = Math.cos(V.pitch), s = Math.min(w / 11.9, h / (11.9 * p + (V.top + 0.6) * q)) * V.zoom, e = V.e = eye(V.yaw, V.pitch, s, w / 2 + V.px * s, h / 2 + (V.top - 0.6) * q * s / 2 + V.py * s);
    const grow = new Map(); for (const [i, t] of V.born) { const a = (now - t) / 190; if (a >= 1) V.born.delete(i); else { grow.set(i, a < 0.6 ? 0.45 + a : 1.05 - (a - 0.6) / 8); more = true; } }
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); g.lineJoin = 'round'; scene(g, e, V.m, grow); if (V.ghost) { ghost(e, V.ghost, now); more ||= !V.still; } if (more) V.kick();
  }
  // where the next block goes: see-through, with a bright edge, and lines down to its shadow on the plate
  function ghost(e, list, now) {
    for (const { i, tool, c } of list) {
      const [x, y, z] = place(i), up = 0.5 + 0.5 * Math.sin(now / 170), box = () => { for (const f of [0, 1, 2, 3, 4]) if (e.see[f]) { const n = FACE[f], [A, B] = AXES[f], o = at(e, x + 0.5 + n[0] / 2 - (A[0] + B[0]) / 2, y + 0.5 + n[1] / 2 - (A[1] + B[1]) / 2, z + 0.5 + n[2] / 2 - (A[2] + B[2]) / 2); patch(g, o, vec(e, A), vec(e, B), 0, 0, 1, 1); g.stroke(); } };
      if (tool === 'add') { if (y) { g.fillStyle = 'rgba(40,20,70,.38)'; patch(g, at(e, x, 0, z), e.x, e.z, 0.06, 0.06, 0.94, 0.94); g.fill(); g.strokeStyle = 'rgba(40,20,70,.5)'; g.lineWidth = 1.5; g.setLineDash([4, 4]); g.beginPath(); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { g.moveTo(...at(e, x + a, 0, z + b)); g.lineTo(...at(e, x + a, y, z + b)); } g.stroke(); g.setLineDash([]); } g.globalAlpha = 0.72; block(g, e, x, y, z, c, HOUSE); g.globalAlpha = 1; }
      else { g.globalAlpha = tool === 'cut' ? 0.55 : 0.8; if (tool === 'cut') { g.fillStyle = '#d63f3a'; for (const f of [0, 1, 2, 3, 4]) if (e.see[f]) { const n = FACE[f], [A, B] = AXES[f]; patch(g, at(e, x + 0.5 + n[0] / 2 - (A[0] + B[0]) / 2, y + 0.5 + n[1] / 2 - (A[1] + B[1]) / 2, z + 0.5 + n[2] / 2 - (A[2] + B[2]) / 2), vec(e, A), vec(e, B), 0, 0, 1, 1); g.fill(); } } else block(g, e, x, y, z, c, HOUSE); g.globalAlpha = 1; }
      g.strokeStyle = '#2a1b4a'; g.lineWidth = 5; box(); g.strokeStyle = tool === 'cut' ? '#ffd9d6' : '#fff'; g.lineWidth = 2 + up; box();
    }
  }
  // what lies under this point: the block, and which side of it. The plate counts as a side as well
  V.hit = (X, Y) => {
    const e = V.e; if (!e) return null; let out = null; const inside = (o, u, w) => { const d = u[0] * w[1] - u[1] * w[0], a = X - o[0], b = Y - o[1], p = (a * w[1] - b * w[0]) / d, q = (b * u[0] - a * u[1]) / d; return p >= 0 && q >= 0 && p < 1 && q < 1; };
    back(e, (x, y, z) => { const l = V.m.faces[cell(x, y, z)]; if (!l) return false; for (const [f] of l) { if (!e.see[f]) continue; const n = FACE[f], [A, B] = AXES[f]; if (inside(at(e, x + 0.5 + n[0] / 2 - (A[0] + B[0]) / 2, y + 0.5 + n[1] / 2 - (A[1] + B[1]) / 2, z + 0.5 + n[2] / 2 - (A[2] + B[2]) / 2), vec(e, A), vec(e, B))) { out = { on: [x, y, z], next: [x + n[0], y + n[1], z + n[2]] }; return true; } } return false; });
    if (!out) for (let z = 0; z < 8 && !out; z++) for (let x = 0; x < 8; x++) if (!V.m.b[cell(x, 0, z)] && inside(at(e, x, 0, z), e.x, e.z)) { out = { on: null, next: [x, 0, z] }; break; } return out;
  };
  V.set = (b) => { V.m = solid(b); V.kick(); }; V.stop = () => { dead = true; cancelAnimationFrame(raf); eyes.disconnect(); }; V.tilt = (dx, dy) => { V.yaw -= dx * 0.0095; V.pitch = Math.max(0.16, Math.min(1.35, V.pitch + dy * 0.007)); V.kick(); }; V.grow = (f) => { V.zoom = Math.max(1, Math.min(2.8, V.zoom * f)); if (V.zoom === 1) V.px = V.py = 0; V.kick(); };
  V.home = () => { V.zoom = 1; V.px = V.py = 0; V.yaw = -0.6; V.pitch = 0.56; V.kick(); }; cv.viewer = V; return V;
}

// ───────── the screen ─────────
const S = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"', CUBE = 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9', ICON = {
  add: `<path d="M10.500 5l6.500 3.7v7.600L10.500 20 4 16.3V8.700zM4 8.7l6.500 3.7L17 8.7M10.500 12.4V20M20 2v6M17 5h6" ${S}/>`, cut: `<path d="M10.500 5l6.500 3.7v7.600L10.500 20 4 16.3V8.700zM4 8.7l6.500 3.7L17 8.7M10.500 12.4V20M17 5h6" ${S}/>`, paint: `<path d="M4 4h13v5H4zM17 6.5h3V12h-9v3" ${S}/><rect x="9" y="15" width="4" height="7" rx="1.3"/>`,
  undo: `<path d="M8 5L4 9l4 4M4 9h10a5.500 5.5 0 0 1 0 11H9" ${S}/>`, mirror: `<path d="M12 3v18" ${S} stroke-dasharray="2.5 3.5"/><path d="M9 7v10H3zM15 7v10h6z" ${S}/>`, more: `<path d="M12 5v14M5 12h14" ${S}/>`, less: `<path d="M5 12h14" ${S}/>`, home: `<path d="${CUBE}" ${S}/>`, star: '<path d="M12 2.3l2.950 6.2 6.800.85-5 4.7 1.3 6.75L12 17.5l-6.05 3.3 1.3-6.75-5-4.7 6.8-.85z"/>',
}, icon = (n) => { const e = el('i', { class: 'bd-i', 'aria-hidden': 'true' }); e.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor">${ICON[n]}</svg>`; return e; }, set = (e, t) => { if (e.textContent !== t) e.textContent = t; }, one = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const row = (a) => { const e = el('span', { class: 'bd-row5', role: 'img', 'aria-label': `${a} of 5 stars` }); for (let i = 0; i < 5; i++) { const s = el('i', { 'aria-hidden': 'true' }); s.style.setProperty('--f', Math.round(Math.max(0, Math.min(1, a - i)) * 100) + '%'); e.append(s); } return e; };

export default (ctx) => {
  let v = null, b = unpack(''), tool = 'add', colour = 2, both = false, round = -1, phase = '', step = '', spot = -1, shut = false, cur = null, heard = -1;
  let past = [], wait = new Map(), no = 0, sentAt = 0, sentNo = 0;                      // to undo, and the changes the server has not confirmed yet: cell → [colour, number]
  const cv = el('canvas', { class: 'bd-view', tabindex: '0', role: 'application', 'aria-label': 'Your plate. Arrow keys move the block, plus and minus lift it, Enter puts it down.' }), V = viewer(cv), ok = () => v?.me !== undefined && !v.out[v.me] && v.phase === 'build';
  const word = el('b', { class: 'bd-word', 'aria-live': 'polite' }), sub = el('span', { class: 'bd-sub' }), crew = el('div', { class: 'bd-crew' }), chip = Array.from({ length: ctx.count() }, (_, i) => el('span', {}, ctx.face(i, true), el('b'))); crew.append(...chip); if (chip.length > 3) crew.classList.add('many'); if (chip.length > 5) crew.classList.add('lots');
  const round_ = (n, name, fn) => el('button', { type: 'button', class: 'bd-round', 'aria-label': name, onclick: fn }, icon(n)), zoom = el('div', { class: 'bd-zoom' }, round_('more', 'Closer', () => V.grow(1.35)), round_('less', 'Further away', () => V.grow(1 / 1.35)), round_('home', 'Back to the first view', () => V.home()));
  const tip = el('p', { class: 'bd-tip', role: 'status' }), big = part(el('div', { class: 'bd-big' })), stage = el('div', { class: 'bd-stage' }, el('div', { class: 'bd-light', 'aria-hidden': 'true' }), cv, el('div', { class: 'bd-curtain', 'aria-hidden': 'true' }, el('i'), el('i')), zoom, tip, big.node);
  const pots = COLOURS.map(([name, c], k) => { const e = el('button', { type: 'button', class: 'bd-pot', 'aria-label': name, onclick: () => { colour = k + 1; if (tool === 'cut') tool = 'add'; ctx.sound.tone(500 + k * 40, 0, 0.03, 'triangle', 0.03); tools(); } }); e.style.setProperty('--c', c); return e; });
  const knob = (n, text, fn) => el('button', { type: 'button', class: 'bd-tool', onclick: fn }, icon(n), el('span', { text })), T = { add: knob('add', 'Add', () => pick('add')), cut: knob('cut', 'Take away', () => pick('cut')), paint: knob('paint', 'Paint', () => pick('paint')) }, mirror = knob('mirror', 'Mirror', () => { both = !both; hint(both ? 'Mirror is on: you build both sides at once.' : 'Mirror is off.'); tools(); }), undo = knob('undo', 'Undo', () => { const l = past.pop(); if (l && ok()) { change(l.map(([i, , old]) => [i, old]), true); ctx.sound.tone(240, 0, 0.05, 'triangle', 0.05); } });
  const bench = el('div', { class: 'bd-bench' }, el('div', { class: 'bd-pots', role: 'group', 'aria-label': 'Colour' }, pots), el('div', { class: 'bd-tools' }, el('div', { class: 'bd-three', role: 'group', 'aria-label': 'What a tap does' }, T.add, T.cut, T.paint), mirror, undo));
  const stars = [1, 2, 3, 4, 5].map(n => el('button', { type: 'button', class: 'bd-star', 'aria-label': one(n, 'star'), onclick: () => { ctx.act({ k: 'star', at: v.at, v: n }); mineStar = n; [0, 1, 2].slice(0, n > 3 ? 3 : 1).forEach(i => ctx.sound.tone(520 + n * 70 + i * 130, i * 0.06, 0.12, 'triangle', 0.05)); draw(); } }, icon('star'))), vote = el('div', { class: 'bd-vote' }, el('p'), el('div', { class: 'bd-stars', role: 'group', 'aria-label': 'Your stars' }, stars)), wall = part(el('div', { class: 'bd-wall' }));
  const root = el('div', { class: 'p-root bd' }, el('div', { class: 'bd-top' }, el('div', { class: 'bd-name' }, sub, word), crew), stage, bench, vote, wall.node); let mineStar = 0, tipT = 0;
  const hint = (t, ms = 3200) => { set(tip, t); tip.classList.add('on'); clearTimeout(tipT); tipT = setTimeout(() => tip.classList.remove('on'), ms); };
  function pick(t) { tool = t; ctx.sound.tone(420, 0, 0.03, 'triangle', 0.03); tools(); }
  function tools() { for (const k in T) T[k].setAttribute('aria-pressed', String(tool === k)); mirror.setAttribute('aria-pressed', String(both)); undo.disabled = !past.length; pots.forEach((e, k) => e.setAttribute('aria-pressed', String(colour === k + 1 && tool !== 'cut'))); bench.style.setProperty('--c', COLOURS[colour - 1][1]); }

  // ── building. Everything shows at once; the server hears about it in small parcels
  const twin = (i) => { const [x, y, z] = place(i); return cell(7 - x, y, z); };
  function aim(X, Y) { const h = V.hit(X, Y); if (!h) return null; const p = tool === 'add' ? h.next : h.on; return p && inPlate(...p) ? cell(...p) : -1; }
  const marks = (i) => (i === null || i < 0 ? null : [...new Set(both ? [i, twin(i)] : [i])].filter(q => (tool === 'add' ? !b[q] : b[q])).map(q => ({ i: q, tool, c: colour })));
  function use(i) {
    if (!ok() || i === null) return; if (i < 0) { if (tool === 'add') hint('That is as far as the plate goes.'); return; } const c = tool === 'cut' ? 0 : colour, l = marks(i).filter(m => b[m.i] !== c).map(m => [m.i, c]); if (!l.length) return;
    past.push(l.map(([q, n]) => [q, n, b[q]])); if (past.length > 300) past.shift(); change(l); const y = place(i)[1]; if (tool === 'cut') ctx.sound.tone(210, 0, 0.06, 'triangle', 0.07); else { ctx.sound.tone(300 * 2 ** (y / 12), 0, 0.05, 'triangle', 0.09); ctx.sound.tone(900 * 2 ** (y / 12), 0.004, 0.025, 'triangle', 0.03); }
  }
  function change(l) { no++; for (const [i, c] of l) { if (c && !b[i]) V.born.set(i, performance.now()); b[i] = c; wait.set(i, [c, no]); } V.set(b); tools(); draw(); }
  function send(now, last) { if (!wait.size || !v || v.me === undefined || (v.phase !== 'build' && v.phase !== 'close')) return; if (last || (no > sentNo ? now - sentAt > 800 : now - sentAt > 2000)) { sentAt = now; sentNo = no; ctx.act({ k: 'put', r: v.r, n: no, c: [...wait].map(([i, [c]]) => i * 9 + c) }); } }

  // ── fingers
  const at = new Map(), LIFT = 62; let press = null, two = null;
  const xy = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, show = (g) => { V.ghost = g?.length ? g : null; V.kick(); };
  cv.addEventListener('pointerdown', (e) => {
    if (e.button) return; try { cv.setPointerCapture(e.pointerId); } catch { /* already gone */ } const p = xy(e); at.set(e.pointerId, p); cur = null;
    if (at.size === 2) { clearTimeout(press?.t); press = null; show(null); const [a, c] = [...at.values()]; two = { d: Math.hypot(a[0] - c[0], a[1] - c[1]), m: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2] }; return; } if (at.size > 2) return;
    press = { id: e.pointerId, p, last: p, mode: 'tap', touch: e.pointerType !== 'mouse' }; if (ok()) { show(marks(aim(...p))); press.t = setTimeout(() => { if (press?.mode !== 'tap' || !ok()) return; press.mode = 'aim'; press.i = aim(...p); try { navigator.vibrate?.(12); } catch { /* no matter */ } hint(press.touch ? 'Slide to aim, let go to place.' : 'Move to aim, let go to place.', 1800); hover(press.p, true); }, 330); }
  });
  const hover = (p, first) => { const y = p[1] - (press.touch && !first ? LIFT : 0); press.i = aim(p[0], y) ?? null; show(marks(press.i)); };
  cv.addEventListener('pointermove', (e) => {
    const p = xy(e); if (!at.has(e.pointerId)) { if (e.pointerType === 'mouse' && ok()) show(marks(aim(...p))); return; } at.set(e.pointerId, p);
    if (two && at.size === 2) { const [a, c] = [...at.values()], d = Math.hypot(a[0] - c[0], a[1] - c[1]), m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]; V.grow(d / (two.d || d)); if (V.zoom > 1 && V.e) { V.px += (m[0] - two.m[0]) / V.e.s; V.py += (m[1] - two.m[1]) / V.e.s; const far = 5 * (V.zoom - 1) / V.zoom + 1; V.px = Math.max(-far, Math.min(far, V.px)); V.py = Math.max(-far, Math.min(far, V.py)); } two = { d, m }; V.kick(); return; }
    if (!press || press.id !== e.pointerId) return; if (press.mode === 'tap' && Math.hypot(p[0] - press.p[0], p[1] - press.p[1]) > 9) { press.mode = 'turn'; clearTimeout(press.t); show(null); } if (press.mode === 'turn') V.tilt(p[0] - press.last[0], p[1] - press.last[1]); if (press.mode === 'aim') hover(p, !press.moved && Math.hypot(p[0] - press.p[0], p[1] - press.p[1]) < 9); if (press.mode === 'aim' && Math.hypot(p[0] - press.p[0], p[1] - press.p[1]) >= 9) press.moved = true; press.last = p;
  });
  const up = (e, good) => { const had = at.delete(e.pointerId); if (at.size < 2) two = null; if (!had || !press || press.id !== e.pointerId) return; const q = press; clearTimeout(q.t); press = null; show(null); if (!good) return; if (q.mode === 'tap') { const i = aim(...q.p); if (i === null && ok()) hint('Tap the plate or a block.'); use(i); } if (q.mode === 'aim') use(q.i); };
  cv.addEventListener('pointerup', (e) => up(e, true)); cv.addEventListener('pointercancel', (e) => up(e, false)); cv.addEventListener('pointerleave', () => { if (!press) show(null); }); cv.addEventListener('contextmenu', (e) => e.preventDefault()); cv.addEventListener('wheel', (e) => { e.preventDefault(); V.grow(e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });
  cv.addEventListener('keydown', (e) => {
    if (!ok()) return; cur ||= [3, 0, 3]; const d = { ArrowLeft: [-1, 0, 0], ArrowRight: [1, 0, 0], ArrowUp: [0, 0, -1], ArrowDown: [0, 0, 1], '+': [0, 1, 0], '=': [0, 1, 0], '-': [0, -1, 0] }[e.key]; if (d) { e.preventDefault(); const n = cur.map((q, i) => q + d[i]); if (inPlate(...n)) cur = n; } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); use(cell(...cur)); } else return;
    const i = cell(...cur); show(marks(i)?.length ? marks(i) : [{ i, tool: 'paint', c: b[i] || colour }]);
  });

  // ── what the server says
  function draw() {
    if (!v) return; const ph = v.phase, building = ph === 'ready' || ph === 'build' || ph === 'close', plays = v.me !== undefined; root.className = `p-root bd ph-${ph}${plays ? '' : ' watch'}`;
    set(word, ph === 'end' ? (v.all[0] ? `${ctx.name(v.all[0].p)} built the best one` : 'Nobody built anything') : v.word); set(sub, ph === 'show' ? `Number ${v.at + 1} of ${v.shows}` : ph === 'end' ? up1(v.word) : (v.rounds > 1 ? `Round ${v.r + 1} of ${v.rounds}: ` : '') + (plays ? 'build' : 'they are building'));
    crew.hidden = !building; if (building) chip.forEach((e, i) => { e.hidden = v.out[i]; e.classList.toggle('me', i === v.me); set(e.lastChild, String(i === v.me ? blocks(b) : v.count[i])); e.title = ctx.name(i); e.setAttribute('aria-label', `${ctx.name(i)}: ${one(i === v.me ? blocks(b) : v.count[i], 'block')}`); });
    bench.hidden = !building || !plays; vote.hidden = ph !== 'show'; wall.node.hidden = ph !== 'end'; zoom.hidden = !plays || !building;
    big([ph === 'ready' || ph === 'close' || (building && !plays) ? ph : '', v.r], () => (ph === 'ready' ? [el('small', { text: plays ? 'Everybody builds' : 'They will build' }), el('b', { text: v.word }), el('p', { text: plays ? 'Nobody sees yours until it is on the stage.' : 'You will see it all on the stage.' })] : ph === 'close' ? [el('b', { text: 'Hands off' }), el('p', { text: 'The plates are going to the stage.' })] : building && !plays ? [el('b', { text: v.word }), el('p', { text: 'They are building. Soon everything comes on the stage.' })] : []));
    if (ph === 'show') { const my = v.star || mineStar; set(vote.firstChild, v.own ? 'This one is yours. Let’s see what they say.' : !plays ? `${v.given} of ${v.voters} have given their stars.` : my ? `${v.given} of ${v.voters} have voted. You can still change yours.` : `How good is it, as ${v.word}?`); vote.lastChild.hidden = v.own || !plays; stars.forEach((e, i) => { e.classList.toggle('on', i < my); e.setAttribute('aria-pressed', String(i + 1 === my)); }); }
    if (ph === 'end') wall([v.r, v.all.map(x => x.p)], () => v.all.map((x, i) => { const c = mini(x.d, 190); c.className = 'bd-mini'; return el('figure', { class: 'bd-card' + (i ? '' : ' first') }, c, el('figcaption', {}, ctx.face(x.p, true), el('b', { text: ctx.name(x.p) })), row(x.a), el('small', { text: x.a ? x.a.toFixed(1) : 'no stars' })); }));
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, up1 = (s) => s[0].toUpperCase() + s.slice(1);
  function update(g, pub, mine) {
    v = mine || g; const first = heard < 0; heard = v.n;
    if (v.r !== round) { round = v.r; b = unpack(v.d); past = []; wait.clear(); no = sentNo = v.got || 0; V.home(); V.set(b); tools(); } else if (v.got !== undefined) { for (const [i, [, n]] of wait) if (n <= v.got) wait.delete(i); if (v.phase === 'close') send(performance.now(), sentNo < no); if (!wait.size && pack(b) !== v.d) { b = unpack(v.d); V.set(b); } }
    const now = v.phase + (v.at ?? ''); if (now !== step) {
      if (v.phase === 'build' && phase === 'ready') { ctx.blip(); hint('Tap to put a block there. Hold to aim. Drag to turn.', 6500); }
      if (v.phase === 'show') { mineStar = 0; const d = v.d, open = () => { if (shut || v.phase !== 'show' || v.d !== d) return; V.room = 0.4; V.set(unpack(d)); V.top = V.m.top + 0.4; V.zoom = 1; V.px = V.py = 0; V.pitch = 0.42; V.yaw = -1.1; V.spin = calm ? 0 : 0.55; V.kick(); stage.classList.remove('closed'); [392, 523, 659].forEach((hz, i) => ctx.sound.tone(hz, 0.15 + i * 0.09, 0.22, 'triangle', 0.05)); }; stage.classList.add('closed'); if (first) open(); else setTimeout(open, 620); }
      if (v.phase === 'end') { stage.classList.remove('closed'); if (v.all[0]) { V.room = 0.4; V.set(unpack(v.all[0].d)); V.pitch = 0.42; V.spin = calm ? 0 : 0.55; if (!first) ctx.chime(); } }
      if (v.phase === 'ready' || v.phase === 'build') { V.spin = 0; V.room = undefined; stage.classList.remove('closed'); } if (v.phase !== 'build') { clearTimeout(press?.t); press = null; show(null); } step = now; phase = v.phase; V.kick();
    } draw();
  }
  let gone = 0; const beat = setInterval(() => { if (!v || !root.isConnected) return; send(performance.now()); if (v.phase === 'build') { const s = Math.ceil((v.until - ctx.now()) / 1000); if (s !== gone && s > 0 && (s <= 5 || s === 30)) { gone = s; if (s === 30) hint('30 seconds left.'); ctx.sound.tone(s % 2 ? 700 : 560, 0, 0.05, 'triangle', 0.05); } } }, 200); tools();
  return { root, update, until: () => (v ? [v.until, v.span] : 0), wants: () => v?.phase === 'show' && v.me !== undefined && !v.own && !v.star && !v.out[v.me], stop() { shut = true; clearInterval(beat); clearTimeout(tipT); clearTimeout(press?.t); V.stop(); } };
};
export const result = (g, ctx) => {
  const top = g.all?.find(x => g.over?.includes(x.p)); if (!top) return null; const c = mini(top.d, 420); c.className = 'bd-mini';
  return { kids: [el('div', { class: 'bd-prize' }, c, el('span', { text: `${g.word}, by ${ctx.name(top.p)}` }))] };
};
