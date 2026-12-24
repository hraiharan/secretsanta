// The characters, in five styles: story (storybook), anime, clay, paper (folded paper) and doll (knitted).
// Every style has the same joints (hips, knees, shoulders, elbows, neck), so walking, sitting, waving and all the games move them
// the same way. Every joint carries one melted piece with its colours in the corners, so ten people stay light for a phone.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SOLID } from './kit3d.js?v=26';

export const STYLES = ['story', 'anime', 'clay', 'paper', 'doll'];
const Q = Math.PI / 2, V = (x, y, z) => new THREE.Vector3(x, y, z), mix = (a, b, k) => a + (b - a) * k, C = (c) => new THREE.Color(c);
const dark = (c, k) => '#' + C(c).multiplyScalar(k).getHexString(), light = (c, k) => '#' + C(c).lerp(C('#ffffff'), k).getHexString(), blend = (a, b, k) => '#' + C(a).lerp(C(b), k).getHexString();
const FUR = '#fbf5ea', CREAM = '#f4e6d0', GOLD = '#e8b13c', INK = '#2a1a1c';

// ───────── painted pictures, made once ─────────
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = { keep: true }; return t; };
const tiled = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }, once = {}, get = (k, make) => (once[k] ||= make());
const knit = () => get('knit', () => tiled(canvas(256, 256, (g) => { g.fillStyle = '#a2a2a2'; g.fillRect(0, 0, 256, 256); g.lineCap = 'round'; for (let y = -1; y < 9; y++) for (let x = 0; x < 8; x++) for (const s of [-1, 1]) { const X = x * 32 + 16, Y = y * 32; for (const [w, c, a, b, d, e] of [[15, '#d6d6d6', 12, 0, 3, 28], [7, '#ffffff', 11, 2, 4, 24]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(X + s * a, Y + b); g.lineTo(X + s * d, Y + e); g.stroke(); } } })));
const thumb = () => get('thumb', () => tiled(canvas(256, 256, (g) => { let sd = 7; const r = () => (sd = (sd * 9301 + 49297) % 233280) / 233280; g.fillStyle = '#999'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 60; i++) { const x = r() * 256, y = r() * 256, q = 13 + r() * 20, b = g.createRadialGradient(x, y, 1, x, y, q), d = r() < 0.5 ? '60,60,60' : '225,225,225'; b.addColorStop(0, `rgba(${d},.5)`); b.addColorStop(1, `rgba(${d},0)`); g.fillStyle = b; g.fillRect(x - q, y - q, q * 2, q * 2); } g.strokeStyle = 'rgba(70,70,70,.35)'; g.lineWidth = 1.4; for (let i = 0; i < 6; i++) { const x = 30 + r() * 196, y = 30 + r() * 196; for (let k = 1; k < 7; k++) { g.beginPath(); g.ellipse(x, y, k * 2.6, k * 3.6, i, 0, 7); g.stroke(); } } })));
// a knitted band of snowflakes round the sweater
const flakes = (c) => canvas(512, 256, (g) => { g.fillStyle = c; g.fillRect(0, 0, 512, 256); const pale = C(c).getHSL({}).l > 0.6, A = pale ? '#c8383c' : '#fff7ea', B = pale ? '#2f7a55' : '#ffd9a0', px = (x, y, k) => { g.fillStyle = k; g.fillRect(x * 4, y * 4, 4, 4); }; for (let x = 0; x < 128; x++) { if (x % 4 < 2) { px(x, 17, A); px(x, 33, A); } if (x % 2) { px(x, 15, B); px(x, 35, B); } } for (let k = 0; k < 9; k++) for (const [a, b] of [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [1, 1], [2, 2], [3, 3], [4, 4], [3, 1], [1, 3], [4, 2], [2, 4]]) for (const s of [-1, 1]) for (const t of [-1, 1]) px(7 + k * 14 + a * s, 25 + b * t, A); });
// the Goa party shirt
const flowers = (c) => canvas(512, 256, (g, w, h) => { let sd = 9; const r = () => (sd = (sd * 9301 + 49297) % 233280) / 233280; g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 22; i++) { const L = 22 + r() * 18; g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 6.28); g.fillStyle = ['#2f9a57', '#46b86a', '#1f7a4c', '#7fcf6a'][i % 4]; g.beginPath(); g.ellipse(0, 0, L, L * 0.34, 0, 0, 7); g.fill(); g.restore(); } for (let i = 0; i < 30; i++) { const x = r() * w, y = r() * h, R = 9 + r() * 8; g.fillStyle = ['#ffffff', '#ff5f8f', '#2f6fe0', '#ffd23f', '#ff8a3a'][i % 5]; for (let p = 0; p < 5; p++) { const a = p * 1.257; g.beginPath(); g.ellipse(x + Math.cos(a) * R * 0.7, y + Math.sin(a) * R * 0.7, R * 0.7, R * 0.46, a, 0, 7); g.fill(); } g.fillStyle = '#ffcf3a'; g.beginPath(); g.arc(x, y, R * 0.32, 0, 7); g.fill(); } });

// ───────── faces for the painted styles, with the eyes open and closed ─────────
const faces = new Map();
function faceMaps(style, c, big) {
  const key = [style, c.eyes, c.hair, c.lash, c.shades, big].join(), had = faces.get(key); if (had) return had;
  if (faces.size > 24) { const [k, old] = faces.entries().next().value; old.forEach(t => t.dispose()); faces.delete(k); }
  const W = big ? 1024 : 512, paint = (open) => canvas(W, W * 0.75, (g) => { g.scale(W / 1024, W / 1024); g.lineCap = 'round'; (style === 'anime' ? anime : story)(g, c, open); }), t = [paint(true), paint(false)]; faces.set(key, t); return t;
}
const curve = (g, w, col, ...p) => { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.moveTo(p[0], p[1]); p.length > 4 ? g.quadraticCurveTo(p[2], p[3], p[4], p[5]) : g.lineTo(p[2], p[3]); g.stroke(); }, dot = (g, col, x, y, a, b = a) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
function story(g, c, open) {
  const eye = blend(INK, c.eyes, 0.22);
  for (const s of [-1, 1]) {
    const x = 512 + s * 178, y = 428; dot(g, 'rgba(238,96,96,.5)', 512 + s * 292, y + 92, 58, 38); if (c.shades) continue;
    if (open) { dot(g, eye, x, y, 37, 56); dot(g, '#fff', x + 11, y - 21, 13, 17); } else curve(g, 15, eye, x - 40, y + 4, x, y + 34, x + 40, y + 4);
    curve(g, 15, c.hair, x - s * 36, y - 100, x, y - 120, x + s * 38, y - 100); if (c.lash && open) for (const k of [0, 1]) curve(g, 11, eye, x + s * 28, y - 32 + k * 18, x + s * 60, y - 52 + k * 24);
  }
  curve(g, 14, '#7a3030', 458, 552, 512, 602, 566, 552);
}
function anime(g, c, open) {
  for (const s of [-1, 1]) {
    const x = 512 + s * 205, y = 412; g.save(); g.translate(x, y); g.scale(1.2, 1.2); g.translate(-x, -y); dot(g, 'rgba(240,110,110,.42)', 512 + s * 305, y + 138, 62, 26);
    if (!c.shades) {
      if (open) {
        g.save(); g.beginPath(); g.moveTo(x - 82, y - 70); g.quadraticCurveTo(x, y - 142, x + 82, y - 70); g.quadraticCurveTo(x + 84, y + 60, x + 42, y + 104); g.quadraticCurveTo(x, y + 118, x - 42, y + 104); g.quadraticCurveTo(x - 84, y + 60, x - 82, y - 70); g.clip(); g.fillStyle = '#fff'; g.fillRect(x - 100, y - 150, 200, 300);
        const I = g.createLinearGradient(0, y - 105, 0, y + 105); I.addColorStop(0, '#2a1420'); I.addColorStop(0.45, c.eyes); I.addColorStop(1, light(c.eyes, 0.6)); g.fillStyle = I; g.beginPath(); g.ellipse(x - s * 5, y - 2, 66, 104, 0, 0, 7); g.fill(); dot(g, '#1a0c14', x - s * 5, y - 8, 27, 46); g.fillStyle = 'rgba(40,20,40,.28)'; g.fillRect(x - 100, y - 150, 200, 62); dot(g, '#fff', x + 25, y - 46, 23, 29); dot(g, '#fff', x - 30, y + 48, 12, 15); g.restore();
        curve(g, 24, '#1d1016', x - 86, y - 66, x, y - 146, x + 86, y - 66); if (c.lash) for (const k of [0, 1]) curve(g, 14, '#1d1016', x + s * (84 - k * 22), y - 74 - k * 22, x + s * (122 - k * 22), y - 102 - k * 26); curve(g, 7, '#1d1016', x - 36, y + 108, x, y + 119, x + 36, y + 108);
      } else { curve(g, 22, '#1d1016', x - 84, y + 34, x, y + 86, x + 84, y + 34); if (c.lash) curve(g, 13, '#1d1016', x + s * 82, y + 36, x + s * 116, y + 52); }
      curve(g, 13, c.hair, x - s * 58, y - 176, x + s * 10, y - 204, x + s * 70, y - 172);
    } g.restore();
  }
  g.fillStyle = '#a03040'; g.strokeStyle = '#5a1a24'; g.lineWidth = 8; g.beginPath(); g.moveTo(462, 600); g.quadraticCurveTo(512, 614, 562, 600); g.quadraticCurveTo(546, 662, 512, 662); g.quadraticCurveTo(478, 662, 462, 600); g.fill(); g.stroke();
}

// ───────── what each style is made of ─────────
const keep = (m, o = {}) => { m.userData = { keep: true, ...o }; return m; };
const GLOSS = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22 }));
const stuff = (style) => get('m-' + style, () => ({
  story: () => SOLID, paper: () => SOLID,
  doll: () => keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: knit(), bumpMap: knit(), bumpScale: 2 }), { plain: SOLID, tile: 0.22 }),
  clay: () => keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, bumpMap: thumb(), bumpScale: 1.5 }), { plain: SOLID, tile: 0.42 }),
  anime: () => keep(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: steps() })),
}[style]()));
const steps = () => get('steps', () => { const t = new THREE.DataTexture(new Uint8Array([185, 236, 255]), 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; t.userData = { keep: true }; return t; });
const LINE = () => get('line', () => { const m = keep(new THREE.MeshBasicMaterial({ color: '#2b1822', side: THREE.BackSide })); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0); mvPosition.xyz += normalize(normalMatrix * normal) * 0.0095; gl_Position = projectionMatrix * mvPosition;'); }; return m; });

// ───────── proportions. Heights inside `body` count from the waist, head parts count in head sizes ─────────
const P = {
  story: { hip: 0.38, up: 0.16, low: 0.12, leg: [0.086, 0.078, 0.076], lx: 0.098, foot: [0.17, 0.12, 0.25], body: [[0.001, -0.07], [0.205, -0.07], [0.236, -0.03], [0.222, 0.08], [0.19, 0.23], [0.165, 0.35], [0.1, 0.45], [0.05, 0.47]], z: 0.86, sh: 0.37, sx: 0.125, arm: [0.074, 0.073, 0.07], ua: 0.13, fa: 0.13, splay: 0.42, hand: 0.07, wave: 1.35, h: 0.375, hy: 0.79, locks: 17, lr: 1.02, neck: 0 },
  doll: { hip: 0.42, up: 0.16, low: 0.14, leg: [0.106, 0.098, 0.094], lx: 0.112, foot: [0.2, 0.14, 0.27], body: [[0.001, -0.1], [0.18, -0.09], [0.234, -0.03], [0.245, 0.08], [0.22, 0.23], [0.17, 0.35], [0.1, 0.42], [0.05, 0.44]], z: 0.88, sh: 0.35, sx: 0.15, arm: [0.088, 0.084, 0.08], ua: 0.15, fa: 0.15, splay: 0.4, hand: 0.085, wave: 1.35, h: 0.38, hy: 0.77, locks: 34, lr: 0.4, neck: 0 },
  clay: { hip: 0.42, up: 0.17, low: 0.15, leg: [0.09, 0.076, 0.07], lx: 0.104, foot: [0.19, 0.12, 0.3], body: [[0.001, -0.07], [0.19, -0.07], [0.236, -0.01], [0.23, 0.12], [0.2, 0.28], [0.165, 0.42], [0.1, 0.5], [0.05, 0.52]], z: 0.85, sh: 0.41, sx: 0.14, arm: [0.074, 0.063, 0.057], ua: 0.19, fa: 0.19, splay: 0.3, hand: 0.078, wave: 1.65, h: 0.33, hy: 0.81, locks: 9, lr: 1.5, neck: 0 },
  paper: { hip: 0.52, up: 0.22, low: 0.2, leg: [0.086, 0.07, 0.058], lx: 0.09, foot: [0.13, 0.1, 0.25], body: [[0.001, -0.09], [0.215, -0.09], [0.22, -0.07], [0.185, 0.15], [0.145, 0.4], [0.09, 0.5], [0.05, 0.52]], z: 0.82, sh: 0.415, sx: 0.125, arm: [0.064, 0.055, 0.05], ua: 0.18, fa: 0.18, splay: 0.24, hand: 0.054, wave: 1.75, h: 0.29, hy: 0.77, locks: 11, lr: 1.15, neck: 0.05 },
  anime: { hip: 0.58, up: 0.25, low: 0.23, leg: [0.082, 0.062, 0.05], lx: 0.076, foot: [0.115, 0.09, 0.23], body: [[0.001, -0.06], [0.16, -0.06], [0.178, -0.02], [0.168, 0.1], [0.15, 0.2], [0.148, 0.3], [0.128, 0.4], [0.075, 0.46], [0.05, 0.48]], z: 0.8, sh: 0.365, sx: 0.112, arm: [0.055, 0.047, 0.041], ua: 0.17, fa: 0.17, splay: 0.2, hand: 0.046, wave: 1.75, h: 0.31, hy: 0.74, locks: 15, lr: 1, neck: 0.045 },
};
const DRESS = [[0.001, -0.11], [0.2, -0.11], [0.212, -0.08], [0.165, 0.08], [0.134, 0.19], [0.146, 0.3], [0.128, 0.4], [0.075, 0.46], [0.05, 0.48]];
const SHAPE = {
  story: (v) => { const t = Math.max(0, -v.y); v.x *= 1.12 * (1 + 0.05 * t); v.y *= 0.92; }, doll: (v) => { v.x *= 1.06; v.y *= 0.95; }, anime: (v) => { const t = Math.max(0, -v.y); v.x *= 1 - 0.42 * t * t; v.z *= 1 - 0.14 * t; if (v.y < 0) v.y *= 1.04; },
  clay: (v) => { v.x *= 1.05 + 0.12 * Math.max(0, -v.y); v.y *= 1.02; v.x += 0.02 * Math.sin(v.y * 7); v.z += 0.02 * Math.sin(v.x * 6 + 1); }, paper: (v) => { v.x *= 1 - 0.22 * Math.max(0, -v.y); },
};

export function buildPerson(cfg, { lite = false } = {}) {
  const style = STYLES.includes(cfg.style) ? cfg.style : 'story', S = P[style], isAnime = style === 'anime', clay = style === 'clay', paper = style === 'paper', doll = style === 'doll', isStory = style === 'story', mat = stuff(style), tile = mat.userData.tile || 0;
  const costume = cfg.costume || 'bear', bob = costume === 'bob', office = costume === 'office', tropical = costume === 'tropical', elf = costume === 'elf', deer = costume === 'reindeer', hooded = !bob && !office && !tropical && !elf, bare = office || tropical, long = cfg.hairStyle === 'long';
  const c = { skin: cfg.skin || '#f3c6a2', hair: cfg.hair || '#2a1b14', top: cfg.shirt || '#d94141', pants: cfg.pants || '#2b2a33', shoes: cfg.shoes || '#fbfaf7', eyes: cfg.eyes || '#6a4330' }, topD = dark(c.top, 0.8), nose = blend(c.skin, '#d06a50', 0.16);
  const seg = (n) => Math.max(paper ? 4 : 6, Math.round(n * (paper ? 0.28 : lite ? 0.55 : 0.8)));

  // ── a pile of parts that becomes one mesh on `node`. k = how big one unit is
  const lines = []; let tris = 0;
  function pile(node, k = 1) {
    const soft = [], shiny = [];
    const put = (g, col, x = 0, y = 0, z = 0, s = 1, r = null, uv = null, shine = false) => {
      if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
      const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r || [0, 0, 0]))), Array.isArray(s) ? V(...s) : V(s, s, s)); g.applyMatrix4(m); if (k !== 1) g.scale(k, k, k);
      if (paper) { const f = g.toNonIndexed(); f.computeVertexNormals(); f.setIndex(Array.from({ length: f.attributes.position.count }, (_, i) => i)); g = f; }
      if (tile && !shine) { const u = g.attributes.uv, a = Math.max(1, Math.round((uv?.[0] || 0.4) * k / tile)), b = Math.max(1, (uv?.[1] || 0.4) * k / tile); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * a, u.getY(i) * b); } else g.deleteAttribute('uv');
      const n = g.attributes.position.count, q = C(col), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = q.r; a[i * 3 + 1] = q.g; a[i * 3 + 2] = q.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); (shine ? shiny : soft).push(g);
    };
    const b = {
      put,
      ball(r, col, x = 0, y = 0, z = 0, s = 1, rot = null, shine = false) { const R = r * k, n = R < 0.035 ? 11 : R < 0.08 ? 16 : R < 0.2 ? 24 : 36; put(new THREE.SphereGeometry(r, seg(n), Math.max(4, seg(n * 0.72))), col, x, y, z, s, rot, [6.28 * r, 3.14 * r], shine); },
      ring(r, t, col, x = 0, y = 0, z = 0, s = 1, rot = [Q, 0, 0], shine = false) { put(new THREE.TorusGeometry(r, t, paper ? 5 : seg(12), paper ? 10 : seg(34)), col, x, y, z, s, rot, [6.28 * r, 6.28 * t], shine); },
      box(w, h, d, r, col, x, y, z, rot = null, shine = false) { put(paper ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, Math.max(w, h, d) < 0.13 ? 1 : lite ? 2 : 3, Math.min(r, w / 2.05, h / 2.05, d / 2.05)), col, x, y, z, 1, rot, [w * 2, h], shine); },
      cyl(r0, r1, h, col, x, y, z, rot = null, s = 1, n = 28, shine = false) { put(new THREE.CylinderGeometry(r0, r1, h, paper ? Math.min(n, 9) : n), col, x, y, z, s, rot, [6.28 * r1, h], shine); },
      cone(r, h, col, x, y, z, rot = null, s = 1, n = 18) { put(new THREE.ConeGeometry(r, h, paper ? 5 : n), col, x, y, z, s, rot, [6.28 * r, h]); },
      // a tube through points that gets thicker and thinner on the way: arms, legs, hair, hats, horns
      tube(pts, rad, col, { n = 14, m = 12, ends = 3 } = {}) {
        const cv = new THREE.CatmullRomCurve3(pts.map(q => V(...q))), a = Math.max(paper ? 4 : 3, seg(n)), e = paper ? (m > 20 ? 9 : 5) : seg(m), g = new THREE.TubeGeometry(cv, a, 1, e), p = g.attributes.position, v = V(), at = (t) => { const u = t * (rad.length - 1), i = Math.min(rad.length - 2, u | 0), f = u - i; return mix(rad[i], rad[i + 1], f * f * (3 - 2 * f)); };
        for (let i = 0; i <= a; i++) { const c0 = cv.getPointAt(i / a), r = at(i / a); for (let j = 0; j <= e; j++) { const o = i * (e + 1) + j; v.fromBufferAttribute(p, o).sub(c0).multiplyScalar(r).add(c0); p.setXYZ(o, v.x, v.y, v.z); } }
        put(g, col, 0, 0, 0, 1, null, [cv.getLength(), 6.28 * Math.max(...rad)]); if (ends & 1) b.ball(rad[0], col, ...pts[0]); if (ends & 2) b.ball(rad[rad.length - 1], col, ...pts[pts.length - 1]);
      },
      done() {
        for (const [list, m] of [[soft, mat], [shiny, GLOSS]]) { if (!list.length) continue; const g = mergeGeometries(list); list.forEach(q => q.dispose()); tris += g.index.count / 3; mesh(node, g, m); }
      },
    }; return b;
  }
  function mesh(node, g, m, solo = false) {                        // solo = keep it apart when a game melts the whole character into one piece
    const o = new THREE.Mesh(g, m); o.castShadow = !solo; o.receiveShadow = !solo; if (solo) o.userData.solo = 1; node.add(o);
    if (isAnime && m !== GLOSS && !m.transparent) { const l = new THREE.Mesh(g, LINE()); l.userData.solo = l.userData.line = 1; l.raycast = () => {}; node.add(l); lines.push(l); } return o;
  }
  const lathe = (pr) => new THREE.LatheGeometry(new THREE.SplineCurve(pr.map(q => new THREE.Vector2(...q))).getPoints(paper ? 6 : lite ? 18 : 28), paper ? 9 : seg(40));

  // ── legs
  const root = new THREE.Group(), body = new THREE.Group(), pelvis = new THREE.Group(), spine = new THREE.Group(); root.add(body); body.add(pelvis, spine); pelvis.position.y = S.hip; spine.position.y = S.hip + 0.02;
  const joint = (x, y, z, par) => { const g = new THREE.Group(); g.position.set(x, y, z); par.add(g); return g; }, legs = [], arms = [], drop = S.hip - S.up - S.low, F = S.foot;
  let b = pile(pelvis); b.ball(S.leg[0] * 1.5, c.pants, 0, 0.01, 0, [1.05, 0.7, 0.8]); const back = -S.body[3][0] * S.z * 0.95;
  if (costume === 'bunny') b.ball(0.075, FUR, 0, 0.1, back - 0.02); else if (deer) b.ball(0.058, CREAM, 0, 0.1, back - 0.01); else if (costume === 'bear' || costume === 'tiger') b.ball(0.055, c.top, 0, 0.1, back - 0.01); b.done();
  for (const s of [-1, 1]) {
    const thigh = joint(S.lx * s, 0, 0, pelvis), knee = joint(0, -S.up, 0, thigh), ankle = joint(0, -S.low, 0, knee); b = pile(thigh); b.tube([[0, 0, 0], [0, -S.up * 0.5, 0.004], [0, -S.up, 0]], S.leg.slice(0, 2), c.pants, { n: 6 }); if (tropical) b.ring(S.leg[1] * 1.12, 0.018, c.pants, 0, -S.up * 0.8, 0); b.done();
    b = pile(knee); b.tube([[0, 0, 0], [0, -S.low * 0.5, 0], [0, -S.low, 0]], S.leg.slice(1), tropical ? c.skin : c.pants, { n: 5 });
    if (!bare) { const top = -S.low * 0.38, r = S.leg[2]; b.tube([[0, -S.low - 0.02, 0], [0, top, 0]], [r * 1.3, r * 1.34], c.shoes, { n: 3, ends: 0 }); b.ring(r * 1.28, r * 0.38, elf ? GOLD : FUR, 0, top, 0); } b.done();
    b = pile(ankle); b.box(F[0], F[1], F[2], F[1] * 0.46, c.shoes, 0, F[1] / 2 - drop + 0.012, F[2] * 0.17); b.cyl(0.5, 0.5, 0.028, dark(c.shoes, 0.72), 0, 0.015 - drop, F[2] * 0.17, null, [F[0] * 1.07, 1, F[2] * 1.05]); if (elf) b.ball(0.035, GOLD, 0, F[1] - drop + 0.02, F[2] * 0.66); b.done(); ankle.rotation.y = s * 0.12; legs.push({ thigh, knee, ankle });
  }

  // ── body
  const BD = isAnime && (bob || elf) ? DRESS : S.body, front = (y) => { for (let i = 1; i < BD.length - 1; i++) if (y <= BD[i + 1][1]) return mix(BD[i][0], BD[i + 1][0], Math.max(0, (y - BD[i][1]) / (BD[i + 1][1] - BD[i][1]))) * S.z; return 0.05; }, hem = BD[1];
  b = pile(spine); const shell = lathe(BD); shell.scale(1, 1, S.z); const print = tropical ? flowers(c.top) : bob && (isStory || isAnime) ? flakes(c.top) : null;
  if (print) { shell.rotateY(Math.PI); print.userData = {}; print.wrapS = print.wrapT = THREE.RepeatWrapping; if (tropical) print.repeat.set(2, 1); else print.offset.y = isAnime ? 0.14 : 0.1; const o = mesh(spine, shell, isAnime ? new THREE.MeshToonMaterial({ map: print, gradientMap: steps() }) : new THREE.MeshStandardMaterial({ map: print, roughness: 0.82 }), true); o.castShadow = o.receiveShadow = true; } else b.put(shell, c.top, 0, 0, 0, 1, null, [6.28 * BD[2][0], 0.55]);
  b.ring(hem[0] * 0.99, isStory ? 0.034 : 0.022, isStory && !bare ? FUR : topD, 0, hem[1] + 0.012, 0, [1, S.z, 1]);
  if (S.neck) b.tube([[0, S.sh, 0], [0, S.hy - S.h * 0.75, 0.004]], [S.neck * 1.15, S.neck], c.skin, { n: 3, ends: 0 });
  const neckY = S.sh + { story: 0.05, doll: 0.055, clay: 0.05, paper: 0.06, anime: 0.075 }[style], neckR = { story: 0.16, doll: 0.14, clay: 0.16, paper: 0.115, anime: 0.095 }[style], thick = { story: 0.055, doll: 0.05, clay: 0.055, paper: 0.045, anime: 0.036 }[style];
  if (deer || costume === 'bear') { const y = mix(hem[1], S.sh, 0.42), r = BD[3][0] * 0.62; b.ball(r, deer ? CREAM : light(c.top, 0.55), 0, y, front(y) - r * 0.2, [1, 0.95, 0.34]); }
  else if (hooded) { b.box(BD[3][0] * 1.05, 0.12, 0.05, 0.024, topD, 0, 0.07, front(0.07) - 0.012); for (const s of [-1, 1]) { const y = S.sh - 0.06; b.tube([[0.045 * s, y + 0.05, front(y + 0.05) + 0.012], [0.048 * s, y - 0.05, front(y - 0.05) + 0.016]], [0.01, 0.01], FUR, { n: 3, m: 6 }); b.ball(0.017, FUR, 0.048 * s, y - 0.06, front(y - 0.06) + 0.018); } }
  if (bob) {                                                        // a scarf in the other Christmas colour
    const hsl = C(c.top).getHSL({}), sc = hsl.s > 0.2 && hsl.h > 0.22 && hsl.h < 0.5 ? '#c8383c' : '#2f7a55'; b.ring(neckR, thick, sc, 0, neckY, 0.006, [1, 0.92, 1], [Q + 0.12, 0, 0]); const x = neckR * 0.7, y1 = neckY - 0.13, y2 = neckY - 0.25; b.tube([[x * 0.8, neckY, neckR * 0.85], [x, y1, front(y1) + thick * 0.5], [x * 1.1, y2, front(y2) + thick * 0.45]], [thick * 0.8, thick * 0.85, thick * 0.95], sc, { n: 8 });
    if (clay || doll) { for (let i = 0; i < 13; i++) { const a = (i - 6) * 0.24, y = 0.0 + (i % 2) * 0.035, r = front(y) / S.z; b.ball(0.017, FUR, Math.sin(a) * r, y, Math.cos(a) * r * S.z); } for (const y of [0.11, 0.21]) b.cyl(0.027, 0.027, 0.018, GOLD, -0.02, y, front(y) + 0.004, [Q - 0.12, 0, 0], 1, 16, true); }
  }
  if (office) {
    const tie = cfg.tie || '#141317', y0 = S.sh + 0.01, y1 = 0.05; b.ring(neckR * 0.86, thick * 0.62, light(c.top, 0.3), 0, neckY - 0.01, 0.01, [1, 0.95, 1], [Q + 0.22, 0, 0]); b.ball(0.032, tie, 0, y0, front(y0) + 0.022, [1, 0.9, 0.7]); b.tube([[0, y0 - 0.01, front(y0) + 0.014], [0, mix(y0, y1, 0.5), front(mix(y0, y1, 0.5)) + 0.012], [0, y1, front(y1) + 0.01]], [0.02, 0.032, 0.04], tie, { n: 7, m: 8 }); b.ring(hem[0] * (paper ? 1.05 : 0.99), 0.026, '#1b181d', 0, hem[1] + 0.02, 0, [1, S.z, 1]); b.box(0.07, 0.05, 0.02, 0.008, '#d9dde3', 0, hem[1] + 0.02, front(hem[1] + 0.02) + 0.03, null, true);
  }
  if (tropical) { const y = S.sh - 0.01; b.ball(0.075, c.skin, 0, y, front(y) - 0.012, [0.85, 0.8, 0.4]); b.ring(neckR * 0.95, 0.011, GOLD, 0, neckY - 0.06, front(neckY - 0.06) * 0.35, [1, 1.05, 1], [Q + 0.6, 0, 0], true); }
  if (elf) { b.ring(neckR, thick * 0.9, FUR, 0, neckY - 0.01, 0, [1, 0.92, 1]); const y = isAnime ? 0.12 : 0.06, r = front(y) / S.z; b.ring(r, 0.026, '#3a2418', 0, y, 0, [1, S.z, 1]); b.box(0.085, 0.066, 0.026, 0.01, GOLD, 0, y, front(y) + 0.022, null, true); }
  b.done();

  // ── arms and hands
  for (const s of [-1, 1]) {
    const hang = joint(S.sx * s, S.sh, 0, spine), sh = joint(0, 0, 0, hang), elbow = joint(0, -S.ua, 0, sh), w = S.hand, end = -S.fa + w * 0.4, sleeve = bare ? c.skin : c.top; hang.rotation.z = S.splay * s;
    b = pile(sh); b.tube([[0, 0, 0], [0, -S.ua * 0.5, 0], [0, -S.ua, 0]], S.arm.slice(0, 2), c.top, { n: 5 }); if (bare) b.ring(S.arm[1] * 0.95, S.arm[1] * 0.3, office ? light(c.top, 0.2) : c.top, 0, -S.ua * 0.94, 0); b.done();
    b = pile(elbow); const thin = bare ? 0.86 : 1; b.tube([[0, 0, 0], [0, end * 0.5, 0], [0, end, 0]], [S.arm[1] * thin, S.arm[2] * thin], sleeve, { n: 5 }); if (!bare) b.ring(S.arm[2] * 0.96, S.arm[2] * 0.36, isStory || elf ? FUR : topD, 0, end, 0);
    const hc = doll && !bare ? (deer ? dark(c.top, 0.6) : c.shoes) : c.skin, y = end - w * 0.85; b.ball(w, hc, 0, y, 0, [0.72, 1.12, 0.9]); b.ball(w * 0.42, hc, -s * w * 0.15, y + w * 0.25, w * 0.8, [0.8, 1.2, 0.8]);
    if (isAnime && !lite) for (const f of [-1, 0, 1]) b.tube([[0, y - w * 0.4, f * w * 0.42], [0, y - w * 1.65, f * w * 0.5]], [w * 0.3, w * 0.24], hc, { n: 3, m: 7, ends: 2 }); b.done(); arms.push({ sh, elbow, s });
  }

  // ── head
  const h = S.h, head = joint(0, S.hy, 0, spine), ears = joint(0, 0, 0, head), hat = joint(0, 0, 0, head), eyes = [], K = SHAPE[style], bend = (g) => { const a = g.attributes.position, v = V(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); K(v); a.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
  const at = (az, y, r) => { const v = V(Math.sin(az) * r, y, Math.cos(az) * r); K(v); return [v.x, v.y, v.z]; }, side = at(Q, -0.1, 1)[0], lash = cfg.lashes !== false;
  b = pile(head, h); b.put(bend(new THREE.SphereGeometry(1, paper ? 12 : seg(44), paper ? 9 : seg(32))), c.skin, 0, 0, 0, 1, null, [6.28, 3.14]);
  if (deer) b.ball(0.135, '#d8262e', 0, clay ? -0.12 : -0.18, 1, 1, null, !doll); else b.ball(clay ? 0.17 : paper ? 0.1 : isAnime ? 0.032 : 0.062, doll ? nose : c.skin, 0, isAnime ? -0.2 : -0.16, isAnime ? 0.97 : clay ? 1.03 : 0.99);
  if (bare) for (const s of [-1, 1]) { b.ball(0.2, c.skin, side * s * 0.98, -0.1, 0, [0.5, 1, 0.75]); if (tropical) b.ring(0.07, 0.018, GOLD, side * s * 1.03, -0.33, 0.03, 1, [0, Q, 0], true); }
  if (elf) for (const s of [-1, 1]) b.cone(0.2, 0.46, c.skin, (side + 0.2) * s, 0.0, 0.05, [0, 0, -1.15 * s], [1, 1, 0.55], 12);
  if (tropical) {                                                   // sunglasses
    for (const s of [-1, 1]) { b.cyl(0.25, 0.25, 0.05, '#121016', 0.35 * s, 0.0, 0.97, [Q, 0.32 * s, 0], 1, 26, true); b.ring(0.25, 0.03, '#2a2a30', 0.35 * s, 0.0, 0.98, 1, [0, 0.32 * s, 0], true); b.tube([[0.6 * s, 0.03, 0.85], [side * s, 0.03, 0.05]], [0.025, 0.025], '#2a2a30', { n: 3, m: 6 }); b.tube([[0.2 * s, 0.36, 0.95], [0.36 * s, 0.4, 0.9], [0.52 * s, 0.34, 0.82]], [0.035, 0.045, 0.03], c.hair, { n: 6, m: 7 }); } b.tube([[-0.11, 0.03, 1.02], [0.11, 0.03, 1.02]], [0.026, 0.026], '#2a2a30', { n: 2, m: 6 });
  }
  if (isStory || isAnime) {
    const [open, shut] = faceMaps(style, { eyes: c.eyes, hair: c.hair, lash, shades: tropical }, !lite), g = bend(new THREE.SphereGeometry(1.006, seg(40), seg(30), Q - 0.95, 1.9, 0.9, 1.4)); g.scale(h, h, h);
    const m = new THREE.MeshStandardMaterial({ map: open, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), o = mesh(head, g, m, true); o.renderOrder = 1; let y = 1; if (!tropical) eyes.push({ scale: { get y() { return y; }, set y(v) { y = v; m.map = v < 0.45 ? shut : open; } } });
  } else {                                                          // eyes, brows, cheeks and mouth made of little parts
    for (const s of [-1, 1]) {
      if (!tropical) {
        const e = new THREE.Group(), q = pile(e, h); head.add(e); if (!clay) eyes.push(e); e.position.set((clay ? 0.3 : 0.345) * s * h, (clay ? 0.2 : 0.03) * h, (clay ? 0.86 : 0.93) * h); if (!clay) e.rotation.y = 0.33 * s;
        if (clay) { q.ball(0.25, '#fbf8f2', 0, 0, 0, 1, null, true); q.ball(0.13, c.eyes, -0.03 * s, -0.02, 0.165, [1, 1, 0.7], null, true); q.ball(0.075, '#150e12', -0.032 * s, -0.02, 0.235, [1, 1, 0.45], null, true); const lid = new THREE.Group(), l = pile(lid, h); e.add(lid); lid.rotation.x = -0.12; l.put(new THREE.SphereGeometry(0.268, seg(24), seg(12), 0, 7, 0, 1.15), c.skin); l.done(); let y = 1; eyes.push({ scale: { get y() { return y; }, set y(v) { y = v; lid.rotation.x = mix(1.8, -0.12, Math.min(1, v)); } } }); if (lash) for (const a of [0.5, 0.85]) q.tube([[Math.sin(a) * 0.24 * s, 0.13, 0.17], [Math.sin(a) * 0.4 * s, 0.24, 0.2]], [0.02, 0.012], INK, { n: 2, m: 6 }); }
        else if (doll) { const k = blend('#17131a', c.eyes, 0.3); q.cyl(0.15, 0.15, 0.07, k, 0, 0, 0.01, [Q, 0, 0], 1, 26, true); q.ring(0.122, 0.03, k, 0, 0, 0.045, 1, [0, 0, 0], true); for (const [u, v] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) q.ball(0.02, FUR, u * 0.036, v * 0.036, 0.05, [1, 1, 0.5]); if (lash) for (const v of [0, 1]) q.tube([[0.13 * s, 0.08 + v * 0.06, 0.02], [0.23 * s, 0.13 + v * 0.09, 0]], [0.014, 0.01], INK, { n: 2, m: 6 }); }
        else { q.ball(0.1, blend(INK, c.eyes, 0.25), 0, 0, 0, [0.85, 1.25, 0.5], null, true); if (lash) q.tube([[0.06 * s, 0.09, 0.02], [0.16 * s, 0.15, -0.02]], [0.018, 0.012], INK, { n: 2, m: 5 }); } q.done();
        if (clay) b.tube([[0.15 * s, 0.5, 0.92], [0.3 * s, 0.56 + (s > 0 ? 0.03 : 0), 0.89], [0.45 * s, 0.5, 0.8]], [0.035, 0.05, 0.035], c.hair, { n: 6, m: 7 }); else b.tube([[0.22 * s, 0.25, 0.965], [0.34 * s, 0.29, 0.925], [0.46 * s, 0.24, 0.865]], doll ? [0.014, 0.018, 0.014] : [0.025, 0.03, 0.022], doll ? INK : c.hair, { n: 6, m: 6 });
      }
      if (!clay) b.ball(0.13, doll ? '#e8706a' : '#e2766e', 0.5 * s * (doll ? 1.04 : 1), -0.24, 0.79 + (doll ? 0.015 : 0), [1, doll ? 0.95 : 0.6, 0.25], [0, 0.55 * s, 0]);
    }
    if (clay) { b.ball(0.24, '#5a1f22', 0, -0.52, 0.8, [1, 0.42, 0.42], [0.45, 0, 0]); b.ball(0.2, '#fffaf0', 0, -0.475, 0.852, [0.98, 0.2, 0.3], [0.45, 0, 0]); b.ball(0.11, '#d9626a', 0, -0.585, 0.83, [1, 0.3, 0.4], [0.6, 0, 0]); }
    else b.tube(doll ? [[-0.2, -0.37, 0.91], [0, -0.47, 0.885], [0.2, -0.37, 0.91]] : [[-0.13, -0.42, 0.87], [0, -0.49, 0.86], [0.13, -0.42, 0.87]], doll ? [0.018, 0.02, 0.018] : [0.022, 0.028, 0.022], INK, { n: 8, m: 6 });
  }

  // ── hoods, hair and hats
  const e = pile(ears, h);
  if (hooded) {
    const OP = 1.08, HR = doll ? 1.17 : 1.19, wide = isAnime || paper ? [1.02, 1.04, 1] : [1.08, 0.98, 1], g = new THREE.SphereGeometry(HR, paper ? 12 : seg(40), paper ? 8 : seg(26), 0, Math.PI * 2, OP, Math.PI - OP); g.rotateX(Q); if (paper) { const q = g.clone(); q.index.array.reverse(); b.put(q, dark(c.top, 0.6), 0, 0.03, -0.1, wide); } b.put(g, c.top, 0, 0.03, -0.1, wide, null, [7.4, 2.4]); b.ring(HR * Math.sin(OP), 0.13, costume === 'tiger' ? FUR : topD, 0, 0.03, -0.1 + HR * Math.cos(OP), wide, [0, 0, 0]);
    for (const [x, y, r] of [[-0.3, 0.74, 0.5], [0, 0.8, 0.1], [0.3, 0.73, -0.4]]) b.ball(0.25, c.hair, x, y, 0.62, [1.2, 0.7, 0.7], [0, 0, r]);
    if (long) for (const s of [-1, 1]) b.tube([[0.66 * s, 0.35, 0.72], [0.8 * s, -0.25, 0.8], [0.76 * s, -0.8, 0.82], [0.62 * s, -1.2, 0.74]], [0.12, 0.17, 0.17, 0.05], c.hair, { n: 12, m: 10 });
    const pink = cfg.innerEar || (costume === 'bear' ? light(c.top, 0.55) : '#ffc4d2');
    for (const s of [-1, 1]) {
      if (deer) { const an = '#c9a27a'; e.tube([[0.4 * s, 1, -0.1], [0.62 * s, 1.45, -0.14], [0.6 * s, 1.95, -0.1]], [0.095, 0.08, 0.05], an, { n: 9, m: 9 }); e.tube([[0.58 * s, 1.34, -0.13], [0.86 * s, 1.5, -0.1], [0.98 * s, 1.78, -0.08]], [0.07, 0.06, 0.045], an, { n: 7, m: 8 }); e.ball(0.27, c.top, 1.08 * s, 0.78, -0.12, [1.25, 0.6, 0.42], [0, 0, 0.35 * s]); e.ball(0.17, CREAM, 1.12 * s, 0.77, -0.03, [1.25, 0.55, 0.3], [0, 0, 0.35 * s]); }
      else if (costume === 'bunny') { e.ball(0.5, c.top, 0.42 * s, 1.55, -0.12, [0.38, 1.1, 0.24], [0, 0, -0.16 * s]); e.ball(0.4, pink, 0.42 * s, 1.55, -0.035, [0.26, 1.05, 0.14], [0, 0, -0.16 * s]); }
      else if (costume === 'cat') { e.cone(0.36, 0.62, c.top, 0.62 * s, 1.1, -0.1, [0, 0, -0.38 * s], [1, 1, 0.5]); e.cone(0.21, 0.4, pink, 0.61 * s, 1.07, 0.02, [0, 0, -0.38 * s], [1, 1, 0.35]); }
      else { e.ball(0.32, c.top, 0.82 * s, 0.88, -0.12, [1, 1, 0.6]); e.ball(0.2, costume === 'tiger' ? FUR : pink, 0.83 * s, 0.88, 0.04, [1, 1, 0.35]); }
      if (costume === 'tiger') for (const f of [-0.12, 0.4, 0.95]) { const p = [0.16, 0.5, 0.85].map(t => [HR * 1.0 * Math.sin(t) * s * wide[0], HR * Math.cos(t) * Math.cos(f) * wide[1] + 0.03, -HR * Math.cos(t) * Math.sin(f) - 0.1]); b.tube(p, [0.03, 0.075, 0.015], dark(c.top, 0.62), { n: 7, m: 8 }); }
    }
  } else if (office) {                                              // short hair, combed to one side
    b.put(bend(new THREE.SphereGeometry(1.06, seg(36), seg(12), 0, 7, 0, 1.05)), c.hair, 0, 0.02, -0.05, 1, null, [6.6, 1.1]); b.put(bend(new THREE.SphereGeometry(1.05, seg(36), seg(10), Q + 1.25, Math.PI * 2 - 2.5, 0.9, 0.85)), c.hair, 0, 0.02, -0.04, 1, null, [6.6, 0.9]);
    for (let i = 0; i < 6; i++) { const u = i / 5; b.tube([at(-0.62 + u * 0.25, 0.82, 0.68), at(-0.3 + u * 0.6, 0.93 + 0.07 * Math.sin(u * 3), 0.72), at(-0.3 + u * 1.25, 0.7 - 0.12 * u, 0.86)], [0.13, 0.2, 0.09], c.hair, { n: 10, m: 10 }); }
  } else if (tropical) {                                            // combed up and back
    b.put(bend(new THREE.SphereGeometry(1.05, seg(36), seg(12), 0, 7, 0, 1.0)), c.hair, 0, 0.02, -0.07, 1, null, [6.6, 1.1]); b.put(bend(new THREE.SphereGeometry(1.04, seg(36), seg(10), Q + 1.35, Math.PI * 2 - 2.7, 0.85, 0.85)), light(c.hair, 0.08), 0, 0.02, -0.04, 1, null, [6.6, 0.9]);
    for (let i = 0; i < 6; i++) { const x = (i / 5 - 0.5) * 1.1, d = 1 - x * x * 0.7; b.tube([[x * 0.95, 0.66 * d + 0.06, 0.82 * d], [x, 1.12 * d + 0.05, 0.74 * d], [x * 0.95, 1.2 * d, 0.1], [x * 0.8, 0.86, -0.62]], [0.1, 0.2, 0.2, 0.1], c.hair, { n: 12, m: 10 }); }
  } else {                                                          // a bob made of locks, short or long
    if (paper || clay) b.ball(0.6, c.hair, 0, 0.6, -0.06, [1.25, 0.9, 1.2]); const n = lite && !paper ? Math.ceil(S.locks * 0.7) : S.locks, lr = S.lr * (n < S.locks ? 1.22 : 1), end = long ? -1.2 : -0.78, tip = isAnime ? 0.015 : 0.07;
    b.put(bend(new THREE.SphereGeometry(1.06, seg(36), seg(12), 0, 7, 0, 1.12)), c.hair, 0, 0.02, -0.05, 1, null, [6.6, 1.2]); b.put(bend(new THREE.SphereGeometry(1.06, seg(36), seg(14), Q + 1.05, Math.PI * 2 - 2.1, 0.9, 1.25)), c.hair, 0, 0.02, -0.05, 1, null, [5, 1.3]);
    for (let i = 0; i < n; i++) { const a = mix(1.12, Math.PI * 2 - 1.12, i / (n - 1)), j = Math.sin(i * 7.3) * 0.05; b.tube([at(a, 0.98, 0.25), at(a, 0.72, 0.8), at(a, 0.1, 1.08), at(a + j, end * 0.58, 1.09), at(a + j * 0.5, end + j, long ? 1.0 : 0.9)], [0.12 * lr, 0.2 * lr, 0.21 * lr, 0.2 * lr, tip * lr], c.hair, { n: 14, m: doll ? 6 : 10, ends: 2 }); }
    const m = doll ? (lite ? 11 : 17) : clay ? 5 : 9; for (let i = 0; i < m; i++) { const u = i / (m - 1), a = mix(-1.02, 1.02, u); if (isAnime) { const st = -0.45 + u * 0.35, y = 0.52 - 0.2 * Math.abs(u - 0.3) - (u > 0.85 ? 0.12 : 0); b.tube([at(st, 0.98, 0.3), at(mix(st, a, 0.55), 0.8, 0.72), at(mix(st, a, 0.9), 0.62, 0.92), at(a, y, 1)], [0.1, 0.18, 0.15, 0.012], c.hair, { n: 10, m: 9 }); } else b.tube([at(a * 0.6, 0.98, 0.3), at(a * 0.9, 0.8, 0.72), at(a, doll ? 0.42 : 0.5 - Math.abs(a) * 0.06, 1)], clay ? [0.14, 0.26, 0.2] : doll ? [0.06, 0.085, 0.035] : [0.1, 0.17, 0.125], c.hair, { n: 8, m: doll ? 6 : 10 }); }
  }
  const cap = (q, col, tall) => { q.ring(0.97, 0.19, FUR, 0, 0, 0, [isAnime || paper ? 1.0 : 1.06, 1, 1.25]); q.tube(tall ? [[0, 0, 0], [0, 0.55, -0.02], [0.06, 1.15, -0.08], [0.3, 1.6, -0.08]] : [[0, 0, 0], [0.02, 0.45, -0.02], [0.2, 0.92, -0.05], [0.72, 1.08, 0], [1.12, 0.66, 0.05]], tall ? [0.98, 0.68, 0.34, 0.07] : [0.98, 0.78, 0.43, 0.22, 0.08], col, { n: 22, m: 26, ends: 0 }); q.ball(0.22, tall ? GOLD : FUR, ...(tall ? [0.33, 1.7, -0.08] : [1.16, 0.5, 0.06])); };
  if (elf) { const g = new THREE.Group(); g.position.set(0, 0.7 * h, -0.08 * h); g.rotation.set(-0.16, 0, -0.06); ears.add(g); const q = pile(g, h * (clay ? 1.12 : 1)); cap(q, c.top, true); q.done(); }
  b.done(); e.done();
  hat.visible = false; { const k = hooded ? 0.56 : tropical ? 0.82 : clay ? 1.05 : 0.93; hat.position.set(hooded ? 0.04 * h : 0, (hooded ? 1.13 : tropical ? 0.9 : clay ? 0.76 : 0.7) * h, (hooded ? 0 : tropical ? -0.28 : -0.08) * h); hat.rotation.set(tropical ? -0.35 : -0.16, 0, -0.1); hat.userData.r = h * k; const q = pile(hat, h * k); if (!elf) cap(q, '#cf2a30', false); q.done(); }   // the host always wears one; everybody at the reveal
  // sitY = how far the body moves down (or up) when sitting, so that everybody sits on the chair and not above it
  return { style, root, body, pelvis, spine, legs, arms, head, eyes, hairBack: ears, hat, noHat: elf, lines, tris, sitY: 0.44 - S.hip, wave: S.wave, headY: S.hip + 0.02 + S.hy, reach: S.fa };
}
