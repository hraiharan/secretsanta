// Secret Santa house: the little birthday house, now a snowy online Secret Santa for up to 10 friends.
// The house, the walking and the characters are built in code (Three.js). People, chat, hints and the
// draw come from the server (src/house-room.js). The DOM panels live in ui.js.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { createUI } from './ui.js?v=5';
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
const ROOF = 7.0;   // roof slab bottom

// ───────────────────────── renderer / camera ─────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas: $('#scene'), antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, LOWEND ? 1.5 : 2));
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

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

// Automatic quality: if the phone can't keep up, draw fewer pixels and softer shadows. Remembered for next time.
const QUALITY_KEY = 'ss-quality';
let quality = +(localStorage.getItem(QUALITY_KEY) || 0);
function applyQuality() {
  const base = Math.min(devicePixelRatio, LOWEND ? 1.5 : 2);
  renderer.setPixelRatio(quality >= 1 ? Math.min(base, 1) : base);
  if (quality >= 2) {
    renderer.shadowMap.type = THREE.PCFShadowMap;
    sun.shadow.mapSize.set(512, 512); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    renderer.shadowMap.needsUpdate = true;
  }
  resize();
}
const perf = { frames: 0, t0: performance.now(), slow: 0 };
function watchSpeed(t) {
  perf.frames++;
  const now = performance.now(), span = now - perf.t0;
  if (span < 2000) return;
  const fps = perf.frames * 1000 / span; perf.frames = 0; perf.t0 = now;
  if (document.hidden || t < 6 || quality >= 2) { perf.slow = 0; return; }
  if (fps < 36) { if (++perf.slow >= 2) { perf.slow = 0; quality++; localStorage.setItem(QUALITY_KEY, quality); applyQuality(); if (quality >= 2) snowLite(); } }
  else perf.slow = 0;
}

// ───────────────────────── lights ─────────────────────────
const hemi = new THREE.HemisphereLight(0xffffff, 0xcfc6b8, 1.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0dc, 2.4);
sun.position.set(12, 22, 14);
sun.castShadow = true;
sun.shadow.mapSize.set(LOWEND ? 1024 : 2048, LOWEND ? 1024 : 2048);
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
const woodM = (rx, ry) => mat('#ffffff', { map: tiled(TEX.wood, rx, ry), roughness: 0.6 });
const floorM = (tex, rx, ry, color = '#ffffff') => mat(color, { map: tiled(tex, rx, ry), roughness: 0.55 });
const glassM = new THREE.MeshPhysicalMaterial({ color: '#b6ccd6', transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.1, depthWrite: false });
glassM.userData.baseOp = 0.2;
const glowM = (c = '#ffd59a') => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });

// glass wall between two points (axis-aligned), with black mullions
function glassWall(x0, x1, z0, z1, y0, y1, p) {
  const alongX = (x1 - x0) > (z1 - z0), len = alongX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(len / 1.5));
  const g = alongX ? bx(x0, x1, y0, y1, z0 - 0.02, z0 + 0.02, glassM, p) : bx(x0 - 0.02, x0 + 0.02, y0, y1, z0, z1, glassM, p);
  g.castShadow = false;
  for (let i = 0; i <= n; i++) {
    const t = lerp(alongX ? x0 : z0, alongX ? x1 : z1, i / n);
    if (alongX) bx(t - 0.035, t + 0.035, y0, y1, z0 - 0.04, z0 + 0.04, MAT.trim, p); else bx(x0 - 0.04, x0 + 0.04, y0, y1, t - 0.035, t + 0.035, MAT.trim, p);
  }
  if (alongX) { bx(x0, x1, y1 - 0.05, y1, z0 - 0.04, z0 + 0.04, MAT.trim, p); bx(x0, x1, y0, y0 + 0.05, z0 - 0.04, z0 + 0.04, MAT.trim, p); }
  else { bx(x0 - 0.04, x0 + 0.04, y1 - 0.05, y1, z0, z1, MAT.trim, p); bx(x0 - 0.04, x0 + 0.04, y0, y0 + 0.05, z0, z1, MAT.trim, p); }
}
function railing(ax, az, bx2, bz, y, p, hgt = 0.95) {
  const alongX = Math.abs(bx2 - ax) > Math.abs(bz - az), len = Math.hypot(bx2 - ax, bz - az), n = Math.max(1, Math.round(len / 1.3));
  for (let i = 0; i <= n; i++) box(0.05, hgt, 0.05, MAT.trim, lerp(ax, bx2, i / n), y + hgt / 2, lerp(az, bz, i / n), p);
  const cx = (ax + bx2) / 2, cz = (az + bz) / 2;
  if (alongX) { box(len, 0.04, 0.06, MAT.trim, cx, y + hgt, cz, p); box(len, hgt - 0.12, 0.02, glassM, cx, y + hgt / 2, cz, p).castShadow = false; }
  else { box(0.06, 0.04, len, MAT.trim, cx, y + hgt, cz, p); box(0.02, hgt - 0.12, len, glassM, cx, y + hgt / 2, cz, p).castShadow = false; }
}

// ───────────────────────── nav data (shared by geometry + walking) ─────────────────────────
// Two layers: 0 = garden + ground floor, 1 = upper floor. Ramps (stairs) give smooth heights.
const NAV = { floors: [[], []], obst: [[], []] };
const floorRect = (L, x0, x1, z0, z1, h) => NAV.floors[L].push({ x0, x1, z0, z1, h });
const holeRect = (L, x0, x1, z0, z1) => NAV.floors[L].push({ x0, x1, z0, z1, hole: true });
const ramp = (Ls, x0, x1, z0, z1, a, b) => Ls.forEach(L => NAV.floors[L].unshift({ x0, x1, z0, z1, ramp: true, a, b }));
const ob = (L, x0, x1, z0, z1) => NAV.obst[L].push([x0, x1, z0, z1]);
const inR = (r, x, z) => x >= r.x0 - 1e-6 && x <= r.x1 + 1e-6 && z >= r.z0 - 1e-6 && z <= r.z1 + 1e-6;
function heightAt(L, x, z) {
  let best = null;
  for (const r of NAV.floors[L]) {
    if (!inR(r, x, z)) continue;
    if (r.ramp) { const [ax, az, ha] = r.a, [bx2, bz, hb] = r.b, dx = bx2 - ax, dz = bz - az; const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); return ha + t * (hb - ha); }
    if (r.hole) return null;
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
const plateTop = mat('#ffffff', { map: plateTex, roughness: 0.95 });
const plate = new THREE.Mesh(new THREE.BoxGeometry(2 * PL, 0.6, 2 * PL), [MAT.dark2, MAT.dark2, plateTop, MAT.dark2, MAT.dark2, MAT.dark2]);
plate.position.y = -0.3; plate.receiveShadow = true; scene.add(plate);
for (const [x0, x1, z0, z1] of [[-PL, PL, -PL, -PL + 0.22], [-PL, PL, PL - 0.22, PL], [-PL, -PL + 0.22, -PL, PL], [PL - 0.22, PL, -PL, PL]]) bx(x0, x1, -0.01, 0.22, z0, z1, MAT.dark2);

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
// deck railings + planter (like the picture)
railing(-7.5, 2.45, -3.0, 2.45, GFH, scene); railing(-7.45, -1.4, -7.45, 2.5, GFH, scene);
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
  gr.addColorStop(0, `hsl(${lerp(355, 140, k0)},62%,${lerp(46, 34, k0)}%)`); gr.addColorStop(1, `hsl(${lerp(140, 355, k0)},58%,${lerp(28, 36, k0)}%)`);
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
const upperG = new THREE.Group(); scene.add(upperG);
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
  railing(-7.5, 0.45, 4.5, 0.45, U, p); railing(-7.45, -3.5, -7.45, 0.5, U, p); railing(4.45, -1.5, 4.45, 0.5, U, p);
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
  for (const x of [-5.15, -4.05]) {
    bx(x - 0.33, x + 0.33, U, U + 0.25, -1.6, 0.2, MAT.trim, p);
    rbox(0.66, 0.12, 1.3, 0.05, MAT.white, x, U + 0.31, -0.35, p);
    const back = rbox(0.66, 0.12, 0.6, 0.05, MAT.white, x, U + 0.5, -1.25, p); back.rotation.x = 0.7;
    ob(1, x - 0.35, x + 0.35, -1.6, 0.2);
  }
  bx(-7.3, -6.1, U, U + 0.55, -1.3, 0.3, MAT.dark2, p);
  roundTree(-6.7, -0.5, 1.05, U + 0.55, p, [MAT.autumn, MAT.autumn2, MAT.autumn]);
  ob(1, -7.3, -6.1, -1.3, 0.3);
  for (const [x, z] of panelsGF) bx(x - 0.5, x + 0.5, S - 0.03, S - 0.01, z - 0.5, z + 0.5, glowM('#ffe7c2'), p).castShadow = false;
  // soffit lights under the cantilever
  for (const [x, z] of [[1.5, -0.2], [3.5, -0.2], [-1.0, -0.2], [3.9, -3.5]]) { const s = cyl(0.08, 0.08, 0.02, glowM('#fff0d0'), x, S - 0.011, z, p, 14); s.castShadow = false; }
  // ceiling glow panels upstairs (part of the roof, so they fade with it)
  for (const [x, z] of [[-0.6, -4.3], [2.9, -4.0], [-4.6, -5.4]]) { const s = bx(x - 0.45, x + 0.45, ROOF - 0.03, ROOF - 0.01, z - 0.45, z + 0.45, glowM('#ffe7c2'), roofG); s.castShadow = false; }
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
  railing(1.5, -1.36, 4.7, -1.36, R1, p, 0.6);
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
  const cols = ['#d94141', '#2f8a4e', '#f2b544', '#ffffff', '#c43a3a', '#3a9a5e'];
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
bunting(V(-2.4, UFH - 0.45, 0.62), V(4.4, UFH - 0.45, 0.62), 0.3, 'MERRY CHRISTMAS', 0, upperG);
// the side garland spells the house name; it is (re)built when the name arrives from the server
let nameBunting = null;
function setNameBunting(title) {
  const letters = String(title || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim();
  if (nameBunting) { upperG.remove(nameBunting); for (let i = fairy.length - 1; i >= 0; i--) if (fairy[i].owner === nameBunting) fairy.splice(i, 1); }
  nameBunting = new THREE.Group(); upperG.add(nameBunting);
  const before = fairy.length;
  bunting(V(4.82, UFH - 0.45, -0.1), V(4.82, UFH - 0.45, -7.2), 0.3, letters.length && letters.length <= 12 ? ` ${letters} ` : '**********', Math.PI / 2, nameBunting);
  for (let i = before; i < fairy.length; i++) fairy[i].owner = nameBunting;
  if (typeof upperFade !== 'undefined') fadeAdd(upperFade, nameBunting);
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
  ob(0, RT.x - 0.9, RT.x + 0.9, RT.z - 0.85, RT.z + 0.85);
}

// ───────────────────────── walkable grid (2 layers) + A* ─────────────────────────
const GX0 = -8.75, GS = 0.25, GN = 71, GNN = GN * GN, PAD = 0.28;
const H = [new Float32Array(GNN), new Float32Array(GNN)], FREE = [new Uint8Array(GNN), new Uint8Array(GNN)];
for (let L = 0; L < 2; L++) for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
  const x = GX0 + i * GS, z = GX0 + j * GS, h = heightAt(L, x, z), c = i + j * GN;
  H[L][c] = h === null ? NaN : h;
  let ok = h !== null;
  if (ok) for (const [x0, x1, z0, z1] of NAV.obst[L]) if (x > x0 - PAD && x < x1 + PAD && z > z0 - PAD && z < z1 + PAD) { ok = false; break; }
  FREE[L][c] = ok ? 1 : 0;
}
const STEP = 0.34;
const cellOf = (x, z) => [clamp(Math.round((x - GX0) / GS), 0, GN - 1), clamp(Math.round((z - GX0) / GS), 0, GN - 1)];
const cellPos = (i, j) => [GX0 + i * GS, GX0 + j * GS];
const cellFree = (L, i, j) => i >= 0 && j >= 0 && i < GN && j < GN && FREE[L][i + j * GN] === 1;
function walkable(L, x, z, fromH) {
  if (x < -8.85 || x > 8.85 || z < -8.85 || z > 8.85) return false;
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
// Cute designer-toy characters: big head, big glossy eyes, soft vinyl skin.
// costume: "tiger" | "bunny" | "bear" | "cat" (animal-ear hoodies) or "bob" (bob haircut + sweater + boots)
const fabric = (c, sheen = '#ffffff', map = null) => new THREE.MeshPhysicalMaterial({ color: c, map, roughness: 0.82, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(sheen) });
const vinyl = (c, extra = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.36, clearcoat: 0.45, clearcoatRoughness: 0.35, ...extra });
const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
const tint = (hex, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), k).getHexString();
const HOODIE_PROFILE = [[0, -0.06], [0.17, -0.055], [0.235, 0.0], [0.26, 0.1], [0.255, 0.22], [0.225, 0.33], [0.16, 0.41], [0.07, 0.45], [0, 0.46]].map(([x, y]) => new THREE.Vector2(x, y));
function stripeTex(base, dark) {
  const t = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = dark;
    for (let i = 0; i < 9; i++) { const x = i * w / 9 + 14; g.beginPath(); g.moveTo(x - 14, h * 0.32); g.quadraticCurveTo(x + 16, h * 0.55, x + 2, h * 0.82); g.quadraticCurveTo(x - 6, h * 0.55, x - 30, h * 0.32); g.fill(); }
  });
  t.wrapS = THREE.RepeatWrapping; return t;
}
function tropicalTex(base) {
  let sd = 9; const r = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
  const t = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {               // big leaves
      const x = r() * w, y = r() * h, a = r() * 6.28, L = 60 + r() * 50;
      g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = ['#2f9a57', '#46b86a', '#1f7a4c', '#7fcf6a'][i % 4];
      g.beginPath(); g.ellipse(0, 0, L, L * 0.32, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L, 0); g.stroke(); g.restore();
    }
    for (let i = 0; i < 26; i++) {               // hibiscus flowers
      const x = r() * w, y = r() * h, R = 24 + r() * 22, col = ['#e8364b', '#ff3d7f', '#2f6fe0', '#ffd23f', '#e8364b', '#ff7a1a'][i % 6];
      g.fillStyle = col; for (let p = 0; p < 5; p++) { const a = p / 5 * 6.28; g.beginPath(); g.ellipse(x + Math.cos(a) * R * 0.7, y + Math.sin(a) * R * 0.7, R * 0.7, R * 0.45, a, 0, 7); g.fill(); }
      g.fillStyle = '#ffcf3a'; g.beginPath(); g.arc(x, y, R * 0.3, 0, 7); g.fill();
    }
    for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,240,160,.8)'; g.beginPath(); g.arc(r() * w, r() * h, 3, 0, 7); g.fill(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); return t;
}
function makeChar(cfg, idx) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); scene.add(root);
  const costume = cfg.costume || 'bear', tropical = costume === 'tropical', office = costume === 'office', elf = costume === 'elf', reindeer = costume === 'reindeer';
  const hooded = !['bob', 'none', 'tropical', 'office', 'elf'].includes(costume);
  const skin = vinyl(cfg.skin, { roughness: 0.42, clearcoat: 0.3 });
  const lum = new THREE.Color(cfg.shirt).getHSL({}).l, sh = lum < 0.45 ? 0.18 : 0.6;
  const top = office ? new THREE.MeshPhysicalMaterial({ color: cfg.shirt, roughness: 0.6, sheen: 0.3, sheenColor: new THREE.Color('#ffffff') }) : tropical ? new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: tropicalTex(cfg.shirt), roughness: 0.7, sheen: 0.4, sheenColor: new THREE.Color('#ffd9a0') }) : fabric(cfg.shirt, tint(cfg.shirt, sh)), topDark = fabric(shade(cfg.shirt, 0.86), tint(cfg.shirt, sh * 0.8));
  const gold = new THREE.MeshPhysicalMaterial({ color: '#e2b13c', metalness: 1, roughness: 0.25 });
  const inner = fabric(cfg.innerEar || '#ffd1dc', '#ffffff');
  const pants = fabric(cfg.pants, tint(cfg.pants, 0.4)), hairM = vinyl(cfg.hair, { roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.45 });
  const shoeM = vinyl(cfg.shoes || '#fbfaf7'), sole = vinyl(shade(cfg.shoes || '#d9d6cf', 0.8), { roughness: 0.6 });
  const ink = vinyl('#16131b', { roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03 });
  const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const HIP = 0.44;
  // ── legs (shoes or boots)
  const pelvis = new THREE.Group(); pelvis.position.y = HIP; body.add(pelvis);
  const seat = sph(0.2, pants, 0, 0.02, 0, pelvis, 20); seat.scale.set(1.1, 0.6, 0.95);
  const legs = [], boots = costume === 'bob' || elf;
  for (const s of [-1, 1]) {
    const thigh = new THREE.Group(); thigh.position.set(0.105 * s, 0, 0); pelvis.add(thigh);
    add(new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.1, 8, 14), pants), thigh).position.y = -0.09;
    const knee = new THREE.Group(); knee.position.y = -0.18; thigh.add(knee);
    if (boots) { const sh = cyl(0.088, 0.082, 0.17, shoeM, 0, -0.1, 0, knee, 18); sh.castShadow = true; const lip = add(new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.018, 8, 20), shoeM), knee); lip.rotation.x = Math.PI / 2; lip.position.y = -0.015; }
    else if (tropical) { add(new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.09, 8, 14), skin), knee).position.y = -0.09; const hm = add(new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 18), pants), thigh); hm.rotation.x = Math.PI / 2; hm.position.y = -0.17; }
    else { add(new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.08, 8, 14), pants), knee).position.y = -0.08; }
    const ankle = new THREE.Group(); ankle.position.y = -0.18; knee.add(ankle);
    if (boots) { rbox(0.18, 0.1, 0.27, 0.05, shoeM, 0, -0.02, 0.04, ankle); rbox(0.19, 0.035, 0.28, 0.016, sole, 0, -0.065, 0.04, ankle); }
    else if (office) { rbox(0.18, 0.1, 0.29, 0.048, shoeM, 0, -0.02, 0.05, ankle); rbox(0.185, 0.03, 0.29, 0.014, vinyl('#0c0b0e'), 0, -0.065, 0.05, ankle); }
    else { rbox(0.19, 0.045, 0.3, 0.02, sole, 0, -0.06, 0.05, ankle); rbox(0.17, 0.09, 0.27, 0.045, shoeM, 0, 0, 0.045, ankle); rbox(0.14, 0.03, 0.08, 0.012, topDark, 0, 0.03, 0.12, ankle); }
    legs.push({ thigh, knee, ankle });
  }
  if (costume === 'bunny') sph(0.075, fabric('#ffffff'), 0, 0.12, -0.2, pelvis, 14);
  else if (costume === 'bear' || costume === 'tiger') sph(0.055, top, 0, 0.12, -0.19, pelvis, 12);
  else if (reindeer) sph(0.06, fabric('#f4ecdf'), 0, 0.13, -0.19, pelvis, 12);
  // ── torso
  const spine = new THREE.Group(); spine.position.y = HIP + 0.02; body.add(spine);
  const torso = add(new THREE.Mesh(new THREE.LatheGeometry(HOODIE_PROFILE, 28), top), spine); torso.scale.z = 0.86;
  const hem = add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 10, 30), topDark), spine); hem.rotation.x = Math.PI / 2; hem.scale.y = 0.86; hem.position.y = -0.03;
  if (hooded) {
    rbox(0.3, 0.13, 0.05, 0.025, topDark, 0, 0.1, 0.2, spine);
    if (costume === 'tiger') { const zip = bx(-0.012, 0.012, 0.0, 0.4, 0.215, 0.235, fabric('#ffffff'), spine); zip.castShadow = false; }
    for (const s of [-1, 1]) {
      const str = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.1, 4, 8), fabric('#ffffff')), spine); str.position.set(0.05 * s, 0.33, 0.2); str.rotation.x = -0.25;
      sph(0.018, fabric('#ffffff'), 0.05 * s, 0.26, 0.225, spine, 8);
    }
  } else if (office) {                                              // collar, black tie, belt with silver buckle
    const tieM = vinyl(cfg.tie || '#141317', { roughness: 0.4, clearcoat: 0.3 });
    for (const s of [-1, 1]) { const cl = rbox(0.13, 0.03, 0.1, 0.012, top, 0.06 * s, 0.43, 0.15, spine); cl.rotation.set(-0.55, 0.35 * s, 0.75 * s); }
    const knot = rbox(0.07, 0.065, 0.05, 0.02, tieM, 0, 0.4, 0.2, spine); knot.rotation.x = -0.3;
    const tieGeo = new THREE.CylinderGeometry(0.075, 0.045, 0.3, 4, 1); const tie = add(new THREE.Mesh(tieGeo, tieM), spine); tie.rotation.set(-0.22, Math.PI / 4, 0); tie.scale.set(1, 1, 0.3); tie.position.set(0, 0.22, 0.24);
    const tip = add(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.07, 4), tieM), spine); tip.rotation.set(Math.PI - 0.22, Math.PI / 4, 0); tip.scale.set(1, 1, 0.35); tip.position.set(0, 0.045, 0.255);
    const belt = add(new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.032, 10, 32), vinyl('#141317')), spine); belt.rotation.x = Math.PI / 2; belt.scale.y = 0.86; belt.position.y = -0.005;
    rbox(0.075, 0.05, 0.02, 0.01, new THREE.MeshPhysicalMaterial({ color: '#d9dde3', metalness: 1, roughness: 0.25 }), 0, -0.005, 0.215, spine);
  } else if (tropical) {                                            // open-collar party shirt + gold chain
    const v = sph(0.1, skin, 0, 0.405, 0.17, spine, 16); v.scale.set(0.9, 0.7, 0.45);
    for (const s of [-1, 1]) { const lap = rbox(0.14, 0.025, 0.12, 0.012, top, 0.085 * s, 0.415, 0.17, spine); lap.rotation.set(-0.5, 0.3 * s, 0.55 * s); }
    const chain = add(new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.009, 8, 40), gold), spine, false); chain.rotation.x = Math.PI / 2 - 0.55; chain.position.set(0, 0.4, 0.06);
    sph(0.022, gold, 0, 0.3, 0.205, spine, 10);
    for (let i = 0; i < 3; i++) sph(0.013, new THREE.MeshBasicMaterial({ color: '#fff7e0' }), 0, 0.22 - i * 0.08, 0.245 - i * 0.008, spine, 8);
  } else if (elf) {                                                 // white collar, belt with a gold buckle
    const col = add(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.055, 12, 26), fabric('#ffffff')), spine); col.rotation.x = Math.PI / 2; col.position.y = 0.43;
    const belt = add(new THREE.Mesh(new THREE.TorusGeometry(0.236, 0.032, 10, 32), vinyl('#2b1a12')), spine); belt.rotation.x = Math.PI / 2; belt.scale.y = 0.86; belt.position.y = 0.03;
    rbox(0.1, 0.075, 0.025, 0.012, gold, 0, 0.03, 0.215, spine);
  } else { const col = add(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.055, 12, 26), topDark), spine); col.rotation.x = Math.PI / 2; col.position.y = 0.43; }  // turtleneck
  // ── arms
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(0.23 * s, 0.36, 0); sh.rotation.z = 0.14 * s; spine.add(sh);
    sph(0.085, top, 0, 0, 0, sh, 14);
    add(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.09, 8, 12), top), sh).position.y = -0.08;
    const elbow = new THREE.Group(); elbow.position.y = -0.16; sh.add(elbow);
    if (office) {
      add(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.07, 8, 12), skin), elbow).position.y = -0.06;
      const roll = add(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.035, 10, 20), top), elbow); roll.rotation.x = Math.PI / 2; roll.position.y = 0.005;
    } else if (tropical) {
      add(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.07, 8, 12), skin), elbow).position.y = -0.06;
      const sl = add(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 8, 18), top), sh); sl.rotation.x = Math.PI / 2; sl.position.y = -0.14;
    } else {
      add(new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.06, 8, 12), top), elbow).position.y = -0.05;
      const cf = add(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.022, 8, 16), topDark), elbow); cf.rotation.x = Math.PI / 2; cf.position.y = -0.11;
    }
    const hand = sph(0.07, skin, 0, -0.16, 0.005, elbow, 16); hand.scale.set(1, 1.05, 0.9);
    arms.push({ sh, elbow, s });
  }
  // ── head: big, with big glossy eyes
  const HR = 0.43;
  const head = new THREE.Group(); head.position.y = 0.83; spine.add(head);
  const skull = sph(HR, skin, 0, 0, 0, head, 40); skull.scale.set(tropical ? 1.12 : 1.06, 0.95, 0.97);
  const irisM = vinyl(cfg.eyes || '#6a4330', { roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, emissive: new THREE.Color(cfg.eyes || '#6a4330'), emissiveIntensity: cfg.eyeGlow ?? 0.12 });
  const eyes = [];
  if (tropical) {                                                   // round sunglasses, thick brows, ears with gold hoops
    const lensM = new THREE.MeshPhysicalMaterial({ color: '#121016', roughness: 0.04, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.02 });
    const frameM = new THREE.MeshPhysicalMaterial({ color: '#1a1a1e', roughness: 0.3, metalness: 0.6 });
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(0.17 * s, -0.03, 0.4); g.rotation.y = 0.32 * s; head.add(g);
      const lens = cyl(0.108, 0.108, 0.028, lensM, 0, 0, 0, g, 32); lens.rotation.x = Math.PI / 2;
      add(new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.013, 10, 36), frameM), g, false);
      const sh1 = sph(0.03, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 }), -0.045 * s, 0.045, 0.016, g, 10); sh1.scale.set(1.3, 0.45, 0.2); sh1.castShadow = false;
      rod(V(0.27 * s, -0.01, 0.33), V(0.43 * s, 0.0, 0.03), 0.01, frameM, head);
      const brow = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.09, 6, 10), hairM), head, false); brow.position.set(0.17 * s, 0.13, 0.4); brow.rotation.z = Math.PI / 2 - 0.12 * s;
      const ear = sph(0.085, skin, 0.455 * s, -0.04, 0, head, 16); ear.scale.set(0.5, 1, 0.75);
      const hoop = add(new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 8, 18), gold), head, false); hoop.position.set(0.47 * s, -0.135, 0.02); hoop.rotation.y = Math.PI / 2;
      const bl = sph(0.07, new THREE.MeshBasicMaterial({ color: '#ff8f8f', transparent: true, opacity: 0.45, depthWrite: false }), 0.28 * s, -0.14, 0.3, head, 16); bl.scale.set(1, 0.55, 0.3); bl.castShadow = false;
    }
    rod(V(-0.065, -0.02, 0.45), V(0.065, -0.02, 0.45), 0.011, frameM, head);
  }
  if (office) {
    const sclera = vinyl('#fbfbf8', { roughness: 0.2, clearcoat: 0.8 });
    for (const s of [-1, 1]) {
      const eye = new THREE.Group(); eye.position.set(0.155 * s, -0.02, 0.37); eye.rotation.y = 0.36 * s; head.add(eye); eyes.push(eye);
      const sc = sph(0.1, sclera, 0, 0, 0, eye, 22); sc.scale.set(0.95, 1.08, 0.42); sc.castShadow = false;
      const ir = sph(0.071, ink, 0.008 * s, -0.01, 0.016, eye, 20); ir.scale.set(0.95, 1.05, 0.42); ir.castShadow = false;
      sph(0.024, white, 0.032 * s, 0.03, 0.04, eye, 10).castShadow = false;
      sph(0.011, white, -0.015 * s, -0.04, 0.04, eye, 8).castShadow = false;
      const brow = add(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 8, 18, Math.PI * 0.62), hairM), head, false); brow.position.set(0.155 * s, 0.085, 0.398); brow.rotation.set(-0.2, 0.32 * s, Math.PI / 2 - Math.PI * 0.31);
      const ear = sph(0.115, vinyl(tint('#f08a70', 0.25)), 0.47 * s, -0.07, -0.01, head, 18); ear.scale.set(0.5, 1, 0.8);
      const earIn = sph(0.07, vinyl('#e9765c'), 0.5 * s, -0.07, 0.0, head, 14); earIn.scale.set(0.3, 0.9, 0.6);
      const bl = sph(0.085, new THREE.MeshBasicMaterial({ color: '#ff6f6f', transparent: true, opacity: 0.5, depthWrite: false }), 0.27 * s, -0.15, 0.3, head, 18); bl.scale.set(1, 0.75, 0.3); bl.castShadow = false;
    }
  }
  if (!tropical && !office) for (const s of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(0.158 * s, -0.035, 0.37); eye.rotation.y = 0.36 * s; head.add(eye); eyes.push(eye);
    const rimE = sph(0.088, ink, 0, 0, 0, eye, 22); rimE.scale.set(0.9, 1.12, 0.42); rimE.castShadow = false;
    const iris = sph(0.07, irisM, 0, -0.006, 0.012, eye, 22); iris.scale.set(0.88, 1.06, 0.42); iris.castShadow = false;
    const pupil = sph(0.033, ink, 0, -0.012, 0.024, eye, 14); pupil.scale.set(0.9, 1.1, 0.4); pupil.castShadow = false;
    sph(0.026, white, 0.028 * s, 0.038, 0.04, eye, 12).castShadow = false;
    sph(0.012, white, -0.026 * s, -0.04, 0.04, eye, 8).castShadow = false;
    if (cfg.lashes !== false) { const lash = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.04, 4, 8), ink), eye, false); lash.position.set(0.075 * s, 0.07, 0.005); lash.rotation.z = -0.9 * s; }
    const brow = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.05, 4, 8), hairM), head, false); brow.position.set(0.158 * s, 0.11, 0.385); brow.rotation.z = Math.PI / 2 + 0.16 * s;
    const bl = sph(0.07, new THREE.MeshBasicMaterial({ color: '#ff8fa6', transparent: true, opacity: 0.5, depthWrite: false }), 0.262 * s, -0.135, 0.3, head, 16); bl.scale.set(1, 0.55, 0.3); bl.castShadow = false;
  }
  sph(0.022, vinyl(shade(cfg.skin, 0.88)), 0, -0.1, 0.405, head, 10);
  if (reindeer) sph(0.058, vinyl('#e0262b', { emissive: new THREE.Color('#ff2a2a'), emissiveIntensity: 0.35, clearcoat: 1 }), 0, -0.085, 0.405, head, 16).castShadow = false;   // red nose
  if (tropical || office) { const sm = add(new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 6, 18, Math.PI), ink), head, false); sm.rotation.z = Math.PI; sm.position.set(0, -0.17, 0.388); }
  else {
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.042, 20, Math.PI, Math.PI), new THREE.MeshBasicMaterial({ color: '#6b2633' })); mouth.position.set(0, -0.16, 0.39); mouth.rotation.x = -0.3; mouth.scale.set(1, 0.8, 1); head.add(mouth);
    const tongue = new THREE.Mesh(new THREE.CircleGeometry(0.02, 14), new THREE.MeshBasicMaterial({ color: '#ff7f91' })); tongue.position.set(0, -0.183, 0.395); tongue.rotation.x = -0.3; tongue.scale.set(1.2, 0.6, 1); head.add(tongue);
  }
  const ears = new THREE.Group(); head.add(ears);           // sways like hair
  if (hooded) {
    // hair peeking out of the hood
    for (const [x, y, sc, rz] of [[0, 0.25, 1, 0], [-0.15, 0.22, 0.85, 0.5], [0.15, 0.22, 0.85, -0.5], [-0.27, 0.14, 0.65, 0.8], [0.27, 0.14, 0.65, -0.8]]) {
      const lock = sph(0.11 * sc, hairM, x, y, 0.33 - Math.abs(x) * 0.25, head, 16); lock.scale.set(1.15, 0.8, 0.75); lock.rotation.z = rz;
    }
    if (cfg.hairStyle === 'long') for (const s of [-1, 1]) { const t = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.24, 8, 12), hairM), head); t.position.set(0.3 * s, -0.24, 0.17); t.rotation.z = 0.12 * s; }
    // hood with a wide face opening, soft rim and ears
    const hoodMap = costume === 'tiger' ? stripeTex(cfg.shirt, shade(cfg.shirt, 0.78)) : null;
    const OPEN = 1.12, HOODR = 0.49;
    const hoodGeo = new THREE.SphereGeometry(HOODR, 44, 30, 0, Math.PI * 2, OPEN, Math.PI - OPEN); hoodGeo.rotateX(Math.PI / 2);
    const hood = add(new THREE.Mesh(hoodGeo, fabric(cfg.shirt, tint(cfg.shirt, 0.6), hoodMap)), head); hood.material.side = THREE.DoubleSide; hood.position.set(0, 0.02, -0.04);
    const rim = add(new THREE.Mesh(new THREE.TorusGeometry(HOODR * Math.sin(OPEN), 0.06, 14, 44), costume === 'tiger' ? fabric('#ffffff') : top), head); rim.position.set(0, 0.02, -0.04 + HOODR * Math.cos(OPEN));
    ears.position.set(0, 0.4, -0.06);
    if (costume === 'bunny') for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(0.15 * s, 0, 0); e.rotation.z = -0.22 * s; e.rotation.x = -0.1; ears.add(e);
      const outer = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.32, 8, 14), top), e); outer.position.y = 0.22; outer.scale.z = 0.55;
      const inn = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.26, 8, 12), inner), e); inn.position.set(0, 0.22, 0.03); inn.scale.z = 0.4;
    } else if (costume === 'cat') for (const s of [-1, 1]) {
      const e = add(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 4), top), ears); e.position.set(0.22 * s, 0.03, 0); e.rotation.set(0, Math.PI / 4, -0.35 * s); e.scale.z = 0.6;
    } else if (reindeer) {                                          // floppy ears + antlers
      const antler = vinyl('#c9a27a', { roughness: 0.5, clearcoat: 0.2 });
      for (const s of [-1, 1]) {
        const e = sph(0.085, top, 0.31 * s, -0.1, 0.02, ears, 14); e.scale.set(1.4, 0.6, 0.55); e.rotation.z = -0.5 * s;
        const a0 = V(0.15 * s, -0.02, 0), a1 = V(0.26 * s, 0.25, -0.02), a2 = V(0.34 * s, 0.44, -0.05), b1 = V(0.12 * s, 0.36, 0), b2 = V(0.44 * s, 0.28, -0.03);
        rod(a0, a1, 0.03, antler, ears); rod(a1, a2, 0.026, antler, ears); rod(V(0.21 * s, 0.15, -0.01), b1, 0.022, antler, ears); rod(a1, b2, 0.022, antler, ears);
        for (const q of [a2, b1, b2]) sph(0.026, antler, q.x, q.y, q.z, ears, 8);
      }
    } else for (const s of [-1, 1]) {                               // bear / tiger: round ears
      const e = sph(0.12, top, 0.27 * s, -0.02, 0, ears, 18); e.scale.z = 0.62;
      const ei = sph(0.072, costume === 'tiger' ? fabric('#ffffff') : inner, 0.27 * s, -0.025, 0.05, ears, 14); ei.scale.z = 0.35;
    }
  } else if (office) {
    // neat black side-swept quiff
    const crown = add(new THREE.Mesh(new THREE.SphereGeometry(0.455, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.38), hairM), head); crown.position.set(0, 0.035, -0.03); crown.scale.set(1.08, 1, 1.03);
    const sides = add(new THREE.Mesh(new THREE.SphereGeometry(0.45, 40, 20, Math.PI / 2 + 1.3, Math.PI * 2 - 2.6, Math.PI * 0.34, Math.PI * 0.1), hairM), head); sides.position.set(0, 0.02, -0.02); sides.scale.set(1.08, 1, 1.02);
    ears.position.set(0, 0.34, 0.05);
    const sweep = sph(0.17, hairM, 0.02, 0.06, 0.16, ears, 24); sweep.scale.set(2.2, 0.85, 1.15); sweep.rotation.set(-0.3, 0, -0.18);
    const curl = sph(0.1, hairM, 0.26, 0.04, 0.2, ears, 18); curl.scale.set(1.3, 0.9, 1);
    const back = sph(0.16, hairM, -0.05, 0.08, -0.12, ears, 18); back.scale.set(2.0, 0.8, 1.3);
  } else if (tropical) {
    // slicked-back pompadour with short faded sides
    const crown = add(new THREE.Mesh(new THREE.SphereGeometry(0.455, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.43), hairM), head); crown.position.set(0, 0.035, -0.03); crown.scale.set(1.1, 1, 1.03);
    const fade = add(new THREE.Mesh(new THREE.SphereGeometry(0.445, 40, 20, Math.PI / 2 + 1.25, Math.PI * 2 - 2.5, Math.PI * 0.36, Math.PI * 0.2), vinyl(tint(cfg.hair, 0.18), { roughness: 0.8, clearcoat: 0 })), head); fade.position.set(0, 0.02, -0.02); fade.scale.set(1.1, 1, 1.02);
    ears.position.set(0, 0.36, 0.06);
    const quiff = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.28, 10, 18), hairM), ears); quiff.rotation.x = Math.PI / 2 + 0.45; quiff.position.set(0, 0.03, 0.06); quiff.scale.set(1.7, 1, 0.9);
    const front = sph(0.13, hairM, 0, 0.12, 0.22, ears, 20); front.scale.set(1.9, 0.95, 1.0); front.rotation.x = -0.35;
    for (const s of [-1, 1]) { const w = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.24, 8, 12), hairM), ears); w.rotation.set(Math.PI / 2 - 0.2, 0, 0.35 * s); w.position.set(0.17 * s, 0.0, -0.06); }
  } else {
    // glossy sculpted bob with a straight fringe (vinyl-toy look)
    const crown = add(new THREE.Mesh(new THREE.SphereGeometry(0.47, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.42), hairM), head); crown.position.set(0, 0.03, -0.02); crown.scale.set(1.04, 1, 1);
    const sides = add(new THREE.Mesh(new THREE.SphereGeometry(0.47, 40, 24, Math.PI / 2 + 0.98, Math.PI * 2 - 1.96, Math.PI * 0.3, Math.PI * 0.38), hairM), head); sides.position.set(0, 0.03, -0.02); sides.scale.set(1.04, 1, 1);
    sides.material.side = THREE.DoubleSide;
    const fringe = add(new THREE.Mesh(new THREE.CylinderGeometry(0.455, 0.47, 0.2, 40, 1, true, -0.95, 1.9), hairM), head); fringe.position.set(0, 0.2, -0.02); fringe.material.side = THREE.DoubleSide;
    const fr2 = add(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 8, 40, 1.9), hairM), head); fr2.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.95 + Math.PI); fr2.position.set(0, 0.1, -0.02);
    for (const s of [-1, 1]) { const tip = sph(0.08, hairM, 0.4 * s, -0.2, 0.08, head, 14); tip.scale.set(0.7, 1, 1.1); }
    ears.position.set(0, 0.2, -0.1);
    if (elf) {                                                      // pointy hat with a pom-pom, pointy ears
      const hg = new THREE.Group(); hg.position.set(0, 0.2, -0.04); hg.rotation.set(-0.3, 0, 0.12); ears.add(hg);
      const brim = add(new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.07, 12, 36), fabric('#ffffff')), hg); brim.rotation.x = Math.PI / 2;
      const cone = add(new THREE.Mesh(new THREE.ConeGeometry(0.43, 0.75, 28), top), hg); cone.position.y = 0.37;
      sph(0.085, fabric('#ffffff'), 0, 0.78, 0, hg, 14);
      for (const s of [-1, 1]) { const e = add(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 12), skin), head); e.position.set(0.47 * s, -0.02, -0.02); e.rotation.z = -1.2 * s; e.scale.z = 0.5; }
    } else {
      const bow = new THREE.Group(); bow.position.set(-0.3, 0.32, 0.12); bow.rotation.z = 0.5; ears.add(bow);  // little hair clip
      for (const s of [-1, 1]) { const b = sph(0.05, vinyl(cfg.shoes || '#ff9bb5'), 0.045 * s, 0, 0, bow, 12); b.scale.set(1, 0.7, 0.5); }
    }
  }
  const hat = new THREE.Group(); hat.position.set(0.02, hooded ? 0.47 : (tropical || office) ? 0.6 : 0.5, (tropical || office) ? -0.12 : 0.02); hat.rotation.z = -0.18; hat.visible = false; head.add(hat);
  {                                                                 // Santa hat (the host always wears one; everyone at the reveal)
    const brim = add(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 10, 28), fabric('#ffffff')), hat); brim.rotation.x = Math.PI / 2;
    const cone = add(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.44, 24), fabric('#d42a2a', '#ff9a9a')), hat); cone.position.set(0.05, 0.21, 0); cone.rotation.z = -0.32;
    sph(0.065, fabric('#ffffff'), 0.14, 0.41, 0, hat, 12);
  }
  const bubble = document.createElement('div'); bubble.className = 'bubble'; bubbleLayer.appendChild(bubble);
  const c = { idx, slot: idx, noHat: elf, cfg, root, body, pelvis, spine, legs, arms, head, eyes, hairBack: ears, hat, bubble, layer: 0, yaw: 0, goalYaw: 0, path: [], speed: 2.2, phase: 0, mode: 'idle',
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
const ALL_SEATS = [...SEATS, ...BENCH_SEATS];
function sit(c, s) { c.mode = 'sit'; c.path = []; c.onArrive = null; c.root.position.set(s.seat[0], s.y, s.seat[1]); c.goalYaw = s.yaw; c.layer = 0; c.seat = s; }
function standUp(c) {
  if (c.mode !== 'sit') return;
  const p = c.root.position, d = (s) => Math.hypot(s.seat[0] - p.x, s.seat[1] - p.z);
  const s = c.seat || ALL_SEATS.reduce((b, s) => (d(s) < d(b) ? s : b));
  c.mode = 'idle'; c.seat = null; p.set(s.app[0], heightAt(0, s.app[0], s.app[1]) ?? 0, s.app[1]);
  if (c === me()) onStoodUp();
}
const seatTaken = (s) => chars.some(c => c.mode === 'sit' && Math.hypot(c.root.position.x - s.seat[0], c.root.position.z - s.seat[1]) < 0.2);
function jump(c) { c.jumpT = 0.55; }
function settle(c) { // keep feet on the floor and pick the right floor on the stairs
  const p = c.root.position;
  if (onStair(p.x, p.z)) c.layer = heightAt(0, p.x, p.z) > (GFH + UFH) / 2 ? 1 : 0;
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
  const eyeY = c.blink > 0 ? 0.12 : 1; c.eyes.forEach(e => e.scale.y = lerp(e.scale.y, eyeY, Math.min(1, dt * 40)));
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

  if (c.mode === 'sit') {
    c.legs.forEach(l => { L(l.thigh.rotation, 'x', -1.45); L(l.knee.rotation, 'x', 1.4); L(l.ankle.rotation, 'x', 0.05); });
    c.arms.forEach(a => { L(a.sh.rotation, 'x', -0.35); L(a.elbow.rotation, 'x', -0.7); L(a.sh.rotation, 'z', 0.12 * a.s); });
    L(c.spine.rotation, 'x', -0.08); L(c.spine.rotation, 'y', 0); L(c.pelvis.rotation, 'y', 0);
    L(c.body.position, 'y', Math.sin(t * 2.2 + c.idx * 2) * 0.004); L(c.body.rotation, 'z', 0); L(c.pelvis.position, 'x', 0);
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
      if (a.s > 0 && waving) { sx = 0; sz = 2.6 + Math.sin(t * 16) * 0.25; el = -0.5 - Math.sin(t * 16) * 0.35; }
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
  // head: steady while walking, looks at the other character or glances around when idle
  let look = 0;
  if (walkW < 0.4 && c.mode !== 'sit') {
    let o = null, od = 5; for (const k of chars) { if (k === c) continue; const dd = Math.hypot(k.root.position.x - pos.x, k.root.position.z - pos.z); if (dd < od) { od = dd; o = k; } }
    if (o) { const dx = o.root.position.x - pos.x, dz = o.root.position.z - pos.z, d = Math.hypot(dx, dz); if (d < 5 && d > 0.3) { let a = Math.atan2(dx, dz) - c.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < 1.6) look = clamp(a, -0.9, 0.9); } }
    if (!look) look = c.glance;
  }
  c.lookYaw = lerp(c.lookYaw, look * (1 - walkW), Math.min(1, dt * 4));
  c.head.rotation.y = c.lookYaw;
  c.head.rotation.x = -c.spine.rotation.x * 0.55 + Math.sin(2 * ph) * 0.03 * walkW;
  c.head.rotation.z = (1 - walkW) * Math.sin(t * 1.3 + c.idx * 3) * 0.05;
  // hair trails behind with a little bounce
  const hairT = walkW * lerp(0.15, 0.4, runW) + Math.sin(2 * ph) * 0.09 * walkW + air * 0.25 - crouch * 0.1 - c.head.rotation.x * 0.5;
  c.hairBack.rotation.x = lerp(c.hairBack.rotation.x, hairT, Math.min(1, dt * 7));
  c.hairBack.rotation.z = lerp(c.hairBack.rotation.z, -c.body.rotation.z * 1.5, Math.min(1, dt * 6));

  if (c.hat.visible && c.hatPop < 1) { c.hatPop = Math.min(1, c.hatPop + dt * 3); c.hat.scale.setScalar(ease(c.hatPop) * 1.08); }
  if (c.bubbleT > 0) { c.bubbleT -= dt; if (c.bubbleT <= 0) c.bubble.classList.remove('show'); }
}


// ───────────────────────── shared state (filled from the server) ─────────────────────────
const S = {
  code: (location.pathname.match(/^\/h\/([a-z0-9]{6,12})/) || [])[1] || new URLSearchParams(location.search).get('h') || '',
  me: null, room: null, members: new Map(), chat: [], mail: { giftee: [], santa: [] }, giftee: null, drops: new Map(), pairs: null,
  unread: { chat: 0, mail: 0 },
};
const memberOf = (slot) => S.members.get(slot);
const nameOf = (slot) => memberOf(slot)?.name || 'someone';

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
// the four special places of a Secret Santa house
registerSpot('stockings', tvG, { special: true, stand: [-3.3, -6.05], look: [-3.3, G1 + 0.4, -6.7], marker: [-3.3, G1 + 2.75, -7.0], area: [-4.85, -1.75, -7.25, -6.55], action: 'Stockings & wishlists' });
registerSpot('tree', treeG, { special: true, stand: [RT.x + 1.3, RT.z + 0.35], look: [RT.x, G1 + 1.2, RT.z], marker: [RT.x, G1 + 3.05, RT.z], area: [RT.x - 0.9, RT.x + 0.9, RT.z - 0.85, RT.z + 0.85], action: 'The Christmas tree' });
registerSpot('bench', benchG, { special: true, stand: BENCH_SEATS[1].app, look: [BENCH.x, 0.5, 6.2], marker: [BENCH.x, 1.75, 6.2], area: [BENCH.x - 0.5, BENCH.x + 0.25, BENCH.z0 - 0.65, BENCH.z1], action: 'Sit & chat' });
registerSpot('mailbox', mailG, { special: true, stand: [MAILBOX.x - 0.7, MAILBOX.z], look: [MAILBOX.x, 1.1, MAILBOX.z], marker: [MAILBOX.x, 2.0, MAILBOX.z], area: [MAILBOX.x - 0.25, MAILBOX.x + 0.25, MAILBOX.z - 0.32, MAILBOX.z + 0.32], action: 'Santa\'s mailbox' });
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
registerSpot('balloons', balloonG, { L: 1, stand: [-5.3, -2.0], look: [BAL.x, U1 + 2.5, BAL.z], marker: [BAL.x, U1 + 3.9, BAL.z], area: [BAL.x - 0.35, BAL.x + 0.35, BAL.z - 0.3, BAL.z + 0.3], action: 'Poke the baubles',
  act: () => { balloonJiggle = 1; burst(V(BAL.x, U1 + 2.8, BAL.z), 70, 2.2); } });
const funById = Object.fromEntries((C.spots || []).filter(s => spotDefs[s.id]).map(s => [s.id, s]));
const spotIds = Object.keys(spotDefs).filter(id => spotDefs[id].special || funById[id]);

const sparkleTex = canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,230,150,.9)'); r.addColorStop(.35, 'rgba(255,200,90,.35)'); r.addColorStop(1, 'rgba(255,200,90,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 14); g.quadraticCurveTo(70, 58, 114, 64); g.quadraticCurveTo(70, 70, 64, 114); g.quadraticCurveTo(58, 70, 14, 64); g.quadraticCurveTo(58, 58, 64, 14); g.fill();
});
const pokedKey = () => `ss-poked-${S.code}`;
const poked = new Set(JSON.parse(localStorage.getItem(pokedKey()) || '[]'));
for (const id of spotIds) {
  const d = spotDefs[id];
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  m.position.set(...d.marker); m.renderOrder = 10; scene.add(m);
  d.markerSprite = m; d.markerBase = m.position.y; d.markerPh = rnd() * 6; d.markerSize = d.special ? 0.55 : 0.36;
  m.visible = d.special || !poked.has(id);
  m.userData.spot = id; pickables.push(m);
}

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
const upperFade = fadeSet(upperG), roofFade = fadeSet(roofG);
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
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(1, 1, 1), ZERO = V(0, 0, 0);
function burst(origin, count, speed = 2.5, area = 0, floorY = null) {
  for (let n = 0; n < count; n++) {
    const q = cp[confIdx = (confIdx + 1) % CONF_N];
    q.p.copy(origin); if (area) { q.p.x += (Math.random() - .5) * area; q.p.z += (Math.random() - .5) * area; }
    const a = Math.random() * 6.28, up = area ? -Math.random() * 0.5 : 1.5 + Math.random() * 2.5;
    q.v.set(Math.cos(a) * speed * Math.random(), up, Math.sin(a) * speed * Math.random());
    q.s.set(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4); q.r.set(Math.random() * 6, Math.random() * 6, 0); q.life = 7 + Math.random() * 3;
    let fy = floorY;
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

const heartTex = canvasTex(64, 64, (g) => { g.fillStyle = '#d94141'; g.font = '56px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♥', 32, 36); });
const floaters = [];
function floater(tex, pos, vel, life, size, tint) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: tint || '#fff' }));
  s.position.copy(pos); s.scale.setScalar(size); scene.add(s); floaters.push({ s, vel, life, max: life, size });
}
function hearts(p) { const tints = ['#d94141', '#f47b9c', '#ff9fb0']; for (let i = 0; i < 10; i++) setTimeout(() => floater(heartTex, p.clone().add(V((Math.random() - .5) * .4, 0, (Math.random() - .5) * .4)), V((Math.random() - .5) * .3, 0.9 + Math.random() * .5, (Math.random() - .5) * .3), 2.4, 0.22 + Math.random() * .12, tints[i % 3]), i * 110); }
function updateFloaters(dt) {
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i]; f.life -= dt; f.s.position.addScaledVector(f.vel, dt);
    f.s.material.opacity = Math.min(1, f.life / (f.max * 0.5)); f.s.scale.setScalar(f.size * (1 + (1 - f.life / f.max) * 0.6));
    if (f.life <= 0) { scene.remove(f.s); f.s.material.dispose(); floaters.splice(i, 1); }
  }
}
// gentle snowfall; flakes over the house melt into the roof instead of falling through it
const SNOW_N = REDUCED ? 220 : LOWEND ? 500 : 900;
const snowPos = new Float32Array(SNOW_N * 3), snowVel = new Float32Array(SNOW_N);
const snowSpawn = (i, top) => { snowPos[i * 3] = (Math.random() * 2 - 1) * 10.5; snowPos[i * 3 + 1] = top ? 12 + Math.random() * 3 : Math.random() * 14; snowPos[i * 3 + 2] = (Math.random() * 2 - 1) * 10.5; snowVel[i] = 0.35 + Math.random() * 0.45; };
for (let i = 0; i < SNOW_N; i++) snowSpawn(i, false);
const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const flakeTex = canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.5, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
const snowMat = new THREE.PointsMaterial({ size: 5 * renderer.getPixelRatio(), map: flakeTex, transparent: true, depthWrite: false, sizeAttenuation: false, toneMapped: false });
const snow = new THREE.Points(snowGeo, snowMat); snow.frustumCulled = false; snow.renderOrder = 5; scene.add(snow);
function snowLite() { snowGeo.setDrawRange(0, SNOW_N >> 1); }
let snowRate = 1;
function updateSnow(dt, t) {
  for (let i = 0; i < SNOW_N; i++) {
    const k = i * 3; snowPos[k + 1] -= snowVel[i] * dt * snowRate;
    snowPos[k] += Math.sin(t * 0.8 + i) * 0.12 * dt; snowPos[k + 2] += Math.cos(t * 0.6 + i * 1.3) * 0.1 * dt;
    const x = snowPos[k], y = snowPos[k + 1], z = snowPos[k + 2];
    if (y < 0 || (y < ROOF + 0.4 && x > -7.6 && x < 4.8 && z > -7.6 && z < 0.5)) snowSpawn(i, true);
  }
  snowGeo.attributes.position.needsUpdate = true;
}

// ───────────────────────── Santa's sleigh (flies over when names are drawn) ─────────────────────────
const sleighG = new THREE.Group(); sleighG.visible = false; scene.add(sleighG);
const deer = [];
{
  const red = mat('#c43a3a', { roughness: 0.4 }), gold = mat('#f2b544', { roughness: 0.3, metalness: 0.4 }), brown = mat('#8a5a3c', { roughness: 0.8 }), dark = mat('#4a2e1e');
  const sl = new THREE.Group(); sleighG.add(sl);
  rbox(1.0, 0.38, 0.6, 0.12, red, 0, 0.42, 0, sl); rbox(0.3, 0.5, 0.62, 0.12, red, -0.42, 0.62, 0, sl);
  for (const z of [-0.26, 0.26]) { rod(V(-0.55, 0.12, z), V(0.55, 0.12, z), 0.025, gold, sl); rod(V(0.55, 0.12, z), V(0.68, 0.3, z), 0.025, gold, sl); rod(V(-0.3, 0.12, z), V(-0.3, 0.26, z), 0.02, gold, sl); rod(V(0.3, 0.12, z), V(0.3, 0.26, z), 0.02, gold, sl); }
  const sack = sph(0.28, mat('#2f8a4e', { roughness: 0.9 }), -0.15, 0.75, 0, sl, 16); sack.scale.set(1, 1.1, 0.9);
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
function flySleigh(done) { sleigh = { t: 0, done, trail: 0 }; sleighG.visible = true; sleighBells(); }
function updateSleigh(dt) {
  if (!sleigh) return;
  sleigh.t += dt; const k = sleigh.t / 5.2;
  const a = V(-15, 7.5, 9), b = V(13, 10, -11), p = a.clone().lerp(b, k); p.y += Math.sin(k * Math.PI) * 2 + Math.sin(sleigh.t * 5) * 0.12;
  sleighG.position.copy(p); sleighG.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x); sleighG.rotation.z = Math.cos(k * Math.PI) * 0.15;
  deer.forEach((r, i) => r.legs.forEach((l, j) => { l.rotation.z = Math.sin(sleigh.t * 12 + i + j * 1.7) * 0.6; }));
  sleigh.trail -= dt;
  if (sleigh.trail < 0) { sleigh.trail = 0.05; floater(sparkleTex, p.clone().add(V(-0.6, 0.3, 0)), V(0, -0.4, 0), 1.6, 0.35 + Math.random() * 0.2, Math.random() < 0.5 ? '#ffe7a0' : '#ffffff'); }
  if (k >= 1) { sleighG.visible = false; const d = sleigh.done; sleigh = null; d && d(); }
}

// ───────────────────────── sound (tiny synth, no files) ─────────────────────────
let AC = null, muted = localStorage.getItem('ss-muted') === '1';
const ac = () => (AC ||= new (window.AudioContext || window.webkitAudioContext)());
function tone(f, t0, dur, type = 'sine', gain = 0.1) {
  if (muted) return; const a = ac(), o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.05);
}
const chime = () => { if (muted) return; const t = ac().currentTime; [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.07, 0.6, 'triangle', 0.06)); };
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

// ───────────────────────── camera ─────────────────────────
let zoomTween = null, camFocus = null;
function zoomTo(z, dur = 1.2) { zoomTween = { z0: camera.zoom, z1: z, t: 0, dur }; }
const rpgZoom = () => (innerWidth < 640 ? 2.6 : 1.6);
const _fwd = V(), _right = V();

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
function dropChar(slot) {
  const c = bySlot.get(slot); if (!c) return;
  scene.remove(c.root);
  c.root.traverse(o => {
    if (!o.isMesh) return;
    const i = pickables.indexOf(o); if (i >= 0) pickables.splice(i, 1);
    o.geometry.dispose(); for (const m of [].concat(o.material)) { m.map && m.map.dispose(); m.dispose(); }
  });
  c.bubble.remove(); c.tag.remove();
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
function refreshHat(c) {
  const want = !c.noHat && (c.member?.admin || S.room?.phase === 'revealed');
  if (want && !c.hat.visible) { c.hat.visible = true; c.hatPop = 0; c.hat.scale.setScalar(0.001); }
  if (!want) c.hat.visible = false;
}
function syncMembers() {
  for (const slot of [...bySlot.keys()]) if (!S.members.has(slot)) dropChar(slot);
  for (const m of S.members.values()) placeChar(m);
  buildStockings(); ui.renderMembers(); updateHud();
}

// ───────────────────────── game state + interactions ─────────────────────────
let started = false, busy = false, show = null;
let placing = false, creating = false;
const ACTION_DROP = { hint: 'Read the hint', task: 'See the task', note: 'Read the note' };
const rectDist = ([xa, xb, za, zb], x, z) => Math.hypot(Math.max(xa - x, 0, x - xb), Math.max(za - z, 0, z - zb));
let near = null;
function findNear(P = me()) {
  if (!P || !started || busy || dialogOpen() || ui.modalOpen() || show || creating) return null;
  const p = P.root.position;
  const px = p.x + Math.sin(P.yaw) * 0.45, pz = p.z + Math.cos(P.yaw) * 0.45;
  let best = null, bd = 0.7;
  for (const id of spotIds) {
    const d = spotDefs[id]; if (d.L !== P.layer) continue;
    const dd = Math.min(rectDist(d.area, px, pz), rectDist(d.area, p.x, p.z) + 0.15); if (dd < bd) { bd = dd; best = id; }
  }
  for (const d of S.drops.values()) {
    if (d.L !== P.layer) continue;
    const dd = Math.hypot(d.x - p.x, d.z - p.z) - 0.25; if (dd < bd) { bd = dd; best = 'drop:' + d.id; }
  }
  return best;
}
function markPoked(id) {
  const d = spotDefs[id]; if (!d || d.special || poked.has(id)) return;
  poked.add(id); localStorage.setItem(pokedKey(), JSON.stringify([...poked])); d.markerSprite.visible = false;
}
function visit(id, walk = true) {
  const who = me(); if (!who || !started || busy || show) return;
  if (id.startsWith('drop:')) {
    const d = S.drops.get(+id.slice(5)); if (!d) return;
    const open = () => {
      face(who, d.x, d.z); ui.dropView(d);
      if (dropFresh(d) && markDropSeen(d)) { chime(); burst(V(d.x, dropY(d), d.z), 40, 1.6); if (d.kind === 'note') hearts(V(d.x, dropY(d), d.z)); }
    };
    if (walk) { busy = true; goTo(who, d.x, d.z + 0.6, () => { busy = false; open(); }, d.L); } else open();
    return;
  }
  const d = spotDefs[id]; if (!d) return;
  ui.closeDrawer();
  busy = true; blip();
  const sofa = id === 'sofa', bench = id === 'bench';
  let stand = d.stand, seat = null;
  if (sofa || bench) { seat = freeSeat(sofa ? SEATS : BENCH_SEATS); if (!seat) { busy = false; toast(sofa ? 'The sofa is full!' : 'The bench is full! Chat from 💬 instead.'); if (bench) ui.openDrawer('chat'); return; } stand = seat.app; }
  zoomTo(rpgZoom() * 1.1);
  const go = (cb) => (walk ? goTo(who, stand[0], stand[1], cb, d.L) : cb());
  go(() => {
    face(who, d.look[0], d.look[2]);
    setTimeout(() => {
      busy = false; zoomTo(rpgZoom());
      if (d.special) return useSpecial(id, seat);
      who.reachT = 0.9; chime(); markPoked(id);
      if (sofa) sit(who, seat); else d.act?.(who);
      netSend({ t: 'visit', id });
      const f = funById[id];
      if (d.markerSprite && d.markerSprite.visible) burst(d.markerSprite.position, 30, 1.4, 0, d.L ? UFH : (heightAt(0, d.marker[0], d.marker[2]) ?? 0));
      if (f) { say(who, f.say, 2600); setTimeout(() => showCard({ kicker: 'a little something', title: f.title, text: f.text, button: 'Nice' }), 700); }
    }, 220);
  });
}
function useSpecial(id, seat) {
  const who = me();
  if (id === 'bench') { sit(who, seat); netSend({ t: 'visit', id: 'bench' }); ui.openDrawer('chat'); return; }
  if (id === 'stockings') { who.reachT = 0.9; ui.openStockings(); return; }
  if (id === 'mailbox') { who.reachT = 0.9; mailFlag.userData.up = false; ui.openDrawer('mail'); return; }
  if (id === 'tree') return treeCard();
}
function onStoodUp() { if (ui.drawerOpen() && ui.drawerTab() === 'chat' && !TOUCH) { /* keep chat open on desktop */ } }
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
    lines.push('', 'Keep it secret! Read their stocking, leave sneaky hints (📌), and send anonymous notes from the mailbox.');
    showCard({ kicker: 'your secret mission', title: `You are ${S.giftee ? S.giftee.name : '…'}'s Secret Santa`, text: lines.join('\n'), button: 'Shh, got it', alt: 'Read their wishlist' }, null, () => S.giftee && ui.openStockings(S.giftee.slot));
  } else {
    const list = orderPairs(S.pairs || []).map(p => `${nameOf(p.santa)} → ${nameOf(p.giftee)}`).join('\n');
    showCard({ kicker: 'merry christmas', title: 'Who was whose Secret Santa', text: list + '\n\n(Santa → giftee)', button: 'Merry Christmas!', alt: 'Watch the reveal again', letter: true }, null, () => playReveal(S.pairs, true));
  }
}
// ── dropping a hint / task / note anywhere
function beginDrop() {
  if (!started || show) return;
  ui.closeAll(); placing = true; document.body.classList.add('placing');
  toast('Tap anywhere on a floor to put it there (Esc to cancel)', null, 6000);
}
function cancelDrop() { placing = false; document.body.classList.remove('placing'); }
function placeAt(h) {
  const L = h.point.y > (GFH + UFH) / 2 - 0.3 && heightAt(1, h.point.x, h.point.z) !== null ? 1 : 0;
  const y = heightAt(L, h.point.x, h.point.z);
  if (y === null || Math.abs(y - h.point.y) > 1.2) { toast('Pick a spot on a floor, the garden or the deck'); return; }
  cancelDrop();
  ui.dropForm({ L, x: +h.point.x.toFixed(2), z: +h.point.z.toFixed(2) });
}

// ───────────────────────── input: keyboard, joystick, taps ─────────────────────────
const keys = new Set(), stick = { x: 0, y: 0 };
const MOVE_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
const typingIn = (e) => e.target && (e.target.closest?.('input, textarea, select, [contenteditable]'));
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'escape') {
    if (placing) { cancelDrop(); toast('Cancelled'); return; }
    if (dialogOpen()) return advanceCard();
    if (ui.closeTop()) return;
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
  if (!started || busy || dialogOpen() || show || creating) return;
  const [ix, iy] = inputVec(); if (!ix && !iy) return;
  if (P.mode === 'sit') standUp(P);
  P.path = []; P.onArrive = null;
  camera.getWorldDirection(_fwd); _fwd.y = 0; _fwd.normalize(); _right.set(-_fwd.z, 0, _fwd.x);
  const mx = _right.x * ix + _fwd.x * iy, mz = _right.z * ix + _fwd.z * iy, sp = 2.6 * dt;
  tryMove(P, mx * sp, mz * sp);
  P.goalYaw = Math.atan2(mx, mz); P.manual = true;
}
function remoteBrain(c, dt) {
  const p = c.net; c.path = []; c.onArrive = null;
  if (!p) { c.manual = false; return; }
  if (p.sit) { c.mode = 'sit'; c.root.position.set(p.x, p.y, p.z); c.goalYaw = p.yaw; c.manual = false; return; }
  if (c.mode === 'sit') { c.mode = 'idle'; c.seat = null; }
  const pos = c.root.position, d = Math.hypot(p.x - pos.x, p.z - pos.z);
  if (d > 3 || (c.layer !== p.L && !onStair(p.x, p.z))) { pos.x = p.x; pos.z = p.z; }
  else { const k = Math.min(1, dt * 10); pos.x = lerp(pos.x, p.x, k); pos.z = lerp(pos.z, p.z, k); }
  c.layer = p.L; c.goalYaw = p.yaw; c.manual = !!p.mv || d > 0.08;
}

// taps: tap the floor to walk there, tap a thing to go and use it
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
const solidHit = (h) => shown(h.object) && !h.object.isLine && !h.object.isPoints && !(h.object.material && h.object.material.transparent && h.object.material.opacity < 0.4 && !h.object.isSprite) && (!h.object.isSprite || h.object.material.opacity > 0.1);
function setRay(e) { const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); }
function pickSpot(e) { setRay(e); return ray.intersectObjects(pickables, false).find(solidHit) || null; }
function pickAny(e) { setRay(e); return ray.intersectObjects(scene.children, true).find(h => solidHit(h) && h.object !== conf && h.object !== snow && !(h.object.isSprite && h.object.userData.spot === undefined && h.object.userData.drop === undefined)) || null; }
function pickFloor(e) { setRay(e); return ray.intersectObjects(scene.children, true).find(h => solidHit(h) && !h.object.isSprite && h.object !== conf && h.object !== snow && h.object.userData.char === undefined && h.face && h.face.normal.y > 0.5) || null; }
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
  const h = pickSpot(e), u = h && h.object.userData; const id = u && u.spot && spotDefs[u.spot] && spotIds.includes(u.spot) ? u.spot : null;
  setHover(busy ? null : id);
  renderer.domElement.style.cursor = (id && !busy) || (u && (u.char !== undefined || u.drop !== undefined)) ? 'pointer' : 'grab';
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return; downAt = null;
  if (!started || dialogOpen() || show || creating) return;
  if (placing) { const h = pickFloor(e); if (h) placeAt(h); else toast('Pick a spot on a floor, the garden or the deck'); return; }
  if (busy) return;
  const T = me(); if (!T) return;
  const h = pickAny(e); if (!h) return;
  const u = h.object.userData;
  if (u.drop !== undefined) return visit('drop:' + u.drop, true);
  if (u.stocking !== undefined) { ui.openStockings(u.stocking); return; }
  if (u.spot && spotIds.includes(u.spot)) return visit(u.spot, true);
  if (u.char !== undefined) {
    const c = bySlot.get(u.char); if (!c) return;
    if (c !== T) { jump(T); T.waveT = 1.4; say(T, `Hi ${nameOf(c.slot)}!`, 2000); return; }
    jump(c); blip(); const lines = ['Ho ho ho!', 'Who has me?', 'Is it Christmas yet?', 'I love this house!', 'Shh… I\'m being sneaky.'];
    say(c, lines[Math.floor(Math.random() * lines.length)], 2200); return;
  }
  const L = h.point.y > (GFH + UFH) / 2 ? 1 : 0;
  if (T.mode === 'sit') standUp(T);
  goTo(T, h.point.x, h.point.z, null, L);
});

// ───────────────────────── names drawn: sleigh + secret mission ─────────────────────────
// The draw: a sleigh flies over and, without waiting for it, a pop-up gift tag tells you who you're buying for.
const tagKey = () => `ss-tag-${S.code}-${S.room?.draw}`;
function announceDraw(redrawn, missed = false) {
  if (!S.giftee || show) return;
  if (creating) return;                                  // shown once they finish making their character
  ui.closeAll(); busy = true;
  camFocus = me() ? me().root.position.clone().add(V(0, 2.5, 0)) : null; zoomTo(rpgZoom() * 0.55, 1.5);
  if (!missed) flySleigh(() => {});
  setTimeout(() => {
    if (show) return;                                    // the reveal started meanwhile: it owns the screen now
    if (S.room?.phase !== 'drawn' || !S.giftee) { busy = false; camFocus = null; zoomTo(rpgZoom()); return; }
    const P = me(); if (P) { jump(P); hearts(P.root.position.clone().add(V(0, 1.8, 0))); burst(P.root.position.clone().add(V(0, 3, 0)), 50, 1.4); }
    chime();
    try { localStorage.setItem(tagKey(), '1'); } catch {}
    ui.giftTag({ giftee: S.giftee, redrawn, onClose: () => { busy = false; camFocus = null; zoomTo(rpgZoom()); } });
  }, missed ? 500 : 1600);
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
  ui.closeAll(); if (dialogOpen()) { cardClose = null; hideCard(); }
  busy = true; revealNight = true; snowRate = 1.8; tvFinale = true; lampTarget = 1;
  chars.forEach(refreshHat);
  $('#skipShow').classList.remove('hidden');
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
  chars.forEach((c, i) => [0, 700].forEach(ms => setTimeout(() => jump(c), ms + i * 120)));
  const list = orderPairs(pairs).map(p => `${nameOf(p.santa)} → ${nameOf(p.giftee)}`).join('\n');
  showCard({ kicker: 'merry christmas', title: 'Everyone\'s Secret Santa', text: list + '\n\n(Santa → giftee)', button: 'Back to the house', letter: true }, () => {
    show = null; busy = false; camFocus = null; snowRate = 1; zoomTo(rpgZoom());
  });
}
$('#skipShow').onclick = () => { if (show) show.skip = true; };

// ───────────────────────── network ─────────────────────────
const NET = { ws: null, on: false, lastSend: 0, lastSig: '', tries: 0, ever: false, stop: false };
function netSend(m) { if (NET.ws && NET.ws.readyState === 1) NET.ws.send(JSON.stringify(m)); }
function netTick(t) {
  const P = me(); if (!P || t - NET.lastSend < 0.1) return;
  const p = P.root.position, moving = P.manual || P.path.length > 0;
  const pos = { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), L: P.layer, yaw: +P.yaw.toFixed(2), mv: moving ? 1 : 0, sit: P.mode === 'sit' ? 1 : 0 };
  const sig = JSON.stringify(pos);
  if (sig === NET.lastSig && t - NET.lastSend < 4) return;
  NET.lastSig = sig; NET.lastSend = t; netSend({ t: 'pos', p: pos });
}
function connect() {
  if (NET.stop) return;
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${S.code}`);
  NET.ws = ws; let opened = false;
  ws.onopen = () => { opened = true; NET.tries = 0; };
  ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } try { onNet(m); } catch (err) { console.error(err); } };
  ws.onclose = (e) => {
    if (NET.ws !== ws) return;
    NET.on = false; updateHud();
    if (NET.stop) return;
    if (e.code === 4000) { NET.stop = true; ui.gate({ message: 'You opened this house in another tab or device. Close this one, or reload to play here.', reload: true }); return; }
    if (e.code === 4001) { NET.stop = true; ui.gate({ message: 'The host removed you from this house.', home: true }); return; }
    if (e.code === 4003) return;
    if (!opened && !NET.ever) { checkGate(); return; }
    NET.tries++; toast('Connection lost — reconnecting…');
    setTimeout(connect, Math.min(10000, 1000 * NET.tries));
  };
}
function onNet(m) {
  switch (m.t) {
    case 'welcome': {
      const first = !NET.ever; NET.ever = true; NET.on = true;
      S.me = m.you; mySlot = m.you.slot; S.room = m.room; HOUSE_NAME = m.room.title;
      S.members = new Map(m.members.map(x => [x.slot, x]));
      S.chat = m.chat; S.mail = m.mail; S.giftee = m.giftee; S.pairs = m.pairs;
      setDrops(m.drops); setNameBunting(m.room.title); syncMembers();
      for (const x of m.members) { const c = bySlot.get(x.slot); if (c && x.slot !== mySlot) c.net = x.online ? x.pos : null; }
      ui.setChat(S.chat); ui.setMail(S.mail); ui.renderRoom();
      if (m.room.phase === 'revealed') { revealNight = true; tvFinale = true; chars.forEach(refreshHat); }
      if (first) startGame();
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
      buildStockings(); ui.renderMembers(); updateHud();
      if (m.fresh && x.slot !== mySlot) { toast(`${x.name} joined the house 🎉`); chime(); }
      break;
    }
    case 'offline': { const x = S.members.get(m.slot); if (x) { x.online = false; const c = bySlot.get(m.slot); if (c) c.net = null; ui.renderMembers(); } break; }
    case 'gone': { const x = S.members.get(m.slot); S.members.delete(m.slot); syncMembers(); if (x) toast(`${x.name} left the house`); break; }
    case 'pos': { const c = bySlot.get(m.slot); if (c) c.net = m.p; const x = S.members.get(m.slot); if (x && !x.online) { x.online = true; ui.renderMembers(); } break; }
    case 'say': { const c = bySlot.get(m.slot); if (c) { if (m.jump) jump(c); say(c, m.text, 2600, true); } break; }
    case 'emote': { const c = bySlot.get(m.slot); if (c) { jump(c); c.waveT = 1.4; } break; }
    case 'visit': {
      const c = bySlot.get(m.slot), d = spotDefs[m.id]; if (!c || !d) break;
      if (d.act && m.id !== 'sofa') d.act(c);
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
    case 'dropDel': removeDrop(m.id); ui.dropChanged({ id: m.id, deleted: true }); break;
    case 'room': S.room = m.room; HOUSE_NAME = m.room.title; setNameBunting(m.room.title); ui.renderRoom(); updateHud(); break;
    case 'phase': {
      const before = S.room.phase; S.room = m.room;
      if ('giftee' in m) S.giftee = m.giftee;
      if (m.drops) setDrops(m.drops);
      if (m.mail) { S.mail = m.mail; ui.setMail(S.mail); }
      S.pairs = m.pairs || null;
      buildStockings(); ui.renderRoom(); ui.renderMembers(); updateHud();
      if (m.phase === 'drawn' && before !== 'drawn') announceDraw(before === 'lobby' && S.room.draw > 2);
      else if (m.phase === 'lobby' && m.redraw) { revealNight = false; tvFinale = false; chars.forEach(refreshHat); toast('The host is redrawing names. Your old giftee doesn\'t count any more!', null, 6000); }
      else if (m.phase === 'revealed') playReveal(S.pairs);
      break;
    }
    case 'err': toast(m.text); if (/picked that one/.test(m.text)) openCreator(true); break;
    case 'replaced': break;
    case 'kicked': break;
    case 'locked': case 'full': case 'nohouse': case 'signin': NET.stop = m.t !== 'signin'; ui.gate({ message: m.text, signin: m.t === 'signin', home: m.t !== 'signin' }); break;
  }
}
function focusDrop(d) {
  const P = me(); if (!P || busy || show) return;
  ui.closeAll(); visit('drop:' + d.id, true);
}
async function checkGate() {
  let j = null;
  try { const r = await fetch(`/api/rooms/${S.code}`, { cache: 'no-store' }); j = await r.json(); if (!r.ok) { ui.gate({ message: j.error || 'That house does not exist.', home: true }); return; } }
  catch { ui.gate({ message: 'Could not reach the server. Check your internet and reload.', reload: true }); return; }
  if (j.canEnter) { ui.hideGate(); connect(); return; }
  ui.gate({ room: j.room, user: j.user, googleClientId: j.googleClientId, devLogin: j.devLogin });
}

// ───────────────────────── character creator ─────────────────────────
let creatorPrev = null;
function openCreator(force = false) {
  const P = me(); if (!P) return;
  creating = true; ui.closeAll(); if (P.mode === 'sit') standUp(P);
  P.path = []; creatorPrev = { zoom: camera.zoom };
  camFocus = P.root.position.clone().add(V(0, 1.0, 0)); zoomTo(innerWidth < 640 ? 4.2 : 3.4, 0.9);
  document.body.classList.add('creating');
  ui.creator(lookOf(memberOf(mySlot)), !!memberOf(mySlot).cfg && !force ? true : !!memberOf(mySlot).cfg);
}
function previewChar(cfg) {
  const m = memberOf(mySlot); if (!m) return;
  const c = placeChar({ ...m, cfg }); c.goalYaw = c.yaw;
}
function finishCreator(cfg) {
  creating = false; document.body.classList.remove('creating');
  camFocus = null; zoomTo(rpgZoom());
  if (cfg) { const m = memberOf(mySlot); m.cfg = cfg; placeChar(m); netSend({ t: 'char', cfg }); buildStockings(); jump(me()); say(me(), 'Ta-da!', 1600); }
  else placeChar(memberOf(mySlot));
  setTimeout(maybeAnnounce, 900);
}

// ───────────────────────── HUD ─────────────────────────
function updateHud() {
  if (!S.room) return;
  $('#hudName').textContent = S.room.title;
  const chip = $('#phaseChip'), ph = S.room.phase;
  chip.textContent = ph === 'lobby' ? `Waiting for the draw · ${S.members.size}/10` : ph === 'drawn' ? 'Names drawn 🤫' : 'Revealed 🎉';
  chip.className = 'chip ' + ph;
  const gc = $('#gifteeChip');
  gc.hidden = !(S.giftee && ph !== 'lobby');
  if (S.giftee) gc.replaceChildren('🎁 ', Object.assign(document.createElement('span'), { textContent: ph === 'revealed' ? `You gave to ${S.giftee.name}` : 'My giftee' }));   // the name stays off screen until you tap
  $('#net').classList.toggle('off', !NET.on);
  tvLines = tvText();
}
function tvText() {
  const r = S.room; if (!r) return ['MERRY', 'CHRISTMAS'];
  const days = (iso) => { if (!iso) return null; const d = new Date(iso.length === 10 ? iso + 'T00:00' : iso); return Math.ceil((d - Date.now()) / 86400000); };
  const ex = days(r.exchangeAt), rv = days(r.revealAt), out = ['SECRET SANTA'];
  if (r.phase === 'lobby') out.push(`${S.members.size} / 10 HERE`);
  if (r.phase === 'drawn') out.push('SHHH…');
  if (ex !== null && ex > 0) out.push(ex === 1 ? '1 DAY TO GO' : `${ex} DAYS TO GO`);
  else if (ex === 0) out.push('GIFT DAY!');
  if (r.phase === 'drawn' && rv !== null && rv > 0 && rv !== ex) out.push(`REVEAL IN ${rv} DAY${rv === 1 ? '' : 'S'}`);
  if (r.budget) out.push(String(r.budget).toUpperCase());
  return out;
}
setInterval(() => { if (S.room) tvLines = tvText(); }, 60000);

// ───────────────────────── the DOM panels (ui.js) ─────────────────────────
const ui = createUI({
  S, C, send: netSend, toast, esc, blip, chime, dateText,
  me: () => me(), nameOf,
  preview: previewChar, creatorDone: finishCreator,
  beginDrop, cancelDrop,
  isPlacing: () => placing,
  focusDrop, visitSpot: (id) => visit(id, true),
  replayReveal: () => S.pairs && playReveal(S.pairs, true),
  openCreator: () => openCreator(false),
  inviteLink: () => `${location.origin}/h/${S.code}`,
  retry: () => checkGate(),
  onSignedIn: () => { ui.hideGate(); NET.stop = false; connect(); },
  onDrawer: (open) => { document.body.classList.toggle('drawer-open', open); },
});

function startGame() {
  if (started) return; started = true;
  $('#gate').classList.add('hidden'); ui0.hud.classList.remove('hidden'); ui0.hint.classList.remove('hidden');
  if (TOUCH) ui0.stick.classList.remove('hidden');
  zoomTo(rpgZoom(), 1.8);
  const P = me(); if (P) setTimeout(() => { face(P, 20, 20); P.waveT = 1.6; say(P, `Hi! I'm ${S.me.name}`, 2600); }, 700);
  setTimeout(() => ui0.hint.classList.add('hidden'), 14000);
}
ui0.hint.innerHTML = TOUCH ? 'Joystick to walk · tap things · ✋ to use' : 'WASD to walk · <b>E</b> to use things · <b>C</b> chat · walk to the ✨ sparkles';
ui0.promptKey.textContent = TOUCH ? '✋' : 'E';
camera.zoom = innerWidth < 640 ? 1.0 : 0.95; camera.updateProjectionMatrix();
document.addEventListener('visibilitychange', () => { if (!document.hidden && NET.ever && (!NET.ws || NET.ws.readyState > 1) && !NET.stop) connect(); });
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
const dayHemi = new THREE.Color(0xffffff), nightHemi = new THREE.Color(0x7d86c4), daySun = new THREE.Color(0xfff0dc), nightSun = new THREE.Color(0x9fb0ff);
const proj = V();
const clock = new THREE.Clock(); let tvAcc = 0;
tvOn = true;
function toScreen(p) { proj.copy(p).project(camera); return [(proj.x + 1) / 2 * innerWidth, (1 - proj.y) / 2 * innerHeight, proj.z]; }
function tick() {
  const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime;   // up to 0.1 s per frame so slow phones don't run in slow motion
  watchSpeed(t);
  const phoneUp = innerWidth < 640 && innerHeight > innerWidth, phoneSide = innerHeight < 500 && innerWidth > innerHeight;
  const shiftTo = phoneUp && (creating || ui.drawerOpen()) ? 0.27 : 0;
  const shiftXTo = phoneSide && (creating || ui.drawerOpen() || dialogOpen()) ? 0.22 : 0;
  const k = Math.min(1, dt * 6);
  viewShift = Math.abs(shiftTo - viewShift) > 0.002 ? viewShift + (shiftTo - viewShift) * k : shiftTo;
  viewShiftX = Math.abs(shiftXTo - viewShiftX) > 0.002 ? viewShiftX + (shiftXTo - viewShiftX) * k : shiftXTo;
  if (viewShift || shiftTo || viewShiftX || shiftXTo) frustum();
  drivePlayer(dt);
  const P = me();
  for (const c of chars) {
    if (c !== P && !show) remoteBrain(c, dt);
    if (c === P && creating) c.goalYaw = c.yaw + dt * 0.9;
    updateChar(c, dt, t);
  }
  if (NET.on && !show) netTick(t);

  // dollhouse fade: hide the floor above you
  if (P) {
    const pp = P.root.position;
    const underUpper = P.layer === 0 && inBox(pp.x, pp.z, -7.5, 4.5, -7.5, 0.5, 0.6);
    const underRoof = P.layer === 1 && (inBox(pp.x, pp.z, -7.5, -2.5, -7.5, -3.5, 0.6) || inBox(pp.x, pp.z, -2.5, 4.5, -7.5, -1.5, 0.6));
    upperFade.target = started && underUpper && !show ? 0 : 1;
    roofFade.target = started && (underUpper || underRoof) && !show ? 0 : 1;
    const f = P.layer ? 'Upstairs' : (pp.y > 0.5 ? 'Ground floor' : 'Garden');
    if (ui0.floor.textContent !== f) ui0.floor.textContent = f;
  }
  applyFade(upperFade, dt); applyFade(roofFade, dt);

  // camera follows you (or the show)
  if (started && P) {
    const pp = P.root.position;
    const focus = camFocus ? camFocus.clone() : HOME.clone().lerp(V(pp.x, pp.y + 1.0, pp.z), 0.85);
    if (innerWidth < 640 && dialogOpen()) focus.y -= 0.16 * (camera.top - camera.bottom) / camera.zoom;
    if (creating && innerWidth >= 900 && innerHeight >= 500) { camera.getWorldDirection(_fwd); _right.set(-_fwd.z, 0, _fwd.x).normalize(); focus.addScaledVector(_right, -0.9); }
    const T = controls.target.clone().lerp(focus, Math.min(1, dt * 2.6));
    camera.position.add(T.clone().sub(controls.target)); controls.target.copy(T);
  }
  if (zoomTween) {
    zoomTween.t += dt; const k = ease(Math.min(1, zoomTween.t / zoomTween.dur));
    camera.zoom = lerp(zoomTween.z0, zoomTween.z1, k); camera.updateProjectionMatrix();
    if (k >= 1) zoomTween = null;
  }
  controls.update();

  // little animations around the house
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
  const glowNow = 0.55 + night * 0.45 + (show ? 0.4 : 0);
  for (const f of treeLights) f.light.material.color.copy(f.light.material.userData.base).multiplyScalar(0.4 + glowNow * (0.7 + 0.5 * Math.sin(t * 2.6 + f.ph)));
  treeStar.rotation.y = Math.sin(t * 0.8) * 0.5; treeStarM.color.setHSL(0.13, 1, 0.6 + Math.sin(t * 3) * 0.08);
  treeLight.intensity = 0.6 + night * 2.2 + (show ? 1.5 : 0);
  mailFlag.rotation.x = lerp(mailFlag.rotation.x, mailFlag.userData.up ? 0 : Math.PI / 2, Math.min(1, dt * 4));
  updateSleigh(dt); updateSnow(dt, t);

  // day / evening / night from the clock (full night for the reveal)
  if ((clockAcc -= dt) <= 0) { clockAcc = 5; const k = skyAt(); nightTarget = k.night; glowTarget = k.glow; }
  if (revealNight) { nightTarget = 1; glowTarget = 0; }
  night = lerp(night, nightTarget, Math.min(1, dt * 0.9)); glow = lerp(glow, glowTarget, Math.min(1, dt * 0.9));
  document.body.classList.toggle('night', night > 0.5);
  document.body.classList.toggle('evening', glow > 0.5 && night <= 0.5);
  hemi.intensity = lerp(1.0, 0.3, night); hemi.color.lerpColors(dayHemi, nightHemi, night).lerp(eveHemi, glow * 0.8);
  sun.intensity = lerp(2.4, 0.3, night) + glow * 0.7; sun.color.lerpColors(daySun, nightSun, night).lerp(eveSun, glow);
  renderer.toneMappingExposure = lerp(1.0, 0.75, night);
  interior.forEach(({ l, base }) => l.intensity = base * (1 + night * 1.6));
  gardenGlow.forEach(l => l.intensity = 0.4 + night * 4);
  pathLights.forEach(m => m.material.color.copy(PATHGLOW).multiplyScalar(0.55 + night * 0.9));
  $('#bgNight').style.opacity = night.toFixed(3);
  $('#bgEve').style.opacity = (glow * 0.95).toFixed(3);

  // what can you use right now?
  near = findNear();
  for (const id of spotIds) {
    const d = spotDefs[id], m = d.markerSprite; if (!m.visible) continue;
    m.position.y = d.markerBase + Math.sin(t * 2.4 + d.markerPh) * 0.08;
    m.scale.setScalar(d.markerSize + (near === id ? 0.22 : 0) + Math.sin(t * 4 + d.markerPh) * 0.05);
    m.material.opacity = (d.L === 1 && upperFade.op < 0.5) || show || creating ? 0 : 1;
  }
  const ppu = innerHeight * camera.zoom / (camera.top - camera.bottom);   // screen pixels per world unit
  for (const [id, o] of dropObjs) {
    const d = S.drops.get(id); if (!d) continue;
    o.g.visible = !((d.L === 1 && upperFade.op < 0.5) || show);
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
  updateConfetti(dt); updateFloaters(dt);
  renderer.render(scene, camera);

  // floating UI: name tags, speech bubbles, the use prompt
  const placed = [];
  for (const c of chars) {
    const top = V(c.root.position.x, c.root.position.y + 2.2 + c.body.position.y, c.root.position.z);
    const hide = (c.layer === 1 && upperFade.op < 0.5) || creating;
    const m = c.member; let nm = m ? m.name : '…';
    if (c.slot === mySlot) nm += ' (you)'; if (m && m.stars) nm += ` ⭐${m.stars}`; if (m && !m.online && c.slot !== mySlot) nm += ' · away';
    if (c.tag.textContent !== nm) c.tag.textContent = nm;
    c.tag.classList.toggle('you', c.slot === mySlot); c.tag.classList.toggle('host', !!m?.admin); c.tag.classList.toggle('away', !!m && !m.online && c.slot !== mySlot);
    c.tag.hidden = hide;
    let [x, y] = toScreen(top);
    for (const q of placed) if (Math.abs(q[0] - x) < 70 && Math.abs(q[1] - y) < 18) y = q[1] - 20;   // keep tags from stacking on each other
    placed.push([x, y]);
    c.tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    if (c.bubble.classList.contains('show')) {
      const [bx2, by] = toScreen(V(top.x, top.y + 0.42, top.z));
      c.bubble.style.transform = `translate(${bx2.toFixed(1)}px, ${(Math.min(by, y - 22)).toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
  if (near && !placing) {
    let m, label;
    if (near.startsWith('drop:')) { const d = S.drops.get(+near.slice(5)); m = V(d.x, dropY(d) + 0.2, d.z); label = ACTION_DROP[d.kind]; }
    else { const d = spotDefs[near]; m = V(...d.marker); label = d.action; }
    const [x, y] = toScreen(m.add(V(0, 0.45, 0)));
    if (ui0.promptLabel.textContent !== label) ui0.promptLabel.textContent = label;
    ui0.prompt.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    ui0.prompt.classList.remove('hidden');
  } else ui0.prompt.classList.add('hidden');
  requestAnimationFrame(tick);
}
document.fonts?.ready.then(() => drawTV(0));
if (quality) { applyQuality(); if (quality >= 2) snowLite(); }
tick();
window.__house = { get quality() { return quality; }, S, chars, bySlot, spotDefs, visit, playReveal, announceDraw, heightAt, findPath, me, get near() { return near; } };
