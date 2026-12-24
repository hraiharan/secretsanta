// The star deck: a round platform of boards, steel and glass beside the upstairs terrace, and what you see when you sit down there.
// buildDeck() is used twice: for the real deck next to the house, and for the bit of it around you while you look at the sky.
// The sky is a real one: the winter stars at their true places, looking south late on a December evening. The northern lights (aurora.js) dance in it.
import * as THREE from 'three';
import { el } from './ui.js?v=26';
import { batch, bakeChar, dispose } from './kit3d.js?v=26';
import { part } from './play/kit.js?v=26';
import { createAurora } from './aurora.js?v=26';
import './arch.js?v=26';                                                  // it brings the glass for the railing

const WOOD = '#9a6a45', PLANK = ['#a8764e', '#9c6c46', '#b07f56', '#a2714a'], DARK = '#4d3223', SNOW = '#f4f8fc', BRASS = '#d9a441', RED = '#c8373b', GREEN = '#2f6b5c', TAU = Math.PI * 2;
// In the deck's own directions −z is where everybody looks. DOOR = the gap in the railing where the stairs arrive.
const STEEL = '#1c1d21';
export const DECK = { r: 2.9, walk: 2.5, rail: 2.76, turn: Math.PI / 4, door: Math.PI / 4, seatY: 0.105, seats: [-1.2, 0.15].flatMap(z => [0, -1, 1, -2, 2].map(i => ({ x: i * 0.66, z, app: [i * 0.66, z + 0.66] }))) };
export const toWorld = (d, x, z) => { const c = Math.cos(DECK.turn), s = Math.sin(DECK.turn); return [d.x + x * c + z * s, d.z - x * s + z * c]; };
const toLocal = (d, x, z) => { const c = Math.cos(DECK.turn), s = Math.sin(DECK.turn), a = x - d.x, b = z - d.z; return [a * c - b * s, a * s + b * c]; };
const doorway = (a) => Math.abs(Math.atan2(Math.sin(a - DECK.door), Math.cos(a - DECK.door))) < 0.3;
export const POSTS = Array.from({ length: 16 }, (_, i) => DECK.door + 0.3 + i * (TAU - 0.6) / 15);           // angles: x = cos, z = sin

export function buildDeck(b) {
  const R = DECK.r, Q = Math.PI / 2;
  for (let i = -9; i <= 9; i++) { const x = i * 0.305, o = Math.abs(x) + 0.12, l = 2 * Math.sqrt(Math.max(0.05, R * R - o * o)); b.box(0.29, 0.08, l, PLANK[(i + 20) * 7 % 4], x, -0.04, 0); }
  b.cyl(R + 0.02, R - 0.02, 0.2, STEEL, 0, -0.18, 0, { seg: 48 }); b.tor(R + 0.02, 0.035, STEEL, 0, -0.04, 0, { rx: Q, seg: 48 }); b.tor(R + 0.03, 0.016, '#ffcf7a', 0, -0.19, 0, { rx: Q, seg: 48, m: 'glow' });       // black steel round the boards, with a line of warm light
  // the railing: slim steel posts with glass between them, and snow along the top
  const at = (a, y) => [Math.cos(a) * DECK.rail, y, Math.sin(a) * DECK.rail];
  POSTS.forEach((a, i) => {
    b.box(0.05, 0.9, 0.05, STEEL, ...at(a, 0.45), { ry: -a }); if (!i) return; const p = POSTS[i - 1], m = (a + p) / 2, l = 2 * DECK.rail * Math.sin((a - p) / 2), q = DECK.rail * Math.cos((a - p) / 2);
    b.at(Math.cos(m) * q, 0, Math.sin(m) * q, Q - m, () => { b.box(l + 0.03, 0.045, 0.075, STEEL, 0, 0.9, 0); b.box(l, 0.03, 0.03, STEEL, 0, 0.1, 0); b.box(l - 0.08, 0.72, 0.014, '#ffffff', 0, 0.5, 0, { m: 'glass' }); b.rbox(l + 0.02, 0.055, 0.1, 0.022, SNOW, 0, 0.945, 0, { only: 'snow' }); });
  });
  // two long benches with blankets on them
  for (const z of [-1.2, 0.15]) {
    b.at(0, 0, z, 0, () => { for (const k of [-0.14, 0, 0.14]) b.box(3.42, 0.07, 0.12, k ? '#a8764e' : '#b98556', 0, 0.32, k); for (const x of [-1.5, 0, 1.5]) { b.box(0.05, 0.29, 0.05, STEEL, x, 0.14, -0.15); b.box(0.05, 0.29, 0.05, STEEL, x, 0.14, 0.15); b.box(0.05, 0.04, 0.42, STEEL, x, 0.275, 0); }
      [[RED, '#fff6e0'], [GREEN, '#f2d9a0'], ['#33507e', '#e9f1f4'], [GREEN, '#f2d9a0'], [RED, '#fff6e0']].forEach(([c, d], i) => { const x = (i - 2) * 0.66; b.rbox(0.56, 0.05, 0.4, 0.02, c, x, 0.375, 0); b.box(0.565, 0.052, 0.05, d, x, 0.376, 0.09); b.box(0.565, 0.052, 0.05, d, x, 0.376, -0.09); b.rbox(0.56, 0.2, 0.035, 0.015, c, x, 0.29, 0.2); }); });
  }
  // a telescope at the front, lanterns by the stairs, a thermos and two cups
  b.at(-1.62, 0, -1.98, 0.5, () => { for (let i = 0; i < 3; i++) b.rod([0, 0.95, 0], [Math.cos(i * TAU / 3) * 0.3, 0, Math.sin(i * TAU / 3) * 0.3], 0.022, WOOD, { seg: 6 }); b.sph(0.06, BRASS, 0, 0.97, 0, { m: 'metal', seg: 10 }); b.rod([0, 0.86, 0.36], [0, 1.4, -0.52], 0.055, BRASS, { r2: 0.085, m: 'metal', seg: 12 }); b.rod([0, 1.33, -0.41], [0, 1.41, -0.54], 0.1, DARK, { seg: 12 }); });
  for (const a of [DECK.door - 0.42, DECK.door + 0.42, -Math.PI * 0.18]) b.at(Math.cos(a) * 2.42, 0, Math.sin(a) * 2.42, a, () => { b.box(0.17, 0.03, 0.17, DARK, 0, 0.02, 0); b.box(0.11, 0.17, 0.11, '#ffca75', 0, 0.12, 0, { m: 'glow' }); for (const i of [-1, 1]) for (const j of [-1, 1]) b.box(0.018, 0.2, 0.018, DARK, i * 0.07, 0.12, j * 0.07); b.cone(0.13, 0.09, DARK, 0, 0.26, 0, { seg: 4, ry: Math.PI / 4 }); });
  b.cyl(0.05, 0.055, 0.26, GREEN, 1.98, 0.13, -0.95, { seg: 12 }); b.cyl(0.045, 0.045, 0.06, BRASS, 1.98, 0.29, -0.95, { seg: 12, m: 'metal' }); for (const [x, z, c] of [[2.14, -0.82, RED], [1.86, -0.74, '#fff6e0']]) b.cyl(0.04, 0.034, 0.075, c, x, 0.04, z, { seg: 10 });
}

// ───────── the stars: [right ascension in hours, declination in degrees, brightness (small = bright), colour] ─────────
const O = '#ffb27a', Y = '#ffe6ad', B = '#b9d0ff', N = '#f3f5ff', LAT = 40 * Math.PI / 180, NOW = 5.45;       // NOW = which part of the sky stands in the south (sidereal hours)
export const SHAPES = [
  { id: 'orion', name: 'The Hunter', real: 'Orion', clue: 'Three bright stars in a short row: that is his belt.', tale: 'The orange star is his shoulder, and the blue one is his foot.',
    stars: [[5.919, 7.407, 0.5, O], [5.418, 6.35, 1.6, B], [5.679, -1.943, 1.7, B], [5.604, -1.202, 1.7, B], [5.533, -0.299, 2.1, B], [5.796, -9.67, 2.1, B], [5.242, -8.202, 0.1, B], [5.585, 9.934, 3.2, N]], lines: [[7, 0], [7, 1], [0, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [5, 6]] },
  { id: 'taurus', name: 'The Bull', real: 'Taurus', clue: 'Up to the right of the Hunter: a small V of stars with one orange eye.', tale: 'The tiny bunch of stars on his shoulder is called the Seven Sisters.',
    stars: [[4.599, 16.509, 0.9, O], [5.438, 28.607, 1.7, B], [5.627, 21.143, 2.9, B], [4.33, 15.628, 3.5, Y], [4.382, 17.543, 3.6, Y], [4.477, 19.18, 3.4, Y], [4.011, 12.49, 3.3, B], [3.791, 24.105, 2.8, B], [3.819, 24.05, 3.5, B], [3.748, 24.113, 3.6, B], [3.763, 24.45, 3.7, B], [3.772, 23.8, 3.9, B], [3.735, 24.6, 4.1, B], [3.8, 24.35, 4.2, B]], lines: [[1, 5], [5, 4], [4, 3], [3, 0], [0, 2], [3, 6], [4, 7]] },
  { id: 'gemini', name: 'The Twins', real: 'Gemini', clue: 'Up to the left of the Hunter: two bright stars side by side, their heads.', tale: 'Castor and Pollux. In the middle of December, many shooting stars seem to come from them.',
    stars: [[7.577, 31.888, 1.5, N], [7.755, 28.026, 1.1, Y], [6.629, 16.399, 1.9, N], [6.732, 25.131, 2.9, Y], [6.383, 22.514, 2.8, O], [6.248, 22.507, 3.2, O], [7.335, 21.982, 3.4, N], [7.068, 20.57, 3.6, Y], [7.186, 30.245, 3.9, Y]], lines: [[0, 1], [0, 8], [8, 3], [3, 4], [4, 5], [1, 6], [6, 7], [7, 2]] },
  { id: 'dog', name: 'The Big Dog', real: 'Canis Major', clue: 'Down to the left of the Hunter: the brightest star of them all.', tale: 'It is Sirius, on the dog’s chest. No other star in the night sky is as bright.',
    stars: [[6.752, -16.716, -1.4, N], [6.378, -17.956, 2, B], [7.14, -26.393, 1.8, Y], [6.977, -28.972, 1.5, B], [7.402, -29.303, 2.4, B], [7.05, -23.833, 3, B], [7.063, -15.633, 3.8, B]], lines: [[1, 0], [0, 6], [0, 5], [5, 2], [2, 3], [2, 4]] },
  { id: 'auriga', name: 'The Charioteer', real: 'Auriga', clue: 'Look almost straight up: a ring of stars with a bright yellow one.', tale: 'The yellow star is Capella, the little goat he carries on his arm.',
    stars: [[5.278, 45.998, 0.1, Y], [5.992, 44.947, 1.9, N], [5.995, 37.213, 2.6, N], [5.438, 28.607, 1.7, B], [4.95, 33.166, 2.7, O], [5.033, 43.823, 3, Y]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]] },
  { id: 'queen', name: 'The Queen', real: 'Cassiopeia', clue: 'Turn right, away from the Hunter, and look for a big zigzag.', tale: 'Queen Cassiopeia on her throne. From here she never sets: she goes round and round the North Star.',
    stars: [[0.153, 59.15, 2.2, Y], [0.675, 56.537, 2.2, O], [0.945, 60.717, 2.1, B], [1.43, 60.235, 2.6, N], [1.907, 63.67, 3.3, B]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]] },
];
function skyDir(ra, dec, out = new THREE.Vector3()) {            // −z = south, +x = west, y = up
  const h = (NOW - ra) * Math.PI / 12, d = dec * Math.PI / 180, c = Math.cos(d), s = Math.sin(d); return out.set(c * Math.sin(h), Math.sin(LAT) * s + Math.cos(LAT) * c * Math.cos(h), -(Math.sin(LAT) * c * Math.cos(h) - Math.cos(LAT) * s));
}
function milky(l, b, out) {                                      // a place in the Milky Way (degrees along it and beside it) → where it is in our sky
  const D = Math.PI / 180, g = 27.128 * D, k = (122.932 - l) * D, bb = b * D, sd = Math.sin(bb) * Math.sin(g) + Math.cos(bb) * Math.cos(g) * Math.cos(k), a = 192.859 * D + Math.atan2(Math.cos(bb) * Math.sin(k), Math.sin(bb) * Math.cos(g) - Math.cos(bb) * Math.sin(g) * Math.cos(k));
  return skyDir(a / D / 15, Math.asin(sd) / D, out);
}
const MOON = new THREE.Vector3(Math.sin(1.15), 0.44, -Math.cos(1.15)).normalize(), MOON_R = 0.041;      // where the moon stands, and how big it is (radians)
// a crescent moon, worked out dot by dot like a real ball in the sunlight: grey seas, shallow craters, a soft edge to the night side. The dark part is
// nearly the sky itself, with a breath of light from the earth on it, and the glow lies over all of it. cloud = the soft noise of the sky.
function drawMoon(cloud, W) {
  const R = MOON_R * 235 / 64 * W, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = W; const im = g.createImageData(W, W), d = im.data, r = dice(911); r();
  const sun = new THREE.Vector3(0.84, -0.42, -0.36).normalize(), ball = () => { const a = r() * TAU, q = Math.sqrt(r()) * 0.94; return [Math.cos(a) * q, Math.sin(a) * q, Math.sqrt(1 - q * q)]; }, ss = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const pits = Array.from({ length: 80 }, () => [...ball(), 0.03 + r() * r() * 0.07]), seas = [[-0.3, 0.42, 0.4], [0.24, 0.36, 0.27], [0.45, 0.08, 0.27], [0.7, 0.24, 0.17], [-0.5, 0, 0.42], [0.42, -0.3, 0.24], [-0.14, -0.4, 0.26]];
  for (let j = 0, i = 0; j < W; j++) for (let k = 0; k < W; k++, i += 4) {
    const x = (k + 0.5 - W / 2) / R, y = (W / 2 - j - 0.5) / R, l = Math.hypot(x, y), edge = clamp((1 - l) * R + 0.5, 0, 1); let A = 0, skin = 1;
    if (edge > 0) {
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)); let nx = x, ny = y, nz = z, sea = 0;
      for (const [a, b, q] of seas) sea = Math.max(sea, ss(q * 1.3, q * 0.45, Math.hypot(x - a, y - b) + (cloud(x + 3, y + 3, 2, 4) - 0.5) * 0.32));
      for (const [a, b, c, q] of pits) { const u = x - a, v = y - b, w = z - c, e = Math.sqrt(u * u + v * v + w * w) / q; if (e > 1.5 || e < 1e-4) continue; const h = (e < 1 ? Math.sin(e * Math.PI) * 0.15 : -Math.sin((e - 1) * TAU) * 0.05) / (e * q); nx -= u * h; ny -= v * h; nz -= w * h; }        // the floor of a crater bends inwards, its rim outwards
      const n = 1 / Math.hypot(nx, ny, nz), flat = x * sun.x + y * sun.y + z * sun.z, sunny = ss(-0.02, 0.3, flat + ((nx * sun.x + ny * sun.y + nz * sun.z) * n - flat) * 0.7);
      skin = (1 + (cloud(x + 7, y + 5, z, 6) - 0.5) * 0.22) * (1 - sea * 0.3) * (0.72 + 0.28 * sunny); A = edge * (sunny + (1 - sunny) * 0.07 * (1.1 - sea * 0.6));
    }
    // the glow: strongest beside the bright side, gone well before the edge of the picture
    const far = ss(0, 0.75, 1 - l / (W / 2 / R)), G = (0.36 * Math.exp(-Math.hypot(x - sun.x * 0.92, y - sun.y * 0.92) * 1.9) + 0.13 * Math.exp(-l * 0.6)) * far, a = A + G * (1 - A);
    [[255, 226], [247, 226], [228, 246]].forEach(([q, h], m) => { d[i + m] = a > 0 ? (Math.min(255, q * skin) * A + h * G * (1 - A)) / a : h; }); d[i + 3] = clamp(a * 255 + (a > 0.004 ? Math.random() - 0.5 : 0), 0, 255);
  }
  g.putImageData(im, 0, 0); return cv;
}
const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// app: { renderer, makeChar(look, i), lite, reduced, people() → [{ key, look, hat, x, z }], me() → { x, z }, deck: { x, z }, getUp(), chat(), toast(text), chime(), found() , now() }
export function createStargaze(app) {
  let on = false, S = null, yaw = 0, pitch = 0, vy = 0, vp = 0, glide = null, held = null, at = 0, lit = null, litT = 0, crew = new Map(), nextFall = null, eye = new THREE.Vector3();
  const calm = { dir: null, k: 0 }, NIGHT = new THREE.Color('#93a6ee'), GREEN_AIR = new THREE.Color('#5fe8ac'), ease = (v) => { const k = clamp(v, 0, 1); return k * k * (3 - 2 * k); };
  const KEY = 'ss-stars', known = new Set((() => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } })().filter(id => SHAPES.some(s => s.id === id)));

  // ───────── the screen: get up, chat, and which picture to look for ─────────
  const finder = part(el('div', { class: 'sg-find', 'aria-live': 'polite' })), root = el('div', { id: 'gaze', class: 'hidden', 'aria-label': 'The night sky. Drag to look around' },
    el('div', { class: 'sg-top' }, el('button', { type: 'button', class: 'sg-btn', text: 'Get up', onclick: () => app.getUp() }), el('button', { type: 'button', class: 'sg-btn sg-chat', 'aria-label': 'Open the chat', text: '💬', onclick: () => app.chat() })), finder.node);
  document.body.append(root);
  const target = () => SHAPES.find(s => !known.has(s.id)) || null; let shownId = null;                         // shownId = the picture whose story is on the card
  function card() {
    const s = shownId && SHAPES.find(q => q.id === shownId), t = target(), dots = el('span', { class: 'sg-dots', role: 'img', 'aria-label': `${known.size} of ${SHAPES.length} found` }, SHAPES.map(q => el('i', { class: known.has(q.id) ? 'on' : '' })));
    finder([shownId, known.size], () => (s ? [el('div', {}, el('b', { text: s.name }), el('p', { text: `${s.real}. ${s.tale}` })), el('div', { class: 'sg-row' }, dots, el('button', { type: 'button', class: 'sg-go', text: t ? 'Find the next one' : 'Lovely', onclick: () => { shownId = null; card(); } }))]
      : t ? [el('div', {}, el('b', { text: `Can you find ${t.name.replace('The', 'the')}?` }), el('p', { text: t.clue })), el('div', { class: 'sg-row' }, dots, el('button', { type: 'button', class: 'sg-go', text: 'Show me', onclick: () => lookAt(t) }))]
      : [el('div', {}, el('p', { text: 'You found all six pictures. Tap one to hear its story again, and watch out for shooting stars.' }))]));
  }
  function find(s) { const fresh = !known.has(s.id); known.add(s.id); try { localStorage.setItem(KEY, JSON.stringify([...known])); } catch {} shownId = s.id; lit = s; litT = 0; if (fresh) app.chime(); card(); }
  function lookAt(s) { const d = S.mid.get(s.id); glide = { yaw: Math.atan2(d.x, -d.z), pitch: clamp(Math.asin(d.y) - 0.05, 0.1, 1.35), then: s }; }

  // ───────── building the sky (the first time somebody sits down) ─────────
  function build() {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(66, 1, 0.1, 400), r = dice(77), V = new THREE.Vector3();
    const air = new THREE.HemisphereLight('#93a6ee', '#1a2148', 1.25); scene.add(air); const moonL = new THREE.DirectionalLight('#c2d0ff', 1.5); moonL.position.set(6, 6, -3); scene.add(moonL); const lamp = new THREE.PointLight('#ffb566', 7, 9, 1.8); lamp.position.set(0.6, 1.5, 2.4); scene.add(lamp);
    // the dome: dark above, lighter towards the snow, with the Milky Way worked out for every dot of it (so there are no seams and no stripes)
    const W = app.lite ? 1024 : 1536, H = W / 2, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), px = g.createImageData(W, H), d = px.data;
    const GX = milky(0, 0, new THREE.Vector3()), GY = milky(90, 0, new THREE.Vector3()), GZ = milky(0, 90, new THREE.Vector3()), RAMP = [[0, 22, 30, 84], [0.05, 60, 76, 140], [0.13, 38, 50, 112], [0.3, 20, 28, 74], [0.6, 10, 15, 46], [1, 6, 9, 30]];
    const tab = Float32Array.from({ length: 4096 }, r), hash = (x, y, z) => tab[(x * 157 + y * 1123 + z * 2797) & 4095], ease = (t) => t * t * (3 - 2 * t);
    const noise = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = ease(x - X), v = ease(y - Y), w = ease(z - Z), m = (a, b, k) => a + (b - a) * k; return m(m(m(hash(X, Y, Z), hash(X + 1, Y, Z), u), m(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v), m(m(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), m(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w); };
    const cloud = (x, y, z, f) => noise(x * f, y * f, z * f) * 0.5 + noise(x * f * 2.1 + 9, y * f * 2.1, z * f * 2.1) * 0.27 + noise(x * f * 4.3, y * f * 4.3 + 5, z * f * 4.3) * 0.15 + noise(x * f * 9, y * f * 9, z * f * 9 + 3) * 0.08;
    for (let y = 0, i = 0; y < H; y++) {
      const th = (y + 0.5) / H * Math.PI, up = Math.cos(th), rr = Math.sin(th), h = Math.max(0, up); let k = 0; while (k < RAMP.length - 2 && RAMP[k + 1][0] < h) k++; const A = RAMP[k], Z = RAMP[k + 1], q = clamp((h - A[0]) / (Z[0] - A[0]), 0, 1);
      for (let x = 0; x < W; x++, i += 4) {
        const a = (x + 0.5) / W * TAU, vx = -Math.cos(a) * rr, vz = Math.sin(a) * rr; let R = A[1] + (Z[1] - A[1]) * q, G = A[2] + (Z[2] - A[2]) * q, B2 = A[3] + (Z[3] - A[3]) * q;
        if (up > 0) {
          const b = vx * GZ.x + up * GZ.y + vz * GZ.z, wave = b + (cloud(vx, up, vz, 3) - 0.5) * 0.13, m = Math.exp(-wave * wave / 0.026) * Math.min(1, up * 3.5);
          if (m > 0.004) { const c = cloud(vx + 4, up + 4, vz + 4, 5), lane = Math.max(0, cloud(vx + 8, up + 2, vz + 6, 4.2) - 0.47) * 4.2 * Math.exp(-wave * wave / 0.007), v = m * (0.35 + c * 1.15) * Math.max(0.12, 1 - lane); R += v * 62; G += v * 66; B2 += v * 88; }
        }
        const n = Math.random() * 2.4 - 1.2; d[i] = R + n; d[i + 1] = G + n; d[i + 2] = B2 + n; d[i + 3] = 255;
      }
    }
    g.putImageData(px, 0, 0);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 32), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, toneMapped: false })); dome.renderOrder = -5; scene.add(dome);
    // the stars: a few thousand small ones (more of them along the Milky Way), and the ones of the pictures at their real places
    const P = [], C = [], A = [], col = new THREE.Color(), star = (d, size, c, bright) => { P.push(d.x * 250, d.y * 250, d.z * 250); col.set(c); C.push(col.r, col.g, col.b); A.push(size, r() * TAU, bright); };
    for (let i = 0; i < (app.lite ? 2300 : 3400); i++) { if (i % 3 === 0) milky(95 + r() * 150, ((r() + r() + r()) / 1.5 - 1) * 12, V); else { const y = r(), a = r() * TAU, q = Math.sqrt(1 - y * y); V.set(Math.cos(a) * q, y, Math.sin(a) * q); } if (V.y < 0.03) continue; const k = Math.pow(r(), 5); star(V, 1.45 + k * 2.4, [N, B, N, Y, B, O][i % 6], (0.34 + r() * 0.3 + k * 0.36) * (V.angleTo(MOON) > MOON_R * 1.1 ? 1 : 0)); }       // none of them shines through the moon
    const mid = new Map(), dirs = new Map(); for (const s of SHAPES) { const l = s.stars.map(([ra, dec]) => skyDir(ra, dec)); dirs.set(s.id, l); mid.set(s.id, l.slice(0, 7).reduce((a, d) => a.add(d), new THREE.Vector3()).normalize()); s.stars.forEach(([, , m, c], i) => star(l[i], 2.5 + Math.max(0, 4.4 - m) * 1.15, c, 1)); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('tint', new THREE.Float32BufferAttribute(C, 3)); sg.setAttribute('a', new THREE.Float32BufferAttribute(A, 3));
    const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { t: { value: 0 }, px: { value: 1 }, still: { value: app.reduced ? 0 : 1 } },
      vertexShader: 'attribute vec3 tint; attribute vec3 a; uniform float t; uniform float px; uniform float still; varying vec3 vC; varying float vB; void main() { float w = 0.5 + 0.5 * sin(t * (1.1 + fract(a.y) * 2.3) + a.y); float low = 1.0 - smoothstep(0.0, 130.0, position.y); vB = a.z * (1.0 - still * (0.18 + 0.3 * low) * w); vC = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = a.x * px * 2.6; }',
      fragmentShader: 'varying vec3 vC; varying float vB; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float core = smoothstep(0.42, 0.12, d), halo = pow(1.0 - d, 2.6) * 0.55; gl_FragColor = vec4(mix(vC, vec3(1.0), core * 0.6) * (core + halo) * vB, 1.0); }' });
    const stars = new THREE.Points(sg, sm); stars.frustumCulled = false; stars.renderOrder = -4; scene.add(stars);
    // the lines of the pictures: thin bands that always face you, drawn one after the other
    const lines = new Map(); for (const s of SHAPES) {
      const l = dirs.get(s.id), pos = [], idx = []; for (const [i, j] of s.lines) { const a = l[i], b = l[j], gap = Math.min(0.32, 0.022 / a.angleTo(b)), p = a.clone().lerp(b, gap).normalize().multiplyScalar(240), q = b.clone().lerp(a, gap).normalize().multiplyScalar(240), n = p.clone().cross(q).normalize().multiplyScalar(0.36), k = pos.length / 3; pos.push(...p.clone().add(n), ...p.clone().sub(n), ...q.clone().add(n), ...q.clone().sub(n)); idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setIndex(idx); const m = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ color: '#ffe3a1', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); m.frustumCulled = false; m.renderOrder = -3; m.visible = false; scene.add(m); lines.set(s.id, m);
    }
    // the moon hangs behind the northern lights
    const mt = new THREE.CanvasTexture(drawMoon(cloud, app.lite ? 384 : 512)); mt.colorSpace = THREE.SRGBColorSpace; mt.anisotropy = 4; const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, depthWrite: false, toneMapped: false })); moon.position.copy(MOON).multiplyScalar(235); moon.scale.setScalar(64); moon.renderOrder = -4.7; scene.add(moon);
    // around the deck: snowy ground far below, pines all round, and the house with its lights on behind you
    const b = batch(), HAZE = ['#111838', '#18204a', '#222c60'];
    b.cyl(120, 120, 0.2, '#39457f', 0, -6.4, 0, { m: 'glow', seg: 40 });
    for (let i = 0; i < 120; i++) { const k = i % 3, a = r() * TAU, d = [17, 27, 42][k] + r() * 8, s = (0.85 + r() * 0.75) * [1, 1.35, 1.9][k], x = Math.cos(a) * d, z = Math.sin(a) * d; if (x > 0 && z > 0 && d < 34 && Math.abs(x - z) < 14) continue; const c = HAZE[k]; for (const [w, h, y] of [[2.3, 3.4, 1.9], [1.8, 2.9, 3.7], [1.2, 2.4, 5.4]]) b.cone(w * s, h * s, c, x, -6.4 + y * s, z, { m: 'glow', seg: 7, ry: r() * 3 }); }
    b.at(15, -7.4, 15, Math.PI / 4, () => { b.box(9, 7.2, 6, '#1a2047', 0, 3.6, 0, { m: 'glow' }); b.box(9.6, 0.4, 6.6, '#7d8bc6', 0, 7.4, 0, { m: 'glow' }); for (const [x, y] of [[-2.7, 5.2], [0, 5.2], [2.7, 5.2], [-1.4, 2.2], [1.6, 2.2]]) for (const s of [-1, 1]) b.box(1.5, 1.3, 0.1, '#ffc873', x, y, s * 3.02, { m: 'glow' }); });
    buildDeck(b); const near = b.done(scene, { cast: false });
    const bulbs = batch(), CO = ['#ff5a4d', '#ffd04a', '#4dea7f', '#4cc2ff', '#ff86d8']; POSTS.forEach((a, i) => { if (!i) return; const p = POSTS[i - 1]; for (let k = 0; k < 4; k++) { const u = (k + 0.5) / 4, x = Math.cos(p) + (Math.cos(a) - Math.cos(p)) * u, z = Math.sin(p) + (Math.sin(a) - Math.sin(p)) * u; bulbs.sph(0.032, CO[(i * 4 + k) % 5], x * 2.72, 0.8 - Math.sin(u * Math.PI) * 0.12, z * 2.72, { m: 'glow', seg: 6 }); } }); bulbs.done(scene);
    // one shooting star: a bright head and a tail that fades
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(new Array(12).fill(0), 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 0.97, 0.85, 0, 0, 0, 0, 0, 0], 3)); fg.setIndex([0, 1, 2, 2, 1, 3]);
    const fall = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); fall.frustumCulled = false; fall.visible = false; fall.renderOrder = -2; scene.add(fall);
    S = { scene, camera, sm, mid, dirs, lines, fall, near, air, aurora: createAurora(scene, app) };
  }

  // ───────── the people on the benches ─────────
  function seatPeople() {
    const list = app.people(), keep = new Set();
    for (const p of list) {
      const [x, z] = toLocal(app.deck, p.x, p.z), key = p.key; keep.add(p.slot); let c = crew.get(p.slot);
      if (c && c.key !== key) { S.scene.remove(c.root); dispose(c.root); crew.delete(p.slot); c = null; }
      if (!c) {
        c = app.makeChar(p.look, 0); c.bubble.remove(); c.hat.visible = p.hat; bakeChar(c); c.key = key; c.wob = p.slot * 1.7; crew.set(p.slot, c); S.scene.add(c.root); c.root.rotation.y = Math.PI;
        c.legs.forEach(l => { l.thigh.rotation.x = -1.45; l.knee.rotation.x = 1.4; }); c.arms.forEach(a => { a.sh.rotation.set(-0.35, 0, 0.12 * a.s); a.elbow.rotation.x = -0.7; }); c.head.rotation.x = -0.24;
      }
      c.root.position.set(x, DECK.seatY, z); c.x = x; c.z = z;
    }
    for (const [slot, c] of crew) if (!keep.has(slot)) { S.scene.remove(c.root); dispose(c.root); crew.delete(slot); }
  }

  // ───────── shooting stars: everybody sees the same ones, because they go by the clock ─────────
  const EVERY = 8000;
  function falling(now) { const n = Math.floor(now / EVERY), r = dice(n % 100000 * 7919 + 13); r(); r(); if (r() > 0.72) return null; const t0 = n * EVERY + r() * 5000, a = (r() - 0.5) * 2.4, h = 0.6 + r() * 0.5, side = r() < 0.5 ? -1 : 1, len = 0.35 + r() * 0.35, dir = (y, p) => new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)); return { n, t0, ms: 650 + r() * 550, from: dir(a, h), to: dir(a + side * len, h - 0.18 - r() * 0.22) }; }
  function drawFall(now) {
    const f = nextFall = falling(now), k = f ? (now - f.t0) / f.ms : -1; S.fall.visible = k > 0 && k < 1.35; if (!S.fall.visible) return;
    const at = (u) => f.from.clone().lerp(f.to, clamp(u, 0, 1)).normalize().multiplyScalar(235), h = at(k), t = at(k - 0.38), n = h.clone().cross(t); if (n.lengthSq() < 1e-6) { S.fall.visible = false; return; } n.normalize().multiplyScalar(0.62); const p = S.fall.geometry.attributes.position;
    [h.clone().add(n), h.clone().sub(n), t.clone().addScaledVector(n, 0.1), t.clone().addScaledVector(n, -0.1)].forEach((v, i) => p.setXYZ(i, v.x, v.y, v.z)); p.needsUpdate = true; S.fall.material.opacity = k > 1 ? 1 - (k - 1) / 0.35 : 1;
  }

  // ───────── looking around: drag, or the arrow keys. A tap on a star shows its picture ─────────
  const ray = (x, y) => new THREE.Vector3(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0.5).unproject(S.camera).sub(S.camera.position).normalize();
  function tap(x, y) {
    const d = ray(x, y), now = app.now(), f = nextFall;
    if (f && now > f.t0 && now < f.t0 + f.ms + 1800 && f.n !== tap.last && d.angleTo(f.from.clone().lerp(f.to, clamp((now - f.t0) / f.ms, 0, 1)).normalize()) < 0.3) { tap.last = f.n; app.wish(); return; }
    let best = null, bd = 0.11; for (const s of SHAPES) for (const q of S.dirs.get(s.id)) { const a = d.angleTo(q); if (a < bd) { bd = a; best = s; } } if (best) find(best); else if (shownId) { shownId = null; card(); }
  }
  root.addEventListener('pointerdown', (e) => { if (e.target !== root) return; root.setPointerCapture(e.pointerId); glide = null; held = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }; vy = vp = 0; });
  root.addEventListener('pointermove', (e) => { if (held?.id !== e.pointerId) return; const k = S.camera.fov * Math.PI / 180 / innerHeight, dx = (e.clientX - held.x) * k / Math.max(0.35, Math.cos(pitch)), dy = (e.clientY - held.y) * k; yaw -= dx; pitch = clamp(pitch + dy, 0, 1.45); vy = -dx * 60 * 0.5 + vy * 0.5; vp = dy * 60 * 0.5 + vp * 0.5; held.x = e.clientX; held.y = e.clientY; held.m = performance.now(); });
  const drop = (e) => { if (held?.id !== e.pointerId) return; const h = held; held = null; if (performance.now() - (h.m || 0) > 90) vy = vp = 0; if (e.type === 'pointerup' && Math.hypot(e.clientX - h.x0, e.clientY - h.y0) < 9 && performance.now() - h.t < 600) tap(e.clientX, e.clientY); };
  root.addEventListener('pointerup', drop); root.addEventListener('pointercancel', drop);
  const keys = new Set(); addEventListener('keydown', (e) => { if (!on || e.target.closest?.('input, textarea')) return; if (e.key === 'Escape') { app.getUp(); return; } if (e.key.startsWith('Arrow')) { keys.add(e.key); glide = null; e.preventDefault(); e.stopPropagation(); } }, true); addEventListener('keyup', (e) => keys.delete(e.key)); addEventListener('blur', () => keys.clear());

  const api = {
    on: () => on,
    open() { if (on) return; if (!S) build(); on = true; at = 0; yaw = 0; pitch = 0.44; vy = vp = 0; glide = null; lit = null; shownId = null; seatPeople(); card(); root.classList.remove('hidden', 'in'); void root.offsetWidth; root.classList.add('in'); document.body.classList.add('in-stars'); document.activeElement?.blur?.(); },
    close() { if (!on) return; on = false; held = null; keys.clear(); root.classList.add('hidden'); document.body.classList.remove('in-stars'); for (const c of crew.values()) { S.scene.remove(c.root); dispose(c.root); } crew.clear(); },
    frame(dt, t) {
      at += dt; if ((frameN = (frameN + 1) % 12) === 0) seatPeople(); const m = app.me(), [mx, mz] = toLocal(app.deck, m.x, m.z), cam = S.camera, asp = innerWidth / innerHeight;
      if (glide) { const k = 1 - Math.exp(-dt * 2.6), a = wrap(glide.yaw - yaw); yaw += a * k; pitch += (glide.pitch - pitch) * k; if (Math.abs(a) + Math.abs(glide.pitch - pitch) < 0.03) { const s = glide.then; glide = null; if (s) find(s); } }
      else if (!held) { yaw += vy * dt; pitch = clamp(pitch + vp * dt, 0, 1.45); const f = Math.exp(-dt * 4); vy *= f; vp *= f; }
      if (keys.size) { yaw += ((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)) * dt * 0.9; pitch = clamp(pitch + ((keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0)) * dt * 0.7, 0, 1.45); }
      const fov = asp < 0.8 ? 68 : asp < 1.4 ? 62 : 54, rise = app.reduced ? 0 : Math.max(0, 1 - at / 2.2), up = pitch - 0.3 * rise * rise; eye.set(mx * 0.8, 1.5, Math.max(mz, 0.15) + 3.9); cam.position.copy(eye);
      if (cam.aspect !== asp || cam.fov !== fov) { cam.aspect = asp; cam.fov = fov; cam.updateProjectionMatrix(); } cam.lookAt(eye.x + Math.sin(yaw) * Math.cos(up), eye.y + Math.sin(up), eye.z - Math.cos(yaw) * Math.cos(up)); cam.updateMatrixWorld();
      S.sm.uniforms.t.value = t; S.sm.uniforms.px.value = app.renderer.getPixelRatio() * clamp(Math.min(innerWidth, innerHeight) / 420, 1, 1.5); litT += dt;
      for (const s of SHAPES) { const q = S.lines.get(s.id), full = lit === s ? 0.85 : known.has(s.id) ? 0.2 : 0; q.material.opacity += (full - q.material.opacity) * Math.min(1, dt * 4); q.visible = q.material.opacity > 0.01; q.geometry.setDrawRange(0, lit === s ? Math.min(s.lines.length, 1 + Math.floor(litT / 0.16)) * 6 : Infinity); }
      if (lit && !shownId && litT > 1.5) lit = null;
      // the northern lights come up slowly once you sit, and leave some room around the picture you are looking at
      if (lit) calm.dir = S.mid.get(lit.id); calm.k += ((lit ? 0.7 : 0) - calm.k) * Math.min(1, dt * 1.6); const glow = S.aurora.update(app.now(), ease((at - 0.6) / 5), calm); S.air.color.copy(NIGHT).lerp(GREEN_AIR, glow * 0.5); S.aurora.draw(app.renderer, cam);
      for (const c of crew.values()) { c.body.position.y = c.sitY + (app.reduced ? 0 : Math.sin(t * 2 + c.wob) * 0.006); c.head.rotation.y = Math.sin(t * 0.23 + c.wob) * 0.22; }
      drawFall(app.now()); return S;
    },
    // where somebody's head is on the screen, for name tags and speech bubbles. null = not up here with us, or out of view
    spot(slot) { const c = crew.get(slot); if (!c) return null; const p = new THREE.Vector3(c.x, 2.12, c.z).project(S.camera); return p.z > 1 || Math.abs(p.x) > 1.05 || p.y < -1.1 ? null : [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; },
    test: { look: (y, p) => { yaw = y; pitch = p; vy = vp = 0; at = 9; }, find: (id) => find(SHAPES.find(s => s.id === id)), show: (id) => lookAt(SHAPES.find(s => s.id === id)), fall: () => nextFall, tap, known },
  };
  let frameN = 0;
  return api;
}
