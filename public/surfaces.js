// Real-looking surfaces for the common room and the tower: planks, brick, stone, concrete, tiles, cloth … Each one is painted once,
// in light neutral colours, the first time it is needed; the colour of a part is laid over it. So one plank picture does for cedar,
// oak and walnut. In a batch (kit3d.js) you use them by name: b.box(…, { m: 'plank' }), after skins('plank', …) has got them ready.
import * as THREE from 'three';
import { addSkin, hasSkin } from './kit3d.js?v=24';

const S = 512, TAU = Math.PI * 2;
const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const grey = (v, a = 1) => { const q = Math.max(0, Math.min(255, v)); return `rgba(${q | 0},${q * 0.975 | 0},${q * 0.94 | 0},${a})`; };
const around = (x, y, R, fn) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -R && x + dx < S + R && y + dy > -R && y + dy < S + R) fn(x + dx, y + dy); };   // draws a thing again on the other side, so the picture joins up with itself
const blob = (g, x, y, R, c0, c1) => around(x, y, R, (a, b) => { const q = g.createRadialGradient(a, b, 0, a, b, R); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(a - R, b - R, R * 2, R * 2); });
const speck = (g, r, n, list, s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = list[r() * list.length | 0]; g.fillRect(r() * S, r() * S, 0.6 + r() * s, 0.6 + r() * s); } };
// one board: long wavy lines of grain, now and then a knot
function board(g, r, x, w, y, h, v) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = grey(v); g.fillRect(x, y, w, h); const k = 1 + (r() * 2 | 0), ph = r() * TAU, amp = w * (0.02 + r() * 0.05);
  for (let i = 0, n = Math.round(w / 3.4); i < n; i++) { const u = x + (i + r()) * w / n, d = r(); g.strokeStyle = d < 0.72 ? grey(v - 34 - r() * 34, 0.28 + r() * 0.3) : grey(255, 0.28); g.lineWidth = 0.6 + r() * 1.5; g.beginPath(); for (let j = 0; j <= 16; j++) g.lineTo(u + Math.sin(j / 16 * TAU * k + ph + i * 0.05) * amp, y + h * j / 16); g.stroke(); }
  if (r() < 0.3) { const kx = x + w * (0.3 + r() * 0.4), ky = y + h * (0.2 + r() * 0.6), R = w * (0.06 + r() * 0.06); for (let i = 4; i; i--) { g.strokeStyle = grey(v - 60, 0.3); g.lineWidth = 1.2; g.beginPath(); g.ellipse(kx, ky, R * (0.5 + i * 0.3), R * (1 + i * 0.75), 0, 0, 7); g.stroke(); } g.fillStyle = grey(v - 90, 0.8); g.beginPath(); g.ellipse(kx, ky, R * 0.6, R, 0, 0, 7); g.fill(); }
  g.restore();
}
// a stone, brick or tile with a lit upper edge and a dark lower one
const bump = (g, x, y, w, h, c, k = 1, R = 2) => { g.fillStyle = c; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, R) : g.rect(x, y, w, h); g.fill(); g.fillStyle = `rgba(255,255,255,${0.2 * k})`; g.fillRect(x + 1, y, w - 2, Math.max(1.5, h * 0.09)); g.fillRect(x, y + 1, Math.max(1, h * 0.05), h - 2); g.fillStyle = `rgba(20,14,10,${0.26 * k})`; g.fillRect(x + 1, y + h - Math.max(1.5, h * 0.1), w - 2, Math.max(1.5, h * 0.1)); };

const PAINT = {
  // boards standing side by side with a groove between them
  plank: { tile: 1.6, rough: 0.62, draw(g, r) { const n = 8, w = S / n; for (let i = 0; i < n; i++) { const cuts = [0], off = r() * S; while (cuts[cuts.length - 1] < S - 330) cuts.push(cuts[cuts.length - 1] + 190 + r() * 130); cuts.push(S);
    for (let j = 0; j < cuts.length - 1; j++) { const h = cuts[j + 1] - cuts[j], y = (cuts[j] + off) % S, v = 204 + r() * 46, sd = 1 + (r() * 1e6 | 0); for (const dy of y + h > S ? [0, -S] : [0]) { board(g, dice(sd), i * w, w, y + dy, h, v); g.fillStyle = 'rgba(30,18,10,.45)'; g.fillRect(i * w, y + dy, w, 2); } }
    g.fillStyle = 'rgba(22,13,8,.62)'; g.fillRect(i * w, 0, 3.2, S); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(i * w + 3.2, 0, 1.6, S); } } },
  // one piece of wood, for furniture; the grain follows the longest side
  grain: { tile: 1.1, rough: 0.5, along: true, draw(g, r) { board(g, r, 0, S, 0, S, 232); g.globalAlpha = 0.5; for (let i = 0; i < 3; i++) blob(g, r() * S, r() * S, 120, 'rgba(110,80,55,.22)', 'rgba(110,80,55,0)'); g.globalAlpha = 1; } },
  // thin upright slats with dark felt behind them
  slat: { tile: 0.8, rough: 0.6, draw(g, r) { g.fillStyle = '#1b1512'; g.fillRect(0, 0, S, S); const n = 10, w = S / n; for (let i = 0; i < n; i++) { const x = i * w + w * 0.17, q = w * 0.66; board(g, r, x, q, 0, S, 222 + r() * 26); const k = g.createLinearGradient(x, 0, x + q, 0); k.addColorStop(0, 'rgba(255,255,255,.18)'); k.addColorStop(0.35, 'rgba(255,255,255,0)'); k.addColorStop(0.75, 'rgba(20,10,5,0)'); k.addColorStop(1, 'rgba(20,10,5,.5)'); g.fillStyle = k; g.fillRect(x, 0, q, S); } } },
  brick: { tile: 1.25, rough: 0.92, draw(g, r) { g.fillStyle = '#a7a29a'; g.fillRect(0, 0, S, S); speck(g, r, 1600, ['#8d8880', '#bdb8b0', '#979189'], 2); const R = 16, C = 5, h = S / R, w = S / C; for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const v = 196 + r() * 52, x = i * w + (j & 1 ? w / 2 : 0); for (const dx of x + w > S ? [0, -S] : [0]) bump(g, x + dx + 2.5, j * h + 2.5, w - 5, h - 5, grey(v), 1, 2.5); } speck(g, r, 2600, ['rgba(60,40,30,.22)', 'rgba(255,255,255,.25)'], 2.4); } },
  // flat stones of many sizes, laid dry
  stone: { tile: 1.7, rough: 0.95, draw(g, r) { g.fillStyle = '#4a4642'; g.fillRect(0, 0, S, S); const rows = [38, 62, 30, 50, 72, 34, 56, 44, 66, 60]; let y = 0; const sum = rows.reduce((a, c) => a + c, 0); for (const q of rows) { const h = q * S / sum, cuts = [0]; while (cuts[cuts.length - 1] < S - 150) cuts.push(cuts[cuts.length - 1] + 62 + r() * 110); cuts.push(S); const off = r() * S; for (let i = 0; i < cuts.length - 1; i++) { const v = 148 + r() * 88, w = cuts[i + 1] - cuts[i], x = (cuts[i] + off) % S, warm = r() * 14; for (const dx of x + w > S ? [0, -S] : [0]) { bump(g, x + dx + 2, y + 2, w - 4, h - 4, `rgb(${v + warm | 0},${v + warm * 0.4 | 0},${v - warm * 0.5 | 0})`, 1.25, 5); } } y += h; } speck(g, r, 5200, ['rgba(40,34,30,.2)', 'rgba(255,255,255,.18)', 'rgba(90,80,72,.2)'], 4); } },
  // cast in big panels: joints, the little holes of the formwork, faint clouds
  concrete: { tile: 2.4, rough: 0.88, draw(g, r) { g.fillStyle = grey(226); g.fillRect(0, 0, S, S); for (let i = 0; i < 46; i++) { const d = r() < 0.5; blob(g, r() * S, r() * S, 40 + r() * 110, d ? 'rgba(120,116,112,.16)' : 'rgba(255,255,255,.2)', d ? 'rgba(120,116,112,0)' : 'rgba(255,255,255,0)'); } speck(g, r, 1500, ['rgba(90,86,82,.25)', 'rgba(255,255,255,.35)'], 1.6); for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(70,66,62,.4)'; g.beginPath(); g.arc(r() * S, r() * S, 0.8 + r() * 1.5, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(60,56,52,.5)'; for (const y of [0, S / 2]) { g.fillRect(0, y, S, 2.2); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, y + 2.2, S, 1.2); g.fillStyle = 'rgba(60,56,52,.5)'; } g.fillRect(0, 0, 2.2, S); for (const x of [S * 0.2, S * 0.8]) for (const y of [S * 0.12, S * 0.38, S * 0.62, S * 0.88]) { g.fillStyle = 'rgba(70,64,60,.6)'; g.beginPath(); g.arc(x, y, 4.2, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x, y + 1.6, 3.6, 0.3, 2.8); g.fill(); } } },
  // glazed tiles, each a touch different
  tile: { tile: 0.9, rough: 0.2, draw(g, r) { g.fillStyle = '#b9b4aa'; g.fillRect(0, 0, S, S); const R = 9, C = 3, h = S / R, w = S / C; for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const x = i * w + (j & 1 ? w / 2 : 0), v = 208 + r() * 44, k = r(); for (const dx of x + w > S ? [0, -S] : [0]) { bump(g, x + dx + 2.5, j * h + 2.5, w - 5, h - 5, grey(v), 1.1, 4); const q = g.createLinearGradient(x + dx, 0, x + dx + w, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.2 + k * 0.5, 'rgba(255,255,255,.28)'); q.addColorStop(1, 'rgba(0,0,0,.08)'); g.fillStyle = q; g.fillRect(x + dx + 4, j * h + 6, w - 8, h - 13); } } } },
  cloth: { tile: 0.42, rough: 1, draw(g, r) { g.fillStyle = grey(222); g.fillRect(0, 0, S, S); const n = 48, w = S / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 200 + r() * 52, up = (i + j) & 1; g.fillStyle = grey(v); g.fillRect(i * w + (up ? w * 0.16 : 0), j * w + (up ? 0 : w * 0.16), up ? w * 0.7 : w, up ? w : w * 0.7); } speck(g, r, 1200, ['rgba(60,50,44,.18)', 'rgba(255,255,255,.3)'], 2); } },
  // wallpaper with a big old-fashioned flower pattern, tone on tone
  damask: { tile: 0.95, rough: 0.8, draw(g, r) { g.fillStyle = grey(204); g.fillRect(0, 0, S, S); const leaf = (x, y, a, l, w) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w, -l * 0.3, w * 0.8, -l * 0.8, 0, -l); g.bezierCurveTo(-w * 0.8, -l * 0.8, -w, -l * 0.3, 0, 0); g.fill(); g.restore(); };
    for (const [cx, cy] of [[S / 4, S / 4], [S * 0.75, S * 0.75]]) for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { const x = cx + dx, y = cy + dy; g.fillStyle = grey(252); for (const [a, l, w] of [[0, 104, 26], [0.62, 84, 19], [-0.62, 84, 19], [1.25, 72, 16], [-1.25, 72, 16], [2.1, 62, 14], [-2.1, 62, 14], [Math.PI, 92, 20]]) leaf(x, y, a, l, w); g.fillStyle = grey(204); for (const [a, l, w] of [[0, 66, 9], [0.62, 50, 6], [-0.62, 50, 6], [Math.PI, 54, 7]]) leaf(x, y - 12 * Math.cos(a), a, l, w); g.fillStyle = grey(252); g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); g.strokeStyle = grey(246); g.lineWidth = 5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y + 86); g.bezierCurveTo(x + s * 96, y + 72, x + s * 112, y - 20, x + s * 40, y - 104); g.stroke(); g.beginPath(); g.arc(x + s * 62, y + 40, 15, 0.4 * s, 4.4); g.stroke(); } } speck(g, r, 2600, ['rgba(60,50,60,.10)', 'rgba(255,255,255,.12)'], 2.4); } },
  marble: { tile: 2.2, rough: 0.16, draw(g, r) { g.fillStyle = grey(246); g.fillRect(0, 0, S, S); for (let i = 0; i < 20; i++) blob(g, r() * S, r() * S, 60 + r() * 100, 'rgba(150,150,160,.14)', 'rgba(150,150,160,0)'); for (let i = 0; i < 9; i++) { let x = r() * S, y = r() * S, a = 0.7 + r() * 0.6; const pts = []; for (let j = 0; j < 34; j++) { pts.push([x, y]); a += (r() - 0.5) * 0.7; x += Math.cos(a) * 14; y += Math.sin(a) * 14; } for (const [lw, al] of [[5, 0.06], [2.2, 0.13], [0.9, 0.36]]) for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { g.strokeStyle = `rgba(96,98,112,${al})`; g.lineWidth = lw * (0.7 + (i % 3) * 0.3); g.beginPath(); pts.forEach(([u, v]) => g.lineTo(u + dx, v + dy)); g.stroke(); } } } },
};

// How much brighter every picture has to be made so that a part really gets the colour you ask for (1 / its average brightness, measured once:
// reading a picture back on every start would be slow).
const GAIN = { plank: 1.516, grain: 1.403, slat: 2.2, brick: 1.622, stone: 2.2, concrete: 1.581, tile: 1.514, cloth: 1.396, damask: 1.66, marble: 1.3 };
// skins('plank', 'brick') paints these surfaces if nobody has asked for them before
export function skins(...names) {
  names.forEach((n) => {
    if (hasSkin(n)) return; const P = PAINT[n], cv = document.createElement('canvas'); cv.width = cv.height = S; P.draw(cv.getContext('2d'), dice(1000 + Object.keys(PAINT).indexOf(n) * 77));
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.userData.keep = true;
    const mt = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: P.rough, metalness: 0 }); mt.color.setScalar(GAIN[n]); addSkin(n, mt, { tile: P.tile, along: P.along });
  });
}
