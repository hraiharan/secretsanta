// The common room on the ground floor. There is nothing to win here: a fire with sofas round it, a bar with hot drinks, a piano,
// a notice board, a camera for group photos, and a cat. This file builds the furniture; lounge-ui.js has the panels you press on
// and house.js decides what happens when you walk up to something.
import * as THREE from 'three';
import { batch, label } from './kit3d.js?v=26';
import { drawTV } from './tv.js?v=26';
import { skins } from './surfaces.js?v=26';
import * as A from './arch.js?v=26';

const WOOD = '#9a6a45', DARK = '#5a3a26', BRASS = '#e0aa45', CREAM = '#fff6e0', SNOW = '#f7fbff', PINE = '#1f4d3f', Q = Math.PI / 2, TAU = Math.PI * 2;

// What the bar serves. cup and drink are colours, top is what floats on it.
export const DRINKS = [
  { id: 'cocoa', name: 'Hot cocoa', note: 'with marshmallows', cup: '#c8373b', drink: '#6b3f27', top: 'marsh', say: 'Extra marshmallows, please!' },
  { id: 'chai', name: 'Masala chai', note: 'ginger and cardamom', cup: '#2f7d4f', drink: '#c98a4e', top: 'spice', say: 'Chai makes everything better.' },
  { id: 'coffee', name: 'Filter coffee', note: 'strong, with foam', cup: '#f2b544', drink: '#8a5a34', top: 'foam', say: 'Now I am awake.' },
  { id: 'apple', name: 'Spiced apple', note: 'hot, with cinnamon', cup: '#8a5fc0', drink: '#d98a2a', top: 'stick', say: 'It smells like Christmas.' },
  { id: 'badam', name: 'Badam milk', note: 'almond and saffron', cup: '#3f8fb0', drink: '#f3dc9a', top: 'spice', say: 'So creamy!' },
  { id: 'mint', name: 'Peppermint tea', note: 'with a candy cane', cup: '#f4efe4', drink: '#a9bf5c', top: 'cane', say: 'Minty fresh.' },
];
// one mug; used on the bar, on the shelves and in people's hands
export function mug(b, x, y, z, cup, drink = null, top = '', s = 1, ry = 0) {
  b.at(x, y, z, ry, () => {
    b.cyl(0.052, 0.045, 0.1, cup, 0, 0.05, 0, { seg: 16 }); b.tor(0.03, 0.009, cup, 0.055, 0.05, 0, {});
    b.cyl(0.044, 0.044, 0.006, drink || '#3a2a20', 0, 0.099, 0, { seg: 16 });
    if (top === 'marsh') for (const [mx, mz] of [[0.014, 0.01], [-0.016, -0.006], [0.004, -0.02]]) b.box(0.017, 0.015, 0.017, '#fffaf2', mx, 0.107, mz, { ry: mx * 40 });
    if (top === 'foam') b.sph(0.04, '#f3e3cb', 0, 0.098, 0, { s: [1, 0.35, 1], seg: 12 });
    if (top === 'spice') for (const [mx, mz] of [[0.012, 0.014], [-0.014, 0.006], [0, -0.016]]) b.sph(0.006, '#8a4a1a', mx, 0.103, mz, { seg: 6 });
    if (top === 'stick') b.rod([-0.012, 0.06, 0], [0.034, 0.17, 0.01], 0.007, '#7a4322', { seg: 6 });
    if (top === 'cane') { b.rod([-0.01, 0.06, 0], [0.018, 0.165, 0], 0.007, '#fffaf6', { seg: 6 }); b.tor(0.018, 0.007, '#d94141', 0, 0.166, 0, { arc: Math.PI }); }
  }, s);
}

export function buildLounge({ hall, HALL, canvasTex, ob, obC, lite }) {
  const { x0: X0, x1: X1, z0: Z0, z1: Z1, floor: Y } = HALL, W = X0 + 0.2, N = Z0 + 0.2, CZ = (Z0 + Z1) / 2, CX = -15.1;
  let sd = 1225; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const parts = {}, moving = [], steam = [], wood = { m: 'grain' }, STEEL = A.STEEL; skins('grain', 'cloth', 'stone', 'tile');
  // everything belonging to one thing you can press is one mesh
  const part = (name, fn, cast = true) => { const b = batch(), g = new THREE.Group(); b.at(0, Y, 0, 0, () => fn(b)); b.done(g, { cast }); hall.add(g); return parts[name] = g; };
  const fx = (x, y, z, make, move, parent = hall) => { const g = new THREE.Group(), q = batch(); g.position.set(x, y, z); make(q); q.done(g, { cast: false }); parent.add(g); moving.push([g, move]); return g; };
  const flat = (tex, w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: '#d6d0c8', toneMapped: false })); m.position.set(x, y, z); m.rotation.y = ry; hall.add(m); return m; };
  const font = (f) => document.fonts?.load(f) || Promise.resolve();

  // ───────── the fire: a chimney of natural stone, a thick beam of oak with a garland, and a frame for the last group photo ─────────
  part('fire', (b) => b.at(W, 0, CZ, Q, () => {
    const S = { m: 'stone' }, ST = '#a8a19a'; b.box(3.2, 0.08, 1.2, '#2f3035', 0, 0.04, 0.6); b.box(3.24, 0.03, 1.23, '#45464d', 0, 0.09, 0.61, { m: 'satin' }); b.box(1.54, 1.36, 0.06, '#170d0a', 0, 0.75, 0.05); b.box(1.5, 0.05, 0.6, '#2a1a14', 0, 0.12, 0.34);
    for (const s of [-1, 1]) { b.box(0.06, 1.34, 0.6, '#2a1a14', s * 0.76, 0.76, 0.34); b.box(0.62, 1.32, 0.72, ST, s * 1.09, 0.77, 0.36, S); b.box(0.05, 1.3, 0.06, STEEL, s * 0.775, 0.76, 0.73); } b.box(2.8, 0.42, 0.74, ST, 0, 1.62, 0.37, S); b.box(1.6, 0.06, 0.08, STEEL, 0, 1.42, 0.74);
    b.box(2.36, 1.2, 0.54, ST, 0, 2.5, 0.27, S); b.box(2.42, 0.06, 0.6, STEEL, 0, 3.11, 0.29); b.rbox(3.3, 0.16, 0.94, 0.025, '#8a5a38', 0, 1.88, 0.45, wood); b.box(3.0, 0.016, 0.02, A.WARM, 0, 1.8, 0.86, { m: 'glow' });
    b.rod([-0.46, 0.2, 0.42], [0.44, 0.24, 0.36], 0.075, '#4a2e1e'); b.rod([-0.4, 0.2, 0.24], [0.46, 0.2, 0.28], 0.07, '#3b2417'); b.rod([-0.3, 0.33, 0.34], [0.34, 0.36, 0.4], 0.065, '#5a3a26'); for (const s of [-1, 1]) { b.sph(0.076, '#c98d5a', s * 0.46, s > 0 ? 0.24 : 0.2, s > 0 ? 0.36 : 0.42, { s: [0.25, 1, 1], seg: 10 }); b.box(0.04, 0.3, 0.04, '#2a2c30', s * 0.55, 0.22, 0.62); b.sph(0.035, BRASS, s * 0.55, 0.39, 0.62, { m: 'metal', seg: 10 }); }
    b.box(0.9, 0.02, 0.4, '#ff7a26', 0, 0.15, 0.33, { m: 'glow' });
    // the garland: leaves, berries and little lights along the mantelpiece
    b.only('santa', () => { for (let i = 0; i <= 30; i++) { const x = -1.6 + i * 3.2 / 30, y = 1.9 - Math.abs(Math.sin(i / 30 * Math.PI * 3)) * 0.17; b.sph(0.085, ['#2f6d43', '#3c8150', '#275c39'][i % 3], x, y, 0.94, { s: [1.1, 0.8, 0.7], seg: 8 }); if (i % 3 === 1) b.sph(0.032, '#d33a35', x, y + 0.01, 1.01, { seg: 8 }); if (i % 3 === 0) b.sph(0.024, '#ffe2a0', x, y - 0.03, 1.01, { m: 'glow', seg: 6 }); } });
    for (const [x, h] of [[-1.38, 0.3], [-1.24, 0.2], [1.3, 0.26]]) { b.cyl(0.04, 0.04, h, CREAM, x, 1.96 + h / 2, 0.55, { seg: 10 }); b.sph(0.03, '#ffd98a', x, 1.99 + h, 0.55, { m: 'glow', s: [0.7, 1.5, 0.7], seg: 8 }); }
    b.at(1.08, 1.96, 0.55, -0.2, () => { b.rbox(0.24, 0.28, 0.12, 0.05, '#7b4b2c', 0, 0.14, 0); b.cyl(0.09, 0.09, 0.02, CREAM, 0, 0.16, 0.06, { rx: Q }); b.box(0.012, 0.06, 0.01, '#23243a', 0, 0.185, 0.075); b.box(0.05, 0.012, 0.01, '#23243a', 0.02, 0.16, 0.075); });
    b.box(1.64, 1.02, 0.05, STEEL, 0, 2.52, 0.57); b.box(1.56, 0.94, 0.055, BRASS, 0, 2.52, 0.58, { m: 'metal' }); b.box(1.5, 0.88, 0.055, CREAM, 0, 2.52, 0.6);
  }));
  ob(0, X0, W + 1.2, CZ - 1.6, CZ + 1.6);
  const flames = [[0, 0.3, 0.2, 0.62, '#ff7a1f'], [-0.24, 0.36, 0.14, 0.42, '#ff9a2e'], [0.25, 0.34, 0.15, 0.46, '#ff8a24'], [0.02, 0.4, 0.12, 0.4, '#ffc24a'], [-0.1, 0.42, 0.07, 0.24, '#fff0b0']];
  flames.forEach(([lx, lz, R, h, c], i) => fx(W + lz, Y + 0.26, CZ - lx, (q) => q.cone(R, h, c, 0, h / 2, 0, { m: 'glow', seg: 9 }), (g, t) => { const k = Math.sin(t * (6.1 + i * 1.7) + i * 2) * 0.17 + Math.sin(t * 12.7 + i * 5) * 0.1; g.scale.set(1 - k * 0.4, 0.95 + k, 1 - k * 0.4); g.rotation.y = t * (0.6 + i * 0.2); g.position.z = CZ - lx + Math.sin(t * 3 + i) * 0.015; }));
  for (let i = 0; i < 5; i++) fx(0, 0, 0, (q) => q.sph(0.014, '#ffd27a', 0, 0, 0, { m: 'glow', seg: 5 }), (g, t) => { const k = (t * (0.35 + i * 0.05) + i * 0.21) % 1; g.position.set(W + 0.36 + Math.sin(t * 2 + i) * 0.06, Y + 0.5 + k * 0.85, CZ + Math.sin(i * 2.4 + t) * 0.26); g.scale.setScalar(1 - k); });
  const glowTex = canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,170,80,1)'); q.addColorStop(0.4, 'rgba(255,130,50,.45)'); q.addColorStop(1, 'rgba(255,110,40,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
  const glowM = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), glow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.4), glowM); glow.rotation.x = -Q; glow.position.set(W + 1.9, Y + 0.11, CZ); glow.renderOrder = 2; hall.add(glow);
  // the frame: a painted snowy cottage, until somebody takes a photo
  const photoTex = canvasTex(720, 420, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#27356e'); s.addColorStop(1, '#8f7fb0'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { g.globalAlpha = 0.4 + r() * 0.6; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 2.4, 0, 7); g.fill(); } g.globalAlpha = 1; g.fillStyle = '#ffedb8'; g.beginPath(); g.arc(590, 84, 34, 0, 7); g.fill();
    g.fillStyle = '#dfe8f6'; g.beginPath(); g.moveTo(0, 330); g.quadraticCurveTo(200, 250, 420, 310); g.quadraticCurveTo(590, 345, w, 280); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.fillStyle = '#20483a'; for (const [x, y, k] of [[90, 330, 1], [160, 344, 0.7], [610, 330, 1.1], [540, 345, 0.7]]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - (46 - i * 11) * k, y - i * 36 * k); g.lineTo(x, y - (70 + i * 34) * k); g.lineTo(x + (46 - i * 11) * k, y - i * 36 * k); g.fill(); }
    g.fillStyle = '#8a3f2f'; g.fillRect(290, 240, 150, 100); g.fillStyle = '#ffd98a'; g.fillRect(312, 268, 32, 32); g.fillRect(386, 268, 32, 32); g.fillStyle = '#4a2418'; g.fillRect(350, 282, 28, 58); g.fillStyle = '#fbfdff'; g.beginPath(); g.moveTo(268, 246); g.lineTo(365, 168); g.lineTo(462, 246); g.fill();
  });
  flat(photoTex, 1.42, 0.82, W + 0.632, Y + 2.52, CZ, Q);
  const hang = (cv) => { const g = photoTex.image.getContext('2d'), w = 720, h = 420, k = Math.max(w / cv.width, h / cv.height), sw = w / k, sh = h / k; g.drawImage(cv, (cv.width - sw) / 2, (cv.height - sh) / 2, sw, sh, 0, 0, w, h); photoTex.needsUpdate = true; };

  // ───────── the rug and the seats round it: ten places, all facing each other ─────────
  const rugTex = canvasTex(1024, 1024, (g, S) => {
    const c = S / 2, ring = (R, col) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, R, 0, 7); g.fill(); }; g.clearRect(0, 0, S, S);
    for (let i = 0; i < 150; i++) { const a = i * TAU / 150; g.strokeStyle = '#f3ead6'; g.lineWidth = 7; g.beginPath(); g.moveTo(c + Math.cos(a) * 470, c + Math.sin(a) * 470); g.lineTo(c + Math.cos(a + 0.012) * 506, c + Math.sin(a + 0.012) * 506); g.stroke(); }
    ring(482, '#a8343a'); ring(452, '#f3ead6'); ring(438, '#a8343a'); ring(330, '#f3ead6'); ring(316, '#24564a'); ring(214, '#f3ead6'); ring(200, '#a8343a');
    const star = (x, y, R, a0, col) => { g.save(); g.translate(x, y); g.rotate(a0); g.strokeStyle = col; g.lineWidth = R * 0.16; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R); g.moveTo(0, -R * 0.55); g.lineTo(-R * 0.26, -R * 0.82); g.moveTo(0, -R * 0.55); g.lineTo(R * 0.26, -R * 0.82); g.stroke(); } g.restore(); };
    const tree = (x, y, k, a0) => { g.save(); g.translate(x, y); g.rotate(a0); g.fillStyle = '#f3ead6'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-(26 - i * 6) * k, (20 - i * 18) * k); g.lineTo(0, (-14 - i * 18) * k); g.lineTo((26 - i * 6) * k, (20 - i * 18) * k); g.fill(); } g.fillRect(-4 * k, 20 * k, 8 * k, 10 * k); g.restore(); };
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16; if (i % 2) star(c + Math.cos(a) * 385, c + Math.sin(a) * 385, 40, a, '#f3ead6'); else tree(c + Math.cos(a) * 382, c + Math.sin(a) * 382, 1.25, a + Q); }
    for (let i = 0; i < 24; i++) { const a = i * TAU / 24; g.fillStyle = i % 2 ? '#f2b544' : '#f3ead6'; g.save(); g.translate(c + Math.cos(a) * 265, c + Math.sin(a) * 265); g.rotate(a + Math.PI / 4); g.fillRect(-15, -15, 30, 30); g.restore(); }
    star(c, c, 150, 0.2, '#f3ead6'); g.globalAlpha = 0.07; for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? '#000' : '#fff'; g.fillRect(r() * S, r() * S, 3, 2); } g.globalAlpha = 1;
  });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 5.0), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1, transparent: true, alphaTest: 0.5 })); rug.rotation.x = -Q; rug.position.set(CX, Y + 0.014, CZ); rug.receiveShadow = true; hall.add(rug);

  const seats = [], SAGE = '#3a7a69', seat = (x, z, top, yaw, out) => seats.push({ seat: [x, z], app: [x + Math.sin(yaw) * out, z + Math.cos(yaw) * out], y: Y + top - 0.325, yaw });
  function sofa(b, x, z, ry, pil) {
    b.at(x, 0, z, ry, () => {
      A.sofa(b, 2.6, SAGE, { d: 0.92, pillows: [[-0.95, pil[0], 0.22], [0.94, pil[1], -0.25]] });
    });
  }
  part('hearth', (b) => {
    const nz = CZ - 2.32, sz = CZ + 2.32;
    sofa(b, CX, nz, 0, ['#e0a63c', '#f3ead6']); sofa(b, CX, sz, Math.PI, ['#a8343a', '#f3ead6']);
    b.at(CX + 0.86, 0, sz, Math.PI, () => { for (let i = 0; i < 9; i++) { const c = i % 2 ? '#d9584a' : '#f3ead6', x = -0.3 + i * 0.075; b.box(0.075, 0.02, 0.26, c, x, 0.872, -0.375, { m: 'cloth' }); b.box(0.075, 0.44, 0.02, c, x, 0.66, -0.475, { m: 'cloth' }); b.box(0.075, 0.3, 0.02, c, x, 0.73, -0.215, { m: 'cloth', rx: -0.17 }); } });   // a striped blanket thrown over the back
    for (const x of [-0.73, 0, 0.73]) seat(CX + x, nz + 0.1, 0.485, 0, 0.85);
    [[-0.68, '#e0a63c'], [-0.31, '#a8343a'], [0.31, '#3f8fb0'], [0.68, '#e0a63c']].forEach(([a, c]) => { const x = CX - 0.3 + Math.cos(a) * 3.05, z = CZ + Math.sin(a) * 3.05; A.pouf(b, x, z, c, { r: 0.34, h: 0.44 }); obC(0, x, z, 0.33); seat(x, z, 0.44, Math.atan2(CX - 0.6 - x, CZ - z), 0.8); });
    for (const x of [0.73, 0, -0.73]) seat(CX + x, sz - 0.1, 0.485, Math.PI, 0.85);
    // the low table: cookies, a lantern, somebody's book
    b.cyl(0.6, 0.57, 0.05, '#a87448', CX, 0.405, CZ, { seg: 44, ...wood }); b.tor(0.6, 0.012, BRASS, CX, 0.412, CZ, { rx: Q, m: 'metal', seg: 44 }); b.cyl(0.36, 0.36, 0.02, STEEL, CX, 0.13, CZ, { seg: 28 }); for (let i = 0; i < 4; i++) { const a = i * Q + 0.5; b.rod([CX + Math.cos(a) * 0.46, 0.38, CZ + Math.sin(a) * 0.46], [CX + Math.cos(a) * 0.4, 0, CZ + Math.sin(a) * 0.4], 0.018, STEEL); }
    b.cyl(0.19, 0.15, 0.025, SNOW, CX + 0.2, 0.445, CZ + 0.18, { seg: 20 }); for (let i = 0; i < 6; i++) b.cyl(0.05, 0.05, 0.022, i % 2 ? '#c98a4b' : '#a8623a', CX + 0.2 + Math.cos(i * 1.05) * 0.09, 0.47 + (i > 3 ? 0.02 : 0), CZ + 0.18 + Math.sin(i * 1.05) * 0.09, { seg: 12, rx: 0.1 });
    b.box(0.15, 0.02, 0.15, '#2a2c30', CX - 0.16, 0.44, CZ - 0.16); b.cyl(0.05, 0.05, 0.14, '#ffe2a0', CX - 0.16, 0.52, CZ - 0.16, { m: 'glow', seg: 10 }); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(0.014, 0.24, 0.014, '#2a2c30', CX - 0.16 + i * 0.066, 0.56, CZ - 0.16 + j * 0.066); b.cone(0.12, 0.09, '#2a2c30', CX - 0.16, 0.72, CZ - 0.16, { seg: 4, ry: Math.PI / 4 });
    b.box(0.24, 0.04, 0.17, '#3f8fb0', CX - 0.2, 0.45, CZ + 0.24, { ry: 0.5 }); b.box(0.22, 0.035, 0.155, CREAM, CX - 0.2, 0.487, CZ + 0.24, { ry: 0.3 });
  });
  ob(0, CX - 1.32, CX + 1.32, CZ - 2.8, CZ - 1.9); ob(0, CX - 1.32, CX + 1.32, CZ + 1.9, CZ + 2.8); obC(0, CX, CZ, 0.6);

  // ───────── the bar: a green counter, a copper urn that steams, and every mug in the house ─────────
  const BX = -16.6, cups = DRINKS.map(d => d.cup);
  part('bar', (b) => b.at(BX, 0, N, 0, () => {
    b.box(3.0, 0.88, 0.5, '#1a4034', 0, 0.46, 0.36); for (let i = 0; i < 27; i++) b.cyl(0.052, 0.052, 0.7, '#2a6150', -1.43 + i * 0.11, 0.49, 0.6, { seg: 10, m: 'satin' }); b.box(3.04, 0.12, 0.56, STEEL, 0, 0.06, 0.37); b.rbox(3.18, 0.08, 0.76, 0.02, '#9a683f', 0, 0.93, 0.41, wood); b.box(3.0, 0.02, 0.02, A.WARM, 0, 0.875, 0.7, { m: 'glow' }); b.rod([-1.45, 0.2, 0.8], [1.45, 0.2, 0.8], 0.022, BRASS, { m: 'metal' }); for (const x of [-1.3, 0, 1.3]) b.rod([x, 0.2, 0.62], [x, 0.2, 0.8], 0.014, BRASS, { m: 'metal' });
    b.pane(3.04, 1.4, '#3f8a72', 0, 1.65, 0.014, { m: 'tile', nx: 14, ny: 18, shadeAt: (x, y) => 0.5 + 0.95 * Math.exp(-Math.max(0, (y > 1.52 ? 1.98 : 1.52) - y) / 0.2) * (y > 1.99 ? 0.3 : 1) + (y > 1.99 ? 0.35 : 0) }); for (const y of [0.955, 2.36]) b.box(3.08, 0.03, 0.03, BRASS, 0, y, 0.02, { m: 'metal' });
    for (const [y, k] of [[1.52, 0], [1.98, 1]]) { b.box(2.84, 0.05, 0.28, '#b98556', 0, y, 0.15, wood); b.box(2.7, 0.014, 0.02, A.WARM, 0, y - 0.034, 0.05, { m: 'glow' }); for (const s of [-1.3, 0, 1.3]) { b.box(0.02, 0.14, 0.02, STEEL, s, y - 0.08, 0.03); b.box(0.02, 0.02, 0.24, STEEL, s, y - 0.035, 0.14); } for (let i = 0; i < 9; i++) if (!(k === 1 && i > 6)) mug(b, -1.26 + i * 0.3, y + 0.025, 0.16, [...cups, '#d9584a', '#e9dfc8'][(i * 3 + k * 2) % 8], null, '', 1.35, (r() - 0.5) * 1.4); }
    for (const x of [-1.3, 1.3]) A.wallLamp(b, x, 2.58);
    for (const [x, c] of [[0.92, '#d94141'], [1.2, '#e9dfc8']]) { b.cyl(0.1, 0.1, 0.2, '#dff0f3', x, 2.105, 0.16, { seg: 14 }); b.cyl(0.085, 0.085, 0.05, BRASS, x, 2.23, 0.16, { m: 'metal', seg: 14 }); b.cyl(0.102, 0.102, 0.08, c, x, 2.09, 0.16, { seg: 14 }); }
    b.at(-1.02, 0.97, 0.38, 0, () => { b.cyl(0.15, 0.2, 0.08, '#b5683a', 0, 0.04, 0, { m: 'metal', seg: 24 }); b.cyl(0.22, 0.18, 0.44, '#d07c48', 0, 0.3, 0, { m: 'metal', seg: 28 }); b.tor(0.215, 0.016, BRASS, 0, 0.5, 0, { rx: Q, m: 'metal' }); b.sph(0.21, '#d07c48', 0, 0.52, 0, { m: 'metal', s: [1, 0.55, 1], seg: 22 }); b.cyl(0.05, 0.07, 0.08, '#b5683a', 0, 0.66, 0, { m: 'metal', seg: 14 }); b.sph(0.035, BRASS, 0, 0.72, 0, { m: 'metal', seg: 10 }); b.rod([0, 0.16, 0.17], [0, 0.16, 0.31], 0.02, BRASS, { m: 'metal' }); b.box(0.014, 0.09, 0.014, BRASS, 0, 0.21, 0.27, { m: 'metal' }); for (const s of [-1, 1]) b.tor(0.07, 0.014, DARK, s * 0.25, 0.36, 0, {}); });
    DRINKS.forEach((d, i) => { mug(b, -0.5 + i * 0.235, 0.97, 0.52, d.cup, d.drink, d.top, 1.5, 0.5); });
    b.cyl(0.11, 0.1, 0.2, '#e3f1f4', 1.18, 1.07, 0.36, { seg: 16 }); for (let i = 0; i < 9; i++) b.box(0.045, 0.04, 0.045, '#fffaf2', 1.18 + Math.cos(i * 2.4) * 0.055, 1.17 + (i % 3) * 0.018, 0.36 + Math.sin(i * 2.4) * 0.055, { ry: i });
  }));
  ob(0, BX - 1.6, BX + 1.6, Z0, N + 0.78); steam.push([BX - 1.02, Y + 1.72, N + 0.38, 0.3], [BX - 0.3, Y + 1.16, N + 0.52, 0.8], [BX + 0.4, Y + 1.16, N + 0.52, 1.0]);
  const menuTex = canvasTex(900, 260, () => {}), drawMenu = () => {
    const g = menuTex.image.getContext('2d'); g.fillStyle = '#22332d'; g.fillRect(0, 0, 900, 260); g.strokeStyle = '#8a5a38'; g.lineWidth = 18; g.strokeRect(0, 0, 900, 260); g.globalAlpha = 0.06; g.fillStyle = '#fff'; for (let i = 0; i < 30; i++) { g.beginPath(); g.ellipse(r() * 900, r() * 260, 90, 14, r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
    g.fillStyle = '#fff4d6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 112px Caveat, cursive'; g.fillText('Something warm?', 450, 104); g.fillStyle = '#f2b544'; g.font = '600 38px Fredoka, sans-serif'; g.fillText('Help yourself, it is all free', 450, 196);
    g.strokeStyle = '#fff4d6'; g.lineWidth = 5; g.lineCap = 'round'; for (const x of [78, 822]) { g.strokeRect(x - 26, 132, 46, 44); g.beginPath(); g.arc(x + 26, 154, 13, -1.4, 1.4); g.stroke(); for (const k of [-12, 6]) { g.beginPath(); g.moveTo(x + k, 118); g.quadraticCurveTo(x + k + 12, 104, x + k, 92); g.quadraticCurveTo(x + k - 12, 80, x + k, 66); g.stroke(); } } menuTex.needsUpdate = true;
  }; drawMenu(); Promise.all([font('700 112px Caveat'), font('600 38px Fredoka')]).then(drawMenu).catch(() => {});
  flat(menuTex, 2.1, 0.607, BX, Y + 2.66, N + 0.03, 0);

  // ───────── the notice board: how many gifts are ready, who is where, and the last things people said ─────────
  const NZ = 20.1, boardTex = canvasTex(1100, 660, () => {}); let news = null;
  part('board', (b) => b.at(W, 2.17 - 1.72 * 0.8, NZ, Q, () => { b.box(2.46, 1.52, 0.05, STEEL, 0, 1.72, 0.03); b.box(0.5, 0.03, 0.12, '#8a5a38', 0.8, 0.95, 0.07); b.rod([0.62, 0.98, 0.09], [0.78, 0.98, 0.09], 0.012, '#d94141', { seg: 6 }); b.rod([0.84, 0.98, 0.08], [1.0, 0.98, 0.1], 0.012, '#3f8fb0', { seg: 6 }); }, 0.8));
  const boardM = flat(boardTex, 1.84, 1.104, W + 0.052, Y + 2.17, NZ, Q); boardM.userData.part = 'board'; parts.board.attach(boardM);
  const wrap = (g, text, w, max) => { const out = []; let cur = ''; for (const word of String(text).split(/\s+/)) { const nx = cur ? cur + ' ' + word : word; if (g.measureText(nx).width > w && cur) { out.push(cur); cur = word; } else cur = nx; } if (cur) out.push(cur); if (out.length > max) { out.length = max; out[max - 1] += '…'; } return out.map(l => { while (g.measureText(l).width > w) l = l.slice(0, -2) + '…'; return l; }); };
  // info = { rows: [[icon, text]], notes: [{ name, text, color }] }
  function drawBoard(info) {
    if (info) { const key = JSON.stringify(info); if (key === drawBoard.key) return; drawBoard.key = key; news = info; } if (!news) return;
    const g = boardTex.image.getContext('2d'), W2 = 1100, H2 = 660; let s2 = 5; const q = () => { s2 = (s2 * 16807) % 2147483647; return s2 / 2147483647; };
    g.fillStyle = '#c99a62'; g.fillRect(0, 0, W2, H2); for (let i = 0; i < 1500; i++) { g.fillStyle = ['rgba(120,78,40,.35)', 'rgba(255,226,180,.35)', 'rgba(90,55,28,.3)'][i % 3]; g.fillRect(q() * W2, q() * H2, 3 + q() * 5, 2 + q() * 4); }
    const paper = (x, y, w, h, a, col, pin, draw) => { g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(a); g.fillStyle = 'rgba(60,34,12,.35)'; g.fillRect(-w / 2 + 6, -h / 2 + 9, w, h); g.fillStyle = col; g.fillRect(-w / 2, -h / 2, w, h); g.translate(-w / 2, -h / 2); g.textAlign = 'left'; g.textBaseline = 'middle'; draw(); g.fillStyle = pin; g.beginPath(); g.arc(w / 2, 10, 15, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(w / 2 - 5, 5, 5, 0, 7); g.fill(); g.restore(); };
    paper(40, 44, 560, 574, -0.012, '#fffaf0', '#d94141', () => { g.fillStyle = '#c33a31'; g.font = '700 84px Caveat, cursive'; g.fillText('What’s going on', 40, 78); news.rows.slice(0, 5).forEach(([icon, text], i) => { const y = 176 + i * 84; g.font = '46px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.fillStyle = '#23243a'; g.fillText(icon, 38, y); g.font = '600 38px Fredoka, sans-serif'; wrap(g, text, 420, 2).forEach((l, k, a) => g.fillText(l, 112, y + (k - (a.length - 1) / 2) * 38)); }); });
    const n = news.notes.length ? news.notes.slice(-3) : [{ name: 'Nobody yet', text: 'Say hello in the chat and it shows up here.', color: '#f2b544' }];
    n.forEach((m, i) => { const x = [646, 690, 640][i], y = 40 + i * 204; paper(x, y, 392, 180, [0.03, -0.025, 0.018][i], ['#ffe9a3', '#cfeadb', '#ffd3dc'][i], ['#3f8fb0', '#d94141', '#2f8a4e'][i], () => { g.fillStyle = m.color; g.beginPath(); g.arc(38, 46, 14, 0, 7); g.fill(); g.fillStyle = '#23243a'; g.font = '600 34px Fredoka, sans-serif'; g.fillText(wrap(g, m.name, 290, 1)[0], 64, 48); g.font = '700 42px Caveat, cursive'; wrap(g, m.text, 340, 2).forEach((l, k) => g.fillText(l, 28, 98 + k * 42)); }); });
    boardTex.needsUpdate = true;
  }
  drawBoard({ rows: [['👋', 'Welcome in']], notes: [] }); Promise.all([font('700 84px Caveat'), font('600 38px Fredoka')]).then(() => drawBoard()).catch(() => {});

  // ───────── the piano ─────────
  const PZ = 19.95, walnut = '#5a3322';
  part('piano', (b) => b.at(W, 0, PZ, Q, () => {
    b.rbox(1.62, 1.16, 0.46, 0.03, '#7a4630', 0, 0.6, 0.25, wood); b.rbox(1.74, 0.06, 0.58, 0.02, '#8f5638', 0, 1.2, 0.29, wood); b.box(1.5, 0.36, 0.02, '#3f2215', 0, 0.98, 0.49); b.box(1.5, 0.42, 0.02, '#4a2a1b', 0, 0.33, 0.49);
    b.rbox(1.62, 0.12, 0.4, 0.03, '#7a4630', 0, 0.68, 0.64, wood); for (const s of [-1, 1]) { b.rbox(0.09, 0.2, 0.42, 0.03, '#6d4029', s * 0.78, 0.75, 0.64); b.box(0.09, 0.62, 0.09, walnut, s * 0.74, 0.31, 0.78); b.rod([s * 0.56, 1.03, 0.5], [s * 0.56, 1.03, 0.6], 0.012, BRASS, { m: 'metal' }); b.cyl(0.022, 0.022, 0.13, CREAM, s * 0.56, 1.11, 0.6, { seg: 8 }); b.sph(0.022, '#ffd98a', s * 0.56, 1.2, 0.6, { m: 'glow', s: [0.7, 1.5, 0.7], seg: 8 }); }
    b.box(1.46, 0.02, 0.26, '#fffdf5', 0, 0.75, 0.7); for (let i = 1; i < 21; i++) b.box(0.006, 0.022, 0.26, '#b9b09c', -0.73 + i * 1.46 / 21, 0.751, 0.7); for (let i = 0; i < 20; i++) if (![2, 6].includes(i % 7)) b.box(0.036, 0.03, 0.15, '#1d1a22', -0.73 + (i + 1) * 1.46 / 21, 0.772, 0.65);
    b.box(0.54, 0.34, 0.015, '#fffaf0', 0, 0.99, 0.53, { rx: -0.16 }); for (let i = 0; i < 5; i++) for (const s of [-0.13, 0.13]) b.box(0.21, 0.004, 0.004, '#6b6470', s, 0.9 + i * 0.045, 0.555 - i * 0.007); for (const s of [-1, 0, 1]) b.rbox(0.05, 0.02, 0.14, 0.008, BRASS, s * 0.09, 0.07, 0.55, { m: 'metal' });
    b.at(-0.55, 1.23, 0.28, 0.2, () => { b.cyl(0.09, 0.07, 0.14, '#d9584a', 0, 0.07, 0, { seg: 14 }); for (let i = 0; i < 9; i++) b.sph(0.07, i % 2 ? '#3c8150' : '#2f6d43', Math.cos(i * 0.9) * 0.08, 0.19 + (i % 3) * 0.045, Math.sin(i * 0.9) * 0.08, { seg: 8 }); }); b.at(0.5, 1.23, 0.26, -0.25, () => { b.box(0.2, 0.26, 0.02, BRASS, 0, 0.13, 0, { rx: -0.15, m: 'metal' }); b.box(0.16, 0.22, 0.022, '#8fc4dd', 0, 0.13, 0.003, { rx: -0.15 }); b.sph(0.045, SNOW, 0, 0.09, 0.02, { s: [1, 1, 0.2], seg: 10 }); b.sph(0.03, SNOW, 0, 0.155, 0.01, { s: [1, 1, 0.2], seg: 10 }); });
    b.rbox(1.3, 0.09, 0.4, 0.04, '#b23c42', 0, 0.44, 1.36, { m: 'cloth' }); b.box(1.26, 0.06, 0.36, walnut, 0, 0.37, 1.36); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(0.06, 0.36, 0.06, walnut, i * 0.57, 0.18, 1.36 + j * 0.13);
  }));
  ob(0, X0, W + 0.86, PZ - 0.88, PZ + 0.88);
  const pianoSeats = [0.32, -0.32].map(k => ({ seat: [W + 1.34, PZ + k], app: [W + 2.1, PZ + k], y: Y + 0.485 - 0.325, yaw: -Q, piano: true }));

  // ───────── the big television between the fire and the bar: who is playing, and on which floor ─────────
  const TZ = 12.86, TY = 1.98, TV = 1.5, tvTex = canvasTex(lite ? 512 : 768, lite ? 304 : 456, () => {});
  part('tv', (b) => { b.at(W, TY, TZ, Q, () => {
    b.rbox(1.88, 1.1, 0.17, 0.05, '#8a5638', 0, 0, 0.1, wood); b.rbox(1.53, 0.96, 0.03, 0.014, BRASS, -0.13, 0, 0.18, { m: 'metal' }); b.rbox(1.47, 0.9, 0.04, 0.018, '#1d1a22', -0.13, 0, 0.186);
    b.rbox(0.2, 0.92, 0.03, 0.014, CREAM, 0.765, 0, 0.18); for (const [y, a] of [[0.3, 0.5], [0.1, -0.7]]) { b.cyl(0.056, 0.064, 0.04, BRASS, 0.765, y, 0.21, { rx: Q, m: 'metal' }); b.box(0.014, 0.08, 0.012, DARK, 0.765, y, 0.234, { rz: a }); } for (let i = 0; i < 7; i++) b.box(0.13, 0.014, 0.01, DARK, 0.765, -0.1 - i * 0.045, 0.197);
    b.at(-0.78, 0.55, 0.1, 0, () => { b.tor(0.115, 0.036, SNOW, 0, 0, 0, { rx: Q }); b.cone(0.112, 0.2, '#c8373b', 0.02, 0.1, 0, { rz: -0.22, seg: 14 }); b.rod([0.05, 0.17, 0], [0.13, 0.13, 0.03], 0.034, '#c8373b', { r2: 0.05 }); b.sph(0.042, SNOW, 0.15, 0.11, 0.035, { seg: 10 }); });   // somebody hung a hat on it
  }, TV); b.at(W, 0, TZ, Q, () => {                                          // the low cupboard under it, with two controllers left lying about
    b.rbox(2.6, 0.46, 0.4, 0.02, '#9a683f', 0, 0.39, 0.21, wood); b.rbox(2.66, 0.04, 0.44, 0.012, '#a87448', 0, 0.645, 0.22, wood); for (const x of [-1.15, 0, 1.15]) for (const z of [0.07, 0.36]) b.cyl(0.018, 0.012, 0.17, BRASS, x, 0.085, z, { m: 'metal', seg: 8 }); for (let i = 0; i < 4; i++) { b.box(0.6, 0.37, 0.016, i % 2 ? '#2f6b5c' : '#357567', (i - 1.5) * 0.625, 0.39, 0.412, { m: 'satin' }); for (let k = 0; k < 9; k++) b.box(0.03, 0.35, 0.012, i % 2 ? '#3b7f6e' : '#418876', (i - 1.5) * 0.625 - 0.24 + k * 0.06, 0.39, 0.424, { m: 'satin' }); b.sph(0.022, BRASS, (i - 1.5) * 0.625 + (i % 2 ? -0.26 : 0.26), 0.46, 0.44, { m: 'metal', seg: 8 }); }
    for (const [x, c, a] of [[-0.35, '#d94141', 0.3], [0.2, '#3f8fb0', -0.4]]) b.at(x, 0.69, 0.27, a, () => { b.rbox(0.2, 0.045, 0.1, 0.02, c, 0, 0.01, 0); for (const k of [-1, 1]) { b.rbox(0.06, 0.05, 0.13, 0.022, c, k * 0.09, 0.005, 0.045); b.cyl(0.018, 0.018, 0.03, '#23243a', k * 0.05, 0.045, 0, { seg: 8 }); } });
    b.cyl(0.1, 0.075, 0.15, '#d9584a', 1.05, 0.745, 0.22, { seg: 14 }); for (let i = 0; i < 9; i++) b.sph(0.08, i % 2 ? '#3c8150' : '#2f6d43', 1.05 + Math.cos(i * 0.9) * 0.08, 0.86 + (i % 3) * 0.045, 0.22 + Math.sin(i * 0.9) * 0.07, { seg: 8 });
  }); });
  ob(0, X0, W + 0.42, TZ - 1.34, TZ + 1.34);
  const tvM = flat(tvTex, 1.4 * TV, 0.832 * TV, W + 0.21 * TV, Y + TY, TZ + 0.13 * TV, Q); tvM.material.color.set('#c4c4c4');                                      /* a little below full white, or the night glow swallows the letters */ tvM.userData.part = 'tv'; parts.tv.attach(tvM);
  let tvKey = '', sign = null, signText = '';
  // ch is one channel (see tv.js), text is the little sign above the set ("2 games on")
  function watch(ch, at, of, text) {
    const key = JSON.stringify([ch, at, of, !!document.fonts?.check?.('700 60px Fredoka')]); if (key !== tvKey) { tvKey = key; drawTV(tvTex.image, ch, at, of); tvTex.needsUpdate = true; }
    if (text === signText) return; signText = text; if (sign) { sign.removeFromParent(); sign.material.map.dispose(); sign.material.dispose(); sign = null; } if (text) { sign = label(text, { dot: '#ff5a4d', size: 0.36, depth: true }); sign.position.set(W + 0.6, Y + 3.25, TZ); hall.add(sign); }
  }
  watch({ kind: 'card' }, 0, 1, ''); font('700 60px Fredoka').then(() => watch({ kind: 'card' }, 0, 1, '')).catch(() => {});

  // ───────── the camera on its legs ─────────
  const PH = { x: -10.5, z: 18.15 }, eye = new THREE.Vector3(-11.3, Y + 2.95, CZ + 1.15), aim = new THREE.Vector3(-17.1, Y + 0.85, CZ - 0.05), turn = Math.atan2(aim.x - eye.x, aim.z - eye.z);
  part('photo', (b) => b.at(PH.x, 0, PH.z, turn, () => { for (let i = 0; i < 3; i++) b.rod([0, 1.18, 0], [Math.cos(i * 2.1 + 0.5) * 0.36, 0, Math.sin(i * 2.1 + 0.5) * 0.36], 0.022, WOOD); b.cyl(0.05, 0.05, 0.08, BRASS, 0, 1.2, 0, { m: 'metal', seg: 12 }); b.rbox(0.36, 0.26, 0.2, 0.03, '#a8343a', 0, 1.37, 0); b.box(0.37, 0.05, 0.21, BRASS, 0, 1.48, 0, { m: 'metal' }); b.cyl(0.1, 0.11, 0.14, '#2a2c30', 0, 1.36, 0.16, { rx: Q, seg: 20 }); b.cyl(0.075, 0.075, 0.02, '#8fc4dd', 0, 1.36, 0.235, { rx: Q, seg: 20 }); b.tor(0.1, 0.012, BRASS, 0, 1.36, 0.235, { m: 'metal' }); b.box(0.09, 0.07, 0.08, BRASS, 0.1, 1.55, 0, { m: 'metal' }); b.sph(0.035, '#fff3c4', -0.11, 1.55, 0.02, { m: 'glow', seg: 10 }); }));
  obC(0, PH.x, PH.z, 0.28);

  // ───────── the cat, asleep on its cushion by the fire ─────────
  const CAT = { x: W + 1.6, z: CZ - 1.52 }, GINGER = '#dd8f42', STRIPE = '#b9662a', catG = new THREE.Group(); hall.add(catG); parts.cat = catG;
  { const b = batch(); b.at(CAT.x, Y, CAT.z, 0, () => { b.lathe([[0.3, 0], [0.42, 0.03], [0.45, 0.08], [0.41, 0.14], [0.3, 0.13], [0, 0.09]], '#35607e', 0, 0.01, 0, { m: 'cloth', seg: 28 }); b.tor(0.44, 0.012, '#e9dfc8', 0, 0.09, 0, { rx: Q, seg: 28 }); }); b.done(catG); }
  const catBody = fx(CAT.x, Y + 0.09, CAT.z, (b) => { b.sph(0.14, '#f7e6cc', 0, 0.05, 0.02, { s: [1, 0.6, 1], seg: 12 });          // curled up: a ring of round pieces, fattest at the hips, with flat stripes over the back
    const fat = [0.115, 0.134, 0.147, 0.155, 0.162, 0.17, 0.174, 0.168, 0.15, 0.12];
    for (let i = 0; i < 16; i++) { const a = -0.15 - i * 0.28, q = i * 0.6, k = Math.min(8, q | 0), R = fat[k] + (fat[k + 1] - fat[k]) * (q - k), x = Math.cos(a) * 0.19, z = Math.sin(a) * 0.17; b.sph(R, GINGER, x, 0.085, z, { s: [1, 0.92, 1], seg: 12 }); if (i > 2 && i % 3 === 0) b.tor(R - 0.028, 0.032, STRIPE, x, 0.085, z, { ry: -a, s: [1, 0.92, 1], seg: 20 }); }
    b.sph(0.12, GINGER, -0.17, 0.065, 0.13, { s: [0.95, 0.85, 1.05], seg: 12 }); b.sph(0.045, CREAM, -0.02, 0.05, 0.255, { s: [1.5, 0.7, 0.9], seg: 10 });          // the thigh and a back paw
    for (const k of [0, 0.075]) b.sph(0.045, CREAM, 0.2 + k * 0.4, 0.02, 0.17 - k, { s: [1.5, 0.7, 0.9], seg: 10 }); }, (g, t) => { const k = Math.sin(t * 1.7) * 0.035; g.scale.set(1 + k * 0.3, 1 + k, 1 + k * 0.3); }, catG);
  const catHead = fx(CAT.x + 0.23, Y + 0.24, CAT.z + 0.1, (b) => { b.at(0, 0, 0, 0, () => { b.sph(0.125, GINGER, 0, 0, 0, { s: [1, 0.88, 0.95], seg: 16 }); for (const s of [-1, 1]) { b.cone(0.062, 0.12, GINGER, s * 0.075, 0.12, -0.01, { seg: 4, rz: -s * 0.25 }); b.cone(0.036, 0.08, '#f3b9a8', s * 0.075, 0.115, 0.018, { seg: 4, rz: -s * 0.25 }); b.box(0.045, 0.008, 0.01, '#4a2a14', s * 0.048, 0.012, 0.114, { rz: -s * 0.25 }); for (const k of [-1, 1]) b.rod([s * 0.05, -0.03, 0.11], [s * 0.16, -0.03 + k * 0.018, 0.1], 0.003, '#fffaf0', { seg: 4 }); } b.sph(0.045, CREAM, 0, -0.035, 0.095, { s: [1.2, 0.8, 0.7], seg: 10 }); b.sph(0.014, '#d9727a', 0, -0.012, 0.128, { seg: 6 }); for (const x of [-0.035, 0, 0.035]) b.box(0.012, 0.05, 0.012, STRIPE, x, 0.09, 0.055, { rx: -0.7 }); }, 1.22); }, (g, t) => { const up = cat.awake; g.position.y = Y + 0.24 + up * 0.09 + Math.sin(t * 1.7) * 0.004; g.rotation.set(0.12 - up * 0.2, 0.75, up * Math.sin(t * 2.2) * 0.12); }, catG);
  fx(CAT.x - 0.16, Y + 0.15, CAT.z + 0.22, (b) => { let p = [0, 0, 0]; for (let i = 1; i <= 7; i++) { const q = 2.2 - i * 0.17, r = 0.3 + i * 0.006, c = [Math.cos(q) * r + 0.16, 0.012 - i * 0.002, Math.sin(q) * r - 0.22]; b.rod(p, c, 0.037 - i * 0.002, i === 7 ? CREAM : i % 3 === 2 ? STRIPE : GINGER, { seg: 8 }); b.sph(0.037 - i * 0.002, i > 5 ? CREAM : GINGER, c[0], c[1], c[2], { seg: 8 }); p = c; } }, (g, t) => { g.rotation.y = -(Math.max(0, Math.sin(t * 0.7)) ** 6 * (0.5 + Math.sin(t * 9) * 0.5) * 0.25 + cat.awake * (0.5 + Math.sin(t * 3) * 0.5) * 0.35); }, catG);          // the tail lies along the front and flicks outwards
  const cat = { awake: 0, want: 0 }; obC(0, CAT.x, CAT.z, 0.36);

  // ───────── books, a tree, plants, coats, string lights ─────────
  part('rest', (b) => {
    const cols = ['#a8343a', '#2f6b5c', '#e0a63c', '#33507e', '#8a5fc0', '#c9673f', '#e9dfc8'], rows = (x0, x1, y, z) => { let x = x0; while (x < x1 - 0.05) { const w = 0.05 + r() * 0.045, h = 0.22 + r() * 0.13; if (r() < 0.1) { x += 0.07; continue; } b.box(w - 0.005, h, 0.2, cols[r() * 7 | 0], x + w / 2, y + h / 2, z, { rz: r() < 0.08 ? 0.12 : 0 }); x += w; } };
    b.at(W, 0, 18.27, Q, () => A.shelving(b, 1.22, 2.12, 5, { d: 0.36, c: '#a87448', led: A.WARM, back: '#7a4a30', foot: 0.08, fill: (i, y) => {
      if (i !== 3) A.books(b, -0.54, i === 1 ? 0.16 : 0.54, y, 0.19, cols, r, 0.3); if (i === 1) { b.sph(0.11, '#4aa6d8', 0.38, y + 0.17, 0.2, { seg: 16, m: 'satin' }); b.cyl(0.05, 0.07, 0.05, BRASS, 0.38, y + 0.03, 0.2, { m: 'metal', seg: 12 }); }
      if (i === 3) { A.plant(b, -0.32, 0.2, 0.5, { kind: 'snake', c: '#3f8fb0', y }); b.rbox(0.36, 0.22, 0.18, 0.03, '#a8343a', 0.24, y + 0.11, 0.2, { m: 'satin' }); b.cyl(0.066, 0.066, 0.02, CREAM, 0.16, y + 0.11, 0.295, { rx: Q, seg: 16 }); for (const q of [0.07, 0.11, 0.15]) b.box(0.13, 0.012, 0.01, BRASS, 0.32, y + q, 0.293); }
    } }));
    // the tree in the corner by the window, with parcels under it
    const TX = -9.35, TZ = 11.55; b.only('santa', () => { b.cyl(0.09, 0.11, 0.3, DARK, TX, 0.15, TZ); [[0.86, 0.62, 0.5], [0.76, 0.6, 0.82], [0.64, 0.56, 1.13], [0.5, 0.52, 1.43], [0.36, 0.46, 1.72], [0.21, 0.36, 1.99]].forEach(([R, h, y], j) => {
      b.cone(R, h, ['#235a38', '#2b6841', '#265f3b', '#307049'][j % 4], TX, y, TZ, { seg: 18 }); b.cone(R * 0.97, h * 0.5, ['#2f7348', '#3a8154'][j % 2], TX, y + h * 0.02, TZ, { seg: 9, ry: j }); b.tor(R * 0.72, 0.012, BRASS, TX, y - h * 0.2, TZ, { rx: Q + 0.05, m: 'metal', seg: 30 });
      const n = 9 - j; for (let i = 0; i < n; i++) { const a = i * TAU / n + j * 0.5; b.sph(0.052, ['#d94141', '#f2b544', '#e9f1f4', '#3f8fb0'][(i + j) % 4], TX + Math.cos(a) * R * 0.93, y - h * 0.42, TZ + Math.sin(a) * R * 0.93, { seg: 10, m: 'satin' }); const c = a + 0.35; b.sph(0.024, '#ffe2a0', TX + Math.cos(c) * R * 0.74, y - h * 0.2, TZ + Math.sin(c) * R * 0.74, { m: 'glow', seg: 6 }); } }); for (let i = 0; i < 5; i++) b.cone(0.055, 0.17, '#ffe08a', TX + Math.cos(i * TAU / 5 + Q) * 0.09, 2.4 + Math.sin(i * TAU / 5 + Q) * 0.09, TZ, { rz: i * TAU / 5, seg: 4, m: 'glow' });
    for (const [x, z, s, c, k] of [[TX - 0.62, TZ + 0.42, 0.34, '#d94141', 0.3], [TX - 0.1, TZ + 0.78, 0.26, '#3f8fb0', -0.2], [TX + 0.42, TZ + 0.62, 0.3, '#f2b544', 0.5]]) b.at(x, 0, z, k, () => { b.box(s, s * 0.8, s, c, 0, s * 0.4, 0); b.box(s * 0.16, s * 0.81, s * 1.01, CREAM, 0, s * 0.405, 0); b.box(s * 1.01, s * 0.81, s * 0.16, CREAM, 0, s * 0.405, 0); }); });
    // in a games house a fig tree stands there, next to a low table full of board games
    b.only('play', () => { A.plant(b, TX - 0.12, TZ - 0.18, 1.25, { kind: 'fig', seed: 5, c: '#e9dfc8' }); b.at(TX - 0.1, 0, TZ + 0.66, 0.12, () => { b.rbox(0.92, 0.05, 0.46, 0.02, '#a87448', 0, 0.36, 0, wood); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(0.05, 0.34, 0.05, STEEL, i * 0.4, 0.17, j * 0.18);
      [['#c43a3a', 0.4, 0.3, 0.05], ['#2f7f9e', 0.36, 0.3, -0.12], ['#f2b544', 0.38, 0.28, 0.16], ['#7a57b8', 0.32, 0.26, -0.06]].forEach(([c, w, d, k], i) => { b.box(w, 0.07, d, c, -0.2, 0.425 + i * 0.074, 0, { ry: k }); b.box(w * 0.6, 0.03, 0.004, CREAM, -0.2, 0.425 + i * 0.074, d / 2 + 0.003, { ry: k }); });
      b.box(0.34, 0.02, 0.34, '#f4ead2', 0.24, 0.395, 0.01, { ry: 0.3 }); b.at(0.24, 0.405, 0.01, 0.3, () => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) b.box(0.08, 0.004, 0.08, '#8a5230', -0.12 + i * 0.08, 0.002, -0.12 + j * 0.08); for (const [x, z, c] of [[-0.12, 0.04, '#c43a3a'], [0.04, -0.04, '#fffaf0'], [0.12, 0.12, '#c43a3a'], [-0.04, -0.12, '#fffaf0']]) { b.cone(0.026, 0.07, c, x, 0.04, z, { seg: 10 }); b.sph(0.02, c, x, 0.078, z, { seg: 8 }); } }); }); });
    // a rubber plant in the far corner, a small one by the glass
    A.plant(b, -17.95, 21.0, 1.08, { kind: 'fig', seed: 3 }); A.plant(b, -14.2, 21.0, 0.8, { kind: 'monstera', seed: 8, c: '#3d4046' }); A.floorLamp(b, -13.42, 18.72, { h: 1.55 });
    // coats by the door
    b.at(-8.85, 0, 18.35, 0, () => { b.cyl(0.17, 0.2, 0.04, DARK, 0, 0.02, 0); b.cyl(0.025, 0.03, 1.62, DARK, 0, 0.82, 0, { seg: 10 }); b.sph(0.045, BRASS, 0, 1.66, 0, { m: 'metal', seg: 10 }); [['#a8343a', 0], ['#33507e', 2.1], ['#e0a63c', 4.2]].forEach(([c, a]) => { const x = Math.cos(a) * 0.15, z = Math.sin(a) * 0.15; b.rod([0, 1.46, 0], [x * 1.3, 1.52, z * 1.3], 0.014, DARK, { seg: 6 }); b.cone(0.16, 0.72, c, x, 1.13, z, { seg: 10, s: [1, 1, 0.75] }); b.sph(0.085, c, x, 1.44, z, { seg: 10 }); b.tor(0.075, 0.025, CREAM, x, 1.46, z, { rx: Q }); }); b.cone(0.09, 0.2, '#d94141', 0, 1.76, 0, { seg: 12, rz: 0.25 }); b.sph(0.035, SNOW, -0.03, 1.87, 0, { seg: 8 }); });
    for (const [x, c] of [[-8.75, '#c9673f'], [-8.98, '#2f6b5c']]) for (const k of [0, 0.13]) b.at(x + k, 0, 18.86, 0, () => { b.rbox(0.09, 0.2, 0.1, 0.03, c, 0, 0.12, -0.04); b.rbox(0.09, 0.08, 0.2, 0.03, c, 0, 0.05, 0.02); });
    // lights along the top of both walls
    const run = (len, put) => { const n = Math.round(len / 0.34); let a = null; for (let i = 0; i <= n; i++) { const u = i * len / n, y = 2.98 - Math.abs(Math.sin(i / 6 * Math.PI)) * 0.16, p = put(u, y); if (a) b.rod(a, p, 0.007, '#2a2c30', { seg: 4 }); b.sph(0.04, ['#ffd98a', '#ff9a6a', '#ffe9b8', '#9fe0ff'][i % 4], p[0], p[1] - 0.04, p[2], { m: 'glow', seg: 7 }); a = p; } };
    run(3.4, (u, y) => [W + 0.05, y, 10.9 + u * 0.95]); run(3.2, (u, y) => [W + 0.05, y, 17.9 + u]); run(2.1, (u, y) => [-10.4 + u, y, N + 0.05]);
  });
  ob(0, X0, W + 0.38, 17.66, 18.88); obC(0, -9.35, 11.55, 0.85); obC(0, -17.95, 21.0, 0.26); obC(0, -14.2, 21.0, 0.22); obC(0, -13.42, 18.72, 0.18); obC(0, -8.85, 18.35, 0.24);

  return {
    parts, seats, pianoSeats, steam, eye, aim, drawBoard, watch, hang, fire: [W + 2.1, Y + 2.35, CZ],
    at: { cat: [CAT.x, CAT.z], bar: [BX, N], board: [W, NZ], tv: [W, TZ], piano: [W, PZ], photo: [PH.x, PH.z], hearth: [CX, CZ] },
    pet: () => { cat.want = 1; clearTimeout(pet); pet = setTimeout(() => { cat.want = 0; }, 5200); },
    update(dt, t, night) { cat.awake += (cat.want - cat.awake) * Math.min(1, dt * 4); const k = Math.sin(t * 9) * 0.06 + Math.sin(t * 14.3) * 0.05; glowM.opacity = (0.15 + night * 0.04) * (1 + k * 1.6); for (const [g, move] of moving) move(g, t); return k; },
  };
}
let pet = 0;
