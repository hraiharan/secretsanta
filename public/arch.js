// The building parts of the common room and the tower, in the language of the house: black steel, glass, planks, stone and warm light.
// Every function puts parts into a batch (kit3d.js). Unless it says otherwise, a part stands on y = 0, is centred on x = 0 and looks
// towards +z, so it can go anywhere with b.at(x, y, z, turn, () => part(b, …)).
import * as THREE from 'three';
import { addSkin, hasSkin } from './kit3d.js?v=26';

const Q = Math.PI / 2, TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k, sat = (v) => Math.max(0, Math.min(1, v));
export const STEEL = '#1c1d21', STEEL2 = '#303238', BRASS = '#d8a04a', CEDAR = '#b2723e', OAK = '#d6ae80', WALNUT = '#6f4329', EBONY = '#33241c', SNOW = '#f7fbff', CREAM = '#fff3df', WARM = '#ffdca4';
export const tone = (hex, k) => { const c = new THREE.Color(hex); if (k <= 1) c.multiplyScalar(k); else { c.multiplyScalar(1 + (k - 1) * 1.5).lerp(new THREE.Color('#ffffff'), (k - 1) * 0.12); c.r = sat(c.r); c.g = sat(c.g); c.b = sat(c.b); } return '#' + c.getHexString(); };   // darker (< 1) or lighter (1 … 2)
export const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
if (!hasSkin('glass')) addSkin('glass', new THREE.MeshStandardMaterial({ color: '#c3d8e2', vertexColors: true, transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.15, depthWrite: false }), { tile: 0 });

// ───────── light painted into a wall ─────────
// Gives back a function (x, y) → how bright. Dark along the floor and in the corners, and lit from above: led = a strip of light along
// the top (how strong), lamps = [[x, y, strength]] small lamps that throw a cone of light down the wall.
export function lit({ x0, x1, h, base = 0.9, led = 0, lamps = [], left = true, right = true }) {
  return (x, y) => {
    let k = base * (0.66 + 0.34 * sat(y / 0.5)); if (left) k *= 0.72 + 0.28 * sat((x - x0) / 0.8); if (right) k *= 0.72 + 0.28 * sat((x1 - x) / 0.8);
    if (led) k += led * Math.exp(-(h - y) / 0.42) + led * 0.25 * sat(y / h);
    for (const [lx, ly, s = 0.7] of lamps) { const d = ly - y; if (d < -0.12) continue; const w = 0.16 + Math.max(0, d) * 0.42, q = (x - lx) / w; k += s * Math.exp(-q * q) * Math.exp(-Math.max(0, d) / 1.5) * sat((d + 0.12) / 0.2); }
    return k;
  };
}
// A wall from x0 to x1 with real openings: holes = [[x0, x1, y0, y1]]. The wall is `th` thick, so you look into every opening.
export function wall(b, x0, x1, h, c, { m = 'solid', holes = [], th = 0.24, light = () => 1, step = 0.32, y0 = 0, rim = null, turn = false } = {}) {
  const piece = (a, e, lo, hi) => { const w = e - a, t = hi - lo; if (w < 0.01 || t < 0.01) return; b.pane(w, t, c, (a + e) / 2, (lo + hi) / 2, 0, { m, turn, uv: m === 'solid' ? undefined : [((a + e) / 2) % 1, ((lo + hi) / 2) % 1], nx: Math.max(1, Math.round(w / step)), ny: Math.max(1, Math.round(t / step)), lx: 1, shadeAt: light }); };
  const cuts = [...new Set([x0, x1, ...holes.flatMap(q => [q[0], q[1]])])].filter(v => v >= x0 && v <= x1).sort((p, q) => p - q);
  for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i], e = cuts[i + 1], mid = (a + e) / 2, q = holes.find(o => mid > o[0] && mid < o[1]); if (!q) piece(a, e, y0, h); else { piece(a, e, y0, q[2]); piece(a, e, q[3], h); } }
  const rc = rim || tone(c, 0.8); for (const [a, e, lo, hi] of holes) { b.box(e - a, 0.02, th, rc, (a + e) / 2, lo, -th / 2); b.box(e - a, 0.02, th, rc, (a + e) / 2, hi, -th / 2); for (const x of [a, e]) b.box(0.02, hi - lo, th, rc, x, (lo + hi) / 2, -th / 2); }
}
export const VIEW = [16, 6];                                               // the picture outside the windows is this big, in metres: neighbouring windows show neighbouring parts of it
// A steel window for an opening, set deep into the wall. view = the name of the picture outside (see the tower), snowy = snow on the sill
export function steelWindow(b, x0, x1, y0, y1, { cols = 3, rows = 2, th = 0.24, c = STEEL, view = '', uv = [0, 0], sill = null, snowy = true, low = 0 } = {}) {
  const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, z = -th + 0.05; if (view) b.pane(w, h, '#ffffff', cx, cy, -th - 0.02, { m: view, uv: [cx / VIEW[0] + uv[0], cy / VIEW[1] + uv[1]] });
  for (const x of [x0 + 0.035, x1 - 0.035]) b.box(0.07, h, 0.11, c, x, cy, z); for (const y of [y0 + 0.035, y1 - 0.035]) b.box(w, 0.07, 0.11, c, cx, y, z);
  for (let i = 1; i < cols; i++) b.box(0.042, h, 0.08, c, x0 + w * i / cols, cy, z); const ys = low ? [y0 + low] : Array.from({ length: rows - 1 }, (_, i) => y0 + h * (i + 1) / rows); for (const y of ys) b.box(w, 0.042, 0.08, c, cx, y, z);
  if (sill) { b.box(w + 0.16, 0.06, th + 0.14, sill, cx, y0 - 0.02, -th / 2 + 0.08, { m: 'grain' }); }
  if (snowy) { const r = dice(31 + Math.round(w * 100)); for (let i = 0; i < w / 0.28; i++) b.sph(0.13, SNOW, x0 + 0.12 + i * 0.28, y0 + 0.06, -th - 0.0, { s: [1.2, 0.35 + r() * 0.4, 0.3], seg: 8, only: 'snow' }); }
}
// the cut edge on top of a wall, a line of light under it, and a skirting board
export function wallEdges(b, x0, x1, h, { th = 0.24, led = '', skirt = STEEL, cap = STEEL, inner = 0 } = {}) {
  const w = x1 - x0, cx = (x0 + x1) / 2; b.box(w, 0.1, th + 0.1, cap, cx, h + 0.05, -th / 2 + 0.03); b.box(w, 0.03, 0.05, tone(cap, 1.25), cx, h + 0.09, 0.075); if (led) b.box(w - 0.1, 0.022, 0.022, led, cx, h - 0.03, 0.045, { m: 'glow' }); if (skirt) b.box(w, 0.12, 0.03, skirt, cx, 0.06, 0.015);
  if (inner) b.box(w, inner, 0.02, cap, cx, h - inner / 2, 0.01);
}
export const column = (b, x, z, h, s = 0.16) => { b.box(s, h, s * 0.28, STEEL, x, h / 2, z - s * 0.36); b.box(s, h, s * 0.28, STEEL, x, h / 2, z + s * 0.36); b.box(s * 0.24, h, s * 0.6, STEEL2, x, h / 2, z); b.box(s * 1.8, 0.03, s * 1.8, STEEL2, x, 0.015, z); };   // an I-beam standing on its foot
// a rail along the top of a wall with little lamps turned towards it; use the same places for the light in lit()
export function trackLights(b, x0, x1, y, z, list, c = STEEL) {
  b.box(x1 - x0, 0.045, 0.05, c, (x0 + x1) / 2, y, z); for (const x of list) { b.cyl(0.012, 0.012, 0.09, c, x, y - 0.06, z, { seg: 6 }); b.at(x, y - 0.13, z, 0, () => { b.cyl(0.05, 0.042, 0.17, c, 0, 0, 0, { rx: 0.75, seg: 12 }); b.cyl(0.04, 0.04, 0.012, '#fff2d2', 0, -0.066, -0.062, { rx: 0.75, seg: 12, m: 'glow' }); }); }
}
export const pictureLight = (b, x, y, c = BRASS) => { b.rod([x, y, 0.0], [x, y + 0.08, 0.2], 0.012, c, { m: 'metal', seg: 6 }); b.cyl(0.032, 0.032, 0.34, c, x, y + 0.08, 0.21, { rz: Q, m: 'metal', seg: 10 }); b.box(0.3, 0.012, 0.03, '#ffedc0', x, y + 0.05, 0.2, { m: 'glow' }); };
// panelling: a frame of wood with flat fields in it and a moulding round every field
export function panelling(b, x0, x1, y0, y1, c, { n = 0, m = 'grain', gold = '', depth = 0.035 } = {}) {
  const w = x1 - x0, h = y1 - y0, k = n || Math.max(1, Math.round(w / 0.95)), p = w / k, cy = (y0 + y1) / 2, d = tone(c, 0.6), l = tone(c, 0.88); b.box(w, h, 0.02, d, (x0 + x1) / 2, cy, 0.01, { m });
  for (const y of [y0 + 0.055, y1 - 0.055]) b.box(w, 0.11, depth, c, (x0 + x1) / 2, y, depth / 2, { m }); for (let i = 0; i <= k; i++) b.box(0.11, h - 0.2, depth, c, Math.min(x1 - 0.055, Math.max(x0 + 0.055, x0 + i * p)), cy, depth / 2, { m });
  for (let i = 0; i < k; i++) { const cx = x0 + (i + 0.5) * p, iw = p - 0.13, ih = h - 0.24; b.rbox(iw - 0.12, ih - 0.12, 0.03, 0.012, l, cx, cy, 0.018, { m }); if (gold) for (const s of [-1, 1]) { b.box(iw - 0.06, 0.012, 0.012, gold, cx, cy + s * (ih / 2 - 0.03), 0.03, { m: 'metal' }); b.box(0.012, ih - 0.06, 0.012, gold, cx + s * (iw / 2 - 0.03), cy, 0.03, { m: 'metal' }); } }
}
// shelves on two steel ladders with a line of light under every board. fill(i, y, w) puts things on board number i
export function shelving(b, w, h, n, { d = 0.36, c = OAK, led = WARM, back = '', frame = STEEL, foot = 0.12, fill = null } = {}) {
  if (back) b.pane(w, h, back, 0, h / 2, 0.012, { m: 'grain', nx: 8, ny: n * 6, shadeAt: (x, y) => { const p = (h - foot) / n, q = ((y - foot) % p + p) % p / p; return 0.5 + 0.8 * q * q; } });
  for (const s of [-1, 1]) for (const z of [0.03, d - 0.03]) b.box(0.035, h, 0.035, frame, s * (w / 2 - 0.02), h / 2, z); for (let i = 0; i <= n; i++) { const y = foot + i * (h - foot) / n; b.box(w - 0.02, 0.045, d, c, 0, y, d / 2, { m: 'grain' }); if (led && i) b.box(w - 0.12, 0.014, 0.02, led, 0, y - 0.032, 0.05, { m: 'glow' }); if (fill && i < n) fill(i, y + 0.0225, w - 0.1, (h - foot) / n - 0.06); }
}
// a row of books; they lean on each other now and then
export function books(b, x0, x1, y, z, cols, r, hi = 0.3) { let x = x0; while (x < x1 - 0.035) { const w = 0.032 + r() * 0.045, h = hi * (0.68 + r() * 0.32), c = cols[r() * cols.length | 0]; if (r() < 0.05) { x += 0.06 + r() * 0.1; continue; } b.box(w - 0.004, h, 0.17 + r() * 0.03, c, x + w / 2, y + h / 2, z, { rz: r() < 0.06 ? 0.14 : 0 }); if (r() < 0.4) b.box(w - 0.002, 0.012, 0.19, BRASS, x + w / 2, y + h * 0.8, z + 0.004); x += w; } }

// ───────── lamps ─────────
export function pendant(b, x, z, y, { top = 3.3, c = STEEL, inside = BRASS, r = 0.26, kind = 'dome' } = {}) {
  b.cyl(0.007, 0.007, top - y, '#141416', x, (top + y) / 2, z, { seg: 5 });
  if (kind === 'dome') { b.lathe([[r, -0.03], [r * 0.97, 0.0], [r * 0.84, 0.075], [r * 0.5, 0.15], [0.07, 0.19], [0.04, 0.25], [0, 0.26]], c, x, y, z, { m: 'satin', seg: 26 }); b.lathe([[0, 0.14], [r * 0.5, 0.115], [r * 0.86, 0.035], [r * 0.98, -0.028]], inside, x, y, z, { m: 'glow', seg: 22 }); b.tor(r, 0.008, BRASS, x, y - 0.03, z, { rx: Q, m: 'metal', seg: 26 }); b.sph(0.055, '#fff4d8', x, y + 0.0, z, { m: 'glow', seg: 10 }); }
  else if (kind === 'globe') { b.sph(r * 0.62, '#ffeccb', x, y, z, { m: 'glow', seg: 18 }); b.cyl(0.035, 0.05, 0.07, c, x, y + r * 0.62, z, { m: 'metal', seg: 12 }); }
  else { b.cyl(r * 0.34, r * 0.34, 0.34, c, x, y + 0.12, z, { m: 'satin', seg: 16 }); b.cyl(r * 0.29, r * 0.29, 0.01, '#fff0cc', x, y - 0.052, z, { m: 'glow', seg: 14 }); }
}
export function floorLamp(b, x, z, { c = STEEL, shade = '#f6e3c0', h = 1.65 } = {}) { b.cyl(0.16, 0.18, 0.03, c, x, 0.015, z, { m: 'metal', seg: 20 }); b.cyl(0.014, 0.014, h, c, x, h / 2, z, { m: 'metal', seg: 8 }); b.cyl(0.15, 0.22, 0.28, shade, x, h + 0.02, z, { m: 'glow', seg: 22 }); b.cyl(0.152, 0.152, 0.014, tone(c, 1.2), x, h + 0.16, z, { seg: 22 }); b.cyl(0.222, 0.222, 0.014, tone(c, 1.2), x, h - 0.12, z, { seg: 22 }); }
export const wallLamp = (b, x, y, c = BRASS) => { b.cyl(0.06, 0.06, 0.03, c, x, y, 0.015, { rx: Q, m: 'metal', seg: 16 }); b.rod([x, y, 0.03], [x, y + 0.03, 0.14], 0.014, c, { m: 'metal', seg: 6 }); b.sph(0.085, '#ffeccb', x, y + 0.1, 0.14, { m: 'glow', seg: 14 }); };

// ───────── furniture ─────────
export function sofa(b, w, c, { m = 'cloth', legs = WALNUT, d = 0.92, pillows = [], seats = Math.max(1, Math.round(w / 0.8)) } = {}) {
  const dk = tone(c, 0.82), a = 0.17, iw = w - a * 2, sw = iw / seats; b.rbox(w - 0.02, 0.17, d - 0.06, 0.04, dk, 0, 0.235, 0, { m }); b.rbox(w, 0.62, 0.2, 0.085, dk, 0, 0.55, -d / 2 + 0.1, { m, rx: -0.05 });
  for (let i = 0; i < seats; i++) { const x = -iw / 2 + (i + 0.5) * sw; b.rbox(sw - 0.02, 0.18, d - 0.26, 0.065, c, x, 0.4, 0.09, { m }); b.rbox(sw - 0.03, 0.4, 0.2, 0.09, c, x, 0.68, -d / 2 + 0.25, { m, rx: -0.17 }); }
  for (const s of [-1, 1]) { b.rbox(a, 0.46, d, 0.075, dk, s * (w / 2 - a / 2), 0.4, 0, { m }); for (const z of [-d / 2 + 0.1, d / 2 - 0.1]) b.cyl(0.028, 0.016, 0.15, legs, s * (w / 2 - 0.12), 0.075, z, { seg: 8 }); }
  pillows.forEach(([x, col, t = 0.2]) => b.rbox(0.4, 0.4, 0.14, 0.065, col, x, 0.66, -d / 2 + 0.43, { m, rx: -0.28, rz: t }));
}
export function armchair(b, c, { m = 'satin', legs = WALNUT, wing = false } = {}) {
  const dk = tone(c, 0.82); b.rbox(0.74, 0.16, 0.66, 0.05, dk, 0, 0.27, 0, { m }); b.rbox(0.56, 0.17, 0.58, 0.07, c, 0, 0.41, 0.05, { m }); b.rbox(0.62, wing ? 0.82 : 0.56, 0.17, 0.08, c, 0, wing ? 0.78 : 0.64, -0.28, { m, rx: -0.16 });
  for (const s of [-1, 1]) { b.rbox(0.13, 0.36, 0.62, 0.06, dk, s * 0.345, 0.45, 0.02, { m }); if (wing) b.rbox(0.09, 0.44, 0.28, 0.045, dk, s * 0.32, 0.92, -0.2, { m }); for (const z of [-0.24, 0.26]) b.cyl(0.024, 0.014, 0.2, legs, s * 0.3, 0.1, z, { seg: 8 }); }
  if (m === 'satin') for (const x of [-0.17, 0, 0.17]) for (const y of [0.6, 0.76]) b.sph(0.014, dk, x, y + (wing ? 0.06 : 0), -0.18 - (y - 0.6) * 0.16, { seg: 6 });
}
export function sideTable(b, x, z, { r = 0.24, h = 0.46, top = OAK, leg = STEEL } = {}) { b.cyl(r, r, 0.03, top, x, h, z, { m: 'grain', seg: 26 }); b.cyl(0.016, 0.016, h, leg, x, h / 2, z, { seg: 8 }); b.cyl(r * 0.62, r * 0.68, 0.018, leg, x, 0.009, z, { seg: 22 }); }
export const pouf = (b, x, z, c, { r = 0.32, h = 0.4 } = {}) => { b.lathe([[r * 0.8, 0], [r * 0.94, 0.05], [r, h * 0.55], [r * 0.94, h - 0.06], [r * 0.7, h - 0.005], [0, h]], c, x, 0, z, { m: 'cloth', seg: 26 }); b.tor(r * 0.985, 0.014, tone(c, 0.7), x, h * 0.55, z, { rx: Q, seg: 26 }); b.sph(0.035, tone(c, 0.7), x, h, z, { s: [1, 0.35, 1], seg: 8 }); };
export function crate(b, x, z, s, ry = 0, y = 0, c = OAK) { b.at(x, y, z, ry, () => { b.box(s * 0.96, s * 0.96, s * 0.96, tone(c, 0.62), 0, s / 2, 0, { m: 'grain' }); for (const [px, py] of [[0, 0.1], [0, 0.37], [0, 0.63], [0, 0.9]]) { b.box(s, s * 0.2, 0.025, c, px, s * py, s * 0.488, { m: 'grain' }); b.box(0.025, s * 0.2, s, c, s * 0.488, s * py, 0, { m: 'grain' }); } for (const k of [-1, 1]) { b.box(s * 0.12, s, 0.03, tone(c, 0.86), k * s * 0.44, s / 2, s * 0.505, { m: 'grain' }); b.box(0.03, s, s * 0.12, tone(c, 0.86), s * 0.505, s / 2, k * s * 0.44, { m: 'grain' }); } b.box(s, 0.025, s, c, 0, s * 0.99, 0, { m: 'grain' }); }); }

// ───────── green things ─────────
const LEAF = ['#4c7f45', '#3b6d3d', '#5f9350', '#335f38'];
const pot = (b, r, h, c, m = 'satin') => { b.lathe([[r * 0.7, 0], [r * 0.98, h * 0.9], [r, h], [r * 0.9, h], [r * 0.86, h * 0.86], [0, h * 0.86]], c, 0, 0, 0, { m, seg: 24 }); b.cyl(r * 0.87, r * 0.87, 0.012, '#3b2a20', 0, h * 0.87, 0, { seg: 18 }); };
export function plant(b, x, z, s = 1, { kind = 'fig', c = '#e6ded0', seed = 5, y = 0 } = {}) {
  const r = dice(seed * 7919 + 13); b.at(x, y, z, r() * TAU, () => {
    if (kind === 'fig') { pot(b, 0.24, 0.4, c); const top = [0.05, 1.05, 0.03]; b.rod([0, 0.34, 0], top, 0.024, '#6b513a', { seg: 7, r2: 0.03 }); for (let k = 0; k < 3; k++) { const a = k * 2.1 + r(), e = [Math.cos(a) * 0.26, 1.35 + r() * 0.3, Math.sin(a) * 0.26]; b.rod([0.03, 0.8 + k * 0.08, 0.02], e, 0.014, '#6b513a', { seg: 5 }); }
      for (let i = 0; i < 30; i++) { const a = i * 2.4, t = i / 30, d = 0.1 + Math.sin(t * Math.PI) * 0.27 + r() * 0.05, h = 0.78 + t * 0.92; b.sph(0.15, LEAF[i % 4], Math.cos(a) * d, h, Math.sin(a) * d, { s: [1.05, 0.12, 0.62], ry: -a, rz: 0.25 + r() * 0.5, seg: 8 }); } }
    else if (kind === 'fern') { pot(b, 0.2, 0.26, c); for (let i = 0; i < 20; i++) { const a = i * 2.4 + r() * 0.3, l = 0.26 + r() * 0.2, e = 0.34 + r() * 0.16; for (let j = 1; j <= 4; j++) { const k = j / 4; b.sph(0.075, LEAF[(i + j) % 4], Math.cos(a) * l * k, 0.26 + Math.sin(k * 2.3) * e * 0.72, Math.sin(a) * l * k, { s: [1.15, 0.16, 0.5 * (1.15 - k * 0.6)], ry: -a, rz: 0.9 - k * 1.7, seg: 6 }); } } }
    else if (kind === 'snake') { pot(b, 0.17, 0.3, c); for (let i = 0; i < 11; i++) { const a = i * 2.4, d = 0.03 + (i % 4) * 0.024, h = 0.45 + r() * 0.35; b.cone(0.05, h, i % 2 ? '#47703f' : '#6f8f55', Math.cos(a) * d, 0.26 + h / 2, Math.sin(a) * d, { s: [1, 1, 0.28], ry: a, rz: Math.cos(a) * -0.14, seg: 6 }); } }
    else { pot(b, 0.26, 0.42, c); for (let i = 0; i < 13; i++) { const a = i * 2.4, l = 0.36 + r() * 0.22, h = 0.75 + r() * 0.5; b.rod([0, 0.36, 0], [Math.cos(a) * l, h, Math.sin(a) * l], 0.011, '#4b7844', { seg: 5 }); b.sph(0.19, LEAF[i % 4], Math.cos(a) * (l + 0.08), h + 0.02, Math.sin(a) * (l + 0.08), { s: [1.05, 0.1, 0.8], ry: -a, rz: -0.35, seg: 8 }); } }     // monstera
  }, s);
}
// a trough of black steel with a clipped hedge or little pines and snow lying on top
export function planter(b, w, d = 0.44, h = 0.46, { kind = 'hedge', c = STEEL2, snow = 1, seed = 3, snowM = 'solid' } = {}) {
  const r = dice(seed * 104729 + 7); b.box(w, h, d, c, 0, h / 2, 0); for (const s of [-1, 1]) b.box(w + 0.02, 0.035, 0.035, tone(c, 1.18), 0, h - 0.01, s * (d / 2)); for (const s of [-1, 1]) b.box(0.035, 0.035, d + 0.02, tone(c, 1.18), s * w / 2, h - 0.01, 0); b.box(w - 0.05, 0.02, d - 0.05, '#4a3a2e', 0, h - 0.02, 0);
  if (kind === 'hedge') { const n = Math.max(2, Math.round(w / 0.2)); for (let i = 0; i < n; i++) { const x = -w / 2 + 0.12 + i * (w - 0.24) / (n - 1), q = 0.17 + r() * 0.05; b.sph(q, LEAF[i % 4], x, h + 0.1 + r() * 0.05, (r() - 0.5) * 0.08, { s: [1, 0.95, 1.05], seg: 8 }); if (snow && r() < 0.8 * snow) b.sph(q * 0.78, SNOW, x + (r() - 0.5) * 0.05, h + 0.2 + q * 0.35, -0.03, { s: [1.1, 0.38, 1.05], seg: 8, m: snowM, only: 'snow' }); } }
  else if (kind === 'pines') { const n = Math.max(1, Math.round(w / 0.62)); for (let i = 0; i < n; i++) smallPine(b, (i + 0.5) * w / n - w / 2, h - 0.03, (r() - 0.5) * 0.06, 0.62 + r() * 0.3, snowM); }
  else { const n = Math.round(w * 26); for (let i = 0; i < n; i++) { const x = (r() - 0.5) * (w - 0.12), z = (r() - 0.5) * (d - 0.14), k = 0.28 + r() * 0.34, l = (r() - 0.5) * 0.3; b.rod([x, h - 0.02, z], [x + l, h + k, z + (r() - 0.5) * 0.2], 0.012, ['#c9a56a', '#b48f58', '#dabf8a'][i % 3], { r2: 0.002, seg: 4 }); } }   // winter grass
}
export function smallPine(b, x, y, z, s = 1, snowM = 'solid') { b.at(x, y, z, 0, () => { b.cyl(0.05, 0.06, 0.2, '#5a4636', 0, 0.1, 0, { seg: 7 }); for (let i = 0; i < 4; i++) { const R = 0.4 - i * 0.085, h = 0.42 - i * 0.03, y0 = 0.3 + i * 0.27; b.cone(R, h, ['#2f5d3a', '#356843', '#2b5535', '#3a704a'][i], 0, y0, 0, { seg: 11 }); b.cone(R * 0.66, h * 0.4, SNOW, 0, y0 + h * 0.315, 0, { seg: 11, m: snowM, only: 'snow' }); } }, s); }

// ───────── outside ─────────
// a glass balustrade with black posts from a to b (both [x, z]) on height y; snowM = the name of the snow material
export function glassRail(b, a, c, y = 0, { h = 0.95, snow = true, snowM = 'solid', step = 1.3 } = {}) {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(len / step)), ry = -Math.atan2(c[1] - a[1], c[0] - a[0]); b.at((a[0] + c[0]) / 2, y, (a[1] + c[1]) / 2, ry, () => {
    for (let i = 0; i <= n; i++) b.box(0.045, h, 0.045, STEEL, -len / 2 + i * len / n, h / 2, 0); b.box(len + 0.045, 0.04, 0.07, STEEL, 0, h, 0); b.box(len, 0.035, 0.035, STEEL, 0, 0.09, 0); b.box(len, h - 0.14, 0.014, '#ffffff', 0, h / 2 + 0.05, 0, { m: 'glass' }); if (snow) b.rbox(len + 0.05, 0.06, 0.11, 0.025, SNOW, 0, h + 0.045, 0, { m: snowM, only: 'snow' });
  });
}
// a flat roof on posts made of slats, with snow lying on it. w along x, d along z
export function pergola(b, w, d, h, { slats = Math.round(w / 0.22), c = STEEL, wood = CEDAR, snowM = 'solid', posts = [[-1, -1], [1, -1], [1, 1], [-1, 1]], snow = 0.6 } = {}) {
  for (const [i, j] of posts) b.box(0.09, h, 0.09, c, i * (w / 2 - 0.05), h / 2, j * (d / 2 - 0.05)); for (const s of [-1, 1]) { b.box(w, 0.16, 0.08, c, 0, h + 0.02, s * (d / 2 - 0.04)); b.box(0.08, 0.16, d, c, s * (w / 2 - 0.04), h + 0.02, 0); }
  const r = dice(99); for (let i = 0; i < slats; i++) { const x = -w / 2 + (i + 0.5) * w / slats; b.box(0.05, 0.13, d - 0.1, wood, x, h + 0.02, 0, { m: 'grain' }); if (snow && r() < snow) { const l = d * (0.35 + r() * 0.55); b.rbox(0.09, 0.05, l, 0.02, SNOW, x, h + 0.11, (r() - 0.5) * (d - l), { m: snowM, only: 'snow' }); } }
}
// a string of warm bulbs from a to c (both [x, y, z])
export function festoon(b, a, c, sag, n, col = '#ffdf9e') { let last = a; for (let i = 1; i <= n; i++) { const k = i / n, p = [mix(a[0], c[0], k), mix(a[1], c[1], k) - Math.sin(k * Math.PI) * sag, mix(a[2], c[2], k)]; b.rod(last, p, 0.008, '#17181b', { seg: 4 }); if (i < n) { b.cyl(0.018, 0.018, 0.035, '#17181b', p[0], p[1] - 0.03, p[2], { seg: 6 }); b.sph(0.045, Array.isArray(col) ? col[i % col.length] : col, p[0], p[1] - 0.075, p[2], { m: 'glow', s: [1, 1.25, 1], seg: 8 }); } last = p; } }

// ───────── wooden floors, painted: g = canvas, r = dice, c = colour as [r, g, b] ─────────
export const rgb = (c, v) => `rgb(${c[0] + v | 0},${c[1] + v * 0.86 | 0},${c[2] + v * 0.7 | 0})`;
// a strip of wood with some grain
export function strip(g, r, x, y, w, h, c, vary = 26) { const v = (r() - 0.5) * vary, up = h > w; g.fillStyle = rgb(c, v); g.fillRect(x, y, w, h); g.strokeStyle = rgb(c, v - 30); g.globalAlpha = 0.3; g.lineWidth = 0.8; const n = Math.max(2, (up ? w : h) / 5 | 0); for (let i = 0; i < n; i++) { const o = (i + 0.3 + r() * 0.5) / n, k = (r() - 0.5) * 3; g.beginPath(); if (up) { g.moveTo(x + w * o, y); g.quadraticCurveTo(x + w * o + k, y + h / 2, x + w * o, y + h); } else { g.moveTo(x, y + h * o); g.quadraticCurveTo(x + w / 2, y + h * o + k, x + w, y + h * o); } g.stroke(); } g.globalAlpha = 1; g.fillStyle = 'rgba(255,240,220,.10)'; g.fillRect(x, y, w, 1); g.fillStyle = 'rgba(20,8,2,.3)'; g.fillRect(x, y + h - 1, w, 1.4); g.fillRect(x + w - 1, y, 1.4, h); }
export function herringbone(g, r, W, w, c, n = 5, vary) { const h = w * n, k = Math.ceil(W / h) + 1; g.save(); g.translate(W / 2, W / 2); g.rotate(Math.PI / 4); for (let j = -Math.ceil(W / w); j < W / w; j++) for (let i = -k; i < k; i++) for (const q of [0, 1]) { const x = i * h + j * w, y = j * w - i * h; if (Math.abs(x) > W * 0.8 || Math.abs(y) > W * 0.8) continue; g.save(); g.translate(x, y); q ? strip(g, r, 0, 0, h, w, c, vary) : strip(g, r, -w, 0, w, h, c, vary); g.restore(); } g.restore(); }

// ───────── soft shadows painted on a floor ─────────
// g = canvas, X = metres → pixels. boxes = [x0, x1, z0, z1], rounds = [x, z, r]. (Drawn as the shadow of something far outside the picture, because Safari has no blur.)
export function softShadows(g, X, u, boxes, rounds, { a = 0.42, blur = 0.34, grow = 0.02 } = {}) {
  const FAR = 20000; g.save(); g.shadowOffsetX = FAR; g.fillStyle = '#000'; for (const [k, bl] of [[a, blur], [a * 0.7, blur * 0.3]]) { g.shadowColor = `rgba(24,12,8,${k})`; g.shadowBlur = bl * u; for (const [x0, x1, z0, z1] of boxes) g.fillRect(X(x0 - grow) - FAR, X(z0 - grow), (x1 - x0 + grow * 2) * u, (z1 - z0 + grow * 2) * u); for (const [x, z, r] of rounds) { g.beginPath(); g.arc(X(x) - FAR, X(z), (r + grow) * u, 0, 7); g.fill(); } } g.restore();
}
