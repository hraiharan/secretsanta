// A little birthday room: an isometric cutaway built entirely from code,
// with two characters who walk over to whatever you tap.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const C = window.BIRTHDAY;
const $ = (s) => document.querySelector(s);
const fill = (s) => String(s ?? '').replaceAll('{to}', C.to).replaceAll('{from}', C.from);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
let seed = 11;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ───────────────────────── renderer / camera ─────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas: $('#scene'), antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
camera.position.set(18, 15.5, 18);
const HOME = new THREE.Vector3(0, 1.4, 0);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(HOME);
controls.enableDamping = true;
controls.enablePan = false;
controls.minZoom = 0.75; controls.maxZoom = 2.8;
controls.minPolarAngle = 0.72; controls.maxPolarAngle = 1.22;
controls.minAzimuthAngle = Math.PI / 4 - 0.62; controls.maxAzimuthAngle = Math.PI / 4 + 0.62;
controls.update();

function resize() {
  const w = innerWidth, h = innerHeight, a = w / h;
  const v = Math.max(12.6, 13.6 / a);
  camera.left = -v * a / 2; camera.right = v * a / 2; camera.top = v / 2; camera.bottom = -v / 2;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
addEventListener('resize', resize); resize();

// ───────────────────────── lights ─────────────────────────
const hemi = new THREE.HemisphereLight(0xffffff, 0xd6cbbd, 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2e0, 2.3);
sun.position.set(7, 13, 9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5;
scene.add(sun);
const winLight = new THREE.DirectionalLight(0xe3eeff, 0);
winLight.position.set(1, 4, -10); winLight.target.position.set(0, 0, 2);
scene.add(winLight, winLight.target);

// ───────────────────────── helpers ─────────────────────────
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });
const MAT = {
  wall: mat('#f4f1ec', { roughness: 0.95 }),
  slab: mat('#d9d2c8', { roughness: 0.95 }),
  black: mat('#25262b', { roughness: 0.45 }),
  white: mat('#f8f7f4', { roughness: 0.55 }),
  fabric: mat('#e8e5e0', { roughness: 1 }),
  fabric2: mat('#dedad4', { roughness: 1 }),
  frame: mat('#fbfbfa', { roughness: 0.5 }),
};
function add(o, parent = scene, cast = true) { o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; }
function box(w, h, d, m, x = 0, y = 0, z = 0, p = scene) { const o = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), p); o.position.set(x, y, z); return o; }
function rbox(w, h, d, r, m, x = 0, y = 0, z = 0, p = scene) { const o = add(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m), p); o.position.set(x, y, z); return o; }
function cyl(rt, rb, h, m, x = 0, y = 0, z = 0, p = scene, seg = 28) { const o = add(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m), p); o.position.set(x, y, z); return o; }
function sph(r, m, x = 0, y = 0, z = 0, p = scene, seg = 20) { const o = add(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * .7)), m), p); o.position.set(x, y, z); return o; }
const UP = new THREE.Vector3(0, 1, 0);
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
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ───────────────────────── the room shell ─────────────────────────
const R = { x0: -4.0, z0: -4.0, edge: 4.15, H: 5.2, T: 0.3 };
const SLAB = R.edge - (R.x0 - R.T), SLABC = (R.edge + R.x0 - R.T) / 2;

const floorTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#cfc8be'; g.fillRect(0, 0, w, h);
  const rows = 22, rh = h / rows;
  for (let r = 0; r < rows; r++) {
    let x = -((r * 197) % 340);
    while (x < w) {
      const len = 230 + Math.floor(rnd() * 5) * 50, v = 233 + Math.floor(rnd() * 12);
      g.fillStyle = `rgb(${v},${v - 3},${v - 9})`; g.fillRect(x + 1.5, r * rh + 1.5, len - 3, rh - 3);
      g.strokeStyle = 'rgba(140,128,112,.09)'; g.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        const yy = r * rh + 6 + rnd() * (rh - 12);
        g.beginPath(); g.moveTo(x + 4, yy);
        g.bezierCurveTo(x + len * .3, yy + rnd() * 4 - 2, x + len * .7, yy + rnd() * 4 - 2, x + len - 4, yy); g.stroke();
      }
      x += len;
    }
  }
});
const floorTop = mat('#ffffff', { map: floorTex, roughness: 0.62 });
const slab = new THREE.Mesh(new THREE.BoxGeometry(SLAB, 0.4, SLAB), [MAT.slab, MAT.slab, floorTop, MAT.slab, MAT.slab, MAT.slab]);
slab.position.set(SLABC, -0.2, SLABC); slab.receiveShadow = true; scene.add(slab);

// left wall (TV wall), runs along z
box(R.T, R.H, SLAB, MAT.wall, R.x0 - R.T / 2, R.H / 2, SLABC);
// back wall (window wall), runs along x, with an opening
const W = { x0: -1.7, x1: 3.3, y0: 0.32, y1: 3.75 };
const zW = R.z0 - R.T / 2;
box(W.x0 - R.x0, R.H, R.T, MAT.wall, (R.x0 + W.x0) / 2, R.H / 2, zW);
box(R.edge - W.x1, R.H, R.T, MAT.wall, (W.x1 + R.edge) / 2, R.H / 2, zW);
box(W.x1 - W.x0, W.y0, R.T, MAT.wall, (W.x0 + W.x1) / 2, W.y0 / 2, zW);
box(W.x1 - W.x0, R.H - W.y1, R.T, MAT.wall, (W.x0 + W.x1) / 2, (W.y1 + R.H) / 2, zW);
// baseboards
box(0.04, 0.14, SLAB - R.T, MAT.black, R.x0 + 0.02, 0.07, (R.x0 + R.edge) / 2);
box(R.edge - R.x0, 0.14, 0.04, MAT.black, (R.x0 + R.edge) / 2, 0.07, R.z0 + 0.02);

// ───────────────────────── window, sky, blinds ─────────────────────────
const skyTex = canvasTex(640, 480);
function drawSky(night) {
  const { g } = skyTex.userData, w = 640, h = 480;
  let s = 5; const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const grd = g.createLinearGradient(0, 0, 0, h);
  if (!night) { grd.addColorStop(0, '#7fc0ea'); grd.addColorStop(.75, '#d9eff8'); grd.addColorStop(1, '#f6f1e4'); }
  else { grd.addColorStop(0, '#0c1230'); grd.addColorStop(.7, '#28376a'); grd.addColorStop(1, '#3c4a80'); }
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  if (!night) {
    const sg = g.createRadialGradient(470, 120, 10, 470, 120, 120); sg.addColorStop(0, 'rgba(255,248,215,1)'); sg.addColorStop(.3, 'rgba(255,240,200,.7)'); sg.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = sg; g.fillRect(300, 0, 340, 260);
    g.fillStyle = '#fff7da'; g.beginPath(); g.arc(470, 120, 34, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.92)';
    for (const [cx, cy, sc] of [[130, 110, 1], [300, 70, .7], [560, 230, .8], [60, 250, .6]]) {
      for (const [dx, dy, rr] of [[0, 0, 30], [32, -10, 36], [66, 2, 28], [30, 12, 30]]) { g.beginPath(); g.arc(cx + dx * sc, cy + dy * sc, rr * sc, 0, 7); g.fill(); }
    }
  } else {
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${.3 + r() * .7})`; const sz = r() < .1 ? 2.4 : 1.3; g.fillRect(r() * w, r() * h * .75, sz, sz); }
    g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(150, 110, 36, 0, 7); g.fill();
    g.fillStyle = '#18224a'; g.beginPath(); g.arc(166, 100, 32, 0, 7); g.fill();
  }
  // hills + houses
  g.fillStyle = night ? '#1d2a55' : '#b9dcc0';
  g.beginPath(); g.moveTo(0, 360); g.quadraticCurveTo(180, 290, 360, 345); g.quadraticCurveTo(520, 300, 640, 340); g.lineTo(640, 480); g.lineTo(0, 480); g.fill();
  g.fillStyle = night ? '#141d40' : '#94c9a0';
  g.beginPath(); g.moveTo(0, 410); g.quadraticCurveTo(260, 350, 640, 400); g.lineTo(640, 480); g.lineTo(0, 480); g.fill();
  for (let i = 0; i < 9; i++) {
    const x = 30 + i * 68 + r() * 20, hh = 26 + r() * 30, ww = 30 + r() * 18, y = 395 - hh + (i % 2) * 8;
    g.fillStyle = night ? '#0f1734' : ['#f3e6d6', '#ead6c4', '#f6efe6'][i % 3]; g.fillRect(x, y, ww, hh + 40);
    g.fillStyle = night ? '#0b112a' : '#d98a74'; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + ww / 2, y - 16); g.lineTo(x + ww + 4, y); g.fill();
    g.fillStyle = night ? (r() < .8 ? '#ffd77a' : '#33406b') : '#9cc3d6'; g.fillRect(x + ww / 2 - 5, y + 9, 10, 10);
  }
  skyTex.needsUpdate = true;
}
drawSky(false);
const sky = new THREE.Mesh(new THREE.PlaneGeometry(W.x1 - W.x0 + 0.5, W.y1 - W.y0 + 0.4), new THREE.MeshBasicMaterial({ map: skyTex, toneMapped: false }));
sky.position.set((W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2, R.z0 - R.T - 0.06); scene.add(sky);

const windowG = new THREE.Group(); scene.add(windowG);
{
  const zc = R.z0 - R.T / 2, fw = 0.07;
  box(W.x1 - W.x0, 0.05, R.T + 0.06, MAT.frame, (W.x0 + W.x1) / 2, W.y0 + 0.025, zc, windowG); // sill
  box(W.x1 - W.x0, fw, R.T, MAT.frame, (W.x0 + W.x1) / 2, W.y1 - fw / 2, zc, windowG);
  box(fw, W.y1 - W.y0, R.T, MAT.frame, W.x0 + fw / 2, (W.y0 + W.y1) / 2, zc, windowG);
  box(fw, W.y1 - W.y0, R.T, MAT.frame, W.x1 - fw / 2, (W.y0 + W.y1) / 2, zc, windowG);
  const pw = (W.x1 - W.x0) / 3;
  for (let i = 1; i < 3; i++) box(0.06, W.y1 - W.y0, 0.1, MAT.frame, W.x0 + pw * i, (W.y0 + W.y1) / 2, zc, windowG);
  box(W.x1 - W.x0, 0.05, 0.1, MAT.frame, (W.x0 + W.x1) / 2, W.y0 + (W.y1 - W.y0) * .62, zc, windowG);
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cfe2ec', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0, depthWrite: false });
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(W.x1 - W.x0, W.y1 - W.y0), glass);
  gl.position.set((W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2, zc); windowG.add(gl);
}
// blinds — one per pane, stacking up when raised
const blinds = [];
{
  const pw = (W.x1 - W.x0) / 3, slatMat = mat('#fbfbfa', { roughness: 0.6 }), N = 24, SP = 0.125;
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(); g.position.set(W.x0 + pw * (i + .5), W.y1 - 0.06, R.z0 + 0.09); windowG.add(g);
    box(pw - 0.06, 0.09, 0.12, MAT.frame, 0, 0, 0, g);
    const slats = [];
    for (let k = 0; k < N; k++) { const s = box(pw - 0.12, 0.018, 0.12, slatMat, 0, 0, 0, g); s.rotation.x = 0.35; slats.push(s); }
    const bar = box(pw - 0.1, 0.05, 0.13, mat('#d9d9d6'), 0, 0, 0, g);
    blinds.push({ g, slats, bar, N, SP, drop: [0.55, 0.62, 0.48][i], target: [0.55, 0.62, 0.48][i] });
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

// ───────────────────────── TV wall ─────────────────────────
const tvG = new THREE.Group(); scene.add(tvG);
const TVZ = 1.0;
{
  const cx = R.x0 + 0.34, L = 3.0;
  box(0.56, 0.46, L, MAT.white, cx, 0.4, TVZ, tvG);
  box(0.62, 0.05, L + 0.06, MAT.black, cx, 0.65, TVZ, tvG);
  box(0.62, 0.04, L + 0.06, MAT.black, cx, 0.17, TVZ, tvG);
  for (const dz of [-L / 2 + 0.05, L / 2 - 0.05]) box(0.6, 0.5, 0.05, MAT.black, cx, 0.42, TVZ + dz, tvG);
  for (const dz of [-L / 2 + 0.12, L / 2 - 0.12]) for (const dx of [-0.2, 0.2]) box(0.04, 0.16, 0.04, MAT.black, cx + dx, 0.07, TVZ + dz, tvG);
  box(0.005, 0.3, 0.01, MAT.black, cx + 0.282, 0.4, TVZ, tvG);
  // TV
  const tv = box(0.06, 1.32, 2.36, MAT.black, R.x0 + 0.3, 1.52, TVZ, tvG);
  for (const dz of [-0.75, 0.75]) { rod(V(R.x0 + 0.3, 0.86, TVZ + dz * 0.95), V(R.x0 + 0.42, 0.68, TVZ + dz * 1.12), 0.018, MAT.black, tvG); rod(V(R.x0 + 0.3, 0.86, TVZ + dz * 0.95), V(R.x0 + 0.18, 0.68, TVZ + dz * 1.12), 0.018, MAT.black, tvG); }
  box(0.03, 0.12, 0.1, MAT.black, R.x0 + 0.3, 0.8, TVZ, tvG);
}
const tvTex = canvasTex(512, 288);
const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 1.22), new THREE.MeshBasicMaterial({ map: tvTex, toneMapped: false }));
tvScreen.rotation.y = Math.PI / 2; tvScreen.position.set(R.x0 + 0.335, 1.52, TVZ); tvG.add(tvScreen);
const tvGlow = new THREE.PointLight(0xffb3c7, 0, 5, 2); tvGlow.position.set(R.x0 + 1.1, 1.5, TVZ); scene.add(tvGlow);
let tvOn = false, tvFinale = false, tvLines = ['HELLO'], tvLast = -1;
function drawTV(t) {
  const { g } = tvTex.userData, w = 512, h = 288;
  if (!tvOn) {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#15161b'); gr.addColorStop(1, '#2a2c34');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.05)'; g.beginPath(); g.moveTo(w * .55, 0); g.lineTo(w * .75, 0); g.lineTo(w * .35, h); g.lineTo(w * .15, h); g.fill();
    tvTex.needsUpdate = true; return;
  }
  const hue = (t * 25) % 360;
  const gr = g.createLinearGradient(0, 0, w, h);
  gr.addColorStop(0, `hsl(${hue},75%,58%)`); gr.addColorStop(1, `hsl(${(hue + 70) % 360},70%,42%)`);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    const x = (i * 97 + t * 40 * (1 + i % 3)) % (w + 20) - 10, y = (i * 53 + Math.sin(t + i) * 20 + 300) % h;
    g.fillStyle = ['#fff6', '#ffe08a', '#ffffffaa'][i % 3]; g.beginPath(); g.arc(x, y, 3 + i % 4, 0, 7); g.fill();
  }
  const lines = tvFinale ? ['HAPPY', 'BIRTHDAY', fill('{to}').toUpperCase() + '!'] : tvLines;
  const idx = Math.floor(t / 2.2) % lines.length, k = (t / 2.2) % 1;
  const sc = 1 + Math.max(0, 0.25 - k) * 1.2;
  g.save(); g.translate(w / 2, h / 2); g.scale(sc, sc);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  const text = lines[idx]; let fs = 78; g.font = `600 ${fs}px Fredoka, sans-serif`;
  while (g.measureText(text).width > w * .86 && fs > 20) { fs -= 4; g.font = `600 ${fs}px Fredoka, sans-serif`; }
  g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 12; g.fillText(text, 0, 4); g.restore();
  tvTex.needsUpdate = true;
}
drawTV(0);

// gallery frames
const framesG = new THREE.Group(); scene.add(framesG);
const frameList = [];
const PICS = [
  (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffb98a'); gr.addColorStop(.6, '#ff8a8a'); gr.addColorStop(.61, '#5b7fb5'); gr.addColorStop(1, '#2f4f86'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(w / 2, h * .6, w * .18, Math.PI, 0); g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(w * .25 + i * 6, h * (.68 + i * .06)); g.lineTo(w * .75 - i * 6, h * (.68 + i * .06)); g.stroke(); } },
  (g, w, h) => { g.fillStyle = '#fdf0e3'; g.fillRect(0, 0, w, h); g.fillStyle = '#ef6f5e'; const s = w * .2; g.beginPath(); g.moveTo(w / 2, h * .42 + s); g.bezierCurveTo(w / 2 - s * 2.2, h * .42 - s * .4, w / 2 - s * .6, h * .42 - s * 1.6, w / 2, h * .42 - s * .5); g.bezierCurveTo(w / 2 + s * .6, h * .42 - s * 1.6, w / 2 + s * 2.2, h * .42 - s * .4, w / 2, h * .42 + s); g.fill(); for (const [x, c] of [[.36, '#ef6f5e'], [.64, '#3f8fb0']]) { g.fillStyle = c; g.beginPath(); g.arc(w * x, h * .74, w * .07, 0, 7); g.fill(); g.fillRect(w * x - w * .06, h * .8, w * .12, h * .2); } g.strokeStyle = '#2b2a33'; g.lineWidth = 5; g.beginPath(); g.moveTo(w * .42, h * .86); g.lineTo(w * .58, h * .86); g.stroke(); },
  (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#cfe6f3'); gr.addColorStop(1, '#f5f1e8'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#7d9fb8'; g.beginPath(); g.moveTo(0, h); g.lineTo(w * .3, h * .35); g.lineTo(w * .55, h * .75); g.lineTo(w * .75, h * .3); g.lineTo(w, h * .8); g.lineTo(w, h); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w * .3, h * .35); g.lineTo(w * .36, h * .45); g.lineTo(w * .24, h * .45); g.fill(); g.beginPath(); g.moveTo(w * .75, h * .3); g.lineTo(w * .81, h * .41); g.lineTo(w * .69, h * .41); g.fill(); g.fillStyle = '#5d8a6c'; g.fillRect(0, h * .88, w, h * .12); },
  (g, w, h) => { g.fillStyle = '#2c3350'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = '#fff8'; g.fillRect((i * 37) % w, (i * 23) % (h * .5), 2, 2); } let x = 0; let s = 3; while (x < w) { s = (s * 7 + 3) % 17; const bw = 14 + s * 2, bh = h * (.25 + (s % 7) * .07); g.fillStyle = '#1a1f36'; g.fillRect(x, h - bh, bw, bh); g.fillStyle = '#ffd77a'; for (let yy = h - bh + 6; yy < h - 6; yy += 10) for (let xx = x + 4; xx < x + bw - 4; xx += 8) if ((xx + yy + s) % 3) g.fillRect(xx, yy, 3, 4); x += bw + 2; } },
];
function makeFrame(w, h, y, z, picIdx) {
  const g = new THREE.Group(); g.position.set(R.x0 + 0.03, y, z); framesG.add(g);
  const pivot = new THREE.Group(); pivot.position.y = h / 2; g.add(pivot);
  const inner = new THREE.Group(); inner.position.y = -h / 2; pivot.add(inner);
  box(0.05, h, w, MAT.black, 0, 0, 0, inner);
  const matte = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.08), mat('#fbfaf7', { roughness: .9 })); matte.rotation.y = Math.PI / 2; matte.position.x = 0.027; inner.add(matte);
  const tex = canvasTex(256, Math.round(256 * (h - 0.24) / (w - 0.24)), PICS[picIdx]);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.24, h - 0.24), mat('#ffffff', { map: tex, roughness: .4 })); pic.rotation.y = Math.PI / 2; pic.position.x = 0.03; inner.add(pic);
  frameList.push({ pivot, pic, swing: 0, phase: rnd() * 6 });
}
makeFrame(0.86, 1.06, 3.38, TVZ - 1.0, 1);
makeFrame(1.36, 0.78, 3.62, TVZ + 0.25, 0);
makeFrame(1.0, 0.7, 2.62, TVZ + 0.05, 3);
makeFrame(0.68, 0.86, 2.86, TVZ + 1.05, 2);
// optional real photos: put file paths in C.photos = ['photos/1.jpg', ...]
(C.photos || []).slice(0, 4).forEach((src, i) => {
  if (!src) return;
  new THREE.TextureLoader().load(src, (t) => { t.colorSpace = THREE.SRGBColorSpace; frameList[i].pic.material.map = t; frameList[i].pic.material.needsUpdate = true; });
});

// ───────────────────────── floor lamp ─────────────────────────
const lampG = new THREE.Group(); scene.add(lampG);
const LAMP = V(-3.15, 0, -2.7);
const lampHead = V(LAMP.x + 0.75, 2.7, LAMP.z + 0.6);
const lampDir = V(0.45, -1, 0.4).normalize();
const shadeIn = mat('#fff4d6', { emissive: '#ffd58a', emissiveIntensity: 0, side: THREE.BackSide });
shadeIn.userData.keep = true;
const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff2c4', toneMapped: false }); bulbMat.userData.keep = true;
{
  const apex = V(LAMP.x, 1.45, LAMP.z);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; rod(V(LAMP.x + Math.cos(a) * 0.42, 0, LAMP.z + Math.sin(a) * 0.42), apex, 0.018, MAT.black, lampG); }
  rod(apex, V(LAMP.x, 2.35, LAMP.z), 0.02, MAT.black, lampG);
  rod(V(LAMP.x, 2.35, LAMP.z), lampHead, 0.018, MAT.black, lampG);
  const shade = add(new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.42, 28, 1, true), MAT.black), lampG);
  shade.position.copy(lampHead).addScaledVector(lampDir, 0.1);
  shade.quaternion.setFromUnitVectors(UP, lampDir.clone().negate());
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.41, 28, 1, true), shadeIn); inner.position.copy(shade.position); inner.quaternion.copy(shade.quaternion); lampG.add(inner);
  sph(0.07, bulbMat, 0, 0, 0, lampG).position.copy(lampHead).addScaledVector(lampDir, 0.2);
}
const lampLight = new THREE.SpotLight(0xffd59a, 0, 9, 0.85, 0.6, 1.6);
lampLight.position.copy(lampHead).addScaledVector(lampDir, 0.15);
lampLight.target.position.copy(lampHead).addScaledVector(lampDir, 4);
lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -0.001;
scene.add(lampLight, lampLight.target);
let lampOn = 0, lampTarget = 0; const BULB = new THREE.Color('#fff2c4');

// ───────────────────────── plant ─────────────────────────
const plantG = new THREE.Group(); plantG.position.set(-3.3, 0, 3.4); scene.add(plantG);
const leafPivot = new THREE.Group(); leafPivot.position.y = 0.5; plantG.add(leafPivot);
const bloom = new THREE.Group(); bloom.position.y = 0.92; bloom.scale.setScalar(0.001); leafPivot.add(bloom);
{
  cyl(0.25, 0.2, 0.48, MAT.white, 0, 0.24, 0, plantG);
  cyl(0.23, 0.23, 0.02, mat('#5a4636'), 0, 0.47, 0, plantG);
  const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.quadraticCurveTo(0.09, 0.22, 0, 0.5); shape.quadraticCurveTo(-0.09, 0.22, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(shape, 6);
  const greens = ['#2f8f3a', '#3fa548', '#287a33', '#4bb555'].map(c => mat(c, { roughness: .6, side: THREE.DoubleSide }));
  for (let i = 0; i < 46; i++) {
    const stem = new THREE.Group(); const yaw = i * 2.4 + rnd() * .4, tilt = 0.25 + rnd() * 0.9;
    stem.rotation.set(0, yaw, 0); leafPivot.add(stem);
    const leaf = add(new THREE.Mesh(leafGeo, greens[i % 4]), stem);
    leaf.position.y = rnd() * 0.45; leaf.rotation.set(tilt, 0, (rnd() - .5) * .4); leaf.scale.setScalar(0.9 + rnd() * 0.9);
  }
  const petal = mat('#f47b9c', { roughness: .5 }), mid = mat('#ffd35c');
  for (let i = 0; i < 6; i++) { const p = sph(0.07, petal, Math.cos(i * 1.047) * 0.08, 0, Math.sin(i * 1.047) * 0.08, bloom); p.scale.set(1, .5, 1); }
  sph(0.05, mid, 0, 0.02, 0, bloom);
}
let bloomTarget = 0;

// ───────────────────────── rug, coffee table ─────────────────────────
const TBL = V(-0.35, 0, 1.45);
{
  const rugTex = canvasTex(512, 384, (g, w, h) => { g.fillStyle = '#d8d3cb'; g.fillRect(0, 0, w, h); g.strokeStyle = '#bdb5aa'; g.lineWidth = 10; g.strokeRect(22, 22, w - 44, h - 44); g.lineWidth = 3; g.strokeRect(42, 42, w - 84, h - 84); g.fillStyle = 'rgba(0,0,0,.035)'; for (let i = 0; i < 4000; i++) g.fillRect(rnd() * w, rnd() * h, 2, 2); });
  const rug = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.025, 2.9), [MAT.fabric2, MAT.fabric2, mat('#fff', { map: rugTex, roughness: 1 }), MAT.fabric2, MAT.fabric2, MAT.fabric2]);
  rug.position.set(TBL.x, 0.0125, TBL.z); rug.receiveShadow = true; scene.add(rug);
}
const tableG = new THREE.Group(); tableG.position.copy(TBL); scene.add(tableG);
const note = new THREE.Group();
const vase = new THREE.Group();
const books = new THREE.Group();
{
  rbox(1.7, 0.08, 1.0, 0.03, MAT.white, 0, 0.5, 0, tableG);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(V(sx * 0.62, 0.47, sz * 0.32), V(sx * 0.75, 0, sz * 0.4), 0.025, MAT.black, tableG);
  books.position.set(-0.55, 0.54, -0.15); tableG.add(books);
  box(0.42, 0.06, 0.3, mat('#3f8fb0'), 0, 0.03, 0, books);
  box(0.38, 0.05, 0.28, mat('#f2b544'), 0.01, 0.085, 0.01, books).rotation.y = 0.12;
  box(0.4, 0.035, 0.29, mat('#f7f4ee'), -0.01, 0.13, 0, books).rotation.y = -0.08;
  note.position.set(0, 0.15, 0); books.add(note);
  const noteMesh = box(0.24, 0.01, 0.17, mat('#fff6d8'), 0, 0, 0, note); noteMesh.rotation.y = .3;
  const heartTex = canvasTex(64, 64, (g) => { g.fillStyle = '#ef6f5e'; g.font = '44px serif'; g.textAlign = 'center'; g.fillText('♥', 32, 46); });
  const h = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshBasicMaterial({ map: heartTex, transparent: true })); h.rotation.x = -Math.PI / 2; h.position.y = 0.006; note.add(h);
  vase.position.set(0.55, 0.54, 0.22); tableG.add(vase);
  cyl(0.06, 0.08, 0.2, mat('#ffffff', { roughness: .2 }), 0, 0.1, 0, vase);
  rod(V(0, 0.18, 0), V(0.02, 0.42, 0), 0.008, mat('#3c8a3f'), vase);
  sph(0.06, mat('#e8482f', { roughness: .5 }), 0.02, 0.45, 0, vase);
}
let noteUp = 0, noteTarget = 0, vaseHop = 0;

// ───────────────────────── sofa ─────────────────────────
const sofaG = new THREE.Group(); scene.add(sofaG);
const SOFA = { x0: 2.15, x1: 3.45, z0: -0.25, z1: 3.25, chX0: 1.15 };
{
  const F = MAT.fabric, F2 = MAT.fabric2, cx = (SOFA.x0 + SOFA.x1) / 2, cz = (SOFA.z0 + SOFA.z1) / 2, L = SOFA.z1 - SOFA.z0;
  rbox(SOFA.x1 - SOFA.x0, 0.36, L, 0.06, F2, cx, 0.24, cz, sofaG);
  rbox(1.0, 0.36, 1.05, 0.06, F2, (SOFA.chX0 + SOFA.x0) / 2 + 0.02, 0.24, SOFA.z0 + 0.52, sofaG); // chaise base
  rbox(0.32, 0.62, L, 0.1, F, SOFA.x1 - 0.16, 0.66, cz, sofaG); // back
  rbox(1.3, 0.3, 0.26, 0.1, F, cx, 0.55, SOFA.z1 - 0.13, sofaG); // arm
  // seat cushions
  rbox(0.98, 0.16, 1.12, 0.07, F, cx - 0.12, 0.49, SOFA.z1 - 0.26 - 0.58, sofaG);
  rbox(0.98, 0.16, 1.12, 0.07, F, cx - 0.12, 0.49, SOFA.z1 - 0.26 - 1.72, sofaG);
  rbox(2.06, 0.16, 1.02, 0.07, F, (SOFA.chX0 + SOFA.x1) / 2 - 0.15, 0.49, SOFA.z0 + 0.52, sofaG);
  // back cushions
  for (let i = 0; i < 3; i++) { const c = rbox(0.26, 0.5, 1.0, 0.1, F, SOFA.x1 - 0.42, 0.78, SOFA.z0 + 0.62 + i * 1.04, sofaG); c.rotation.z = 0.12; }
  for (const [x, z] of [[SOFA.x0 + 0.04, SOFA.z1 - 0.2], [SOFA.x1 - 0.04, SOFA.z1 - 0.2], [SOFA.chX0 + 0.08, SOFA.z0 + 0.1], [SOFA.chX0 + 0.08, SOFA.z0 + 0.95], [SOFA.x1 - 0.06, SOFA.z0 + 0.06]]) box(0.06, 0.08, 0.06, MAT.black, x, 0.04, z, sofaG);
  const stripe = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#f7f5f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f3b5c'; for (let i = 0; i < 6; i++) g.fillRect(0, i * 22 + 4, w, 10); });
  const pm = mat('#fff', { map: stripe, roughness: .95 });
  for (const [x, y, z, ry, rz] of [[SOFA.x1 - 0.5, 0.78, SOFA.z1 - 0.48, 0.25, 0.3], [SOFA.x1 - 0.5, 0.76, SOFA.z0 + 0.3, -0.3, 0.3], [SOFA.chX0 + 0.35, 0.68, SOFA.z0 + 0.22, 1.2, 0.2]]) {
    const p = rbox(0.18, 0.42, 0.46, 0.08, pm, x, y, z, sofaG); p.rotation.set(0, ry, rz);
  }
}
const SEATS = [{ seat: [2.62, 2.3], app: [1.78, 2.3] }, { seat: [2.62, 1.35], app: [1.78, 1.35] }];

// ───────────────────────── gift ─────────────────────────
const GIFT = V(-0.95, 0, 3.4);
const giftG = new THREE.Group(); giftG.position.copy(GIFT); giftG.rotation.y = 0.3; scene.add(giftG);
const lid = new THREE.Group(); lid.position.y = 0.56; giftG.add(lid);
{
  const red = mat('#ef6f5e', { roughness: .55 }), gold = mat('#f2b544', { roughness: .35, metalness: .2 });
  box(0.56, 0.56, 0.56, red, 0, 0.28, 0, giftG);
  box(0.58, 0.56, 0.1, gold, 0, 0.28, 0, giftG); box(0.1, 0.56, 0.58, gold, 0, 0.28, 0, giftG);
  box(0.62, 0.12, 0.62, red, 0, 0.06, 0, lid);
  box(0.64, 0.125, 0.1, gold, 0, 0.06, 0, lid); box(0.1, 0.125, 0.64, gold, 0, 0.06, 0, lid);
  for (const s of [-1, 1]) { const t = add(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 10, 24), gold), lid); t.position.set(s * 0.09, 0.2, 0); t.rotation.set(0, Math.PI / 2, s * 0.6); t.scale.set(1, 1, .6); }
  sph(0.045, gold, 0, 0.14, 0, lid);
}
let giftOpen = 0, giftTarget = 0;

// ───────────────────────── balloons ─────────────────────────
const BAL = V(3.55, 0, -3.45);
const balloonG = new THREE.Group(); balloonG.position.copy(BAL); scene.add(balloonG);
const balloons = [];
{
  box(0.18, 0.12, 0.18, mat('#2f3b5c'), 0, 0.06, 0, balloonG);
  const cols = ['#ef6f5e', '#f2b544', '#3aa6a0', '#f47b9c', '#7a6cd6'];
  const lineMat = new THREE.LineBasicMaterial({ color: '#8a8580' });
  cols.forEach((c, i) => {
    const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: .25, clearcoat: 1, clearcoatRoughness: .2 });
    const b = new THREE.Group(); balloonG.add(b);
    const s = sph(0.27, m, 0, 0, 0, b, 28); s.scale.set(1, 1.18, 1);
    const knot = add(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 10), m), b); knot.position.y = -0.34; knot.rotation.x = Math.PI;
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
    const line = new THREE.Line(geo, lineMat); balloonG.add(line);
    const a = i * 1.3;
    balloons.push({ g: b, line, base: V(Math.cos(a) * 0.32 - 0.15, 3.0 + (i % 3) * 0.38, Math.sin(a) * 0.32 + 0.15), ph: rnd() * 6 });
  });
}
let balloonJiggle = 0;

// ───────────────────────── bunting & fairy lights ─────────────────────────
const fairy = [];
const fairyMats = ['#ffd77a', '#ff9fb0', '#9fe3ff'].map(c => { const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }); m.userData.base = new THREE.Color(c); return m; });
function bunting(a, b, sag, letters, normalYaw) {
  const pts = []; const N = 40;
  for (let i = 0; i <= N; i++) { const k = i / N; const p = a.clone().lerp(b, k); p.y -= Math.sin(k * Math.PI) * sag; pts.push(p); }
  const curve = new THREE.CatmullRomCurve3(pts);
  add(new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.008, 5), mat('#8d857c')), scene, false);
  const cols = ['#ef6f5e', '#f2b544', '#3aa6a0', '#f47b9c', '#7a6cd6', '#ffffff'];
  const n = letters.length;
  for (let i = 0; i < n; i++) {
    const ch = letters[i]; if (ch === ' ') continue;
    const k = (i + 0.5) / n, p = curve.getPoint(k);
    const col = cols[i % cols.length];
    const tex = canvasTex(128, 140, (g) => { g.fillStyle = col; g.beginPath(); g.moveTo(4, 0); g.lineTo(124, 0); g.lineTo(64, 136); g.closePath(); g.fill(); if (ch !== '*') { g.fillStyle = col === '#ffffff' ? '#ef6f5e' : '#fff'; g.font = '600 62px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 64, 46); } });
    const pivot = new THREE.Group(); pivot.position.copy(p); pivot.rotation.y = normalYaw; scene.add(pivot);
    const geo = new THREE.PlaneGeometry(0.44, 0.48); geo.translate(0, -0.24, 0);
    const flag = add(new THREE.Mesh(geo, mat('#fff', { map: tex, transparent: true, alphaTest: .5, side: THREE.DoubleSide, roughness: .9 })), pivot);
    flag.userData.ph = rnd() * 6; fairy.push({ flag });
  }
  for (let i = 0; i < 26; i++) { const p = curve.getPoint((i + .3) / 26); const l = sph(0.035, fairyMats[i % 3], 0, 0, 0, scene, 10); l.castShadow = false; l.position.copy(p).add(V(0, -0.03, 0)); fairy.push({ light: l, ph: rnd() * 6 }); }
}
const nameFlags = fill('{to}').toUpperCase().replace(/[^A-Z0-9 ]/g, '');
const backWord = nameFlags.length > 0 && nameFlags.length <= 11 ? ` ${nameFlags} ` : '*******';
bunting(V(R.x0 + 0.04, 4.9, 3.9), V(R.x0 + 0.04, 4.9, -3.75), 0.28, 'HAPPY BIRTHDAY', Math.PI / 2);
bunting(V(-3.7, 4.9, R.z0 + 0.04), V(3.9, 4.9, R.z0 + 0.04), 0.3, backWord.split('').join(''), 0);

// ───────────────────────── cake (finale) ─────────────────────────
const cakeG = new THREE.Group(); cakeG.position.set(TBL.x - 0.05, 0.54, TBL.z + 0.05); cakeG.scale.setScalar(0.001); cakeG.visible = false; scene.add(cakeG);
const flames = [];
const cakeLight = new THREE.PointLight(0xffb060, 0, 4, 2); cakeLight.position.set(0, 0.85, 0); cakeG.add(cakeLight);
{
  cyl(0.4, 0.38, 0.025, MAT.white, 0, 0.012, 0, cakeG, 36);
  cyl(0.31, 0.31, 0.22, mat('#fff1e4', { roughness: .7 }), 0, 0.135, 0, cakeG, 36);
  const pink = mat('#f59ab2', { roughness: .5 });
  const drip = add(new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.03, 10, 48), pink), cakeG); drip.rotation.x = Math.PI / 2; drip.position.y = 0.24;
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; const d = sph(0.028, pink, Math.cos(a) * 0.31, 0.21 - (i % 3) * 0.02, Math.sin(a) * 0.31, cakeG, 10); d.scale.set(1, 1.6, 1); }
  cyl(0.21, 0.21, 0.16, pink, 0, 0.32, 0, cakeG, 36);
  cyl(0.215, 0.215, 0.02, mat('#fff1e4'), 0, 0.4, 0, cakeG, 36);
  const sprCols = ['#3aa6a0', '#f2b544', '#7a6cd6', '#ffffff'].map(c => mat(c));
  for (let i = 0; i < 30; i++) { const a = rnd() * 6.28, r = rnd() * 0.18; const s = box(0.03, 0.008, 0.01, sprCols[i % 4], Math.cos(a) * r, 0.412, Math.sin(a) * r, cakeG); s.rotation.y = rnd() * 3; }
  const n = clamp(C.candles | 0 || 5, 1, 12);
  const candleTex = canvasTex(32, 64, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 32, 64); g.fillStyle = '#3aa6a0'; for (let i = -2; i < 8; i++) { g.save(); g.translate(0, i * 12); g.rotate(-.5); g.fillRect(-10, 0, 60, 5); g.restore(); } });
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffb547', toneMapped: false });
  const glowTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,210,120,1)'); r.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + 0.3, r = n === 1 ? 0 : 0.13;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    cyl(0.016, 0.016, 0.15, mat('#fff', { map: candleTex }), x, 0.485, z, cakeG, 10);
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), flameMat); f.position.set(x, 0.59, z); f.scale.set(1, 1.9, 1); cakeG.add(f);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    glow.scale.setScalar(0.22); glow.position.copy(f.position); cakeG.add(glow);
    flames.push({ f, glow, ph: rnd() * 6, on: 1 });
  }
}
let cakeTarget = 0, flamesOut = false;

// ───────────────────────── characters ─────────────────────────
const bubbleLayer = $('#bubbles');
function makeChar(cfg, idx) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); scene.add(root);
  const skin = mat(cfg.skin, { roughness: .65 }), shirt = mat(cfg.shirt, { roughness: .8 }), pants = mat(cfg.pants, { roughness: .85 });
  const hairM = mat(cfg.hair, { roughness: .5 }), shoe = mat('#2b2b31', { roughness: .5 }), ink = mat('#1c1a1f', { roughness: .2 });
  const hips = [], shoulders = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(0.1 * s, 0.42, 0); body.add(hip);
    add(new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.2, 6, 12), pants), hip).position.y = -0.19;
    box(0.15, 0.08, 0.25, shoe, 0, -0.38, 0.04, hip);
    hips.push(hip);
  }
  const torso = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.2, 8, 18), shirt), body); torso.position.y = 0.74; torso.scale.z = 0.85;
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(0.27 * s, 0.93, 0); sh.rotation.z = 0.18 * s; body.add(sh);
    add(new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.2, 6, 10), shirt), sh).position.y = -0.15;
    sph(0.07, skin, 0, -0.35, 0, sh, 12);
    shoulders.push(sh);
  }
  const head = new THREE.Group(); head.position.y = 1.33; body.add(head);
  sph(0.31, skin, 0, 0, 0, head, 28);
  for (const s of [-1, 1]) {
    sph(0.04, ink, 0.105 * s, 0.01, 0.275, head, 12);
    sph(0.012, mat('#fff'), 0.115 * s, 0.03, 0.31, head, 8);
    const bl = sph(0.05, mat('#f39a9a', { roughness: 1 }), 0.18 * s, -0.08, 0.235, head, 12); bl.scale.set(1, .6, .35); bl.castShadow = false;
  }
  const smile = add(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.013, 6, 16, Math.PI), ink), head); smile.rotation.z = Math.PI; smile.position.set(0, -0.09, 0.288);
  const cap = add(new THREE.Mesh(new THREE.SphereGeometry(0.33, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), hairM), head); cap.rotation.x = -0.32;
  const fringe = sph(0.16, hairM, 0.05, 0.2, 0.2, head, 16); fringe.scale.set(1.7, 0.55, 0.8); fringe.rotation.z = -0.15;
  const st = cfg.hairStyle || 'short';
  if (st === 'long') {
    rbox(0.6, 0.62, 0.22, 0.1, hairM, 0, -0.2, -0.17, head);
    for (const s of [-1, 1]) { const strand = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.38, 6, 10), hairM), head); strand.position.set(0.27 * s, -0.17, -0.02); }
  } else if (st === 'bun') sph(0.13, hairM, 0, 0.3, -0.2, head, 16);
  else if (st === 'curly') for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; sph(0.11, hairM, Math.cos(a) * 0.25, 0.16 + Math.sin(i * 2) * 0.04, Math.sin(a) * 0.22 - 0.05, head, 12); }
  else { const t = sph(0.09, hairM, 0.08, 0.31, 0.06, head, 12); t.scale.set(1.2, .7, 1.4); }
  // party hat for the finale
  const hat = new THREE.Group(); hat.position.set(0.06, 0.3, 0); hat.rotation.z = -0.25; hat.visible = false; head.add(hat);
  const hatTex = canvasTex(64, 64, (g) => { g.fillStyle = idx ? '#f2b544' : '#3aa6a0'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; for (let i = 0; i < 64; i += 16) g.fillRect(0, i, 64, 7); });
  add(new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 20), mat('#fff', { map: hatTex })), hat).position.y = 0.17;
  sph(0.045, mat('#ef6f5e'), 0, 0.35, 0, hat, 10);

  const bubble = document.createElement('div'); bubble.className = 'bubble'; bubbleLayer.appendChild(bubble);
  const c = { idx, cfg, root, body, head, hips, shoulders, hat, bubble, yaw: 0, goalYaw: 0, path: [], speed: 1.75, phase: 0, mode: 'idle', jumpT: 0, waveT: 0, onArrive: null, nextWander: 2.5 + idx * 2.5, bubbleT: 0, hatPop: 0 };
  root.traverse(o => { if (o.isMesh) o.userData.char = idx; });
  return c;
}
const chars = C.characters.slice(0, 2).map((cfg, i) => makeChar(cfg, i));
chars[0].root.position.set(-0.8, 0, 2.6); chars[1].root.position.set(0.4, 0, 2.9);
chars.forEach(c => { c.yaw = c.goalYaw = Math.PI * 0.75; });

function say(c, text, ms = 2600) {
  c.bubble.textContent = fill(text); c.bubble.classList.add('show'); c.bubbleT = ms / 1000;
}
function face(c, x, z) { c.goalYaw = Math.atan2(x - c.root.position.x, z - c.root.position.z); }
function goTo(c, x, z, cb) {
  if (c.mode === 'sit') standUp(c);
  c.path = findPath(c.root.position.x, c.root.position.z, x, z); c.onArrive = cb || null;
  if (!c.path.length) { c.onArrive = null; cb && cb(); }
}
function sit(c, seat, yaw) {
  c.mode = 'sit'; c.path = []; c.root.position.set(seat[0], 0.3, seat[1]); c.goalYaw = yaw;
}
function standUp(c) {
  if (c.mode !== 'sit') return;
  c.mode = 'idle'; const s = SEATS.find(s => Math.abs(s.seat[1] - c.root.position.z) < 0.1) || SEATS[c.idx];
  c.root.position.set(s.app[0], 0, s.app[1]);
}
function jump(c) { c.jumpT = 0.55; }

function updateChar(c, dt, t) {
  let moving = !!c.manual;
  if (c.mode !== 'sit' && c.path.length) {
    const p = c.path[0], dx = p.x - c.root.position.x, dz = p.z - c.root.position.z, d = Math.hypot(dx, dz), step = c.speed * dt;
    if (d <= step) {
      c.root.position.x = p.x; c.root.position.z = p.z; c.path.shift();
      if (!c.path.length) { const cb = c.onArrive; c.onArrive = null; cb && cb(); }
    } else { c.root.position.x += dx / d * step; c.root.position.z += dz / d * step; c.goalYaw = Math.atan2(dx, dz); moving = true; }
  }
  let dy = c.goalYaw - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  c.yaw += dy * Math.min(1, dt * 9); c.root.rotation.y = c.yaw;
  if (moving) c.phase += dt * 11;
  const k = Math.min(1, dt * 14), sw = moving ? Math.sin(c.phase) * 0.6 : 0;
  if (c.mode === 'sit') {
    c.hips.forEach(h => h.rotation.x = lerp(h.rotation.x, -1.5, k));
    c.shoulders.forEach(s => s.rotation.x = lerp(s.rotation.x, -0.5, k));
  } else {
    c.hips[0].rotation.x = lerp(c.hips[0].rotation.x, sw, k);
    c.hips[1].rotation.x = lerp(c.hips[1].rotation.x, -sw, k);
    c.shoulders[0].rotation.x = lerp(c.shoulders[0].rotation.x, -sw * 0.8, k);
    c.shoulders[1].rotation.x = lerp(c.shoulders[1].rotation.x, sw * 0.8, k);
  }
  // wave with the right arm
  const waving = c.waveT > 0; if (waving) c.waveT -= dt;
  c.shoulders[1].rotation.z = lerp(c.shoulders[1].rotation.z, waving ? 2.6 + Math.sin(t * 16) * 0.35 : 0.18, Math.min(1, dt * 10));
  let by = moving ? Math.abs(Math.sin(c.phase)) * 0.05 : Math.sin(t * 2.2 + c.idx * 2) * 0.008;
  if (c.jumpT > 0) { c.jumpT -= dt; by += Math.sin((1 - c.jumpT / 0.55) * Math.PI) * 0.38; }
  c.body.position.y = by;
  c.head.rotation.z = moving ? Math.sin(c.phase) * 0.05 : Math.sin(t * 1.3 + c.idx * 3) * 0.06;
  if (c.hat.visible && c.hatPop < 1) { c.hatPop = Math.min(1, c.hatPop + dt * 3); c.hat.scale.setScalar(ease(c.hatPop) * 1.08); }
  if (c.bubbleT > 0) { c.bubbleT -= dt; if (c.bubbleT <= 0) c.bubble.classList.remove('show'); }
}

// ───────────────────────── walkable grid + A* ─────────────────────────
const GR = { x0: -3.75, z0: -3.75, s: 0.25, nx: 32, nz: 32 };
const blocked = new Uint8Array(GR.nx * GR.nz);
function blockRect(xa, xb, za, zb, pad = 0.3) {
  for (let i = 0; i < GR.nx; i++) for (let j = 0; j < GR.nz; j++) {
    const x = GR.x0 + i * GR.s, z = GR.z0 + j * GR.s;
    if (x > xa - pad && x < xb + pad && z > za - pad && z < zb + pad) blocked[i + j * GR.nx] = 1;
  }
}
blockRect(R.x0, R.x0 + 0.68, TVZ - 1.55, TVZ + 1.55);                    // tv console
blockRect(LAMP.x - 0.45, LAMP.x + 0.45, LAMP.z - 0.45, LAMP.z + 0.45);    // lamp
blockRect(-3.6, -3.0, 3.1, 3.7);                                         // plant
blockRect(TBL.x - 0.85, TBL.x + 0.85, TBL.z - 0.5, TBL.z + 0.5);          // table
blockRect(SOFA.x0, SOFA.x1, SOFA.z0, SOFA.z1);                           // sofa
blockRect(SOFA.chX0, SOFA.x0, SOFA.z0, SOFA.z0 + 1.05);                  // chaise
blockRect(GIFT.x - 0.35, GIFT.x + 0.35, GIFT.z - 0.35, GIFT.z + 0.35);    // gift
blockRect(BAL.x - 0.35, BAL.x + 0.35, BAL.z - 0.3, BAL.z + 0.4);          // balloons
const free = (i, j) => i >= 0 && j >= 0 && i < GR.nx && j < GR.nz && !blocked[i + j * GR.nx];
const cellOf = (x, z) => [clamp(Math.round((x - GR.x0) / GR.s), 0, GR.nx - 1), clamp(Math.round((z - GR.z0) / GR.s), 0, GR.nz - 1)];
const cellPos = (i, j) => [GR.x0 + i * GR.s, GR.z0 + j * GR.s];
function nearestFree([i, j]) {
  if (free(i, j)) return [i, j];
  for (let r = 1; r < 10; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) if (Math.max(Math.abs(di), Math.abs(dj)) === r && free(i + di, j + dj)) return [i + di, j + dj];
  return [i, j];
}
function lineFree(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.08);
  for (let k = 0; k <= n; k++) { const [i, j] = cellOf(lerp(ax, bx, k / n), lerp(az, bz, k / n)); if (!free(i, j)) return false; }
  return true;
}
function findPath(ax, az, bx, bz) {
  const s = nearestFree(cellOf(ax, az)), g = nearestFree(cellOf(bx, bz));
  const N = GR.nx * GR.nz, id = (i, j) => i + j * GR.nx;
  const gs = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const open = [id(...s)]; gs[id(...s)] = 0;
  const hf = (n) => Math.hypot((n % GR.nx) - g[0], Math.floor(n / GR.nx) - g[1]);
  const goal = id(...g);
  while (open.length) {
    let bi = 0; for (let q = 1; q < open.length; q++) if (gs[open[q]] + hf(open[q]) < gs[open[bi]] + hf(open[bi])) bi = q;
    const cur = open.splice(bi, 1)[0]; if (cur === goal) break; closed[cur] = 1;
    const ci = cur % GR.nx, cj = Math.floor(cur / GR.nx);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue; const ni = ci + di, nj = cj + dj;
      if (!free(ni, nj) || (di && dj && (!free(ci + di, cj) || !free(ci, cj + dj)))) continue;
      const n = id(ni, nj); if (closed[n]) continue;
      const ng = gs[cur] + (di && dj ? 1.414 : 1);
      if (ng < gs[n]) { gs[n] = ng; came[n] = cur; if (!open.includes(n)) open.push(n); }
    }
  }
  if (goal !== id(...s) && came[goal] < 0) return [];
  const cells = []; for (let n = goal; n >= 0; n = came[n]) { cells.unshift(n); if (n === id(...s)) break; }
  let pts = cells.map(n => { const [x, z] = cellPos(n % GR.nx, Math.floor(n / GR.nx)); return V(x, 0, z); });
  const [ti, tj] = cellOf(bx, bz); if (free(ti, tj)) pts.push(V(bx, 0, bz));
  // string-pull smoothing
  const out = []; let cx = ax, cz = az, k = 0;
  while (k < pts.length) {
    let far = k; for (let q = pts.length - 1; q > k; q--) if (lineFree(cx, cz, pts[q].x, pts[q].z)) { far = q; break; }
    out.push(pts[far]); cx = pts[far].x; cz = pts[far].z; k = far + 1;
  }
  return out;
}
function randomFreeSpot(avoid) {
  for (let tries = 0; tries < 60; tries++) {
    const x = -2.6 + Math.random() * 4.2, z = -2.9 + Math.random() * 6.2;
    const [i, j] = cellOf(x, z); if (!free(i, j)) continue;
    if (avoid && Math.hypot(x - avoid.x, z - avoid.z) < 1.2) continue;
    return [x, z];
  }
  return [0, 0];
}

// ───────────────────────── spots ─────────────────────────
const spotDefs = {}; const pickables = [];
function registerSpot(id, group, def) {
  spotDefs[id] = { id, group, found: false, ...def };
  group.traverse(o => {
    if (!o.isMesh) return;
    if (o.material.isMeshStandardMaterial && !o.material.userData.keep) { o.material = o.material.clone(); o.material.userData.hl = true; }
    o.userData.spot = id; pickables.push(o);
  });
}
let swingFrames = 0;
registerSpot('tv', tvG, { stand: [-2.25, TVZ], look: [R.x0, 1.5, TVZ], marker: [R.x0 + 0.4, 2.55, TVZ],
  act: () => { tvOn = true; tvLines = (contentById.tv?.screen || ['HELLO']).map(x => fill(x).toUpperCase()); } });
registerSpot('frames', framesG, { stand: [-3.35, -1.05], look: [R.x0, 3, TVZ], marker: [R.x0 + 0.3, 4.15, TVZ - 1.0],
  act: () => { frameList.forEach(f => f.swing = 0.22); } });
registerSpot('lamp', lampG, { stand: [-2.15, -1.85], look: [LAMP.x, 1.5, LAMP.z], marker: [lampHead.x, 3.3, lampHead.z],
  act: () => { lampTarget = 1; } });
registerSpot('plant', plantG, { stand: [-2.35, 2.75], look: [-3.3, 0.8, 3.4], marker: [-3.3, 2.2, 3.4],
  act: () => { bloomTarget = 1; } });
registerSpot('window', windowG, { stand: [0.85, -2.85], look: [0.8, 2, R.z0], marker: [0.8, 4.15, R.z0 + 0.2],
  act: () => { blinds.forEach(b => b.target = 0.07); } });
registerSpot('sofa', sofaG, { stand: SEATS[0].app, look: [SOFA.x1, 0.5, 2.3], marker: [2.7, 1.55, 1.8], companion: SEATS[1].app,
  act: (who) => { sit(who, SEATS[0].seat, -Math.PI / 2); },
  act2: (other) => { sit(other, SEATS[1].seat, -Math.PI / 2); },
  after: () => { chars.forEach(standUp); } });
registerSpot('table', tableG, { stand: [0.95, 1.55], look: [TBL.x, 0.5, TBL.z], marker: [TBL.x - 0.55, 1.2, TBL.z - 0.15],
  act: () => { noteTarget = 1; vaseHop = 1; } });
registerSpot('gift', giftG, { stand: [-0.95, 2.45], look: [GIFT.x, 0.4, GIFT.z], marker: [GIFT.x, 1.35, GIFT.z],
  act: () => { giftTarget = 1; hearts(V(GIFT.x, 0.8, GIFT.z)); } });
registerSpot('balloons', balloonG, { stand: [2.45, -2.45], look: [BAL.x, 3, BAL.z], marker: [BAL.x, 4.5, BAL.z],
  act: () => { balloonJiggle = 1; burst(V(BAL.x - 0.2, 3.4, BAL.z + 0.2), 70, 2.2); } });
cakeG.traverse(o => { if (o.isMesh) { o.userData.spot = 'cake'; pickables.push(o); } });
chars.forEach(c => c.root.traverse(o => { if (o.isMesh) pickables.push(o); }));

const contentSpots = (C.spots || []).filter(s => spotDefs[s.id]);
const contentById = Object.fromEntries(contentSpots.map(s => [s.id, s]));

// sparkle markers over undiscovered spots
const sparkleTex = canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,230,150,.9)'); r.addColorStop(.35, 'rgba(255,200,90,.35)'); r.addColorStop(1, 'rgba(255,200,90,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 14); g.quadraticCurveTo(70, 58, 114, 64); g.quadraticCurveTo(70, 70, 64, 114); g.quadraticCurveTo(58, 70, 14, 64); g.quadraticCurveTo(58, 58, 64, 14); g.fill();
});
for (const s of contentSpots) {
  const d = spotDefs[s.id];
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  m.position.set(...d.marker); m.scale.setScalar(0.5); m.renderOrder = 10; scene.add(m);
  d.markerSprite = m; d.markerBase = m.position.y; d.markerPh = rnd() * 6;
  m.userData.spot = s.id; pickables.push(m);
}

// ───────────────────────── particles: confetti, hearts, smoke ─────────────────────────
const CONF_N = REDUCED ? 120 : 500;
const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.1, 0.055), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), CONF_N);
conf.instanceMatrix.setUsage(THREE.DynamicDrawUsage); conf.frustumCulled = false; scene.add(conf);
const cp = Array.from({ length: CONF_N }, () => ({ p: V(0, -10, 0), v: V(), r: new THREE.Euler(), s: V(), life: 0 }));
const confCols = ['#ef6f5e', '#f2b544', '#3aa6a0', '#f47b9c', '#7a6cd6', '#ffffff'].map(c => new THREE.Color(c));
for (let i = 0; i < CONF_N; i++) conf.setColorAt(i, confCols[i % confCols.length]);
let confIdx = 0;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(1, 1, 1), ZERO = V(0, 0, 0);
function burst(origin, count, speed = 2.5, area = 0) {
  for (let n = 0; n < count; n++) {
    const q = cp[confIdx = (confIdx + 1) % CONF_N];
    q.p.copy(origin); if (area) { q.p.x += (Math.random() - .5) * area; q.p.z += (Math.random() - .5) * area; }
    const a = Math.random() * 6.28, up = area ? -Math.random() * 0.5 : 1.5 + Math.random() * 2.5;
    q.v.set(Math.cos(a) * speed * Math.random(), up, Math.sin(a) * speed * Math.random());
    q.s.set(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4); q.r.set(Math.random() * 6, Math.random() * 6, 0); q.life = 7 + Math.random() * 3;
  }
}
function updateConfetti(dt) {
  for (let i = 0; i < CONF_N; i++) {
    const q = cp[i];
    if (q.life > 0) {
      q.life -= dt;
      if (q.p.y > 0.02) {
        q.v.y -= 4.2 * dt; q.v.multiplyScalar(1 - 1.6 * dt); q.v.y = Math.max(q.v.y, -1.1);
        q.p.addScaledVector(q.v, dt); q.p.x += Math.sin(q.life * 3 + i) * 0.006;
        q.r.x += q.s.x * dt; q.r.y += q.s.y * dt; q.r.z += q.s.z * dt;
        if (q.p.y <= 0.02) { q.p.y = 0.02; q.r.x = -Math.PI / 2; q.r.y = 0; }
      }
      _q.setFromEuler(q.r); _s.setScalar(q.life < 1 ? q.life : 1); _m.compose(q.p, _q, _s);
    } else _m.compose(q.p, _q, ZERO);
    conf.setMatrixAt(i, _m);
  }
  conf.instanceMatrix.needsUpdate = true;
}
updateConfetti(0); conf.instanceColor.needsUpdate = true;

const heartTex = canvasTex(64, 64, (g) => { g.fillStyle = '#ef6f5e'; g.font = '56px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♥', 32, 36); });
const smokeTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(230,230,235,.8)'); r.addColorStop(1, 'rgba(230,230,235,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const floaters = [];
function floater(tex, pos, vel, life, size, tint) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: tint || '#fff' }));
  s.position.copy(pos); s.scale.setScalar(size); scene.add(s); floaters.push({ s, vel, life, max: life, size });
}
function hearts(p) { const tints = ['#ef6f5e', '#f47b9c', '#ff9fb0']; for (let i = 0; i < 10; i++) setTimeout(() => floater(heartTex, p.clone().add(V((Math.random() - .5) * .4, 0, (Math.random() - .5) * .4)), V((Math.random() - .5) * .3, 0.9 + Math.random() * .5, (Math.random() - .5) * .3), 2.4, 0.22 + Math.random() * .12, tints[i % 3]), i * 110); }
function updateFloaters(dt) {
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i]; f.life -= dt; f.s.position.addScaledVector(f.vel, dt);
    f.s.material.opacity = Math.min(1, f.life / (f.max * 0.5)); f.s.scale.setScalar(f.size * (1 + (1 - f.life / f.max) * 0.6));
    if (f.life <= 0) { scene.remove(f.s); f.s.material.dispose(); floaters.splice(i, 1); }
  }
}

// ───────────────────────── sound (tiny synth, no files) ─────────────────────────
let AC = null, muted = false;
const ac = () => (AC ||= new (window.AudioContext || window.webkitAudioContext)());
function tone(f, t0, dur, type = 'sine', gain = 0.1) {
  if (muted) return; const a = ac(), o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.05);
}
const chime = () => { if (muted) return; const t = ac().currentTime; [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.07, 0.6, 'triangle', 0.06)); };
const blip = () => { if (muted) return; const t = ac().currentTime; tone(520, t, 0.12, 'sine', 0.05); tone(780, t + 0.06, 0.14, 'sine', 0.04); };
function whoosh() {
  if (muted) return; const a = ac(), n = a.sampleRate * 0.6, buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); f.type = 'bandpass'; f.frequency.value = 900; g.gain.value = 0.25;
  src.buffer = buf; src.connect(f).connect(g).connect(a.destination); src.start();
}
function birthdaySong() {
  if (muted) return; const N = { G4: 392, A4: 440, B4: 494, C5: 523, D5: 587, E5: 659, F5: 698, G5: 784 };
  const tune = [['G4', .75], ['G4', .25], ['A4', 1], ['G4', 1], ['C5', 1], ['B4', 2], ['G4', .75], ['G4', .25], ['A4', 1], ['G4', 1], ['D5', 1], ['C5', 2], ['G4', .75], ['G4', .25], ['G5', 1], ['E5', 1], ['C5', 1], ['B4', 1], ['A4', 2], ['F5', .75], ['F5', .25], ['E5', 1], ['C5', 1], ['D5', 1], ['C5', 2.5]];
  let t = ac().currentTime + 0.1; const beat = 0.36;
  for (const [n, d] of tune) { tone(N[n], t, d * beat * 1.4, 'triangle', 0.07); tone(N[n] / 2, t, d * beat * 1.2, 'sine', 0.035); t += d * beat; }
}
$('#mute').onclick = () => { muted = !muted; $('#mute').classList.toggle('off', muted); $('#mute').setAttribute('aria-label', muted ? 'Sound off' : 'Sound on'); };

// ───────────────────────── camera: follows the player ─────────────────────────
let zoomTween = null, camFocus = null;
function zoomTo(z, dur = 1.2) { zoomTween = { z0: camera.zoom, z1: z, t: 0, dur }; }
const rpgZoom = () => (innerWidth < 640 ? 1.75 : 1.45);
const _fwd = V(), _right = V();

const tick8 = () => { if (muted || !AC) return; tone(1300, AC.currentTime, 0.03, 'square', 0.012); };

// ───────────────────────── UI ─────────────────────────
const TOUCH = matchMedia('(pointer: coarse)').matches;
const ui = {
  card: $('#card'), kicker: $('#cardKicker'), title: $('#cardTitle'), text: $('#cardText'), img: $('#cardImg'), sign: $('#cardSign'), btn: $('#cardBtn'),
  hint: $('#hint'), guide: $('#guide'), hud: $('#hud'), prompt: $('#prompt'), promptKey: $('#promptKey'), promptLabel: $('#promptLabel'),
  stick: $('#stick'), knob: $('#knob'), swap: $('#swap'), whoName: $('#whoName'), whoDot: $('#whoDot'),
};
let cardClose = null, typing = null, cardFull = '';
const dialogOpen = () => !ui.card.classList.contains('hidden');
function showCard({ kicker = '', title = '', text = '', photo = '', sign = '', button = 'Continue', letter = false }, onClose) {
  ui.kicker.textContent = fill(kicker); ui.title.textContent = fill(title);
  ui.img.hidden = !photo; if (photo) ui.img.src = photo;
  ui.sign.hidden = !sign; ui.sign.textContent = fill(sign);
  ui.btn.textContent = fill(button); ui.card.classList.toggle('letter', letter);
  cardFull = fill(text); clearInterval(typing); typing = null;
  if (REDUCED) ui.text.textContent = cardFull;
  else {
    let i = 0; ui.text.textContent = '';
    typing = setInterval(() => { i += 2; ui.text.textContent = cardFull.slice(0, i); if (i % 6 === 0) tick8(); if (i >= cardFull.length) { clearInterval(typing); typing = null; } }, 22);
  }
  cardClose = onClose; ui.card.classList.remove('hidden'); ui.stick.classList.add('hidden'); ui.prompt.classList.add('hidden');
  setTimeout(() => ui.btn.focus({ preventScroll: true }), 50);
}
function hideCard() { ui.card.classList.add('hidden'); ui.btn.blur(); if (TOUCH && started) ui.stick.classList.remove('hidden'); }
function advanceCard() {
  if (!dialogOpen()) return false;
  if (typing) { clearInterval(typing); typing = null; ui.text.textContent = cardFull; return true; }
  hideCard(); const f = cardClose; cardClose = null; f && f(); return true;
}
ui.btn.onclick = advanceCard;

$('#hudName').textContent = fill('{to}');
$('#total').textContent = contentSpots.length;
$('#dots').innerHTML = contentSpots.map(() => '<i></i>').join('');
function updateProgress() {
  const n = contentSpots.filter(s => spotDefs[s.id].found).length;
  $('#found').textContent = n;
  [...$('#dots').children].forEach((d, i) => d.classList.toggle('on', spotDefs[contentSpots[i].id].found));
  return n;
}

// ───────────────────────── party: one leads, one follows ─────────────────────────
let started = false, busy = false, stage = 'explore', leader = 0;
const player = () => chars[leader], buddy = () => chars[1 - leader];
function updateWho() { ui.whoName.textContent = fill(player().cfg.name); ui.whoDot.style.background = player().cfg.shirt; }
function swapLeader() {
  if (!started || busy || dialogOpen()) return;
  leader = 1 - leader; const L = player(); L.path = []; L.onArrive = null; jump(L); blip();
  say(L, L.cfg.swap || 'My turn!', 1500); updateWho();
}
ui.swap.onclick = swapLeader;

// where you can interact with each thing (floor rectangles), and what the button says
const AREA = {
  tv: [R.x0, R.x0 + 0.68, TVZ - 1.1, TVZ + 1.1], frames: [R.x0, R.x0 + 0.05, -1.4, -0.6],
  lamp: [LAMP.x - 0.45, LAMP.x + 0.45, LAMP.z - 0.45, LAMP.z + 0.45], plant: [-3.6, -3.0, 3.1, 3.7],
  window: [W.x0, W.x1, R.z0, R.z0 + 0.1], sofa: [SOFA.x0, SOFA.x1, SOFA.z0, SOFA.z1],
  table: [TBL.x - 0.85, TBL.x + 0.85, TBL.z - 0.5, TBL.z + 0.5], gift: [GIFT.x - 0.35, GIFT.x + 0.35, GIFT.z - 0.35, GIFT.z + 0.35],
  balloons: [BAL.x - 0.35, BAL.x + 0.35, BAL.z - 0.3, BAL.z + 0.4],
};
AREA.cake = AREA.table;
const ACTION = { tv: 'Watch TV', frames: 'Look at the photos', lamp: 'Switch on the lamp', plant: 'Water the plant', window: 'Open the blinds',
  sofa: 'Sit down', table: 'Check the books', gift: 'Open the present', balloons: 'Poke the balloons', cake: 'Blow out the candles' };
spotDefs.sofa.after = null; // stay seated until you move
const rectDist = ([xa, xb, za, zb], x, z) => Math.hypot(Math.max(xa - x, 0, x - xb), Math.max(za - z, 0, z - zb));
let near = null;
function findNear() {
  if (!started || busy || dialogOpen()) return null;
  const L = player(), p = L.root.position;
  const px = p.x + Math.sin(L.yaw) * 0.45, pz = p.z + Math.cos(L.yaw) * 0.45;
  const ids = stage === 'wish' ? ['cake'] : stage === 'explore' || stage === 'done' ? contentSpots.map(s => s.id) : [];
  let best = null, bd = 0.7;
  for (const id of ids) { const d = Math.min(rectDist(AREA[id], px, pz), rectDist(AREA[id], p.x, p.z) + 0.15); if (d < bd) { bd = d; best = id; } }
  return best;
}

// ───────────────────────── interactions ─────────────────────────
function visit(id, walk = true) {
  if (!started || busy) return;
  if (id === 'cake') { if (stage === 'wish') blow(); return; }
  const d = spotDefs[id], cfg = contentById[id]; if (!d || !cfg) return;
  busy = true; ui.hint.classList.add('hidden'); ui.guide.classList.add('hidden'); blip();
  const who = player(), other = buddy();
  zoomTo(rpgZoom() * 1.12);
  const go = (cb) => walk ? goTo(who, d.stand[0], d.stand[1], cb) : cb();
  go(() => {
    face(who, d.look[0], d.look[2]);
    setTimeout(() => {
      d.act?.(who, other); jump(who); chime();
      if (d.markerSprite) burst(d.markerSprite.position, 40, 1.6);
      say(who, cfg.say, 2800);
      setTimeout(() => showCard({ kicker: d.found ? 'found again' : `found ${updateProgress() + 1} of ${contentSpots.length}`, title: cfg.title, text: cfg.text, photo: cfg.photo }, () => finishVisit(d)), 1100);
    }, 250);
  });
  const cpt = id === 'sofa' ? SEATS[1].app : companionPoint(d, who);
  goTo(other, cpt[0], cpt[1], () => { if (id === 'sofa') d.act2(other); else face(other, d.look[0], d.look[2]); });
}
function companionPoint(d, who) {
  const sx = who.root.position.x, sz = who.root.position.z, lx = d.look[0], lz = d.look[2];
  const dx = lx - sx, dz = lz - sz, l = Math.hypot(dx, dz) || 1, px = -dz / l, pz = dx / l;
  for (const [a, b] of [[0.85, -0.25], [-0.85, -0.25], [0.6, -0.7], [-0.6, -0.7], [0, -1]]) {
    const x = sx + px * a + dx / l * b, z = sz + pz * a + dz / l * b;
    if (free(...cellOf(x, z))) return [x, z];
  }
  return [sx - dx / l, sz - dz / l];
}
function finishVisit(d) {
  d.after?.();
  if (!d.found) { d.found = true; if (d.markerSprite) d.markerSprite.visible = false; }
  const n = updateProgress();
  zoomTo(rpgZoom()); busy = false;
  buddy().nextWander = 6 + Math.random() * 4;
  if (n === contentSpots.length && stage === 'explore') setTimeout(finale, 700);
  else if (stage === 'explore') ui.guide.classList.remove('hidden');
}

function finale() {
  stage = 'finale'; busy = true; ui.guide.classList.add('hidden');
  nightTarget = 1; tvOn = true; tvFinale = true; lampTarget = 1; blinds.forEach(b => b.target = 0.07);
  chars.forEach(c => { standUp(c); c.hat.visible = true; c.hatPop = 0; });
  cakeG.visible = true; cakeTarget = 1; chime();
  camFocus = V(TBL.x, 1.1, TBL.z); zoomTo(1.6);
  const F = C.finale, L = player(), B = buddy();
  goTo(L, -1.65, TBL.z, () => face(L, TBL.x, TBL.z));
  goTo(B, 0.95, TBL.z, () => face(B, TBL.x, TBL.z));
  setTimeout(() => say(B, 'Make a wish!', 3000), 1600);
  setTimeout(() => { stage = 'wish'; showCard({ kicker: F.kicker, title: F.title, text: F.wish, button: F.blowButton }, blow); }, 2600);
}
function blow() {
  if (stage !== 'wish') return; stage = 'done'; busy = true; if (dialogOpen()) { cardClose = null; hideCard(); }
  whoosh(); flamesOut = true;
  flames.forEach((f, i) => setTimeout(() => { for (let k = 0; k < 3; k++) floater(smokeTex, f.f.getWorldPosition(V()).add(V(0, 0.05, 0)), V((Math.random() - .5) * .1, 0.35 + Math.random() * .2, (Math.random() - .5) * .1), 2.2, 0.16); }, i * 60));
  setTimeout(() => {
    burst(V(0, 6.5, 0), Math.floor(CONF_N * 0.8), 0.8, 8); burst(V(TBL.x, 1.2, TBL.z), 60, 2.2);
    birthdaySong(); chars.forEach((c, i) => { [0, 700, 1400].forEach(ms => setTimeout(() => jump(c), ms + i * 200)); c.waveT = 2.2; });
    say(chars[0], 'Best birthday ever!', 3000); setTimeout(() => say(chars[1], 'Happy birthday!!', 3000), 900);
  }, 450);
  const F = C.finale;
  setTimeout(() => showCard({ kicker: F.letterKicker, title: F.title, text: F.letter, sign: F.sign, button: F.againButton, letter: true },
    () => { busy = false; camFocus = null; zoomTo(rpgZoom()); }), 3400);
}

// ───────────────────────── input: keyboard, joystick, taps ─────────────────────────
const keys = new Set(), stick = { x: 0, y: 0 };
const MOVE_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (!started) return;
  if (k === 'escape' && dialogOpen()) return advanceCard();
  const onButton = e.target.closest && e.target.closest('button');
  if (k === 'e' || ((k === ' ' || k === 'enter') && !onButton)) {
    e.preventDefault();
    if (advanceCard()) return;
    if (near) visit(near, false);
    return;
  }
  if (k === 'q' || k === 'tab') { e.preventDefault(); swapLeader(); return; }
  if (MOVE_KEYS.includes(k)) { e.preventDefault(); keys.add(k); }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
function inputVec() {
  let x = stick.x, y = stick.y;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) y += 1;
  if (keys.has('s') || keys.has('arrowdown')) y -= 1;
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  return [x, y];
}
{ // on-screen joystick (touch screens)
  let id = null; const R0 = 44;
  const move = (e) => {
    const r = ui.stick.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const l = Math.hypot(dx, dy); if (l > R0) { dx *= R0 / l; dy *= R0 / l; }
    ui.knob.style.transform = `translate(${dx}px, ${dy}px)`; stick.x = dx / R0; stick.y = -dy / R0;
  };
  ui.stick.addEventListener('pointerdown', (e) => { id = e.pointerId; try { ui.stick.setPointerCapture(id); } catch {} move(e); });
  ui.stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; stick.x = stick.y = 0; ui.knob.style.transform = ''; };
  ui.stick.addEventListener('pointerup', end); ui.stick.addEventListener('pointercancel', end);
}
ui.prompt.addEventListener('click', () => { if (near) visit(near, false); });
const walkable = (x, z) => x >= -3.75 && x <= 3.95 && z >= -3.75 && z <= 3.95 && free(...cellOf(x, z));
function tryMove(c, dx, dz) {
  const p = c.root.position, stuck = !walkable(p.x, p.z);
  if (stuck || walkable(p.x + dx, p.z + dz)) { p.x += dx; p.z += dz; }
  else if (walkable(p.x + dx, p.z)) p.x += dx;
  else if (walkable(p.x, p.z + dz)) p.z += dz;
  p.x = clamp(p.x, -3.8, 4.0); p.z = clamp(p.z, -3.8, 4.0);
}
function drivePlayer(dt) {
  const L = player();
  L.manual = false;
  if (!started || busy || dialogOpen()) return;
  const [ix, iy] = inputVec(); if (!ix && !iy) return;
  if (L.mode === 'sit') { standUp(L); }
  L.path = []; L.onArrive = null;
  camera.getWorldDirection(_fwd); _fwd.y = 0; _fwd.normalize(); _right.set(-_fwd.z, 0, _fwd.x);
  const mx = _right.x * ix + _fwd.x * iy, mz = _right.z * ix + _fwd.z * iy, sp = 2.4 * dt;
  tryMove(L, mx * sp, mz * sp);
  L.goalYaw = Math.atan2(mx, mz); L.manual = true;
}
function followerBrain(c, dt) {
  if (!started || busy) return;
  const L = player(), lp = L.root.position, p = c.root.position, d = Math.hypot(lp.x - p.x, lp.z - p.z);
  c.followT = (c.followT || 0) - dt;
  c.speed = d > 2.4 ? 2.9 : 2.3;
  if (d > 1.2 && c.followT <= 0 && L.mode !== 'sit') {
    c.followT = 0.35;
    const side = c.idx ? -0.55 : 0.55; // trail behind and a little to one side so the leader stays visible
    let tx = lp.x - Math.sin(L.yaw) * 0.7 + Math.cos(L.yaw) * side, tz = lp.z - Math.cos(L.yaw) * 0.7 - Math.sin(L.yaw) * side;
    if (!walkable(tx, tz)) { tx = lp.x; tz = lp.z; }
    if (c.mode === 'sit') standUp(c);
    c.path = findPath(p.x, p.z, tx, tz); c.onArrive = () => face(c, lp.x, lp.z);
  }
  if (d < 0.8 && c.path.length && c.mode !== 'sit') { c.path = []; c.onArrive = null; face(c, lp.x, lp.z); }
  // chatter: hints about things not found yet
  c.nextWander -= dt;
  if (c.nextWander <= 0 && !c.path.length && stage === 'explore') {
    c.nextWander = 9 + Math.random() * 6;
    const unfound = contentSpots.filter(s => !spotDefs[s.id].found);
    if (unfound.length) { const s = unfound[Math.floor(Math.random() * unfound.length)], dd = spotDefs[s.id]; face(c, dd.look[0], dd.look[2]); if (s.hint) say(c, s.hint, 2600); }
  }
}

// taps: tap the floor to walk there, tap a thing to go and use it
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
slab.userData.floor = true; pickables.push(slab);
let downAt = null, hoverId = null;
function pick(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(pickables, false).find(h => h.object.visible && (!h.object.isSprite || h.object.material.opacity > 0.1)) || null;
}
function setHover(id) {
  if (id === hoverId) return;
  for (const key of [hoverId, id]) {
    const d = spotDefs[key]; if (!d) continue;
    d.group.traverse(o => { if (o.isMesh && o.material.userData.hl) o.material.emissive.setHex(key === id ? 0x2e2210 : 0); });
  }
  hoverId = id;
}
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || !started) return;
  const h = pick(e), u = h && h.object.userData; const id = u && (contentById[u.spot] ? u.spot : null);
  setHover(busy ? null : id);
  renderer.domElement.style.cursor = (id && !busy) || (u && (u.char !== undefined || (u.spot === 'cake' && stage === 'wish'))) ? 'pointer' : 'grab';
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return; downAt = null;
  if (!started || dialogOpen()) return;
  const h = pick(e); if (!h) return; const u = h.object.userData;
  if (u.spot === 'cake' && stage === 'wish') return blow();
  if (busy) return;
  if (u.spot && contentById[u.spot]) return visit(u.spot, true);
  if (u.char !== undefined) {
    const c = chars[u.char];
    if (c !== player()) return swapLeader();
    jump(c); blip(); const p = c.cfg.pokes || []; if (p.length) say(c, p[Math.floor(Math.random() * p.length)], 2200); return;
  }
  if (u.floor) { const L = player(); if (L.mode === 'sit') standUp(L); goTo(L, h.point.x, h.point.z); }
});
ui.guide.onclick = () => { const s = contentSpots.find(s => !spotDefs[s.id].found); if (s) visit(s.id, true); };

// ───────────────────────── intro ─────────────────────────
const I = C.intro || {};
$('#introKicker').textContent = fill(I.kicker); $('#introTitle').textContent = fill(I.title); $('#introText').textContent = fill(I.text);
$('#introKeys').innerHTML = TOUCH
  ? '<span>🕹️ joystick to walk</span><span>✋ tap to interact</span><span>⇄ switch character</span>'
  : '<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk</span><span><kbd>E</kbd> interact</span><span><kbd>Q</kbd> switch</span>';
ui.hint.innerHTML = TOUCH ? 'Joystick to walk · walk up to things and tap ✋' : 'WASD / arrows to walk · <b>E</b> to interact · <b>Q</b> to switch · or just click';
ui.promptKey.textContent = TOUCH ? '✋' : 'E';
const enter = $('#enter'); enter.textContent = fill(I.button || 'Step inside'); enter.disabled = false;
camera.zoom = 0.82; camera.updateProjectionMatrix();
updateWho();
enter.onclick = () => {
  if (started) return; started = true; ac(); blip(); enter.blur();
  $('#intro').classList.add('hidden'); ui.hud.classList.remove('hidden'); ui.hint.classList.remove('hidden'); ui.swap.classList.remove('hidden');
  if (TOUCH) ui.stick.classList.remove('hidden');
  setTimeout(() => ui.guide.classList.remove('hidden'), 6000);
  zoomTo(rpgZoom(), 1.6);
  chars.forEach((c, i) => setTimeout(() => { face(c, 9, 9); c.waveT = 1.6; say(c, c.cfg.hello, 2800); }, 500 + i * 1300));
  chars.forEach(c => c.nextWander = 8 + c.idx * 3);
};

// ───────────────────────── loop ─────────────────────────
let night = 0, nightTarget = 0, skyIsNight = false;
const dayHemi = new THREE.Color(0xffffff), nightHemi = new THREE.Color(0x7d86c4), daySun = new THREE.Color(0xfff2e0), nightSun = new THREE.Color(0x9fb0ff);
const proj = V();
const clock = new THREE.Clock(); let tvAcc = 0;
function toScreen(p) { proj.copy(p).project(camera); return [(proj.x + 1) / 2 * innerWidth, (1 - proj.y) / 2 * innerHeight]; }
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  drivePlayer(dt);
  chars.forEach(c => { if (c === buddy()) followerBrain(c, dt); updateChar(c, dt, t); });

  // camera follows the player (or the cake in the finale)
  if (started) {
    const focus = camFocus ? camFocus.clone() : HOME.clone().lerp(player().root.position, 0.7).setY(1.2);
    if (innerWidth < 640 && dialogOpen()) focus.y -= 0.16 * (camera.top - camera.bottom) / camera.zoom;
    const T = controls.target.clone().lerp(focus, Math.min(1, dt * 2.6));
    camera.position.add(T.clone().sub(controls.target)); controls.target.copy(T);
  }
  if (zoomTween) {
    zoomTween.t += dt; const k = ease(Math.min(1, zoomTween.t / zoomTween.dur));
    camera.zoom = lerp(zoomTween.z0, zoomTween.z1, k); camera.updateProjectionMatrix();
    if (k >= 1) zoomTween = null;
  }
  controls.update();

  // spot animations
  layoutBlinds(dt);
  winLight.intensity = lerp(winLight.intensity, (1 - blinds[1].drop) * 0.9 * (1 - night), Math.min(1, dt * 2));
  lampOn = lerp(lampOn, lampTarget, Math.min(1, dt * 3));
  lampLight.intensity = lampOn * (40 + night * 10); shadeIn.emissiveIntensity = lampOn * 1.4; bulbMat.color.copy(BULB).multiplyScalar(0.35 + lampOn * 0.65);
  tvAcc += dt; if (tvAcc > 1 / 20) { tvAcc = 0; if (tvOn || tvLast !== 0) { drawTV(t); tvLast = tvOn ? 1 : 0; } }
  tvGlow.intensity = lerp(tvGlow.intensity, tvOn ? 3 : 0, Math.min(1, dt * 3));
  frameList.forEach(f => { f.swing *= Math.exp(-dt * 1.4); f.pivot.rotation.x = Math.sin(t * 5 + f.phase) * f.swing; });
  leafPivot.rotation.z = Math.sin(t * 1.1) * 0.025 + Math.sin(t * 7) * 0.04 * bloomTarget * Math.max(0, 1 - bloom.scale.x);
  bloom.scale.setScalar(Math.max(0.001, lerp(bloom.scale.x, bloomTarget, Math.min(1, dt * 2.5))));
  noteUp = lerp(noteUp, noteTarget, Math.min(1, dt * 3)); note.position.y = 0.15 + noteUp * 0.25; note.rotation.z = noteUp * 0.5;
  if (vaseHop > 0) { vaseHop = Math.max(0, vaseHop - dt * 1.6); vase.position.y = 0.54 + Math.abs(Math.sin(vaseHop * 9)) * vaseHop * 0.12; }
  giftOpen = lerp(giftOpen, giftTarget, Math.min(1, dt * 3));
  lid.position.set(giftOpen * -0.55, 0.56 + Math.sin(giftOpen * Math.PI) * 0.55 - giftOpen * 0.5, giftOpen * 0.2); lid.rotation.z = Math.sin(giftOpen * Math.PI) * 1.1;
  balloonJiggle = Math.max(0, balloonJiggle - dt * 0.5);
  balloons.forEach((b) => {
    const amp = 0.05 + balloonJiggle * 0.25;
    b.g.position.set(b.base.x + Math.sin(t * 1.1 + b.ph) * amp, b.base.y + Math.sin(t * 1.6 + b.ph) * (0.06 + balloonJiggle * 0.3), b.base.z + Math.cos(t * 0.9 + b.ph) * amp);
    b.g.rotation.z = Math.sin(t * 1.3 + b.ph) * 0.12;
    const a = b.line.geometry.attributes.position; a.setXYZ(0, 0, 0.12, 0); a.setXYZ(1, b.g.position.x, b.g.position.y - 0.38, b.g.position.z); a.needsUpdate = true;
  });
  for (const f of fairy) {
    if (f.flag) f.flag.rotation.x = Math.sin(t * 1.4 + f.flag.userData.ph) * 0.08;
    else { const k = night * (0.55 + 0.45 * Math.sin(t * 3 + f.ph)); f.light.material.color.copy(f.light.material.userData.base).multiplyScalar(0.25 + k * 1.6); }
  }
  if (cakeG.visible) {
    const s = lerp(cakeG.scale.x, cakeTarget, Math.min(1, dt * 4)); cakeG.scale.setScalar(Math.max(0.001, s)); cakeG.rotation.y = (1 - s) * 2;
    flames.forEach(f => { f.on = lerp(f.on, flamesOut ? 0 : 1, Math.min(1, dt * 8)); const fl = f.on * (0.85 + Math.sin(t * 22 + f.ph) * 0.1 + Math.sin(t * 13 + f.ph * 2) * 0.08); f.f.scale.set(fl, fl * 1.9, fl); f.glow.scale.setScalar(0.22 * fl + 0.0001); f.f.visible = f.on > 0.02; });
    cakeLight.intensity = flamesOut ? lerp(cakeLight.intensity, 0, dt * 6) : 2.5 + Math.sin(t * 17) * 0.4;
  }
  // day → night
  night = lerp(night, nightTarget, Math.min(1, dt * 0.9));
  if (night > 0.5 && !skyIsNight) { skyIsNight = true; drawSky(true); document.body.classList.add('night'); }
  hemi.intensity = lerp(1.15, 0.38, night); renderer.toneMappingExposure = lerp(1.05, 0.62, night); hemi.color.lerpColors(dayHemi, nightHemi, night);
  sun.intensity = lerp(2.3, 0.35, night); sun.color.lerpColors(daySun, nightSun, night);
  $('#bgNight').style.opacity = night.toFixed(3);
  // what can the player use right now?
  near = findNear();
  for (const s of contentSpots) {
    const d = spotDefs[s.id]; if (!d.markerSprite || !d.markerSprite.visible) continue;
    const big = near === s.id ? 0.25 : 0;
    d.markerSprite.position.y = d.markerBase + Math.sin(t * 2.4 + d.markerPh) * 0.08;
    d.markerSprite.scale.setScalar(0.46 + big + Math.sin(t * 4 + d.markerPh) * 0.06);
    d.markerSprite.material.opacity = stage === 'explore' ? 1 : 0;
  }
  updateConfetti(dt); updateFloaters(dt);
  renderer.render(scene, camera);
  // floating UI: speech bubbles + the interact prompt
  for (const c of chars) {
    if (!c.bubble.classList.contains('show')) continue;
    const [x, y] = toScreen(V(c.root.position.x, c.root.position.y + 2.05 + c.body.position.y, c.root.position.z));
    c.bubble.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  }
  if (near) {
    const d = spotDefs[near], m = near === 'cake' ? V(TBL.x, 1.5, TBL.z) : V(...d.marker);
    const [x, y] = toScreen(m.add(V(0, 0.45, 0)));
    ui.promptLabel.textContent = fill(contentById[near]?.action || ACTION[near] || 'Look');
    ui.prompt.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    ui.prompt.classList.remove('hidden');
  } else ui.prompt.classList.add('hidden');
  requestAnimationFrame(tick);
}
document.fonts?.ready.then(() => drawTV(0));
tick();
window.__room = { visit, finale, blow, chars, spotDefs, player, get stage() { return stage; }, get near() { return near; } };
