// Secret Santa house: the little birthday house, now a snowy online Secret Santa for up to 10 friends.
// The house, the walking and the characters are built in code (Three.js). People, chat, hints and the
// draw come from the server (src/house-room.js). The DOM panels live in ui.js.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { createUI } from './ui.js?v=26';
import { buildPlaza, HALL, LIFT, FC, PLAZA_R } from './plaza.js?v=26';
import { roofAt } from './annex.js?v=26';
import { STATUE, HAIL } from './statue.js?v=26';
import { createGames } from './games.js?v=26';
import { createTabletop } from './tabletop.js?v=26';
import { DRINKS, mug as mugShape } from './lounge.js?v=26';
import { createLoungeUI } from './lounge-ui.js?v=26';
import { createLift } from './lift.js?v=26';
import { createFlair } from './flair.js?v=26';
import { createStargaze, buildDeck, toWorld, DECK, POSTS } from './stargaze.js?v=26';
import { bakeChar, batch, dispose } from './kit3d.js?v=26';
import { buildPerson } from './people.js?v=26';
import { buildCamp, inCampLand, onCamp, CAMP } from './camp.js?v=26';
import { createMoves } from './moves.js?v=26';
import { SHOP } from './shared/shop.js?v=26';
import { createNewYear } from './newyear.js?v=26';
import { createLooks } from './looks.js?v=26';
import { createGameNight } from './night.js?v=26';
const C = window.SANTA;
const $ = (s) => document.querySelector(s);
let HOUSE_NAME = 'our house';
const fill = (s) => String(s ?? '').replaceAll('{house}', HOUSE_NAME);
const TOUCH = matchMedia('(pointer: coarse)').matches;
const LOWEND = TOUCH && Math.min(screen.width, screen.height) < 820;   // phones: lighter shadows
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
let seed = 11;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// levels
const GFH = 0.9;    // ground-floor deck height
const UFH = 4.0;    // upper-floor height
// the star deck: up the wooden stairs from the terrace, a round platform to sit on and look at the night sky (stargaze.js)
const STAR = { x: -13.05, z: -1.2, y: UFH + 2.2, z0: -1.85, z1: -0.55 }; STAR.x1 = STAR.x + 2.62;
const STAR_SEATS = DECK.seats.map(q => ({ seat: toWorld(STAR, q.x, q.z), app: toWorld(STAR, ...q.app), y: STAR.y + DECK.seatY, yaw: -Math.PI + DECK.turn, L: 1, star: true }));
// the two loungers on the upstairs terrace: whoever takes one lies down and sleeps (you get on and off behind the headrest)
const LOUNGERS = [-4.85, -4.0].map(x => ({ g: new THREE.Group(), seat: [x, -0.85], app: [x, -2.15], y: UFH + 0.08, yaw: 0, L: 1 }));
const ROOF = 7.0;   // roof slab bottom

// ───────────────────────── renderer / camera ─────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas: $('#scene'), antialias: true, alpha: true });
const FULL_RES = Math.min(devicePixelRatio || 1, 3);   // every screen pixel, phones included (sharp, like a native game)
renderer.setPixelRatio(FULL_RES);
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

// ───────────────────────── shared state (filled from the server) ─────────────────────────
const S = {
  code: (location.pathname.match(/^\/h\/([a-z0-9]{6,12})/) || [])[1] || new URLSearchParams(location.search).get('h') || '',
  me: null, room: null, members: new Map(), chat: [], mail: { giftee: [], santa: [] }, giftee: null, drops: new Map(), tasks: { set: 0, max: 3 }, pairs: null,
  unread: { chat: 0, mail: 0 },
};
// what kind of house this is: Secret Santa, or a house just for playing (then it can also be a green one)
let gateRoom = null;                                       // what the entry card knows, before you are inside
const houseNow = () => S.room || gateRoom, isGames = () => houseNow()?.kind === 'games', isGreen = () => isGames() && houseNow().look === 'green';
const memberOf = (slot) => S.members.get(slot);
const nameOf = (slot) => memberOf(slot)?.name || 'someone';

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
camera.position.set(30, 26, 30);
const HOME = V(-1.2, 2.6, -0.6);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(HOME);
camera.position.add(HOME);
controls.enableDamping = true;
controls.enablePan = false;
controls.minZoom = 0.7; controls.maxZoom = 5;
controls.minPolarAngle = 0.7; controls.maxPolarAngle = 1.2;
controls.minAzimuthAngle = Math.PI / 4 - 0.65; controls.maxAzimuthAngle = Math.PI / 4 + 0.65;
controls.update();

// On a phone held upright, panels open as bottom sheets: viewShift slides the picture up so your character stays visible above them.
// On its side, panels sit on the right: viewShiftX slides the picture left instead.
let viewShift = 0, viewShiftX = 0;
function frustum() {
  const a = innerWidth / innerHeight, v = Math.max(19, 26 / a);
  const sh = viewShift * v / camera.zoom, sx = viewShiftX * v * a / camera.zoom;   // zoom scales the size, not the offset
  camera.left = -v * a / 2 + sx; camera.right = v * a / 2 + sx; camera.top = v / 2 - sh; camera.bottom = -v / 2 - sh;
  camera.updateProjectionMatrix();
}
function resize() { frustum(); renderer.setSize(innerWidth, innerHeight, false); }
addEventListener('resize', resize); resize();

// Phone keyboard: tell the CSS how much room is left so the chat box stays above the keyboard (iPhone keeps the page size, Android shrinks it).
const vv = window.visualViewport;
function onViewport() {
  if (!vv) return;
  const kb = Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop));
  document.documentElement.style.setProperty('--vvh', Math.round(vv.height) + 'px');
  document.documentElement.style.setProperty('--kb', kb + 'px');
  document.body.classList.toggle('kb', kb > 120);
}
vv?.addEventListener('resize', onViewport); vv?.addEventListener('scroll', onViewport); onViewport();
// The browser must never zoom this page (nothing would bring it back). iPhones ignore the viewport tag for a pinch, and a trackpad pinch is ctrl + wheel.
for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });

// Automatic quality: if the phone really can't keep up, draw fewer pixels and softer shadows. Remembered for next time.
// (v2: the old key stepped down on any hiccup and then stayed blurry for good, so everyone starts fresh.)
const QUALITY_KEY = 'ss-quality-v2';
let quality = +(localStorage.getItem(QUALITY_KEY) || 0);
function applyQuality(live = false) {
  renderer.setPixelRatio(quality >= 1 ? Math.max(1, FULL_RES * 0.7) : FULL_RES);
  if (quality >= 2) {
    if (!live) renderer.shadowMap.type = THREE.PCFShadowMap;      // another kind of shadow means new shaders for everything: seconds of standstill in the middle of a game, so only from the next visit on
    sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    renderer.shadowMap.needsUpdate = true;
  }
  resize();
}
const perf = { frames: 0, t0: performance.now(), slow: 0, calmUntil: 0 };
addEventListener('resize', () => { perf.calmUntil = performance.now() + 5000; perf.slow = 0; });   // turning the phone stutters for a moment
function watchSpeed(t) {
  perf.frames++;
  const now = performance.now(), span = now - perf.t0;
  if (span < 2000) return;
  const fps = perf.frames * 1000 / span; perf.frames = 0; perf.t0 = now;
  if (document.hidden || t < 10 || now < perf.calmUntil || quality >= 2) { perf.slow = 0; return; }
  if (fps < 30) { if (++perf.slow >= 3) { perf.slow = 0; quality++; localStorage.setItem(QUALITY_KEY, quality); applyQuality(true); if (quality >= 2) snowLite(); } }
  else perf.slow = 0;
}

// ───────────────────────── lights ─────────────────────────
const hemi = new THREE.HemisphereLight(0xffffff, 0xcfc6b8, 1.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0dc, 2.4);
sun.position.set(12, 22, 14);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 70 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; sun.shadow.radius = 4;
scene.add(sun);
// warm interior lights (no shadows — they're "lamps")
const interior = [];
function warmLight(x, y, z, base, dist = 9) { const l = new THREE.PointLight(0xffb36b, base, dist, 1.6); l.position.set(x, y, z); scene.add(l); interior.push({ l, base }); return l; }

// ───────────────────────── helpers ─────────────────────────
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });
function add(o, parent = scene, cast = true) { o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; }
function box(w, h, d, m, x = 0, y = 0, z = 0, p = scene) { const o = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), p); o.position.set(x, y, z); return o; }
// box from bounds
function bx(x0, x1, y0, y1, z0, z1, m, p = scene) { return box(x1 - x0, y1 - y0, z1 - z0, m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, p); }
function rbox(w, h, d, r, m, x = 0, y = 0, z = 0, p = scene) { const o = add(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m), p); o.position.set(x, y, z); return o; }
function cyl(rt, rb, h, m, x = 0, y = 0, z = 0, p = scene, seg = 28) { const o = add(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m), p); o.position.set(x, y, z); return o; }
function sph(r, m, x = 0, y = 0, z = 0, p = scene, seg = 20) { const o = add(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * .7)), m), p); o.position.set(x, y, z); return o; }
const UP = V(0, 1, 0);
function rod(a, b, r, m, p = scene) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const o = add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), m), p);
  o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.normalize()); return o;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw && draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData = { c, g }; return t;
}
function planks([r, gg, b], { cols = false, n = 8, vary = 14, gap = 0.55 } = {}) {
  const t = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = `rgb(${r * gap | 0},${gg * gap | 0},${b * gap | 0})`; g.fillRect(0, 0, w, h);
    const size = 512 / n;
    for (let k = 0; k < n; k++) {
      let p = -Math.floor(rnd() * 200);
      while (p < 512) {
        const len = 150 + Math.floor(rnd() * 4) * 70, d = (rnd() - .5) * vary;
        g.fillStyle = `rgb(${clamp(r + d, 0, 255) | 0},${clamp(gg + d * .8, 0, 255) | 0},${clamp(b + d * .6, 0, 255) | 0})`;
        if (cols) g.fillRect(k * size + 1.5, p + 1.5, size - 3, len - 3); else g.fillRect(p + 1.5, k * size + 1.5, len - 3, size - 3);
        g.strokeStyle = 'rgba(60,30,10,.1)';
        for (let q = 0; q < 3; q++) {
          const o = k * size + 5 + rnd() * (size - 10); g.beginPath();
          if (cols) { g.moveTo(o, p + 3); g.bezierCurveTo(o + rnd() * 4 - 2, p + len * .3, o + rnd() * 4 - 2, p + len * .7, o, p + len - 3); }
          else { g.moveTo(p + 3, o); g.bezierCurveTo(p + len * .3, o + rnd() * 4 - 2, p + len * .7, o + rnd() * 4 - 2, p + len - 3, o); }
          g.stroke();
        }
        p += len;
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function tiled(tex, rx, ry) { const t = tex.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t; }

const TEX = {
  wood: planks([186, 116, 62], { cols: true, n: 9 }),
  floor: planks([214, 168, 120], { n: 10 }),
  deck: planks([150, 128, 108], { n: 9, vary: 10 }),
  oak: planks([226, 196, 158], { n: 10, vary: 10 }),
};
const MAT = {
  dark: mat('#38393e', { roughness: 0.72 }),
  dark2: mat('#2b2c30', { roughness: 0.8 }),
  trim: mat('#1c1d21', { roughness: 0.45 }),
  white: mat('#f4f2ed', { roughness: 0.55 }),
  plaster: mat('#efe9e1', { roughness: 0.95 }),
  fabric: mat('#ece8e1', { roughness: 1 }),
  fabric2: mat('#dfd9d0', { roughness: 1 }),
  orange: mat('#e8873a', { roughness: 0.6 }),
  stone: mat('#a9a6a0', { roughness: 0.9 }),
  leaf: mat('#4f7f3c', { roughness: 0.9 }),
  leaf2: mat('#6a9a48', { roughness: 0.9 }),
  leaf3: mat('#3d6a33', { roughness: 0.9 }),
  cypress: mat('#2f5634', { roughness: 0.9 }),
  autumn: mat('#e08a2c', { roughness: 0.85 }),
  autumn2: mat('#f0a43f', { roughness: 0.85 }),
  trunk: mat('#5a4636', { roughness: 0.9 }),
  snow: mat('#f7fafc', { roughness: 0.92 }),
};
MAT.snow.userData.snow = true;             // whatever is marked as snow (and every copy of it) goes away in the green garden, see looks.js
MAT.heap = MAT.snow.clone(); MAT.heap.userData.heap = true;   // the same snow, in heaps on the ground: they sink when it melts (thaw.js)
const woodM = (rx, ry) => mat('#ffffff', { map: tiled(TEX.wood, rx, ry), roughness: 0.6 });
const floorM = (tex, rx, ry, color = '#ffffff') => mat(color, { map: tiled(tex, rx, ry), roughness: 0.55 });
const glassM = new THREE.MeshPhysicalMaterial({ color: '#b6ccd6', transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.1, depthWrite: false });
glassM.userData.baseOp = 0.2;
const glowM = (c = '#ffd59a') => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });

// frost that creeps in from the edges of each pane on cold nights (opacity set in updateFrost)
const frostTex = canvasTex(256, 320, (g, w, h) => {
  let s = 11; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };   // own seed: keeps the house layout stable
  const edge = (x0, y0, x1, y1, a) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
  edge(0, h, 0, h * 0.62, 0.75); edge(0, 0, 0, h * 0.18, 0.35); edge(0, 0, w * 0.22, 0, 0.45); edge(w, 0, w * 0.78, 0, 0.45);
  for (const [cx, cy, R] of [[0, h, 150], [w, h, 150], [0, 0, 70], [w, 0, 70]]) {
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R); gr.addColorStop(0, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  // fern-like ice crystals growing in from the bottom and sides
  g.lineCap = 'round';
  const fern = (x, y, ang, len, depth) => {
    if (depth > 3 || len < 4) return;
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    g.strokeStyle = `rgba(255,255,255,${0.75 - depth * 0.15})`; g.lineWidth = Math.max(0.6, 2.4 - depth * 0.6);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    const n = 3 + Math.floor(r() * 3);
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1), px = x + (x2 - x) * t, py = y + (y2 - y) * t;
      fern(px, py, ang + 0.9 + r() * 0.3, len * 0.42 * (1 - t * 0.5), depth + 1);
      fern(px, py, ang - 0.9 - r() * 0.3, len * 0.42 * (1 - t * 0.5), depth + 1);
    }
  };
  for (let i = 0; i < 9; i++) fern(r() * w, h + 4, -Math.PI / 2 + (r() - 0.5) * 1.1, 50 + r() * 70, 0);
  for (let i = 0; i < 4; i++) fern(-4, h * (0.45 + r() * 0.5), (r() - 0.5) * 0.9 - 0.2, 30 + r() * 40, 0);
  for (let i = 0; i < 4; i++) fern(w + 4, h * (0.45 + r() * 0.5), Math.PI + (r() - 0.5) * 0.9 + 0.2, 30 + r() * 40, 0);
  for (let i = 0; i < 260; i++) { const y = h - Math.pow(r(), 2.2) * h, x = r() * w; g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; g.fillRect(x, y, 1.6, 1.6); }
});
frostTex.wrapS = THREE.RepeatWrapping;
const frostM = new THREE.MeshBasicMaterial({ map: frostTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, color: '#eef6ff' });
frostM.userData.baseOp = 0; frostM.userData.snow = true; frostM.userData.melts = false;            // (it fades in updateFrost)

// glass wall between two points (axis-aligned), with black mullions
function glassWall(x0, x1, z0, z1, y0, y1, p) {
  const alongX = (x1 - x0) > (z1 - z0), len = alongX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(len / 1.5));
  const g = alongX ? bx(x0, x1, y0, y1, z0 - 0.02, z0 + 0.02, glassM, p) : bx(x0 - 0.02, x0 + 0.02, y0, y1, z0, z1, glassM, p);
  g.castShadow = false;
  {                                                               // frost layer on the outside face, one frost tile per pane
    const fg = new THREE.PlaneGeometry(len, y1 - y0 - 0.1), uv = fg.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
    const fm = new THREE.Mesh(fg, frostM); fm.renderOrder = 3; fm.castShadow = fm.receiveShadow = false;
    if (alongX) fm.position.set((x0 + x1) / 2, (y0 + y1) / 2, z0 + 0.03);
    else { fm.position.set(x0 + 0.03, (y0 + y1) / 2, (z0 + z1) / 2); fm.rotation.y = Math.PI / 2; }
    (p || scene).add(fm);
  }
  for (let i = 0; i <= n; i++) {
    const t = lerp(alongX ? x0 : z0, alongX ? x1 : z1, i / n);
    if (alongX) bx(t - 0.035, t + 0.035, y0, y1, z0 - 0.04, z0 + 0.04, MAT.trim, p); else bx(x0 - 0.04, x0 + 0.04, y0, y1, t - 0.035, t + 0.035, MAT.trim, p);
  }
  if (alongX) { bx(x0, x1, y1 - 0.05, y1, z0 - 0.04, z0 + 0.04, MAT.trim, p); bx(x0, x1, y0, y0 + 0.05, z0 - 0.04, z0 + 0.04, MAT.trim, p); }
  else { bx(x0 - 0.04, x0 + 0.04, y1 - 0.05, y1, z0, z1, MAT.trim, p); bx(x0 - 0.04, x0 + 0.04, y0, y0 + 0.05, z0, z1, MAT.trim, p); }
}
function railing(ax, az, bx2, bz, y, p, hgt = 0.95, snowy = false) {
  const alongX = Math.abs(bx2 - ax) > Math.abs(bz - az), len = Math.hypot(bx2 - ax, bz - az), n = Math.max(1, Math.round(len / 1.3));
  for (let i = 0; i <= n; i++) box(0.05, hgt, 0.05, MAT.trim, lerp(ax, bx2, i / n), y + hgt / 2, lerp(az, bz, i / n), p);
  const cx = (ax + bx2) / 2, cz = (az + bz) / 2;
  if (alongX) { box(len, 0.04, 0.06, MAT.trim, cx, y + hgt, cz, p); box(len, hgt - 0.12, 0.02, glassM, cx, y + hgt / 2, cz, p).castShadow = false; }
  else { box(0.06, 0.04, len, MAT.trim, cx, y + hgt, cz, p); box(0.02, hgt - 0.12, len, glassM, cx, y + hgt / 2, cz, p).castShadow = false; }
  if (snowy) {                                                     // outdoors: a soft line of snow along the top rail
    const sn = rbox(alongX ? len + 0.04 : 0.1, 0.06, alongX ? 0.1 : len + 0.04, 0.025, MAT.snow, cx, y + hgt + 0.045, cz, p); sn.castShadow = false;
  }
}

// ───────────────────────── nav data (shared by geometry + walking) ─────────────────────────
// Two layers: 0 = garden + ground floor, 1 = upper floor. Ramps (stairs) give smooth heights.
const NAV = { floors: [[], []], obst: [[], []], round: [[], []] };
const floorRect = (L, x0, x1, z0, z1, h) => NAV.floors[L].push({ x0, x1, z0, z1, h });
const holeRect = (L, x0, x1, z0, z1) => NAV.floors[L].push({ x0, x1, z0, z1, hole: true });
const ramp = (Ls, x0, x1, z0, z1, a, b) => Ls.forEach(L => NAV.floors[L].unshift({ x0, x1, z0, z1, ramp: true, a, b }));
const ob = (L, x0, x1, z0, z1) => NAV.obst[L].push([x0, x1, z0, z1]);
const floorCircle = (L, cx, cz, r, h) => NAV.floors[L].push({ x0: cx - r, x1: cx + r, z0: cz - r, z1: cz + r, h, circ: [cx, cz, r] });
const obC = (L, cx, cz, r) => NAV.round[L].push([cx, cz, r]);
const inR = (r, x, z) => x >= r.x0 - 1e-6 && x <= r.x1 + 1e-6 && z >= r.z0 - 1e-6 && z <= r.z1 + 1e-6;
// Layers 2 and up are the floors of the games tower: flat, and each of them a little world of its own with its own walk map (tower.js).
// at = the floor on this screen; 0 is the house, the garden and the common room together.
const TOWER = { api: null, at: 0, place: null, wins: {} };
const floorOf = (L) => (L > 1 ? L - 1 : 0), upThere = (L) => (TOWER.api?.has(L - 1) ? TOWER.api.floor(L - 1) : null);
function heightAt(L, x, z) {
  if (L > 1) return Math.abs(x) < 6.5 && Math.abs(z) < 6.5 ? 0 : null;
  let best = null;
  for (const r of NAV.floors[L]) {
    if (!inR(r, x, z)) continue;
    if (r.ramp) { const [ax, az, ha] = r.a, [bx2, bz, hb] = r.b, dx = bx2 - ax, dz = bz - az; const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); return ha + t * (hb - ha); }
    if (r.hole) return null;
    if (r.circ && Math.hypot(x - r.circ[0], z - r.circ[1]) > r.circ[2]) continue;
    best = best === null ? r.h : Math.max(best, r.h);
  }
  return best;
}
const PL = 9.2; // base plate half-size
floorRect(0, -8.85, 8.85, -8.85, 8.85, 0);
floorRect(0, -7.5, 3.5, -7.5, 2.5, GFH);
ramp([0], -2.0, 0.0, 2.5, 4.3, [-1, 2.5, GFH], [-1, 4.3, 0]);          // front steps
ramp([0], 3.5, 5.3, -3.0, -1.0, [3.5, -2, GFH], [5.3, -2, 0]);          // side steps
const STAIR = { x0: -7.25, x1: -5.9, z0: -6.4, z1: -2.0 };               // inside stairs, bottom at z=-2, top at z=-6.4
ramp([0, 1], STAIR.x0, STAIR.x1, STAIR.z0, STAIR.z1, [-6.6, -2.0, GFH], [-6.6, -6.4, UFH]);
floorRect(1, -7.5, 4.5, -7.5, 0.5, UFH);
holeRect(1, STAIR.x0, STAIR.x1, STAIR.z0, STAIR.z1);
ramp([1], STAR.x1 - 0.4, -7.5, STAR.z0 + 0.25, STAR.z1 - 0.2, [-7.5, STAR.z, UFH], [STAR.x1, STAR.z, STAR.y]); floorCircle(1, STAR.x, STAR.z, DECK.walk, STAR.y);      // up to the star deck
for (const z of [-1.2, 0.15]) for (let i = -5; i <= 5; i++) obC(1, ...toWorld(STAR, i * 0.33, z), 0.07); obC(1, ...toWorld(STAR, -1.62, -1.98), 0.2);
const onStair = (x, z) => inR(STAIR, x, z);

// ───────────────────────── base plate + garden ─────────────────────────
const plateTex = canvasTex(2048, 2048, (g, W) => {
  const k = W / (2 * PL), X = (v) => (v + PL) * k;
  g.fillStyle = '#edf2f5'; g.fillRect(0, 0, W, W);                                   // snow
  for (let i = 0; i < 700; i++) {                                                     // grass poking through
    const x = rnd() * W, y = rnd() * W; g.fillStyle = rnd() < .5 ? 'rgba(110,150,86,.55)' : 'rgba(86,128,64,.45)';
    for (let k = 0; k < 7; k++) g.fillRect(x + rnd() * 16, y + rnd() * 10, 2, 3 + rnd() * 5);
  }
  for (let i = 0; i < 20000; i++) { const s = rnd(); g.fillStyle = s < .4 ? '#ffffff' : s < .75 ? '#e3eaef' : '#d5e0e7'; g.fillRect(rnd() * W, rnd() * W, 2 + rnd() * 3, 2 + rnd() * 3); }
  const pave = (x0, x1, z0, z1) => {
    for (let x = x0; x < x1 - 0.05; x += 0.62) for (let z = z0; z < z1 - 0.05; z += 0.62) {
      const v = 168 + Math.floor(rnd() * 22); g.fillStyle = `rgb(${v - 4},${v - 2},${v + 2})`;
      g.fillRect(X(x) + 3, X(z) + 3, Math.min(0.62, x1 - x) * k - 6, Math.min(0.62, z1 - z) * k - 6);
    }
  };
  pave(-2.0, 0.0, 4.3, 9.2); pave(0.0, 6.9, 6.3, 7.7); pave(5.3, 6.9, -3.0, 6.3);
});
// A soft snow mound, height 1 at the middle, radius 1: it meets the ground flat (no rim), so it blends into the snow.
function moundGeometry() {
  const pts = [];
  for (let i = 0; i <= 7; i++) { const r = i / 7; pts.push(new THREE.Vector2(Math.max(r, 0.0001), Math.pow(1 - r * r, 2))); }
  pts.reverse();                                    // edge first, top last: faces point outwards and up
  const g = new THREE.LatheGeometry(pts, 18);
  g.computeVertexNormals();
  return g;
}
const MOUND = moundGeometry();

const plateTop = mat('#ffffff', { map: plateTex, roughness: 0.95 });
// Snow-white sides: the plate's top stands 2 cm above the snow field, and a dark edge there flickered as a dotted line.
const plateSide = mat('#f7fafc', { roughness: 0.92, map: canvasTex(4, 4, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); }) });
const plate = new THREE.Mesh(new THREE.BoxGeometry(2 * PL, 0.6, 2 * PL), [plateSide, plateSide, plateTop, plateSide, plateSide, plateSide]);
plate.position.y = -0.3; plate.receiveShadow = true; scene.add(plate);
const snowMats = [plateSide];            // snow surfaces: tinted moonlit blue at night and warm at sunset (see the loop)
const LAND = { top: plateTop, side: plateSide };   // the ground and the woods, for the green garden (garden.js)
buildSnowField();

// The house stands in a wide snowy field: soft snow that fades into the sky far away, snowy pines and drifts,
// a low wooden fence round the garden (open where the path leaves), and a snowman by the gate.

function buildSnowField() {
  let fs = 911; const r = () => { fs = (fs * 16807) % 2147483647; return fs / 2147483647; };   // its own dice, so the garden keeps its looks
  // The field's middle sits in front of the house (towards the camera), so the snow stays solid in front and at the
  // sides but fades into the sky behind the house: that is the horizon, where the moon and the sunset show.
  const FIELD_R = 66, SOLID = 0.4, GONE = 0.64, CX = 3, CZ = 11;
  const plazaLand = (x, z) => x > -21.5 && x < 8 && z > 7 && z < 30;                 // the plaza and the tower stand here (plaza.js)
  const snowTex = canvasTex(256, 256, (g, W) => {
    g.fillStyle = '#eef3f6'; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 1400; i++) { const k = r(); g.fillStyle = k < .45 ? '#ffffff' : k < .8 ? '#e2e9ee' : '#d6e0e7'; g.fillRect(r() * W, r() * W, 1 + r() * 3, 1 + r() * 2); }
  });
  snowTex.wrapS = snowTex.wrapT = THREE.RepeatWrapping; snowTex.repeat.set(20, 20);
  const fade = canvasTex(256, 256, (g, W) => {
    const gr = g.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2);
    gr.addColorStop(0, '#fff'); gr.addColorStop(SOLID, '#fff'); gr.addColorStop((SOLID + GONE) / 2, '#888'); gr.addColorStop(GONE, '#000'); gr.addColorStop(1, '#000');
    g.fillStyle = gr; g.fillRect(0, 0, W, W);
  });
  fade.colorSpace = THREE.NoColorSpace;
  const fieldMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: snowTex, alphaMap: fade, transparent: true, roughness: 0.95 });
  snowMats.push(fieldMat, plateTop, MAT.snow, MAT.heap);
  const field = new THREE.Mesh(new THREE.CircleGeometry(FIELD_R, 72), fieldMat);
  field.rotation.x = -Math.PI / 2; field.position.set(CX, -0.02, CZ); field.receiveShadow = true; field.renderOrder = -1; scene.add(field);
  const solidR = FIELD_R * SOLID - 2;
  const inField = (x, z) => Math.hypot(x - CX, z - CZ) < solidR;

  // snowy pines, all in one go (InstancedMesh): green tiers, white snow on top of each tier, a trunk
  const tiers = [], caps = [];
  for (let i = 0; i < 3; i++) {
    const rad = 1.15 - i * 0.3, h = 1.25 - i * 0.2, y = 0.9 + i * 0.72;
    tiers.push(new THREE.ConeGeometry(rad, h, 9).translate(0, y, 0));
    caps.push(new THREE.ConeGeometry(rad * 0.62, h * 0.42, 9).translate(0, y + h * 0.32, 0));
  }
  const pineGreen = mat('#2f5d3a', { roughness: 0.9 }), pineGeo = mergeGeometries(tiers), capGeo = mergeGeometries(caps);
  const trunkGeo = new THREE.CylinderGeometry(0.13, 0.17, 0.7, 7).translate(0, 0.35, 0);
  const spots = [];
  for (let tries = 0; spots.length < 60 && tries < 4000; tries++) {
    const a = r() * Math.PI * 2, d = 11 + r() * 30;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!inField(x, z) || plazaLand(x, z)) continue;
    if (x + z > 4 && d < 20) continue;                                       // keep the near front clear so nothing hides the garden
    if (Math.max(Math.abs(x), Math.abs(z)) < PL + 2.2) continue;
    if (spots.some(p => Math.hypot(p[0] - x, p[1] - z) < 2.4)) continue;
    spots.push([x, z, 0.8 + r() * 1.1, r() * 6.28]);
  }
  LAND.field = fieldMat; LAND.spots = spots;
  const pine = LAND.pine = new THREE.InstancedMesh(pineGeo, pineGreen, spots.length), cap = new THREE.InstancedMesh(capGeo, MAT.snow, spots.length), trunk = LAND.trunk = new THREE.InstancedMesh(trunkGeo, MAT.trunk, spots.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V();
  for (const p of spots) if (p[0] > -17.6 && p[0] < -9.4 && p[1] > 2.6 && p[1] < 11 || Math.hypot(p[0] - STAR.x, p[1] - STAR.z) < 4.6 || p[0] > -12 && p[0] < -7 && Math.abs(p[1] - STAR.z) < 2.4 || inCampLand(p[0], p[1])) p[2] = 0.001;                   // the games tower and the bonfire camp stand here
  spots.forEach(([x, z, s, rot], i) => {
    q.setFromAxisAngle(UP, rot); sc.set(s, s * (0.9 + (i % 3) * 0.12), s); m4.compose(V(x, 0, z), q, sc);
    pine.setMatrixAt(i, m4); cap.setMatrixAt(i, m4); trunk.setMatrixAt(i, m4);
  });
  for (const o of [pine, cap, trunk]) { o.receiveShadow = true; scene.add(o); }

  // soft snow drifts
  const drifts = new THREE.InstancedMesh(MOUND, MAT.heap, 36);
  for (let i = 0; i < 36; i++) {
    let x, z; do { const a = r() * 6.28, d = 11 + r() * 30; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (Math.max(Math.abs(x), Math.abs(z)) < PL + 1.4 || !inField(x, z) || plazaLand(x, z));
    const w = 0.8 + r() * 2.2; m4.compose(V(x, -0.035, z), q.setFromAxisAngle(UP, r() * 6.28), sc.set(w * 1.15, 0.26 + r() * 0.38, w * 1.15 * (0.5 + r() * 0.5))); if (inCampLand(x, z)) m4.makeScale(0, 0, 0); drifts.setMatrixAt(i, m4);
  }
  drifts.receiveShadow = true; scene.add(drifts);

  // low wooden fence round the garden, with snow on the rails and a gap where the front path goes out
  const wood = mat('#8a6446', { roughness: 0.85 }), E = PL - 0.12, GAP = [-2.15, 0.15];
  const postGeo = new THREE.BoxGeometry(0.12, 0.62, 0.12).translate(0, 0.31, 0), topGeo = new THREE.BoxGeometry(0.16, 0.06, 0.16).translate(0, 0.65, 0);
  const posts = [];
  for (let t = -E; t <= E + 0.01; t += 0.92) {
    posts.push([t, -E], [-E, t], [E, t]);
    if (t < GAP[0] || t > GAP[1]) posts.push([t, E]);
  }
  posts.push([GAP[0], E], [GAP[1], E]);
  const postM = new THREE.InstancedMesh(postGeo, wood, posts.length), postCap = new THREE.InstancedMesh(topGeo, MAT.snow, posts.length);
  posts.forEach(([x, z], i) => { m4.makeTranslation(x, 0, z); postM.setMatrixAt(i, m4); postCap.setMatrixAt(i, m4); });
  for (const o of [postM, postCap]) { o.castShadow = true; o.receiveShadow = true; scene.add(o); }
  const rail = (x0, x1, z0, z1) => { for (const y of [0.22, 0.46]) { bx(x0, x1, y, y + 0.07, z0, z1, wood); bx(x0, x1, y + 0.07, y + 0.1, z0, z1, MAT.snow); } };
  rail(-E, E, -E - 0.03, -E + 0.03); rail(-E - 0.03, -E + 0.03, -E, E); rail(E - 0.03, E + 0.03, -E, E);
  rail(-E, GAP[0], E - 0.03, E + 0.03); rail(GAP[1], E, E - 0.03, E + 0.03);

  // a snowman waiting by the gate
  const sm = new THREE.Group(); sm.position.set(3.0, 0, PL + 1.5); sm.rotation.y = 0.5; sm.userData.only = 'snow'; scene.add(sm);
  LAND.snowman = sm; const smM = mat('#f7fafc', { roughness: 0.92 }); snowMats.push(smM); sph(0.55, smM, 0, 0.45, 0, sm); sph(0.4, smM, 0, 1.15, 0, sm); sph(0.28, smM, 0, 1.68, 0, sm);
  const coal = mat('#222', { roughness: 0.6 }), carrot = mat('#f07c22', { roughness: 0.6 }), scarf = mat('#d94141', { roughness: 0.9 });
  for (const sx of [-0.1, 0.1]) sph(0.035, coal, sx, 1.74, 0.25, sm, 8);
  for (const y of [0.95, 1.15, 1.35]) sph(0.04, coal, 0, y, 0.39, sm, 8);
  const nose = add(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26, 10), carrot), sm); nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.66, 0.36);
  cyl(0.31, 0.33, 0.1, scarf, 0, 1.43, 0, sm, 18);
  cyl(0.2, 0.2, 0.05, coal, 0, 1.92, 0, sm, 18); cyl(0.13, 0.14, 0.3, coal, 0, 2.08, 0, sm, 18);
  for (const sx of [-1, 1]) rod(V(sx * 0.36, 1.2, 0), V(sx * 0.75, 1.5, 0.05), 0.025, MAT.trunk, sm);
  ob(0, sm.position.x - 0.6, sm.position.x + 0.6, sm.position.z - 0.6, sm.position.z + 0.6);
}

// ───────────────────────── snow that piles up as the gift day comes closer ─────────────────────────
// 0 = a light dusting (weeks away) … 1 = deep snow (gift day). Drifts grow against the house and the fence,
// and fresh snow slowly covers the grass (the paths stay mostly clear). ?snow=0.8 in the link pretends.
const snowParam = parseFloat(new URLSearchParams(location.search).get('snow'));
let snowDepth = -1, snowDepthShown = 0;
function snowDepthNow() {
  if (snowParam >= 0 && snowParam <= 1) return snowParam;
  const ex = !isGames() && S.room?.exchangeAt;
  if (ex) { const days = (new Date(ex.length === 10 ? ex + 'T00:00' : ex) - Date.now()) / 86400000; return clamp(1 - days / 24, 0.12, 1); }
  const d = new Date(); return d.getMonth() === 11 ? clamp(d.getDate() / 25, 0.12, 1) : d.getMonth() < 2 ? 0.8 : 0.2;
}
const freshSnow = (() => {
  const W = 1024, k = W / (2 * PL), X = (v) => (v + PL) * k;
  const tex = canvasTex(W, W, (g) => {
    let s = 77; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    g.fillStyle = '#f4f8fb'; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 5000; i++) { const q = r(); g.fillStyle = q < .5 ? '#ffffff' : q < .8 ? '#e6edf2' : '#dbe4eb'; g.fillRect(r() * W, r() * W, 1 + r() * 3, 1 + r() * 2); }
    g.globalCompositeOperation = 'destination-out';                       // keep the paths clear, with soft snowy edges
    g.filter = 'blur(6px)'; g.fillStyle = 'rgba(0,0,0,.82)';
    for (const [x0, x1, z0, z1] of [[-2.0, 0.0, 4.3, 9.4], [0.0, 6.9, 6.3, 7.7], [5.3, 6.9, -3.0, 6.3]]) g.fillRect(X(x0) + 4, X(z0) + 4, (x1 - x0) * k - 8, (z1 - z0) * k - 8);
    g.filter = 'none'; g.globalCompositeOperation = 'source-over';
  });
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', map: tex, transparent: true, opacity: 0, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  snowMats.push(m); m.userData.snow = true;                               // moonlit / sunset tint like the rest of the snow
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * PL - 0.1, 2 * PL - 0.1), m);
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.003; mesh.receiveShadow = true; mesh.renderOrder = -0.6; scene.add(mesh);
  return m;
})();
const freshMats = [freshSnow];   // see-through layers of new snow that thicken as the gift day comes closer (the plaza adds its own)
const pileSpots = [];   // [x, z, width, depth, height-ish, yaw]
{
  let s = 31; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const along = (x0, z0, x1, z1, out, yaw) => {           // drifts banked up against an edge
    const len = Math.hypot(x1 - x0, z1 - z0);
    for (let d = 0.3; d < len - 0.2; d += 0.55 + r() * 0.5) { const k = d / len; pileSpots.push([lerp(x0, x1, k) + out[0] * 0.08, lerp(z0, z1, k) + out[1] * 0.08, 0.55 + r() * 0.6, 0.38 + r() * 0.2, 0.6 + r() * 0.7, yaw]); }
  };
  along(-7.5, 2.55, -2.1, 2.55, [0, 1], 0); along(0.1, 2.55, 3.5, 2.55, [0, 1], 0);              // front of the deck
  along(3.55, -7.5, 3.55, -3.1, [1, 0], Math.PI / 2); along(3.55, -0.9, 3.55, 2.5, [1, 0], Math.PI / 2);   // side of the deck
  along(-7.55, -7.5, -7.55, 2.5, [-1, 0], Math.PI / 2);                                           // far side
  const E = PL - 0.45;
  along(-E, E, -2.4, E, [0, -1], 0); along(0.4, E, E, E, [0, -1], 0);                             // inside the front fence
  along(E, -E, E, E, [-1, 0], Math.PI / 2); along(-E, -E, -E, E, [1, 0], Math.PI / 2);          // inside the side fences
  const { x0, x1, z0, z1 } = HALL, Q = Math.PI / 2;                                               // all round the common room, clear of the doors
  along(x0, z1 + 1.05, x1 + 1, z1 + 1.05, [0, 1], 0); along(x0, z0 - 0.15, x1, z0 - 0.15, [0, -1], 0); along(x0 - 0.15, z0, x0 - 0.15, z1, [-1, 0], Q);
  along(x1 + 1.25, z0, x1 + 1.25, 13.7, [1, 0], Q); along(x1 + 1.25, 18.4, x1 + 1.25, z1 + 0.8, [1, 0], Q);
  for (let a = 0; a < Math.PI * 2; a += 0.1 + r() * 0.07) {                                        // round the plaza, open where the two paths come in
    if (Math.abs(a - Math.PI) < 0.34 || Math.abs(a - Math.PI * 1.5) < 0.34 || a < 0.38 || a > Math.PI * 2 - 0.38) continue;   // (and round the statue)
    const R = PLAZA_R + 0.3 + r() * 0.25; pileSpots.push([FC.x + Math.cos(a) * R, FC.z + Math.sin(a) * R, 0.6 + r() * 0.6, 0.4 + r() * 0.25, 0.6 + r() * 0.8, Math.atan2(-Math.cos(a), -Math.sin(a))]);
  }
}
const piles = new THREE.InstancedMesh(MOUND, MAT.heap, pileSpots.length);
piles.receiveShadow = true; piles.castShadow = false; scene.add(piles);
function layoutPiles(k) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  pileSpots.forEach(([x, z, w, d, h, yaw], i) => { q.setFromAxisAngle(UP, yaw); piles.setMatrixAt(i, m4.compose(V(x, -0.012, z), q, V(w * 1.2 * (0.6 + 0.4 * k), Math.max(0.001, 0.012 + (0.04 + 0.3 * k) * h), d * 1.2 * (0.6 + 0.4 * k)))); });
  piles.instanceMatrix.needsUpdate = true;
  for (const m of freshMats) m.opacity = 0.15 + 0.8 * k;
}
layoutPiles(0);
function updateSnowDepth(dt) {
  if (!S.room && !(snowParam >= 0)) return;
  if (snowDepth < 0 || (snowDepthAcc -= dt) <= 0) { snowDepthAcc = 60; snowDepth = snowDepthNow(); }
  if (Math.abs(snowDepthShown - snowDepth) < 0.002) return;
  snowDepthShown = lerp(snowDepthShown, snowDepth, Math.min(1, dt * 1.5)); layoutPiles(snowDepthShown);
}
let snowDepthAcc = 0;

const leafMats = [MAT.leaf, MAT.leaf2, MAT.leaf3];
const icoGeo = new THREE.IcosahedronGeometry(1, 1);
function shrub(x, z, s = 1, y = 0, p = scene, mats = leafMats) {
  const n = 4 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const m = add(new THREE.Mesh(icoGeo, mats[i % mats.length]), p);
    const a = rnd() * 6.28, r = rnd() * 0.3 * s, sc = (0.3 + rnd() * 0.22) * s;
    m.position.set(x + Math.cos(a) * r, y + sc * 0.75, z + Math.sin(a) * r); m.scale.set(sc, sc * 0.85, sc);
  }
  if (y === 0 && p === scene) { const cap = add(new THREE.Mesh(icoGeo, MAT.snow), p); cap.position.set(x, y + 0.72 * s, z); cap.scale.set(0.34 * s, 0.13 * s, 0.34 * s); }
}
function cypress(x, z, h = 2.6, y = 0, p = scene) {
  cyl(0.05, 0.07, 0.4, MAT.trunk, x, y + 0.2, z, p, 8);
  for (let i = 0; i < 3; i++) { const m = add(new THREE.Mesh(icoGeo, MAT.cypress), p); m.position.set(x, y + 0.35 + h * (0.28 + i * 0.22), z); m.scale.set(0.34 - i * 0.07, h * 0.3, 0.34 - i * 0.07); }
}
function roundTree(x, z, s = 1, y = 0, p = scene, mats = leafMats) {
  rod(V(x, y, z), V(x + 0.05, y + 1.6 * s, z), 0.06 * s, MAT.trunk, p);
  for (let i = 0; i < 9; i++) {
    const m = add(new THREE.Mesh(icoGeo, mats[i % mats.length]), p);
    const a = rnd() * 6.28, r = rnd() * 0.55 * s;
    m.position.set(x + Math.cos(a) * r, y + (1.6 + rnd() * 0.9) * s, z + Math.sin(a) * r); m.scale.setScalar((0.35 + rnd() * 0.25) * s);
  }
}
const gardenItems = [ // shrubs [x, z, size]
  [-7.7, 3.4, 1.2], [-7.4, 7.6, 1.3], [-4.6, 8.5, 1], [-6.0, 8.4, .9], [-8.2, 5.6, .9],
  [8.1, -2.4, 1.1], [8.2, 1.0, 1.2], [7.7, 3.4, 1], [8.3, 5.2, .9], [4.5, 8.4, 1.1], [2.2, 8.5, 1], [7.8, 8.3, 1.2],
  [4.3, -5.0, .9], [4.4, 1.8, .8], [-8.3, -3.0, .9], [-1.0, -8.3, .9], [2.5, -8.3, 1],
];
for (const [x, z, s] of gardenItems) { shrub(x, z, s); ob(0, x - 0.35 * s, x + 0.35 * s, z - 0.35 * s, z + 0.35 * s); }
for (let i = 0; i < 5; i++) { const x = 7.3 + (i % 2) * 0.8, z = -8.2 + i * 0.95; cypress(x, z, 2.6 + (i % 3) * 0.5); ob(0, x - 0.3, x + 0.3, z - 0.3, z + 0.3); }
roundTree(-5.6, 5.4, 1.25); ob(0, -6.0, -5.2, 5.0, 5.8);
for (const [x, z] of [[6.0, 8.6], [8.6, 6.5]]) { const r = sph(0.22, MAT.stone, x, 0.08, z); r.scale.set(1.3, .6, 1); }

// path lights (glow at night)
const pathLights = [];
const PATHGLOW = new THREE.Color('#ffe2a8');
for (const [x, z] of [[-2.25, 5.2], [-2.25, 7.4], [0.25, 5.4], [0.25, 8.2], [5.05, -0.4], [7.15, 1.4], [5.05, 3.6], [7.15, 5.4], [3.0, 7.95], [1.0, 6.05]]) {
  cyl(0.06, 0.07, 0.14, MAT.trim, x, 0.07, z, scene, 10);
  const m = sph(0.05, glowM('#ffe2a8'), x, 0.16, z, scene, 10); m.castShadow = false; pathLights.push(m);
}
const gardenGlow = [V(-1, 0.6, 6.5), V(6, 0.6, 2.5), V(3, 0.6, 7)].map(p => { const l = new THREE.PointLight(0xffc77a, 0, 5, 1.8); l.position.copy(p); scene.add(l); return l; });

// garden bench with a lantern: sit here to chat
const BENCH = { x: -3.1, z0: 5.0, z1: 7.4 };
const benchG = new THREE.Group(); scene.add(benchG);
const BENCH_SEATS = [];
{
  const wood = mat('#ffffff', { map: tiled(TEX.wood, 1, 0.35), roughness: 0.6 }), iron = MAT.trim, len = BENCH.z1 - BENCH.z0, cz = (BENCH.z0 + BENCH.z1) / 2;
  for (let i = 0; i < 3; i++) bx(BENCH.x - 0.27 + i * 0.18, BENCH.x - 0.12 + i * 0.18, 0.42, 0.47, BENCH.z0, BENCH.z1, wood, benchG);
  for (let i = 0; i < 3; i++) { const s = box(0.04, 0.12, len, wood, BENCH.x - 0.37 - i * 0.03, 0.6 + i * 0.15, cz, benchG); s.rotation.z = 0.2; }
  for (const z of [BENCH.z0 + 0.12, cz, BENCH.z1 - 0.12]) { bx(BENCH.x - 0.3, BENCH.x + 0.2, 0, 0.42, z - 0.03, z + 0.03, iron, benchG); bx(BENCH.x - 0.44, BENCH.x - 0.38, 0, 0.98, z - 0.03, z + 0.03, iron, benchG); }
  bx(BENCH.x - 0.5, BENCH.x - 0.32, 0.97, 1.01, BENCH.z0, BENCH.z1, MAT.snow, benchG);
  for (let i = 0; i < 4; i++) { const z = BENCH.z0 + 0.3 + i * 0.6; BENCH_SEATS.push({ seat: [BENCH.x - 0.03, z], app: [BENCH.x + 0.75, z], y: 0.47 - 0.275, yaw: Math.PI / 2 }); }
  const lp = V(BENCH.x - 0.1, 0, BENCH.z0 - 0.5);
  cyl(0.035, 0.05, 1.4, iron, lp.x, 0.7, lp.z, benchG, 10);
  rbox(0.24, 0.3, 0.24, 0.03, iron, lp.x, 1.55, lp.z, benchG);
  box(0.18, 0.24, 0.18, glowM('#ffd27a'), lp.x, 1.55, lp.z, benchG).castShadow = false;
  rbox(0.3, 0.05, 0.3, 0.02, MAT.snow, lp.x, 1.73, lp.z, benchG);
  const bl = new THREE.PointLight(0xffc77a, 0.6, 4, 1.8); bl.position.set(lp.x + 0.3, 1.5, lp.z + 0.6); scene.add(bl); gardenGlow.push(bl);
  ob(0, BENCH.x - 0.48, BENCH.x + 0.22, BENCH.z0 - 0.65, BENCH.z1);
}

// Santa's mailbox by the gate
const MAILBOX = V(0.75, 0, 8.7);
const mailG = new THREE.Group(); mailG.position.copy(MAILBOX); scene.add(mailG);
const mailFlag = new THREE.Group();
{
  cyl(0.04, 0.05, 0.95, MAT.trim, 0, 0.475, 0, mailG, 10);
  const red = mat('#c43a3a', { roughness: 0.45 }), gold = mat('#f2b544', { roughness: 0.35, metalness: 0.2 });
  rbox(0.32, 0.32, 0.52, 0.12, red, 0, 1.08, 0, mailG);
  box(0.22, 0.05, 0.02, MAT.trim, 0, 1.12, 0.265, mailG);
  rbox(0.34, 0.07, 0.5, 0.03, MAT.snow, 0, 1.25, 0, mailG);
  mailFlag.position.set(0.17, 1.0, -0.12); mailG.add(mailFlag);
  box(0.02, 0.3, 0.03, gold, 0, 0.15, 0, mailFlag); box(0.02, 0.1, 0.13, gold, 0, 0.26, 0.065, mailFlag);
  ob(0, MAILBOX.x - 0.22, MAILBOX.x + 0.22, MAILBOX.z - 0.3, MAILBOX.z + 0.3);
}

// ───────────────────────── ground floor ─────────────────────────
// plinth + deck
const plinth = new THREE.Mesh(new THREE.BoxGeometry(11, GFH, 10), [MAT.dark, MAT.dark, floorM(TEX.deck, 3, 3), MAT.dark, MAT.dark, MAT.dark]);
plinth.position.set(-2, GFH / 2, -2.5); plinth.castShadow = plinth.receiveShadow = true; scene.add(plinth);
bx(-7.25, 0.5, GFH, GFH + 0.015, -7.25, -1.5, floorM(TEX.floor, 2, 2));          // indoor floor
// back walls (dark outside, wood inside)
bx(-7.5, -7.25, GFH, UFH - 0.4, -7.5, -1.5, MAT.dark); bx(-7.25, -7.2, GFH, UFH - 0.4, -7.25, -1.5, woodM(2, 1));
bx(-7.5, 0.5, GFH, UFH - 0.4, -7.5, -7.25, MAT.dark); bx(-7.25, 0.5, GFH, UFH - 0.4, -7.25, -7.2, woodM(3, 1));
bx(0.5, 3.5, GFH, UFH - 0.4, -7.5, -7.25, MAT.dark);                               // back wall of the side deck
ob(0, -7.5, -7.2, -7.5, -1.5); ob(0, -7.5, 3.5, -7.5, -7.2);
// glass fronts with wide openings
glassWall(-7.25, -4.5, -1.5, -1.5, GFH, UFH - 0.4); ob(0, -7.25, -4.5, -1.55, -1.45);
glassWall(0.5, 0.5, -7.25, -5.0, GFH, UFH - 0.4); ob(0, 0.45, 0.55, -7.25, -5.0);
// ceiling glow panels (added to the upper floor group later so they fade with it)
const panelsGF = [];
for (const [x, z] of [[-3.3, -4.6], [-0.6, -5.4], [-5.5, -5.5]]) { panelsGF.push([x, z]); }
warmLight(-3.3, 3.2, -4.4, 7); warmLight(-0.6, 3.2, -5.4, 4, 7); warmLight(-5.8, 3.2, -0.2, 3, 6);
// dark storage volume under the cantilever, with a warm window
bx(1.0, 3.5, GFH, UFH - 0.4, -7.5, -4.2, MAT.dark); ob(0, 1.0, 3.5, -7.5, -4.2);
bx(3.5, 3.54, GFH + 0.62, GFH + 2.28, -6.98, -4.92, MAT.trim); bx(3.54, 3.56, GFH + 0.7, GFH + 2.2, -6.9, -5.0, glowM('#ffb265')).castShadow = false;
bx(1.0, 3.5, GFH + 0.01, UFH - 0.45, -4.22, -4.18, woodM(2, 1));
// column under the cantilever
cyl(0.2, 0.2, UFH - 0.4 - GFH, MAT.trim, 3.0, (UFH - 0.4 + GFH) / 2, 0.1); ob(0, 2.8, 3.2, -0.1, 0.3);

// ───────────────────────── a stone fireplace on the side deck, with two knitted poufs to sit on ─────────────────────────
// It stands against the storage block, right under the brick chimney on the roof.
const FIRE = V(2.25, GFH, -4.0);                     // the middle of the fire, on the hearth
const fireG = new THREE.Group(); scene.add(fireG);
const flames = [], FIRE_SEATS = [], garlandG = new THREE.Group();
{
  const stoneTex = canvasTex(256, 256, (g, W) => {
    g.fillStyle = '#8f8a84'; g.fillRect(0, 0, W, W);
    let y = 0;
    while (y < W) {
      const h = 22 + rnd() * 18; let x = -rnd() * 30;
      while (x < W) { const w = 34 + rnd() * 40, v = 150 + rnd() * 55 | 0; g.fillStyle = `rgb(${v},${v - 6},${v - 14})`; if (g.roundRect) { g.beginPath(); g.roundRect(x + 2, y + 2, w - 4, h - 4, 7); g.fill(); } else g.fillRect(x + 2, y + 2, w - 4, h - 4); x += w; }
      y += h;
    }
  });
  stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping;
  const stone = mat('#ffffff', { map: tiled(stoneTex, 1.4, 2.6), roughness: 0.92 }), soot = mat('#1b1716', { roughness: 1 }), p = fireG;
  const X0 = 1.55, X1 = 2.95, ZB = -4.18, ZF = -3.85, O0 = 1.88, O1 = 2.62, OT = GFH + 0.95, top = UFH - 0.4;
  bx(X0, O0, GFH, top, ZB, ZF, stone, p); bx(O1, X1, GFH, top, ZB, ZF, stone, p);            // chimney breast, both sides of the opening
  bx(O0, O1, OT, top, ZB, ZF, stone, p);                                                       // above the opening
  bx(O0, O1, GFH, GFH + 0.2, ZB, ZF, stone, p);                                               // below it
  bx(O0, O1, GFH + 0.2, OT, ZB, ZB + 0.04, soot, p);                                          // sooty back of the firebox
  bx(1.35, 3.15, GFH, GFH + 0.1, ZF, -3.45, mat('#6f6a66', { roughness: 0.85 }), p);          // hearth slab
  const oak = mat('#8a5a3a', { map: tiled(TEX.wood, 1, 0.25), roughness: 0.6 });
  bx(1.42, 3.08, GFH + 1.24, GFH + 1.33, ZB, -3.68, oak, p);                                  // mantel shelf
  // on the mantel: a pine garland with red berries, and two candles
  const pineM = mat('#2f6b45', { roughness: 0.9 }), berry = mat('#c62f2f', { roughness: 0.4 }); p.add(garlandG);
  for (let i = 0; i < 13; i++) { const x = 1.5 + i * 0.13, s = sph(0.07, pineM, x, GFH + 1.31 - Math.sin(i / 12 * Math.PI) * 0.12, -3.69, garlandG, 8); s.scale.set(1.2, 0.8, 0.8); if (i % 3 === 1) sph(0.025, berry, x + 0.03, GFH + 1.27 - Math.sin(i / 12 * Math.PI) * 0.12, -3.63, garlandG, 6); }
  for (const x of [1.62, 2.88]) { cyl(0.035, 0.035, 0.2, mat('#fbf5e6', { roughness: 0.6 }), x, GFH + 1.43, -3.92, p, 12); const f = sph(0.022, glowM('#ffc46b'), x, GFH + 1.56, -3.92, p, 8); f.scale.y = 1.7; f.castShadow = false; flames.push({ m: f, candle: true, ph: rnd() * 6 }); }
  // logs, and the flames on them
  const logM = mat('#5a3b28', { roughness: 0.95 }), cut = mat('#c89b6a', { roughness: 0.9 });
  for (const [a, y] of [[0.35, 0.26], [-0.35, 0.26], [0, 0.36]]) { const l = cyl(0.07, 0.07, 0.62, logM, FIRE.x, GFH + y, -4.02, p, 10); l.rotation.set(0, a, Math.PI / 2); }
  const glowEm = new THREE.MeshBasicMaterial({ color: '#ff6a1f', toneMapped: false }); glowEm.userData.keep = true;
  const coals = bx(O0 + 0.05, O1 - 0.05, GFH + 0.2, GFH + 0.24, ZB + 0.04, ZF - 0.04, glowEm, p); coals.castShadow = false;
  const flameGeo = new THREE.ConeGeometry(1, 1, 10, 1, true).translate(0, 0.5, 0);
  [[0, 0.2, 0.5, '#ff7a1a'], [-0.14, 0.15, 0.36, '#ff8f2a'], [0.15, 0.14, 0.33, '#ff8f2a'], [0, 0.11, 0.34, '#ffd36a'], [-0.06, 0.07, 0.22, '#fff1b0'], [0.07, 0.07, 0.2, '#fff1b0']].forEach(([dx, r, h, c], i) => {
    const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const f = new THREE.Mesh(flameGeo, m); f.position.set(FIRE.x + dx, GFH + 0.3, -4.0 + (i > 2 ? 0.04 : 0)); f.scale.set(r, h, r * 0.7); f.renderOrder = 3; p.add(f);
    flames.push({ m: f, r, h, ph: rnd() * 6, dx });
  });
  // basket of logs beside it, and a round rug in front
  cyl(0.24, 0.2, 0.3, mat('#b98a55', { roughness: 0.95 }), 3.2, GFH + 0.15, -3.75, p, 16);
  for (let i = 0; i < 4; i++) { const l = cyl(0.05, 0.05, 0.42, logM, 3.12 + (i % 2) * 0.13, GFH + 0.36 + (i > 1 ? 0.08 : 0), -3.75, p, 8); l.rotation.set(Math.PI / 2, 0, 0.2 * i); }
  const rugTex = canvasTex(256, 256, (g) => { for (let r = 128; r > 0; r -= 16) { g.fillStyle = (r / 16) % 2 ? '#c4473f' : '#f3ece0'; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); } });
  cyl(1.0, 1.0, 0.02, mat('#ffffff', { map: rugTex, roughness: 1 }), FIRE.x, GFH + 0.012, -2.75, p, 40).castShadow = false;
  // two chunky knitted poufs facing the fire
  const knit = (c) => mat('#ffffff', { roughness: 1, map: canvasTex(128, 128, (g) => { g.fillStyle = c; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 3; for (let x = 0; x < 128; x += 16) for (let y = 0; y < 128; y += 12) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y + 10); g.lineTo(x + 16, y); g.stroke(); } }) });
  [[1.72, '#e9e1d2'], [2.78, '#c94a44']].forEach(([x, c]) => {
    const pf = cyl(0.28, 0.3, 0.38, knit(c), x, GFH + 0.19, -2.75, p, 24); pf.scale.z = 0.95;
    const tp = sph(0.28, pf.material, x, GFH + 0.36, -2.75, p, 20); tp.scale.y = 0.22;
    FIRE_SEATS.push({ seat: [x, -2.75], app: [x, -2.05], y: GFH + 0.41 - 0.275, yaw: Math.PI });
    ob(0, x - 0.27, x + 0.27, -3.0, -2.5);
  });
  ob(0, 1.35, 3.15, -4.18, -3.5); ob(0, 2.95, 3.45, -4.0, -3.5);
}
const fireLight = new THREE.PointLight(0xff8a3c, 3, 6.5, 1.6); fireLight.position.set(FIRE.x, GFH + 0.75, -3.35); scene.add(fireLight);
let crackleIn = 0, noiseBuf = null;
function crackle(vol) {                              // a tiny pop of filtered noise: the sound of a log fire
  if (muted || !AC || AC.state !== 'running') return;
  if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate * 0.06, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; s.playbackRate.value = 0.6 + Math.random() * 1.2; f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 3200; f.Q.value = 0.8;
  g.gain.value = vol * (0.25 + Math.random() * 0.75); s.connect(f).connect(g).connect(AC.destination); s.start();
}
function updateFire(dt, t) {
  for (const f of flames) {
    if (f.candle) { f.m.scale.set(1 + Math.sin(t * 13 + f.ph) * 0.15, 1.7 + Math.sin(t * 9 + f.ph) * 0.3, 1); continue; }
    const n = Math.sin(t * 7.3 + f.ph) * 0.5 + Math.sin(t * 13.1 + f.ph * 2) * 0.3 + Math.sin(t * 3.1 + f.ph) * 0.2;
    f.m.scale.set(f.r * (1 + n * 0.08), f.h * (1 + n * 0.22), f.r * 0.7);
    f.m.position.x = FIRE.x + f.dx + Math.sin(t * 5.7 + f.ph) * 0.015; f.m.rotation.z = Math.sin(t * 4.3 + f.ph) * 0.08;
  }
  fireLight.intensity = (2.4 + night * 2.2) * (0.85 + Math.sin(t * 11) * 0.06 + Math.sin(t * 17.3) * 0.05 + Math.sin(t * 5.1) * 0.06);
  if (Math.random() < dt * 2.2) floater(sparkleTex, V(FIRE.x + (Math.random() - 0.5) * 0.3, GFH + 0.55, -4.0), V((Math.random() - 0.5) * 0.15, 0.5 + Math.random() * 0.4, 0.08), 1.3, 0.06 + Math.random() * 0.05, Math.random() < 0.5 ? '#ffb347' : '#ff7a2e');
  const P = me(); if (!P) return;
  const d = Math.hypot(P.root.position.x - FIRE.x, P.root.position.z - FIRE.z);
  if (d < 5 && P.layer === 0 && !document.hidden && (crackleIn -= dt) <= 0) { crackleIn = 0.06 + Math.random() * Math.random() * 0.7; crackle(0.09 * (1 - d / 5)); }
}
// deck railings + planter (like the picture)
railing(-7.5, 2.45, -3.0, 2.45, GFH, scene, 0.95, true); railing(-7.45, -1.4, -7.45, 2.5, GFH, scene, 0.95, true);
bx(-7.3, -3.2, GFH, GFH + 0.45, 1.95, 2.4, MAT.dark2); for (let x = -6.9; x < -3.3; x += 0.7) shrub(x, 2.17, 0.7, GFH + 0.4);
ob(0, -7.3, -3.2, 1.95, 2.4);
// front + side steps
for (let k = 0; k < 6; k++) bx(-2.0, 0.0, 0, GFH - (k + 0.5) * GFH / 6, 2.5 + k * 0.3, 2.8 + k * 0.3, MAT.dark2);
for (let k = 0; k < 6; k++) bx(3.5 + k * 0.3, 3.8 + k * 0.3, 0, GFH - (k + 0.5) * GFH / 6, -3.0, -1.0, MAT.dark2);
// inside staircase: floating wood treads along the -x wall
{
  const n = 14, run = (STAIR.z1 - STAIR.z0) / n, rise = (UFH - GFH) / n, tread = mat('#c58a52', { map: tiled(TEX.wood, 1, .3), roughness: .6 });
  for (let k = 0; k < n; k++) { const top = GFH + (k + 1) * rise, z1 = STAIR.z1 - k * run; bx(STAIR.x0, STAIR.x1, top - 0.08, top, z1 - run - 0.02, z1, tread); }
  rod(V(STAIR.x1 - 0.05, GFH, STAIR.z1), V(STAIR.x1 - 0.05, UFH - 0.3, STAIR.z0), 0.04, MAT.trim);
  railing(STAIR.x1 + 0.02, STAIR.z1, STAIR.x1 + 0.02, STAIR.z0 + 1.2, GFH + 1.4, scene, 0.9);
}

// TV wall
const tvG = new THREE.Group(); scene.add(tvG);
{
  bx(-4.8, -1.8, GFH + 0.1, GFH + 0.5, -7.2, -6.75, MAT.white, tvG);
  bx(-4.85, -1.75, GFH + 0.5, GFH + 0.55, -7.22, -6.72, MAT.trim, tvG);
  for (const x of [-4.7, -1.9]) for (const z of [-7.1, -6.85]) bx(x - .02, x + .02, GFH, GFH + .1, z - .02, z + .02, MAT.trim, tvG);
  bx(-4.5, -2.1, GFH + 1.0, GFH + 2.3, -7.19, -7.13, MAT.trim, tvG);
  ob(0, -4.85, -1.75, -7.25, -6.72);
}
const tvTex = canvasTex(512, 288);
const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.2), new THREE.MeshBasicMaterial({ map: tvTex, toneMapped: false }));
tvScreen.position.set(-3.3, GFH + 1.65, -7.125); tvG.add(tvScreen);
const tvGlow = new THREE.PointLight(0xffb3c7, 0, 5, 2); tvGlow.position.set(-3.3, GFH + 1.6, -6.2); scene.add(tvGlow);
let tvOn = false, tvFinale = false, tvLines = ['HELLO'], tvLast = -1;
function drawTV(t) {
  const { g } = tvTex.userData, w = 512, h = 288;
  if (!tvOn) {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#15161b'); gr.addColorStop(1, '#2a2c34');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.05)'; g.beginPath(); g.moveTo(w * .55, 0); g.lineTo(w * .75, 0); g.lineTo(w * .35, h); g.lineTo(w * .15, h); g.fill();
    tvTex.needsUpdate = true; return;
  }
  const k0 = (Math.sin(t * 0.4) + 1) / 2, gr = g.createLinearGradient(0, 0, w, h);
  const [hueA, hueB] = isGames() ? [205, 320] : [355, 140];
  gr.addColorStop(0, `hsl(${lerp(hueA, hueB, k0)},62%,${lerp(46, 34, k0)}%)`); gr.addColorStop(1, `hsl(${lerp(hueB, hueA, k0)},58%,${lerp(28, 36, k0)}%)`);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    const x = (i * 97 + t * 40 * (1 + i % 3)) % (w + 20) - 10, y = (i * 53 + Math.sin(t + i) * 20 + 300) % h;
    g.fillStyle = ['#fff6', '#ffe08a', '#ffffffaa'][i % 3]; g.beginPath(); g.arc(x, y, 3 + i % 4, 0, 7); g.fill();
  }
  const lines = tvFinale ? ['MERRY', 'CHRISTMAS!', 'HO HO HO'] : tvLines;
  const idx = Math.floor(t / 2.2) % lines.length, k = (t / 2.2) % 1, sc = 1 + Math.max(0, 0.25 - k) * 1.2;
  g.save(); g.translate(w / 2, h / 2); g.scale(sc, sc); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  const text = lines[idx]; let fs = 78; g.font = `600 ${fs}px Fredoka, sans-serif`;
  while (g.measureText(text).width > w * .86 && fs > 20) { fs -= 4; g.font = `600 ${fs}px Fredoka, sans-serif`; }
  g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 12; g.fillText(text, 0, 4); g.restore();
  tvTex.needsUpdate = true;
}
drawTV(0);

// photo frames on the back wall
const framesG = new THREE.Group(); scene.add(framesG);
const frameList = [];
const PICS = [
  (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffb98a'); gr.addColorStop(.6, '#ff8a8a'); gr.addColorStop(.61, '#5b7fb5'); gr.addColorStop(1, '#2f4f86'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(w / 2, h * .6, w * .18, Math.PI, 0); g.fill(); },
  (g, w, h) => { g.fillStyle = '#fdf0e3'; g.fillRect(0, 0, w, h); g.fillStyle = '#ef6f5e'; const s = w * .2; g.beginPath(); g.moveTo(w / 2, h * .42 + s); g.bezierCurveTo(w / 2 - s * 2.2, h * .42 - s * .4, w / 2 - s * .6, h * .42 - s * 1.6, w / 2, h * .42 - s * .5); g.bezierCurveTo(w / 2 + s * .6, h * .42 - s * 1.6, w / 2 + s * 2.2, h * .42 - s * .4, w / 2, h * .42 + s); g.fill(); for (const [x, c] of [[.36, '#ef6f5e'], [.64, '#3f8fb0']]) { g.fillStyle = c; g.beginPath(); g.arc(w * x, h * .74, w * .07, 0, 7); g.fill(); g.fillRect(w * x - w * .06, h * .8, w * .12, h * .2); } },
  (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#cfe6f3'); gr.addColorStop(1, '#f5f1e8'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#7d9fb8'; g.beginPath(); g.moveTo(0, h); g.lineTo(w * .3, h * .35); g.lineTo(w * .55, h * .75); g.lineTo(w * .75, h * .3); g.lineTo(w, h * .8); g.lineTo(w, h); g.fill(); g.fillStyle = '#5d8a6c'; g.fillRect(0, h * .88, w, h * .12); },
];
function makeFrame(w, h, x, y, picIdx) {
  const pivot = new THREE.Group(); pivot.position.set(x, y + h / 2, -7.17); framesG.add(pivot);
  const inner = new THREE.Group(); inner.position.y = -h / 2; pivot.add(inner);
  box(w, h, 0.05, MAT.trim, 0, 0, 0, inner);
  const matte = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.08), mat('#fbfaf7', { roughness: .9 })); matte.position.z = 0.027; inner.add(matte);
  const tex = canvasTex(256, Math.round(256 * (h - 0.22) / (w - 0.22)), PICS[picIdx]);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.22, h - 0.22), mat('#ffffff', { map: tex, roughness: .4 })); pic.position.z = 0.03; inner.add(pic);
  frameList.push({ pivot, pic, swing: 0, phase: rnd() * 6 });
}
makeFrame(0.62, 0.82, -0.95, GFH + 1.35, 1);
makeFrame(0.8, 0.55, -0.05, GFH + 1.7, 0);
makeFrame(0.6, 0.5, -0.1, GFH + 1.05, 2);
(C.photos || []).slice(0, 3).forEach((src, i) => {
  if (!src) return;
  new THREE.TextureLoader().load(src, (t) => { t.colorSpace = THREE.SRGBColorSpace; frameList[i].pic.material.map = t; frameList[i].pic.material.needsUpdate = true; });
});

// floor lamp
const lampG = new THREE.Group(); scene.add(lampG);
const LAMP = V(-5.35, GFH, -6.55);
const lampHead = V(LAMP.x + 0.6, GFH + 2.25, LAMP.z + 0.55);
const lampDir = V(0.4, -1, 0.45).normalize();
const shadeIn = mat('#fff4d6', { emissive: '#ffd58a', emissiveIntensity: 0, side: THREE.BackSide }); shadeIn.userData.keep = true;
const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff2c4', toneMapped: false }); bulbMat.userData.keep = true;
{
  const apex = V(LAMP.x, GFH + 1.25, LAMP.z);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; rod(V(LAMP.x + Math.cos(a) * 0.36, GFH, LAMP.z + Math.sin(a) * 0.36), apex, 0.016, MAT.trim, lampG); }
  rod(apex, V(LAMP.x, GFH + 1.95, LAMP.z), 0.018, MAT.trim, lampG);
  rod(V(LAMP.x, GFH + 1.95, LAMP.z), lampHead, 0.016, MAT.trim, lampG);
  const shade = add(new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.36, 28, 1, true), MAT.trim), lampG);
  shade.position.copy(lampHead).addScaledVector(lampDir, 0.08); shade.quaternion.setFromUnitVectors(UP, lampDir.clone().negate());
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.35, 28, 1, true), shadeIn); inner.position.copy(shade.position); inner.quaternion.copy(shade.quaternion); lampG.add(inner);
  sph(0.06, bulbMat, 0, 0, 0, lampG).position.copy(lampHead).addScaledVector(lampDir, 0.17);
  ob(0, LAMP.x - 0.4, LAMP.x + 0.4, LAMP.z - 0.4, LAMP.z + 0.4);
}
const lampLight = new THREE.SpotLight(0xffd59a, 0, 8, 0.9, 0.6, 1.6);
lampLight.position.copy(lampHead).addScaledVector(lampDir, 0.12); lampLight.target.position.copy(lampHead).addScaledVector(lampDir, 4);
scene.add(lampLight, lampLight.target);
let lampOn = 0, lampTarget = 0; const BULB = new THREE.Color('#fff2c4');

// rug + coffee table
const TBL = V(-3.6, GFH, -5.2);
{
  const rugTex = canvasTex(512, 384, (g, w, h) => { g.fillStyle = '#e4ddd2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c7bba9'; g.lineWidth = 10; g.strokeRect(22, 22, w - 44, h - 44); g.fillStyle = 'rgba(0,0,0,.03)'; for (let i = 0; i < 4000; i++) g.fillRect(rnd() * w, rnd() * h, 2, 2); });
  bx(-5.3, -1.9, GFH + 0.015, GFH + 0.035, -6.35, -4.0, mat('#fff', { map: rugTex, roughness: 1 }));
}
const tableG = new THREE.Group(); tableG.position.copy(TBL); scene.add(tableG);
const note = new THREE.Group(), vase = new THREE.Group(), books = new THREE.Group();
{
  rbox(1.4, 0.07, 0.8, 0.03, MAT.white, 0, 0.45, 0, tableG);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(V(sx * 0.5, 0.42, sz * 0.25), V(sx * 0.6, 0, sz * 0.32), 0.022, MAT.trim, tableG);
  books.position.set(-0.4, 0.485, -0.1); tableG.add(books);
  box(0.38, 0.06, 0.27, mat('#3f8fb0'), 0, 0.03, 0, books);
  box(0.34, 0.05, 0.25, mat('#f2b544'), 0.01, 0.085, 0.01, books).rotation.y = 0.12;
  box(0.36, 0.035, 0.26, mat('#f7f4ee'), -0.01, 0.13, 0, books).rotation.y = -0.08;
  note.position.set(0, 0.15, 0); books.add(note);
  box(0.22, 0.01, 0.15, mat('#fff6d8'), 0, 0, 0, note).rotation.y = .3;
  vase.position.set(0.45, 0.485, 0.15); tableG.add(vase);
  cyl(0.05, 0.07, 0.18, mat('#ffffff', { roughness: .2 }), 0, 0.09, 0, vase);
  rod(V(0, 0.16, 0), V(0.02, 0.38, 0), 0.007, mat('#3c8a3f'), vase);
  sph(0.055, mat('#e8482f', { roughness: .5 }), 0.02, 0.41, 0, vase);
  ob(0, TBL.x - 0.7, TBL.x + 0.7, TBL.z - 0.4, TBL.z + 0.4);
}
let noteUp = 0, noteTarget = 0, vaseHop = 0;
// two cocoa mugs that appear on the table in front of whoever sits on the sofa (one per seat), steaming
const mugs = [[-0.6, '#c8373b'], [0.2, '#2f7d4f']].map(([x, col]) => {
  const g = new THREE.Group(); g.position.set(x, 0.485, 0.25); g.visible = false; g.scale.setScalar(0.001); tableG.add(g);
  const cm = mat(col, { roughness: 0.35 });
  cyl(0.05, 0.045, 0.11, cm, 0, 0.055, 0, g);
  cyl(0.051, 0.051, 0.012, mat('#fbf6ee', { roughness: 0.3 }), 0, 0.105, 0, g);
  cyl(0.043, 0.043, 0.01, mat('#6b3f27', { roughness: 0.4 }), 0, 0.1, 0, g);
  for (const [mx, mz] of [[0.012, 0.01], [-0.014, -0.006], [0.004, -0.018]]) box(0.016, 0.014, 0.016, mat('#fffaf2'), mx, 0.108, mz, g).rotation.y = mx * 40;
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 14, Math.PI), cm); h.position.set(0.05, 0.055, 0); h.rotation.z = -Math.PI / 2; g.add(h);
  return { g, k: 0, v: 0, steamIn: Math.random() };
});
const STEAM = new THREE.Color('#ffffff');
let cosyIn = 3;
function updateMugs(dt) {
  let both = true;
  mugs.forEach((m, i) => {
    const on = seatTaken(SEATS[i]); if (!on) both = false;
    m.v += ((on ? 1 : 0) - m.k) * 90 * dt; m.v *= Math.exp(-11 * dt); m.k += m.v * dt;   // springy pop in / out
    if (!on && m.k < 0.02) { m.k = 0; m.v = 0; }
    m.g.visible = m.k > 0.01; m.g.scale.setScalar(Math.max(0.001, m.k * 1.35));
    if (on && m.k > 0.6 && (m.steamIn -= dt) <= 0) {
      m.steamIn = 0.22 + Math.random() * 0.15;
      const p = m.g.getWorldPosition(V()); p.y += 0.17;
      puff(p.add(V((Math.random() - 0.5) * 0.03, 0, (Math.random() - 0.5) * 0.03)), V((Math.random() - 0.5) * 0.04, 0.2 + Math.random() * 0.08, (Math.random() - 0.5) * 0.04), 2.4, 0.08, 1.2, STEAM, 0.85, 0.15);
    }
  });
  if (both && mugs.every(m => m.k > 0.6) && (cosyIn -= dt) <= 0) {        // two people side by side: a little heart now and then
    cosyIn = 5 + Math.random() * 4;
    floater(heartTex, V(TBL.x - 0.2, TBL.y + 0.75, TBL.z + 0.27), V(0, 0.45, 0), 2.4, 0.18, '#f47b9c');
  }
}

// frost on the glass: grows in as the night gets cold, clears in the day
let frostK = 0;
function updateFrost(dt) {
  const want = clamp((night - 0.35) / 0.5, 0, 1) * 0.85 * clamp(1 - looks.thawed() * 3, 0, 1);
  if (Math.abs(want - frostK) < 0.002 && frostM.userData.baseOp === frostK) return;
  frostK = lerp(frostK, want, Math.min(1, dt * 0.6));
  frostM.opacity = frostM.userData.baseOp = frostK;
  for (const f of [upperFade, roofFade]) { const c = f.cache.get(frostM); if (c) c.userData.baseOp = frostK; }
}

// L-sofa facing the TV
const sofaG = new THREE.Group(); scene.add(sofaG);
{
  const F = MAT.fabric, F2 = MAT.fabric2, y0 = GFH;
  rbox(3.0, 0.36, 0.9, 0.06, F2, -3.3, y0 + 0.24, -3.45, sofaG);
  rbox(3.0, 0.6, 0.3, 0.1, F, -3.3, y0 + 0.66, -3.05, sofaG);
  rbox(0.9, 0.36, 0.8, 0.06, F2, -2.25, y0 + 0.24, -4.3, sofaG);
  rbox(0.25, 0.3, 0.9, 0.1, F, -4.92, y0 + 0.55, -3.45, sofaG);
  for (let i = 0; i < 2; i++) rbox(1.0, 0.15, 0.75, 0.06, F, -4.2 + i * 1.0, y0 + 0.49, -3.5, sofaG);
  rbox(0.88, 0.15, 1.5, 0.06, F, -2.25, y0 + 0.49, -3.95, sofaG);
  for (let i = 0; i < 3; i++) { const c = rbox(0.95, 0.48, 0.24, 0.1, F, -4.25 + i * 0.98, y0 + 0.78, -3.25, sofaG); c.rotation.x = -0.12; }
  const stripe = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#f7f5f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f3b5c'; for (let i = 0; i < 6; i++) g.fillRect(0, i * 22 + 4, w, 10); });
  const pm = mat('#fff', { map: stripe, roughness: .95 });
  for (const [x, ry] of [[-4.6, 0.3], [-2.4, -0.3]]) { const p = rbox(0.42, 0.4, 0.16, 0.07, pm, x, y0 + 0.78, -3.35, sofaG); p.rotation.set(-0.2, ry, 0); }
  ob(0, -4.8, -1.8, -3.9, -3.0); ob(0, -2.7, -1.8, -4.7, -3.9);
}
const SEATS = [{ seat: [-4.2, -3.55], app: [-4.2, -4.4], y: GFH + 0.29, yaw: Math.PI }, { seat: [-3.25, -3.55], app: [-3.25, -4.4], y: GFH + 0.29, yaw: Math.PI }];

// a little gramophone on the kitchen counter: press it to put on a carol for the whole house
const GRAMO = V(0.15, GFH + 0.9, -2.75);
const gramoG = new THREE.Group(); gramoG.position.copy(GRAMO); scene.add(gramoG);
const brass = mat('#d6a64a', { metalness: 0.75, roughness: 0.3 });
const platter = new THREE.Group();
{
  rbox(0.44, 0.13, 0.44, 0.025, mat('#7a4a2b', { roughness: 0.55 }), 0, 0.065, 0, gramoG);
  box(0.46, 0.02, 0.46, mat('#5b3520', { roughness: 0.6 }), 0, 0.01, 0, gramoG);
  const crank = rod(V(0.22, 0.07, 0.05), V(0.3, 0.07, 0.05), 0.008, brass, gramoG); crank.castShadow = false;
  sph(0.018, mat('#2b1b12'), 0.31, 0.07, 0.05, gramoG);
  platter.position.set(-0.03, 0.135, 0.02); gramoG.add(platter);
  cyl(0.175, 0.175, 0.012, mat('#16161a', { roughness: 0.25 }), 0, 0.006, 0, platter, 40);
  cyl(0.055, 0.055, 0.003, mat('#c8373b', { roughness: 0.5 }), 0, 0.0135, 0, platter, 24);
  box(0.02, 0.004, 0.06, mat('#f2c46a'), 0.025, 0.016, 0, platter);       // a mark on the label so you can see it turn
  // tone arm + the horn rising out of the back corner
  cyl(0.02, 0.025, 0.05, brass, 0.15, 0.155, -0.15, gramoG);
  rod(V(0.15, 0.18, -0.15), V(0.02, 0.165, 0.08), 0.009, brass, gramoG);
  const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new THREE.Vector2(0.018 + Math.pow(t, 2.6) * 0.2, t * 0.42)); }
  const hornM = mat('#d6a64a', { metalness: 0.7, roughness: 0.28, side: THREE.DoubleSide });
  const horn = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), hornM); horn.castShadow = true;
  horn.position.set(0.15, 0.17, -0.15); horn.rotation.set(0, 0, 0.95); gramoG.add(horn);               // flares out toward the living room
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.218, 0.01, 8, 32), brass); lip.position.set(0, 0.42, 0); lip.rotation.x = Math.PI / 2; horn.add(lip);
  gramoG.userData.mouth = V(0.15 - Math.sin(0.95) * 0.45, 0.17 + Math.cos(0.95) * 0.45, -0.15);   // where the notes come out
}


// slim kitchen counter on the side glass wall + sideboard under the top of the stairs
{
  bx(-0.1, 0.45, GFH, GFH + 0.85, -4.6, -2.4, mat('#3a3b40', { roughness: .4 }));
  bx(-0.15, 0.45, GFH + 0.85, GFH + 0.9, -4.65, -2.35, mat('#f1ede6', { roughness: .3 }));
  for (const z of [-4.0, -3.0]) { rod(V(-0.4, UFH - 0.4, z), V(-0.4, GFH + 1.9, z), 0.006, MAT.trim); sph(0.09, glowM('#ffd9a0'), -0.4, GFH + 1.85, z, scene, 12).castShadow = false; }
  ob(0, -0.15, 0.45, -4.65, -2.35);
  bx(-7.2, -6.0, GFH, GFH + 0.9, -7.2, -6.6, MAT.white); ob(0, -7.2, -6.0, -7.2, -6.6);
}

const RT = V(-5.0, GFH, 0.95);   // the Christmas tree stands here on the deck (built after the lights below)

// garden flower bed + sapling ("plant")
const PLANT = V(2.8, 0, 4.5);
const plantG = new THREE.Group(); plantG.position.copy(PLANT); scene.add(plantG);
const blooms = [];
{
  bx(-1.1, 1.1, 0, 0.3, -0.8, 0.8, MAT.dark2, plantG);
  bx(-1.0, 1.0, 0.3, 0.32, -0.7, 0.7, mat('#5a4636'), plantG);
  roundTree(0, 0, 0.75, 0.3, plantG, [MAT.leaf2, MAT.leaf]);
  for (let i = 0; i < 6; i++) shrub(-0.75 + (i % 3) * 0.75, i < 3 ? -0.4 : 0.4, 0.45, 0.3, plantG);
  const pet = ['#f47b9c', '#ffd35c', '#ffffff', '#ef6f5e'].map(c => mat(c, { roughness: .5 }));
  for (let i = 0; i < 16; i++) { const f = sph(0.07, pet[i % 4], -0.9 + rnd() * 1.8, 0.62 + rnd() * 0.15, -0.6 + rnd() * 1.2, plantG, 10); f.scale.setScalar(0.001); blooms.push(f); }
  ob(0, PLANT.x - 1.1, PLANT.x + 1.1, PLANT.z - 0.8, PLANT.z + 0.8);
}
let bloomTarget = 0, bloom = 0;

// ───────────────────────── upper floor (fades when you're downstairs under it) ─────────────────────────
const upperG = new THREE.Group(); scene.add(upperG); let upperFade = null;      // (filled further down, when everything upstairs is there)
const roofG = new THREE.Group(); scene.add(roofG);
{
  const U = UFH, S = U - 0.4, p = upperG;
  // slab with a stairwell hole
  bx(-7.5, 4.5, S, U, -7.5, STAIR.z0, MAT.dark, p);
  bx(-7.5, 4.5, S, U, STAIR.z1, 0.5, MAT.dark, p);
  bx(STAIR.x1, 4.5, S, U, STAIR.z0, STAIR.z1, MAT.dark, p);
  bx(-7.5, STAIR.x0, S, U, STAIR.z0, STAIR.z1, MAT.dark, p);
  // floor finishes
  const deckM = floorM(TEX.deck, 2, 2, '#8d8781');
  bx(-5.9, -2.5, U, U + 0.012, -3.5, 0.5, deckM, p); bx(-7.5, -5.9, U, U + 0.012, -2.0, 0.5, deckM, p);
  bx(-2.5, 4.5, U, U + 0.012, -1.5, 0.5, deckM, p);
  bx(-5.9, -2.5, U, U + 0.012, -7.25, -3.5, floorM(TEX.floor, 2, 2), p); bx(-7.25, -5.9, U, U + 0.012, -7.25, STAIR.z0, floorM(TEX.floor, 1, 1), p);
  bx(-2.5, 1.3, U, U + 0.012, -7.25, -1.5, floorM(TEX.floor, 2, 2), p);
  bx(1.3, 4.45, U, U + 0.012, -7.25, -1.5, floorM(TEX.oak, 2, 2), p);
  // back walls
  bx(-7.5, -7.25, U, ROOF, -7.5, -3.5, MAT.dark, p); bx(-7.25, -7.2, U, ROOF, -7.25, -3.5, woodM(2, 1), p);
  bx(-7.5, 4.5, U, ROOF, -7.5, -7.25, MAT.dark, p); bx(-7.25, 1.3, U, ROOF, -7.25, -7.2, woodM(4, 1), p); bx(1.3, 4.45, U, ROOF, -7.25, -7.2, MAT.plaster, p);
  ob(1, -7.5, -7.2, -7.5, -3.5); ob(1, -7.5, 4.5, -7.5, -7.2);
  // hall ↔ study wall (wood, with a door)
  bx(-2.55, -2.45, U, ROOF, -7.25, -5.6, woodM(1, 1), p); bx(-2.55, -2.45, U, ROOF, -4.4, -3.5, woodM(1, 1), p); bx(-2.55, -2.45, U + 2.3, ROOF, -5.6, -4.4, woodM(1, .3), p);
  ob(1, -2.55, -2.45, -7.25, -5.6); ob(1, -2.55, -2.45, -4.4, -3.5);
  // hall front glass with door, terrace↔study glass
  glassWall(-5.9, -4.4, -3.5, -3.5, U, ROOF, p); glassWall(-3.4, -2.5, -3.5, -3.5, U, ROOF, p); bx(-4.4, -3.4, U + 2.3, ROOF, -3.54, -3.46, MAT.trim, p);
  ob(1, -5.9, -4.4, -3.55, -3.45); ob(1, -3.4, -2.5, -3.55, -3.45);
  glassWall(-2.5, -2.5, -3.5, -1.5, U, ROOF, p); ob(1, -2.55, -2.45, -3.5, -1.5);
  // study front glass with door
  glassWall(-2.5, -1.2, -1.5, -1.5, U, ROOF, p); glassWall(0.0, 1.3, -1.5, -1.5, U, ROOF, p); bx(-1.2, 0.0, U + 2.3, ROOF, -1.54, -1.46, MAT.trim, p);
  ob(1, -2.5, -1.2, -1.55, -1.45); ob(1, 0.0, 1.3, -1.55, -1.45);
  // study ↔ bedroom wall with door
  bx(1.25, 1.35, U, ROOF, -7.25, -4.6, MAT.plaster, p); bx(1.25, 1.35, U, ROOF, -3.4, -1.5, MAT.plaster, p); bx(1.25, 1.35, U + 2.3, ROOF, -4.6, -3.4, MAT.plaster, p);
  ob(1, 1.25, 1.35, -7.25, -4.6); ob(1, 1.25, 1.35, -3.4, -1.5);
  // bedroom glass box: front + side, with a thick dark frame like the picture
  glassWall(1.35, 2.2, -1.5, -1.5, U, ROOF, p); glassWall(3.2, 4.45, -1.5, -1.5, U, ROOF, p); bx(2.2, 3.2, U + 2.3, ROOF, -1.54, -1.46, MAT.trim, p);
  ob(1, 1.35, 2.2, -1.55, -1.45); ob(1, 3.2, 4.45, -1.55, -1.45);
  glassWall(4.45, 4.45, -7.25, -1.5, U, ROOF, p); ob(1, 4.4, 4.5, -7.25, -1.5);
  bx(4.45, 4.75, U - 0.4, ROOF + 0.3, -7.5, -7.2, MAT.dark, p); bx(4.45, 4.75, U - 0.4, ROOF + 0.3, -1.6, -1.3, MAT.dark, p);
  bx(4.45, 4.75, U - 0.4, U + 0.1, -7.5, -1.3, MAT.dark, p);
  bx(1.3, 4.75, U - 0.4, U + 0.1, -1.6, -1.3, MAT.dark, p);
  // railings: terrace + balcony + stairwell
  railing(-7.5, 0.45, 4.5, 0.45, U, p, 0.95, true); railing(-7.45, -3.5, -7.45, STAR.z0 - 0.05, U, p, 0.95, true); railing(-7.45, STAR.z1 + 0.05, -7.45, 0.5, U, p, 0.95, true); railing(4.45, -1.5, 4.45, 0.5, U, p, 0.95, true);
  railing(STAIR.x1 + 0.03, STAIR.z0, STAIR.x1 + 0.03, STAIR.z1, U, p); railing(STAIR.x0, STAIR.z1 - 0.03, STAIR.x1, STAIR.z1 - 0.03, U, p);
  // study: desk, chair, orange armchair, bookshelf
  bx(-1.9, 0.3, U + 0.72, U + 0.77, -7.2, -6.5, mat('#c58a52', { map: tiled(TEX.wood, 1, .4) }), p);
  for (const x of [-1.85, 0.25]) bx(x - 0.03, x + 0.03, U, U + 0.72, -7.15, -6.55, MAT.trim, p);
  bx(-0.95, -0.55, U + 0.9, U + 1.4, -7.15, -7.1, MAT.trim, p);
  rbox(0.45, 0.08, 0.45, 0.03, MAT.trim, -0.8, U + 0.48, -6.0, p); rbox(0.45, 0.5, 0.06, 0.03, MAT.trim, -0.8, U + 0.75, -5.8, p);
  { const a = new THREE.Group(); a.position.set(0.5, U, -2.5); a.rotation.y = -2.4; p.add(a); rbox(0.8, 0.35, 0.75, 0.1, MAT.orange, 0, 0.3, 0, a); rbox(0.8, 0.55, 0.18, 0.08, MAT.orange, 0, 0.65, -0.3, a); for (const s of [-1, 1]) rbox(0.15, 0.3, 0.7, 0.06, MAT.orange, s * 0.38, 0.55, 0, a); }
  bx(-2.4, -1.95, U, U + 2.4, -6.8, -5.8, woodM(1, 1), p);
  const bookCols = ['#ef6f5e', '#3f8fb0', '#f2b544', '#3aa6a0', '#7a6cd6', '#f7f4ee'];
  for (let s = 0; s < 4; s++) for (let i = 0; i < 6; i++) bx(-2.35, -2.0, U + 0.15 + s * 0.58, U + 0.5 + s * 0.58 + rnd() * 0.08, -6.75 + i * 0.16, -6.62 + i * 0.16, mat(bookCols[(s + i) % 6]), p);
  ob(1, -1.9, 0.3, -7.2, -6.5); ob(1, -1.05, -0.55, -6.25, -5.75); ob(1, 0.1, 0.9, -2.9, -2.1); ob(1, -2.45, -1.95, -6.8, -5.8);
  // hall: shelf + plant
  bx(-5.5, -3.5, U, U + 1.0, -7.2, -6.85, MAT.white, p); for (let i = 0; i < 5; i++) bx(-5.3 + i * 0.4, -5.0 + i * 0.4, U + 1.0, U + 1.25 + (i % 2) * .1, -7.1, -6.95, mat(bookCols[i]), p);
  cyl(0.22, 0.18, 0.45, MAT.white, -3.0, U + 0.225, -6.8, p); shrub(-3.0, -6.8, 0.8, U + 0.4, p);
  ob(1, -5.5, -3.5, -7.2, -6.85); ob(1, -3.25, -2.75, -7.05, -6.55);
  // bedroom: bed, nightstands, little lamps
  bx(1.9, 3.7, U, U + 0.32, -7.2, -4.9, MAT.trim, p);
  rbox(1.75, 0.24, 2.2, 0.08, MAT.white, 2.8, U + 0.44, -6.05, p);
  rbox(1.8, 0.1, 1.4, 0.05, mat('#e8873a', { roughness: .9 }), 2.8, U + 0.58, -5.65, p);
  for (const x of [2.35, 3.25]) rbox(0.65, 0.18, 0.35, 0.08, MAT.fabric, x, U + 0.65, -6.9, p);
  bx(1.85, 4.0, U, U + 1.3, -7.24, -7.15, woodM(1, 1), p);
  for (const x of [1.55, 4.05]) { bx(x - 0.22, x + 0.22, U, U + 0.45, -7.15, -6.75, MAT.white, p); const l = sph(0.1, glowM('#ffd9a0'), x, U + 0.62, -6.95, p, 12); l.castShadow = false; }
  ob(1, 1.3, 4.3, -7.2, -4.9);
  // terrace: loungers, tree planter
  for (const { g, seat: [x] } of LOUNGERS) {
    p.add(g); bx(x - 0.33, x + 0.33, U, U + 0.25, -1.6, 0.2, MAT.trim, g);
    rbox(0.66, 0.12, 1.3, 0.05, MAT.white, x, U + 0.31, -0.35, g);
    const back = rbox(0.66, 0.12, 0.6, 0.05, MAT.white, x, U + 0.5, -1.25, g); back.rotation.x = 0.7;
    ob(1, x - 0.35, x + 0.35, -1.6, 0.2);
  }
  bx(-7.3, -6.3, U, U + 0.55, -0.35, 0.3, MAT.dark2, p);
  roundTree(-6.8, 0.02, 0.58, U + 0.55, p, [MAT.autumn, MAT.autumn2, MAT.autumn]);
  ob(1, -7.3, -6.3, -0.35, 0.3);
  for (const [x, z] of panelsGF) bx(x - 0.5, x + 0.5, S - 0.03, S - 0.01, z - 0.5, z + 0.5, glowM('#ffe7c2'), p).castShadow = false;
  // soffit lights under the cantilever
  for (const [x, z] of [[1.5, -0.2], [3.5, -0.2], [-1.0, -0.2], [3.9, -3.5]]) { const s = cyl(0.08, 0.08, 0.02, glowM('#fff0d0'), x, S - 0.011, z, p, 14); s.castShadow = false; }
  // ceiling glow panels upstairs (part of the roof, so they fade with it)
  for (const [x, z] of [[-0.6, -4.3], [2.9, -4.0], [-4.6, -5.4]]) { const s = bx(x - 0.45, x + 0.45, ROOF - 0.03, ROOF - 0.01, z - 0.45, z + 0.45, glowM('#ffe7c2'), roofG); s.castShadow = false; }
}
const starG = new THREE.Group(); scene.add(starG);
{
  const b = batch(), Y = STAR.y, W = '#9a6a45', D = '#1c1d21', D2 = '#303238', SN = '#f4f8fc', n = 11, run = -7.5 - STAR.x1; b.at(STAR.x, Y, STAR.z, DECK.turn, () => buildDeck(b));
  for (let i = 0; i < n; i++) { const x = -7.5 - (i + 0.5) * run / n, y = UFH + (i + 1) * (Y - UFH) / n; b.box(run / n + 0.05, 0.055, STAR.z1 - STAR.z0, i % 2 ? W : '#a8764e', x, y - 0.03, STAR.z); for (const k of [-1, 1]) b.box(run / n, 0.03, 0.14, SN, x, y + 0.008, STAR.z + k * 0.56, { only: 'snow' }); }
  for (const z of [STAR.z0, STAR.z1]) { b.rod([-7.42, UFH - 0.12, z], [STAR.x1 + 0.05, Y - 0.14, z], 0.07, D); const up = (k, h) => [-7.5 - k * run, UFH + k * (Y - UFH) + h, z]; for (const k of [0, 0.34, 0.67]) b.rod(up(k, 0), up(k, 0.93), 0.028, D); b.rod(up(0, 0.93), up(0.97, 0.93), 0.034, D); b.rod(up(0, 0.972), up(0.97, 0.972), 0.03, SN, { only: 'snow' }); for (const v of [0.22, 0.46, 0.7]) b.rod(up(0, v), up(0.97, v), 0.012, D2); }
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.3, a2 = (i + 1) / 7 * Math.PI * 2 + 0.3, q = (a, r, y) => [STAR.x + Math.cos(a) * r, y, STAR.z + Math.sin(a) * r]; b.rod(q(a, 2.2, -0.1), q(a, 2.2, Y - 0.2), 0.075, D, { seg: 12 }); for (const [u, v] of [[0.25, Y - 0.35], [Y - 0.35, 0.25]]) b.rod(q(a, 2.2, u), q(a2, 2.2, v), 0.02, D2, { seg: 6 }); b.rod(q(a, 2.2, Y - 0.34), q(a2, 2.2, Y - 0.34), 0.06, D); b.sph(0.36, SN, ...q(a, 2.2, 0.02), { s: [1, 0.4, 1], seg: 10, only: 'snow' }); }
  b.rod([-9.0, 0, STAR.z0], [-9.0, UFH + 1.0, STAR.z0], 0.06, D); b.rod([-9.0, 0, STAR.z1], [-9.0, UFH + 1.0, STAR.z1], 0.06, D); b.done(starG, { mats: { glass: glassM } });
}
warmLight(-0.6, 6.6, -4.3, 6); warmLight(2.9, 6.6, -4.2, 5); warmLight(-4.6, 6.6, -5.4, 4);

// roof (fades when you're upstairs under it)
{
  const R0 = ROOF, R1 = ROOF + 0.3, p = roofG;
  bx(-7.5, -2.5, R0, R1, -7.5, -3.5, MAT.dark, p);
  bx(-2.5, 4.75, R0, R1, -7.5, -1.3, MAT.dark, p);
  bx(-7.5, -4.3, R1, R1 + 1.2, -7.5, -5.2, mat('#57585d'), p);
  bx(-4.3, -2.9, R1, R1 + 0.7, -7.5, -6.2, mat('#77787c'), p);
  // box with an orange window (like the picture)
  bx(0.2, 1.9, R1, R1 + 1.6, -6.2, -4.6, MAT.dark2, p);
  const ow = bx(0.5, 1.6, R1 + 0.3, R1 + 1.3, -4.62, -4.58, glowM('#ff9a42'), p); ow.castShadow = false;
  // slatted screen box
  for (let i = 0; i < 16; i++) bx(1.9 + i * 0.14, 1.95 + i * 0.14, R1, R1 + 1.4, -7.5, -6.2, MAT.trim, p);
  bx(1.9, 4.2, R1 + 1.4, R1 + 1.45, -7.5, -6.2, MAT.trim, p);
  // rooftop planter + rail
  bx(1.5, 4.6, R1, R1 + 0.3, -1.75, -1.4, MAT.dark2, p); for (let x = 1.7; x < 4.5; x += 0.45) shrub(x, -1.57, 0.45, R1 + 0.25, p);
  railing(1.5, -1.36, 4.7, -1.36, R1, p, 0.6, true);
  // pergola over the balcony
  for (let x = -2.4; x <= 1.2; x += 0.3) bx(x - 0.04, x + 0.04, R0 - 0.05, R0 + 0.12, -1.5, 0.45, MAT.trim, p);
  bx(-2.5, 1.3, R0 + 0.12, R0 + 0.18, 0.35, 0.45, MAT.trim, p);
  // a layer of snow on every flat roof
  const S = MAT.snow;
  bx(-7.55, -2.5, R1, R1 + 0.08, -7.55, -3.45, S, p); bx(-2.5, 4.8, R1, R1 + 0.08, -7.55, -1.78, S, p);
  bx(-7.55, -4.25, R1 + 1.2, R1 + 1.28, -7.55, -5.15, S, p); bx(-4.3, -2.85, R1 + 0.7, R1 + 0.78, -7.55, -6.15, S, p);
  bx(0.15, 1.95, R1 + 1.6, R1 + 1.68, -6.25, -4.55, S, p); bx(1.88, 4.22, R1 + 1.45, R1 + 1.5, -7.52, -6.18, S, p);
  bx(-2.5, 1.3, R0 + 0.18, R0 + 0.22, -1.5, 0.45, S, p);
}

// ───────────────────────── brick chimney on the roof (the fireplace on the side deck is right below it) ─────────────────────────
const CHIMNEY = V(3.4, ROOF + 0.3 + 1.55, -4.45);   // top of the flue pots: smoke and Santa mail come out here
{
  const brickTex = canvasTex(256, 256, (g, W) => {
    g.fillStyle = '#d9cfc4'; g.fillRect(0, 0, W, W);                                   // mortar
    const bh = W / 8, bw = W / 4;
    for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) {
      const x = c * bw + (r % 2 ? bw / 2 : 0), v = rnd();
      g.fillStyle = `rgb(${150 + v * 40 | 0},${70 + v * 22 | 0},${56 + v * 16 | 0})`;
      g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
      g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 3, r * bh + 3, bw - 6, 3);
    }
  });
  brickTex.wrapS = brickTex.wrapT = THREE.RepeatWrapping;
  const brick = mat('#ffffff', { map: tiled(brickTex, 1, 2), roughness: 0.9 }), R1 = ROOF + 0.3, p = roofG;
  const [x, z] = [CHIMNEY.x, CHIMNEY.z];
  bx(x - 0.36, x + 0.36, R1, R1 + 1.25, z - 0.32, z + 0.32, brick, p);
  bx(x - 0.43, x + 0.43, R1 + 1.25, R1 + 1.36, z - 0.39, z + 0.39, mat('#5b5552', { roughness: 0.8 }), p);   // stone cap
  bx(x - 0.44, x + 0.44, R1 + 1.36, R1 + 1.42, z - 0.4, z + 0.4, MAT.snow, p);
  const pot = mat('#b5653f', { roughness: 0.7 });
  for (const dx of [-0.15, 0.15]) { cyl(0.09, 0.11, 0.2, pot, x + dx, R1 + 1.5, z, p, 14); cyl(0.11, 0.11, 0.035, pot, x + dx, R1 + 1.6, z, p, 14); }
  bx(x - 0.37, x + 0.37, R1, R1 + 0.12, z - 0.33, z + 0.33, MAT.snow, p);                // snow banked round its foot
}

// ───────────────────────── icicles under the roof edges and the cantilever ─────────────────────────
const iceM = new THREE.MeshStandardMaterial({ color: '#e3f3ff', roughness: 0.12, metalness: 0.05, emissive: new THREE.Color('#bfe0ff'), emissiveIntensity: 0.08, transparent: true, opacity: 0.88 }); iceM.userData.snow = true; iceM.userData.melts = false; const icePlaces = [];      // (they get shorter instead)
function icicles(p, edges) {                     // edges: [x0, z0, x1, z1, y] — a line under a roof edge
  const geo = new THREE.ConeGeometry(0.032, 1, 6).rotateX(Math.PI).translate(0, -0.5, 0);
  const list = [];
  for (const [x0, z0, x1, z1, y] of edges) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    for (let d = 0.05 + rnd() * 0.1; d < len - 0.04; d += 0.11 + rnd() * 0.16) {
      if (rnd() < 0.18) { d += 0.2; continue; }                                        // gaps, so it doesn't look like a comb
      const k = d / len, long = rnd() < 0.15;
      list.push([lerp(x0, x1, k), y, lerp(z0, z1, k), long ? 0.38 + rnd() * 0.25 : 0.07 + rnd() * 0.22, 0.7 + rnd() * 0.6]);
    }
  }
  const m = new THREE.InstancedMesh(geo, iceM, list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  list.forEach(([x, y, z, l, w], i) => m.setMatrixAt(i, m4.compose(V(x, y, z), q, V(w, l, w))));
  m.castShadow = false; m.receiveShadow = false; p.add(m); icePlaces.push({ o: m, list }); return m;
}
icicles(roofG, [
  [1.3, -1.28, 4.75, -1.28, ROOF], [4.77, -7.5, 4.77, -1.3, ROOF],                     // right roof: front + side
  [-7.5, -3.48, -2.5, -3.48, ROOF],                                                     // left roof front, over the hall
  [0.2, -4.58, 1.9, -4.58, ROOF + 0.3 + 1.6],                                           // little box with the orange window
]);
icicles(upperG, [
  [-7.5, 0.52, 4.5, 0.52, UFH - 0.4],                                                   // the long cantilever over the deck
  [4.77, -7.5, 4.77, -1.3, UFH - 0.4],
]);

// ───────────────────────── spot props upstairs: blinds, balloons ─────────────────────────
const windowG = new THREE.Group(); upperG.add(windowG);
const blinds = [];
{
  const N = 22, SP = 0.12, z0 = -7.1, z1 = -1.65, pw = (z1 - z0) / 3, slatMat = mat('#fbfbfa', { roughness: 0.6 });
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(); g.position.set(4.33, ROOF - 0.1, z0 + pw * (i + .5)); g.rotation.y = Math.PI / 2; windowG.add(g);
    box(pw - 0.06, 0.09, 0.1, MAT.white, 0, 0, 0, g);
    const slats = [];
    for (let k = 0; k < N; k++) slats.push(box(pw - 0.12, 0.016, 0.1, slatMat, 0, 0, 0, g));
    const bar = box(pw - 0.1, 0.04, 0.11, mat('#d9d9d6'), 0, 0, 0, g);
    const d = [0.75, 0.82, 0.7][i];
    blinds.push({ g, slats, bar, N, SP, drop: d, target: d });
  }
}
function layoutBlinds(dt) {
  for (const b of blinds) {
    b.drop = lerp(b.drop, b.target, Math.min(1, dt * 2.2));
    b.slats.forEach((s, k) => { s.position.y = -0.07 - (k + 1) * b.SP * b.drop - k * 0.006 * (1 - b.drop); s.rotation.x = 0.35 * b.drop; });
    b.bar.position.y = -0.1 - (b.N + 1) * b.SP * b.drop - b.N * 0.006 * (1 - b.drop);
  }
}
layoutBlinds(1);


const BAL = V(-5.4, UFH, -2.9);
const balloonG = new THREE.Group(); balloonG.position.copy(BAL); upperG.add(balloonG);
const balloons = [];
{
  box(0.18, 0.12, 0.18, mat('#2f3b5c'), 0, 0.06, 0, balloonG);
  const cols = ['#d94141', '#f2b544', '#2f8a4e', '#ffffff', '#c43a3a'];
  const lineMat = new THREE.LineBasicMaterial({ color: '#8a8580' });
  cols.forEach((c, i) => {
    const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: .25, clearcoat: 1, clearcoatRoughness: .2 });
    const b = new THREE.Group(); balloonG.add(b);
    const s = sph(0.27, m, 0, 0, 0, b, 28); s.scale.set(1, 1.18, 1);
    const knot = add(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 10), m), b); knot.position.y = -0.34; knot.rotation.x = Math.PI;
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
    const line = new THREE.Line(geo, lineMat); balloonG.add(line);
    const a = i * 1.3;
    balloons.push({ g: b, line, base: V(Math.cos(a) * 0.32, 2.4 + (i % 3) * 0.38, Math.sin(a) * 0.32 - 0.1), ph: rnd() * 6 });
  });
  ob(1, BAL.x - 0.35, BAL.x + 0.35, BAL.z - 0.3, BAL.z + 0.3);
}
let balloonJiggle = 0;

// ───────────────────────── bunting & fairy lights ─────────────────────────
const fairy = [];
const fairyMats = ['#ffd77a', '#ff6b6b', '#8fe39a'].map(c => { const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }); m.userData.base = new THREE.Color(c); m.userData.keep = true; return m; });
function bunting(a, b, sag, letters, yaw, p = scene) {
  const pts = [];
  for (let i = 0; i <= 40; i++) { const k = i / 40, q = a.clone().lerp(b, k); q.y -= Math.sin(k * Math.PI) * sag; pts.push(q); }
  const curve = new THREE.CatmullRomCurve3(pts);
  add(new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.008, 5), mat('#8d857c')), p, false);
  const cols = isGames() ? ['#e8622c', '#2f7f9e', '#f2b544', '#7a57b8', '#d9466f', '#3d9a63'] : ['#d94141', '#2f8a4e', '#f2b544', '#ffffff', '#c43a3a', '#3a9a5e'];
  for (let i = 0; i < letters.length; i++) {
    const ch = letters[i]; if (ch === ' ') continue;
    const q = curve.getPoint((i + 0.5) / letters.length), col = cols[i % cols.length];
    const tex = canvasTex(128, 140, (g) => { g.fillStyle = col; g.beginPath(); g.moveTo(4, 0); g.lineTo(124, 0); g.lineTo(64, 136); g.closePath(); g.fill(); if (ch !== '*') { g.fillStyle = col === '#ffffff' ? '#d94141' : '#fff'; g.font = '600 62px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 64, 46); } });
    const pivot = new THREE.Group(); pivot.position.copy(q); pivot.rotation.y = yaw; p.add(pivot);
    const geo = new THREE.PlaneGeometry(0.42, 0.46); geo.translate(0, -0.23, 0);
    const flag = add(new THREE.Mesh(geo, mat('#fff', { map: tex, transparent: true, alphaTest: .5, side: THREE.DoubleSide, roughness: .9 })), pivot);
    flag.userData.ph = rnd() * 6; fairy.push({ flag });
  }
  for (let i = 0; i < 24; i++) { const q = curve.getPoint((i + .3) / 24); const l = sph(0.035, fairyMats[i % 3], 0, 0, 0, p, 10); l.castShadow = false; l.position.copy(q).add(V(0, -0.03, 0)); fairy.push({ light: l, ph: rnd() * 6 }); }
}
// the front garland, and the side garland with the house name; they are (re)built when the house arrives from the server
const garlands = {};
function hang(key, a, b, letters, yaw) {
  const old = garlands[key], before = fairy.length;
  if (old) { upperG.remove(old); old.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) { o.material.map.dispose(); o.material.dispose(); if (upperFade) { const i = upperFade.list.indexOf(o.material); if (i >= 0) upperFade.list.splice(i, 1); upperFade.clones.delete(o.material); for (const [m, c] of upperFade.cache) if (c === o.material) upperFade.cache.delete(m); } } } }); for (let i = fairy.length - 1; i >= 0; i--) if (fairy[i].owner === old) fairy.splice(i, 1); }
  const g = garlands[key] = new THREE.Group(), from = fairy.length; upperG.add(g); bunting(a, b, 0.3, letters, yaw, g);
  for (let i = from; i < fairy.length; i++) fairy[i].owner = g;
  if (upperFade) fadeAdd(upperFade, g);
}
const setBanner = () => hang('front', V(-2.4, UFH - 0.45, 0.62), V(4.4, UFH - 0.45, 0.62), isGames() ? ' LET’S PLAY ' : 'MERRY CHRISTMAS', 0);
function setNameBunting(title) {
  const letters = String(title || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim();
  hang('side', V(4.82, UFH - 0.45, -0.1), V(4.82, UFH - 0.45, -7.2), letters.length && letters.length <= 12 ? ` ${letters} ` : '**********', Math.PI / 2);
}
setBanner();

// ───────────────────────── strings of coloured fairy lights along the roof, railings and the fence ─────────────────────────
// Hung in little scallops between hooks. Dim in the day, they switch on at sunset and twinkle at night (see the loop).
const BULB_COLS = ['#ff4b4b', '#ffd04a', '#4dea7f', '#4cc2ff', '#ff86d8', '#ffffff'].map(c => new THREE.Color(c));
const lightStrings = [];
function lightString(p, runs, spacing = 0.28) {   // runs: [[ax, ay, az, bx, by, bz, scallop, sag]]
  const bulbs = [], wires = [];
  for (const [ax, ay, az, bx2, by, bz, scallop, sag] of runs) {
    const a = V(ax, ay, az), b = V(bx2, by, bz), len = a.distanceTo(b);
    const at = (d) => { const k = d / len, s = (d % scallop) / scallop; return a.clone().lerp(b, k).add(V(0, -Math.sin(s * Math.PI) * sag, 0)); };
    const pts = []; for (let d = 0; d <= len + 1e-6; d += 0.08) pts.push(at(Math.min(d, len)));
    wires.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length, 0.006, 4));
    for (let d = spacing / 2; d < len; d += spacing) bulbs.push(at(d).add(V(0, -0.035, 0)));
  }
  const wire = new THREE.Mesh(mergeGeometries(wires), mat('#22352a', { roughness: 0.7 })); wire.castShadow = false; p.add(wire);
  const bulbM = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }); bulbM.userData.keep = true;
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.042, 7, 5).scale(1, 1.35, 1), bulbM, bulbs.length);
  const m4 = new THREE.Matrix4(), ph = [], cols = [];
  bulbs.forEach((q, i) => { m.setMatrixAt(i, m4.makeTranslation(q.x, q.y, q.z)); cols.push(BULB_COLS[i % BULB_COLS.length]); ph.push(rnd() * 6.28); m.setColorAt(i, cols[i]); });
  m.castShadow = false; p.add(m);
  lightStrings.push({ m, cols, ph, n: bulbs.length });
  return m;
}
{ const keep = seed;                                       // the star deck's own lights
  lightString(starG, [...POSTS.slice(1).map((a, i) => { const q = (a) => { const [x, z] = toWorld(STAR, Math.cos(a) * 2.7, Math.sin(a) * 2.7); return [x, STAR.y + 0.84, z]; }; return [...q(POSTS[i]), ...q(a), 1.2, 0.1]; }), ...[STAR.z0, STAR.z1].map(z => [-7.5, UFH + 0.9, z, STAR.x1, STAR.y + 0.9, z, 1.0, 0.1])]);
  seed = keep; }
{
  const R = ROOF + 0.24, E = PL - 0.12, F = 0.66;   // roof hook line, fence line, fence post tops
  lightString(roofG, [[1.3, R, -1.23, 4.75, R, -1.23, 1.15, 0.14], [4.82, R, -1.3, 4.82, R, -7.5, 1.15, 0.14], [-7.5, R, -3.43, -2.5, R, -3.43, 1.0, 0.14]]);
  lightString(upperG, [[-7.5, UFH + 0.99, 0.52, 4.5, UFH + 0.99, 0.52, 1.2, 0.09], [4.52, UFH + 0.99, 0.52, 4.52, UFH + 0.99, -1.5, 1.0, 0.09]]);
  lightString(scene, [
    [-7.5, GFH + 0.99, 2.52, -3.0, GFH + 0.99, 2.52, 1.12, 0.08], [-7.52, GFH + 0.99, 2.5, -7.52, GFH + 0.99, -1.4, 0.98, 0.08],
    [-E, F, E + 0.04, -2.15, F, E + 0.04, 0.92, 0.1], [0.15, F, E + 0.04, E, F, E + 0.04, 0.92, 0.1],                  // front fence, open at the gate
    [-E - 0.04, F, -E, -E - 0.04, F, E, 0.92, 0.1], [E + 0.04, F, -E, E + 0.04, F, E, 0.92, 0.1],                     // the two side fences
  ], 0.31);
}
const _bulb = new THREE.Color();
function updateLightStrings(t, on) {          // on: 0 = daytime (dim, still colourful), 1 = full night
  for (const s of lightStrings) {
    for (let i = 0; i < s.n; i++) {
      const tw = 0.5 + 0.5 * Math.sin(t * (1.4 + (i % 5) * 0.35) + s.ph[i]);       // each bulb twinkles at its own pace
      const chase = 0.5 + 0.5 * Math.sin(t * 2.2 - i * 0.45);                       // and a slow wave runs along the string
      _bulb.copy(s.cols[i]).multiplyScalar(0.42 + on * (0.55 + 0.75 * tw * (0.6 + 0.4 * chase)));
      s.m.setColorAt(i, _bulb);
    }
    s.m.instanceColor.needsUpdate = true;
  }
}

// ───────────────────────── Christmas tree on the deck (the reveal happens here) ─────────────────────────
const treeG = new THREE.Group(); treeG.position.copy(RT); scene.add(treeG);
const treeLights = [], treeStarM = new THREE.MeshBasicMaterial({ color: '#ffd76a', toneMapped: false }); treeStarM.userData.keep = true;
const treeLight = new THREE.PointLight(0xffc070, 0.8, 5, 1.6); treeLight.position.set(RT.x + 0.9, GFH + 1.6, RT.z + 0.9); scene.add(treeLight);
let treeStar;
{
  cyl(0.08, 0.1, 0.4, MAT.trunk, 0, 0.2, 0, treeG, 10);
  cyl(0.3, 0.24, 0.24, mat('#c43a3a', { roughness: 0.6 }), 0, 0.12, 0, treeG, 22);
  cyl(0.31, 0.31, 0.04, mat('#f2b544', { roughness: 0.4, metalness: 0.3 }), 0, 0.22, 0, treeG, 22);
  const pine = [mat('#2f6b45', { roughness: 0.85 }), mat('#3a7d52', { roughness: 0.85 }), mat('#2a5e3d', { roughness: 0.85 })];
  const layers = [[0.8, 0.85, 0.42], [0.66, 0.75, 0.92], [0.5, 0.65, 1.38], [0.33, 0.58, 1.8]];   // radius, height, bottom
  layers.forEach(([r, h, y], i) => {
    const c = add(new THREE.Mesh(new THREE.ConeGeometry(r, h, 20), pine[i % 3]), treeG); c.position.y = y + h / 2; c.rotation.y = i * 0.4;
    const sn = add(new THREE.Mesh(new THREE.ConeGeometry(r * 0.34, h * 0.32, 20), MAT.snow), treeG, false); sn.position.y = y + h * 0.86;   // snow on each tip
  });
  const ornM = ['#d94141', '#f2b544', '#ffffff', '#3f8fb0', '#c43a3a'].map(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.2, metalness: 0.3, clearcoat: 1 }));
  for (let i = 0; i < 28; i++) {
    const [r, h, y] = layers[i % 4], k = 0.15 + rnd() * 0.6, a = rnd() * 6.28, rr = r * (1 - k) + 0.035;
    sph(0.055, ornM[i % ornM.length], Math.cos(a) * rr, y + h * k, Math.sin(a) * rr, treeG, 12);
  }
  for (let i = 0; i < 48; i++) {                                     // a spiral of lights
    const k = i / 48, y = 0.5 + k * 1.75, r = 0.84 * (1 - k * 0.8) + 0.02, a = k * Math.PI * 9;
    const lm = fairyMats[i % 3].clone(); lm.userData.base = fairyMats[i % 3].userData.base.clone();
    const l = sph(0.034, lm, Math.cos(a) * r, y, Math.sin(a) * r, treeG, 8); l.castShadow = false;
    treeLights.push({ light: l, ph: rnd() * 6 });
  }
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? 0.075 : 0.18; if (i) sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  treeStar = add(new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), treeStarM), treeG, false);
  treeStar.position.set(0, 2.55, -0.025);
  const wrap = [['#d94141', '#f2b544'], ['#2f8a4e', '#ffffff'], ['#3f8fb0', '#f2b544'], ['#f2b544', '#d94141'], ['#ffffff', '#2f8a4e']];
  [[0.66, 0.36, 0.34, 0.4], [-0.6, 0.42, 0.28, -0.3], [0.12, 0.72, 0.24, 0.9], [-0.3, -0.62, 0.3, 0.2], [0.6, -0.42, 0.24, -0.6]].forEach(([x, z, s, ry], i) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; treeG.add(g);
    const [a, b] = wrap[i], rib = mat(b, { roughness: 0.4 });
    box(s, s * 0.8, s, mat(a, { roughness: 0.55 }), 0, s * 0.4, 0, g);
    box(s + 0.012, s * 0.8 + 0.012, s * 0.18, rib, 0, s * 0.4, 0, g); box(s * 0.18, s * 0.8 + 0.012, s + 0.012, rib, 0, s * 0.4, 0, g);
  });
  ob(0, RT.x - 1.0, RT.x + 1.0, RT.z - 1.0, RT.z + 1.0);
}
// Presents that appear under the tree, one for each person who has bought their gift (everyone sees how many, never whose).
// Same colours and places for everyone, so the pile looks the same on every phone.
const presents = [];
{
  const spots = [[0.98, -0.02, 0.26, 0.3], [0.35, 0.98, 0.22, -0.4], [-0.95, 0.0, 0.27, 0.7], [0.05, -0.98, 0.25, 0.2], [-0.78, 0.82, 0.2, -0.2],
    [0.75, -0.8, 0.21, 0.9], [0.66, 0.36, 0.2, 1.1, 0.272], [-0.95, -0.62, 0.22, -0.5], [-0.3, -0.62, 0.18, 0.6, 0.24], [-0.6, 0.42, 0.16, -0.9, 0.224]];
  const paper = ['#c43a3a', '#2f8a4e', '#3f8fb0', '#f2b544', '#7a5cc9', '#ffffff', '#e86fa0', '#d94141', '#1f6b52', '#f08a2c'];
  const ribbon = ['#f2b544', '#ffffff', '#ffffff', '#c43a3a', '#f2b544', '#d94141', '#ffffff', '#2f8a4e', '#f2b544', '#ffffff'];
  spots.forEach(([x, z, sz, ry, y = 0], i) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(0.001); g.visible = false; treeG.add(g);
    const inner = new THREE.Group(); g.add(inner);
    const h = sz * (0.7 + (i % 3) * 0.15), rib = mat(ribbon[i], { roughness: 0.35, metalness: 0.15 });
    rbox(sz, h, sz, 0.02, mat(paper[i], { roughness: 0.45 }), 0, h / 2, 0, inner);
    box(sz + 0.012, h + 0.012, sz * 0.16, rib, 0, h / 2, 0, inner); box(sz * 0.16, h + 0.012, sz + 0.012, rib, 0, h / 2, 0, inner);
    for (const s of [-1, 1]) { const loop = add(new THREE.Mesh(new THREE.TorusGeometry(sz * 0.17, sz * 0.05, 8, 16), rib), inner); loop.position.set(s * sz * 0.13, h + sz * 0.1, 0); loop.rotation.set(0, Math.PI / 2, s * 0.6); }
    sph(sz * 0.07, rib, 0, h + 0.02, 0, inner, 10);
    presents.push({ g, k: 0, v: 0, on: false });
  });
}
function updatePresents(dt) {
  const n = Math.min(presents.length, S.room?.gifts || 0);
  presents.forEach((p, i) => {
    const want = i < n ? 1 : 0;
    if (want && !p.on) { p.on = true; p.g.visible = true; }
    p.v += ((want - p.k) * 90 - p.v * 11) * dt; p.k += p.v * dt;          // a springy pop in (and a shrink away if un-marked)
    if (!want && p.k < 0.02) { p.on = false; p.g.visible = false; p.k = 0; p.v = 0; }
    p.g.scale.setScalar(Math.max(0.001, p.k));
  });
}
function presentsAppear(instant) { if (instant) presents.forEach((p, i) => { const on = i < (S.room?.gifts || 0); p.k = on ? 1 : 0; p.v = 0; p.on = on; p.g.visible = on; p.g.scale.setScalar(on ? 1 : 0.001); }); }

// ───────────────────────── walkable grid (2 layers) + A* ─────────────────────────
// (the plaza and the common room outside the gate add their floors and obstacles first)
const PLAZA = (() => {
  const keep = seed;                                                     // the house's own dice stay where they were
  const p = buildPlaza({ scene, V, mat, MAT, box, bx, cyl, sph, rbox, canvasTex, glassWall, lightString, icicles, warmLight, floorM, woodM, TEX, glowM, glassM,
    floorRect, floorCircle, ramp, ob, obC, pathLights, gardenGlow, snowMats, freshMats, lite: LOWEND, floors: C.floors });
  seed = keep; return p;
})();
// the bonfire camp in front of the plaza, with a corner for everybody
const softTex = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const FIRECAMP = buildCamp({ scene, V, MAT, MOUND, canvasTex, floorCircle, obC, snowMats, lite: LOWEND, glowTex: softTex });
const GX0 = -18.75, GZ0 = -8.75, GS = 0.25, GN = 128, GNZ = 164, GNN = GN * GNZ, PAD = 0.28;   // GN cells along x, GNZ along z
const H = [new Float32Array(GNN), new Float32Array(GNN)], FREE = [new Uint8Array(GNN), new Uint8Array(GNN)];
for (let L = 0; L < 2; L++) for (let j = 0; j < GNZ; j++) for (let i = 0; i < GN; i++) {
  const x = GX0 + i * GS, z = GZ0 + j * GS, h = heightAt(L, x, z), c = i + j * GN;
  H[L][c] = h === null ? NaN : h;
  let ok = h !== null;
  if (ok) for (const [x0, x1, z0, z1] of NAV.obst[L]) if (x > x0 - PAD && x < x1 + PAD && z > z0 - PAD && z < z1 + PAD) { ok = false; break; }
  if (ok) for (const [cx, cz, r] of NAV.round[L]) if (Math.hypot(x - cx, z - cz) < r + PAD) { ok = false; break; }
  FREE[L][c] = ok ? 1 : 0;
}
const STEP = 0.34;
const cellOf = (x, z) => [clamp(Math.round((x - GX0) / GS), 0, GN - 1), clamp(Math.round((z - GZ0) / GS), 0, GNZ - 1)];
const cellPos = (i, j) => [GX0 + i * GS, GZ0 + j * GS];
const cellFree = (L, i, j) => i >= 0 && j >= 0 && i < GN && j < GNZ && FREE[L][i + j * GN] === 1;
function walkable(L, x, z, fromH) {
  if (L > 1) return !!upThere(L)?.walkable(x, z);
  if (x < -18.85 || x > 12.9 || z < -8.85 || z > 31.95) return false;
  const [i, j] = cellOf(x, z); if (!cellFree(L, i, j)) return false;
  const h = heightAt(L, x, z); return h !== null && (fromH === undefined || Math.abs(h - fromH) <= STEP);
}
function nearestFree(L, i, j) {
  if (cellFree(L, i, j)) return [i, j];
  for (let r = 1; r < 14; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) if (Math.max(Math.abs(di), Math.abs(dj)) === r && cellFree(L, i + di, j + dj)) return [i + di, j + dj];
  return [i, j];
}
class Heap {
  constructor() { this.n = []; this.f = []; }
  push(n, f) { const a = this.n, b = this.f; a.push(n); b.push(f); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (b[p] <= b[i]) break; [a[p], a[i]] = [a[i], a[p]]; [b[p], b[i]] = [b[i], b[p]]; i = p; } }
  pop() {
    const a = this.n, b = this.f, top = a[0], ln = a.pop(), lf = b.pop();
    if (a.length) { a[0] = ln; b[0] = lf; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < a.length && b[l] < b[m]) m = l; if (r < a.length && b[r] < b[m]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; [b[m], b[i]] = [b[i], b[m]]; i = m; } }
    return top;
  }
  get size() { return this.n.length; }
}
function lineFree(L, ax, az, bx2, bz) {
  const d = Math.hypot(bx2 - ax, bz - az), n = Math.max(1, Math.ceil(d / 0.08));
  let ph = heightAt(L, ax, az); if (ph === null) return false;
  for (let k = 1; k <= n; k++) {
    const x = lerp(ax, bx2, k / n), z = lerp(az, bz, k / n), [i, j] = cellOf(x, z);
    if (!cellFree(L, i, j)) return false;
    const h = heightAt(L, x, z); if (h === null || Math.abs(h - ph) > STEP * 0.5) return false; ph = h;
  }
  return true;
}
function findPath(sL, ax, az, tL, bx2, bz) {
  if (sL > 1 || tL > 1) return sL === tL && upThere(sL) ? upThere(sL).findPath(ax, az, bx2, bz).map(p => ({ ...p, L: sL })) : [];
  const [si, sj] = nearestFree(sL, ...cellOf(ax, az)), [gi, gj] = nearestFree(tL, ...cellOf(bx2, bz));
  const S = sL * GNN + si + sj * GN, G = tL * GNN + gi + gj * GN;
  const g = new Float32Array(GNN * 2).fill(Infinity), came = new Int32Array(GNN * 2).fill(-1), closed = new Uint8Array(GNN * 2);
  const hf = (n) => { const L = n >= GNN ? 1 : 0, c = n - L * GNN; return Math.hypot((c % GN) - gi, ((c / GN) | 0) - gj) + Math.abs(L - tL) * 4; };
  const open = new Heap(); g[S] = 0; open.push(S, hf(S));
  while (open.size) {
    const cur = open.pop(); if (cur === G) break; if (closed[cur]) continue; closed[cur] = 1;
    const L = cur >= GNN ? 1 : 0, c = cur - L * GNN, ci = c % GN, cj = (c / GN) | 0, ch = H[L][c];
    const relax = (n, cost) => { const ng = g[cur] + cost; if (ng < g[n]) { g[n] = ng; came[n] = cur; open.push(n, ng + hf(n)); } };
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue; const ni = ci + di, nj = cj + dj;
      if (!cellFree(L, ni, nj)) continue;
      if (di && dj && (!cellFree(L, ci + di, cj) || !cellFree(L, ci, cj + dj))) continue;
      const nc = ni + nj * GN; if (Math.abs(H[L][nc] - ch) > STEP) continue;
      relax(L * GNN + nc, di && dj ? 1.414 : 1);
    }
    const o = 1 - L; if (FREE[o][c] && Math.abs(H[o][c] - ch) < 0.05) relax(o * GNN + c, 0.01); // stairs connect both layers
  }
  if (G !== S && came[G] < 0) return [];
  const nodes = []; for (let n = G; n >= 0; n = came[n]) { nodes.unshift(n); if (n === S) break; }
  const pts = [];
  for (const n of nodes) { const L = n >= GNN ? 1 : 0, c = n - L * GNN, [x, z] = cellPos(c % GN, (c / GN) | 0); const last = pts[pts.length - 1]; if (last && last.x === x && last.z === z) { last.L = L; continue; } pts.push({ x, z, L }); }
  if (walkable(tL, bx2, bz) && pts.length) pts.push({ x: bx2, z: bz, L: tL });
  // string-pull within a layer
  const out = []; let cx = ax, cz = az, cL = sL, k = 0;
  while (k < pts.length) {
    let far = k;
    for (let q = pts.length - 1; q > k; q--) { let same = true; for (let r = k; r <= q; r++) if (pts[r].L !== cL) { same = false; break; } if (same && lineFree(cL, cx, cz, pts[q].x, pts[q].z)) { far = q; break; } }
    out.push(pts[far]); cx = pts[far].x; cz = pts[far].z; cL = pts[far].L; k = far + 1;
  }
  return out;
}

// ───────────────────────── characters ─────────────────────────
const bubbleLayer = $('#bubbles');
// How people look is in people.js (five styles). Here they get a place in the house, a speech bubble and their state.
function makeChar(cfg, idx) {
  const body = buildPerson(cfg, { lite: LOWEND }), { root } = body; scene.add(root);
  const bubble = document.createElement('div'); bubble.className = 'bubble'; bubbleLayer.appendChild(bubble);
  const c = { ...body, idx, slot: idx, cfg, bubble, layer: 0, yaw: 0, goalYaw: 0, path: [], speed: 2.2, phase: 0, mode: 'idle',
    jumpT: 0, waveT: 0, reachT: 0, onArrive: null, nextWander: 8, bubbleT: 0, hatPop: 0,
    v: 0, climb: 0, turnRate: 0, lx: NaN, lz: NaN, ly: NaN, blinkT: 1 + Math.random() * 3, blink: 0, lookYaw: 0, glanceT: 2, glance: 0 };
  root.traverse(o => { if (o.isMesh) o.userData.char = idx; });
  return c;
}
const chars = [], bySlot = new Map();   // everyone in the house, by seat number (0–9)
let mySlot = -1;
const me = () => bySlot.get(mySlot);

function say(c, text, ms = 2600, fromNet = false) {
  c.bubble.textContent = fill(text); c.bubble.classList.add('show'); c.bubbleT = ms / 1000;
  if (!fromNet && c === me()) netSend({ t: 'say', text: fill(text), jump: c.jumpT > 0 ? 1 : 0 });
}
function face(c, x, z) { c.goalYaw = Math.atan2(x - c.root.position.x, z - c.root.position.z); }
function goTo(c, x, z, cb, L = c.layer) {
  if (c.mode === 'sit') standUp(c);
  c.path = findPath(c.layer, c.root.position.x, c.root.position.z, L, x, z); c.onArrive = cb || null;
  if (!c.path.length) { c.onArrive = null; cb && cb(); }
}
const ALL_SEATS = [...SEATS, ...BENCH_SEATS, ...FIRE_SEATS, ...PLAZA.benchSeats.flat(), ...PLAZA.lounge.seats, ...PLAZA.lounge.pianoSeats, ...LOUNGERS, ...STAR_SEATS, ...FIRECAMP.plots.flatMap(p => p.seats)];
function sit(c, s) { c.mode = 'sit'; c.path = []; c.onArrive = null; c.root.position.set(s.seat[0], s.y, s.seat[1]); c.goalYaw = s.yaw; c.layer = s.L || 0; c.seat = s; }
function standUp(c) {
  if (c.mode !== 'sit') return;
  const p = c.root.position, d = (s) => Math.hypot(s.seat[0] - p.x, s.seat[1] - p.z);
  const s = c.seat || ALL_SEATS.reduce((b, s) => (d(s) < d(b) ? s : b));
  c.mode = 'idle'; c.seat = null; p.set(s.app[0], heightAt(c.layer, s.app[0], s.app[1]) ?? 0, s.app[1]);
  if (c === me()) onStoodUp();
}
const seatTaken = (s) => chars.some(c => c.mode === 'sit' && c.layer === (s.L || 0) && Math.hypot(c.root.position.x - s.seat[0], c.root.position.z - s.seat[1]) < 0.2);
const asleep = (c) => c.mode === 'sit' && c.layer === 1 && LOUNGERS.some(s => Math.hypot(c.root.position.x - s.seat[0], c.root.position.z - s.seat[1]) < 0.2);   // (from the place alone, so it works for everybody's character)
function jump(c) { c.jumpT = 0.55; }
function settle(c) { // keep feet on the floor and pick the right floor on the stairs
  const p = c.root.position;
  if (c.layer < 2 && onStair(p.x, p.z)) c.layer = heightAt(0, p.x, p.z) > (GFH + UFH) / 2 ? 1 : 0;
  const h = heightAt(c.layer, p.x, p.z);
  if (h !== null) p.y = h;
}
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const SIT_Y = GFH + 0.29;
function updateChar(c, dt, t) {
  if (c.mode !== 'sit' && c.path.length) {
    const p = c.path[0], dx = p.x - c.root.position.x, dz = p.z - c.root.position.z, d = Math.hypot(dx, dz), step = c.speed * dt;
    if (d <= step) {
      c.root.position.x = p.x; c.root.position.z = p.z; c.path.shift();
      if (!c.path.length) { const cb = c.onArrive; c.onArrive = null; settle(c); cb && cb(); }
    } else { c.root.position.x += dx / d * step; c.root.position.z += dz / d * step; c.goalYaw = Math.atan2(dx, dz); }
  }
  if (c.mode !== 'sit') settle(c);

  // how fast is this character really moving? (works for paths, keys, joysticks and the network alike)
  const pos = c.root.position, idt = 1 / Math.max(dt, 1e-4);
  let v = Number.isNaN(c.lx) ? 0 : Math.hypot(pos.x - c.lx, pos.z - c.lz) * idt;
  const vy = Number.isNaN(c.ly) ? 0 : (pos.y - c.ly) * idt;
  if (v > 6 || c.mode === 'sit') v = 0;                       // teleports / sitting
  c.lx = pos.x; c.lz = pos.z; c.ly = pos.y;
  c.v = lerp(c.v, v, Math.min(1, dt * 10));
  c.climb = lerp(c.climb, clamp(vy, -3, 3), Math.min(1, dt * 8));
  const walkW = sstep(0.12, 0.85, c.v), runW = sstep(2.7, 3.25, c.v), climbW = clamp(c.climb / 1.6, 0, 1);

  // turning (and lean into the turn)
  let dyaw = c.goalYaw - c.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
  const turn = dyaw * Math.min(1, dt * 9); c.yaw += turn; c.root.rotation.y = c.yaw;
  c.turnRate = lerp(c.turnRate, turn * idt, Math.min(1, dt * 6));

  // walk phase advances with distance travelled, so feet don't slide
  const stride = lerp(0.42, 0.58, runW);
  c.phase += (c.v * dt) / stride * Math.PI;
  const ph = c.phase, K = Math.min(1, dt * 18), L = (o, prop, v2) => { o[prop] = lerp(o[prop], v2, K); };

  // timers: blink, glance, jump, wave, reach
  c.blinkT -= dt; if (c.blinkT < 0) { c.blinkT = 2.2 + Math.random() * 3.2; c.blink = 0.14; }
  if (c.blink > 0) c.blink -= dt;
  const sleeping = asleep(c), eyeY = sleeping ? 0.07 : c.blink > 0 ? 0.12 : 1; c.eyes.forEach(e => e.scale.y = lerp(e.scale.y, eyeY, Math.min(1, dt * 40)));
  c.glanceT -= dt; if (c.glanceT < 0) { c.glanceT = 2 + Math.random() * 4; c.glance = (Math.random() - 0.5) * 1.2; }
  let jumpY = 0, crouch = 0, air = 0;
  if (c.jumpT > 0) {
    c.jumpT -= dt; const k = 1 - Math.max(0, c.jumpT) / 0.55;
    if (k < 0.18) crouch = Math.sin(k / 0.18 * Math.PI);                     // anticipation
    else if (k < 0.85) { air = Math.sin((k - 0.18) / 0.67 * Math.PI); jumpY = air * 0.42; }
    else crouch = Math.sin((k - 0.85) / 0.15 * Math.PI) * 0.7;               // landing squash
  }
  const waving = c.waveT > 0; if (waving) c.waveT -= dt;
  const reaching = c.reachT > 0; if (reaching) c.reachT -= dt;

  if (sleeping) {                                             // flat on the back on a lounger, hands on the tummy, breathing slowly
    const br = Math.sin(t * 1.5 + c.idx * 2);
    c.legs.forEach((l, i) => { L(l.thigh.rotation, 'x', -1.52); L(l.knee.rotation, 'x', i ? 0.06 : 0.16); L(l.ankle.rotation, 'x', 0.15); });
    c.arms.forEach(a => { L(a.sh.rotation, 'x', -0.55); L(a.elbow.rotation, 'x', -1.15); L(a.sh.rotation, 'z', 0.1 * a.s); });
    L(c.spine.rotation, 'x', -0.86 + br * 0.018); L(c.spine.rotation, 'y', 0); L(c.pelvis.rotation, 'y', 0);
    L(c.body.position, 'y', c.sitY); L(c.body.rotation, 'z', 0); L(c.pelvis.position, 'x', 0);
    if ((c.zzz = (c.zzz ?? 1) - dt) < 0) { c.zzz = 1.3; if (!TOWER.at && upperFade.op > 0.5) floater(zTex, V(pos.x + 0.15, pos.y + 1.35, pos.z - 0.6), V(0.16, 0.34, -0.05), 2.4, 0.26); }
  } else if (c.mode === 'sit') {
    c.legs.forEach(l => { L(l.thigh.rotation, 'x', -1.45); L(l.knee.rotation, 'x', 1.4); L(l.ankle.rotation, 'x', 0.05); });
    c.arms.forEach(a => { L(a.sh.rotation, 'x', -0.35); L(a.elbow.rotation, 'x', -0.7); L(a.sh.rotation, 'z', 0.12 * a.s); });
    L(c.spine.rotation, 'x', -0.08); L(c.spine.rotation, 'y', 0); L(c.pelvis.rotation, 'y', 0);
    L(c.body.position, 'y', c.sitY + Math.sin(t * 2.2 + c.idx * 2) * 0.004); L(c.body.rotation, 'z', 0); L(c.pelvis.position, 'x', 0);
  } else {
    // legs: thigh swing, knee lift on the swing phase (higher on stairs), ankle keeps the sole flat
    const A = walkW * lerp(0.5, 0.82, runW);
    const knee = lerp(0.85, 1.45, runW) * (1 + climbW * 0.7);
    const idleShift = (1 - walkW) * (0.5 + 0.5 * Math.sin(t * 0.7 + c.idx * 2));
    c.legs.forEach((l, i) => {
      const p2 = ph + (i ? Math.PI : 0), sw = Math.sin(p2), cs = Math.cos(p2);
      let th = -sw * A - walkW * climbW * 0.45 * Math.max(0, cs) - crouch * 0.45 + air * 0.25;
      let kn = walkW * (0.1 + knee * Math.pow(Math.max(0, cs), 1.4)) + crouch * 0.9 + air * 0.35 + (i ? 1 - idleShift : idleShift) * 0.1 * (1 - walkW);
      L(l.thigh.rotation, 'x', th); L(l.knee.rotation, 'x', kn); L(l.ankle.rotation, 'x', -(th + kn) * 0.9);
    });
    // arms swing opposite to the legs, elbows bend more when running
    const armA = walkW * lerp(0.5, 0.95, runW);
    c.arms.forEach((a, i) => {
      let sx = -Math.sin(ph + (i ? 0 : Math.PI)) * armA, el = -(0.18 + walkW * lerp(0.25, 1.25, runW) + 0.2 * Math.max(0, -sx)), sz = a.s * (0.14 + runW * 0.08 + air * 0.5);
      if (air > 0 || crouch > 0) { sx = lerp(sx, -0.4, air); el = lerp(el, -0.3, air); }
      if (a.s > 0 && waving) { sx = 0; sz = c.wave + Math.sin(t * 16) * 0.25; el = -0.5 - Math.sin(t * 16) * 0.35; }
      if (a.s > 0 && reaching && !waving) { const r = Math.sin(clamp(c.reachT / 0.9, 0, 1) * Math.PI); sx = lerp(sx, -1.35, r); el = lerp(el, -0.15, r); }
      if (!waving && !reaching && walkW < 0.5) sx += (1 - walkW) * Math.sin(t * 1.1 + i + c.idx) * 0.04;  // little idle sway
      L(a.sh.rotation, 'x', sx); L(a.sh.rotation, 'z', sz); L(a.elbow.rotation, 'x', el);
    });
    // body: bob twice per stride, hip twist + counter-twist, lean forward (more when running/climbing), lean into turns
    const bob = walkW * (lerp(0.03, 0.065, runW) * (0.5 + 0.5 * Math.cos(2 * ph)) - lerp(0.02, 0.05, runW));
    const breathe = (1 - walkW) * Math.sin(t * 2.2 + c.idx * 2) * 0.006;
    c.body.position.y = bob + breathe + jumpY - crouch * 0.07;
    L(c.pelvis.rotation, 'y', Math.sin(ph) * 0.16 * walkW); L(c.spine.rotation, 'y', -Math.sin(ph) * 0.2 * walkW);
    L(c.pelvis.position, 'x', (1 - walkW) * (idleShift - 0.5) * 0.03);
    L(c.spine.rotation, 'x', walkW * lerp(0.05, 0.22, runW) + climbW * 0.14 + crouch * 0.25 - air * 0.08);
    L(c.body.rotation, 'z', clamp(-c.turnRate * 0.035, -0.18, 0.18) * walkW + Math.cos(ph) * 0.03 * walkW);
    c.body.scale.y = 1 - crouch * 0.08 + air * 0.05; c.body.scale.x = c.body.scale.z = 1 + crouch * 0.04 - air * 0.02;
  }
  if (c.mug) holdMug(c, dt); else if (c.pianoT > 0) playArms(c, dt, t);
  // head: steady while walking, looks at the other character or glances around when idle
  let look = 0;
  if (walkW < 0.4 && c.mode !== 'sit') {
    let o = null, od = 5; for (const k of chars) { if (k === c || floorOf(k.layer) !== floorOf(c.layer)) continue; const dd = Math.hypot(k.root.position.x - pos.x, k.root.position.z - pos.z); if (dd < od) { od = dd; o = k; } }
    if (o) { const dx = o.root.position.x - pos.x, dz = o.root.position.z - pos.z, d = Math.hypot(dx, dz); if (d < 5 && d > 0.3) { let a = Math.atan2(dx, dz) - c.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < 1.6) look = clamp(a, -0.9, 0.9); } }
    if (!look) look = c.glance;
  }
  c.lookYaw = lerp(c.lookYaw, look * (1 - walkW), Math.min(1, dt * 4));
  c.head.rotation.y = c.lookYaw;
  c.head.rotation.x = -c.spine.rotation.x * (sleeping ? 0.12 : 0.55) + Math.sin(2 * ph) * 0.03 * walkW - (c.mug ? c.mug.s * 0.16 : 0);
  c.head.rotation.z = sleeping ? 0.14 : (1 - walkW) * Math.sin(t * 1.3 + c.idx * 3) * 0.05;
  // hair trails behind with a little bounce
  const hairT = walkW * lerp(0.15, 0.4, runW) + Math.sin(2 * ph) * 0.09 * walkW + air * 0.25 - crouch * 0.1 - c.head.rotation.x * 0.5;
  c.hairBack.rotation.x = lerp(c.hairBack.rotation.x, hairT, Math.min(1, dt * 7));
  c.hairBack.rotation.z = lerp(c.hairBack.rotation.z, -c.body.rotation.z * 1.5, Math.min(1, dt * 6));

  if (c.hat.visible && c.hatPop < 1) { c.hatPop = Math.min(1, c.hatPop + dt * 3); c.hat.scale.setScalar(ease(c.hatPop) * 1.08); }
  if (c.crown?.visible && c.crownPop < 1) { c.crownPop = Math.min(1, c.crownPop + dt * 2.2); c.crown.scale.setScalar(Math.max(0.001, ease(c.crownPop))); }
  if (c.bubbleT > 0) { c.bubbleT -= dt; if (c.bubbleT <= 0) c.bubble.classList.remove('show'); }
  if (c.wobT > 0) {                                           // hit by a snowball: a dizzy wobble
    c.wobT -= dt; const w = Math.max(0, c.wobT);
    c.root.rotation.z = Math.sin(w * 26) * w * 0.32; c.root.rotation.x = Math.cos(w * 19) * w * 0.12;
  } else if (c.root.rotation.z || c.root.rotation.x) c.root.rotation.z = c.root.rotation.x = 0;
  if (c.snowCap) {                                            // …and some snow on top that melts away
    c.snowT -= dt; const k = clamp(c.snowT / 2, 0, 1);
    c.snowCap.visible = c.snowT > 0; c.snowCap.scale.set(k, k * 0.55, k);
  }
}


// ───────────────────────── stockings on the TV console, one per person ─────────────────────────
const stockG = new THREE.Group(); scene.add(stockG);
let stockMeshes = [], gifteeStock = null;
function buildStockings() {
  for (const o of stockMeshes) { const i = pickables.indexOf(o); if (i >= 0) pickables.splice(i, 1); }
  for (const ch of stockG.children.slice()) { stockG.remove(ch); ch.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
  stockMeshes = []; gifteeStock = null;
  const list = [...S.members.values()].sort((a, b) => a.slot - b.slot), n = list.length, x0 = -4.55, x1 = -2.05;
  list.forEach((m, i) => {
    const x = n === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * i / (n - 1);
    const g = new THREE.Group(); g.position.set(x, GFH + 0.53, -6.68); g.rotation.z = (i % 2 ? 1 : -1) * 0.05; stockG.add(g);
    const body = mat(m.cfg?.shirt || '#d94141', { roughness: 0.8, emissive: new THREE.Color('#ffc14a'), emissiveIntensity: 0 });
    rbox(0.13, 0.22, 0.06, 0.04, body, 0, -0.16, 0, g);
    rbox(0.19, 0.09, 0.062, 0.04, body, 0.035, -0.27, 0, g);
    rbox(0.16, 0.065, 0.075, 0.025, mat('#ffffff', { roughness: 0.95 }), 0, -0.03, 0, g);
    if (m.wish) { const tag = rbox(0.06, 0.08, 0.01, 0.01, mat('#f2b544', { roughness: 0.5 }), 0.07, -0.08, 0.04, g); tag.rotation.z = 0.3; }
    g.traverse(o => { if (o.isMesh) { o.userData.spot = 'stockings'; o.userData.stocking = m.slot; pickables.push(o); stockMeshes.push(o); } });
  });
}

// ───────────────────────── spots: things you can walk up to ─────────────────────────
const spotDefs = {}; const pickables = [];
function registerSpot(id, group, def) {
  spotDefs[id] = { id, group, L: 0, ...def };
  group.traverse(o => {
    if (!o.isMesh) return;
    if (o.material.isMeshStandardMaterial && !o.material.userData.keep) { o.material = o.material.clone(); o.material.userData.hl = true; }
    o.userData.spot = id; pickables.push(o);
  });
}
const G1 = GFH, U1 = UFH;
const freeSeat = (list) => list.find(s => !seatTaken(s)) || null;
// a spot that only a Secret Santa house has (only: 'santa'), or that needs snow (only: 'snow')
const spotOff = (id) => { const o = spotDefs[id]?.only; return !!o && (o === 'santa' ? isGames() : isGreen()); };
const usable = (id) => spotIds.includes(id) && !spotOff(id);
// the four special places of a Secret Santa house. In a games house the same places are the trophy shelf, the games board,
// the bench and the signpost to the games (play = what the button says there; the things themselves are in looks.js)
registerSpot('stockings', tvG, { special: true, stand: [-3.3, -6.05], look: [-3.3, G1 + 0.4, -6.7], marker: [-3.3, G1 + 2.75, -7.0], area: [-4.85, -1.75, -7.25, -6.55], action: 'Stockings & wishlists', play: 'See the trophies' });
registerSpot('tree', treeG, { special: true, stand: [RT.x + 1.3, RT.z + 0.35], look: [RT.x, G1 + 1.2, RT.z], marker: [RT.x, G1 + 3.05, RT.z], area: [RT.x - 0.9, RT.x + 0.9, RT.z - 0.85, RT.z + 0.85], action: 'The Christmas tree', play: 'The games board' });
registerSpot('bench', benchG, { special: true, stand: BENCH_SEATS[1].app, look: [BENCH.x, 0.5, 6.2], marker: [BENCH.x, 1.75, 6.2], area: [BENCH.x - 0.5, BENCH.x + 0.25, BENCH.z0 - 0.65, BENCH.z1], action: 'Sit & chat' });
registerSpot('mailbox', mailG, { special: true, stand: [MAILBOX.x - 0.7, MAILBOX.z], look: [MAILBOX.x, 1.1, MAILBOX.z], marker: [MAILBOX.x, 2.0, MAILBOX.z], area: [MAILBOX.x - 0.25, MAILBOX.x + 0.25, MAILBOX.z - 0.32, MAILBOX.z + 0.32], action: 'Santa\'s mailbox', play: 'Go to the games' });
// just-for-fun spots
registerSpot('frames', framesG, { stand: [-0.5, -6.4], look: [-0.5, G1 + 1.6, -7.25], marker: [-0.5, G1 + 2.45, -7.0], area: [-1.3, 0.35, -7.25, -7.1], action: 'Look at the photos',
  act: () => { frameList.forEach(f => f.swing = 0.22); } });
registerSpot('lamp', lampG, { stand: [-5.35, -5.55], look: [LAMP.x, G1 + 1.2, LAMP.z], marker: [lampHead.x, G1 + 2.6, lampHead.z], area: [LAMP.x - 0.4, LAMP.x + 0.4, LAMP.z - 0.4, LAMP.z + 0.4], action: 'Switch on the lamp',
  act: () => { lampTarget = lampTarget ? 0 : 1; } });
registerSpot('sofa', sofaG, { stand: SEATS[0].app, look: [-3.3, G1 + 0.5, -3.4], marker: [-3.3, G1 + 1.55, -3.4], area: [-4.8, -1.8, -4.7, -3.0], action: 'Sit down',
  act: (who) => { const s = freeSeat(SEATS); if (s) sit(who, s); } });
registerSpot('table', tableG, { stand: [-1.9, -5.25], look: [TBL.x, G1 + 0.5, TBL.z], marker: [TBL.x - 0.4, G1 + 1.15, TBL.z - 0.1], area: [TBL.x - 0.7, TBL.x + 0.7, TBL.z - 0.4, TBL.z + 0.4], action: 'Check the books',
  act: () => { noteTarget = noteTarget ? 0 : 1; vaseHop = 1; } });
registerSpot('plant', plantG, { stand: [PLANT.x, 5.95], look: [PLANT.x, 0.8, PLANT.z], marker: [PLANT.x, 2.4, PLANT.z], area: [PLANT.x - 1.1, PLANT.x + 1.1, PLANT.z - 0.8, PLANT.z + 0.8], action: 'Water the plants',
  act: () => { bloomTarget = 1; } });
registerSpot('window', windowG, { L: 1, stand: [3.85, -4.1], look: [4.45, U1 + 1.5, -4.1], marker: [4.2, U1 + 2.6, -4.1], area: [4.15, 4.45, -7.0, -1.8], action: 'Open the blinds',
  act: () => { const open = blinds[0].target > 0.3; blinds.forEach(b => b.target = open ? 0.06 : 0.75); } });
registerSpot('balloons', balloonG, { L: 1, stand: [-5.3, -2.0], look: [BAL.x, U1 + 2.5, BAL.z], marker: [BAL.x, U1 + 3.9, BAL.z], area: [BAL.x - 0.35, BAL.x + 0.35, BAL.z - 0.3, BAL.z + 0.3], action: 'Poke the baubles', play: 'Poke the balloons',
  act: () => { balloonJiggle = 1; burst(V(BAL.x, U1 + 2.8, BAL.z), 70, 2.2); } });
// extra spots: the fireplace (more are added further down, before the list below is made)
registerSpot('fire', fireG, { extra: true, seats: FIRE_SEATS, full: 'Both poufs by the fire are taken!', stand: FIRE_SEATS[0].app, look: [FIRE.x, G1 + 0.5, FIRE.z],
  marker: [FIRE.x, G1 + 1.9, -3.6], area: [1.35, 3.15, -4.18, -2.45], action: 'Warm up by the fire',
  use: (who) => { blip(); say(who, ['So cosy…', 'Toasty toes!', 'Pass the marshmallows!', 'I could stay here all night.'][Math.random() * 4 | 0], 2400); } });
registerSpot('gramophone', gramoG, { extra: true, stand: [-0.75, -2.8], look: [GRAMO.x, G1 + 1.1, GRAMO.z], marker: [GRAMO.x, G1 + 1.75, GRAMO.z],
  area: [-0.15, 0.45, -3.05, -2.45], action: 'Play some carols', play: 'Play some music',
  use: (who) => { netSend({ t: 'music', song: nextSong() }); if (!muted) ac().resume?.(); } });
// out on the plaza: toss a coin in the fountain, sit on a bench and chat
registerSpot('fountain', PLAZA.fountainG, { extra: true, stand: [2.35, 16], look: [-1, 1, 16], marker: [-1, 4.5, 16], area: [-3.9, 1.9, 13.1, 18.9], action: 'Toss a coin & make a wish',
  use: (who) => {
    if (!(memberOf(mySlot)?.coins > 0)) { showCard({ kicker: 'the wishing fountain', title: 'No coins left', text: 'A win pays ten coins, and just playing pays two. Come back with one and make a wish.', button: 'OK', alt: 'Take the lift' }, null, () => $('#liftBtn').click()); return; }
    const wishes = isGames() ? C.play.wishes : C.wishes; netSend({ t: 'toss' });
    tossCoin(who); setTimeout(() => showCard({ kicker: 'the wishing fountain', title: 'Plop!', text: wishes[Math.random() * wishes.length | 0] + '\n\n🍀 Good luck is with you: win your next game and you get double the coins.', button: 'I hope so!' }), 1300);
  } });
registerSpot('stars', starG, { extra: true, L: 1, seats: STAR_SEATS, full: 'Every seat on the star deck is taken!', stand: STAR_SEATS[0].app, look: [STAR.x - 2, STAR.y + 2, STAR.z - 2], marker: [STAR.x, STAR.y + 2.1, STAR.z], area: [STAR.x - 2.2, STAR.x + 2.2, STAR.z - 2.2, STAR.z + 2.2], action: 'Sit and watch the stars', use: () => { stars ||= newStars(); stars.open(); } });
// the loungers on the upstairs terrace
LOUNGERS.forEach((s, i) => registerSpot('lounger' + i, s.g, { extra: true, L: 1, seats: [s], full: 'Shh! Somebody is asleep there.', stand: s.app, look: [s.seat[0], U1 + 0.5, -0.4], marker: [s.seat[0], U1 + 1.5, -0.7],
  area: [s.seat[0] - 0.4, s.seat[0] + 0.4, -1.6, 0.2], action: 'Lie down for a nap', use: (who) => { blip(); say(who, pick(isGames() ? ['Just five minutes…', 'Wake me up when it\'s my turn.', 'Champions need their sleep.', 'Zzz…'] : ['Just five minutes…', 'Wake me up for the presents.', 'Good night, snowflakes.', 'Zzz…']), 2400); } }));
// Baron Humbug, across the fountain: hail him, and everyone in the house sees you do it
registerSpot('statue', PLAZA.statueG, { extra: true, stand: [3.95, 17.0], look: [STATUE.x, 2, STATUE.z], marker: [STATUE.x, 4.45, STATUE.z], area: [STATUE.x - 1, STATUE.x + 1, STATUE.z - 1, STATUE.z + 1], action: 'Hail the Baron',
  use: (who) => { hail(who); setTimeout(() => showCard({ kicker: 'the statue across the fountain', title: HAIL, text: pick(isGames() ? C.play.baron : C.baron), button: HAIL }), 1300); } });
function pick(list) { return list[Math.random() * list.length | 0]; }
function hail(who) { who.reachT = 0.9; say(who, HAIL, 3000); chime(); burst(V(STATUE.x, 3.9, STATUE.z), 40, 1.8); }
function tossCoin(who) {
  const p = who.root.position; if (Math.hypot(p.x + 1, p.z - 16) > 6) return;
  who.reachT = 0.9; const to = PLAZA.coin(p);
  setTimeout(() => { burst(V(to.x, to.y + 0.1, to.z), 14, 1.2); if (!muted && AC) { tone(1500, AC.currentTime, 0.1, 'sine', 0.04); tone(500, AC.currentTime + 0.07, 0.16, 'sine', 0.05); } }, 850);
}
PLAZA.benchSeats.forEach((seats, i) => {
  const [x, z] = seats[1].seat;
  registerSpot('pbench' + i, PLAZA.benchGroups[i], { extra: true, seats, full: 'This bench is full!', stand: seats[1].app, look: [-1, 1, 16], marker: [x, 1.6, z], area: [x - 0.6, x + 0.6, z - 0.6, z + 0.6], action: 'Sit by the fountain',
    use: () => ui.openDrawer('chat') });
});
// your corner at the camp: decorate it. Somebody else's: sit down with them
FIRECAMP.plots.forEach((p, i) => {
  const [x, z] = p.mid;
  registerSpot('corner' + i, p.hit, { extra: true, L: -1, full: 'This bench is full!', stand: p.seats[1].app, look: [p.seats[1].seat[0], 0.6, p.seats[1].seat[1]], marker: [x, 1.55, z], area: [x - 0.55, x + 0.55, z - 0.55, z + 0.55], action: 'Sit down',
    use: (who) => { if (i === mySlot) { loungeUI.corner(); return; } say(who, ['So cosy here!', 'Who has marshmallows?', 'I love your corner!', 'Tell me a story…'][Math.random() * 4 | 0], 2400); } });
});
const tableSpot = (id) => 'table_' + id;
// the common room on the ground floor of the tower: nothing to win, just things to do together
const ROOM = PLAZA.lounge, inRoom = (c = me()) => { const p = c?.root.position; return !!p && c.layer === 0 && PLAZA.inHall(p.x, p.z); };
{
  const { hearth: [hx, hz], bar: [bx0, bz], board: [wx, wz], tv: [vx, vz], piano: [px, pz], photo: [cx, cz], cat: [kx, kz] } = ROOM.at, pick = (list) => list[Math.random() * list.length | 0];
  const spot = (id, action, stand, look, marker, area, use, more) => registerSpot(id, ROOM.parts[id], { extra: true, room: true, action, stand, look, marker, area, use, ...more });
  spot('cat', 'Pet the cat', [kx + 1, kz - 0.1], [kx, 0.3, kz], [kx, 1.5, kz], [kx - 0.35, kx + 0.7, kz - 0.45, kz + 0.7], (who) => { petCat(who); say(who, pick(['Who’s a good cat?', 'So soft!', 'It’s purring!', 'Shh, it’s dreaming.']), 2400); }, { up: true });          // before the fire, whose rug reaches up to the cushion
  spot('hearth', 'Sit by the fire', ROOM.seats[0].app, [hx, 0.6, hz], [hx, 1.6, hz - 2.4], [hx - 1.4, hx + 2.8, hz - 2.7, hz + 2.7], (who) => say(who, pick(['So warm in here…', 'Is this seat taken?', 'Five more minutes.', 'Who wants a cookie?']), 2400), { seats: ROOM.seats, full: 'Every seat by the fire is taken!' });
  spot('bar', 'Get a hot drink', [bx0 + 0.3, bz + 1.35], [bx0 + 0.3, 1.2, bz], [bx0 + 0.3, 2.45, bz + 0.6], [bx0 - 1.5, bx0 + 1.5, bz, bz + 0.8], () => loungeUI.serve(!!me()?.mug));
  spot('board', 'Read the notice board', [px + 2.25, pz - 0.2], [wx, 2.1, wz], [wx + 0.4, 2.95, wz - 0.8], [px + 0.4, px + 1.2, pz - 1.2, pz - 1], () => { const n = newsNow(); showCard({ kicker: 'the notice board', title: 'What’s going on', text: [...n.rows.map(q => q.join('  ')), ...(n.notes.length ? ['', ...n.notes.map(q => `${q.name}: ${q.text}`)] : [])].join('\n'), button: 'OK', alt: 'Write something' }, null, () => ui.openDrawer('chat')); });
  spot('piano', 'Play the piano', ROOM.pianoSeats[0].app, [px, 1, pz], [px + 1.05, 1.35, pz], [px, px + 1.5, pz - 0.8, pz + 0.8], () => loungeUI.piano(), { seats: ROOM.pianoSeats, full: 'Two people are at the piano. Listen for a bit!' });
  spot('tv', 'See who is playing', [vx + 1.5, vz], [vx, 1.9, vz], [vx + 0.7, 1.25, vz + 0.9], [vx, vx + 0.9, vz - 1.4, vz + 1.4], () => loungeUI.tv());
  spot('photo', 'Take a group photo', [cx + 0.5, cz + 0.45], [hx, 1, hz], [cx, 2.35, cz], [cx - 0.3, cx + 0.3, cz - 0.3, cz + 0.3], () => roomPhoto(mySlot));
  ROOM.parts.fire.traverse(o => { if (o.isMesh) { o.userData.spot = 'hearth'; pickables.push(o); } });
}
registerSpot('lift_0', PLAZA.portal.root, { special: true, lift: true, stand: LIFT.stand, look: [LIFT.x, 1.4, HALL.z0], marker: [LIFT.x, 3.75, HALL.z0 + 0.35], area: [LIFT.x - 1.1, LIFT.x + 1.1, HALL.z0, HALL.z0 + 0.6], action: 'Take the lift' });
// ───────────────────────── advent calendar (upstairs hall) + the decorations it unlocks ─────────────────────────
// 24 little doors, one per day of December. Which doors you've opened is kept on this device.
// Every 3rd day a new decoration appears somewhere in the house, for everyone (it goes by the date).
const ADVENT = C.advent || [];
const dayParam = +new URLSearchParams(location.search).get('day') || 0;
function adventToday() {
  if (isGames()) return 0;                                 // a games house has no advent calendar, and none of its decorations
  if (dayParam) return clamp(dayParam, 0, 24);
  const d = new Date(), mo = d.getMonth();
  return mo === 11 ? Math.min(24, d.getDate()) : mo === 0 ? 24 : 0;
}
const adventKey = () => `ss-advent-${S.code}`;
let adventOpened = null;                                   // filled once we know the house code
const adventLoad = () => (adventOpened ||= new Set(JSON.parse(localStorage.getItem(adventKey()) || '[]')));
const adventSave = () => localStorage.setItem(adventKey(), JSON.stringify([...adventOpened]));
const ADV_W = 1.7, ADV_H = 1.33, ADV_PX = 1024 / ADV_W, ADV_CELL = 150, ADV_X0 = 62, ADV_Y0 = 140;
const adventG = new THREE.Group(); adventG.position.set(-6.1, UFH + 1.6, -7.17); upperG.add(adventG);
const adventDoors = [];
let adventGlow = null;
{
  const boardTex = canvasTex(1024, 800, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#1f5a3d'); bg.addColorStop(1, '#173f2c'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    let s = 24; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.35})`; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 2.5, 0, 7); g.fill(); }
    g.strokeStyle = '#f2c46a'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#fbe7b8'; g.font = '700 74px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('✦ Advent ✦', w / 2, 78);
    for (let i = 0; i < 24; i++) {                                         // the little pictures behind the doors
      const x = ADV_X0 + (i % 6) * ADV_CELL, y = ADV_Y0 + Math.floor(i / 6) * ADV_CELL;
      g.fillStyle = '#fff6e4'; g.fillRect(x + 12, y + 12, ADV_CELL - 24, ADV_CELL - 24);
      g.font = '84px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.fillText(ADVENT[i]?.e || '🎁', x + ADV_CELL / 2, y + ADV_CELL / 2 + 6);
    }
  });
  const doorTex = canvasTex(768, 512, (g) => {
    const cols = ['#c8373b', '#2f7d4f', '#d9a640', '#f4eee2', '#3f6fb0', '#a8325a'];
    for (let i = 0; i < 24; i++) {
      const x = (i % 6) * 128, y = Math.floor(i / 6) * 128, c = cols[(i * 7 + Math.floor(i / 6)) % 6];
      g.fillStyle = c; g.fillRect(x, y, 128, 128);
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.setLineDash([6, 6]); g.lineWidth = 3; g.strokeRect(x + 9, y + 9, 110, 110); g.setLineDash([]);
      g.fillStyle = c === '#f4eee2' ? '#c8373b' : '#fffaf0'; g.font = '700 62px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), x + 64, y + 68);
      g.fillStyle = '#f2c46a'; g.beginPath(); g.arc(x + 108, y + 64, 5, 0, 7); g.fill();               // a tiny knob
    }
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(ADV_W, ADV_H), mat('#ffffff', { map: boardTex, roughness: 0.8 })); board.position.z = 0.03; adventG.add(board);
  rbox(ADV_W + 0.1, ADV_H + 0.1, 0.05, 0.02, mat('#7a4a2b', { roughness: 0.6 }), 0, 0, 0, adventG);
  const doorM = mat('#ffffff', { map: doorTex, roughness: 0.65 }), doorBackM = mat('#efe6d4', { roughness: 0.8 });
  const D = 0.215;
  for (let i = 0; i < 24; i++) {
    const col = i % 6, row = Math.floor(i / 6), geo = new THREE.PlaneGeometry(D, D); geo.translate(D / 2, 0, 0);
    const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, (col + uv.getX(k)) / 6, 1 - (row + 1 - uv.getY(k)) / 4);
    const hinge = new THREE.Group();
    const cx = (ADV_X0 + (col + 0.5) * ADV_CELL) / ADV_PX - ADV_W / 2, cy = ADV_H / 2 - (ADV_Y0 + (row + 0.5) * ADV_CELL) / ADV_PX;
    hinge.position.set(cx - D / 2, cy, 0.04); adventG.add(hinge);
    const door = new THREE.Mesh(geo, doorM); door.castShadow = false; hinge.add(door);
    const back = new THREE.Mesh(geo, doorBackM); back.rotation.y = Math.PI; back.position.x = D; back.castShadow = false; hinge.add(back);
    adventDoors.push({ hinge, a: 0, cx, cy });
  }
  adventGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTex0(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  adventGlow.scale.setScalar(0.4); adventGlow.visible = false; adventG.add(adventGlow);
}
function sparkleTex0() {                                    // soft round glow (sparkleTex is made later in the file)
  return canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,225,140,1)'); r.addColorStop(0.4, 'rgba(255,200,90,.45)'); r.addColorStop(1, 'rgba(255,200,90,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
}

// the decorations: built hidden, shown from their day on
const DECO = [];
function deco(day, build, p = scene) { const g = new THREE.Group(); g.visible = false; p.add(g); build(g); DECO.push({ day, g, k: 0, v: 0, base: g.scale.clone() }); return g; }
const caneTex = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#fbf7f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#d23a3a'; for (let y = -64; y < h + 64; y += 42) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 30); g.lineTo(w, y + 48); g.lineTo(0, y + 18); g.fill(); } });
caneTex.wrapS = caneTex.wrapT = THREE.RepeatWrapping; caneTex.repeat.set(1, 4);
// day 3 · candy canes either side of the front steps
deco(3, (g) => {
  const caneM = mat("#ffffff", { map: caneTex, roughness: 0.35 });
  for (const [x, flip] of [[-2.3, -1], [0.3, 1]]) {
    const pts = [V(0, 0, 0), V(0, 0.5, 0), V(0, 0.75, 0)]; for (let i = 1; i <= 8; i++) { const a = (i / 8) * Math.PI; pts.push(V(flip * (0.12 - Math.cos(a) * 0.12), 0.75 + Math.sin(a) * 0.12, 0)); }
    pts.push(V(flip * 0.24, 0.66, 0));
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.035, 10), caneM); m.castShadow = true;
    m.position.set(x, 0, 4.45); m.rotation.y = 0.6; m.scale.set(1.5, 1.35, 1.5); g.add(m);
  }
});
// day 6 · a gingerbread house on the kitchen counter
deco(6, (g) => {
  g.position.set(0.15, GFH + 0.9, -4.05); g.rotation.y = -Math.PI / 2; g.scale.setScalar(1.4);
  const ginger = mat('#b8743d', { roughness: 0.8 }), icing = mat('#fffaf4', { roughness: 0.5 });
  box(0.3, 0.01, 0.24, icing, 0, 0.005, 0, g);
  box(0.24, 0.15, 0.18, ginger, 0, 0.085, 0, g);
  for (const s of [-1, 1]) { const r = box(0.27, 0.018, 0.13, icing, 0, 0.2, s * 0.05, g); r.rotation.x = s * 0.72; }
  box(0.05, 0.08, 0.01, mat('#6b3f27'), 0, 0.05, 0.091, g);
  for (const [x, c] of [[-0.08, '#d23a3a'], [0.08, '#2f8a4e']]) { box(0.04, 0.04, 0.01, mat('#ffe9a8', { emissive: '#ffb347', emissiveIntensity: 0.6 }), x, 0.1, 0.091, g); sph(0.012, mat(c), x, 0.155, 0.095, g, 8); }
  for (let i = 0; i < 6; i++) sph(0.01, mat(['#d23a3a', '#2f8a4e', '#f2c46a'][i % 3]), -0.1 + i * 0.04, 0.165, 0.092, g, 8);
});
// day 9 · lanterns along the garden path
const LANTERNS = [[-2.2, 5.0], [-2.2, 8.4], [0.2, 5.0], [2.6, 6.15], [4.6, 6.15], [6.95, 2.0]];
const lanternCores = [];
deco(9, (g) => {
  const iron = mat('#26262b', { roughness: 0.5, metalness: 0.4 }), core = glowM('#ffcf7a');
  const halo = new THREE.MeshBasicMaterial({ map: sparkleTex0(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.0, toneMapped: false });
  for (const [x, z] of LANTERNS) {
    const l = new THREE.Group(); l.position.set(x, 0, z); g.add(l);
    box(0.17, 0.02, 0.17, iron, 0, 0.01, 0, l);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.012, 0.24, 0.012, iron, sx * 0.075, 0.14, sz * 0.075, l);
    const c = box(0.12, 0.18, 0.12, core, 0, 0.13, 0, l); c.castShadow = false; lanternCores.push(c);
    const roof = cyl(0.002, 0.13, 0.08, iron, 0, 0.3, 0, l, 4); roof.rotation.y = Math.PI / 4;
    const sn = cyl(0.002, 0.09, 0.04, MAT.snow, 0, 0.33, 0, l, 4); sn.rotation.y = Math.PI / 4;
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), halo); gl.rotation.x = -Math.PI / 2; gl.position.y = 0.03; gl.renderOrder = 2; l.add(gl);
  }
  g.userData.halo = halo;
});
// day 12 · a reindeer in the garden
deco(12, (g) => {
  g.position.set(3.7, 0, 8.55); g.rotation.y = -0.5;
  const fur = mat('#9a6a45', { roughness: 0.9 }), dark = mat('#4a2f1e', { roughness: 0.8 }), pale = mat('#efe2cf', { roughness: 0.9 }), horn = mat('#d9c3a0', { roughness: 0.7 });
  const body = sph(0.22, fur, 0, 0.6, 0, g, 18); body.scale.set(1.6, 0.95, 0.95);
  for (const [x, z] of [[-0.24, -0.1], [-0.24, 0.1], [0.22, -0.1], [0.22, 0.1]]) { rod(V(x, 0.55, z), V(x, 0.02, z), 0.032, fur, g); cyl(0.04, 0.04, 0.05, dark, x, 0.025, z, g, 10); }
  rod(V(0.28, 0.7, 0), V(0.42, 0.95, 0), 0.08, fur, g);
  const head = sph(0.11, fur, 0.47, 1.0, 0, g, 16); head.scale.set(1.35, 0.95, 0.9);
  sph(0.045, mat('#e0332f', { emissive: '#ff2a1a', emissiveIntensity: 1.2 }), 0.62, 0.98, 0, g, 12);
  for (const z of [-0.055, 0.055]) { sph(0.016, mat('#111'), 0.53, 1.04, z, g, 8); const e = sph(0.04, fur, 0.4, 1.08, z * 2.2, g, 8); e.scale.set(0.5, 1, 1.6); }
  for (const s of [-1, 1]) {
    const a = V(0.43, 1.08, s * 0.05), b = V(0.36, 1.36, s * 0.17); rod(a, b, 0.014, horn, g);
    rod(V(0.4, 1.2, s * 0.1), V(0.5, 1.33, s * 0.12), 0.011, horn, g); rod(b, V(0.27, 1.44, s * 0.2), 0.011, horn, g); rod(b, V(0.44, 1.46, s * 0.22), 0.01, horn, g);
  }
  sph(0.06, pale, -0.36, 0.68, 0, g, 10);
  const scarf = cyl(0.085, 0.09, 0.05, mat('#c8373b', { roughness: 0.9 }), 0.36, 0.86, 0, g, 16); scarf.rotation.z = -0.9;
  ob(0, 3.2, 4.2, 8.2, 8.9);
});
// day 15 · mistletoe at the front of the living room
const MISTLE = V(-2.0, UFH - 0.4, -1.35);
deco(15, (g) => {
  g.position.copy(MISTLE);
  rod(V(0, 0, 0), V(0, -0.6, 0), 0.006, mat('#c8373b'), g);
  const leaf = mat('#4f8a3a', { roughness: 0.6 }), berry = mat('#fbfbf5', { roughness: 0.3 });
  for (let i = 0; i < 10; i++) { const a = i * 2.4, l = sph(0.07, leaf, Math.cos(a) * 0.08, -0.68 - (i % 3) * 0.03, Math.sin(a) * 0.08, g, 8); l.scale.set(1.6, 0.45, 0.7); l.rotation.y = a; l.rotation.z = 0.5; }
  for (let i = 0; i < 6; i++) sph(0.018, berry, Math.cos(i) * 0.05, -0.72 - (i % 2) * 0.03, Math.sin(i) * 0.05, g, 8);
  for (const s of [-1, 1]) { const b = sph(0.05, mat('#c8373b'), s * 0.05, -0.6, 0, g, 10); b.scale.set(1.2, 0.7, 0.5); }
});
// day 18 · a sled full of presents by the side path
deco(18, (g) => {
  g.position.set(7.65, 0, -1.6); g.rotation.y = 0.25;
  const wood = mat('#b5462f', { roughness: 0.55 }), metal = mat('#d9c08a', { metalness: 0.7, roughness: 0.3 });
  for (const x of [-0.26, 0.26]) {
    const pts = [V(x, 0.04, 0.7), V(x, 0.02, 0.3), V(x, 0.02, -0.5), V(x, 0.12, -0.72), V(x, 0.3, -0.7)];
    const r = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.02, 8), metal); r.castShadow = true; g.add(r);
    for (const z of [-0.3, 0.35]) rod(V(x, 0.03, z), V(x, 0.18, z), 0.015, metal, g);
  }
  rbox(0.66, 0.05, 1.2, 0.02, wood, 0, 0.2, 0, g);
  rbox(0.66, 0.28, 0.06, 0.02, wood, 0, 0.36, 0.56, g);
  for (const [x, z, w, h, c, rc] of [[-0.12, 0.15, 0.3, 0.26, '#2f7d4f', '#f2c46a'], [0.14, 0.25, 0.24, 0.2, '#f4eee2', '#c8373b'], [0.05, -0.22, 0.34, 0.3, '#c8373b', '#fffaf2'], [-0.15, -0.35, 0.2, 0.18, '#3f6fb0', '#fffaf2']]) {
    box(w, h, w, mat(c, { roughness: 0.5 }), x, 0.225 + h / 2, z, g);
    box(w + 0.005, h + 0.005, 0.035, mat(rc), x, 0.225 + h / 2, z, g); box(0.035, h + 0.005, w + 0.005, mat(rc), x, 0.225 + h / 2, z, g);
  }
  ob(0, 7.2, 8.1, -2.3, -0.9);
});
// day 21 · a toy train going round the Christmas tree
const train = new THREE.Group();
deco(21, (g) => {
  g.position.set(RT.x, GFH + 0.005, RT.z);
  const track = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.018, 6, 80), mat('#55555c', { metalness: 0.5, roughness: 0.4 })); track.rotation.x = Math.PI / 2; track.position.y = 0.012; g.add(track);
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.012, 0.11), mat('#6b4a33'), 48);
  const sm = new THREE.Matrix4(); for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; sm.makeRotationY(-a); sm.setPosition(Math.cos(a) * 1.15, 0.006, Math.sin(a) * 1.15); sleepers.setMatrixAt(i, sm); }
  g.add(sleepers); g.add(train);
  const red = mat('#c8373b', { roughness: 0.4 }), blk = mat('#1d1d22', { roughness: 0.4 }), gold = mat('#d9a640', { metalness: 0.6, roughness: 0.3 });
  const car = (i, build) => { const c = new THREE.Group(); c.userData.i = i; train.add(c); build(c); for (const x of [-0.06, 0.06]) for (const z of [-0.045, 0.045]) { const w = cyl(0.025, 0.025, 0.015, blk, x, 0.03, z, c, 10); w.rotation.x = Math.PI / 2; } return c; };
  car(0, (c) => {                                                          // engine
    box(0.2, 0.03, 0.1, blk, 0, 0.055, 0, c);
    const boiler = cyl(0.04, 0.04, 0.13, red, 0.035, 0.11, 0, c, 14); boiler.rotation.z = Math.PI / 2;
    box(0.07, 0.11, 0.1, red, -0.06, 0.125, 0, c); box(0.09, 0.015, 0.12, blk, -0.06, 0.185, 0, c);
    cyl(0.015, 0.02, 0.06, blk, 0.07, 0.17, 0, c, 10); cyl(0.042, 0.042, 0.01, gold, 0.1, 0.11, 0, c, 14).rotation.z = Math.PI / 2;
  });
  for (let i = 1; i <= 2; i++) car(i, (c) => {
    box(0.17, 0.05, 0.1, i === 1 ? mat('#2f7d4f') : mat('#3f6fb0'), 0, 0.075, 0, c);
    box(0.08, 0.06, 0.06, mat(i === 1 ? '#f2c46a' : '#c8373b'), 0.01, 0.13, 0, c);
  });
});
// day 24 · a big star on the roof
const roofStar = new THREE.Group();
deco(24, (g) => {
  g.position.set(-0.6, ROOF + 0.3, -1.75);
  rod(V(0, 0, 0), V(0, 0.7, 0), 0.025, MAT.trim, g);
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.17 : 0.42; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 }), glowM('#ffd65a'));
  star.geometry.center(); star.position.y = 1.1; roofStar.add(star); g.add(roofStar);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTex0(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  halo.scale.setScalar(2.2); halo.position.y = 1.1; roofStar.add(halo); roofStar.userData.halo = halo;
});

let adventDay = -1, adventCheck = 0, mistleIn = 2;
function adventRefresh(instant) {
  adventLoad(); adventDay = adventToday();
  // (the lanterns along the path stay in a games house: they are for everybody)
  for (const d of DECO) { const on = adventDay >= d.day || isGames() && d === DECO[2]; if (instant) { d.k = on ? 1 : 0; d.g.visible = on; d.g.scale.copy(d.base); } d.on = on; }
  const pending = adventPending().length, sd = spotDefs.advent;
  if (sd?.markerSprite) sd.markerSprite.visible = pending > 0 && !isGames();
  adventDoors.forEach((dr, i) => { dr.want = adventOpened.has(i + 1) ? 1 : 0; if (instant) { dr.a = dr.want; dr.hinge.rotation.y = -1.95 * dr.a; } });
}
const adventPending = () => { const out = []; for (let i = 1; i <= adventDay; i++) if (!adventOpened.has(i)) out.push(i); return out; };
function adventCard(n, opened) {
  const a = ADVENT[n - 1]; if (!a) return;
  const prev = [...adventOpened].filter(x => x < n).sort((x, y) => y - x)[0];
  const extra = opened > 1 ? `\n\n(You opened ${opened} doors you'd missed. Tap "Earlier door" to read them.)` : '';
  showCard({ kicker: `advent calendar · ${n} December`, title: `${a.e}  ${a.title}`, text: a.text + (a.deco ? `\n\n✨ New in the house: ${a.deco}.` : '') + extra, button: 'Lovely', alt: prev ? 'Earlier door' : '' }, null, prev ? () => adventCard(prev, 0) : null);
}
function useAdvent(who) {
  adventRefresh(false);
  const pend = adventPending();
  if (!adventDay) { say(who, 'The doors are shut tight until December!', 2600); return; }
  if (!pend.length) {
    say(who, adventDay >= 24 ? 'All 24 doors open. Merry Christmas!' : `Door ${adventDay + 1} opens tomorrow…`, 2600);
    setTimeout(() => adventCard(adventDay, 0), 600); return;
  }
  pend.forEach((n, i) => setTimeout(() => {
    adventOpened.add(n); adventSave(); adventDoors[n - 1].want = 1; pop();
    const dr = adventDoors[n - 1]; burst(adventG.localToWorld(V(dr.cx, dr.cy, 0.1)), 14, 0.9, 0, UFH);
    if (i === pend.length - 1) { chime(); adventRefresh(false); setTimeout(() => adventCard(n, pend.length), 900); }
  }, i * 140));
  say(who, pend.length > 1 ? `${pend.length} doors to catch up on!` : `Door ${pend[0]}!`, 2200);
}
function updateAdvent(dt, t) {
  if ((adventCheck -= dt) <= 0) { adventCheck = 30; if (adventToday() !== adventDay) adventRefresh(adventDay < 0); }
  for (const dr of adventDoors) if (Math.abs(dr.a - dr.want) > 0.001) { dr.a = lerp(dr.a, dr.want, Math.min(1, dt * 4)); dr.hinge.rotation.y = -1.95 * ease(dr.a); }
  const next = adventPending()[0], dr = next && adventDoors[next - 1];
  adventGlow.visible = !!dr && upperFade.op > 0.5;
  if (dr) { adventGlow.position.set(dr.cx, dr.cy, 0.07); adventGlow.scale.setScalar(0.34 + Math.sin(t * 3) * 0.06); adventGlow.material.opacity = 0.7 + Math.sin(t * 3) * 0.25; }
  for (const d of DECO) {                                                   // springy pop-in when a decoration arrives mid-visit
    if (d.on && !d.g.visible) { d.g.visible = true; d.k = 0.001; d.v = 0; burst(d.g.getWorldPosition(V()).add(V(0, 0.4, 0)), 40, 1.6); }
    if (d.g.visible && d.k < 1) { d.v += (1 - d.k) * 90 * dt; d.v *= Math.exp(-9 * dt); d.k = Math.max(0.001, d.k + d.v * dt); if (Math.abs(1 - d.k) < 0.003 && Math.abs(d.v) < 0.01) d.k = 1; d.g.scale.copy(d.base).multiplyScalar(d.k); }
  }
  if (DECO[2].on) { const k = clamp(Math.max(glow * 1.3, (night - 0.35) / 0.4), 0, 1); DECO[2].g.userData.halo.opacity = k * 0.55; lanternCores.forEach((c, i) => c.scale.setScalar(0.85 + k * 0.15 + Math.sin(t * 7 + i * 2) * 0.03 * k)); }
  if (adventDay >= 21) train.children.forEach((c) => { const a = t * 0.45 - c.userData.i * 0.17; c.position.set(Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15); c.rotation.y = -a - Math.PI / 2; });
  if (adventDay >= 24) { roofStar.rotation.y = Math.sin(t * 0.6) * 0.5; roofStar.visible = roofFade.op > 0.4; roofStar.userData.halo.material.opacity = 0.5 + 0.3 * Math.sin(t * 2.2); }
  if (adventDay >= 15 && (mistleIn -= dt) <= 0) {                           // two people under the mistletoe: hearts
    mistleIn = 1;
    const under = chars.filter(c => c.layer === 0 && Math.hypot(c.root.position.x - MISTLE.x, c.root.position.z - MISTLE.z) < 0.9);
    if (under.length >= 2) { mistleIn = 6; hearts(V(MISTLE.x, GFH + 1.6, MISTLE.z)); }
  }
}
registerSpot('advent', adventG, { extra: true, only: 'santa', L: 1, stand: [-5.35, -6.3], look: [-6.1, UFH + 1.5, -7.2], marker: [-6.1, UFH + 2.65, -7.0], area: [-6.95, -5.25, -7.2, -7.0], action: 'Open today\'s door', use: (who) => useAdvent(who) });
// ───────────────────────── the shared snowman (garden): everyone adds one piece a day ─────────────────────────
const SNOWMAN = V(-6.3, 0, 7.0);
const snowmanG = new THREE.Group(); snowmanG.position.copy(SNOWMAN); snowmanG.rotation.y = Math.PI / 4 + 0.15; snowmanG.userData.only = 'snow'; scene.add(snowmanG);
const SNOW_PIECES = ['the big snowball at the bottom', 'the middle snowball', 'the head', 'two coal eyes', 'a carrot nose', 'coal buttons', 'stick arms', 'a cosy scarf', 'a bobble hat', 'a robin on top'];
const snowPieces = [];
let snowman = { n: 0, today: false, names: null };
{
  const sn = mat('#f7fafc', { roughness: 0.85 }), coal = mat('#1d1d22', { roughness: 0.6 }), stick = mat('#5a3d27', { roughness: 0.9 });
  const piece = (build) => { const g = new THREE.Group(); g.visible = false; snowmanG.add(g); build(g); snowPieces.push({ g, k: 0, v: 0 }); };
  piece((g) => { const b = sph(0.42, sn, 0, 0.34, 0, g, 22); b.scale.y = 0.86; });
  piece((g) => sph(0.31, sn, 0, 0.92, 0, g, 20));
  piece((g) => sph(0.22, sn, 0, 1.36, 0, g, 18));
  piece((g) => { for (const x of [-0.07, 0.07]) sph(0.026, coal, x, 1.42, 0.19, g, 8); });
  piece((g) => { const c = cyl(0.001, 0.035, 0.2, mat('#f08a24', { roughness: 0.6 }), 0, 1.36, 0.3, g, 10); c.rotation.x = Math.PI / 2; });
  piece((g) => { for (let i = 0; i < 3; i++) sph(0.03, coal, 0, 0.78 + i * 0.13, 0.29 - Math.abs(i - 1) * 0.015, g, 8); });
  piece((g) => {
    for (const s of [-1, 1]) {
      const a = V(s * 0.26, 1.0, 0), b = V(s * 0.62, 1.28, 0.05); rod(a, b, 0.018, stick, g);
      rod(V(s * 0.52, 1.2, 0.04), V(s * 0.6, 1.36, 0.08), 0.012, stick, g); rod(b, V(s * 0.72, 1.3, 0.06), 0.012, stick, g);
    }
  });
  piece((g) => {
    const knit = canvasTex(64, 32, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#2f7d4f' : '#c8373b'; c.fillRect(i * 8, 0, 8, h); } });
    knit.wrapS = THREE.RepeatWrapping; knit.repeat.set(3, 1);
    const sm = mat('#ffffff', { map: knit, roughness: 1 });
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.055, 10, 24), sm); r.rotation.x = Math.PI / 2; r.position.y = 1.19; g.add(r);
    const tail = rbox(0.09, 0.32, 0.03, 0.012, sm, 0.12, 1.02, 0.2, g); tail.rotation.z = 0.25;
  });
  piece((g) => {
    const hat = sph(0.2, mat('#2f7d4f', { roughness: 1 }), 0, 1.47, 0, g, 18); hat.scale.y = 0.9;
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.045, 8, 24), mat('#fffaf2', { roughness: 1 })); brim.rotation.x = Math.PI / 2; brim.position.y = 1.5; g.add(brim);
    sph(0.07, mat('#fffaf2', { roughness: 1 }), 0, 1.68, 0, g, 12);
  });
  piece((g) => {
    const bird = new THREE.Group(); bird.position.set(0.05, 1.74, 0); bird.rotation.y = 0.8; g.add(bird);
    const body = sph(0.055, mat('#7a5233', { roughness: 0.8 }), 0, 0.04, 0, bird, 12); body.scale.set(1, 0.9, 1.3);
    sph(0.04, mat('#e2552f', { roughness: 0.8 }), 0, 0.03, 0.035, bird, 10);
    sph(0.035, mat('#7a5233', { roughness: 0.8 }), 0, 0.09, 0.04, bird, 10);
    const beak = cyl(0.001, 0.012, 0.03, mat('#f2c46a'), 0, 0.09, 0.08, bird, 6); beak.rotation.x = Math.PI / 2;
    const tail = box(0.04, 0.01, 0.07, mat('#5a3d27'), 0, 0.06, -0.08, bird); tail.rotation.x = -0.5;
  });
  ob(0, SNOWMAN.x - 0.45, SNOWMAN.x + 0.45, SNOWMAN.z - 0.45, SNOWMAN.z + 0.45);
}
function setSnowman(st, instant) {
  const was = snowman.n; snowman = { ...snowman, ...st };
  snowPieces.forEach((p, i) => {
    const on = i < snowman.n;
    if (instant) { p.k = on ? 1 : 0; p.v = 0; p.g.visible = on; p.g.scale.setScalar(on ? 1 : 0.001); }
    else if (on && !p.g.visible) { p.g.visible = true; p.k = 0.001; p.v = 0; }
  });
  if (!instant && snowman.n > was) {
    burst(snowmanG.localToWorld(V(0, [0.4, 0.95, 1.4, 1.42, 1.36, 0.9, 1.2, 1.2, 1.55, 1.75][snowman.n - 1], 0.2)), 36, 1.5, 0, 0); pop();
  }
}
function updateSnowman(dt) {
  for (const p of snowPieces) {
    if (!p.g.visible || p.k === 1) continue;
    p.v += (1 - p.k) * 110 * dt; p.v *= Math.exp(-10 * dt); p.k += p.v * dt;
    if (Math.abs(1 - p.k) < 0.003 && Math.abs(p.v) < 0.01) p.k = 1;
    p.g.scale.setScalar(Math.max(0.001, p.k));
  }
}
function snowmanCard() {
  const done = snowman.n >= SNOW_PIECES.length;
  if (snowman.names) {
    const lines = snowman.names.map((n, i) => `• ${n}: ${SNOW_PIECES[i]}`).join('\n');
    showCard({ kicker: 'the snowman of {house}', title: done ? '☃️ Built by all of you' : `☃️ ${snowman.n} of ${SNOW_PIECES.length} pieces`, text: lines || 'Nobody has started the snowman yet.', button: 'Aww' });
  } else {
    showCard({ kicker: 'the snowman of {house}', title: done ? '☃️ Finished!' : `☃️ ${snowman.n} of ${SNOW_PIECES.length} pieces`,
      text: (done ? 'Everyone pitched in. ' : `Everyone can add one piece a day. Next up: ${SNOW_PIECES[snowman.n]}. `) + 'Who added what stays a secret until reveal night.', button: 'OK' });
  }
}
registerSpot('snowman', snowmanG, { extra: true, only: 'snow', stand: [SNOWMAN.x + 0.8, SNOWMAN.z - 0.7], look: [SNOWMAN.x, 0.8, SNOWMAN.z], marker: [SNOWMAN.x, 2.3, SNOWMAN.z],
  area: [SNOWMAN.x - 0.45, SNOWMAN.x + 0.45, SNOWMAN.z - 0.45, SNOWMAN.z + 0.45], action: 'Build the snowman',
  use: (who) => {
    if (snowman.n >= SNOW_PIECES.length || snowman.today) { say(who, snowman.n >= SNOW_PIECES.length ? 'Isn\'t he lovely?' : 'I\'ll add more tomorrow!', 2200); setTimeout(snowmanCard, 600); return; }
    netSend({ t: 'snowman' });
  } });
// ───────────────────────── chalkboard sign by the front steps: sleeps until the gift swap ─────────────────────────
const signTex = canvasTex(512, 640);
const signG = new THREE.Group(); signG.position.set(-2.62, GFH, 2.12); signG.rotation.y = Math.PI / 4; signG.scale.setScalar(1.3); scene.add(signG);
{
  const wood = mat('#8a5a36', { roughness: 0.7 }), board = mat('#ffffff', { map: signTex, roughness: 0.9 });
  for (const s of [1, -1]) {                                            // an A-frame: chalkboard on the front, plain on the back
    const leaf = new THREE.Group(); leaf.position.set(0, 0.92, 0); leaf.rotation.x = s * -0.2; if (s < 0) leaf.rotation.y = Math.PI; signG.add(leaf);
    rbox(0.66, 0.86, 0.04, 0.015, wood, 0, -0.45, 0, leaf);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.7), s > 0 ? board : mat('#2b3a33', { roughness: 0.95 })); face.position.set(0, -0.45, 0.021); leaf.add(face);
  }
  box(0.66, 0.03, 0.03, wood, 0, 0.92, 0, signG);
  ob(0, -3.05, -2.2, 1.75, 2.5);
}
let signKey = '';
function signText() {
  const r = S.room; if (!r) return null;
  if (isGames()) return gameNight.sign();
  if (r.phase === 'revealed') return { big: 'Merry', mid: 'Christmas!', small: 'from everyone in', foot: HOUSE_NAME };
  const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target, what = 'the gift swap';
  if (r.exchangeAt && /^\d{4}-\d{2}-\d{2}/.test(r.exchangeAt)) { const [y, m, d] = r.exchangeAt.slice(0, 10).split('-').map(Number); target = new Date(y, m - 1, d); }
  else { target = new Date(now.getFullYear(), 11, 25); if (target < today) target = new Date(now.getFullYear() + 1, 11, 25); what = 'Christmas'; }
  const days = Math.round((target - today) / 86400000);
  if (days < 0) return { big: 'Merry', mid: 'Christmas!', small: 'hope the gifts', foot: 'were perfect' };
  if (days === 0) return { big: 'TODAY!', mid: 'gift swap day', small: 'bring your', foot: 'present 🎁' };
  return { big: String(days), mid: days === 1 ? 'sleep until' : 'sleeps until', small: what, foot: r.phase === 'lobby' ? 'names not drawn yet' : `${r.gifts || 0} gifts under the tree` };
}
function drawSign() {
  const tx = signText(); if (!tx) return;
  const key = JSON.stringify(tx); if (key === signKey) return; signKey = key;
  const { g } = signTex.userData, w = 512, h = 640;
  g.fillStyle = '#26332d'; g.fillRect(0, 0, w, h);
  let s = 9; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.05})`; g.fillRect(r() * w, r() * h, 2 + r() * 14, 1 + r() * 3); }   // old chalk smudges
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f6f1e4';
  const chalk = (txt, size, y, col = '#f6f1e4') => { g.font = `700 ${size}px Caveat, cursive`; g.fillStyle = col; g.globalAlpha = 0.92; g.fillText(txt, w / 2, y); g.globalAlpha = 0.25; g.fillText(txt, w / 2 + 2, y + 1); g.globalAlpha = 1; };
  const big = tx.big.length > 3 ? 130 : 260;
  chalk(tx.big, big, 190, '#ffd36a');
  chalk(tx.mid, 88, 360);
  chalk(tx.small, 74, 450);
  let foot = 50; g.font = `700 ${foot}px Caveat, cursive`; while (g.measureText(tx.foot).width > w - 60 && foot > 26) { foot -= 2; g.font = `700 ${foot}px Caveat, cursive`; }
  chalk(tx.foot, foot, 540, '#9fe0b8');
  g.strokeStyle = 'rgba(246,241,228,.75)'; g.lineWidth = 3; g.lineCap = 'round';
  const flake = (x, y, R) => { if (isGreen()) { for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4 - 0.3; g.beginPath(); g.ellipse(x + Math.cos(a) * R * 0.62, y + Math.sin(a) * R * 0.62, R * 0.42, R * 0.26, a, 0, 7); g.stroke(); } return; }      // flowers in the green look
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.stroke(); } };
  flake(60, 60, 22); flake(452, 80, 16); flake(70, 600, 14); flake(450, 590, 20);
  g.beginPath(); g.moveTo(130, 400); g.quadraticCurveTo(256, 410, 382, 398); g.stroke();
  signTex.needsUpdate = true;
}
let signIn = 0;
function updateSign(dt) {                                  // cheap: only redraws when the words change
  if ((signIn -= dt) > 0) return; signIn = 2;
  if (document.fonts && !document.fonts.check('700 40px Caveat')) { document.fonts.load('700 40px Caveat'); return; }
  drawSign();
}
// ───────────────────────── the poster board in the garden: every hint and task in the house in one place ─────────────────────────
const PINB = V(6.0, 0, 6.3), pinTex = canvasTex(1024, 760), pinG = new THREE.Group();
pinG.position.copy(PINB); pinG.rotation.y = Math.PI / 4; scene.add(pinG);          // its face to the camera
{
  const wood = mat('#7a4a2b', { roughness: 0.75 });
  for (const x of [-1.13, 1.13]) cyl(0.055, 0.065, 2.4, wood, x, 1.2, 0, pinG, 10);
  rbox(2.3, 1.74, 0.07, 0.02, wood, 0, 1.42, 0, pinG);
  const paper = mat('#ffffff', { map: pinTex, roughness: 0.85, emissive: new THREE.Color('#ffffff'), emissiveMap: pinTex, emissiveIntensity: 0.3 }); paper.userData.keep = true;   // glows a little, so you can read it at night
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 1.588), paper); poster.position.set(0, 1.42, 0.04); pinG.add(poster);
  rbox(2.62, 0.07, 0.42, 0.02, wood, 0, 2.42, 0.03, pinG); rbox(2.66, 0.1, 0.46, 0.04, MAT.snow, 0, 2.49, 0.03, pinG);          // a little roof with snow on it
  for (let i = -2; i <= 2; i++) obC(0, PINB.x + i * 0.4, PINB.z - i * 0.4, 0.22);
}
registerSpot('pinboard', pinG, { extra: true, stand: [PINB.x + 0.8, PINB.z + 0.8], look: [PINB.x, 1.3, PINB.z], marker: [PINB.x, 3.0, PINB.z], area: [PINB.x - 0.6, PINB.x + 0.6, PINB.z - 0.6, PINB.z + 0.6], action: 'See all hints & tasks',
  play: 'See the champions', use: () => (isGames() ? gameNight.champions() : ui.openPins()) });
// newest first, finished tasks at the end
const pins = () => [...S.drops.values()].sort((a, b) => (a.status === 'ok') - (b.status === 'ok') || b.ts - a.ts || b.id - a.id);
let pinKey = '', pinIn = 0;
function drawPins() {
  const list = pins(), who = (d) => (d.to === 'all' ? 'everyone' : d.to === S.me?.slot ? 'you' : nameOf(d.to));
  const key = JSON.stringify(list.map(d => [d.id, d.status, d.text, who(d)])); if (key === pinKey) return; pinKey = key;
  const { g } = pinTex.userData, W = 1024, H = 760;
  const fit = (txt, w) => { if (g.measureText(txt).width <= w) return txt; while (txt && g.measureText(txt + '…').width > w) txt = txt.slice(0, -1); return txt.trimEnd() + '…'; };
  const lines = (txt, w, max) => {                          // break the words over a few lines; what doesn't fit ends in …
    const out = []; let cur = ''; const words = txt.split(/\s+/).filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      const next = cur ? cur + ' ' + words[i] : words[i]; if (!cur || g.measureText(next).width <= w) { cur = next; continue; }
      if (out.length === max - 1) { cur = next + ' ' + words.slice(i + 1).join(' '); break; }
      out.push(cur); cur = words[i];
    }
    if (cur) out.push(cur); return out.map(l => fit(l, w));
  };
  g.fillStyle = '#d9b382'; g.fillRect(0, 0, W, H);           // cork
  let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(120,78,40,.16)' : 'rgba(255,240,210,.2)'; g.fillRect(r() * W, r() * H, 2 + r() * 4, 2 + r() * 4); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#b3282f'; g.fillRect(0, 0, W, 132); g.fillStyle = '#fff6e0'; g.font = '700 92px Caveat, cursive'; g.fillText('Hints & Tasks', W / 2, 68);
  if (!list.length) {
    g.fillStyle = '#fffaf0'; g.fillRect(172, 250, 680, 330); g.fillStyle = '#23243a'; g.font = '700 74px Caveat, cursive'; g.fillText('Nothing here yet…', W / 2, 365); g.font = '700 50px Caveat, cursive'; g.fillText('hints and tasks show up here', W / 2, 460);
    pinTex.needsUpdate = true; return;
  }
  const shown = list.length > 6 ? list.slice(0, 5) : list, cw = 316, ch = 292;
  const paper = (i, draw) => { const x = 28 + cw / 2 + (i % 3) * (cw + 10), y = 152 + ch / 2 + Math.floor(i / 3) * (ch + 10); g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.07); g.fillStyle = 'rgba(60,30,10,.28)'; g.fillRect(-cw / 2 + 14, -ch / 2 + 16, cw - 20, ch - 20); draw(); g.fillStyle = '#c8373b'; g.beginPath(); g.arc(0, -ch / 2 + 12, 11, 0, 7); g.fill(); g.restore(); };
  shown.forEach((d, i) => paper(i, () => {
    const look = dropLook(d), x0 = -cw / 2 + 8, w = cw - 20;
    g.fillStyle = '#fffaf0'; g.fillRect(x0, -ch / 2 + 8, w, ch - 20); g.fillStyle = look.col; g.fillRect(x0, -ch / 2 + 8, w, 62);
    g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = '700 38px Fredoka, sans-serif'; g.fillText(fit(`${look.icon} ${look.word}`, w - 30), x0 + 16, -ch / 2 + 42);
    g.fillStyle = '#6b5a4a'; g.font = '600 30px Fredoka, sans-serif'; g.fillText(fit(`for ${who(d)}`, w - 30), x0 + 16, -ch / 2 + 98);
    g.fillStyle = '#23243a'; g.font = '700 42px Caveat, cursive'; lines(d.text, w - 30, 3).forEach((l, k) => g.fillText(l, x0 + 16, -ch / 2 + 148 + k * 44));
  }));
  if (list.length > shown.length) paper(5, () => { g.fillStyle = '#fff1c9'; g.fillRect(-cw / 2 + 8, -ch / 2 + 8, cw - 20, ch - 20); g.textAlign = 'center'; g.fillStyle = '#23243a'; g.font = '700 96px Caveat, cursive'; g.fillText(`+${list.length - shown.length}`, 0, -14); g.font = '700 48px Caveat, cursive'; g.fillText('more inside', 0, 62); });
  pinTex.needsUpdate = true;
}
function updatePins(dt) {                                   // cheap: only redraws when something changed
  if ((pinIn -= dt) > 0) return; pinIn = 1;
  if (document.fonts && !document.fonts.check('700 40px Caveat')) { document.fonts.load('700 40px Caveat'); return; }
  if (!isGames()) drawPins();                               // in a games house the champions are up there (looks.js)
}
const funById = Object.fromEntries((C.spots || []).filter(s => spotDefs[s.id]).map(s => [s.id, s]));
const funAt = (id) => funById[id] && { ...funById[id], ...(isGames() && C.play.spots.find(s => s.id === id)) };
const spotIds = Object.keys(spotDefs).filter(id => spotDefs[id].special || spotDefs[id].extra || funById[id]);

const zTex = canvasTex(64, 64, (g) => { g.font = '700 58px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = '#3a4270'; g.strokeText('z', 32, 28); g.fillStyle = '#ffffff'; g.fillText('z', 32, 28); });   // over a sleeper
const sparkleTex = canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,230,150,.9)'); r.addColorStop(.35, 'rgba(255,200,90,.35)'); r.addColorStop(1, 'rgba(255,200,90,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 14); g.quadraticCurveTo(70, 58, 114, 64); g.quadraticCurveTo(70, 70, 64, 114); g.quadraticCurveTo(58, 70, 14, 64); g.quadraticCurveTo(58, 58, 64, 14); g.fill();
});
const pokedKey = () => `ss-poked-${S.code}`;
const poked = new Set(JSON.parse(localStorage.getItem(pokedKey()) || '[]'));
function addMarker(id, parent = scene) {
  const d = spotDefs[id];
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  m.position.set(...d.marker); m.renderOrder = 10; parent.add(m);
  d.markerSprite = m; d.markerBase = m.position.y; d.markerPh = rnd() * 6; d.markerSize = d.special ? 0.55 : 0.36;
  m.visible = d.special || !poked.has(id);
  m.userData.spot = id; pickables.push(m);
}
for (const id of spotIds) addMarker(id);

// ───────────────────────── hints, tasks and notes dropped around the house ─────────────────────────
// Each kind gets its own little object, a glowing ring and a beam of light, so you can tell them apart from across the house:
//   hint = golden bauble, task = red scroll (blue while it is being checked, green when done), note = pink envelope.
// Anything signed "your Secret Santa" wears a tiny Santa hat. New ones meant for you shine a tall, bright beam.
const dropObjs = new Map();   // id → { g, obj, ring, beam, label, mats, base }
const DROP_LOOK = {
  hint: { col: '#f2b544', glow: '#ffd36b', icon: '?', word: 'Hint' },
  task: { col: '#d94141', glow: '#ff7b6b', icon: '!', word: 'Task' },
  note: { col: '#e86fa0', glow: '#ff9ecb', icon: '✉', word: 'Note' },
  checking: { col: '#3f8fb0', glow: '#8fd3f0', icon: '…', word: 'Checking' },
  ok: { col: '#2f9e5b', glow: '#7be0a2', icon: '✔', word: 'Done!' },
};
function dropLook(d) { return d.kind === 'task' && d.status === 'ok' ? DROP_LOOK.ok : d.kind === 'task' && d.status === 'done' ? DROP_LOOK.checking : DROP_LOOK[d.kind] || DROP_LOOK.note; }
const seenDropsKey = () => `ss-seen-drops-${S.code}`;
let seenDrops = null;
const seenSet = () => seenDrops || (seenDrops = new Set((() => { try { return JSON.parse(localStorage.getItem(seenDropsKey()) || '[]'); } catch { return []; } })()));
const dropFresh = (d) => !d.mine && dropForMe(d) && !seenSet().has(d.id) && d.status !== 'ok';
function markDropSeen(d) {
  const set = seenSet(); if (set.has(d.id)) return false;
  set.add(d.id); try { localStorage.setItem(seenDropsKey(), JSON.stringify([...set].slice(-300))); } catch {}
  upsertDrop(d); return true;
}
const beamTex = canvasTex(4, 128, (g) => { const r = g.createLinearGradient(0, 0, 0, 128); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.55, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = r; g.fillRect(0, 0, 4, 128); });
function dropLabelTex(d, look, fresh) {
  const word = fresh ? `New ${look.word.toLowerCase()}!` : look.word;
  return canvasTex(320, 112, (g) => {
    const pill = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    g.font = '600 40px Fredoka, sans-serif'; const tw = g.measureText(word).width, w = Math.min(310, tw + 112), x = (320 - w) / 2;
    g.fillStyle = 'rgba(20,20,40,.25)'; pill(x, 16, w, 84, 42); g.fill();
    g.fillStyle = fresh ? look.col : '#ffffff'; pill(x, 10, w, 84, 42); g.fill();
    g.lineWidth = 5; g.strokeStyle = fresh ? '#ffffff' : look.col; g.stroke();
    g.fillStyle = fresh ? '#ffffff' : look.col; g.beginPath(); g.arc(x + 44, 52, 30, 0, 7); g.fill();
    g.fillStyle = fresh ? look.col : '#ffffff'; g.font = '700 38px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(look.icon, x + 44, 54);
    g.fillStyle = fresh ? '#ffffff' : '#23243a'; g.font = '600 40px Fredoka, sans-serif'; g.textAlign = 'left'; g.fillText(word, x + 86, 54);
    if (d.private) { g.font = '28px sans-serif'; g.fillText('🔒', x + w - 30, 22); }
  });
}
function dropModel(d, look, mats) {
  const m = (c, o = {}) => { const x = mat(c, o); mats.push(x); return x; };
  const g = new THREE.Group();
  if (d.kind === 'hint') {                                // a golden bauble
    const ball = m(look.col, { roughness: 0.25, metalness: 0.55, emissive: new THREE.Color(look.glow), emissiveIntensity: 0.25 });
    sph(0.17, ball, 0, 0, 0, g, 24);
    cyl(0.05, 0.05, 0.06, m('#d9d2c4', { roughness: 0.4, metalness: 0.6 }), 0, 0.18, 0, g, 12);
    const loop = add(new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 8, 16), mats[mats.length - 1]), g); loop.position.y = 0.23;
    const band = m('#ffffff', { roughness: 0.5 }); const t = add(new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.018, 8, 32), band), g); t.rotation.x = Math.PI / 2;
  } else if (d.kind === 'task') {                         // a rolled scroll
    const paper = m('#fbf3e2', { roughness: 0.9 }), roll = m(look.col, { roughness: 0.45, emissive: new THREE.Color(look.glow), emissiveIntensity: 0.2 });
    box(0.26, 0.3, 0.015, paper, 0, 0, 0, g);
    for (const y of [0.16, -0.16]) { const r = cyl(0.04, 0.04, 0.32, roll, 0, y, 0, g, 16); r.rotation.z = Math.PI / 2; }
    for (let i = 0; i < 3; i++) box(i === 2 ? 0.1 : 0.17, 0.02, 0.02, m('#9a8f80'), -0.02 + (i === 2 ? -0.035 : 0), 0.07 - i * 0.06, 0.01, g);
  } else {                                                // an envelope with a heart seal
    const paper = m('#fff7fa', { roughness: 0.8 }), flapM = m(look.col, { roughness: 0.6, emissive: new THREE.Color(look.glow), emissiveIntensity: 0.15, side: THREE.DoubleSide });
    rbox(0.34, 0.23, 0.03, 0.01, paper, 0, 0, 0, g);
    const sh = new THREE.Shape(); sh.moveTo(-0.17, 0.115); sh.lineTo(0.17, 0.115); sh.lineTo(0, -0.02); sh.closePath();
    const flap = add(new THREE.Mesh(new THREE.ShapeGeometry(sh), flapM), g, false); flap.position.z = 0.017;
    const heart = new THREE.Shape(); heart.moveTo(0, -0.03); heart.bezierCurveTo(-0.06, 0.01, -0.03, 0.05, 0, 0.025); heart.bezierCurveTo(0.03, 0.05, 0.06, 0.01, 0, -0.03);
    const hs = add(new THREE.Mesh(new THREE.ShapeGeometry(heart), m('#d93b5c', { roughness: 0.4, side: THREE.DoubleSide })), g, false); hs.position.set(0, -0.005, 0.02);
  }
  if (d.santa) {                                          // signed by a Secret Santa: tiny Santa hat
    const hat = new THREE.Group(); hat.position.set(0.05, d.kind === 'hint' ? 0.2 : 0.15, 0); hat.rotation.z = -0.35; g.add(hat);
    cyl(0.0, 0.075, 0.16, m('#d93030', { roughness: 0.6 }), 0, 0.09, 0, hat, 16);
    const brim = add(new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.024, 8, 20), m('#ffffff', { roughness: 0.9 })), hat); brim.rotation.x = Math.PI / 2;
    sph(0.028, mats[mats.length - 1], 0, 0.18, 0, hat, 10);
  }
  return g;
}
function dropY(d) { const h = heightAt(d.L, d.x, d.z); return (h ?? (d.L ? UFH : 0)) + 0.95; }
function upsertDrop(d) {
  S.drops.set(d.id, d);
  removeDropSprite(d.id);
  const look = dropLook(d), fresh = dropFresh(d), mats = [], base = dropY(d) - 0.95;
  const g = new THREE.Group(); g.position.set(d.x, base, d.z); scene.add(g);
  const obj = dropModel(d, look, mats); obj.position.y = 0.8; g.add(obj);
  const ringM = new THREE.MeshBasicMaterial({ color: look.col, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }); mats.push(ringM);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.44, 40), ringM); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
  const beamM = new THREE.MeshBasicMaterial({ color: look.col, map: beamTex, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); mats.push(beamM);
  const bh = fresh ? 3.4 : 1.6, beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.34, bh, 24, 1, true), beamM); beam.position.y = bh / 2; g.add(beam);
  const labelM = new THREE.SpriteMaterial({ map: dropLabelTex(d, look, fresh), transparent: true, depthTest: false, depthWrite: false, toneMapped: false }); mats.push(labelM);
  const label = new THREE.Sprite(labelM); label.position.y = 1.4; label.renderOrder = 11; g.add(label);
  g.traverse(o => { o.userData.drop = d.id; if (o.isMesh || o.isSprite) pickables.push(o); });
  ring.castShadow = beam.castShadow = false;
  dropObjs.set(d.id, { g, obj, ring, beam, label, mats, fresh, ph: rnd() * 6 });
}
function removeDropSprite(id) {
  const o = dropObjs.get(id); if (!o) return;
  scene.remove(o.g);
  o.g.traverse(x => { if (x.geometry) x.geometry.dispose(); const i = pickables.indexOf(x); if (i >= 0) pickables.splice(i, 1); });
  for (const m of o.mats) { if (m.map && m.map !== beamTex) m.map.dispose(); m.dispose(); }
  dropObjs.delete(id);
}
function removeDrop(id) { S.drops.delete(id); removeDropSprite(id); }
function setDrops(list) { for (const id of [...dropObjs.keys()]) removeDrop(id); S.drops.clear(); (list || []).forEach(upsertDrop); }
const dropForMe = (d) => d.to === 'all' || d.to === S.me?.slot;

// ───────────────────────── fading floors (see inside like a dollhouse) ─────────────────────────
function fadeAdd(f, root) {
  root.traverse(o => {
    if (!o.isMesh && !o.isLine) return;
    const m = o.material; if (f.clones.has(m)) return;
    if (!f.cache.has(m)) { const c = m.clone(); c.userData.baseOp = m.userData.baseOp ?? m.opacity; c.userData.baseT = m.transparent; c.userData.baseDW = m.depthWrite; f.cache.set(m, c); f.clones.add(c); f.list.push(c); }
    o.material = f.cache.get(m);
  });
}
function fadeSet(group) { const f = { group, list: [], cache: new Map(), clones: new Set(), op: 1, target: 1 }; fadeAdd(f, group); return f; }
upperFade = fadeSet(upperG); const roofFade = fadeSet(roofG), hallFade = fadeSet(PLAZA.hallRoofG);
snowMats.push(hallFade.cache.get(MAT.snow));                 // the hall's snowy roof follows the evening and night colours too
function applyFade(f, dt) {
  f.op = lerp(f.op, f.target, Math.min(1, dt * 5));
  f.group.visible = f.op > 0.03;
  const solid = f.op > 0.995;
  for (const m of f.list) {
    const t = solid ? m.userData.baseT : true;
    if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; }
    m.opacity = m.userData.baseOp * f.op; m.depthWrite = solid ? m.userData.baseDW : false;
  }
}
const inBox = (x, z, x0, x1, z0, z1, m = 0.4) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;

// ───────────────────────── particles: confetti, hearts, sparkles, snow ─────────────────────────
const CONF_N = REDUCED ? 120 : 600;
const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.1, 0.055), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), CONF_N);
conf.instanceMatrix.setUsage(THREE.DynamicDrawUsage); conf.frustumCulled = false; scene.add(conf);
const cp = Array.from({ length: CONF_N }, () => ({ p: V(0, -10, 0), v: V(), r: new THREE.Euler(), s: V(), life: 0, floor: 0 }));
const confCols = ['#d94141', '#f2b544', '#2f8a4e', '#ffffff', '#c43a3a', '#8fe39a'].map(c => new THREE.Color(c));
for (let i = 0; i < CONF_N; i++) conf.setColorAt(i, confCols[i % confCols.length]);
let confIdx = 0;
const sceneNow = () => (TOWER.place ? TOWER.place.scene : scene);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(1, 1, 1), ZERO = V(0, 0, 0);
function burst(origin, count, speed = 2.5, area = 0, floorY = null) {
  for (let n = 0; n < count; n++) {
    const q = cp[confIdx = (confIdx + 1) % CONF_N];
    q.p.copy(origin); if (area) { q.p.x += (Math.random() - .5) * area; q.p.z += (Math.random() - .5) * area; }
    const a = Math.random() * 6.28, up = area ? -Math.random() * 0.5 : 1.5 + Math.random() * 2.5;
    q.v.set(Math.cos(a) * speed * Math.random(), up, Math.sin(a) * speed * Math.random());
    q.s.set(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4); q.r.set(Math.random() * 6, Math.random() * 6, 0); q.life = 7 + Math.random() * 3;
    let fy = floorY;
    if (fy === null && TOWER.at) fy = 0;
    if (fy === null) { const up1 = heightAt(1, q.p.x, q.p.z); fy = up1 !== null && q.p.y > UFH ? up1 : (heightAt(0, q.p.x, q.p.z) ?? 0); }
    q.floor = fy + 0.02;
  }
}
function updateConfetti(dt) {
  for (let i = 0; i < CONF_N; i++) {
    const q = cp[i];
    if (q.life > 0) {
      q.life -= dt;
      if (q.p.y > q.floor) {
        q.v.y -= 4.2 * dt; q.v.multiplyScalar(1 - 1.6 * dt); q.v.y = Math.max(q.v.y, -1.1);
        q.p.addScaledVector(q.v, dt); q.p.x += Math.sin(q.life * 3 + i) * 0.006;
        q.r.x += q.s.x * dt; q.r.y += q.s.y * dt; q.r.z += q.s.z * dt;
        if (q.p.y <= q.floor) { q.p.y = q.floor; q.r.x = -Math.PI / 2; q.r.y = 0; }
      }
      _q.setFromEuler(q.r); _s.setScalar(q.life < 1 ? q.life : 1); _m.compose(q.p, _q, _s);
    } else _m.compose(q.p, _q, ZERO);
    conf.setMatrixAt(i, _m);
  }
  conf.instanceMatrix.needsUpdate = true;
}
updateConfetti(0); conf.instanceColor.needsUpdate = true;

const noteTex = canvasTex(64, 64, (g) => { g.fillStyle = '#fff'; g.font = 'bold 52px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♪', 30, 34); });
const noteTex2 = canvasTex(64, 64, (g) => { g.fillStyle = '#fff'; g.font = 'bold 50px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♫', 32, 34); });
const heartTex = canvasTex(64, 64, (g) => { g.fillStyle = '#d94141'; g.font = '56px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♥', 32, 36); });
const floaters = [];
function floater(tex, pos, vel, life, size, tint) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: tint || '#fff' }));
  s.position.copy(pos); s.scale.setScalar(size); sceneNow().add(s); floaters.push({ s, vel, life, max: life, size });
}
function hearts(p) { const tints = ['#d94141', '#f47b9c', '#ff9fb0']; for (let i = 0; i < 10; i++) setTimeout(() => floater(heartTex, p.clone().add(V((Math.random() - .5) * .4, 0, (Math.random() - .5) * .4)), V((Math.random() - .5) * .3, 0.9 + Math.random() * .5, (Math.random() - .5) * .3), 2.4, 0.22 + Math.random() * .12, tints[i % 3]), i * 110); }
function updateFloaters(dt) {
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i]; f.life -= dt; f.s.position.addScaledVector(f.vel, dt);
    f.s.material.opacity = Math.min(1, f.life / (f.max * 0.5)); f.s.scale.setScalar(f.size * (1 + (1 - f.life / f.max) * 0.6));
    if (f.life <= 0) { f.s.removeFromParent(); f.s.material.dispose(); floaters.splice(i, 1); }
  }
}
// gentle snowfall, everywhere: the flakes fill a wide block of air that moves along with the camera. One that drifts out of
// one side comes back in on the other, so it snows on the garden, the plaza and the woods alike, wherever you walk.
// Flakes over a building melt into its roof instead of falling through it.
const SNOW_R = LOWEND ? 17 : 23, SNOW_N = REDUCED ? 600 : LOWEND ? 1300 : 3600;
const snowPos = new Float32Array(SNOW_N * 3), snowVel = new Float32Array(SNOW_N);
const snowSpawn = (i, top) => { const c = controls.target; snowPos[i * 3] = c.x + (Math.random() * 2 - 1) * SNOW_R; snowPos[i * 3 + 1] = top ? 12 + Math.random() * 3 : Math.random() * 14; snowPos[i * 3 + 2] = c.z + (Math.random() * 2 - 1) * SNOW_R; snowVel[i] = 0.35 + Math.random() * 0.45; };
for (let i = 0; i < SNOW_N; i++) snowSpawn(i, false);
function underRoof(x, y, z) {
  if (TOWER.at) return false;                                                       // up on the roof garden
  if (x > -7.6 && x < 4.8 && z > -7.6 && z < 0.5) return y < ROOF + 0.4;
  const top = roofAt(x, z); return top > 0 && y < (hallFade.op < 0.5 ? Math.max(top, 6) : top);              // the common room (from inside a little higher, so no flakes hang in front of it) and the games tower
}
const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const flakeTex = canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.5, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
const snowMat = new THREE.PointsMaterial({ size: 5 * renderer.getPixelRatio(), map: flakeTex, transparent: true, depthWrite: false, sizeAttenuation: false, toneMapped: false });
snowMat.userData.snow = true; const snow = new THREE.Points(snowGeo, snowMat); snow.frustumCulled = false; snow.renderOrder = 5; scene.add(snow);
function snowLite() { snowGeo.setDrawRange(0, SNOW_N >> 1); }
let snowRate = 1;
function updateSnow(dt, t) {
  const much = looks.flakes(); snowMat.opacity = much; snow.visible = much > 0.02; if (!snow.visible) return;
  const cx = controls.target.x, cz = controls.target.z, W = SNOW_R * 2;
  for (let i = 0; i < SNOW_N; i++) {
    const k = i * 3, y = snowPos[k + 1] -= snowVel[i] * dt * snowRate;
    let x = snowPos[k] + Math.sin(t * 0.8 + i) * 0.12 * dt, z = snowPos[k + 2] + Math.cos(t * 0.6 + i * 1.3) * 0.1 * dt;
    if (Math.abs(x - cx) > SNOW_R) x -= Math.round((x - cx) / W) * W;
    if (Math.abs(z - cz) > SNOW_R) z -= Math.round((z - cz) / W) * W;
    snowPos[k] = x; snowPos[k + 2] = z;
    if (y < 0 || underRoof(x, y, z)) snowSpawn(i, true);
  }
  snowGeo.attributes.position.needsUpdate = true;
}

// ───────────────────────── footprints in the snow ─────────────────────────
// Everyone who walks across the garden leaves a trail of boot prints that slowly fills in again.
const PRINT_N = REDUCED ? 160 : 420, PRINT_LIFE = 45;
const soleTex = canvasTex(64, 128, (g) => {
  g.fillStyle = '#fff'; g.filter = 'blur(2.5px)';                                           // a boot sole: wide toe, narrow waist, round heel
  g.beginPath(); g.moveTo(32, 6); g.bezierCurveTo(58, 6, 58, 56, 50, 70); g.bezierCurveTo(46, 80, 48, 90, 46, 108);
  g.bezierCurveTo(44, 124, 20, 124, 18, 108); g.bezierCurveTo(16, 90, 18, 80, 14, 70); g.bezierCurveTo(6, 56, 6, 6, 32, 6); g.fill();
  g.filter = 'none'; g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.3)';
  for (let y = 18; y < 116; y += 11) g.fillRect(10, y, 44, 3);                              // tread lines
});
const printM = new THREE.MeshStandardMaterial({ color: '#a3b6cc', map: soleTex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide });
printM.userData.snow = true; printM.userData.melts = false;                               // (they fade in updatePrints)
printM.onBeforeCompile = (sh) => {        // each print has its own opacity, so old ones fade on their own
  sh.vertexShader = 'attribute float aAlpha;\nvarying float vAlpha;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vAlpha = aAlpha;');
  sh.fragmentShader = 'varying float vAlpha;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.a *= vAlpha;');
};
const prints = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.14, 0.28).rotateX(-Math.PI / 2).rotateY(Math.PI), printM, PRINT_N);
const printAlpha = new THREE.InstancedBufferAttribute(new Float32Array(PRINT_N), 1); printAlpha.setUsage(THREE.DynamicDrawUsage);
prints.geometry.setAttribute('aAlpha', printAlpha);
prints.instanceMatrix.setUsage(THREE.DynamicDrawUsage); prints.frustumCulled = false; prints.receiveShadow = true; prints.castShadow = false; prints.renderOrder = -0.5;
scene.add(prints);
const printBorn = new Float32Array(PRINT_N).fill(-1e9);
let printIdx = 0;
{ const m4 = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < PRINT_N; i++) prints.setMatrixAt(i, m4); }
const _pq = new THREE.Quaternion(), _pm = new THREE.Matrix4(), _ps = V();
function stampFoot(c, t) {
  const p = c.root.position, side = c.stepN % 2 ? 1 : -1, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
  const x = p.x + cy * 0.1 * side + sy * 0.06, z = p.z - sy * 0.1 * side + cy * 0.06;
  const i = printIdx = (printIdx + 1) % PRINT_N;
  _pq.setFromAxisAngle(UP, c.yaw + (Math.random() - 0.5) * 0.12);
  prints.setMatrixAt(i, _pm.compose(_ps.set(x, PLAZA.onPlaza(x, z) ? 0.022 : 0.006, z), _pq, V(side, 1, 1)));
  prints.instanceMatrix.needsUpdate = true; printBorn[i] = t;
}
// snow angels: the print stays for a while, and fresh snow fills it again
const angelTex = canvasTex(256, 256, (g) => {
  g.filter = 'blur(3px)'; g.fillStyle = '#fff'; const e = (x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); }; e(128, 62, 30, 30); e(128, 132, 27, 50);
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 16, 92); g.quadraticCurveTo(128 + s * 60, 40, 128 + s * 96, 58); g.quadraticCurveTo(128 + s * 112, 110, 128 + s * 78, 138); g.quadraticCurveTo(128 + s * 50, 140, 128 + s * 20, 122); g.fill(); g.beginPath(); g.moveTo(128, 150); g.lineTo(128 + s * 18, 160); g.lineTo(128 + s * 58, 226); g.quadraticCurveTo(128 + s * 30, 240, 128 + s * 5, 234); g.fill(); }
});
const angels = Array.from({ length: 6 }, () => { const o = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), new THREE.MeshStandardMaterial({ color: '#8ea6c4', map: angelTex, transparent: true, opacity: 0, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 })); o.material.userData.snow = true; o.material.userData.melts = false; o.visible = false; o.renderOrder = -0.45; o.receiveShadow = true; o.raycast = () => {}; scene.add(o); return o; });
function updatePrints(t, dt = 0) {
  const left = clamp(1 - looks.thawed() * 5, 0, 1);            // when the snow melts they are the first to go
  for (const o of angels) if (o.visible) { o.userData.t -= dt; o.material.opacity = 0.62 * left * Math.min(1, (75 - o.userData.t) * 3) * clamp(o.userData.t / 15, 0, 1); if (o.userData.t <= 0) o.visible = false; }
  for (const c of chars) {                // a new print each time a foot comes down (the walk cycle crosses half a stride)
    const n = Math.floor(c.phase / Math.PI);
    if (c.stepN === undefined) c.stepN = n;
    if (n !== c.stepN) { c.stepN = n; if (c.layer === 0 && c.root.position.y < 0.08 && c.v > 0.35 && c.mode !== 'sit') stampFoot(c, t); }
  }
  for (let i = 0; i < PRINT_N; i++) {
    const age = t - printBorn[i];
    printAlpha.array[i] = age > PRINT_LIFE ? 0 : 0.5 * left * Math.min(1, age * 4) * Math.min(1, (PRINT_LIFE - age) / 12);
  }
  printAlpha.needsUpdate = true;
}

// ───────────────────────── chimney smoke ─────────────────────────
// Soft puffs rise from the flue pots, drift with a light breeze, grow and fade. They take the colour of the snow
// (blue in moonlight, peach at sunset), so they always sit in the same light as the house.
const puffTex = canvasTex(128, 128, (g) => {
  let s = 5; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 9; i++) {
    const x = 40 + r() * 48, y = 40 + r() * 48, R = 22 + r() * 22, gr = g.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(0.55, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
});
const SMOKE_N = 48, smokePuffs = [];
for (let i = 0; i < SMOKE_N; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 }));
  s.visible = false; s.renderOrder = 4; scene.add(s);
  smokePuffs.push({ s, v: V(), life: 0, max: 1, size: 1, grow: 1, spin: 0, tint: null, op: 1 });
}
let smokeIdx = 0, smokeIn = 0;
const smokeCol = new THREE.Color();
// one puff: pos, velocity, life (s), start size, growth; tint = a fixed colour (else it follows the light)
function puff(pos, vel, life, size, grow, tint = null, op = 1, breeze = 1) {
  const q = smokePuffs[smokeIdx = (smokeIdx + 1) % SMOKE_N];
  q.s.position.copy(pos); q.v.copy(vel); q.life = q.max = life; q.size = size; q.grow = grow; q.spin = (Math.random() - 0.5) * 0.6; q.tint = tint; q.op = op; q.breeze = breeze;
  q.s.material.rotation = Math.random() * 6.28; q.s.visible = true;
}
function updateSmoke(dt) {
  if ((smokeIn -= dt) <= 0) {
    smokeIn = 0.32 + Math.random() * 0.2;
    const pot = Math.random() < 0.5 ? -0.15 : 0.15;
    puff(V(CHIMNEY.x + pot, CHIMNEY.y, CHIMNEY.z), V((Math.random() - 0.5) * 0.06, 0.55 + Math.random() * 0.2, (Math.random() - 0.5) * 0.06), 7.5, 0.45, 1.7);
  }
  smokeCol.copy(snowTint).lerp(WHITE, 0.2).multiplyScalar(0.9);
  for (const q of smokePuffs) {
    if (q.life <= 0) continue;
    q.life -= dt; if (q.life <= 0) { q.s.visible = false; continue; }
    const k = 1 - q.life / q.max;                                          // 0 → 1 over its life
    q.v.x -= 0.05 * q.breeze * dt; q.v.z -= 0.015 * q.breeze * dt; q.v.y *= 1 - 0.12 * dt;      // the breeze bends it over to the back-left
    q.s.position.addScaledVector(q.v, dt);
    q.s.scale.setScalar(q.size * (1 + k * q.grow * 2.2));
    q.s.material.rotation += q.spin * dt;
    q.s.material.opacity = Math.min(1, k * 6) * (1 - k) * (q.tint ? 0.95 : 0.85) * (q.tint ? 1 : roofFade.op) * q.op;
    q.s.material.color.copy(q.tint || smokeCol);
  }
}

// ───────────────────────── chimney post: every Santa letter flies from the mailbox up the chimney ─────────────────────────
const POST_COLS = ['#ff6f9e', '#ffc93c', '#5fe0a8', '#7fb0ff', '#ffffff'].map(c => new THREE.Color(c));
const letters = [];
function makeLetter() {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const paper = mat('#fbf6ec', { roughness: 0.6 });
  box(0.3, 0.012, 0.2, paper, 0, 0, 0, g);
  const flap = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([V(-0.15, 0.007, -0.1), V(0.15, 0.007, -0.1), V(0, 0.007, 0.02)]), mat('#efe3cc', { roughness: 0.7, side: THREE.DoubleSide }));
  flap.geometry.computeVertexNormals(); g.add(flap);
  const seal = cyl(0.03, 0.03, 0.01, mat('#c8373b', { roughness: 0.4 }), 0, 0.012, 0.0, g, 14);
  const l = { g, t: -1, seal, trailIn: 0 }; letters.push(l); return l;
}
const _pa = V(), _pb = V(), _pc = V();
function postLetter() {
  const l = letters.find(x => x.t < 0) || (letters.length < 4 ? makeLetter() : null); if (!l) return;
  l.t = 0; l.g.visible = true; l.g.scale.setScalar(1.7); l.spin = (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random());
  l.from = V(MAILBOX.x, 1.2, MAILBOX.z); l.to = V(CHIMNEY.x, CHIMNEY.y + 0.15, CHIMNEY.z);
  l.mid = l.from.clone().lerp(l.to, 0.5); l.mid.y = CHIMNEY.y + 0.8; l.mid.x += 2.2;
  if (!muted) { const a = ac(), t = a.currentTime; for (let i = 0; i < 6; i++) tone(700 + i * 160, t + i * 0.05, 0.25, 'sine', 0.025); }
}
function updateLetters(dt) {
  for (const l of letters) {
    if (l.t < 0) continue;
    l.t += dt / 2.8; const k = Math.min(1, l.t), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    _pa.copy(l.from).lerp(l.mid, e); _pb.copy(l.mid).lerp(l.to, e); _pc.copy(_pa).lerp(_pb, e);       // a quadratic arc over the house
    l.g.position.copy(_pc);
    l.g.rotation.set(Math.sin(l.t * 9) * 0.35, l.t * l.spin * 3, Math.cos(l.t * 7) * 0.3);
    if (k > 0.85) l.g.scale.setScalar(1.7 * Math.max(0.05, (1 - k) / 0.15));
    if ((l.trailIn -= dt) <= 0) { l.trailIn = 0.05; floater(sparkleTex, _pc.clone(), V((Math.random() - 0.5) * 0.3, -0.1, (Math.random() - 0.5) * 0.3), 0.9, 0.22, POST_COLS[Math.random() * 4 | 0]); }
    if (k >= 1) {                                                         // into the chimney: a puff of coloured smoke and sparkles
      l.t = -1; l.g.visible = false;
      for (let i = 0; i < 9; i++) puff(V(CHIMNEY.x + (Math.random() - 0.5) * 0.3, CHIMNEY.y + 0.1, CHIMNEY.z + (Math.random() - 0.5) * 0.3),
        V((Math.random() - 0.5) * 0.6, 0.8 + Math.random() * 0.6, (Math.random() - 0.5) * 0.6), 3.2 + Math.random(), 0.5, 1.5, POST_COLS[i % 4]);
      burst(V(CHIMNEY.x, CHIMNEY.y + 0.3, CHIMNEY.z), 50, 2.0, 0, ROOF + 0.3);
      if (!muted) { const a = ac(), t = a.currentTime; [1047, 1319, 1568].forEach((f, i) => tone(f, t + i * 0.08, 0.5, 'triangle', 0.04)); }
    }
  }
}

// ───────────────────────── northern lights (only on reveal night) ─────────────────────────
// Three tall glowing curtains on a wide arc behind the house. They are real 3D ribbons, so the house hides them
// where it stands in front, and they glow over the far snow at the horizon. Additive, and they add to the alpha too,
// so over the see-through sky they brighten the CSS night sky instead of blacking it out.
const auroraM = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uOp: { value: 0 }, uHue: { value: 0 } },
  vertexShader: `
    uniform float uTime; varying vec2 vUv; varying float vShift;
    void main() {
      vUv = uv; vec3 p = position;
      float w = sin(uv.x * 19.0 + uTime * 0.23) * 0.9 + sin(uv.x * 7.0 - uTime * 0.17) * 1.4;   // slow folds in the curtain
      p.x += w * 0.7; p.z += w * 0.7; vShift = w;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: `
    uniform float uTime, uOp, uHue; varying vec2 vUv; varying float vShift;
    void main() {
      float u = vUv.x, v = vUv.y;
      float rays = 0.55 + 0.45 * sin(u * 210.0 + sin(u * 31.0 + uTime * 0.6) * 4.0 + vShift);   // fine vertical rays
      rays *= 0.55 + 0.45 * sin(u * 43.0 - uTime * 0.45);
      float base = smoothstep(0.0, 0.07, v) * (1.0 - smoothstep(0.1, 1.0, v));                // bright lower edge, fading up
      float ends = smoothstep(0.0, 0.18, u) * (1.0 - smoothstep(0.82, 1.0, u));
      float pulse = 0.75 + 0.25 * sin(uTime * 0.5 + u * 6.0);
      vec3 green = vec3(0.22, 1.0, 0.58), teal = vec3(0.2, 0.85, 1.0), violet = vec3(0.62, 0.36, 1.0);
      vec3 col = mix(mix(green, teal, uHue), violet, smoothstep(0.25, 0.95, v));
      float k = rays * base * ends * pulse * uOp;
      gl_FragColor = vec4(col * k, max(col.r, max(col.g, col.b)) * k * 0.9);
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
});
const auroraG = new THREE.Group(); auroraG.visible = false; scene.add(auroraG);
function auroraRibbon(R, a0, a1, y0, H, hue, op) {
  const N = 90, M = 6, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, a = lerp(a0, a1, u), x = -2 + Math.cos(a) * R, z = -2 + Math.sin(a) * R;
    const yb = y0 + Math.sin(u * 9 + hue * 4) * 1.2 + Math.sin(u * 23) * 0.4;                  // a wavy bottom edge
    for (let j = 0; j <= M; j++) { const v = j / M; pos.push(x, yb + v * H, z); uv.push(u, v); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = auroraM.clone(); m.uniforms = THREE.UniformsUtils.clone(auroraM.uniforms); m.uniforms.uHue.value = hue; m.userData.op = op;
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -0.8; auroraG.add(mesh);
}
auroraRibbon(17, Math.PI * 0.78, Math.PI * 1.72, 0.5, 13, 0.0, 1.0);
auroraRibbon(22, Math.PI * 0.86, Math.PI * 1.62, 3.0, 11, 0.6, 0.7);
auroraRibbon(14, Math.PI * 1.0, Math.PI * 1.5, 5.5, 8, 0.3, 0.45);
const AURORA_GLOW = new THREE.Color('#6dffc0');
let auroraK = 0;
function updateAurora(dt, t) {
  const dark = Math.max(0, (night - DAY_LOOK) / (NIGHT_LOOK - DAY_LOOK));
  auroraK = lerp(auroraK, revealNight ? dark : 0, Math.min(1, dt * 0.5));
  auroraG.visible = auroraK > 0.01;
  if (!auroraG.visible) return;
  for (const m of auroraG.children) { m.material.uniforms.uTime.value = t; m.material.uniforms.uOp.value = auroraK * m.material.userData.op; }
  hemi.color.lerp(AURORA_GLOW, auroraK * (0.22 + 0.06 * Math.sin(t * 0.5)));         // the whole garden picks up a faint green glow
}

// ───────────────────────── Santa's sleigh (flies over when names are drawn) ─────────────────────────
const sleighG = new THREE.Group(); sleighG.visible = false; scene.add(sleighG);
const deer = []; let santaArm = null;
{
  const red = mat('#c43a3a', { roughness: 0.4 }), gold = mat('#f2b544', { roughness: 0.3, metalness: 0.4 }), brown = mat('#8a5a3c', { roughness: 0.8 }), dark = mat('#4a2e1e');
  const sl = new THREE.Group(); sleighG.add(sl);
  rbox(1.0, 0.38, 0.6, 0.12, red, 0, 0.42, 0, sl); rbox(0.3, 0.5, 0.62, 0.12, red, -0.42, 0.62, 0, sl);
  for (const z of [-0.26, 0.26]) { rod(V(-0.55, 0.12, z), V(0.55, 0.12, z), 0.025, gold, sl); rod(V(0.55, 0.12, z), V(0.68, 0.3, z), 0.025, gold, sl); rod(V(-0.3, 0.12, z), V(-0.3, 0.26, z), 0.02, gold, sl); rod(V(0.3, 0.12, z), V(0.3, 0.26, z), 0.02, gold, sl); }
  const sack = sph(0.28, mat('#2f8a4e', { roughness: 0.9 }), -0.27, 0.84, 0, sl, 16); sack.scale.set(1, 1.1, 0.9);
  // Santa himself at the reins, with one arm up to wave
  const skin = mat('#f3c6a2', { roughness: 0.6 }), white = mat('#fbfaf6', { roughness: 0.9 }), S = new THREE.Group(); S.position.set(0.2, 0.62, 0); sl.add(S);
  sph(0.27, red, 0, 0.12, 0, S, 18).scale.set(0.95, 1.1, 1); cyl(0.262, 0.262, 0.06, dark, 0, 0.1, 0, S, 20); box(0.03, 0.08, 0.1, gold, 0.26, 0.1, 0, S);
  sph(0.17, skin, 0.03, 0.52, 0, S, 18); sph(0.16, white, 0.08, 0.43, 0, S, 14).scale.set(0.9, 1.05, 1.05); sph(0.035, mat('#e58f7d'), 0.21, 0.54, 0, S, 10);
  for (const z of [-0.065, 0.065]) sph(0.02, dark, 0.185, 0.585, z, S, 8);
  cyl(0.175, 0.175, 0.06, white, 0.02, 0.64, 0, S, 18); const hat = add(new THREE.Mesh(new THREE.ConeGeometry(0.155, 0.32, 16), red), S); hat.position.set(-0.03, 0.8, 0); hat.rotation.z = 0.3; sph(0.05, white, -0.09, 0.97, 0, S, 10);
  rod(V(0.05, 0.26, -0.2), V(0.36, 0.2, -0.1), 0.065, red, S); sph(0.07, white, 0.39, 0.2, -0.09, S, 10);
  santaArm = new THREE.Group(); santaArm.position.set(0.02, 0.27, 0.21); S.add(santaArm); rod(V(0, 0, 0), V(0.05, 0.36, 0.1), 0.065, red, santaArm); sph(0.075, white, 0.055, 0.41, 0.11, santaArm, 10);
  for (let i = 0; i < 2; i++) {
    const d = new THREE.Group(); d.position.set(1.4 + i * 0.9, 0.35, 0); sleighG.add(d);
    const b = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.42, 6, 12), brown), d); b.rotation.z = Math.PI / 2;
    const hd = sph(0.14, brown, 0.38, 0.24, 0, d, 14); hd.scale.set(1.3, 1, 0.9);
    sph(0.05, mat('#e0262b', { emissive: '#ff2a2a', emissiveIntensity: 0.6 }), 0.56, 0.22, 0, d, 10);
    for (const z of [-1, 1]) { rod(V(0.34, 0.34, 0.06 * z), V(0.28, 0.6, 0.18 * z), 0.018, dark, d); rod(V(0.3, 0.52, 0.14 * z), V(0.42, 0.62, 0.2 * z), 0.014, dark, d); }
    const legs = []; for (const [x, z] of [[-0.18, -0.08], [-0.18, 0.08], [0.18, -0.08], [0.18, 0.08]]) { const l = new THREE.Group(); l.position.set(x, -0.08, z); d.add(l); add(new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.22, 4, 8), brown), l).position.y = -0.14; legs.push(l); }
    deer.push({ d, legs });
    rod(V(0.6, 0.45, 0), V(1.25 + i * 0.9, 0.45, 0), 0.01, gold, sleighG);
  }
}
let sleigh = null;
const SLEIGH_TIME = 5.2;
// It flies right across the picture, from left to right, above the point the camera looks at; `zoom` is how far the camera will be zoomed.
function flySleigh(focus, zoom, done) {
  const out = camera.position.clone().sub(controls.target).normalize(), side = V(out.z, 0, -out.x).normalize(), up = out.clone().cross(side), big = innerWidth < 640 ? 2 : 2.3;
  const wide = (camera.right - camera.left) / zoom / 2 + 2.6 * big, high = (camera.top - camera.bottom) / zoom, mid = focus.clone().addScaledVector(out, 14).addScaledVector(up, high * 0.13);   // nearer the camera, so no roof or tree hides it
  sleigh = { t: 0, done, trail: 0, a: mid.clone().addScaledVector(side, -wide), b: mid.clone().addScaledVector(side, wide) };
  sleighG.scale.setScalar(big); sleighG.visible = true; sleighBells();
}
function updateSleigh(dt) {
  if (!sleigh) return;
  sleigh.t += dt; const k = sleigh.t / SLEIGH_TIME;
  const { a, b } = sleigh, p = a.clone().lerp(b, k); santaArm.rotation.x = Math.sin(sleigh.t * 9) * 0.35; p.y += Math.sin(k * Math.PI) * 2 + Math.sin(sleigh.t * 5) * 0.12;
  sleighG.position.copy(p); sleighG.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x); sleighG.rotation.z = Math.cos(k * Math.PI) * 0.15;
  deer.forEach((r, i) => r.legs.forEach((l, j) => { l.rotation.z = Math.sin(sleigh.t * 12 + i + j * 1.7) * 0.6; }));
  sleigh.trail -= dt;
  if (sleigh.trail < 0) { sleigh.trail = 0.05; floater(sparkleTex, p.clone().add(V(-0.6, 0.3, 0)), V(0, -0.4, 0), 1.6, 0.35 + Math.random() * 0.2, Math.random() < 0.5 ? '#ffe7a0' : '#ffffff'); }
  if (k >= 1) { sleighG.visible = false; const d = sleigh.done; sleigh = null; d && d(); }
}

// ───────────────────────── sound (tiny synth, no files) ─────────────────────────
let AC = null, muted = localStorage.getItem('ss-muted') === '1';
const ac = () => (AC ||= new (window.AudioContext || window.webkitAudioContext)());
// no fountain noise or music from a game in your pocket: the sound stops with the screen and comes back only if it was on
let hushed = false;
document.addEventListener('visibilitychange', () => { if (!AC) return; if (document.hidden) { if (AC.state === 'running') { hushed = true; AC.suspend(); } } else if (hushed) { hushed = false; AC.resume(); } });
function tone(f, t0, dur, type = 'sine', gain = 0.1) {
  if (muted) return; const a = ac(), o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.05);
}
const chime = () => { if (muted) return; const t = ac().currentTime; [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.07, 0.6, 'triangle', 0.06)); };
const dripSound = () => { if (muted) return; const t = ac().currentTime, f = 950 + Math.random() * 800; tone(f, t, 0.09, 'sine', 0.016); tone(f * 1.5, t + 0.035, 0.08, 'sine', 0.01); };      // a drop of water
const blip = () => { if (muted) return; const t = ac().currentTime; tone(520, t, 0.12, 'sine', 0.05); tone(780, t + 0.06, 0.14, 'sine', 0.04); };
const pop = () => { if (muted) return; const t = ac().currentTime; tone(880, t, 0.08, 'sine', 0.04); };
const tick8 = () => { if (muted || !AC) return; tone(1300, AC.currentTime, 0.03, 'square', 0.012); };
function sleighBells() { if (muted) return; const t = ac().currentTime; for (let i = 0; i < 30; i++) tone(2200 + Math.random() * 900, t + i * 0.12 + Math.random() * 0.05, 0.18, 'triangle', 0.025); }
function jingleBells() {
  if (muted) return; const N = { C: 523, D: 587, E: 659, F: 698, G: 784 };
  const tune = [['E', 1], ['E', 1], ['E', 2], ['E', 1], ['E', 1], ['E', 2], ['E', 1], ['G', 1], ['C', 1.5], ['D', .5], ['E', 4],
    ['F', 1], ['F', 1], ['F', 1.5], ['F', .5], ['F', 1], ['E', 1], ['E', 1], ['E', .5], ['E', .5], ['E', 1], ['D', 1], ['D', 1], ['E', 1], ['D', 2], ['G', 2]];
  let t = ac().currentTime + 0.1; const beat = 0.26;
  for (const [n, d] of tune) { tone(N[n], t, d * beat * 1.3, 'triangle', 0.06); tone(N[n] / 2, t, d * beat * 1.1, 'sine', 0.03); t += d * beat; }
}
const muteBtn = $('#mute');
const syncMute = () => { muteBtn.classList.toggle('off', muted); muteBtn.setAttribute('aria-label', muted ? 'Sound off' : 'Sound on'); };
muteBtn.onclick = () => { muted = !muted; localStorage.setItem('ss-muted', muted ? '1' : '0'); syncMute(); }; syncMute();

// the fountain: a soft rush of water that grows as you walk up to it
let waterG = null;
function updateWaterSound(dt) {
  const P = me(); if (!AC || !P || !started) return;
  if (!waterG) {
    const n = AC.sampleRate * 2, buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = AC.createBufferSource(), f = AC.createBiquadFilter(); waterG = AC.createGain(); waterG.gain.value = 0;
    s.buffer = buf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.4; s.connect(f).connect(waterG).connect(AC.destination); s.start();
  }
  const p = P.root.position, d = Math.hypot(p.x + 1, p.z - 16), k = TOWER.at ? 0 : clamp(1 - (d - 2.5) / 9, 0, 1) * (PLAZA.inHall(p.x, p.z) ? 0.35 : 1);
  waterG.gain.value = lerp(waterG.gain.value, muted ? 0 : k * k * 0.035, Math.min(1, dt * 3));
}

// ───────────────────────── the gramophone: quiet carols, in step for everyone ─────────────────────────
// Songs are tiny strings "note:beats"; R is a rest. Each one loops until someone presses the gramophone again.
const NOTE_HZ = (n) => { const m = /^([A-G])(#|b)?(\d)$/.exec(n); const i = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); return 440 * Math.pow(2, (i - 9) / 12 + (+m[3] - 4)); };
const carol = (name, beat, src) => ({ name, beat, notes: src.trim().split(/\s+/).map(x => { const [n, d] = x.split(':'); return [n === 'R' ? 0 : NOTE_HZ(n), +d]; }) });
const CAROLS = [null,
  carol('Jingle Bells', 0.26, `E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2
    E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4 R:3`),      // 1-4 are for Christmas, the ones after them are for a games house (the server knows how many there are: SONGS)
  carol('We Wish You a Merry Christmas', 0.3, `D5:1 G5:1 G5:.5 A5:.5 G5:.5 F#5:.5 E5:1 E5:1 E5:1 A5:1 A5:.5 B5:.5 A5:.5 G5:.5 F#5:1 D5:1 D5:1 B5:1 B5:.5 C6:.5 B5:.5 A5:.5 G5:1 E5:1 D5:.5 D5:.5 E5:1 A5:1 F#5:1 G5:2 R:3`),
  carol('Silent Night', 0.3, `G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3
    A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1.5 G4:.5 E4:1 G4:1.5 F4:.5 D4:1 C4:6 R:3`),
  carol('Deck the Halls', 0.25, `G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2 R:2
    G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2 R:2
    D5:1.5 E5:.5 F5:1 D5:1 E5:1.5 F5:.5 G5:1 D5:1 E5:.5 F#5:.5 G5:1 A5:.5 B5:.5 C6:1 B5:1 A5:1 G5:2
    G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 E5:1 D5:1 C5:2 R:3`),
  carol('Ode to Joy', 0.34, `E5:1 E5:1 F5:1 G5:1 G5:1 F5:1 E5:1 D5:1 C5:1 C5:1 D5:1 E5:1 E5:1.5 D5:.5 D5:2 E5:1 E5:1 F5:1 G5:1 G5:1 F5:1 E5:1 D5:1 C5:1 C5:1 D5:1 E5:1 D5:1.5 C5:.5 C5:2
    D5:1 D5:1 E5:1 C5:1 D5:1 E5:.5 F5:.5 E5:1 C5:1 D5:1 E5:.5 F5:.5 E5:1 D5:1 C5:1 D5:1 G4:2 E5:1 E5:1 F5:1 G5:1 G5:1 F5:1 E5:1 D5:1 C5:1 C5:1 D5:1 E5:1 D5:1.5 C5:.5 C5:2 R:3`),
  carol('Can-can', 0.16, `C5:4 D5:1 F5:1 E5:1 D5:1 G5:2 G5:2 G5:1 A5:1 E5:1 F5:1 D5:2 D5:2 D5:1 F5:1 E5:1 D5:1 C5:1 C6:1 B5:1 A5:1 G5:1 F5:1 E5:1 D5:1
    C5:4 D5:1 F5:1 E5:1 D5:1 G5:2 G5:2 G5:1 A5:1 E5:1 F5:1 D5:2 D5:2 D5:1 F5:1 E5:1 D5:1 C5:1 G5:1 D5:1 E5:1 C5:2 R:6`),
  carol('The Entertainer', 0.16, `D5:1 D#5:1 E5:1 C6:2 E5:1 C6:2 E5:1 C6:5 C6:1 D6:1 D#6:1 E6:1 C6:1 D6:1 E6:2 B5:1 D6:2 C6:5
    D5:1 D#5:1 E5:1 C6:2 E5:1 C6:2 E5:1 C6:6 A5:1 G5:1 F#5:1 A5:1 C6:1 E6:2 D6:1 C6:1 A5:1 D6:5
    D5:1 D#5:1 E5:1 C6:2 E5:1 C6:2 E5:1 C6:5 C6:1 D6:1 D#6:1 E6:1 C6:1 D6:1 E6:2 B5:1 D6:2 C6:5
    C6:1 D6:1 E6:1 C6:1 D6:1 E6:2 C6:1 D6:1 C6:1 E6:1 C6:1 D6:1 E6:2 C6:1 D6:1 C6:1 E6:1 C6:1 D6:1 E6:2 B5:1 D6:2 C6:5 R:6`),
  carol('William Tell', 0.13, `G4:1 G4:1 G4:2 G4:1 G4:1 G4:2 G4:1 G4:1 C5:2 D5:2 E5:2 G4:1 G4:1 G4:2 G4:1 G4:1 C5:2 E5:1 E5:1 D5:2 B4:2 G4:2
    G4:1 G4:1 G4:2 G4:1 G4:1 G4:2 G4:1 G4:1 C5:2 D5:2 E5:2 C5:1 E5:1 G5:5 F5:1 E5:1 D5:1 C5:2 E5:2 C5:2 R:8`),
];
const songsHere = () => (isGames() ? [5, 6, 7, 8] : [1, 2, 3, 4]);
const nextSong = () => { const list = [0, ...songsHere()]; return list[(list.indexOf(musicSong) + 1) % list.length]; };
let serverAhead = 0;                                       // how far this phone's clock is behind the server's
let filming = false;                                       // the how-it-works film is on: the house keeps quiet
let musicSong = 0, musicAt = 0, musicBus = null, musicSched = null, musicSpin = 0, musicNoteIn = 0;
function musicBox(f, t0, dur, gain) {                  // a soft music-box note: plucked triangle + a faint bell overtone
  const a = AC, o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain(), g2 = a.createGain(), end = t0 + Math.max(0.5, dur * 1.6);
  o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2.01;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, end);
  g2.gain.setValueAtTime(0.0001, t0); g2.gain.exponentialRampToValueAtTime(gain * 0.3, t0 + 0.008); g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.4);
  o.connect(g).connect(musicBus); o2.connect(g2).connect(musicBus);
  o.start(t0); o2.start(t0); o.stop(end + 0.05); o2.stop(t0 + 0.45);
}
function musicCut() {
  if (musicBus) { const b = musicBus; b.gain.setTargetAtTime(0, AC.currentTime, 0.04); setTimeout(() => { try { b.disconnect(); } catch {} }, 400); }
  musicBus = null; musicSched = null;
}
function setMusic(song, at, who = null) {
  const was = musicSong; musicCut();
  musicSong = CAROLS[song] ? song : 0; musicAt = at || Date.now();
  if (who === null) return;
  const name = CAROLS[musicSong]?.name, c = bySlot.get(who), mine = who === mySlot;
  if (c) { c.reachT = 0.9; say(c, musicSong ? `🎶 ${name}` : (was ? '🤫 Music off' : '…'), 2200, !mine); }
  if (!mine && musicSong) toast(`🎶 ${S.members.get(who)?.name || 'Someone'} put on “${name}” on the gramophone`, () => visit('gramophone'), 3500);
}
function updateMusic(dt) {
  const song = CAROLS[musicSong];
  musicSpin = lerp(musicSpin, song ? 1 : 0, Math.min(1, dt * (song ? 1.5 : 0.8)));
  platter.rotation.y -= musicSpin * dt * 3.5;
  if (!song) return;
  if ((musicNoteIn -= dt) <= 0 && gramoG.visible && !TOWER.at) {                          // little notes drift out of the horn
    musicNoteIn = 0.45 + Math.random() * 0.4;
    const p = gramoG.localToWorld(gramoG.userData.mouth.clone());
    floater(Math.random() < 0.5 ? noteTex : noteTex2, p, V(-0.25 - Math.random() * 0.2, 0.45 + Math.random() * 0.25, (Math.random() - 0.5) * 0.3), 2.6, 0.17 + Math.random() * 0.06, ['#d94141', '#2f8a4e', '#d6a64a'][Math.random() * 3 | 0]);
  }
  if (muted || !AC || AC.state !== 'running') { if (musicBus) musicCut(); return; }
  if (!musicBus) { musicBus = AC.createGain(); musicBus.gain.value = 0; musicBus.connect(AC.destination); }
  // quieter the further away you are (and through the floor if you're upstairs)
  const P = me(); let vol = 0.35;
  if (P) { const d = P.root.position.distanceTo(GRAMO); vol = games.quiet() || filming ? 0 : P.layer > 1 ? 0.1 : clamp(1 - (d - 2) / 11, 0.1, 1) * (P.layer ? 0.55 : 1); if (performance.now() - pianoAt < 5000) vol *= 0.1; }
  musicBus.gain.setTargetAtTime(vol, AC.currentTime, 0.25);
  const N = song.notes, loop = N.reduce((a, n) => a + n[1], 0) * song.beat;
  if (!musicSched) {                                                          // join the song where everyone else is
    const e = (((Date.now() - musicAt) / 1000) % loop + loop) % loop; let acc = 0, i = 0;
    while (acc + N[i][1] * song.beat <= e) { acc += N[i][1] * song.beat; i++; }
    musicSched = { i: (i + 1) % N.length, t: AC.currentTime + (acc + N[i][1] * song.beat - e) };
  }
  while (musicSched.t < AC.currentTime + 0.3) {
    const [f, d] = N[musicSched.i], len = d * song.beat;
    if (f) { musicBox(f, musicSched.t, len, 0.07); if (d >= 1) musicBox(f / 2, musicSched.t, len, 0.025); }
    musicSched.t += len; musicSched.i = (musicSched.i + 1) % N.length;
  }
}
addEventListener('pointerdown', () => { if (musicSong && !muted) ac().resume?.(); });

// ───────────────────────── camera ─────────────────────────
let zoomTween = null, camFocus = null;
function zoomTo(z, dur = 1.2) { zoomTween = { z0: camera.zoom, z1: z, t: 0, dur }; }
let skyZoom = 1; const rpgZoom = () => (innerWidth < 640 ? 2.6 : 1.6) * (TOWER.at === 8 ? skyZoom : 1);      // skyZoom: a wider picture for the fireworks on the roof (newyear.js)
const _fwd = V(), _right = V();
function homeZoom() {                                       // the zoom that belongs to what is on the screen now
  const phone = innerWidth < 640;
  if (creating) return phone ? 7.5 : innerHeight < 500 ? 6.5 : 5.2;
  if (camFocus?.corner) return phone ? 3.1 : innerHeight < 500 ? 2.6 : 2.7;
  return rpgZoom() * (loungeUI.playing() ? 1.4 : games.isOpen() && atTable() ? (phone ? 1.15 : 1.7) : 1);
}
const ownCamera = () => !!show || (camFocus && !camFocus.corner && !creating);     // a show or the sleigh is steering
// a pinch or the wheel is only a closer look: the usual zoom comes back when you walk off, or open or close something
let walked = false, panels = '';
function keepZoom(P) {
  const walks = !!P && (P.manual || P.path.length > 0), now = [ui.modalOpen(), ui.drawerOpen(), games.isOpen(), lift.isOpen(), loungeUI.isOpen(), dialogOpen()].join();
  if (((walks && !walked) || now !== panels) && started && !zoomTween && !ownCamera() && Math.abs(camera.zoom - homeZoom()) > 0.02) zoomTo(homeZoom(), 0.7);
  walked = walks; panels = now;
}
function turned() {                                         // turning the phone changes what the usual zoom is
  if (!started || ownCamera()) return;
  if (camFocus?.corner) lookAtCorner(true); else if (Math.abs(camera.zoom - homeZoom()) > 0.02 || zoomTween) zoomTo(homeZoom(), 0.5);
}
// Never stuck: if the reason for waiting is gone (the walk was cut off, a card was swept away), hand the controls back
let idleBusy = 0;
function notStuck(dt) {
  if (show?.back && !dialogOpen()) show.back();              // the reveal's last card went away without its button
  if (camFocus?.corner && loungeUI.at() !== 'corner' && !show) { camFocus = null; zoomTo(homeZoom(), 0.7); }
  const P = me(), going = !!show || lift.riding() || !!(P && (P.path.length || P.onArrive)) || !!(camFocus && !camFocus.corner) || ui.modalOpen();
  idleBusy = busy && !going ? idleBusy + dt : 0;
  if (idleBusy > 1) { idleBusy = 0; busy = false; zoomTo(homeZoom()); }
}

// ───────────────────────── dialogue card ─────────────────────────
const ui0 = {
  card: $('#card'), kicker: $('#cardKicker'), title: $('#cardTitle'), text: $('#cardText'), sign: $('#cardSign'), btn: $('#cardBtn'), btn2: $('#cardBtn2'),
  hint: $('#hint'), hud: $('#hud'), prompt: $('#prompt'), promptKey: $('#promptKey'), promptLabel: $('#promptLabel'),
  stick: $('#stick'), knob: $('#knob'), floor: $('#floorTag'),
};
let cardClose = null, cardAlt = null, typing = null, cardFull = '';
const dialogOpen = () => !ui0.card.classList.contains('hidden');
function showCard({ kicker = '', title = '', text = '', sign = '', button = 'Continue', alt = '', letter = false }, onClose, onAlt) {
  ui0.kicker.textContent = fill(kicker); ui0.title.textContent = fill(title);
  ui0.sign.hidden = !sign; ui0.sign.textContent = fill(sign);
  ui0.btn.textContent = fill(button); ui0.card.classList.toggle('letter', letter);
  ui0.btn2.hidden = !alt; ui0.btn2.textContent = alt; cardAlt = onAlt || null;
  cardFull = fill(text); clearInterval(typing); typing = null;
  if (REDUCED) ui0.text.textContent = cardFull;
  else {
    let i = 0; ui0.text.textContent = '';
    typing = setInterval(() => { i += 2; ui0.text.textContent = cardFull.slice(0, i); if (i % 6 === 0) tick8(); if (i >= cardFull.length) { clearInterval(typing); typing = null; } }, 18);
  }
  cardClose = onClose; ui0.card.classList.remove('hidden'); ui0.stick.classList.add('hidden'); ui0.prompt.classList.add('hidden');
  setTimeout(() => ui0.btn.focus({ preventScroll: true }), 50);
}
function hideCard() { ui0.card.classList.add('hidden'); ui0.btn.blur(); if (TOUCH && started) ui0.stick.classList.remove('hidden'); }
function advanceCard() {
  if (!dialogOpen()) return false;
  if (typing) { clearInterval(typing); typing = null; ui0.text.textContent = cardFull; return true; }
  hideCard(); const f = cardClose; cardClose = null; f && f(); return true;
}
ui0.btn.onclick = advanceCard;
ui0.btn2.onclick = () => { if (typing) { clearInterval(typing); typing = null; } hideCard(); const f = cardAlt; cardAlt = null; cardClose = null; f && f(); };

const toastEl = $('#toast'); let toastTimer = 0;
function toast(text, onClick, ms) {
  toastEl.textContent = text; toastEl.classList.remove('hidden'); toastEl.classList.toggle('link', !!onClick);
  toastEl.onclick = () => { toastEl.classList.add('hidden'); onClick && onClick(); };
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.add('hidden'), ms || (onClick ? 7000 : 4000));
}
const caption = $('#caption'); let captionTimer = 0;
function showCaption(html, ms = 2600) { caption.innerHTML = html; caption.classList.remove('hidden'); clearTimeout(captionTimer); captionTimer = setTimeout(() => caption.classList.add('hidden'), ms); }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ───────────────────────── people: characters for every member ─────────────────────────
const SPAWN = [[-1.5, 5.6], [-0.5, 5.9], [-1.5, 6.7], [-0.5, 7.0], [0.9, 7.0], [1.9, 6.9], [2.9, 7.1], [3.9, 6.9], [-1.4, 7.9], [-0.5, 8.3]];
function lookOf(m) { return m.cfg || { ...C.presets[m.slot % C.presets.length], preset: undefined }; }
// Little portraits for the game screens: everybody is photographed once, from their own 3D character, in a corner of the screen just
// before the next frame is drawn over it.
const faces = { shots: new Map(), pics: new Map(), wait: new Map(), scene: null, cam: null };
function faceOf(slot, small = false) {
  const m = S.members.get(slot), look = m && lookOf(m), e = document.createElement('i'); e.className = 'face' + (small ? ' s' : ''); e.dataset.slot = slot; e.style.setProperty('--c', look?.shirt || '#c9c2b8'); if (!look) return e;
  const key = JSON.stringify(look), shot = faces.shots.get(key); if (shot) e.style.backgroundImage = shot; else { if (!faces.wait.has(key)) faces.wait.set(key, { look, list: [] }); faces.wait.get(key).list.push(e); } return e;
}
// the pictures in the character maker: the look you are making, once in every style (not remembered: they change with every choice)
function styleFace(look, e) { faces.wait.set('style ' + look.style, { look, list: [e], once: true }); }
function takePortrait() {
  const [key, job] = faces.wait.entries().next().value || []; if (!job) return; faces.wait.delete(key);
  if (!faces.scene) { faces.scene = new THREE.Scene(); faces.scene.environment = scene.environment; const l = new THREE.DirectionalLight('#fff4e4', 2.2); l.position.set(2, 3, 4); faces.scene.add(new THREE.HemisphereLight('#ffffff', '#d9cbb8', 0.9), l); faces.cam = new THREE.PerspectiveCamera(22, 1, 0.1, 12); }
  const c = makeChar(job.look, 0); c.bubble.remove(); bakeChar(c); faces.scene.add(c.root); c.root.rotation.y = 0.42;
  const px = 120, s = px / renderer.getPixelRatio(), cv = document.createElement('canvas'), tall = ['bunny', 'elf', 'reindeer'].includes(job.look.costume) ? 0.16 : 0.02; cv.width = cv.height = px;
  faces.cam.position.set(0, c.headY + 0.13 + tall, (3.3 + tall * 3) * (c.style === 'anime' || c.style === 'paper' ? 0.88 : 1)); faces.cam.lookAt(0, c.headY + 0.03 + tall, 0); renderer.setViewport(0, 0, s, s); renderer.setScissor(0, 0, s, s); renderer.setScissorTest(true); renderer.setRenderTarget(null); renderer.clear(); renderer.render(faces.scene, faces.cam);
  cv.getContext('2d').drawImage(renderer.domElement, 0, renderer.domElement.height - px, px, px, 0, 0, px, px); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); c.root.removeFromParent(); dispose(c.root);
  const url = `url(${cv.toDataURL()})`; if (!job.once) { faces.shots.set(key, url); faces.pics.set(key, cv); } for (const e of job.list) e.style.backgroundImage = url;
}
// the same portrait as a picture that can be painted on something (null while it is still being taken)
function picOf(slot) { const m = S.members.get(slot); if (!m) return null; const p = faces.pics.get(JSON.stringify(lookOf(m))); if (!p) faceOf(slot); return p || null; }
function dropChar(slot) {
  const c = bySlot.get(slot); if (!c) return;
  c.root.removeFromParent();
  c.root.traverse(o => {
    if (!o.isMesh) return;
    const i = pickables.indexOf(o); if (i >= 0) pickables.splice(i, 1);
  });
  dispose(c.root); c.bubble.remove(); c.tag.remove();
  chars.splice(chars.indexOf(c), 1); bySlot.delete(slot);
}
function placeChar(m) {
  const old = bySlot.get(m.slot), cfg = lookOf(m);
  let at = null;
  if (old) {
    if (old.cfgKey === JSON.stringify(cfg)) { old.member = m; refreshHat(old); return old; }
    at = { x: old.root.position.x, y: old.root.position.y, z: old.root.position.z, L: old.layer, yaw: old.yaw, seat: old.mode === 'sit' ? old.seat : null };
    dropChar(m.slot);
  }
  const c = makeChar(cfg, m.slot);
  c.cfgKey = JSON.stringify(cfg); c.member = m;
  c.tag = document.createElement('div'); c.tag.className = 'nametag'; c.tag.style.setProperty('--dot', cfg.shirt); bubbleLayer.appendChild(c.tag);
  c.root.traverse(o => { if (o.isMesh) { pickables.push(o); if (LOWEND && m.slot !== mySlot) o.castShadow = false; } });
  const p = at || m.pos;
  if (p) { c.root.position.set(p.x, p.y || 0, p.z); c.layer = p.L || 0; c.yaw = c.goalYaw = p.yaw || 0; if (at && at.seat) sit(c, at.seat); else settle(c); }
  else { const [x, z] = SPAWN[m.slot % SPAWN.length]; c.root.position.set(x, 0, z); c.yaw = c.goalYaw = Math.PI * 0.8; settle(c); }
  chars.push(c); bySlot.set(m.slot, c);
  refreshHat(c);
  return c;
}
// Everybody is in one of the worlds (the house, or a floor of the tower). You only see the people who are in yours.
function showChar(c) { const here = floorOf(c.layer) === TOWER.at; if (here && c.root.parent !== sceneNow()) sceneNow().add(c.root); c.root.visible = here; return here; }
// the champion of the last Game night walks around with a crown (only in a games house)
function crownOf(c) {
  const g = new THREE.Group(), r = (c.hat.userData.r || 0.2) * 0.86, gold = mat('#f0b93a', { roughness: 0.25, metalness: 0.6, side: THREE.DoubleSide }), gem = [mat('#d3473f', { roughness: 0.2 }), mat('#2f7f9e', { roughness: 0.2 })];
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.06, r, r * 0.5, 28, 1, true), gold); ring.position.y = r * 0.25; ring.castShadow = true; g.add(ring);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, x = Math.sin(a) * r * 1.03, z = Math.cos(a) * r * 1.03, p = new THREE.Mesh(new THREE.ConeGeometry(r * 0.24, r * 0.62, 4), gold); p.position.set(x, r * 0.72, z); p.rotation.y = a + Math.PI / 4; p.castShadow = true; g.add(p); sph(r * 0.1, gold, x, r * 1.06, z, g, 8); sph(r * 0.11, gem[i % 2], x * 1.03, r * 0.26, z * 1.03, g, 8); }
  g.position.copy(c.hat.position); g.position.y += r * 0.1; g.rotation.set(-0.1, 0, -0.08); g.visible = false; c.head.add(g); return g;
}
function refreshCrown(c) {
  const want = isGames() && gameNight.best().includes(c.slot); if (!want && !c.crown) return;
  c.crown ||= crownOf(c); if (want && !c.crown.visible) c.crownPop = 0; c.crown.visible = want;
}
function refreshHat(c) {
  refreshCrown(c);
  const want = !c.noHat && !isGames() && (c.member?.admin || S.room?.phase === 'revealed');
  if (want && !c.hat.visible) { c.hat.visible = true; c.hatPop = 0; c.hat.scale.setScalar(0.001); }
  if (!want) c.hat.visible = false;
}
function syncMembers() {
  for (const slot of [...bySlot.keys()]) if (!S.members.has(slot)) dropChar(slot);
  for (const m of S.members.values()) placeChar(m);
  buildStockings(); ui.renderMembers(); updateHud(); updateCamp();
}
// the corners at the bonfire camp: made again when somebody joins, leaves, changes colour or decorates
let campKey = '';
function updateCamp() {
  const list = [...S.members.values()].map(m => ({ slot: m.slot, name: m.name, color: lookOf(m).shirt, has: Object.fromEntries(SHOP.filter(i => i.kind === 'corner' && m.has?.[i.id]).map(i => [i.id, m.has[i.id]])) })), key = JSON.stringify([list, mySlot]);
  if (key === campKey) return; campKey = key; FIRECAMP.set(list);
  FIRECAMP.plots.forEach((p, i) => {
    const d = spotDefs['corner' + i], own = i === mySlot; d.L = p.on ? 0 : -1; d.seats = own ? null : p.seats; d.action = own ? 'Decorate your corner' : `Sit in ${nameOf(i)}'s corner`;
    if (d.markerSprite) d.markerSprite.visible = own && !poked.has('corner' + i);
  });
}
document.fonts?.load?.('600 40px Fredoka').then(() => { campKey = ''; if (S.members.size) updateCamp(); });      // the names are painted, so once more when the lettering has arrived

// ───────────────────────── game state + interactions ─────────────────────────
let started = false, busy = false, show = null;
let placing = false, creating = false;
const ACTION_DROP = { hint: 'Read the hint', task: 'See the task', note: 'Read the note' };
const rectDist = ([xa, xb, za, zb], x, z) => Math.hypot(Math.max(xa - x, 0, x - xb), Math.max(za - z, 0, z - zb));
let near = null;
function findNear(P = me()) {
  if (!P || !started || busy || dialogOpen() || ui.modalOpen() || games.isOpen() || lift.isOpen() || loungeUI.isOpen() || show || creating) return null;
  const p = P.root.position;
  const px = p.x + Math.sin(P.yaw) * 0.45, pz = p.z + Math.cos(P.yaw) * 0.45;
  let best = null, bd = 0.7;
  for (const id of spotIds) {
    const d = spotDefs[id]; if (d.L !== P.layer || spotOff(id) || (P.mode === 'sit' && (id.startsWith('corner') || d.room && (d.seats || d.up))) || asleep(P)) continue;
    const dd = Math.min(rectDist(d.area, px, pz), rectDist(d.area, p.x, p.z) + 0.15); if (dd < bd) { bd = dd; best = id; }
  }
  for (const d of S.drops.values()) {
    if (d.L !== P.layer) continue;
    const dd = Math.hypot(d.x - p.x, d.z - p.z) - 0.25; if (dd < bd) { bd = dd; best = 'drop:' + d.id; }
  }
  return best;
}
// ── the game tables in the tower
const tableOf = (id) => TOWER.api?.built().flatMap(f => f.tables).find(t => t.id === id) || null;
const floorOfGame = (id) => C.floors.find(f => f.games.includes(id))?.n || 0;
const atTable = () => { const P = me(); return P && P.mode === 'sit' && P.seat?.table || null; };
// chairs fill up from the far side of the table, so nobody sits between the camera and the game
const tableSeat = (seats) => seats.filter(s => !seatTaken(s)).sort((a, b) => (a.seat[0] + a.seat[1]) - (b.seat[0] + b.seat[1]))[0] || null;
// two people sat down on the same chair at the same moment: the one with the higher slot moves over
let shareIn = 1;
function dontShareChairs(dt) {
  if ((shareIn -= dt) > 0) return; shareIn = 0.8;
  const P = me(), list = atTable() ? tableOf(atTable())?.seats : P?.seat && [ROOM.seats, ROOM.pianoSeats].find(l => l.includes(P.seat)); if (!list || show) return; const p = P.root.position;
  if (!chars.some(c => c !== P && c.slot < P.slot && c.mode === 'sit' && c.layer === P.layer && Math.hypot(c.root.position.x - p.x, c.root.position.z - p.z) < 0.2)) return;
  const s = atTable() ? tableSeat(list) : freeSeat(list); if (s) sit(P, s);
}
let heldAt = 0;
function stayInGame() {                                    // walking off by accident shouldn't throw you out of a game
  if (!atTable() || !games.playingAt()) return false;
  if (performance.now() - heldAt > 2500) { heldAt = performance.now(); toast('You\'re in a game. Press “Leave the game” to get up.'); if (!games.isOpen()) games.show(atTable()); }
  return true;
}
async function backToTable() {                             // after (re)connecting: the chair and the server's list should agree
  const P = me(), id = games.seatedAt(); if (!P || show || creating || lift.riding()) return;
  if (atTable() && !id) netSend({ t: 'table', id: atTable(), op: 'sit' });
  else if (id && atTable() !== id) {
    if (floorOfGame(id) !== TOWER.at && !(await rideTo(floorOfGame(id), true))) return;
    const s = tableSeat(tableOf(id).seats); if (s) { sit(P, s); games.show(id); }
  }
}
// "come and play!" from a friend, with a button that brings you there
let inviteTimer = 0;
function invite(slot, title, text, go) {
  const box = $('#invite'), shut = () => box.classList.add('hidden'); clearTimeout(inviteTimer); inviteTimer = setTimeout(shut, 15000);
  const b = (label, cls, fn) => Object.assign(document.createElement('button'), { type: 'button', className: cls, textContent: label, onclick: () => { shut(); fn?.(); } }), words = document.createElement('div'); words.append(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('span'), { textContent: text }));
  const no = b('✕', 'icon'); no.setAttribute('aria-label', 'Not now'); box.replaceChildren(faceOf(slot), words, b('Join', 'primary', go), no); box.classList.remove('hidden');
}
async function joinGame(id) {                               // walk (or ride) to a game and sit down
  if (!started || show || creating || stayInGame()) return; const n = floorOfGame(id); if (n !== TOWER.at && !(await rideTo(n))) return;
  visit(tableSpot(id), true);
}
function markPoked(id) {
  const d = spotDefs[id]; if (!d || d.special || poked.has(id)) return;
  poked.add(id); localStorage.setItem(pokedKey(), JSON.stringify([...poked])); d.markerSprite.visible = false;
}
// On your way to something you tapped: the joystick, another tap or the lift takes over. A long walk must not feel like the game is stuck
const onWay = (cb) => Object.assign(cb, { visit: true });
function offWalk() {
  const P = me(); if (!busy || show || creating || !P?.onArrive?.visit) return false;
  P.path = []; P.onArrive = null; busy = false; zoomTo(homeZoom()); return true;
}
function visit(id, walk = true) {
  const who = me(); if (!who || !started || show || (busy && !offWalk())) return;
  if (atTable() && spotDefs[id]?.game === atTable()) { games.show(atTable()); return; }
  if (id === 'piano' && who.seat?.piano) { loungeUI.piano(); return; }
  if (stayInGame()) return;
  const far = id.startsWith('drop:') ? floorOf(S.drops.get(+id.slice(5))?.L || 0) : floorOf(spotDefs[id]?.L || 0);
  if (far !== TOWER.at) { rideTo(far).then(ok => ok && visit(id, walk)); return; }                                     // it is on another floor: take the lift first
  if (id.startsWith('drop:')) {
    const d = S.drops.get(+id.slice(5)); if (!d) return;
    const open = () => {
      face(who, d.x, d.z); ui.dropView(d);
      if (dropFresh(d) && markDropSeen(d)) { chime(); burst(V(d.x, dropY(d), d.z), 40, 1.6); if (d.kind === 'note') hearts(V(d.x, dropY(d), d.z)); }
    };
    if (walk) { busy = true; goTo(who, d.x, d.z + 0.6, onWay(() => { busy = false; open(); }), d.L); } else open();
    return;
  }
  const d = spotDefs[id]; if (!d) return;
  ui.closeDrawer();
  busy = true; blip();
  const sofa = id === 'sofa', bench = id === 'bench', seats = sofa ? SEATS : bench ? BENCH_SEATS : d.seats || null;
  let stand = d.stand, seat = null;
  if (seats) { seat = d.game ? tableSeat(seats) : freeSeat(seats); if (!seat && d.game) { busy = false; games.show(d.game); return; } if (!seat) { busy = false; toast(sofa ? 'The sofa is full!' : bench ? 'The bench is full! Chat from 💬 instead.' : d.full || 'No free seat here!'); if (bench) ui.openDrawer('chat'); return; } stand = seat.app; }
  if (d.soon) { const p = who.root.position, dx = p.x - d.look[0], dz = p.z - d.look[2], k = 1.75 / (Math.hypot(dx, dz) || 1); stand = [d.look[0] + dx * k, d.look[2] + dz * k]; }
  zoomTo(rpgZoom() * 1.1);
  const go = (cb) => (walk ? goTo(who, stand[0], stand[1], onWay(cb), d.L) : cb());
  go(() => {
    face(who, d.look[0], d.look[2]);
    setTimeout(() => {
      if (show || creating || lift.riding() || (camFocus && !camFocus.corner)) return;       // something bigger took over meanwhile
      busy = false; if (!d.game) zoomTo(rpgZoom());
      if (d.special) return useSpecial(id, seat);
      if (d.extra) { markPoked(id); netSend({ t: 'visit', id }); if (seat) sit(who, seat); else who.reachT = 0.9; d.use?.(who, seat); return; }
      who.reachT = 0.9; chime(); markPoked(id);
      if (sofa) sit(who, seat); else d.act?.(who);
      netSend({ t: 'visit', id });
      const f = funAt(id);
      if (d.markerSprite && d.markerSprite.visible) burst(d.markerSprite.position, 30, 1.4, 0, d.L ? UFH : (heightAt(0, d.marker[0], d.marker[2]) ?? 0));
      if (f) { say(who, f.say, 2600); setTimeout(() => { if (!show) showCard({ kicker: 'a little something', title: f.title, text: f.text, button: 'Nice' }); }, 700); }
    }, 220);
  });
}
function useSpecial(id, seat) {
  const who = me();
  if (spotDefs[id].lift) { lift.show(); return; }
  if (spotDefs[id].soon) { const g = C.games[spotDefs[id].game]; showCard({ kicker: C.floors[TOWER.at].name.toLowerCase(), title: `${g.icon} ${g.name}`, text: `${g.short}\n\nThis one is not open yet. It is next on the list!`, button: 'OK' }); return; }
  if (spotDefs[id].game) { if (seatTaken(seat)) seat = tableSeat(spotDefs[id].seats); if (seat) sit(who, seat); else zoomTo(rpgZoom()); games.sitDown(spotDefs[id].game); return; }
  if (isGames() && id !== 'bench') { who.reachT = 0.9; if (id === 'tree') gameNight.board(); else if (id === 'stockings') gameNight.trophies(); else lift.show(); return; }
  if (id === 'bench') { sit(who, seat); netSend({ t: 'visit', id: 'bench' }); ui.openDrawer('chat'); return; }
  if (id === 'stockings') { who.reachT = 0.9; ui.openStockings(); return; }
  if (id === 'mailbox') { who.reachT = 0.9; mailFlag.userData.up = false; ui.openDrawer('mail'); return; }
  if (id === 'tree') return treeCard();
}
function onStoodUp() { stars?.close(); games.getUp(); loungeUI.hide(); if (ui.drawerOpen() && ui.drawerTab() === 'chat' && !TOUCH) { /* keep chat open on desktop */ } }
function dateText(iso) {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? iso + 'T00:00' : iso);
  return d.toLocaleString(undefined, iso.length === 10 ? { weekday: 'short', day: 'numeric', month: 'short' } : { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}
function treeCard() {
  const r = S.room, lines = [];
  if (r.budget) lines.push(`Gift budget: ${r.budget}`);
  if (r.exchangeAt) lines.push(`Gift exchange: ${dateText(r.exchangeAt)}`);
  if (r.phase === 'lobby') {
    if (r.revealAt) lines.push(`Big reveal: ${dateText(r.revealAt)}`);
    lines.push('', `${S.members.size} of 10 people are in the house. When everyone is here, ${S.me.admin ? 'you (the host) press “Draw names” in 🏠.' : `the host (${r.host}) draws names.`}`);
    showCard({ kicker: 'the Christmas tree', title: 'Waiting for the draw', text: lines.join('\n'), button: 'OK', alt: S.me.admin ? 'Open the host panel' : '' }, null, () => ui.openHouse());
  } else if (r.phase === 'drawn') {
    if (r.revealAt) lines.push(`Big reveal: ${dateText(r.revealAt)}`);
    lines.push(`Presents under the tree: ${r.gifts || 0} of ${S.members.size}${S.bought ? ' (yours is one of them 🎁)' : ''}`);
    lines.push('', 'Keep it secret! Read their stocking, leave sneaky hints (📌), and send anonymous notes from the mailbox.');
    showCard({ kicker: 'your secret mission', title: `You are ${S.giftee ? S.giftee.name : '…'}'s Secret Santa`, text: lines.join('\n'), button: 'Shh, got it', alt: S.bought ? 'Read their wishlist' : 'I bought their gift 🎁' }, null,
      () => { if (S.bought) S.giftee && ui.openStockings(S.giftee.slot); else netSend({ t: 'bought', on: true }); });
  } else {
    const list = orderPairs(S.pairs || []).map(p => `${nameOf(p.santa)} → ${nameOf(p.giftee)}`).join('\n');
    showCard({ kicker: 'merry christmas', title: 'Who was whose Secret Santa', text: list + '\n\n(Santa → giftee)', button: 'Merry Christmas!', alt: 'Watch the reveal again', letter: true }, null, () => playReveal(S.pairs, true));
  }
}
// ── dropping a hint or a task: anywhere in the house and outside (garden, plaza), but not in the games building (common room and tower)
function beginDrop() {
  if (!started || show || isGames()) return;
  if (S.room.phase === 'lobby' || !S.giftee) { ui.closeAll(); toast('You can leave hints for your giftee once names are drawn. Until then, tap here to use the group chat 💬', () => ui.openDrawer('chat'), 6000); return; }
  if (TOWER.at) { ui.closeAll(); toast('Hints and tasks go in the house, the garden or the plaza, not in the games building. Take the lift down and step outside first.', () => lift.show(), 6000); return; }
  if (inRoom()) { ui.closeAll(); toast('Hints and tasks go in the house, the garden or the plaza, not in the games building. Step outside first.', null, 6000); return; }
  ui.closeAll(); placing = true; document.body.classList.add('placing');
  toast('Tap a spot in the house, the garden or the plaza (Esc to cancel)', null, 6000);
}
function cancelDrop() { placing = false; document.body.classList.remove('placing'); }
function placeAt(h) {
  const L = h.point.y > (GFH + UFH) / 2 - 0.3 && heightAt(1, h.point.x, h.point.z) !== null ? 1 : 0;
  const y = heightAt(L, h.point.x, h.point.z);
  if (y === null || Math.abs(y - h.point.y) > 1.2) { toast('Pick a spot on a floor, the garden or the plaza'); return; }
  if (L === 0 && PLAZA.inHall(h.point.x, h.point.z)) { toast('Not in the games building. Pick a spot in the house, the garden or the plaza'); return; }
  cancelDrop();
  ui.dropForm({ L, x: +h.point.x.toFixed(2), z: +h.point.z.toFixed(2) });
}

// ───────────────────────── input: keyboard, joystick, taps ─────────────────────────
const keys = new Set(), stick = { x: 0, y: 0 };
const MOVE_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
const typingIn = (e) => e.target && (e.target.closest?.('input, textarea, select, [contenteditable]'));
addEventListener('keydown', (e) => {
  if (STAGE?.on()) return;                                   // the action game reads the keys itself
  if (!typingIn(e) && loungeUI.key(e)) return;               // somebody is playing the piano on their keyboard
  const k = e.key.toLowerCase();
  if (k === 'escape') {
    if (placing) { cancelDrop(); toast('Cancelled'); return; }
    if (dialogOpen()) return advanceCard();
    if (lift.isOpen()) { lift.close(); return; }
    if (moves.isOpen()) { moves.close(); return; }
    if (loungeUI.isOpen()) { loungeUI.close(); return; }
    if (ui.closeTop()) return;
    if (games.isOpen()) games.hide();
    return;
  }
  if (!started || typingIn(e)) return;
  const onButton = e.target.closest && e.target.closest('button');
  if (k === 'e' || ((k === ' ' || k === 'enter') && !onButton)) {
    e.preventDefault();
    if (advanceCard()) return;
    if (near && !ui.modalOpen()) visit(near, false);
    return;
  }
  if (k === 'c' && !ui.modalOpen()) { e.preventDefault(); ui.toggleDrawer('chat'); return; }
  if (!ui.modalOpen() && !loungeUI.isOpen() && !lift.isOpen() && moves.key(k)) { e.preventDefault(); return; }
  if (k === 'f' && !ui.modalOpen()) { e.preventDefault(); snowballNearest(); return; }
  if (MOVE_KEYS.includes(k)) { e.preventDefault(); keys.add(k); }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
function inputVec() {
  let x = stick.x, y = stick.y;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1; if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) y += 1; if (keys.has('s') || keys.has('arrowdown')) y -= 1;
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  return [x, y];
}
function joystick(el, knob, out) {
  let id = null; const R0 = 44;
  const move = (e) => {
    const r = el.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const l = Math.hypot(dx, dy); if (l > R0) { dx *= R0 / l; dy *= R0 / l; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`; out.x = dx / R0; out.y = -dy / R0;
  };
  el.addEventListener('pointerdown', (e) => { id = e.pointerId; try { el.setPointerCapture(id); } catch {} move(e); });
  el.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; out.x = out.y = 0; knob.style.transform = ''; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
joystick(ui0.stick, ui0.knob, stick);
ui0.prompt.addEventListener('click', () => { if (near) visit(near, false); });
function tryMove(c, dx, dz) {
  const p = c.root.position, h0 = heightAt(c.layer, p.x, p.z) ?? p.y;
  const stuck = !walkable(c.layer, p.x, p.z);
  if (stuck || walkable(c.layer, p.x + dx, p.z + dz, h0)) { p.x += dx; p.z += dz; }
  else if (walkable(c.layer, p.x + dx, p.z, h0)) p.x += dx;
  else if (walkable(c.layer, p.x, p.z + dz, h0)) p.z += dz;
}
function drivePlayer(dt) {
  const P = me(); if (!P) return;
  P.manual = false;
  if (!started || dialogOpen() || lift.isOpen() || show || creating) return;
  const [ix, iy] = inputVec(); if (!ix && !iy) return;
  if (busy && !offWalk()) return;
  if (stayInGame()) return;
  if (P.mode === 'sit') standUp(P);
  if (games.isOpen()) games.hide();
  P.path = []; P.onArrive = null;
  camera.getWorldDirection(_fwd); _fwd.y = 0; _fwd.normalize(); _right.set(-_fwd.z, 0, _fwd.x);
  const mx = _right.x * ix + _fwd.x * iy, mz = _right.z * ix + _fwd.z * iy, sp = 2.6 * dt;
  tryMove(P, mx * sp, mz * sp);
  P.goalYaw = Math.atan2(mx, mz); P.manual = true;
}
function remoteBrain(c, dt) {
  const p = c.net; c.path = []; c.onArrive = null;
  if (!p) { c.manual = false; return; }
  if (p.sit) { c.mode = 'sit'; c.layer = p.L; c.root.position.set(p.x, p.y, p.z); c.goalYaw = p.yaw; c.manual = false; return; }
  if (c.mode === 'sit') { c.mode = 'idle'; c.seat = null; }
  const pos = c.root.position, d = Math.hypot(p.x - pos.x, p.z - pos.z);
  if (d > 3 || (c.layer !== p.L && !onStair(p.x, p.z))) { pos.x = p.x; pos.z = p.z; }
  else { const k = Math.min(1, dt * 10); pos.x = lerp(pos.x, p.x, k); pos.z = lerp(pos.z, p.z, k); }
  c.layer = p.L; c.goalYaw = p.yaw; c.manual = !!p.mv || d > 0.08;
}

// taps: tap the floor to walk there, tap a thing to go and use it
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const shown = (o) => { for (; o; o = o.parent) { if (!o.visible) return false; if (!o.parent) return o === sceneNow(); } return true; };
const solidHit = (h) => shown(h.object) && h.object.material?.visible !== false && !h.object.isLine && !h.object.isPoints && !(h.object.material && h.object.material.transparent && h.object.material.opacity < 0.4 && !h.object.isSprite) && (!h.object.isSprite || h.object.material.opacity > 0.1);
function setRay(e) { const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); }
function pickSpot(e) { setRay(e); return ray.intersectObjects(pickables, false).find(solidHit) || null; }
function pickAny(e) { setRay(e); return ray.intersectObjects(sceneNow().children, true).find(h => solidHit(h) && h.object !== conf && h.object !== snow && !(h.object.isSprite && h.object.userData.spot === undefined && h.object.userData.drop === undefined)) || null; }
function pickFloor(e) { setRay(e); return ray.intersectObjects(sceneNow().children, true).find(h => solidHit(h) && !h.object.isSprite && h.object !== conf && h.object !== snow && h.object.userData.char === undefined && !h.object.userData.ghost && h.face && h.face.normal.y > 0.5) || null; }
let downAt = null, hoverId = null;
function setHover(id) {
  if (id === hoverId) return;
  for (const key of [hoverId, id]) {
    const d = spotDefs[key]; if (!d) continue;
    d.group.traverse(o => { if (o.isMesh && o.material.userData.hl && o.material.emissive) o.material.emissive.setHex(key === id ? 0x2e2210 : 0); });
  }
  hoverId = id;
}
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || !started) return;
  if (placing) { renderer.domElement.style.cursor = 'crosshair'; return; }
  const h = pickSpot(e), u = h && h.object.userData; const id = u && u.spot && spotDefs[u.spot] && usable(u.spot) ? u.spot : null;
  setHover(busy ? null : id);
  renderer.domElement.style.cursor = (id && !busy) || (u && (u.char !== undefined || u.drop !== undefined)) ? 'pointer' : 'grab';
});
// ───────────────────────── snowballs: tap a friend outside (or press F) to throw one. In the green garden they are water balloons ─────────────────────────
const indoorAt = (c) => { const p = c.root.position; if (c.layer > 1) return !upThere(c.layer)?.roof; if (c.layer === 0 && PLAZA.inHall(p.x, p.z)) return true; return c.layer === 1 ? inBox(p.x, p.z, -7.25, 4.45, -7.25, -3.5, 0) || inBox(p.x, p.z, -2.5, 4.45, -3.5, -1.5, 0) : inBox(p.x, p.z, -7.25, 3.5, -7.25, -1.5, 0); };
const canSnowball = (a, b) => a && b && a !== b && !indoorAt(a) && !indoorAt(b) && a.layer === b.layer && a.root.position.distanceTo(b.root.position) < 11;
const snowballs = [];
const SNOWBALL_M = mat('#ffffff', { roughness: 0.8 }), BALLOON_M = ['#e2483d', '#2f8fd6', '#ffc928', '#4caf6a', '#b06fd8'].map(c => mat(c, { roughness: 0.18 }));
function throwSnowball(from, to) {
  if (!from || !to) return;
  face(from, to.root.position.x, to.root.position.z); from.reachT = 0.55;
  let b = snowballs.find(x => !x.on); if (!b) { b = { m: sph(0.09, SNOWBALL_M, 0, -9, 0, scene, 12) }; snowballs.push(b); }
  if (b.m.parent !== from.root.parent) from.root.parent?.add(b.m);
  b.wet = isGreen(); b.m.material = b.wet ? BALLOON_M[Math.random() * 5 | 0] : SNOWBALL_M; b.m.scale.set(...(b.wet ? [1.25, 1.55, 1.25] : [1, 1, 1]));
  const a = from.root.position, d = a.distanceTo(to.root.position);
  Object.assign(b, { on: true, from, to, t: -0.12, dur: clamp(d / 9, 0.3, 1.0), p0: V(), lift: 0.25 + d * 0.08 });
  b.m.visible = false;
  if (!muted && AC) tone(320, AC.currentTime + 0.1, 0.12, 'sine', 0.03);
}
const WATER = new THREE.Color('#8fd0f5');
function splash(c, p) {                                       // a water balloon bursts: drops all round, and a wet friend
  if (!TOWER.at) for (let i = 0; i < 5; i++) puff(p.clone().add(V((Math.random() - 0.5) * 0.15, 0, (Math.random() - 0.5) * 0.15)), V((Math.random() - 0.5) * 1.4, 0.2 + Math.random() * 0.6, (Math.random() - 0.5) * 1.4), 0.5, 0.08, 0.8, WATER, 0.8, 0);
  for (let i = 0; i < 16; i++) floater(flakeTex, p.clone(), V((Math.random() - 0.5) * 2.6, 0.2 + Math.random() * 1.4, (Math.random() - 0.5) * 2.6), 0.55, 0.05 + Math.random() * 0.06, i % 3 ? '#7cc4f0' : '#d6f0ff');
  dripSound(); setTimeout(dripSound, 90); setTimeout(dripSound, 210); c.wobT = 0.75; jump(c);
  say(c, ['Hey!', 'Splash!', 'I\'m soaked!', 'You\'re on!', '💦!!'][Math.random() * 5 | 0], 1600, true);
}
function splat(c, p) {
  if (!TOWER.at) for (let i = 0; i < 6; i++) puff(p.clone().add(V((Math.random() - 0.5) * 0.15, 0, (Math.random() - 0.5) * 0.15)), V((Math.random() - 0.5) * 1.2, 0.3 + Math.random() * 0.8, (Math.random() - 0.5) * 1.2), 0.7, 0.09, 0.9, WHITE, 1, 0);
  for (let i = 0; i < 8; i++) floater(sparkleTex, p.clone(), V((Math.random() - 0.5) * 2, 0.6 + Math.random(), (Math.random() - 0.5) * 2), 0.6, 0.12, '#ffffff');
  crackle(0.6); crackle(0.4);
  c.wobT = 0.75; jump(c);
  if (!c.snowCap) { c.snowCap = sph(0.19, MAT.snow, 0, 0, 0, c.head, 12); c.snowCap.castShadow = false; }
  c.snowCap.position.copy(c.hat.position).add(V(0, c.hat.visible ? 0.3 : 0.02, 0)); c.snowT = 7;
  say(c, ['Hey!', 'Brrr!', 'You\'re on!', '❄️!!', 'Snow fight!'][Math.random() * 5 | 0], 1600, true);
}
function updateSnowballs(dt) {
  for (const b of snowballs) {
    if (!b.on) continue;
    b.t += dt; if (b.t < 0) continue;                          // wait for the arm to swing
    if (!b.m.visible) { b.m.visible = true; b.p0.copy(b.from.root.position).add(V(Math.sin(b.from.yaw) * 0.25, 1.05, Math.cos(b.from.yaw) * 0.25)); }
    const k = Math.min(1, b.t / b.dur), end = b.to.root.position.clone().add(V(0, 1.15, 0));
    b.m.position.lerpVectors(b.p0, end, k); b.m.position.y += Math.sin(k * Math.PI) * b.lift;
    if (b.wet) b.m.rotation.set(b.t * 7, 0, b.t * 5); if (k >= 1) { b.on = false; b.m.visible = false; (b.wet ? splash : splat)(b.to, end); }
  }
}
function snowballAt(target) {
  const P = me(); if (!P || busy) return false;
  if (!canSnowball(P, target)) return false;
  if (P.mode === 'sit') standUp(P);
  throwSnowball(P, target); netSend({ t: 'emote', e: 'snow:' + target.slot }); return true;
}
function snowballNearest() {
  const P = me(); if (!P) return;
  if (indoorAt(P)) { say(P, isGreen() ? 'No water balloons indoors!' : 'No snowballs indoors!', 1800); return; }
  let best = null, bd = 11; for (const c of chars) { if (c === P || !canSnowball(P, c)) continue; const d = c.root.position.distanceTo(P.root.position); if (d < bd) { bd = d; best = c; } }
  if (best) snowballAt(best); else say(P, 'Nobody out here to throw at…', 1800);
}

renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return; downAt = null;
  if (!started || dialogOpen() || show || creating) return;
  if (placing) { const h = pickFloor(e); if (h) placeAt(h); else toast('Pick a spot on a floor, the garden or the plaza'); return; }
  const T = me(); if (!T || (busy && !T.onArrive?.visit)) return;
  const h = pickAny(e); if (!h) return;
  const u = h.object.userData; if (u.char === undefined) offWalk();
  if (u.drop !== undefined) return visit('drop:' + u.drop, true);
  if (u.stocking !== undefined) { ui.openStockings(u.stocking); return; }
  if (u.spot && usable(u.spot)) return visit(u.spot, true);
  if (u.char !== undefined) {
    const c = bySlot.get(u.char); if (!c) return;
    if (c !== T) { if (snowballAt(c)) return; jump(T); T.waveT = 1.4; say(T, `Hi ${nameOf(c.slot)}!`, 2000); return; }
    jump(c); blip(); const lines = isGames() ? C.play.chats : ['Ho ho ho!', 'Who has me?', 'Is it Christmas yet?', 'I love this house!', 'Shh… I\'m being sneaky.'];
    say(c, lines[Math.floor(Math.random() * lines.length)], 2200); return;
  }
  if (TOWER.place) { const t = TOWER.place.tables.find(q => Math.hypot(q.c[0] - h.point.x, q.c[1] - h.point.z) < 1.9); if (t) return visit(tableSpot(t.id), true); }
  const L = TOWER.place ? TOWER.place.L : h.point.y > (GFH + UFH) / 2 ? 1 : 0;
  if (stayInGame()) return;
  if (T.mode === 'sit') standUp(T);
  if (games.isOpen()) games.hide();
  goTo(T, h.point.x, h.point.z, null, L);
});

// ───────────────────────── names drawn: sleigh + secret mission ─────────────────────────
// The draw: Santa's sleigh flies over, and once it is gone a pop-up gift tag tells you who you're buying for.
const tagKey = () => `ss-tag-${S.code}-${S.room?.draw}`;
let announced = 0;
function announceDraw(redrawn, missed = false) {
  if (!S.giftee || show) return;
  if (creating) return;                                  // shown once they finish making their character
  ui.closeAll(); busy = true; const mine = ++announced; if (me()) { me().path = []; me().onArrive = null; }
  camFocus = me() ? me().root.position.clone().add(V(0, 2.5, 0)) : null; zoomTo(rpgZoom() * 0.55, 1.5);
  const no = S.room.draw, gaze = !!stars?.on(), back = () => { if (gaze && !show && me()?.seat?.star) stars.open(); }; let told = false; stars?.close();      // whoever watches the stars sees the sleigh first, and the sky again afterwards
  const tell = () => {
    if (told) return; told = true;
    if (show || mine !== announced) return;              // the reveal owns the screen now, or a newer draw tells it
    if (S.room?.draw !== no || S.room?.phase !== 'drawn' || !S.giftee) { busy = false; camFocus = null; zoomTo(rpgZoom()); return; }
    const P = me(); if (P) { jump(P); hearts(P.root.position.clone().add(V(0, 1.8, 0))); burst(P.root.position.clone().add(V(0, 3, 0)), 50, 1.4); }
    chime();
    try { localStorage.setItem(tagKey(), '1'); } catch {}
    ui.giftTag({ giftee: S.giftee, redrawn, onClose: () => { busy = false; camFocus = null; zoomTo(rpgZoom()); back(); } });
  };
  if (missed || TOWER.at || STAGE?.on() || !camFocus) { setTimeout(tell, missed ? 500 : 1600); return; }   // nobody can see the sky from there
  showCaption('Look up! Santa is bringing your secret name 🎅', 1300);   // gone again before he is in the middle of the picture
  flySleigh(camFocus, rpgZoom() * 0.55, tell); setTimeout(tell, 11000);                                    // (the timer is only for when the picture stands still)
}
// Not online when the names were drawn? Show the gift tag the next time they come in.
function maybeAnnounce() {
  let seen = false; try { seen = !!localStorage.getItem(tagKey()); } catch {}
  if (S.room?.phase === 'drawn' && S.giftee && !creating && !show && !seen) announceDraw(false, true);
}

// ───────────────────────── the big reveal ─────────────────────────
function orderPairs(pairs) {      // follow the circle: A gives to B, B gives to C, ...
  if (!pairs.length) return [];
  const bySanta = new Map(pairs.map(p => [p.santa, p])), out = [], seen = new Set();
  let cur = pairs.find(p => p.santa === S.me?.slot) || pairs[0];
  while (cur && !seen.has(cur.santa)) { out.push(cur); seen.add(cur.santa); cur = bySanta.get(cur.giftee); }
  for (const p of pairs) if (!seen.has(p.santa)) out.push(p);
  return out;
}
const wait = (ms) => new Promise(r => setTimeout(r, ms));
function walkTo(c, x, z, L = 0) { return new Promise(r => goTo(c, x, z, r, L)); }
function ringSpots(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const outer = i >= 5, k = outer ? i - 5 : i, cnt = outer ? Math.max(1, n - 5) : Math.min(n, 5);
    const a = THREE.MathUtils.degToRad(-70 + (cnt === 1 ? 47 : 95 * k / (cnt - 1))), r = outer ? 2.6 : 1.6;
    out.push([RT.x + Math.cos(a) * r, RT.z + Math.sin(a) * r]);
  }
  return out;
}
async function playReveal(pairs, replay = false) {
  if (show || !pairs) return;
  const token = show = { skip: false };
  ui.closeAll(); if (dialogOpen()) { cardClose = null; hideCard(); } comeHome();
  busy = true; revealNight = true; snowRate = 1.8; tvFinale = true; lampTarget = 1;
  chars.forEach(refreshHat);
  $('#skipShow').classList.remove('hidden');
  const over = () => { show = null; busy = false; camFocus = null; snowRate = 1; $('#skipShow').classList.add('hidden'); zoomTo(rpgZoom()); };
  try {
  camFocus = V(RT.x + 1.3, GFH + 1.2, RT.z + 0.4); zoomTo(rpgZoom() * 0.8);
  showCaption(replay ? 'The reveal, once more 🎄' : 'It\'s time! 🎄 Who was whose Secret Santa?', 3200);
  jingleBells();
  const ring = ringSpots(chars.length), order = chars.slice().sort((a, b) => a.slot - b.slot);
  order.forEach((c, i) => { standUp(c); c.path = []; goTo(c, ring[i][0], ring[i][1], () => face(c, RT.x, RT.z), 0); });
  await wait(3600);
  for (const p of orderPairs(pairs)) {
    if (token.skip) break;
    const s = bySlot.get(p.santa), g = bySlot.get(p.giftee); if (!s || !g) continue;
    const gp = g.root.position;
    camFocus = s.root.position.clone().lerp(gp, 0.5).add(V(0, 1, 0)); zoomTo(rpgZoom() * 1.05, 0.8);
    jump(s); say(s, 'Ho ho ho!', 1600, true); await wait(800); if (token.skip) break;
    const dx = s.root.position.x - gp.x, dz = s.root.position.z - gp.z, dl = Math.hypot(dx, dz) || 1;
    await Promise.race([walkTo(s, gp.x + dx / dl * 0.75, gp.z + dz / dl * 0.75), wait(2600)]);
    if (token.skip) break;
    face(s, gp.x, gp.z); face(g, s.root.position.x, s.root.position.z); s.reachT = 0.9; s.waveT = 1.2;
    chime(); hearts(gp.clone().add(V(0, 1.9, 0))); burst(gp.clone().add(V(0, 2.4, 0)), 40, 1.6, 0, gp.y);
    showCaption(`<b>${esc(nameOf(p.santa))}</b> was <b>${esc(nameOf(p.giftee))}</b>'s Secret Santa!`, 2400);
    setTimeout(() => { jump(g); say(g, p.santa === S.me?.slot ? 'Thank you!!' : p.giftee === S.me?.slot ? 'It was YOU?!' : 'No way!', 1800, true); }, 500);
    await wait(2500);
  }
  if (show !== token) return;
  $('#skipShow').classList.add('hidden');
  burst(V(RT.x + 1, 9, RT.z - 1), Math.floor(CONF_N * 0.7), 0.8, 11);
  camFocus = V(-2.2, 3.6, -1.6); zoomTo(innerWidth < 640 ? 1.05 : 0.85, 2.6);   // pull back: the northern lights are out over the house
  chars.forEach((c, i) => [0, 700].forEach(ms => setTimeout(() => jump(c), ms + i * 120)));
  const list = orderPairs(pairs).map(p => `${nameOf(p.santa)} → ${nameOf(p.giftee)}`).join('\n');
  const back = () => { if (show === token) over(); };
  showCard({ kicker: 'merry christmas', title: 'Everyone\'s Secret Santa', text: list + '\n\n(Santa → giftee)', button: 'Back to the house', alt: '📸 Group photo', letter: true }, back, () => { back(); setTimeout(groupPhoto, 300); });
  token.back = back;
  } catch (e) { console.error(e); over(); }
}
$('#skipShow').onclick = () => { if (show) show.skip = true; };

// ───────────────────────── the end of a Game night: everybody comes to the games board, and the best one gets the crown ─────────────────────────
function fanfare() {
  if (muted) return; let t = ac().currentTime + 0.05;
  for (const [f, d] of [[523, 0.16], [523, 0.16], [523, 0.16], [659, 0.5], [523, 0.22], [659, 0.22], [784, 1.1]]) { tone(f, t, d * 1.5, 'triangle', 0.07); tone(f / 2, t, d * 1.3, 'triangle', 0.035); if (d > 0.4) tone(f * 1.26, t, d * 1.5, 'triangle', 0.035); t += d; }
}
function crownShow(slots, card) {                           // false = not now (you are in a game, or making your character): then a short message has to do
  const best = slots.map(s => bySlot.get(s)).filter(Boolean); if (show || creating || !started || games.playingAt() || !best.length) return false;
  (async () => {
    const token = show = { skip: false }; ui.closeAll(); if (dialogOpen()) { cardClose = null; hideCard(); } comeHome(); $('#invite').classList.add('hidden');
    busy = true; lampTarget = 1; $('#skipShow').classList.remove('hidden'); const nap = async (ms) => { for (let n = 0; n < ms && !token.skip; n += 100) await wait(100); };
    const rest = chars.filter(c => !best.includes(c)).sort((a, b) => a.slot - b.slot), order = rest.slice(), spots = photoSpots(chars.length), front = chars.length > 5 ? Math.ceil(chars.length / 2) : chars.length;
    order.splice(Math.max(0, Math.min(order.length, Math.floor((front - best.length) / 2))), 0, ...best); const at = new Map(order.map((c, i) => [c, best.includes(c) && order.length > 1 ? [spots[i][0] + 1.05, spots[i][1] - 0.15] : [spots[i][0] + 0.6, spots[i][1] - 0.6]]));      // a little to the right, where the chalk sign hides nobody
    camFocus = V(-2.6, GFH + 1.1, 0.8); zoomTo(rpgZoom() * (innerWidth < 640 ? 1.05 : 1.3), 1.2); showCaption('🏆 The Game night is over!', 2600);
    order.forEach(c => { standUp(c); c.path = []; goTo(c, ...at.get(c), () => { c.goalYaw = Math.PI / 4; }, 0); }); await nap(3000); if (!token.skip) showCaption('And the crown goes to…', 2000); await nap(2200);
    order.forEach(c => { const [x, z] = at.get(c); if (Math.hypot(c.root.position.x - x, c.root.position.z - z) > 0.2) { c.path = []; c.layer = 0; c.root.position.set(x, 0, z); settle(c); } c.goalYaw = Math.PI / 4; });
    const mid = best.reduce((v, c) => v.add(c.root.position), V()).multiplyScalar(1 / best.length); chars.forEach(refreshHat); fanfare(); camFocus = mid.clone().add(V(0, 1.15, 0)); zoomTo(rpgZoom() * (innerWidth < 640 ? 1.5 : 2), 0.8);
    showCaption(`👑 <b>${esc(card.title)}</b>`, 4200); for (const c of best) { burst(c.root.position.clone().add(V(0, 2.4, 0)), 110, 2.2); moves.start(c, 'cheer'); say(c, pick(['I did it!', 'Thank you, thank you!', 'Who wants to try again?']), 2600, true); }
    order.filter(c => !best.includes(c)).forEach((c, i) => setTimeout(() => { if (show !== token) return; for (const b of best.slice(0, 1)) face(c, b.root.position.x, b.root.position.z); moves.start(c, i % 2 ? 'clap' : 'cheer'); }, 300 + i * 90));
    await nap(2600); camFocus = V(-2.4, 2.6, 0.2); zoomTo(rpgZoom() * 0.85, 1.6); flair.fireworks(V(-1.6, GFH, 1.4)); await nap(3400);
    $('#skipShow').classList.add('hidden'); const back = token.back = () => { if (show !== token) return; show = null; busy = false; camFocus = null; zoomTo(homeZoom()); };          // (token.back: see notStuck)
    showCard({ kicker: 'game night', title: card.title, text: card.text, button: 'Back to the house', alt: '📸 Group photo' }, back, () => { back(); setTimeout(groupPhoto, 300); });
  })().catch((e) => { console.error(e); $('#skipShow').classList.add('hidden'); show = null; busy = false; camFocus = null; zoomTo(homeZoom()); });
  return true;
}

// ───────────────────────── group photo by the tree (after the reveal) ─────────────────────────
// Everyone lines up in front of the tree on this screen only, 3-2-1, flash, and you get a picture card to keep.
let photoReq = null;
const grabFrame = (shoot = null) => new Promise(r => { r.shoot = shoot; photoReq = r; });           // filled right after the next render
function photoSpots(n) {
  const rows = n > 5 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [n], out = [];
  const dir = [0.707, -0.707];                                          // across the screen
  rows.forEach((m, ri) => {
    const cx = ri ? -3.05 : -2.4, cz = ri ? 0.35 : 1.0;                 // back row sits a little behind
    for (let i = 0; i < m; i++) { const o = (i - (m - 1) / 2) * 0.72; out.push([cx + dir[0] * o, cz + dir[1] * o]); }
  });
  return out;
}
function photoBits() {
  let el = $('#photoCount'); if (!el) { el = document.createElement('div'); el.id = 'photoCount'; document.body.appendChild(el); }
  let fl = $('#photoFlash'); if (!fl) { fl = document.createElement('div'); fl.id = 'photoFlash'; document.body.appendChild(fl); }
  return { el, fl };
}
async function groupPhoto() {
  if (show || !started || !me()) return;
  const token = show = { skip: false, photo: true };
  ui.closeAll(); if (dialogOpen()) { cardClose = null; hideCard(); } comeHome();
  busy = true; lampTarget = 1;
  const P = me(), saved = new Map(chars.map(c => [c, { x: c.root.position.x, y: c.root.position.y, z: c.root.position.z, L: c.layer, yaw: c.yaw }]));
  // me in the middle of the front row, everyone else around
  const others = chars.filter(c => c !== P).sort((a, b) => a.slot - b.slot), spots = photoSpots(chars.length);
  const front = chars.length > 5 ? Math.ceil(chars.length / 2) : chars.length, mid = Math.floor((front - 1) / 2);
  const order = others.slice(); order.splice(mid, 0, P);
  let card = null; const home = () => { for (const c of chars) { if (c === P || c.net) continue; const s = saved.get(c); if (!s) continue; c.layer = s.L; c.root.position.set(s.x, s.y, s.z); c.yaw = c.goalYaw = s.yaw; settle(c); } };
  try {
  camFocus = V(-3.5, GFH + 1.0, 0.75); zoomTo(rpgZoom() * (innerWidth < 640 ? 1.2 : 1.75), 1.2);
  showCaption(isGames() ? '📸 Group photo! Everyone to the games board…' : '📸 Group photo! Everyone to the tree…', 2600);
  await Promise.race([Promise.all(order.map((c, i) => { if (c.mode === 'sit') standUp(c); c.path = []; return walkTo(c, spots[i][0], spots[i][1], 0); })), wait(5000)]);
  if (show !== token) return;
  order.forEach((c, i) => {                                             // anyone still on the way just pops into place
    if (Math.hypot(c.root.position.x - spots[i][0], c.root.position.z - spots[i][1]) > 0.15) { c.path = []; c.layer = 0; c.root.position.set(spots[i][0], 0, spots[i][1]); settle(c); }
    c.goalYaw = Math.PI / 4;
  });
  await wait(700);
  const { el, fl } = photoBits();
  for (const n of ['3', '2', '1']) {
    el.textContent = n; el.className = 'show'; if (!muted) tone(n === '1' ? 880 : 660, ac().currentTime, 0.15, 'sine', 0.05);
    if (n === '1') chars.forEach((c, i) => { c.waveT = 1.6; if (i % 2) c.reachT = 1.2; });
    await wait(800); el.className = '';
  }
  el.textContent = '';
  const shot = await Promise.race([grabFrame(), wait(20000)]); if (!shot) return;
  fl.className = 'go'; setTimeout(() => fl.className = '', 450);
  crackle(0.9); crackle(0.7); if (!muted) tone(1600, ac().currentTime, 0.06, 'square', 0.02);
  chars.forEach((c, i) => setTimeout(() => jump(c), 300 + i * 90));
  const made = await photoCard(shot);
  await wait(900);
  card = made;
  } catch (e) { console.error(e); toast('The photo did not work this time. Try again.'); }
  // back to normal, whatever happened: friends go back to where they really are; offline ones go back to where they stood
  finally { if (show === token) { home(); const n = $('#photoCount'); if (n) { n.textContent = ''; n.className = ''; } show = null; busy = false; camFocus = null; zoomTo(rpgZoom()); } }
  if (card) showPhoto(card);
}
async function photoCard(shot, who = [...S.members.values()].sort((a, b) => a.slot - b.slot).map(m => m.name)) {
  try { await Promise.all([document.fonts.load('600 64px Fredoka'), document.fonts.load('700 56px Caveat')]); } catch {}
  const W = 1200, H = 1500, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fbf6ec'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#c8373b'; g.fillRect(0, 0, W, 18); g.fillRect(0, H - 18, W, 18);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(200,55,59,${0.05 + Math.random() * 0.06})`; g.beginPath(); g.arc(Math.random() * W, 1180 + Math.random() * 300, 2 + Math.random() * 5, 0, 7); g.fill(); }
  // the photo: a centred crop of the frame, with a soft shadow like a print
  const P = 70, SZ = W - P * 2, sw = shot.width, sh = shot.height, side = Math.min(sw, sh * 1.0), sx = (sw - side) / 2, sy = Math.max(0, (sh - side) / 2);
  g.save(); g.shadowColor = 'rgba(40,30,20,.25)'; g.shadowBlur = 30; g.shadowOffsetY = 8; g.fillStyle = '#fff'; g.fillRect(P - 16, P - 16, SZ + 32, SZ + 32); g.restore();
  g.drawImage(shot, sx, sy, side, Math.min(side, sh), P, P, SZ, SZ);
  g.textAlign = 'center'; g.fillStyle = '#23202a'; g.font = '600 68px Fredoka, sans-serif';
  g.fillText(HOUSE_NAME || (isGames() ? 'Our games house' : 'Our Secret Santa'), W / 2, P + SZ + 110);
  const ex = S.room?.exchangeAt && !isGames() ? new Date(S.room.exchangeAt + 'T12:00:00') : new Date();
  g.fillStyle = '#c8373b'; g.font = '700 58px Caveat, cursive';
  g.fillText(`${isGames() ? '' : 'Secret Santa · '}${ex.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}`, W / 2, P + SZ + 180);
  const names = who.join('  ·  ');
  g.fillStyle = '#6b6470'; g.font = '500 32px Fredoka, sans-serif';
  const words = names.split('  ·  '), lines = []; let cur = '';
  for (const w of words) { const nx = cur ? cur + '  ·  ' + w : w; if (g.measureText(nx).width > W - 160 && cur) { lines.push(cur); cur = w; } else cur = nx; }
  if (cur) lines.push(cur);
  lines.slice(0, 3).forEach((l, i) => g.fillText(l, W / 2, P + SZ + 245 + i * 44));
  g.font = '64px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.fillText(isGames() ? '🎲' : '🎄', 110, H - 70); g.fillText(isGames() ? '🏆' : '🎁', W - 110, H - 70);
  return c;
}
function showPhoto(card) {
  const url = card.toDataURL('image/png'), file = `${(HOUSE_NAME || 'our-house').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'our-house'}-group-photo.png`;
  const wrap = document.createElement('div'); wrap.className = 'photo-modal'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-label', 'Group photo');
  const box = document.createElement('div'); box.className = 'photo-box'; wrap.appendChild(box);
  const img = new Image(); img.src = url; img.alt = 'The group photo'; box.appendChild(img);
  const row = document.createElement('div'); row.className = 'photo-row'; box.appendChild(row);
  const btn = (text, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.onclick = fn; row.appendChild(b); return b; };
  const close = () => { wrap.remove(); removeEventListener('keydown', onKey, true); };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  btn('Download', 'primary', () => { const a = document.createElement('a'); a.href = url; a.download = file; document.body.appendChild(a); a.click(); a.remove(); });
  if (navigator.canShare) card.toBlob((b) => {
    const f = b && new File([b], file, { type: 'image/png' });
    if (f && navigator.canShare({ files: [f] })) btn('Share', 'green', () => navigator.share({ files: [f], title: HOUSE_NAME || 'Our house' }).catch(() => {}));
  }, 'image/png');
  btn('Close', 'ghost', close);
  wrap.addEventListener('pointerdown', (e) => { if (e.target === wrap) close(); });
  addEventListener('keydown', onKey, true);
  document.body.appendChild(wrap); chime();
}


// ───────────────────────── network ─────────────────────────
let myGiftAt = -1e9;
const NET = { ws: null, on: false, lastSend: 0, lastSig: '', tries: 0, ever: false, stop: false, heard: 0, due: 0, timer: 0, no: 0, tab: Math.random().toString(36).slice(2, 10) };
function netSend(m) {
  if (NET.ws && NET.ws.readyState === 1) { NET.ws.send(JSON.stringify(m)); if (m.t !== 'pos' && Date.now() - NET.heard > 6000) netCheck(); return true; }
  if (NET.ever && !NET.stop && m.t !== 'pos' && m.t !== 'live' && m.t !== 'watch') toast('Still reconnecting — that did not go through', null, 6000);
  return false;                                                          // so a form can keep what was typed
}
// A phone that moves from Wi-Fi to mobile data, or wakes up, can be left with a connection that looks open and is dead. So after a quiet while we ask
// ('ping' → 'pong', answered by Cloudflare without waking the house), and if nothing at all comes back we drop it and connect again.
function netCheck() { if (NET.ws?.readyState === 1 && !NET.due) { NET.due = Date.now() + 6000; NET.ws.send('ping'); } }
function netRetry() {
  clearTimeout(NET.timer); if (NET.ever) toast('Connection lost — reconnecting…', null, 60000);
  NET.timer = setTimeout(connect, Math.min(10000, 1000 * NET.tries));
}
function netDrop() {                                                      // don't wait for a dead connection to close: that can take minutes
  const ws = NET.ws; if (!ws) return; NET.ws = null; ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null; try { ws.close(); } catch {}
  NET.due = 0; NET.on = false; updateHud(); if (!NET.stop) { NET.tries++; netRetry(); }
}
function netWake() {                                                      // back in front, or the network is back
  if (NET.stop || !NET.ws && !NET.ever) return;
  if (!NET.ws || NET.ws.readyState > 1) connect(); else if (NET.ws.readyState === 1) { NET.due = 0; netCheck(); } else NET.due = Date.now() + 15000;
}
let netBeat = Date.now();
setInterval(() => {
  const now = Date.now(), slept = now - netBeat > 3000; netBeat = now;
  if (document.hidden || NET.stop || !NET.ws) return;
  if (slept && NET.due) NET.due = now + 5000;                             // the page was busy or asleep: the answer may be waiting in the queue
  else if (NET.due && now > NET.due) netDrop(); else if (now - NET.heard > 25000) netCheck();
}, 1000);
function netTick(t) {
  const P = me(); if (!P || t - NET.lastSend < 0.1) return;
  const p = P.root.position, moving = P.manual || P.path.length > 0;
  const pos = { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), L: P.layer, yaw: +P.yaw.toFixed(2), mv: moving ? 1 : 0, sit: P.mode === 'sit' ? 1 : 0 };
  const sig = JSON.stringify(pos);
  if (sig === NET.lastSig && t - NET.lastSend < 4) return;
  NET.lastSig = sig; NET.lastSend = t; netSend({ t: 'pos', p: pos });
}
function connect() {
  if (NET.stop || NET.ws && NET.ws.readyState < 2) return;                 // never two at once: the older one would be told "opened on another device"
  clearTimeout(NET.timer);
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${S.code}?tab=${NET.tab}&n=${++NET.no}`);
  NET.ws = ws; NET.heard = Date.now(); NET.due = NET.heard + 15000; let opened = false;      // nothing within 15 s: try again
  ws.onopen = () => { opened = true; NET.tries = 0; };
  ws.onmessage = (e) => { NET.heard = Date.now(); NET.due = 0; if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch { return; } try { onNet(m); } catch (err) { console.error(err); } };
  ws.onclose = (e) => {
    if (NET.ws !== ws) return;
    NET.due = 0; NET.on = false; updateHud();
    if (NET.stop) return;
    if (e.code === 4000 || e.code === 4001) games.hangUp();   // the microphone must not stay on behind the message
    if (e.code === 4000) { NET.stop = true; ui.gate({ message: 'You opened this house in another tab or device. Close this one, or reload to play here.', reload: true }); return; }
    if (e.code === 4001) { NET.stop = true; ui.gate({ message: 'The host removed you from this house.', home: true }); return; }
    if (e.code === 4003) return;
    if (!opened && !NET.ever) { checkGate(); return; }
    NET.tries++; netRetry();
  };
}
function onNet(m) {
  switch (m.t) {
    case 'welcome': {
      const first = !NET.ever; NET.ever = true; NET.on = true; NET.lastSig = '';      // and say again where we are
      if (m.now) serverAhead = m.now - Date.now();
      S.me = m.you; mySlot = m.you.slot; S.room = m.room; HOUSE_NAME = m.room.title;
      S.members = new Map(m.members.map(x => [x.slot, x]));
      S.chat = m.chat; S.mail = m.mail; S.giftee = m.giftee; S.tasks = m.tasks; S.pairs = m.pairs; S.bought = !!m.you.bought; presentsAppear(true); if (m.snowman) setSnowman(m.snowman, true); setMusic(m.music?.song || 0, m.music?.at || 0);
      gameNight.set(m.night, m.champs, true); applyHouse(); setDrops(m.drops); setNameBunting(m.room.title); syncMembers();
      for (const x of m.members) { const c = bySlot.get(x.slot); if (c && x.slot !== mySlot) c.net = x.online ? x.pos : null; }
      ui.setChat(S.chat); ui.setMail(S.mail); ui.renderRoom();
      games.onWelcome(m.tables); setWins(m.wins); setGallery(m.gallery); purse(); setTimeout(backToTable, 700);
      if (m.room.phase === 'revealed') { revealNight = true; tvFinale = true; chars.forEach(refreshHat); }
      if (first) { const n = floorOf(me()?.layer || 0); if (n) goFloor(n).then(startGame, () => { leaveAt(0); startGame(); }); else startGame(); }   // you left while you were up in the tower
      else toast('Reconnected');
      if (!memberOf(mySlot).cfg) openCreator(true);
      else setTimeout(maybeAnnounce, first ? 1500 : 300);
      break;
    }
    case 'member': {
      const x = m.m, old = S.members.get(x.slot); S.members.set(x.slot, x);
      if (x.slot === mySlot) { if (creating) break; }
      const c = placeChar(x);
      if (x.slot !== mySlot) { if (!x.online) c.net = null; else if (!old && x.pos) c.net = x.pos; }
      buildStockings(); ui.renderMembers(); updateHud(); updateCamp(); if (x.slot === mySlot) purse();
      if (m.fresh && x.slot !== mySlot) { toast(`${x.name} joined the house 🎉`); chime(); }
      else if (m.back && x.slot !== mySlot) { toast(`👋 ${x.name} is online now`); chime(); }
      break;
    }
    case 'offline': { const x = S.members.get(m.slot); if (x) { x.online = false; x.seen = m.seen; const c = bySlot.get(m.slot); if (c) c.net = null; ui.renderMembers(); } break; }
    case 'lastSeen': { S.room.lastSeen = m.on; for (const x of S.members.values()) x.seen = m.seen[x.slot]; ui.renderMembers(); if (memberOf(mySlot)?.admin) toast(m.on ? 'Everyone can now see when people were last here' : 'Last seen is hidden again'); break; }
    case 'gone': { const x = S.members.get(m.slot); S.members.delete(m.slot); syncMembers(); if (x) toast(`${x.name} left the house`); break; }
    case 'pos': { const c = bySlot.get(m.slot); if (c) c.net = m.p; const x = S.members.get(m.slot); if (x && !x.online) { x.online = true; ui.renderMembers(); } break; }
    case 'say': { const c = bySlot.get(m.slot); if (c) { if (m.jump) jump(c); say(c, m.text, 2600, true); } break; }
    case 'emote': {
      const c = bySlot.get(m.slot); if (!c) break;
      if (typeof m.e === 'string' && m.e.startsWith('snow:')) { throwSnowball(c, bySlot.get(+m.e.slice(5))); break; }
      if (typeof m.e === 'string' && m.e.startsWith('move:')) { moves.start(c, m.e.slice(5)); break; }
      if (typeof m.e === 'string' && m.e.startsWith('mug:')) { c.reachT = 0.9; giveMug(c, m.e.slice(4)); break; }
      jump(c); c.waveT = 1.4; break;
    }
    case 'piano': { const c = bySlot.get(m.slot); if (c) pianoPlayed(c, m.n); break; }
    case 'table': games.onTable(m); break;
    case 'hand': games.onHand(m); break;
    case 'live': games.onLive(m); break;
    case 'extra': games.onExtra(m); break;
    case 'banter': games.onBanter(m); break;
    case 'voice': case 'ice': case 'sig': games.onVoice(m); break;
    case 'call': if (started && !show && !creating && !games.playingAt()) games.onCall(m); break;
    case 'called': toast('Everybody who is online has been called 📣'); break;
    case 'tableErr': games.onError(m); break;
    case 'wins': setWins(m); break;
    case 'gallery': setGallery(m.list); break;
    case 'coins': for (const [slot, coins, n, lucky] of m.c) { const x = S.members.get(slot); if (x) { x.coins = coins; x.luck = 0; } if (slot === mySlot) { paid = { id: m.id, round: m.round, n, lucky }; games.refresh(); purse(n); } } break;
    case 'toss': { const x = S.members.get(m.slot), c = bySlot.get(m.slot); if (x) { x.coins = m.coins; x.luck = 1; } if (m.slot === mySlot) purse(); else if (c) tossCoin(c); break; }
    case 'bought': bought(m); break;
    case 'music': setMusic(m.song, m.at, m.slot); break;
    case 'post': postLetter(); break;
    case 'snowman': setSnowman({ n: m.n, names: m.names }); break;
    case 'snowmanYou': {
      snowman.today = true; const P = me();
      if (P) { P.reachT = 0.9; say(P, `I added ${SNOW_PIECES[m.piece]}!`, 2600); }
      chime(); setTimeout(snowmanCard, 1200); break;
    }
    case 'visit': {
      const c = bySlot.get(m.slot), d = spotDefs[m.id]; if (!c || !d) break;
      if (d.act && m.id !== 'sofa') d.act(c);
      if (m.id === 'fountain') break;                         // the coin has a message of its own
      if (m.id === 'photo') { roomPhoto(m.slot); break; }
      if (m.id === 'statue') { hail(c); break; }
      if (m.id === 'cat') petCat(c);
      c.reachT = 0.9; break;
    }
    case 'wish': { const x = S.members.get(m.slot); if (x) { x.wish = m.text; buildStockings(); ui.renderMembers(); ui.wishChanged(m.slot); } break; }
    case 'chat': {
      S.chat.push(m.msg); if (S.chat.length > 200) S.chat.shift();
      ui.addChat(m.msg);
      if (m.msg.slot !== mySlot) { const c = bySlot.get(m.msg.slot); if (c) say(c, m.msg.text.length > 60 ? m.msg.text.slice(0, 57) + '…' : m.msg.text, 3200, true); pop(); }
      break;
    }
    case 'mail': {
      S.mail[m.box].push(m.msg); ui.addMail(m.box, m.msg);
      if (!m.msg.mine) {
        mailFlag.userData.up = true; chime();
        toast(m.box === 'santa' ? '📬 Your Secret Santa sent you a note!' : '📬 Your giftee wrote back!', () => ui.openDrawer('mail'));
      }
      break;
    }
    case 'drop': {
      const was = S.drops.get(m.d.id); upsertDrop(m.d); ui.dropChanged(m.d);
      if (!was && !m.d.mine && dropForMe(m.d)) { chime(); toast(`${m.d.santa ? '🎅 Your Secret Santa' : m.d.from} left you a ${m.d.kind} somewhere in the house!`, () => focusDrop(m.d), 6000); }
      else if (was && m.d.mine && m.d.status === 'done' && was.status === 'open') toast(`${m.d.doer} says they did your task ✔ Tap to check`, () => ui.dropView(m.d));
      else if (was && m.d.status === 'ok' && was.status !== 'ok' && m.d.doerSlot === mySlot) { chime(); toast('⭐ Task confirmed, you earned a star!'); burst(V(m.d.x, dropY(m.d), m.d.z), 60, 2); }
      break;
    }
    case 'bought': S.bought = !!m.on; myGiftAt = performance.now(); ui.giftChanged(); break;
    case 'gifts': {
      const before = S.room.gifts || 0; S.room.gifts = m.n; ui.giftChanged(); updateHud();
      if (m.added && m.n > before) {
        const mine = performance.now() - myGiftAt < 2000, top = V(RT.x, GFH + 0.6, RT.z);
        setTimeout(() => { burst(top, 50, 1.6, 0, GFH); chime(); }, 250);
        if (mine) { toast('🎁 Wrapped! Your present is under the tree.'); const P = me(); if (P) { jump(P); hearts(P.root.position.clone().add(V(0, 1.9, 0))); } }
        else toast(`🎁 A new present appeared under the tree! (${m.n} of ${S.members.size})`, () => visit('tree', true));
      }
      break;
    }
    case 'tasks': S.tasks = m.tasks; ui.tasksChanged(); break;
    case 'dropDel': removeDrop(m.id); ui.dropChanged({ id: m.id, deleted: true }); break;
    case 'room': {
      const was = S.room; S.room = m.room; HOUSE_NAME = m.room.title;
      if (was.look !== m.room.look) { applyHouse(); if (isGames()) { chime(); toast(isGreen() ? '☀️ The snow is melting. Summer is coming to the garden!' : '❄️ It is starting to snow at the house'); } }
      setNameBunting(m.room.title); ui.renderRoom(); updateHud(); snowDepthAcc = 0; break;
    }
    case 'kind': {                                         // the host turned it into a games house, or back into a Secret Santa house
      ui.closeAll(); cancelDrop(); if (dialogOpen()) hideCard();
      S.room = m.room; S.giftee = null; S.pairs = null; S.bought = false; S.tasks = m.tasks; S.mail = { giftee: [], santa: [] };
      revealNight = false; tvFinale = false; mailFlag.userData.up = false; setMusic(0, 0); gameNight.set(null);
      applyHouse(); setDrops(m.drops); setSnowman(m.snowman, true); presentsAppear(true); chars.forEach(refreshHat); buildStockings(); setNameBunting(m.room.title);
      ui.setMail(S.mail); ui.renderRoom(); ui.renderMembers(); updateHud(); snowDepthAcc = 0;
      if (me()) { chime(); burst(me().root.position.clone().add(V(0, 2.2, 0)), 60, 2.2); }
      toast(isGames() ? '🎲 This is a games house now. Take the lift and play!' : '🎄 This is a Secret Santa house now. The host draws the names when everybody is here.', null, 7000); break;
    }
    case 'night': gameNight.onNight(m); break;
    case 'phase': {
      const before = S.room.phase; S.room = m.room;
      if ('giftee' in m) S.giftee = m.giftee;
      if (m.phase === 'lobby' || before === 'lobby') S.bought = false;
      if (m.drops) setDrops(m.drops);
      if (m.tasks) S.tasks = m.tasks;
      if (m.mail) { S.mail = m.mail; ui.setMail(S.mail); }
      S.pairs = m.pairs || null;
      if (m.snowman) setSnowman(m.snowman); else if (m.phase !== 'revealed') snowman.names = null;
      buildStockings(); ui.renderRoom(); ui.renderMembers(); updateHud();
      if (m.phase === 'drawn' && before !== 'drawn') announceDraw(before === 'lobby' && S.room.draw > 2);
      else if (m.phase === 'lobby' && m.redraw) { revealNight = false; tvFinale = false; chars.forEach(refreshHat); toast('The host is redrawing names. Your old giftee doesn\'t count any more!', null, 6000); }
      else if (m.phase === 'revealed') playReveal(S.pairs);
      break;
    }
    case 'pin': ui.showPin(m.slot, m.pin); break;
    case 'pinNew': toast(m.slot === mySlot ? 'The host made a new PIN for you. Ask them for it before you sign in again.' : `The host made a new PIN for ${nameOf(m.slot)} 🔑`, null, 6000); break;
    case 'err': toast(m.text); if (/picked that one/.test(m.text)) openCreator(true); break;
    case 'replaced': break;
    case 'kicked': break;
    case 'locked': case 'full': case 'nohouse': case 'signin': NET.stop = m.t !== 'signin'; ui.gate({ message: m.text, signin: m.t === 'signin', home: m.t !== 'signin' }); break;
  }
}
function focusDrop(d) {
  const P = me(); if (!P || show || (busy && !offWalk())) return;
  ui.closeAll(); visit('drop:' + d.id, true);
}
async function checkGate() {
  let j = null;
  try { const r = await fetch(`/api/rooms/${S.code}`, { cache: 'no-store' }); j = await r.json(); if (!r.ok) { ui.gate({ message: j.error || 'That house does not exist.', home: true }); return; } }
  catch { ui.gate({ message: 'Could not reach the server. Check your internet and reload.', reload: true }); return; }
  if (j.canEnter) { ui.hideGate(); connect(); return; }
  gateRoom = j.room; applyHouse(); ui.gate({ room: j.room, user: j.user, googleClientId: j.googleClientId, devLogin: j.devLogin });
}

// ───────────────────────── character creator ─────────────────────────
let creatorPrev = null;
const camYaw = () => Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
function openCreator(force = false) {
  const P = me(); if (!P) return;
  creating = true; ui.closeAll(); if (P.mode === 'sit') standUp(P);
  P.path = []; creatorPrev = { zoom: camera.zoom };
  camFocus = P.root.position.clone().add(V(0, 1.0, 0)); controls.maxZoom = 8; zoomTo(innerWidth < 640 ? 7.5 : innerHeight < 500 ? 6.5 : 5.2, 0.9);
  P.yaw = P.goalYaw = camYaw();
  document.body.classList.add('creating');
  ui.creator(lookOf(memberOf(mySlot)), !!memberOf(mySlot).cfg && !force ? true : !!memberOf(mySlot).cfg);
}
function previewChar(cfg) {
  const m = memberOf(mySlot); if (!m) return;
  const c = placeChar({ ...m, cfg }); c.goalYaw = c.yaw;
}
function finishCreator(cfg) {
  creating = false; document.body.classList.remove('creating');
  camFocus = null; zoomTo(rpgZoom()); setTimeout(() => { if (!creating) controls.maxZoom = 5; }, 1500);
  if (cfg) { const m = memberOf(mySlot); m.cfg = cfg; placeChar(m); netSend({ t: 'char', cfg }); buildStockings(); jump(me()); say(me(), 'Ta-da!', 1600); }
  else placeChar(memberOf(mySlot));
  setTimeout(maybeAnnounce, 900);
}

// ───────────────────────── HUD ─────────────────────────
function updateHud() {
  if (!S.room) return;
  $('#hudName').textContent = S.room.title;
  const chip = $('#phaseChip'), ph = S.room.phase, nc = $('#nightChip');
  chip.hidden = isGames(); nc.hidden = !isGames(); if (isGames()) { nc.textContent = gameNight.chip(); gameNight.peopleChanged(); }
  chip.textContent = ph === 'lobby' ? `Waiting for the draw · ${S.members.size}/10` : ph === 'drawn' ? 'Names drawn 🤫' : 'Revealed 🎉';
  chip.className = 'chip ' + ph;
  const gc = $('#gifteeChip');
  gc.hidden = !(S.giftee && ph !== 'lobby');
  if (S.giftee) gc.replaceChildren('🎁 ', Object.assign(document.createElement('span'), { textContent: ph === 'revealed' ? `You gave to ${S.giftee.name}` : 'My giftee' }));   // the name stays off screen until you tap
  $('#net').classList.toggle('off', !NET.on);
  tvLines = tvText();
}
function tvText() {
  const r = S.room; if (!r) return isGames() ? ['HELLO'] : ['MERRY', 'CHRISTMAS'];
  if (isGames()) return gameNight.tv();
  const days = (iso) => { if (!iso) return null; const d = new Date(iso.length === 10 ? iso + 'T00:00' : iso); return Math.ceil((d - Date.now()) / 86400000); };
  const ex = days(r.exchangeAt), rv = days(r.revealAt), out = ['SECRET SANTA'];
  if (r.phase === 'lobby') out.push(`${S.members.size} / 10 HERE`);
  if (r.phase === 'drawn') out.push('SHHH…');
  if (r.phase === 'drawn' && r.gifts) out.push(`${r.gifts} / ${S.members.size} GIFTS READY`);
  if (ex !== null && ex > 0) out.push(ex === 1 ? '1 DAY TO GO' : `${ex} DAYS TO GO`);
  else if (ex === 0) out.push('GIFT DAY!');
  if (r.phase === 'drawn' && rv !== null && rv > 0 && rv !== ex) out.push(`REVEAL IN ${rv} DAY${rv === 1 ? '' : 'S'}`);
  if (r.budget) out.push(String(r.budget).toUpperCase());
  return out;
}
setInterval(() => { if (S.room) tvLines = tvText(); }, 60000);

// ───────────────────────── the DOM panels (ui.js) ─────────────────────────
const ui = createUI({
  S, C, send: netSend, toast, esc, blip, chime, dateText, night: { on: () => gameNight.on(), board: () => gameNight.board(), pick: () => gameNight.picker() },
  me: () => me(), nameOf, now: () => Date.now() + serverAhead,
  preview: previewChar, styleFace, creatorDone: finishCreator,
  beginDrop, cancelDrop,
  isPlacing: () => placing,
  focusDrop, pins, openPin: (d) => { ui.dropView(d, true); if (dropFresh(d) && markDropSeen(d)) chime(); }, visitSpot: (id) => visit(id, true),
  replayReveal: () => S.pairs && playReveal(S.pairs, true),
  groupPhoto: () => groupPhoto(),
  openCreator: () => openCreator(false),
  inviteLink: () => `${location.origin}/h/${S.code}`,
  retry: () => checkGate(),
  onSignedIn: () => { ui.hideGate(); NET.stop = false; connect(); },
  filming: (on) => { filming = on; },
  onDrawer: (open) => { document.body.classList.toggle('drawer-open', open); if (open) loungeUI.close(); },
});

// ───────── the night sky, for whoever sits down on the star deck ─────────
let stars = null; const upHere = (c) => c.layer === 1 && c.root.position.x < -7.6;              // on the star deck or its stairs: never hidden together with the upper floor
function newStars() {
  return createStargaze({ renderer, makeChar, lite: LOWEND, reduced: REDUCED, deck: STAR, now: () => games.now(), me: () => me().root.position, chime, toast, getUp: () => { const P = me(); if (P?.mode === 'sit') standUp(P); else stars.close(); }, chat: () => ui.toggleDrawer('chat'),
    people: () => chars.filter(c => c.member && c.mode === 'sit' && upHere(c)).map(c => ({ slot: c.slot, key: JSON.stringify([c.cfg, c.hat.visible]), look: c.cfg, hat: c.hat.visible, x: c.root.position.x, z: c.root.position.z })),
    wish: () => { chime(); const P = me(); if (P) say(P, 'I caught a shooting star! 🌠', 3200); toast('You caught it! Close your eyes and make a wish.', null, 4000); } });
}
let STAGE = null;                                          // the engine for action games (stage.js), loaded with the first one
let tabletop = null;                                       // the cards and boards lying on the tables of the Game Hall, once you have been there
const games = createGames({
  S, C, send: netSend, toast, chime, blip, pop, nameOf,
  say: (slot, text) => { const c = bySlot.get(slot); if (c) say(c, text, 2200, true); },
  atTable: (id) => atTable() === id, face: faceOf, look: (slot) => { const m = S.members.get(slot); return m ? lookOf(m) : null; }, touch: TOUCH, invite, join: joinGame, television: () => loungeUI.tv(),
  sound: { on: () => !muted, hz: NOTE_HZ, carols: () => songsHere().map(i => CAROLS[i]), tone: (f, wait, dur, type, gain) => { if (!muted) tone(f, ac().currentTime + wait, dur, type, gain); }, ctx: ac },
  stage: { load: async () => { STAGE ||= (await import('./stage.js?v=26')).createStage({ renderer, environment: scene.environment, makeChar, lite: LOWEND, reduced: REDUCED, music: (on) => { perf.calmUntil = performance.now() + 5000; if (on) resize(); else { ui.closeDrawer(); loungeUI.close(); } } }); }, open: (...a) => STAGE.open(...a) },
  standUp: () => { const P = me(); if (P && P.mode === 'sit') standUp(P); else games.getUp(); },
  onOpen: (open) => { document.body.classList.toggle('game-open', open); if (!show && !creating) zoomTo(rpgZoom() * (open && atTable() ? (innerWidth < 640 ? 1.15 : 1.7) : 1), 0.8); },
  begins: () => { ui.closeDrawer(); loungeUI.close(); },
  changed: (id, pub) => { tabletop?.show(id, pub); tableOf(id)?.set?.(pub); lift?.refresh(); gameNight.airChanged(); },
  paid: (id, round) => (paid && paid.id === id && paid.round === round ? paid : null),
  won: () => { const P = me(); if (!P) return; burst(P.root.position.clone().add(V(0, 2.2, 0)), 120, 2.4); if (isGames()) fanfare(); else jingleBells(); },
});

// ───────────────────────── a games house: the games board, the Game night, and how the house looks ─────────────────────────
const gameNight = createGameNight({
  S, C, panel: ui.panel, send: netSend, toast, blip, chime, invite, nameOf, face: faceOf, lift: () => lift.show(), onAir: () => games.onAir(), ceremony: crownShow,
  online: () => [...S.members.values()].filter(m => m.online || m.slot === mySlot).length, hostSlot: () => [...S.members.values()].find(m => m.admin)?.slot ?? 0,
  justPlayed: (id) => !!id && !!games.table(id)?.players.includes(mySlot), free: () => started && !show && !creating && !dialogOpen() && !ui.modalOpen() && !games.playingAt() && !loungeUI.isOpen() && !lift.isOpen(),
  join: (id) => { if (!started || show || creating || stayInGame()) return; const P = me(); $('#invite').classList.add('hidden'); games.endPlay(); if (atTable() && atTable() !== id) standUp(P); joinGame(id); },      // up from the last game, and off to the next
  changed: (n, champs, what) => { if (what !== 'end') chars.forEach(refreshCrown); if (S.room) updateHud(); signIn = 0; },
});
LAND.stone = PLAZA.stone; LAND.trod = FIRECAMP.trod;
const looks = createLooks({ THREE, V, scene, mat, box, rbox, cyl, sph, rod, canvasTex, MAT, RT, GFH, C, S, MAILBOX, pinTex, lightStrings, nameOf,
  santa: [treeG, stockG, adventG, mailG, garlandG], tag: (g, id) => g.traverse(o => { if (o.isMesh) { o.userData.spot = id; pickables.push(o); } }), fairyMats: () => new Set(fairy.filter(f => f.light).map(f => f.light.material)),
  garden: { scene, canvasTex, LAND, PL, piles: pileSpots, gnome: [3.0, PL + 1.5, 0.5], bed: [SNOWMAN.x, SNOWMAN.z], lite: LOWEND,
    free: (x, z) => Math.max(Math.abs(x), Math.abs(z)) > PL + 0.25 && !PLAZA.onPlaza(x, z) && !PLAZA.inHall(x, z, 1.7) && !(x > -17.8 && x < -9.2 && z > 2.4 && z < 11) && !onCamp(x, z) },
  thaw: { scene, renderer, camera, snowmen: [LAND.snowman, snowmanG], ice: icePlaces, lite: LOWEND, ground: (x, z) => heightAt(0, x, z) ?? 0, drip: () => dripSound() },
  here: () => { const p = me()?.root.position; perf.calmUntil = performance.now() + 15000; return p ? [p.x, p.z] : [0, 6]; },
  floors: () => (TOWER.api ? [...Array(9).keys()].filter(n => n && TOWER.api.has(n)).map(n => TOWER.api.floor(n).scene) : []),
  colorOf: (slot) => { const m = memberOf(slot); return m ? lookOf(m).shirt : '#c9c2b8'; }, night: () => gameNight.get(), champs: () => gameNight.champs(), champNames: (w) => gameNight.names(w), onAir: () => games.onAir() });
// after the house has arrived, and every time the host changes what kind of house it is or how it looks
let houseKey = '';
function applyHouse() {
  const key = isGames() + '/' + isGreen(); if (!houseNow() || key === houseKey) return; const live = !!houseKey && !REDUCED && !TOWER.at, kind = houseKey.split('/')[0] !== String(isGames()); houseKey = key;
  document.body.classList.toggle('thaw', live); document.body.classList.toggle('games', isGames()); document.body.classList.toggle('green', isGreen()); if (kind) setBanner(); looks.set(isGames(), isGreen(), live); adventRefresh(true); pinKey = signKey = ''; pinIn = signIn = 0;
  for (const id of spotIds) { const d = spotDefs[id], m = d.markerSprite; if (m && d.only && id !== 'advent') m.visible = !spotOff(id) && (d.special || !poked.has(id)); }
  $('.brand .kicker').firstChild.nodeValue = isGames() ? 'games house ' : 'secret santa house '; setHint(); TOWER.place?.arrive(night, isGreen());
}

// ───────────────────────── the lift and the floors of the tower ─────────────────────────
// Every floor is a world of its own. Riding = shut the doors on the screen, build that floor if it is your first time there, put you in
// front of its lift, and open the doors again. Your friends see your floor number and find you there.
const liftNo = $('#liftAt');
function goFloor(n) {                                       // makes floor n the world on this screen; builds it the first time
  if (!n) { leaveAt(0); return Promise.resolve(); }
  return (TOWER.api ? Promise.resolve() : import('./tower.js?v=26').then(m => { TOWER.api ||= m.createTower({ C, environment: scene.environment, lite: LOWEND }); })).then(() => {
    const fresh = !TOWER.api.has(n), f = TOWER.api.floor(n); if (fresh) { furnish(f); looks.dress(f.scene); } leaveAt(n, f);
  });
}
// the best builds from Build It Together hang in the Art Studio. The painter comes with the game, so it is only loaded when somebody goes there
let mini = null;
async function setGallery(list) { if (list) S.gallery = list; const f = TOWER.api?.has(3) && TOWER.api.floor(3); if (!f) return; try { mini ||= (await import('./play/build.js?v=26')).mini; } catch { return; } f.setGallery(S.gallery || [], mini); loungeUI.refresh(); }
function furnish(f) {                                       // things you can walk up to on a new floor: the game stands and its lift
  f.art.forEach((o, i) => { const id = 'gallery' + i, at = (a, b) => (i ? [b, a] : [a, b]); spotDefs[id] = { id, group: o, L: f.L, extra: true, stand: at(-5.35, 2.25), look: i ? [2.25, 2, -6.3] : [-6.3, 2, 2.25], marker: i ? [2.25, 3.15, -5.9] : [-5.9, 3.15, 2.25], area: i ? [1.2, 3.3, -6.2, -5.7] : [-6.2, -5.7, 1.2, 3.3], action: 'Look at the gallery', use: () => loungeUI.gallery() }; o.userData.spot = id; pickables.push(o); spotIds.push(id); addMarker(id, f.scene); });
  if (f.art.length) setGallery();
  if (f.n === 8) newYear.furnish(f.scene, LOWEND);
  for (const t of f.tables) {
    const id = tableSpot(t.id), I = C.games[t.id], [x, z] = t.c;
    spotDefs[id] = { id, group: t.hit, L: f.L, special: true, game: t.id, soon: !!I.soon, seats: I.soon ? null : t.seats, stand: t.seats[0].app, look: [x, 0.9, z], marker: [x, 2.35, z], area: [x - 1.35, x + 1.35, z - 1.35, z + 1.35], action: I.soon ? I.name : `Play ${I.name}` };
    for (const o of [t.hit, t.sprite]) { o.userData.spot = id; pickables.push(o); } spotIds.push(id); ALL_SEATS.push(...t.seats); t.set(games.table(t.id));
  }
  const real = f.tables.filter(t => t.real);
  if (real.length) {
    tabletop = createTabletop({ tables: real, mat, canvasTex, chairOf: (slot, t) => {
      const c = bySlot.get(slot); if (!c || c.mode !== 'sit' || c.layer !== t.L) return -1;
      const p = c.root.position; return t.seats.findIndex(s => Math.hypot(s.seat[0] - p.x, s.seat[1] - p.z) < 0.3);
    } }); tabletop.floor = f.n; for (const t of real) tabletop.show(t.id, games.table(t.id));
  }
  const id = 'lift_' + f.n, [x, , z] = f.look; spotDefs[id] = { id, group: f.portal.root, L: f.L, special: true, lift: true, stand: f.stand, look: f.look, marker: f.marker, area: [x - 0.9, x + 0.9, z - 0.9, z + 0.9], action: 'Take the lift' };
  f.portal.root.traverse(o => { if (o.isMesh) { o.userData.spot = id; pickables.push(o); } }); spotIds.push(id); addMarker(id, f.scene); f.setScores(TOWER.wins);
}
function leaveAt(n, f = null) {                              // switch the picture over
  const old = TOWER.place; if (old && old !== f) { old.sun.shadow.map?.dispose(); old.sun.shadow.map = null; }
  TOWER.at = n; TOWER.place = f; const here = sceneNow(); for (const q of cp) q.life = 0; for (const q of floaters.splice(0)) { q.s.removeFromParent(); q.s.material.dispose(); }
  here.add(conf); (f?.roof ? here : scene).add(snow); setHover(null); near = null; f?.arrive(night, isGreen()); chars.forEach(showChar);
  document.body.classList.toggle('in-tower', !!n); document.body.classList.toggle('roof-top', !!f?.roof); $('#bgTower').style.setProperty('--c', f ? f.color : '#333'); liftNo.textContent = n || 'G';
}
function stepOut(n) {                                       // stand in front of the lift on floor n
  const P = me(); if (!P) return; P.path = []; P.onArrive = null; P.mode = 'idle'; P.seat = null;
  const f = TOWER.place, i = P.slot % 5 - 2, [x, z] = f ? f.landing(P.slot) : [LIFT.stand[0] + i * 0.42, LIFT.stand[1] + (P.slot > 4 ? 0.55 : 0)];
  P.layer = f ? f.L : 0; P.root.position.set(x, 0, z); settle(P); P.yaw = P.goalYaw = f ? Math.PI / 4 : 0.35; P.lx = NaN; P.net = null;
  const T = f ? towerFocus(P.root.position) : HOME.clone().lerp(V(x, P.root.position.y + 1, z), 0.85); camera.position.add(T.clone().sub(controls.target)); controls.target.copy(T); showChar(P); netTick(clock.elapsedTime + 1);
}
async function rideTo(n, kept = false) {                     // kept = you are going back to a game you were in
  const P = me(); if (!P || !started || show || creating || lift.riding() || (busy && !kept && !offWalk())) return false; if (!kept && stayInGame()) return false;
  if (P.mode === 'sit') standUp(P); P.path = []; P.onArrive = null; loungeUI.close(); if (games.isOpen()) games.hide(); ui.closeAll(); if (dialogOpen()) { cardClose = null; hideCard(); }
  busy = true; let ok = true; const roofLine = C.floors[8].plain ||= C.floors[8].line; C.floors[8].line = newYear.tonight() ? 'Countdown and fireworks at midnight!' : roofLine;
  try {
    await lift.ride(TOWER.at, n, async () => { if (show) return; await goFloor(n); if (show) return comeHome(); stepOut(n); renderer.compile(sceneNow(), camera); renderer.render(sceneNow(), camera); });
    const door = TOWER.place ? TOWER.place.portal : PLAZA.portal; door.needle(n); door.open(1); setTimeout(() => door.open(0), 1700);
  } catch (e) { ok = false; toast('That floor did not load. Check your internet and try again.'); }
  perf.calmUntil = performance.now() + 4000; if (show) return false; busy = false; zoomTo(rpgZoom(), 0.6); return ok;
}
function comeHome() {                                       // the big moments happen in the house: everybody who is up in the tower comes down
  lift.close(); loungeUI.close(); if (me()?.mode === 'sit') standUp(me()); games.endPlay(); games.hide();       // also out of a game that fills the screen, or the show would run behind it
  for (const c of chars) if (c.layer > 1) { c.path = []; c.onArrive = null; c.mode = 'idle'; c.seat = null; c.layer = 0; const [x, z] = SPAWN[c.slot % SPAWN.length]; c.root.position.set(x, 0, z); c.lx = NaN; settle(c); } if (TOWER.at) leaveAt(0); else chars.forEach(showChar);
}
function setWins(w) { S.wins = w; TOWER.wins = w?.by || {}; for (const f of TOWER.api?.built() || []) f.setScores(TOWER.wins); }
const towerFocus = (p) => { const u = (p.x - p.z) * (innerWidth < 640 ? 0.17 : 0.3), v = (p.x + p.z) * 0.36; return V(v + u + 0.35, 1.0, v - u + 0.35); };      // mostly the middle of the room, leaning towards you
const lift = createLift({
  C, S, reduced: REDUCED, floor: () => TOWER.at, seated: (id) => games.table(id)?.seats.length || 0,
  people: () => [...S.members.values()].filter(m => m.online || m.slot === mySlot).map(m => ({ n: floorOf(bySlot.get(m.slot)?.layer || 0), color: lookOf(m).shirt, me: m.slot === mySlot, name: m.name })).sort((a, b) => b.me - a.me),
  click: blip, go: (n) => rideTo(n), onOpen: (open) => { document.body.classList.toggle('lift-open', open); },
  stay: (n) => { const P = me(), p = P?.root.position; if (!n && P && !PLAZA.inHall(p.x, p.z)) rideTo(0); },
  sound: (what, s) => { if (muted) return; const a = ac(), t = a.currentTime; if (what === 'ding') { tone(1318, t, 0.7, 'sine', 0.06); tone(1047, t + 0.18, 0.9, 'sine', 0.05); } else if (what === 'shut') { tone(150, t, 0.18, 'triangle', 0.05); tone(90, t + 0.34, 0.16, 'sine', 0.09); }
    else { const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(82, t); o.frequency.linearRampToValueAtTime(110, t + s * 0.4); o.frequency.linearRampToValueAtTime(84, t + s); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.035, t + 0.15); g.gain.linearRampToValueAtTime(0.0001, t + s); o.connect(g).connect(a.destination); o.start(t); o.stop(t + s + 0.05); } },
});
$('#liftBtn').onclick = () => { if (!started || show || creating) return; if (lift.isOpen()) { lift.close(); return; } if (stayInGame()) return; ui.closeAll(); lift.show(); };

// ───────────────────────── the common room: what happens when you use the things in it ─────────────────────────
function giveMug(c, id) {                                   // a mug in the left hand; it is empty after four minutes. No id = put it back
  if (c.mug) { c.mug.g.removeFromParent(); c.mug.g.traverse(o => o.geometry?.dispose()); c.mug = null; }
  const d = DRINKS.find(q => q.id === id); if (!d) return;
  const b = batch(), g = new THREE.Group(); mugShape(b, 0, -0.075, 0, d.cup, d.drink, d.top, 1.8, 2.4); b.done(g, { cast: false }); g.traverse(o => { if (o.isMesh) o.userData.char = c.idx; }); g.position.set(0, -0.03 - c.reach, 0.075);
  const arm = c.arms.find(a => a.s < 0); arm.elbow.add(g); c.mug = { g, arm, id, left: 240, sip: 2.5, s: 0, sx: arm.sh.rotation.x, ex: arm.elbow.rotation.x, puff: 0 };
}
function holdMug(c, dt) {
  const m = c.mug, a = m.arm, K = Math.min(1, dt * 9); if ((m.left -= dt) <= 0) { giveMug(c, null); return; }
  if ((m.sip -= dt) < -1.6) m.sip = 7 + Math.random() * 10; const s = m.s = m.sip < 0 ? Math.sin(-m.sip / 1.6 * Math.PI) : 0;
  m.sx = lerp(m.sx, -0.5 - s * 0.6, K); m.ex = lerp(m.ex, -1.2 - s * 0.75, K);
  a.sh.rotation.x = m.sx; a.elbow.rotation.x = m.ex; a.sh.rotation.z = a.s * (0.08 - s * 0.3); m.g.rotation.x = -(m.sx + m.ex) - s * 0.5;
  if (!TOWER.at && c.root.visible && (m.puff -= dt) <= 0) { m.puff = 0.45 + Math.random() * 0.3; const p = m.g.getWorldPosition(V()); p.y += 0.14; puff(p, V((Math.random() - 0.5) * 0.04, 0.22, (Math.random() - 0.5) * 0.04), 1.9, 0.07, 1.1, STEAM, 0.75, 0.15); }
}
let pianoAt = -1e9;
const pianoHits = (c) => (c.hits ||= [0, 0]);
function pianoPlayed(c, list, mine = false) {               // somebody plays: their hands move, notes float up, and you hear it if you are close enough
  if (!Array.isArray(list)) return; c.pianoT = 3; const P = me(), q = P?.root.position, [px, pz] = ROOM.at.piano, here = P && P.layer === 0 && !TOWER.at && !STAGE?.on();
  const vol = !here ? 0 : inRoom() ? 1 : clamp(1 - (Math.hypot(q.x - px, q.z - pz) - 4) / 14, 0, 0.6); if (vol > 0) pianoAt = performance.now(); if (!mine) loungeUI.hear(list, vol);
  for (let i = 0; i + 1 < list.length; i += 2) { const m = +list[i]; setTimeout(() => { pianoHits(c)[m % 2] = 0.2; if (here && (i < 6)) floater(m % 2 ? noteTex : noteTex2, V(px + 0.6, 1.45, pz + clamp((72 - m) / 24, -0.7, 0.7)), V(0.12 + Math.random() * 0.2, 0.6 + Math.random() * 0.3, (Math.random() - 0.5) * 0.3), 2.2, 0.17 + Math.random() * 0.06, c.cfg?.shirt || '#d94141'); }, Math.max(0, +list[i + 1] || 0)); }
}
function playArms(c, dt, t) {
  c.pianoT -= dt; const h = pianoHits(c), k = c.pianoArm ||= [0, 0]; c.arms.forEach((a, i) => { h[i] = Math.max(0, h[i] - dt); const hit = Math.sin(h[i] / 0.2 * Math.PI); k[i] = lerp(k[i], 1, Math.min(1, dt * 6)); a.sh.rotation.x = lerp(-0.35, -0.68, k[i]) + hit * 0.1; a.elbow.rotation.x = -0.78 + hit * 0.34; a.sh.rotation.z = a.s * (0.02 + Math.sin(t * 0.9 + i * 2) * 0.07); }); if (c.pianoT <= 0) c.pianoArm = null;
}
function petCat(c) {
  ROOM.pet(); c.reachT = 0.9; const [x, z] = ROOM.at.cat; if (TOWER.at || STAGE?.on()) return; hearts(V(x, 0.75, z)); const P = me(); if (muted || !P || !AC || Math.hypot(P.root.position.x - x, P.root.position.z - z) > 7) return;
  const a = AC, t = a.currentTime, o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(); o.type = 'sawtooth'; o.frequency.value = 27; f.type = 'lowpass'; f.frequency.value = 340; g.gain.setValueAtTime(0.0001, t); for (const [at, v] of [[0.5, 0.16], [1.2, 0.04], [1.8, 0.16], [2.6, 0.04], [3.2, 0.12], [4, 0.0001]]) g.gain.linearRampToValueAtTime(v, t + at); o.connect(f).connect(g).connect(a.destination); o.start(t); o.stop(t + 4.1);
}
// what the notice board says
function inDays(iso) { const d = new Date(iso.length === 10 ? iso + 'T00:00' : iso), a = new Date(); const n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5); return n < 0 ? 'was ' + (n === -1 ? 'yesterday' : `${-n} days ago`) : n === 0 ? 'is today!' : n === 1 ? 'is tomorrow!' : `is in ${n} days`; }
function newsNow() {
  const r = S.room || {}, all = [...S.members.values()], on = all.filter(m => m.online || m.slot === mySlot), rows = [], where = new Map();
  if (isGames()) { rows.push(...gameNight.news()); const ny = newYear.news(); if (ny) rows.push(ny); }
  else { rows.push(r.phase === 'drawn' ? ['🎁', `${r.gifts || 0} of ${all.length} gifts are ready`] : r.phase === 'revealed' ? ['🎅', 'The big secret is out!'] : ['🎩', 'The names are not drawn yet']);
  if (r.revealAt && r.phase !== 'revealed') rows.push(['⏰', `The big reveal ${inDays(r.revealAt)}`]); if (r.exchangeAt) rows.push(['📅', `The gift exchange ${inDays(r.exchangeAt)}`]); const ny = newYear.news(); if (ny) rows.push(ny); }
  for (const m of on) { const c = bySlot.get(m.slot), p = c?.root.position, n = floorOf(c?.layer || 0), k = n ? C.floors[n].name : c?.layer === 1 ? 'Upstairs in the house' : p && PLAZA.inHall(p.x, p.z) ? C.floors[0].name : 'The house and garden'; where.set(k, [...(where.get(k) || []), m.name]); }
  for (const [k, names] of [...where].sort((a, b) => b[1].length - a[1].length).slice(0, 3)) rows.push(['📍', `${k}: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` +${names.length - 3}` : ''}`]);
  return { rows, notes: S.chat.slice(-3).map(m => ({ name: nameOf(m.slot), text: m.text, color: memberOf(m.slot) ? lookOf(memberOf(m.slot)).shirt : '#999999' })) };
}
// the television: every table where something is going on is a channel, five seconds each
let tvIn = 0, tvTick = 0, tvCh = 0;
function watchTV(dt) {
  if ((tvIn -= dt) > 0) return; tvIn = 1; const who = (slot) => ({ name: nameOf(slot), color: memberOf(slot) ? lookOf(memberOf(slot)).shirt : '#c9c2b8', pic: picOf(slot) }), air = games.onAir(), top = (S.wins?.list || []).slice(0, 3), on = air.filter(a => a.live).length;
  const list = air.length ? air.map(a => ({ kind: 'game', live: a.live, icon: a.icon, name: a.name, floor: a.floor.n, color: a.floor.color, ink: a.floor.ink, who: a.who.map(who) })) : [{ kind: 'card' }, ...(top.length ? [{ kind: 'top', who: top.map(w => ({ ...who(w.slot), name: w.name, wins: w.wins })) }] : [])];
  if (++tvTick % 5 === 0) tvCh++; tvCh %= list.length; ROOM.watch(list[tvCh], tvCh, list.length, on ? `${on} ${on === 1 ? 'game' : 'games'} on` : '');
}
// ───────────────────────── coins: a win pays ten, playing pays two. They go into the fountain or the little shop ─────────────────────────
let paid = null;                                            // what my last game paid: { id, round, n, lucky }
function purse(plus = 0) {
  const m = memberOf(mySlot), e = $('#coinChip'); if (!m) return; e.hidden = false; e.querySelector('b').textContent = m.coins || 0; e.classList.toggle('lucky', !!m.luck); e.setAttribute('aria-label', `You have ${m.coins || 0} coins${m.luck ? ' and good luck' : ''}. Open the little shop`);
  if (plus) { e.dataset.plus = `+${plus}`; e.classList.remove('up'); void e.offsetWidth; e.classList.add('up'); if (!muted) { const t = ac().currentTime + 0.25; tone(988, t, 0.09, 'triangle', 0.07); tone(1319, t + 0.09, 0.4, 'triangle', 0.07); } } loungeUI.refresh();
}
$('#coinChip').onclick = () => { if (!started || show || creating) return; ui.closeAll(); loungeUI.shop(); };
const flair = createFlair({ sceneNow, reduced: REDUCED, px: () => renderer.domElement.height * camera.zoom / (camera.top - camera.bottom), hidden: (c) => c.layer === 1 && upperFade.op < 0.5 && !upHere(c),
  sound: (what) => { if (muted || !AC) return; const t = AC.currentTime; if (what === 'up') { for (let i = 0; i < 5; i++) tone(700 + i * 130, t + i * 0.06, 0.08, 'sine', 0.012); } else { tone(62 + Math.random() * 30, t, 0.55, 'triangle', 0.11); for (let i = 0; i < 7; i++) tone(1500 + Math.random() * 2600, t + 0.12 + Math.random() * 0.6, 0.05, 'sine', 0.012); } } });
// the countdown and the fireworks on New Year's Eve
const newYear = createNewYear({ now: () => Date.now() + Math.max(serverAhead, games.now() - Date.now() || -1e15), tz: () => S.room?.tz ?? new Date().getTimezoneOffset(), floor: () => TOWER.at, ready: () => started && !!me(), busy: () => !!show || creating || !!STAGE?.on() || lift.riding(), reduced: REDUCED, toast,
  tone: (f, wait, dur, type, gain) => { if (!muted && !filming) tone(f, ac().currentTime + 0.01 + wait, dur, type, gain); }, caption: (text, ms) => showCaption(esc(text), ms), ride: () => rideTo(8), zoom: (k) => { skyZoom = k; if (TOWER.at === 8 && !show && !creating && !busy && !games.isOpen()) zoomTo(rpgZoom(), 1.6); },
  cheer: () => { for (const c of chars) { moves.start(c, 'cheer'); if (c.root.visible) burst(c.root.position.clone().add(V(0, 2.4, 0)), 26, 2); } }, boom: () => { for (let i = 0; i < 6; i++) setTimeout(() => flair.show(viewNow(), TOWER.at === 8, false), i * 130); },
  dark: () => TOWER.place?.arrive(1), shell: (roof, end) => flair.show(viewNow(), roof, end), write: (text) => flair.write(viewNow(), text, TOWER.at === 8) });
function viewNow() { const r = new THREE.Vector3(), u = new THREE.Vector3(), f = new THREE.Vector3(); camera.matrixWorld.extractBasis(r, u, f); const h = (camera.top - camera.bottom) / camera.zoom; return { o: controls.target.clone(), r, u, f: f.negate(), h, w: h * innerWidth / innerHeight }; }
function bought(m) {                                        // somebody bought something, or switched something of theirs on or off
  const x = S.members.get(m.slot), mine = m.slot === mySlot, c = bySlot.get(m.slot); if (!x) return; x.coins = m.coins; x.has = m.has; if (mine) purse(); updateCamp(); moves.refresh(); if (!m.fresh) return;
  const busyNow = STAGE?.on() || show || creating; const item = SHOP.find(i => i.id === m.id) || {};
  if (item.kind === 'corner') {                             // for a corner by the fire: stay in the picture, some sparkle over it
    const p = FIRECAMP.plots[m.slot]; if (p && !TOWER.at && !STAGE?.on()) burst(V(p.mid[0], 1.6, p.mid[1]), 60, 1.8, 0, 0); if (!mine) { if (!busyNow) toast(`${x.name} decorated their corner by the fire 🔥`, () => visit('corner' + m.slot)); return; }
    chime(); if (loungeUI.at() !== 'corner') toast(`${item.name}: it is in your corner by the bonfire now`, () => decorate(), 7000); return;
  }
  if (mine) { loungeUI.close(); chime(); }
  if (item.kind === 'move') { if (mine) { setTimeout(() => moves.play(m.id), 500); toast(`You can do it any time now: press ${TOUCH ? '💃' : 'G or 💃'}`, null, 5000); } if (c) say(c, `I learned ${item.name}!`, 3000); return; }
  if (m.id === 'cocoa') { chars.forEach((q, i) => setTimeout(() => { giveMug(q, 'cocoa'); q.reachT = 0.6; }, 250 + i * 160)); if (!busyNow) toast(mine ? 'Cocoa for everyone! ☕' : `${x.name} bought cocoa for everyone! ☕`); if (c) say(c, 'Cocoa for everyone!', 2800); return; }
  if (m.id === 'sky') { if (busyNow) return; flair.fireworks(me().root.position); toast(mine ? 'Look up! 🎆' : `${x.name} bought fireworks for everyone! 🎆`); return; }
  if (c) { say(c, { gold: 'Look, my name is golden!', trail: 'I am made of stardust!', pet: 'Meet my penguin!' }[m.id] || 'Look what I got!', 3200); if (c.root.visible) burst(c.root.position.clone().add(V(0, 1.8, 0)), 70, 2); }
}
// your own corner: walk there and choose, with a close look at it
function decorate() { if (mySlot >= 0) visit('corner' + mySlot, true); }
function lookAtCorner(open) {                                // the sheet covers the bottom of the screen, so the corner goes in the upper part
  const p = FIRECAMP.plots[mySlot]; if (show || !p) return; if (!open) { if (camFocus?.corner) { camFocus = null; zoomTo(rpgZoom(), 0.7); } return; }
  const z = innerWidth < 640 ? 3.1 : innerHeight < 500 ? 2.6 : 2.7, tall = (camera.top - camera.bottom) / z; camFocus = V(p.mid[0], 0.8 - tall * (innerHeight < 500 ? 0 : 0.2), p.mid[1]); if (innerHeight < 500) { camFocus.x += tall * 0.42; camFocus.z -= tall * 0.42; } camFocus.corner = true; zoomTo(z, 0.7);
}
function sitCorner() { const P = me(), s = P && freeSeat(FIRECAMP.plots[mySlot].seats); if (!P || P.layer !== 0 || TOWER.at) return; if (!s) { toast('Your bench is full!'); return; } sit(P, s); say(P, ['My own little corner…', 'Come and sit with me!', 'So warm here.'][Math.random() * 3 | 0], 2400); }
const moves = createMoves({ me: () => me(), now: () => games.now(), jump, standUp, dancers: () => (STAGE?.on() ? [] : chars.filter(c => c.root.visible)), has: () => memberOf(mySlot)?.has || {}, send: (id) => netSend({ t: 'emote', e: 'move:' + id }), shop: () => { loungeUI.shop(); },
  can: (M) => started && !show && !creating && !busy && !STAGE?.on() && !lift.isOpen() && !lift.riding() && !(M && !M.sit && me()?.mode === 'sit' && stayInGame()),
  busy: () => muted || filming || !AC || AC.state !== 'running' || games.quiet() || performance.now() - pianoAt < 5000 || (!!CAROLS[musicSong] && !TOWER.at), tone: (f, dur, type, gain) => tone(f, ac().currentTime + 0.01, dur, type, gain),
  note: (c) => { const p = c.root.position; floater(Math.random() < 0.5 ? noteTex : noteTex2, V(p.x + (Math.random() - 0.5) * 0.9, p.y + 1.5, p.z + (Math.random() - 0.5) * 0.9), V((Math.random() - 0.5) * 0.3, 0.55 + Math.random() * 0.3, 0), 1.9, 0.18 + Math.random() * 0.08, ['#d94141', '#2f8a4e', '#d6a64a', '#5a8fd6'][Math.random() * 4 | 0]); },
  landed: (c) => { if (TOWER.at && !TOWER.place?.roof) return; const p = c.root.position; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; puff(V(p.x + Math.cos(a) * 0.5, p.y + 0.12, p.z + Math.sin(a) * 0.5), V(Math.cos(a) * 0.5, 0.25, Math.sin(a) * 0.5), 0.9, 0.2, 1.4, STEAM, 0.8, 0.1); } },
  angel: (c) => { const p = c.root.position; if (c.layer !== 0 || TOWER.at || p.y > 0.06 || indoorAt(c)) return; const o = angels.find(q => !q.visible) || angels[0]; o.position.set(p.x, 0.02, p.z); o.rotation.set(-Math.PI / 2, 0, c.yaw + Math.PI); o.userData.t = 75; o.visible = true; angels.push(angels.splice(angels.indexOf(o), 1)[0]); } });
let newsIn = 0, steamIn = 0, logIn = 0;
function updateRoom(dt) {
  const P = me(), p = P?.root.position; if (!p || P.layer !== 0 || !PLAZA.inHall(p.x, p.z, 6)) return;
  if ((newsIn -= dt) <= 0) { newsIn = 3; ROOM.drawBoard(newsNow()); } watchTV(dt);
  if ((steamIn -= dt) <= 0) { steamIn = 0.15 + Math.random() * 0.1; const [x, y, z, w] = ROOM.steam[Math.random() * ROOM.steam.length | 0]; puff(V(x + (Math.random() - 0.5) * w * 0.4, y, z), V((Math.random() - 0.5) * 0.05, 0.24, 0.03), 2.3, 0.08, 1.2, STEAM, 0.8, 0.1); }
  const d = Math.hypot(p.x - ROOM.fire[0], p.z - ROOM.fire[2]); if (d < 6 && !document.hidden && (logIn -= dt) <= 0) { logIn = 0.06 + Math.random() * Math.random() * 0.7; crackle(0.08 * (1 - d / 6)); }
}
// a photo of whoever is in the room, exactly as they stand (or jump). Everybody there gets it, and it goes in the frame over the fire.
let photoBusy = false;
async function roomPhoto(slot) {
  if (photoBusy || show || creating || !started) return; photoBusy = true; const { el: num, fl } = photoBits();
  try {
    if (!inRoom()) toast(`📸 ${nameOf(slot)} is taking a group photo in the common room. Run!`, () => rideTo(0), 6500);
    for (let i = 8; i > 0; i--) {
      if (show || STAGE?.on()) return; const here = inRoom();
      if (here && i > 3) showCaption(`📸 Get in front of the fire! ${i}…`, 1100); num.textContent = here && i <= 3 ? i : ''; num.className = here && i <= 3 ? 'show' : '';
      if (here && !muted) tone(i === 1 ? 880 : 660, ac().currentTime, 0.12, 'sine', i > 3 ? 0.02 : 0.05); if (i === 1) for (const c of chars) if (inRoom(c) && c.jumpT <= 0) c.waveT = 1.8;
      await wait(850); num.className = ''; await wait(150);
    }
    num.textContent = ''; if (!inRoom() || show || STAGE?.on() || games.isTall()) return;
    const there = chars.filter(c => inRoom(c)).map(c => c.member?.name).filter(Boolean), shot = await grabFrame(() => {
      const w = renderer.domElement.width / renderer.domElement.height, half = 27 * Math.PI / 180, cam = new THREE.PerspectiveCamera((w >= 1 ? half : Math.atan(Math.tan(half) / w)) * 360 / Math.PI, w, 0.1, 80), was = hallFade.op;
      cam.position.copy(ROOM.eye); cam.lookAt(ROOM.aim); hallFade.op = 1; hallFade.target = 1; applyFade(hallFade, 0); for (const id of spotIds) if (spotDefs[id].markerSprite) spotDefs[id].markerSprite.material.opacity = 0; renderer.render(scene, cam); hallFade.op = was; hallFade.target = 0; applyFade(hallFade, 0);
    });
    fl.className = 'go'; setTimeout(() => fl.className = '', 450); if (!muted) { crackle(0.9); tone(1600, ac().currentTime, 0.06, 'square', 0.02); }
    const g = shot.getContext('2d'); g.globalCompositeOperation = 'destination-over'; g.fillStyle = night > 0.5 ? '#141a3c' : '#a9cdea'; g.fillRect(0, 0, shot.width, shot.height); ROOM.hang(shot);
    const card = await photoCard(shot, there); await wait(900); if (!show && !STAGE?.on()) showPhoto(card);
  } finally { num.className = ''; photoBusy = false; }
}
const loungeUI = createLoungeUI({
  get carols() { return songsHere().map(i => CAROLS[i]); }, reduced: REDUCED, ac, sound: () => !muted, send: netSend, played: (m) => { const P = me(); if (P) pianoPlayed(P, [m, 0], true); },
  finished: (name) => { const P = me(); if (!P) return; say(P, `I played ${name}! 🎹`, 3000); burst(P.root.position.clone().add(V(0, 2, 0)), 70, 2); },
  getUp: () => { loungeUI.hide(); const P = me(); if (P?.seat?.piano) standUp(P); },
  drink: (id) => { const P = me(); if (!P) return; P.reachT = 0.9; netSend({ t: 'emote', e: 'mug:' + (id || '') }); if (id && !muted) { const t = ac().currentTime; for (let i = 0; i < 9; i++) tone(420 + i * 55, t + i * 0.06, 0.09, 'sine', 0.02); } setTimeout(() => { giveMug(P, id); const d = DRINKS.find(q => q.id === id); if (d) say(P, d.say, 2600); }, 450); },
  onAir: () => games.onAir(), top: () => S.wins?.list || [], face: faceOf, nameOf: (slot) => (slot === mySlot ? 'You' : nameOf(slot)), join: joinGame, watch: (id) => games.tune(id), lift: () => $('#liftBtn').click(),
  gallery: () => S.gallery || [], mini: (d, px) => mini?.(d, px), purse: () => memberOf(mySlot) || {}, wish: () => visit('fountain', true),
  move: (id) => moves.play(id), corner: () => decorate(), sitCorner,
  onOpen: (what, open) => { document.body.classList.toggle('piano-open', loungeUI.playing()); if (open) moves.close(); if (what === 'corner') lookAtCorner(open); if (what === 'piano' && !show) zoomTo(rpgZoom() * (open ? 1.4 : 1), 0.8); },
});

function startGame() {
  if (started) return; started = true;
  $('#gate').classList.add('hidden'); ui0.hud.classList.remove('hidden'); ui0.hint.classList.remove('hidden');
  if (TOUCH) ui0.stick.classList.remove('hidden');
  $('#liftBtn').classList.remove('hidden'); moves.show();
  zoomTo(rpgZoom(), 1.8);
  const P = me(); if (P) setTimeout(() => { if (P.mode !== 'sit') face(P, 20, 20); P.waveT = 1.6; say(P, `Hi! I'm ${S.me.name}`, 2600); }, 700);
  setTimeout(() => ui0.hint.classList.add('hidden'), 14000);
}
const setHint = () => { ui0.hint.innerHTML = TOUCH ? `Joystick to walk · tap things · ✋ to use · tap a friend outside for a ${isGreen() ? '💦' : '❄️'}` : `WASD to walk · <b>E</b> to use things · <b>C</b> chat · <b>F</b> ${isGreen() ? 'water balloon' : 'snowball'} · <b>G</b> dance · walk to the ✨ sparkles`; }; setHint();
ui0.promptKey.textContent = TOUCH ? '✋' : 'E';
camera.zoom = innerWidth < 640 ? 1.0 : 0.95; camera.updateProjectionMatrix();
document.addEventListener('visibilitychange', () => { if (!document.hidden) netWake(); });
addEventListener('online', () => { if (NET.ws?.readyState === 0) netDrop(); netWake(); });      // (one that was still connecting was on the old network)
addEventListener('offline', netDrop);
addEventListener('pageshow', (e) => { if (e.persisted) netWake(); });
if (S.code) checkGate(); else ui.gate({ message: 'This link is missing the house code.', home: true });

// ───────────────────────── loop ─────────────────────────
// The sky follows the clock on this phone:
//   day 7am–4pm · evening (golden sunset, lamps coming on) 4pm–6:30pm · dusk till 7:30pm · night till 5:30am · pink dawn till 7am.
// The reveal is always at night. For testing, ?hour=17.5 in the link pretends it is that time.
const DAY_LOOK = 0.3, NIGHT_LOOK = 1;
const hourParam = parseFloat(new URLSearchParams(location.search).get('hour'));
function hourNow() { if (hourParam >= 0 && hourParam < 24) return hourParam; const d = new Date(); return d.getHours() + d.getMinutes() / 60; }
function skyAt(h = hourNow()) {
  const ease = (a, b) => { const k = Math.min(1, Math.max(0, (h - a) / (b - a))); return k * k * (3 - 2 * k); };
  // dark: 0 = full day, 1 = full night. glow: how much warm sunset colour.
  const dark = h < 12 ? 1 - ease(5.5, 7) : 0.25 * ease(16, 17.5) + 0.75 * ease(18.5, 19.5);
  const glow = h < 12 ? 0.6 * ease(5.5, 6.2) * (1 - ease(6.4, 7.2)) : ease(16, 17) * (1 - ease(18.5, 19.4));
  return { night: DAY_LOOK + (NIGHT_LOOK - DAY_LOOK) * dark, glow };
}
let revealNight = false, clockAcc = 0;
const sky0 = skyAt();
let night = sky0.night, nightTarget = night, glow = sky0.glow, glowTarget = glow;
const eveSun = new THREE.Color(0xff7a2e), eveHemi = new THREE.Color(0xffb487);
const WHITE = new THREE.Color(0xffffff), nightSnow = new THREE.Color(0x8494c8), nightGrass = new THREE.Color(0xa4b0da), eveSnow = new THREE.Color(0xffc9a6), snowTint = new THREE.Color(), nightTint = new THREE.Color();

// The sky behind the house: a moon that rises and sets through the night, a sun that sinks in the evening,
// twinkling stars and the odd shooting star. It drifts a little as you walk, so it feels far away, not stuck to the screen.
const skyEl = $('#sky'), moonEl = $('#moon'), sunEl = $('#sunDisc'), starsEl = $('#stars');
for (let i = 0; i < 46; i++) {
  const st = document.createElement('i'), big = Math.random() < 0.2;
  st.style.cssText = `left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 62).toFixed(1)}%;--s:${big ? 3 : 1.6 + Math.random()}px;` +
    `animation-duration:${(2.2 + Math.random() * 3.5).toFixed(2)}s;animation-delay:${(-Math.random() * 5).toFixed(2)}s`;
  starsEl.appendChild(st);
}
let shootIn = 6;
function shootingStar() {
  const el = document.createElement('b'); el.className = 'shoot';
  const x = 10 + Math.random() * 55, y = 4 + Math.random() * 22;
  el.style.left = x + '%'; el.style.top = y + '%'; skyEl.appendChild(el);
  const a = el.animate([{ transform: 'rotate(18deg) translateX(0) scaleX(.2)', opacity: 0 }, { opacity: 1, offset: 0.2 },
    { transform: 'rotate(18deg) translateX(-240px) scaleX(1)', opacity: 0 }], { duration: 1100, easing: 'ease-out' });
  a.onfinish = () => el.remove();
}
function updateSky(dt, t) {
  const h = hourNow(), dark = Math.max(0, (night - DAY_LOOK) / (NIGHT_LOOK - DAY_LOOK));
  // moon: rises low on the left at dusk, highest around midnight, sinks by dawn (the reveal puts it high up)
  const p = revealNight ? 0.5 : (((h - 18.5 + 24) % 24) / 11.5);           // 0 at 6:30pm … 1 at 6am
  const arc = Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
  moonEl.style.left = (24 + 24 * Math.min(1, Math.max(0, p))).toFixed(2) + '%';   // across the open sky above the pines
  moonEl.style.top = (25 - 9 * arc).toFixed(2) + '%';
  moonEl.style.opacity = Math.min(1, dark * 1.4).toFixed(3);
  starsEl.style.opacity = Math.max(0, dark * 1.3 - 0.3).toFixed(3);
  // evening sun: sinks from up high at 4pm to the horizon by 6:30pm, going deeper orange
  const q = Math.min(1, Math.max(0, (h - 16) / 2.5));
  sunEl.style.left = (42 - 16 * q).toFixed(2) + '%'; sunEl.style.top = (15 + 12 * q).toFixed(2) + '%';
  sunEl.style.opacity = glow.toFixed(3); sunEl.style.setProperty('--set', q.toFixed(3));
  // drift with the camera: far things move less than the house does
  camera.getWorldDirection(_fwd); _fwd.y = 0; _fwd.normalize();
  const tx = controls.target.x * -_fwd.z + controls.target.z * _fwd.x, tz = controls.target.x * _fwd.x + controls.target.z * _fwd.z;
  const px = Math.max(-40, Math.min(40, -tx * 5)), py = Math.max(-30, Math.min(30, tz * 2.5 - controls.target.y * 4));
  skyEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
  if (dark > 0.8 && !document.hidden && (shootIn -= dt) <= 0) { shootIn = 9 + Math.random() * 16; shootingStar(); }
}
const dayHemi = new THREE.Color(0xffffff), nightHemi = new THREE.Color(0x7d86c4), daySun = new THREE.Color(0xfff0dc), nightSun = new THREE.Color(0x9fb0ff);
const proj = V();
const clock = new THREE.Clock(); let tvAcc = 0;
tvOn = true;
function toScreen(p) { proj.copy(p).project(camera); return [(proj.x + 1) / 2 * innerWidth, (1 - proj.y) / 2 * innerHeight, proj.z]; }
// ───────────────────────── bloom: a soft glow around the lights at night ─────────────────────────
// After the normal render: copy the finished frame, keep only the brightest bits, blur them small and wide, and add the
// glow back on top. The scene itself is drawn exactly as before (same alpha over the CSS sky, same tone mapping and
// anti-aliasing). Desktop and fast phones only; it fades in with the night and is off by day.
const bloomParam = new URLSearchParams(location.search).get('bloom');
const BLOOM_OK = bloomParam !== '0' && !LOWEND;
const glowFX = { k: 0, w: 0, h: 0, fb: null, rts: [], scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
{
  const vs = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  glowFX.bright = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThr: { value: 0.86 } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThr; varying vec2 vUv;
      vec3 pick(vec2 o) { vec4 c = texture2D(tSrc, vUv + o * uTexel); float l = max(c.r, max(c.g, c.b)); return c.rgb * smoothstep(uThr, uThr + 0.12, l); }
      void main() { gl_FragColor = vec4((pick(vec2(-1.0, -1.0)) + pick(vec2(1.0, -1.0)) + pick(vec2(-1.0, 1.0)) + pick(vec2(1.0, 1.0))) * 0.25, 1.0); }` });
  glowFX.blur = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
      void main() {
        vec3 s = texture2D(tSrc, vUv).rgb * 0.227;
        s += (texture2D(tSrc, vUv + uDir * 1.385).rgb + texture2D(tSrc, vUv - uDir * 1.385).rgb) * 0.316;
        s += (texture2D(tSrc, vUv + uDir * 3.231).rgb + texture2D(tSrc, vUv - uDir * 3.231).rgb) * 0.070;
        gl_FragColor = vec4(s, 1.0);
      }` });
  glowFX.mix = new THREE.ShaderMaterial({ uniforms: { tA: { value: null }, tB: { value: null }, uK: { value: 0 } }, vertexShader: vs, depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    fragmentShader: `uniform sampler2D tA, tB; uniform float uK; varying vec2 vUv;
      void main() { vec3 g = (texture2D(tA, vUv).rgb * 0.9 + texture2D(tB, vUv).rgb * 1.3) * uK; gl_FragColor = vec4(g, max(g.r, max(g.g, g.b))); }` });
  glowFX.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glowFX.bright); glowFX.quad.frustumCulled = false; glowFX.scene.add(glowFX.quad);
}
const _bsz = new THREE.Vector2(), _b0 = new THREE.Vector2();
function bloomSize() {
  renderer.getDrawingBufferSize(_bsz); const w = _bsz.x, h = _bsz.y;
  if (w === glowFX.w && h === glowFX.h) return;
  glowFX.w = w; glowFX.h = h; glowFX.fb?.dispose(); glowFX.rts.forEach(r => r.dispose());
  glowFX.fb = new THREE.FramebufferTexture(w, h); glowFX.fb.minFilter = glowFX.fb.magFilter = THREE.LinearFilter;
  const rt = (d) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(w / d)), Math.max(1, Math.round(h / d)), { type: THREE.HalfFloatType, depthBuffer: false });
  glowFX.rts = [rt(2), rt(4), rt(4), rt(8), rt(8)];                         // bright · ¼ blur ×2 · ⅛ blur ×2
}
function pass(m, target) { glowFX.quad.material = m; renderer.setRenderTarget(target); renderer.render(glowFX.scene, glowFX.cam); }
function renderBloom(dt) {
  const want = BLOOM_OK && quality === 0 && !TOWER.at ? clamp(Math.max((night - 0.3) / 0.45, revealNight ? 1 : 0), 0, 1) : 0;
  glowFX.k = lerp(glowFX.k, want, Math.min(1, dt * 1.5));
  if (glowFX.k < 0.02) return;
  bloomSize();
  renderer.copyFramebufferToTexture(_b0, glowFX.fb);
  const [b, a1, a2, c1, c2] = glowFX.rts, ac0 = renderer.autoClear, tm = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  glowFX.bright.uniforms.tSrc.value = glowFX.fb; glowFX.bright.uniforms.uTexel.value.set(1 / glowFX.w, 1 / glowFX.h); pass(glowFX.bright, b);
  const blur = (src, tmp, dst) => {
    const u = glowFX.blur.uniforms;
    u.tSrc.value = src.texture; u.uDir.value.set(1 / tmp.width, 0); pass(glowFX.blur, tmp);
    u.tSrc.value = tmp.texture; u.uDir.value.set(0, 1 / tmp.height); pass(glowFX.blur, dst);
  };
  blur(b, a1, a2); blur(a2, c1, c2);
  glowFX.mix.uniforms.tA.value = a2.texture; glowFX.mix.uniforms.tB.value = c2.texture; glowFX.mix.uniforms.uK.value = glowFX.k * 0.85;
  renderer.autoClear = false; pass(glowFX.mix, null); renderer.autoClear = ac0; renderer.toneMapping = tm;
}

// everything that moves by itself in the house, the garden and the hall (it all stands still while you are up in the tower)
function houseLife(dt, t) {
  layoutBlinds(dt);
  lampOn = lerp(lampOn, lampTarget, Math.min(1, dt * 3));
  lampLight.intensity = lampOn * (30 + night * 10); shadeIn.emissiveIntensity = lampOn * 1.4; bulbMat.color.copy(BULB).multiplyScalar(0.35 + lampOn * 0.65);
  tvAcc += dt; if (tvAcc > 1 / 20) { tvAcc = 0; drawTV(t); }
  tvGlow.intensity = lerp(tvGlow.intensity, tvOn ? 3 : 0, Math.min(1, dt * 3));
  frameList.forEach(f => { f.swing *= Math.exp(-dt * 1.4); f.pivot.rotation.z = Math.sin(t * 5 + f.phase) * f.swing; });
  bloom = lerp(bloom, bloomTarget, Math.min(1, dt * 2)); blooms.forEach((b, i) => b.scale.setScalar(Math.max(0.001, clamp(bloom * 1.6 - i * 0.04, 0, 1))));
  noteUp = lerp(noteUp, noteTarget, Math.min(1, dt * 3)); note.position.y = 0.15 + noteUp * 0.25; note.rotation.z = noteUp * 0.5;
  if (vaseHop > 0) { vaseHop = Math.max(0, vaseHop - dt * 1.6); vase.position.y = 0.485 + Math.abs(Math.sin(vaseHop * 9)) * vaseHop * 0.12; }
  balloonJiggle = Math.max(0, balloonJiggle - dt * 0.5);
  balloons.forEach((b) => {
    const amp = 0.05 + balloonJiggle * 0.25;
    b.g.position.set(b.base.x + Math.sin(t * 1.1 + b.ph) * amp, b.base.y + Math.sin(t * 1.6 + b.ph) * (0.06 + balloonJiggle * 0.3), b.base.z + Math.cos(t * 0.9 + b.ph) * amp);
    b.g.rotation.z = Math.sin(t * 1.3 + b.ph) * 0.12;
    const a = b.line.geometry.attributes.position; a.setXYZ(0, 0, 0.12, 0); a.setXYZ(1, b.g.position.x, b.g.position.y - 0.38, b.g.position.z); a.needsUpdate = true;
  });
  for (const f of fairy) {
    if (f.flag) f.flag.rotation.x = Math.sin(t * 1.4 + f.flag.userData.ph) * 0.08;
    else { const k = 0.35 + night * (0.55 + 0.45 * Math.sin(t * 3 + f.ph)); f.light.material.color.copy(f.light.material.userData.base).multiplyScalar(0.25 + k * 1.4); }
  }
  updateLightStrings(t, clamp(Math.max(glow * 1.3, (night - 0.45) / 0.45), 0, 1));
  const glowNow = 0.55 + night * 0.45 + (show ? 0.4 : 0);
  for (const f of treeLights) f.light.material.color.copy(f.light.material.userData.base).multiplyScalar(0.4 + glowNow * (0.7 + 0.5 * Math.sin(t * 2.6 + f.ph)));
  treeStar.rotation.y = Math.sin(t * 0.8) * 0.5; treeStarM.color.setHSL(0.13, 1, 0.6 + Math.sin(t * 3) * 0.08);
  treeLight.intensity = isGames() ? 0 : 0.6 + night * 2.2 + (show ? 1.5 : 0);   // dark, not hidden: one lamp more or less makes every shader start over, and the picture stands still for seconds
  mailFlag.rotation.x = lerp(mailFlag.rotation.x, mailFlag.userData.up ? 0 : Math.PI / 2, Math.min(1, dt * 4));
  looks.update(dt, t, night, snowTint); updateFire(dt, t); updatePresents(dt); updateMugs(dt); updateFrost(dt); updateAdvent(dt, t); updateSnowman(dt); updateSign(dt); updatePins(dt); updateSleigh(dt); updateSnow(dt, t); updateSmoke(dt); updateLetters(dt); updatePrints(t, dt); updateSnowDepth(dt);
  PLAZA.update(dt, t, night); updateRoom(dt, t); moves.update(dt);
  const mp = me()?.root.position; FIRECAMP.update(dt, t, night, me()?.layer === 0 ? mp : null, campFx); sunOver(!!mp && me().layer === 0 && mp.z > 19.5 && mp.x > -2 && !show);

  hemi.intensity = lerp(1.0, 0.3, night); hemi.color.lerpColors(dayHemi, nightHemi, night).lerp(eveHemi, glow * 0.8);
  const spring = looks.warmth() * (1 - night) * (1 - glow);          // while the snow melts the sun is a little stronger
  sun.intensity = lerp(2.4, 0.3, night) + glow * 0.7 + spring * 0.7; sun.color.lerpColors(daySun, nightSun, night).lerp(eveSun, Math.max(glow, spring * 0.22));
  interior.forEach(({ l, base }) => l.intensity = (l.userData.k || base) * (1 + night * 1.6));
  gardenGlow.forEach(l => l.intensity = 0.4 + night * 4);
  pathLights.forEach(m => m.material.color.copy(PATHGLOW).multiplyScalar(0.55 + night * 0.9));
  updateAurora(dt, t);
  snowTint.copy(WHITE).lerp(nightTint.lerpColors(nightSnow, nightGrass, looks.thawed()), Math.max(0, (night - DAY_LOOK) / (NIGHT_LOOK - DAY_LOOK))).lerp(eveSnow, glow * 0.45);
  for (const m of snowMats) m.color.copy(snowTint);
}

const campFx = {
  spark: (x, y, z) => floater(sparkleTex, V(x, y, z), V((Math.random() - 0.5) * 0.35, 0.8 + Math.random() * 0.6, (Math.random() - 0.5) * 0.35), 1.7, 0.07 + Math.random() * 0.06, Math.random() < 0.5 ? '#ffb347' : '#ff7a2e'),
  smoke: (x, y, z) => puff(V(x, y, z), V(0.05, 0.55, -0.05), 3.4, 0.3, 1.5, null, 0.4), crackle,
};
// the shadows cover 30 metres round the house. At the camp that square moves along, or nobody there would have a shadow
let sunAway = false;
function sunOver(camp) { if (camp === sunAway) return; sunAway = camp; const x = camp ? 6.5 : 0, z = camp ? 9 : 0; sun.position.set(12 + x, 22, 14 + z); sun.target.position.set(x, 0, z); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); }

let lazy = 0;
let oddShadow = false, promptHalf = 0;                                         // half the width of the action button, measured when its text changes
// One mistake in one frame must never stop the picture for good: the next frame is asked for first, each mistake is reported once
const seenErrors = new Set(); let stageFails = 0;
function tick() {
  requestAnimationFrame(tick);
  const inStage = !!STAGE?.on();
  try { drawFrame(); stageFails = 0; }
  catch (e) {
    const what = String(e?.message || e); if (!seenErrors.has(what)) { seenErrors.add(what); console.error(e); }
    try {
      if (!inStage) renderer.render(sceneNow(), camera);       // at least show where everybody is
      else if (++stageFails >= 30) { stageFails = 0; const P = me(); if (P?.mode === 'sit') standUp(P); else games.getUp(); toast('Sorry, that game got stuck, so you left it.'); }
    } catch (again) { if (!seenErrors.has('again')) { seenErrors.add('again'); console.error(again); } }
  }
}
function drawFrame() {
  if (STAGE?.on()) {                                         // an action game has the whole screen: the house stands still
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime, st = STAGE.frame(dt, t); watchSpeed(t); updateMusic(dt); updateWaterSound(dt);
    if (st) { renderer.toneMappingExposure = 1; if (faces.wait.size) takePortrait(); renderer.render(st.scene, st.camera); } return;
  }
  // a game that covers nearly the whole phone doesn't need 60 pictures a second behind it: that saves battery
  if (games.isTall() && Math.min(innerWidth, innerHeight) < 640 && (lazy = (lazy + 1) % 5)) { perf.calmUntil = performance.now() + 3000; return; }
  if (faces.wait.size) takePortrait();
  const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime;   // up to 0.1 s per frame so slow phones don't run in slow motion
  watchSpeed(t);
  const phoneUp = innerWidth < 640 && (innerHeight > innerWidth || innerWidth < 560), phoneSide = innerHeight < 500 && innerWidth > innerHeight && !phoneUp;     // under 560 wide it is an upright phone with the keyboard up
  const shiftTo = phoneUp && (creating || ui.drawerOpen() || games.isOpen()) ? 0.27 : loungeUI.playing() ? 0.2 : 0;
  const shiftXTo = phoneSide && (creating || ui.drawerOpen() || games.isOpen() || dialogOpen()) ? 0.22 : !phoneUp && games.isOpen() ? 0.14 : 0;
  const k = Math.min(1, dt * 6);
  viewShift = Math.abs(shiftTo - viewShift) > 0.002 ? viewShift + (shiftTo - viewShift) * k : shiftTo;
  viewShiftX = Math.abs(shiftXTo - viewShiftX) > 0.002 ? viewShiftX + (shiftXTo - viewShiftX) * k : shiftXTo;
  if (viewShift || shiftTo || viewShiftX || shiftXTo) frustum();
  drivePlayer(dt);
  const P = me();
  notStuck(dt); keepZoom(P);
  for (const c of chars) {
    if (c !== P && !show) remoteBrain(c, dt);
    if (c === P && creating) c.goalYaw = camYaw() + Math.sin(t * 0.7) * 1.1;      // turning left and right in front of you, like in a mirror
    updateChar(c, dt, t); moves.pose(c, dt); showChar(c);
  }
  if (NET.on && !show) netTick(t);

  // dollhouse fade: hide the floor above you
  const at = TOWER.place;
  if (at) { const f = `Floor ${at.n} · ${C.floors[at.n].name}`; if (ui0.floor.textContent !== f) ui0.floor.textContent = f; }
  if (P && !at) {
    const pp = P.root.position;
    const underUpper = P.layer === 0 && inBox(pp.x, pp.z, -7.5, 4.5, -7.5, 0.5, 0.6);
    const underRoof = P.layer === 1 && (inBox(pp.x, pp.z, -7.5, -2.5, -7.5, -3.5, 0.6) || inBox(pp.x, pp.z, -2.5, 4.5, -7.5, -1.5, 0.6));
    upperFade.target = started && underUpper && !show ? 0 : 1;
    roofFade.target = started && (underUpper || underRoof) && !show ? 0 : 1;
    const inHall = P.layer === 0 && PLAZA.inHall(pp.x, pp.z);
    hallFade.target = started && PLAZA.inHall(pp.x, pp.z, 0.5) && !show ? 0 : 1;
    const f = P.layer ? (upHere(P) ? 'Star deck' : 'Upstairs') : inHall ? 'Common room' : PLAZA.onPlaza(pp.x, pp.z) ? 'Fountain plaza' : onCamp(pp.x, pp.z) ? 'Bonfire camp' : (pp.y > 0.5 ? 'Ground floor' : 'Garden');
    if (ui0.floor.textContent !== f) ui0.floor.textContent = f;
  }
  if (!at) { applyFade(upperFade, dt); applyFade(roofFade, dt); applyFade(hallFade, dt); }

  // camera follows you (or the show)
  if (started && P) {
    const pp = P.root.position;
    const focus = camFocus ? camFocus.clone() : at ? towerFocus(pp).add(V(0, at.roof ? newYear.up() * 3.4 : 0, 0)) : HOME.clone().lerp(V(pp.x, pp.y + 1.0, pp.z), 0.85 + 0.15 * clamp((pp.z - 8) / 4, 0, 1));
    const tb = !camFocus && games.isOpen() && atTable() && tableOf(atTable()); if (tb) focus.set(tb.c[0], 1.0, tb.c[1]);   // at a table, look at the game
    if (innerWidth < 640 && dialogOpen()) focus.y -= 0.16 * (camera.top - camera.bottom) / camera.zoom;
    if (creating && innerWidth >= 900 && innerHeight >= 500) { camera.getWorldDirection(_fwd); _right.set(-_fwd.z, 0, _fwd.x).normalize(); focus.addScaledVector(_right, 208 * (camera.top - camera.bottom) / (innerHeight * camera.zoom)); }   // the panel covers the right side: stand in the middle of the rest
    const T = controls.target.clone().lerp(focus, Math.min(1, dt * 2.6));
    camera.position.add(T.clone().sub(controls.target)); controls.target.copy(T);
  }
  if (zoomTween) {
    zoomTween.t += dt; const k = ease(Math.min(1, zoomTween.t / zoomTween.dur));
    camera.zoom = lerp(zoomTween.z0, zoomTween.z1, k); camera.updateProjectionMatrix();
    if (k >= 1) zoomTween = null;
  }
  controls.update();

  if (!at) houseLife(dt, t); else { looks.finish(); at.update(dt, t, innerHeight * camera.zoom / (camera.top - camera.bottom)); if (tabletop?.floor === at.n) tabletop.update(dt); const sat = atTable(); for (const q of at.tables) q.sprite.visible = q.id !== sat; }
  if (at?.roof) updateSnow(dt, t);
  updateMusic(dt); updateSnowballs(dt); dontShareChairs(dt); updateWaterSound(dt);

  // day / evening / night from the clock (full night for the reveal)
  if ((clockAcc -= dt) <= 0) { clockAcc = 5; const k = skyAt(); nightTarget = k.night; glowTarget = k.glow; }
  if (revealNight || newYear.night()) { nightTarget = 1; glowTarget = 0; }
  night = lerp(night, nightTarget, Math.min(1, dt * 0.9)); glow = lerp(glow, glowTarget, Math.min(1, dt * 0.9));
  document.body.classList.toggle('night', night > 0.5);
  document.body.classList.toggle('evening', glow > 0.5 && night <= 0.5);
  renderer.toneMappingExposure = at ? 1 : lerp(1.0, 0.75, night);
  $('#bgNight').style.opacity = night.toFixed(3);
  $('#bgEve').style.opacity = (glow * 0.95).toFixed(3);
  if (!at || at.roof) { updateSky(dt, t); }
  // what can you use right now?
  near = findNear();
  for (const id of spotIds) {
    const d = spotDefs[id], m = d.markerSprite; if (!m || !m.visible || floorOf(d.L) !== TOWER.at) continue;
    m.position.y = d.markerBase + Math.sin(t * 2.4 + d.markerPh) * 0.08;
    m.scale.setScalar(d.markerSize + (near === id ? 0.22 : 0) + Math.sin(t * 4 + d.markerPh) * 0.05);
    m.material.opacity = (d.L === 1 && id !== 'stars' && upperFade.op < 0.5) || ((d.game || d.room) && games.isOpen()) || (d.room && hallFade.op > 0.5) || show || creating ? 0 : 1;
  }
  const ppu = innerHeight * camera.zoom / (camera.top - camera.bottom);   // screen pixels per world unit
  if (!at) for (const [id, o] of dropObjs) {
    const d = S.drops.get(id); if (!d) continue;
    o.g.visible = !((d.L === 1 && d.x > -7.6 && upperFade.op < 0.5) || show);
    if (!o.g.visible) continue;
    const isNear = near === 'drop:' + id, k = t + o.ph;
    o.obj.position.y = 0.8 + Math.sin(k * 2) * 0.06;
    o.obj.rotation.y = d.kind === 'note' ? Math.sin(k * 1.3) * 0.6 : o.obj.rotation.y + dt * (d.kind === 'hint' ? 1.1 : 0.7);
    if (d.kind === 'note') o.obj.rotation.z = Math.sin(k * 2.2) * 0.08;
    o.obj.scale.setScalar(isNear ? 2.0 : 1.7);
    const pulse = 0.5 + 0.5 * Math.sin(k * (o.fresh ? 4 : 2.2));
    o.ring.scale.setScalar(1 + pulse * (o.fresh ? 0.35 : 0.15)); o.ring.material.opacity = 0.45 + pulse * 0.45;
    o.beam.material.opacity = o.fresh ? 0.45 + pulse * 0.3 : 0.22 + pulse * 0.1;
    o.label.position.y = 1.4 + Math.sin(k * 2) * 0.04;
    // labels keep the same size on screen at any zoom, so they stay readable on a phone
    const lh = (isNear ? 40 : 34) * (o.fresh ? 1 + pulse * 0.06 : 1) / ppu; o.label.scale.set(lh * 320 / 112, lh, 1);
  }
  updateConfetti(dt); updateFloaters(dt); flair.update(chars, dt, t); newYear.update(dt, t);
  renderer.shadowMap.autoUpdate = !LOWEND || !!TOWER.at || show || (oddShadow = !oddShadow);                  // the big ground floor on a phone: new shadows only in every second picture
  const gazing = !!stars?.on();
  if (gazing) { const st = stars.frame(dt, t); renderer.toneMappingExposure = 1; renderer.render(st.scene, st.camera); } else renderer.render(sceneNow(), camera);
  renderer.shadowMap.autoUpdate = true; if (!gazing) renderBloom(dt);
  if (photoReq) { const r = photoReq; photoReq = null; const c = document.createElement('canvas'); try { r.shoot?.(); c.width = renderer.domElement.width; c.height = renderer.domElement.height; c.getContext('2d').drawImage(renderer.domElement, 0, 0); } finally { r(c); } }

  // floating UI: name tags, speech bubbles, the use prompt
  const placed = [];
  for (const c of chars) {
    const top = V(c.root.position.x, c.root.position.y + (asleep(c) ? 1.75 : 2.2) + c.body.position.y, c.root.position.z);
    const away = floorOf(c.layer) !== TOWER.at, hide = away || (c.layer === 1 && upperFade.op < 0.5 && !upHere(c)) || creating, sky = gazing ? stars.spot(c.slot) : undefined;
    if (sky === null) { c.bubble.hidden = c.tag.hidden = true; continue; }                     // looking at the stars: only the people beside me have a name on the screen
    if (c.bubble.hidden !== away) c.bubble.hidden = away; if (away) { c.tag.hidden = true; continue; }
    const m = c.member; let nm = m ? m.name : '…';
    if (c.slot === mySlot) nm += ' (you)'; if (m && m.stars) nm += ` ⭐${m.stars}`; if (m?.luck) nm += ' 🍀'; if (m && !m.online && c.slot !== mySlot) nm += ' · away';
    if (c.tag.textContent !== nm) c.tag.textContent = nm;
    c.tag.classList.toggle('you', c.slot === mySlot); c.tag.classList.toggle('host', !!m?.admin); c.tag.classList.toggle('gold', !!m?.has?.gold); c.tag.classList.toggle('away', !!m && !m.online && c.slot !== mySlot);
    c.tag.hidden = hide;
    let [x, y] = sky || toScreen(top);
    for (const q of placed) if (Math.abs(q[0] - x) < 70 && Math.abs(q[1] - y) < 18) y = q[1] - 20;   // keep tags from stacking on each other
    placed.push([x, y]);
    c.tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    if (c.bubble.classList.contains('show')) {
      const [bx2, by] = sky ? [x, y - 26] : toScreen(V(top.x, top.y + 0.42, top.z));
      c.bubble.style.transform = `translate(${bx2.toFixed(1)}px, ${(Math.min(by, y - 22)).toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
  if (near && !placing) {
    let m, label;
    if (near.startsWith('drop:')) { const d = S.drops.get(+near.slice(5)); m = V(d.x, dropY(d) + 0.2, d.z); label = ACTION_DROP[d.kind]; }
    else { const d = spotDefs[near]; m = V(...d.marker); label = isGames() && d.play || d.action; }
    const [x, y] = toScreen(m.add(V(0, 0.45, 0)));
    if (ui0.promptLabel.textContent !== label) { ui0.promptLabel.textContent = label; promptHalf = 0; }
    ui0.prompt.classList.remove('hidden'); promptHalf ||= ui0.prompt.offsetWidth / 2;
    const px = Math.max(promptHalf + 8, Math.min(innerWidth - promptHalf - 8, x));                    // the whole button stays on the screen
    ui0.prompt.style.transform = `translate(${px.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  } else ui0.prompt.classList.add('hidden');
}
document.fonts?.ready.then(() => drawTV(0));
if (quality) { applyQuality(); if (quality >= 2) snowLite(); }
// A floor that fades away needs a second set of shaders. Made here, before the door opens, or the picture stands still the first time you walk in
{
  const list = [upperFade, roofFade, hallFade].flatMap(f => f.list).filter(m => !m.transparent), flip = (t) => { for (const m of list) { m.transparent = t; m.needsUpdate = true; } };
  flip(true); renderer.compile(scene, camera); flip(false);
}
addEventListener('resize', turned);
tick();
window.__house = { get quality() { return quality; }, S, chars, bySlot, spotDefs, visit, playReveal, announceDraw, heightAt, findPath, me, get near() { return near; },
  // for screenshots in tests: look at a point (null = follow me again), and put my character somewhere
  dbg: (expr) => eval(expr),
  look: (x, y, z, zoom) => { camFocus = x === null ? null : V(x, y, z); if (zoom) zoomTo(zoom, 0.01); },
  put: (x, z, L = 0, yaw = 0.8) => { const P = me(); if (!P) return; standUp(P); P.path = []; P.layer = L; P.root.position.set(x, 0, z); P.yaw = P.goalYaw = yaw; settle(P); } };
