// Snakes & Ladders on the phone: a giant patchwork quilt spread out on a snowy roof. The snakes are knitted scarves, the ladders are candy canes,
// and you are the piece. The server throws the dice and says what happened; this file plays those moves one after the other.
import { THREE, batch, label, mat, SOLID, clamp, lerp } from '../stage.js?v=26';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { UP, DOWN, LAST, S, middle } from '../shared/ladders.js';
export const stage = true;
const H = S * 4, DICE = 1.25, HOME = [2.6, H + 2.3], PI = Math.PI;                    // H = half the board; HOME = where the dice lies
const PATCH = [['#f6e3c0', '#d9b67c'], ['#a9d0ea', '#5f9fca'], ['#f2b5a6', '#d47765'], ['#aed6a8', '#69a868'], ['#f7d680', '#dba22f']];
const YARN = [['#2f8a57', '#f4ecd8'], ['#7a4fa3', '#f2c14b'], ['#1f7f95', '#f59a3e'], ['#c23b4e', '#fbe3d3'], ['#3a5fb0', '#ffffff'], ['#d9702b', '#3d2f63']];

// the quilt: 64 patches with their own cloth, stitched together, a number in the corner of each
function quilt(px) {
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const g = cv.getContext('2d'), u = px / 8, k = u / 128;
  for (let q = 1; q <= LAST; q++) {
    const [mx, mz] = middle(q), x = (mx / S + 3.5) * u, y = (mz / S + 3.5) * u, [c, d] = q === LAST ? ['#f0a51e', '#c97a0c'] : PATCH[(q * 7 + Math.floor((q - 1) / 8) * 3) % 5], kind = (q * 5 + Math.floor(q / 9)) % 5;
    g.save(); g.beginPath(); g.rect(x, y, u, u); g.clip(); g.fillStyle = c; g.fillRect(x, y, u, u); g.translate(x, y); g.scale(k, k); g.fillStyle = g.strokeStyle = d; g.globalAlpha = 0.6; g.lineWidth = 5; g.lineCap = 'round';
    if (kind === 0) for (let i = 0; i < 25; i++) { g.beginPath(); g.arc(13 + (i % 5) * 26, 13 + Math.floor(i / 5) * 26, 4.5, 0, 7); g.fill(); }
    if (kind === 1) for (let i = -128; i < 128; i += 22) { g.beginPath(); g.moveTo(i, 128); g.lineTo(i + 128, 0); g.stroke(); }
    if (kind === 2) for (const [a, b] of [[34, 34], [94, 34], [64, 68], [34, 98], [94, 98]]) for (let r = 0; r < 3; r++) { const t = r * PI / 3; g.beginPath(); g.moveTo(a - Math.cos(t) * 13, b - Math.sin(t) * 13); g.lineTo(a + Math.cos(t) * 13, b + Math.sin(t) * 13); g.stroke(); }
    if (kind === 3) { g.globalAlpha = 0.3; for (let i = 0; i < 4; i++) { g.fillRect(i * 32 + 8, 0, 16, 128); g.fillRect(0, i * 32 + 8, 128, 16); } }
    if (kind === 4) for (const [a, b] of [[30, 34], [84, 26], [58, 72], [102, 84], [24, 104]]) { g.beginPath(); g.moveTo(a, b - 15); g.lineTo(a + 13, b + 11); g.lineTo(a - 13, b + 11); g.fill(); }
    g.globalAlpha = 1; g.setLineDash([9, 8]); g.lineWidth = 3.4; g.strokeStyle = '#ffffff'; g.strokeRect(10, 10, 108, 108); g.setLineDash([]);
    if (q === LAST) { g.fillStyle = '#fff7df'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 21 : 48; g.lineTo(64 + Math.cos(a) * r, 58 + Math.sin(a) * r); } g.fill(); }
    g.font = '600 38px Fredoka, sans-serif'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = c; g.strokeText(q, 15, 113); g.fillStyle = '#3a3258'; g.fillText(q, 15, 113); g.restore();
  }
  g.strokeStyle = 'rgba(90, 70, 60, .5)'; g.lineWidth = 2.5 * k; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * u, 0); g.lineTo(i * u, px); g.moveTo(0, i * u); g.lineTo(px, i * u); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// where a snake lies: a wavy line from its head to its tail
function wave(from, to) {
  const [ax, az] = middle(from), [bx, bz] = middle(to), len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len, turns = Math.max(1, Math.round(len / 3.4)), side = from % 2 ? 1 : -1;
  return { len, at: (k) => { const w = Math.sin(k * turns * 2 * PI) * 0.5 * side * Math.min(1, k * 6, (1 - k) * 6); return [ax + (bx - ax) * k + nx * w, az + (bz - az) * k + nz * w]; } };
}
function scarf(line, [a, b]) {                                                        // a knitted tube along that line, thin at the tail
  const M = Math.round(line.len * 7), R = 9, pos = [], col = [], idx = [], A = new THREE.Color(a), B = new THREE.Color(b);
  for (let i = 0; i <= M; i++) { const k = i / M, [x, z] = line.at(k), [x2, z2] = line.at(Math.min(1, k + 0.01)), [x1, z1] = line.at(Math.max(0, k - 0.01)), d = Math.hypot(x2 - x1, z2 - z1) || 1, nx = -(z2 - z1) / d, nz = (x2 - x1) / d, r = 0.235 * (k > 0.8 ? 1 - (k - 0.8) / 0.2 * 0.72 : 1) * (i % 2 ? 1 : 0.93), c = Math.floor(i / 4) % 2 ? B : A;
    for (let j = 0; j < R; j++) { const t = j / R * 2 * PI; pos.push(x + nx * Math.cos(t) * r, 0.2 + Math.sin(t) * r * 0.85, z + nz * Math.cos(t) * r); col.push(c.r, c.g, c.b); if (i < M) { const p = i * R + j, q = i * R + (j + 1) % R; idx.push(p, q, p + R, q, q + R, p + R); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export default (st, ctx) => {
  const { scene, fx, sfx, cam } = st, me = ctx.me(); let up = st.tall, FAR = up ? 20.8 : 22, AIM = up ? 1.7 : 2; st.walks = false;
  st.turn = (t) => { up = t; FAR = t ? 20.8 : 22; AIM = t ? 1.7 : 2; };
  scene.background = new THREE.Color('#1b2458'); scene.fog = new THREE.Fog('#1b2458', 34, 78); st.hemi.color.set('#cdd8ff'); st.hemi.groundColor.set('#6f78b8'); st.hemi.intensity = 0.95; st.sun.color.set('#ffe3b8'); st.sun.intensity = 2.1; st.shadow(11);
  Object.assign(cam, { dist: FAR, pitch: up ? 1.12 : 0.94, wide: 42, fov: 40, ease: 3.2 }); cam.look(0, 0, AIM, true); st.px = 0.04;
  st.pad([{ id: 'roll', icon: '🎲', label: 'Roll', key: ' ', key2: 'enter', big: true }], true); st.button('roll', { hidden: true });

  // ───────── the roof, the quilt and the town below ─────────
  const tex = quilt(st.lite ? 1536 : 2048), top = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, H * 2).rotateX(-PI / 2), mat({ map: tex, roughness: 0.95 })); top.receiveShadow = true; top.position.y = 0.012; scene.add(top);
  { const b = batch(), SNOW = '#9db1e4', BRICK = '#7d3f3a';
    b.rbox(H * 2 + 0.7, 0.34, H * 2 + 0.7, 0.16, '#a92f3b', 0, -0.17, 0); b.box(24, 1, 27, SNOW, 0, -0.84, 1.2);
    for (const [x, z, w, d] of [[0, -11.9, 24, 0.7], [0, 14.4, 24, 0.7], [-11.7, 1.2, 0.7, 26], [11.7, 1.2, 0.7, 26]]) { b.box(w, 1.1, d, BRICK, x, -0.2, z); b.rbox(w + 0.2, 0.26, d + 0.24, 0.1, '#ffffff', x, 0.46, z); }
    for (const [x, z] of [[-9.2, -9.8], [8.6, -10]]) { b.box(1.7, 3.4, 1.5, BRICK, x, 1.1, z); b.box(2, 0.3, 1.8, '#6f3a35', x, 2.9, z); b.rbox(2.1, 0.25, 1.9, 0.1, '#ffffff', x, 3.12, z); }
    // the door mat you start from
    b.rbox(5.2, 0.12, 1.6, 0.06, '#1f5f41', -2.75, -0.28, H + 1.45); b.rbox(4.9, 0.13, 1.3, 0.05, '#2f8a5b', -2.75, -0.27, H + 1.45);
    // the front of the roof: a snowman, a few presents and heaps of snow
    b.at(-4.4, -0.34, H + 6.2, 0.35, () => { b.sph(1.05, '#dfe8fb', 0, 0.8, 0); b.sph(0.74, '#dfe8fb', 0, 2.1, 0); b.sph(0.52, '#dfe8fb', 0, 3.1, 0); b.cyl(0.55, 0.55, 0.08, '#2b2745', 0, 3.5, 0); b.cyl(0.36, 0.38, 0.6, '#2b2745', 0, 3.8, 0); b.cyl(0.39, 0.39, 0.14, '#d3322f', 0, 3.62, 0); b.cone(0.1, 0.5, '#f0822c', 0, 3.1, 0.68, { rx: PI / 2, seg: 8 }); for (const e of [-1, 1]) { b.sph(0.07, '#201a33', e * 0.18, 3.25, 0.46, { seg: 8 }); b.rod([e * 0.7, 2.2, 0], [e * 1.6, 2.8, 0.2], 0.05, '#5b4336'); } b.tor(0.5, 0.13, '#d3322f', 0, 2.68, 0, { rx: PI / 2 }); for (const y of [1.9, 2.25]) b.sph(0.07, '#201a33', 0, y, 0.72, { seg: 8 }); });
    [[4.3, 5.9, 1.7, 1.3, '#d3322f', '#ffe9c4', 0.3], [2.6, 6.9, 1.2, 1, '#2f8a5b', '#f7d680', -0.4], [4.5, 7.9, 1.1, 0.8, '#5a6fd0', '#ffffff', 0.8], [4.35, 6, 0.95, 0.75, '#f0a51e', '#d3322f', 0.9, 1.3]].forEach(([x, z, w, h, c, r, a, y = 0]) => b.at(x, y - 0.34, H + z, a, () => { b.rbox(w, h, w, 0.07, c, 0, h / 2, 0); b.box(0.2, h + 0.03, w + 0.03, r, 0, h / 2, 0); b.box(w + 0.03, h + 0.03, 0.2, r, 0, h / 2, 0); for (const e of [-1, 1]) b.tor(0.15, 0.05, r, e * 0.15, h + 0.12, 0, { rz: e * 0.6 }); }));
    [[-8.8, 3, 1.6], [9.2, -2, 1.8], [8.9, 7.5, 1.5], [-9.4, 9, 1.9], [7.2, 12.2, 1.2], [-7.4, 12.4, 1.2]].forEach(([x, z, r]) => b.sph(r, '#b3c4ee', x, -0.6, z, { s: [1.2, 0.5, 1], seg: 18 }));
    // fairy lights on four poles round the board
    const P = [[-H - 1.5, -H - 1.5], [H + 1.5, -H - 1.5], [H + 1.5, H + 1], [-H - 1.5, H + 1]], C = ['#ffd76a', '#ff8a70', '#8fe0a8', '#9cc9ff'];
    P.forEach(([x, z], i) => { b.cyl(0.07, 0.09, 4.2, '#5b4336', x, 1.7, z, { seg: 8 }); b.sph(0.13, '#e0aa45', x, 3.85, z, { seg: 10 }); const [x2, z2] = P[(i + 1) % 4]; if (i === 2) return; let old = null; for (let k = 0; k <= 14; k++) { const t = k / 14, p = [x + (x2 - x) * t, 3.75 - Math.sin(t * PI) * 1.1, z + (z2 - z) * t]; if (old) b.rod(old, p, 0.018, '#3a3150', { seg: 4 }); old = p; if (k % 14) b.sph(0.13, C[k % 4], p[0], p[1] - 0.14, p[2], { m: 'glow', seg: 8 }); } });
    // the tree that waits at square 64
    const [hx, hz] = middle(LAST); b.at(hx - 1.9, -0.3, hz - 1.6, 0, () => { b.cyl(0.16, 0.2, 0.7, '#6b4a35', 0, 0.3, 0, { seg: 8 }); [[1.25, 1.5, 1.2], [1, 1.35, 2.1], [0.7, 1.2, 2.95]].forEach(([r, h, y]) => { b.cone(r, h, '#2f7d55', 0, y, 0, { seg: 12 }); }); for (let i = 0; i < 12; i++) { const a = i * 2.4, y = 0.85 + i * 0.2, r = 1.12 - i * 0.075; b.sph(0.1, C[i % 4], Math.cos(a) * r, y, Math.sin(a) * r, { m: 'glow', seg: 8 }); } b.sph(0.24, '#ffe08a', 0, 3.7, 0, { m: 'glow', seg: 8 }); });
    // little houses far below
    const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, WALL = ['#5d4a6b', '#6d4b55', '#4d5480', '#70574f'];
    b.box(130, 0.5, 130, '#9fb0dc', 0, -11.5, -20); for (let i = 0; i < (st.lite ? 62 : 90); i++) { const x = (rnd(i, 1) - 0.5) * 84, z = 20 - rnd(i, 2) * 80; if (Math.abs(x) < 14 && z > -16) continue; const w = 2.6 + rnd(i, 3) * 1.6, h = 2 + rnd(i, 4) * 2.6; b.at(x, -11.2, z, rnd(i, 5) * 0.8 - 0.4, () => { b.box(w, h, w, WALL[i % 4], 0, h / 2, 0); b.cone(w * 0.86, 1.7, '#eef3ff', 0, h + 0.8, 0, { seg: 4, ry: PI / 4 }); for (let k = 0; k < 3; k++) b.box(0.5, 0.6, 0.06, rnd(i, 6 + k) < 0.75 ? '#ffcf70' : '#3a3556', (k - 1) * w * 0.29, h * 0.55, w / 2 + 0.03, { m: rnd(i, 6 + k) < 0.75 ? 'glow' : 'solid' }); }); if (i % 3 === 0) b.cone(0.9, 2.6, '#3b6a68', x + 2.9, -9.9, z + 1, { seg: 7 }); }
    b.done(scene); }
  { const s = label('START', { color: '#ffffff', back: '', size: 1 }); s.removeFromParent(); const m = new THREE.Mesh(new THREE.PlaneGeometry(s.scale.x * 0.62, 0.62).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: s.material.map, transparent: true })); m.position.set(-2.75, -0.19, H + 1.98); s.material.dispose(); scene.add(m); }

  // ───────── ladders and snakes ─────────
  { const b = batch(); for (const f in UP) { const [ax, az] = middle(+f), [bx, bz] = middle(UP[f]), len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len * 0.3, nz = (bx - ax) / len * 0.3, n = Math.round(len / 0.36), at = (k, s) => [ax + (bx - ax) * k + nx * s, 0.16 + Math.sin(k * PI) * 0.34, az + (bz - az) * k + nz * s];
      for (const s of [-1, 1]) { for (let i = 0; i < n; i++) b.rod(at(i / n, s), at((i + 1) / n, s), 0.085, i % 2 ? '#ffffff' : '#d3322f', { seg: 7 }); for (const k of [0, 1]) b.sph(0.1, '#d3322f', ...at(k, s), { seg: 8 }); }
      const m = Math.round(len / 0.52); for (let i = 1; i < m; i++) b.rod(at(i / m, -1), at(i / m, 1), 0.055, '#f0b84a', { seg: 6 }); } b.done(scene); }
  const snakes = Object.keys(DOWN).map((f, i) => ({ from: +f, line: wave(+f, DOWN[f]), yarn: YARN[i % YARN.length] })), body = new THREE.Mesh(mergeGeometries(snakes.map(s => scarf(s.line, s.yarn))), SOLID); body.castShadow = body.receiveShadow = true; scene.add(body);
  for (const s of snakes) { const [x, z] = s.line.at(0), [x2, z2] = s.line.at(0.05), g = new THREE.Group(), b = batch(), [c, d] = s.yarn; b.sph(0.36, c, 0, 0.2, 0.05, { s: [1, 0.72, 1.2] }); b.sph(0.3, c, 0, 0.16, 0.3, { s: [1, 0.6, 0.9] }); for (const e of [-1, 1]) { b.sph(0.12, '#ffffff', e * 0.17, 0.4, 0.2, { seg: 10 }); b.sph(0.065, '#201a33', e * 0.18, 0.44, 0.29, { seg: 8 }); b.sph(0.028, '#ffffff', e * 0.16, 0.48, 0.34, { seg: 6 }); } b.box(0.07, 0.02, 0.36, '#e8394a', 0, 0.12, 0.66); for (const e of [-1, 1]) b.box(0.05, 0.02, 0.16, '#e8394a', e * 0.05, 0.12, 0.88, { ry: e * 0.5 }); b.sph(0.27, d, 0, 0.42, -0.1, { s: [1, 0.7, 1] }); b.sph(0.11, '#ffffff', 0, 0.68, -0.12, { seg: 8 }); b.done(g); s.yaw = Math.atan2(x - x2, z - z2); g.position.set(x, 0.12, z); g.rotation.y = s.yaw; scene.add(g); s.head = g; s.bite = 0; }

  // ───────── the dice ─────────
  const die = new THREE.Group(); { const b = batch(), h = DICE / 2, d = 0.27; b.rbox(DICE, DICE, DICE, 0.17, '#fffaf0', 0, 0, 0); const FACES = [[1, 0, 0], [6, PI, 0], [2, PI / 2, 0], [5, -PI / 2, 0], [3, 0, -PI / 2], [4, 0, PI / 2]], PIP = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] }, q = new THREE.Quaternion(), v = new THREE.Vector3();
    for (const [n, rx, rz] of FACES) for (const [a, c] of PIP[n]) { q.setFromEuler(new THREE.Euler(rx, 0, rz)); v.set(a * d, h, c * d).applyQuaternion(q); b.sph(n === 1 ? 0.18 : 0.125, n === 1 ? '#d3322f' : '#2b2745', v.x, v.y, v.z, { seg: 10, s: rx === 0 && rz === 0 || n === 6 ? [1, 0.22, 1] : rx ? [1, 1, 0.22] : [0.22, 1, 1] }); } b.done(die); }
  scene.add(die); const FLOOR = -0.34 + DICE / 2, face = { 1: [0, 0], 6: [PI, 0], 2: [-PI / 2, 0], 5: [PI / 2, 0], 3: [0, PI / 2], 4: [0, -PI / 2] }, qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qE = new THREE.Euler();
  const upright = (n, turn) => qB.setFromEuler(qE.set(0, turn, 0)).multiply(qA.setFromEuler(qE.set(face[n][0], 0, face[n][1]))).clone();
  die.position.set(HOME[0], FLOOR, HOME[1]); die.quaternion.copy(upright(6, 0.4)); let shaking = false;

  // ───────── the people ─────────
  const people = st.crew({ scale: 0.92 }), spot = (q, i) => { if (!q) return [-4.55 + i * 1.2, H + 1.3]; const [x, z] = middle(q), a = people.length < 2 ? 0 : 0.35; return [x + (i % 2 ? a : -a), z + (i < 2 ? -a : a) - 0.12]; };
  let v = null, heard = -1, queue = [], job = null, focus = null, turn = -1, asked = 0, until = 0;
  const floorY = (q) => (q ? 0.02 : -0.2), stand = (A, q) => { A.tagUp = !q && A.i % 2 ? 3.5 : 2; const [x, z] = spot(q, A.i); A.place(x, floorY(q), z, q ? 0 : PI); A.goal = q ? 0.2 : PI; };
  // a move is a little film: each "yield" waits for the next picture and gets the time that has passed
  function* go(A, x, z, y, dur, hop) { const X = A.x, Y = A.y, Z = A.z; if (Math.hypot(x - X, z - Z) > 0.05) A.goal = Math.atan2(x - X, z - Z); let k = 0; while (k < 1) { k = Math.min(1, k + (yield) / dur); A.x = lerp(X, x, k); A.z = lerp(Z, z, k); A.ground = lerp(Y, y, k); A.y = A.ground + Math.sin(k * PI) * hop; A.air = hop > 0 && k < 0.92; A.vy = 0.5 - k; } A.air = false; }
  function* pause(s) { while (s > 0) s -= yield; }
  function* throwDice(n) {
    const X = die.position.x, Y = Math.max(die.position.y, 2.2), Z = die.position.z, x = HOME[0] + (Math.random() - 0.5) * 1.6, z = HOME[1] + (Math.random() - 0.5) * 0.6, end = upright(n, (Math.random() - 0.5) * 0.9), from = die.quaternion.clone(), spin = new THREE.Quaternion(), ax = new THREE.Vector3(1, 0.4, -0.7).normalize(); let k = 0, old = 0;
    while (k < 1) { k = Math.min(1, k + (yield) / 0.85); const b = Math.abs(Math.cos(k * PI * 2.5)) * Math.pow(1 - k, 1.3); die.position.set(lerp(X, x, k), FLOOR + b * (Y - FLOOR) + (1 - k) * 0.05, lerp(Z, z, k)); spin.setFromAxisAngle(ax, (1 - k) * (1 - k) * 15); die.quaternion.copy(end).premultiply(spin); if (k < 0.12) die.quaternion.slerp(from, 1 - k / 0.12); const hit = Math.floor(k * 2.5 + 0.5); if (hit !== old) { old = hit; sfx.noise(0.07, 1300 - hit * 200, 0.2 - hit * 0.045, 1.2, 500); } }
    sfx.tick();
  }
  function* step(e) {
    const A = people[e.p]; if (e.k === 'quit') { fx.burst(A.x, A.y + 0.8, A.z, { n: 18 }); A.show(false); return; } shaking = false; focus = null; const you = e.p === me, who = ctx.name(e.p);
    st.top(`${who} rolled…`); yield* throwDice(e.x); st.top(`${who} rolled ${e.x}`); A.tagUp = 2; fx.word(die.position.x, 1.6, die.position.z, String(e.x), '#ffe08a'); yield* pause(0.28); focus = A;
    if (e.go === 'stay') { sfx.bad(); st.say(you ? 'Too many!' : '', you ? `You need ${LAST - e.from} or less` : '', 1500); yield* go(A, A.x, A.z, A.y, 0.3, 0.35); yield* pause(0.5); A.goal = 0; return; }
    for (let q = e.from + 1; q <= e.on; q++) { const [x, z] = spot(q, e.p); yield* go(A, x, z, floorY(q), 0.25, 0.46); sfx.sweep(330 + (q - e.from) * 55, 480 + (q - e.from) * 70, 0.09, 'triangle', 0.06); fx.burst(A.x, A.y + 0.04, A.z, { n: 4, speed: 1.3, up: 0.9, size: 0.6, max: 0.35 }); A.squash = 0.13; }
    if (e.go === 'up') {
      const [ax, az] = middle(e.on), [bx, bz] = middle(e.to), len = Math.hypot(bx - ax, bz - az); yield* pause(0.16); fx.word(clamp(A.x, -3.4, 3.4), 2.1, A.z, `Up to ${e.to}!`, '#a7f0b8'); sfx.notes([523, 587, 659, 784, 880, 1047], 0.09, 'triangle', 0.07, 0.25); yield* go(A, ax, az, 0.2, 0.16, 0); A.goal = Math.atan2(bx - ax, bz - az);
      let k = 0, n = 0; const T = clamp(len / 6, 0.7, 1.4); while (k < 1) { const dt = yield; k = Math.min(1, k + dt / T); A.x = lerp(ax, bx, k); A.z = lerp(az, bz, k); A.ground = 0.24 + Math.sin(k * PI) * 0.34; const r = Math.abs(Math.sin(k * len * 2.4)); A.y = A.ground + r * 0.14; A.v = 5; if (Math.floor(k * 9) > n) { n++; fx.burst(A.x, A.y + 0.1, A.z, { n: 3, color: ['#ffe08a', '#ffffff'], speed: 1.2, up: 1.6, size: 0.7 }); } } A.v = 0;
    }
    if (e.go === 'down') {
      const s = snakes.find(o => o.from === e.on); s.bite = 1; sfx.hit(); st.cam.shake = Math.max(st.cam.shake, 0.35); A.stun = 0.3; fx.word(clamp(A.x, -3.4, 3.4), 2.1, A.z, `Down to ${e.to}`, '#ffc0a8'); yield* pause(0.4); sfx.sweep(980, 190, Math.min(1.3, s.line.len / 7), 'sine', 0.075); A.slide = true; A.tagK = 1;
      let k = 0; const T = clamp(s.line.len / 7, 0.8, 1.4); while (k < 1) { const dt = yield; k = Math.min(1, k + dt / T); const e2 = k * k * (3 - 2 * k), [x, z] = s.line.at(e2), [x2, z2] = s.line.at(Math.min(1, e2 + 0.02)); if (k < 0.98) A.goal = Math.atan2(x2 - x, z2 - z); A.x = x; A.z = z; A.ground = 0.3; A.y = 0.42 - e2 * 0.15; if (Math.random() < 0.5) fx.one({ x: A.x, y: 0.5, z: A.z, vx: (Math.random() - 0.5) * 2, vz: (Math.random() - 0.5) * 2, vy: 1.4, color: s.yarn[Math.random() < 0.5 ? 0 : 1], size: 0.6, max: 0.5 }); } A.slide = false; A.squash = 0.2; sfx.land();
    }
    const [x, z] = spot(e.to, e.p); yield* go(A, x, z, floorY(e.to), 0.18, 0.12); if (e.to === LAST) { fx.burst(A.x, 1, A.z, { n: 40, color: ['#ffe08a', '#ff8a70', '#8fe0a8', '#9cc9ff'], speed: 4, up: 6, max: 1.2 }); yield* pause(0.35); return; }
    A.goal = 0; if (e.x === 6 && v.turn === e.p && !v.over) st.say(you ? 'A six!' : '', you ? 'Roll again' : '', 1100); yield* pause(0.35);
  }
  const mayRoll = () => !!v && me >= 0 && v.turn === me && !v.over && !job && !queue.length && !asked;
  function roll() { if (!mayRoll()) return; asked = st.t; shaking = true; sfx.throw(); ctx.act({ k: 'roll' }); }
  function take(g) { for (const e of g.log) if (e.n > heard) { queue.push(e); asked = 0; } heard = g.n; v = g; }

  st.point = { down() { if (!mayRoll()) return false; roll(); return false; } };
  return {
    update(g, pub) {
      const first = !v; if (first) { heard = g.n; v = g; people.forEach((A, i) => { stand(A, g.at[i]); if (g.out[i]) A.show(false); }); st.say('Snakes & Ladders', people.length > 1 ? `${ctx.name(g.turn)} ${g.turn === me ? 'start' : 'starts'}` : '', 1700); } else take(g);
      until = pub.ms ? pub.now + pub.ms : 0; st.crewLine((i) => (g.out[i] ? null : { note: g.at[i], on: i === g.turn && !g.over }));
    },
    over(g) { take(g); return () => !job && !queue.length; },
    party(won) { focus = people[won[0]] || null; if (focus) focus.goal = 0.15; }, wants: () => !!v && v.turn === me && !v.over, refused() { asked = 0; shaking = false; return false; },
    frame(dt, t) {
      if (!v) return; const hurry = queue.length > 1 ? 2 : 1;
      if (!job && queue.length) { job = step(queue.shift()); job.next(); } if (job && job.next(dt * hurry).done) { job = null; if (!queue.length) { focus = null; people.forEach((A, i) => { if (!v.out[i]) { const [x, z] = spot(v.at[i], i); if (Math.hypot(A.x - x, A.z - z) > 0.4) stand(A, v.at[i]); } else if (!A.hidden) A.show(false); }); } }
      const can = mayRoll(); st.button('roll', { hidden: !can, glow: can }); if (st.input.hit('roll')) roll(); if (asked && t - asked > 4) { asked = 0; shaking = false; }
      if (!job && !queue.length && !st.ended) { if (turn !== v.turn) { turn = v.turn; if (v.turn === me && people.length > 1) { st.say('Your turn!', '', 1000); sfx.bell(); } } const left = until - ctx.now(); st.top(v.turn === me ? 'Your turn. Tap to roll!' : `Waiting for ${ctx.name(v.turn)}`, left > 0 && left < 15000 ? until : 0, 5); }
      if (shaking) { die.position.set(HOME[0] + Math.sin(t * 31) * 0.12, 2.1 + Math.sin(t * 23) * 0.16, HOME[1] + Math.cos(t * 27) * 0.12); die.rotation.set(t * 9, t * 7, t * 5); } else if (can && !st.reduced) die.position.y = FLOOR + Math.abs(Math.sin(t * 3.2)) * 0.22;
      for (const s of snakes) { s.bite = Math.max(0, s.bite - dt * 1.6); s.head.rotation.y = s.yaw + Math.sin(t * 1.4 + s.from) * 0.24; s.head.scale.setScalar(1 + Math.sin(s.bite * PI) * 0.45); s.head.position.y = 0.12 + Math.sin(s.bite * PI) * 0.35; }
      if (Math.random() < dt * (st.lite ? 5 : 9)) fx.one({ x: (Math.random() - 0.5) * 24, y: 7 + Math.random() * 3, z: (Math.random() - 0.5) * 24, vx: 0.4, vz: 0.2, vy: -1.3, g: 0, size: 0.55, max: 6.5 });
      const near = focus && !st.reduced; { const k = Math.min(1, dt * 2.6); cam.dist = lerp(cam.dist, st.ended && focus ? 9 : near ? FAR * 0.66 : FAR, k); cam.pitch = lerp(cam.pitch, st.ended && focus ? 0.6 : near ? 0.86 : up ? 1.12 : 0.94, k); } if (focus && (near || st.ended)) cam.look(focus.x * (st.ended ? 1 : 0.75), 0.5, focus.z * (st.ended ? 1 : 0.8)); else cam.look(0, 0, AIM);
    },
  };
};
