// The bonfire camp in the snow, in front of the fountain plaza: a big fire, and round it one small corner for everybody in the house.
// A corner has a log bench for two and a sign with your name. With coins from the games you make it your own: a rug, fairy lights,
// a little tree, each in four colours. Everything is melted into a few big meshes, which are made again when somebody changes something.
import * as THREE from 'three';
import { batch, GLOW } from './kit3d.js?v=26';
import { SHOP } from './shared/shop.js?v=26';

const S2 = Math.SQRT1_2, FX = -1, FZ = 16;                                 // counted from the fountain: u = to the right on the screen, v = towards you
const at = (u, v) => [FX + (u + v) * S2, FZ + (v - u) * S2];
export const CAMP = { x: at(-1.5, 12)[0], z: at(-1.5, 12)[1], r: 6.3 };
const RING = 5.35, LOOKS = Object.fromEntries(SHOP.filter(i => i.kind === 'corner').map(i => [i.id, i.looks.map(l => l[1])]));
// seats 0 and 1 are on both sides of the entrance, the next ones further round. So with a few people the camp is already a half circle
const plotAngle = (slot) => (15 + 19 * (slot >> 1)) * (slot % 2 ? -1 : 1) * Math.PI / 180;
const dark = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString(), light = (c, k) => '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), k).getHexString();
const BULBS = { 1: ['#ffd27a'], 2: ['#ff6a5a', '#ffd35c', '#7ddf9a', '#7fc8ff', '#ff9ac8'], 3: ['#9fe0ff', '#dff4ff'], 4: ['#ff9ac8', '#ffd0e2'] };

export const inCampLand = (x, z) => { const u = (x - FX - z + FZ) * S2, v = (x - FX + z - FZ) * S2; return Math.abs(u + 1.5) < 8.6 && v > 5.2 && v < 27; };   // no trees here: they would stand in the picture
export const onCamp = (x, z) => Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.r + 0.2;

export function buildCamp({ scene, V, MAT, MOUND, canvasTex, floorCircle, obC, snowMats, lite, glowTex }) {
  const { x: X, z: Z } = CAMP, root = new THREE.Group(); scene.add(root);
  floorCircle(0, X, Z, CAMP.r, 0); const [gx, gz] = at(-1.5, 5.9); floorCircle(0, gx, gz, 1.05, 0); obC(0, X, Z, 1.08);

  // ── trodden snow, with a warm light on it at night
  const flat = (w, h, m, x, y, z, order) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.renderOrder = order; root.add(o); return o; };
  const trod = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, map: canvasTex(512, 512, (g, W) => {
    let s = 41; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, c = W / 2, px = W / (2 * (CAMP.r + 1.4));
    g.filter = 'blur(9px)'; g.fillStyle = '#d3dee9'; g.beginPath(); g.arc(c, c, CAMP.r * px, 0, 7); g.fill(); g.filter = 'blur(4px)';
    for (let i = 0; i < 240; i++) { const a = r() * 7, d = Math.sqrt(r()) * CAMP.r * px * 0.96; g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.55)' : 'rgba(170,188,208,.4)'; g.beginPath(); g.ellipse(c + Math.cos(a) * d, c + Math.sin(a) * d, 4 + r() * 9, 3 + r() * 5, r() * 3, 0, 7); g.fill(); }
    const gr = g.createRadialGradient(c, c, 0, c, c, 2.1 * px); gr.addColorStop(0, 'rgba(70,58,52,.95)'); gr.addColorStop(0.55, 'rgba(112,98,88,.7)'); gr.addColorStop(1, 'rgba(150,150,150,0)'); g.filter = 'none'; g.fillStyle = gr; g.fillRect(0, 0, W, W);
  }) });
  const D = 2 * (CAMP.r + 1.4), ground = flat(D, D, trod, X, 0.004, Z, -0.55); ground.receiveShadow = true; snowMats.push(trod);
  const glowM2 = new THREE.MeshBasicMaterial({ map: glowTex, color: '#ff7d1c', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), warm = flat(13, 13, glowM2, X, 0.012, Z, -0.4);

  // ── the bonfire: a ring of stones, logs leaning on each other, flames
  { const b = batch(); let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2, k = 0.17 + r() * 0.05; b.sph(k * 1.12, ['#8f8a84', '#7d7973', '#a19b92'][i % 3], X + Math.cos(a) * 1.0, k * 0.58, Z + Math.sin(a) * 1.0, { s: [1.15, 0.85, 1], ry: r() * 6, seg: 9 }); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.2, c = Math.cos(a), d = Math.sin(a); b.rod([X + c * 0.68, 0.05, Z + d * 0.68], [X - c * 0.05, 1.22 + (i % 3) * 0.07, Z - d * 0.05], 0.098, i % 2 ? '#5a3b28' : '#6b4630', { seg: 9, r2: 0.075 }); }
    b.cyl(0.5, 0.56, 0.07, '#ff6a1f', X, 0.05, Z, { m: 'glow', seg: 18 });
    // firewood, stacked at the open side
    const [wx, wz] = at(-7.4, 15.4); b.at(wx, 0, wz, Math.PI / 4 + 0.25, () => { for (const [i, n] of [[0, 4], [1, 3], [2, 2]]) for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * 0.27, y = 0.13 + i * 0.225; b.cyl(0.125, 0.125, 1.0, i + k & 1 ? '#7a5236' : '#6b4630', x, y, 0, { rx: Math.PI / 2, seg: 11 }); b.cyl(0.1, 0.1, 0.012, '#dcb488', x, y, 0.503, { rx: Math.PI / 2, seg: 11 }); } b.rbox(0.62, 0.08, 1.02, 0.035, '#f6fafd', 0, 0.75, 0, { only: 'snow' }); }); obC(0, wx, wz, 0.62);
    b.done(root); }
  { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), list = [];                                     // a bank of snow round the back, open where you come in
    for (let d = -112; d <= 112; d += 11) { if (Math.abs(d) < 17) continue; const a = d * Math.PI / 180, dir = -3 * Math.PI / 4 + a, R = CAMP.r + 0.75 + (Math.abs(d * 7) % 5) * 0.05; list.push([X + Math.cos(dir) * R, Z + Math.sin(dir) * R, 0.95 + (Math.abs(d * 13) % 7) * 0.05, 0.55 + (Math.abs(d * 3) % 4) * 0.06, -dir + Math.PI / 2]); }
    const o = new THREE.InstancedMesh(MOUND, MAT.heap, list.length); list.forEach(([x, z, w, h, yaw], i) => o.setMatrixAt(i, m4.compose(V(x, -0.02, z), q.setFromAxisAngle(V(0, 1, 0), yaw), V(w, h, 0.62)))); o.receiveShadow = true; root.add(o); }
  const flames = [], geo = new THREE.LatheGeometry(new THREE.SplineCurve([[0.35, 0], [0.86, 0.1], [1, 0.24], [0.84, 0.45], [0.5, 0.68], [0.2, 0.88], [0.001, 1]].map(q => new THREE.Vector2(...q))).getPoints(16), 14);
  [[0, 0, 0.48, 1.75, '#ff6a1c'], [-0.3, 0.12, 0.3, 1.15, '#ff7a26'], [0.31, 0.1, 0.28, 1.05, '#ff7a26'], [0.02, 0.24, 0.31, 1.2, '#ffa234'], [-0.15, 0.32, 0.19, 0.76, '#ffc452'], [0.13, 0.36, 0.18, 0.66, '#ffe28e']].forEach(([dx, dz, r, h, color], i) => {
    const f = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: i < 3 ? 0.88 : 0.94, depthWrite: false, toneMapped: false }));
    f.renderOrder = 3 + i * 0.1; root.add(f); flames.push({ f, x: X + (dx + dz) * S2, z: Z + (dz - dx) * S2, r, h, ph: i * 1.9 }); });
  const lamp = lite ? null : new THREE.PointLight(0xff9440, 0, 13, 1.5); if (lamp) { lamp.position.set(X, 1.5, Z); root.add(lamp); }

  // ── the ten corners. +z of a corner looks at the fire
  const plots = Array.from({ length: 10 }, (_, slot) => {
    const dir = -3 * Math.PI / 4 + plotAngle(slot), dx = Math.cos(dir), dz = Math.sin(dir), px = X + dx * RING, pz = Z + dz * RING, yaw = Math.atan2(-dx, -dz), c = Math.cos(yaw), s = Math.sin(yaw), w = (lx, lz) => [px + lx * c + lz * s, pz - lx * s + lz * c];
    const seats = [-0.29, 0.29].map(lx => ({ seat: w(lx, -0.36), app: w(lx * 1.1, 0.52), y: 0.47 - 0.275, yaw, L: 0 }));
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 1.5).translate(0, 0.6, -0.1), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(px, 0, pz); hit.rotation.y = yaw; hit.visible = false; hit.userData.ghost = true; root.add(hit); for (const q of seats) obC(0, q.seat[0], q.seat[1], 0.17);
    return { slot, px, pz, yaw, w, seats, hit, mid: w(0, -0.1), on: false };
  });

  const signs = document.createElement('canvas'); signs.width = 384; signs.height = 960; const signTex = new THREE.CanvasTexture(signs); signTex.colorSpace = THREE.SRGBColorSpace; signTex.anisotropy = 4;
  const signM = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.8, emissive: '#ffffff', emissiveMap: signTex, emissiveIntensity: 0 }), haloM = new THREE.MeshBasicMaterial({ map: glowTex, vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  let built = null;
  function clear() { if (!built) return; root.remove(built); built.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); built = null; }
  // members: [{ slot, name, color, has }]
  function set(members) {
    clear(); built = new THREE.Group(); const b = batch(), g = signs.getContext('2d'), halos = []; g.clearRect(0, 0, 384, 960); for (const p of plots) p.on = p.hit.visible = false;
    const halo = (p, x, y, z, r, color) => { const [wx, wz] = p.w(x, z); halos.push([wx, y, wz, r, color]); }, signAt = [];
    for (const m of members) {
      const p = plots[m.slot], has = m.has || {}; if (!p) continue; p.on = p.hit.visible = true;
      b.at(p.px, 0, p.pz, p.yaw, () => {
        // planks on the snow, half a log to sit on
        for (let i = 0; i < 6; i++) b.box(1.46, 0.03, 0.2, i % 2 ? '#a5764e' : '#96683f', 0, 0.014, -0.72 + i * 0.212); b.box(1.5, 0.026, 0.05, '#7b5232', 0, 0.012, 0.44);
        b.cyl(0.17, 0.17, 1.2, '#7a5236', 0, 0.33, -0.36, { rz: Math.PI / 2, seg: 14, s: [0.7, 1, 1] }); b.rbox(1.2, 0.06, 0.36, 0.025, '#d9ab74', 0, 0.445, -0.36); for (const x of [-0.42, 0.42]) b.cyl(0.1, 0.12, 0.26, '#5f3f2a', x, 0.13, -0.36, { seg: 10 });
        if (has.rug) { const c = LOOKS.rug[has.rug - 1] || LOOKS.rug[0], cream = '#fff1d8'; [[0.66, dark(c, 0.7)], [0.61, cream], [0.56, c], [0.42, cream], [0.37, c], [0.2, cream], [0.14, dark(c, 0.8)]].forEach(([r, k], i) => b.cyl(r, r, 0.012, k, 0, 0.034 + i * 0.004, 0.32, { seg: 32, s: [1.08, 1, 0.68] })); }
        if (has.tree) tree(b, p, has.tree, halo);
        if (has.lights) {
          const col = BULBS[has.lights] || BULBS[1], H = 1.86, N = 9, sag = (k) => H - 0.04 - Math.sin(k * Math.PI) * 0.3; for (const x of [-0.78, 0.78]) { b.rod([x, 0, -0.78], [x, H + 0.05, -0.78], 0.032, '#6b4630', { seg: 8 }); b.sph(0.055, '#e0aa45', x, H + 0.08, -0.78, { seg: 10 }); b.sph(0.05, '#f6fafd', x, H + 0.12, -0.78, { seg: 8, s: [1.1, 0.5, 1.1] }); }
          for (let i = 0; i < N * 2; i++) { const a = i / (N * 2), c = (i + 1) / (N * 2); b.rod([-0.78 + a * 1.56, sag(a), -0.78], [-0.78 + c * 1.56, sag(c), -0.78], 0.009, '#2f4a3a', { seg: 5 }); }
          for (let i = 0; i < N; i++) { const k = (i + 0.5) / N, x = -0.78 + k * 1.56, y = sag(k) - 0.075, q = col[i % col.length]; b.sph(0.045, q, x, y, -0.78, { m: 'glow', seg: 9, s: [1, 1.25, 1] }); halo(p, x, y, -0.78, 0.2, q); }
        }
      });
      // the name sign: a little board on a stick that looks at the camera
      const row = m.slot * 96, [sx, sz] = p.w(p.slot % 2 ? -0.93 : 0.93, 0.18), col = m.color || '#c33a31', ink = new THREE.Color(col).getHSL({}).l > 0.62 ? '#2b2230' : '#fffaf0';
      b.rod([sx, 0, sz], [sx, 0.62, sz], 0.026, '#6b4630', { seg: 7 }); b.at(sx, 0.74, sz, Math.PI / 4, () => { b.rbox(1.06, 0.31, 0.05, 0.022, dark(col, 0.72), 0, 0, 0); b.rbox(1.0, 0.05, 0.08, 0.022, '#f6fafd', 0, 0.17, 0); });
      g.fillStyle = col; g.fillRect(0, row, 384, 96); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 5; g.strokeRect(8, row + 8, 368, 80); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = 66; do g.font = `600 ${f}px Fredoka, sans-serif`; while (g.measureText(m.name).width > 340 && (f -= 3) > 30); g.fillText(m.name, 192, row + 51, 350);
      signAt.push([sx, 0.735, sz, m.slot]);
    }
    b.done(built, { cast: !lite });
    // all the signs are one mesh with one picture, and so are the soft lights round the bulbs
    const quads = (list, size, uv, colour) => { const n = list.length, pos = new Float32Array(n * 12), nor = new Float32Array(n * 12), u = new Float32Array(n * 8), col = colour ? new Float32Array(n * 12) : null, idx = [], c = new THREE.Color();
      list.forEach((q, i) => { const [w, h] = size(q); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, d], k) => { const o = i * 12 + k * 3; pos[o] = q[0] + a * w * S2; pos[o + 1] = q[1] + d * h; pos[o + 2] = q[2] - a * w * S2; nor[o] = nor[o + 2] = S2; const t = uv(q); u[i * 8 + k * 2] = a < 0 ? 0 : 1; u[i * 8 + k * 2 + 1] = d < 0 ? t[0] : t[1]; if (col) { c.set(q[4]); col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b; } }); idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
      const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); o.setAttribute('uv', new THREE.BufferAttribute(u, 2)); if (col) o.setAttribute('color', new THREE.BufferAttribute(col, 3)); o.setIndex(idx); return o; };
    if (signAt.length) { const o = new THREE.Mesh(quads(signAt.map(([x, y, z, s]) => [x + 0.028 * S2, y, z + 0.028 * S2, s]), () => [0.5, 0.125], (q) => [1 - (q[3] + 1) * 0.1, 1 - q[3] * 0.1]), signM); o.receiveShadow = true; built.add(o); }
    if (halos.length) { const o = new THREE.Mesh(quads(halos, (q) => [q[3], q[3]], () => [0, 1], true), haloM); o.renderOrder = 4; built.add(o); }
    signTex.needsUpdate = true; root.add(built);
  }
  function tree(b, p, look, halo) {
    const leaf = LOOKS.tree[look - 1] || LOOKS.tree[0], snowy = look === 2, ball = [['#e23b34', '#ffd35c', '#7fc8ff'], ['#5fa8e6', '#ffffff', '#b9d9f2'], ['#fff1d8', '#d9577a', '#ffd35c'], ['#ffd35c', '#c9d8ff', '#ff9ac8']][look - 1] || ['#e23b34'], x = p.slot % 2 ? 0.62 : -0.62, z = -0.62;
    b.cyl(0.14, 0.11, 0.17, '#a4502f', x, 0.1, z, { seg: 14 }); b.cyl(0.04, 0.05, 0.16, '#6b4630', x, 0.24, z, { seg: 8 });
    [[0.36, 0.44, 0.3], [0.29, 0.4, 0.56], [0.2, 0.34, 0.8]].forEach(([r, h, y], i) => { b.cone(r, h, i % 2 ? light(leaf, 0.08) : leaf, x, y + h / 2, z, { seg: 14 }); if (!snowy) b.cone(r * 0.56, h * 0.4, light(leaf, 0.72), x, y + h * 0.81, z, { seg: 14 });
      for (let k = 0; k < 5 - i; k++) { const a = k / (5 - i) * Math.PI * 2 + i * 0.8, c = ball[(k + i) % ball.length], q = 0.9; b.sph(0.034, c, x + Math.cos(a) * r * q, y + 0.055, z + Math.sin(a) * r * q, { m: 'glow', seg: 8 }); if (k % 2 === 0) halo(p, x + Math.cos(a) * r * q, y + 0.055, z + Math.sin(a) * r * q, 0.11, c); } });
    b.sph(0.062, '#ffd76a', x, 1.18, z, { m: 'glow', seg: 8 }); for (let k = 0; k < 5; k++) { const a = Math.PI / 2 + k * Math.PI * 0.4; b.rod([x, 1.18, z], [x + Math.cos(a) * 0.12, 1.18 + Math.sin(a) * 0.12, z], 0.03, '#ffd76a', { m: 'glow', seg: 5, r2: 0.004 }); } halo(p, x, 1.18, z, 0.26, '#ffd76a');
  }

  // flames, light, sparks. fx = { spark(x, y, z), smoke(x, y, z), crackle(volume) }
  let sparkIn = 0, smokeIn = 0, popIn = 0;
  function update(dt, t, night, p, fx) {
    const k = Math.max(0, (night - 0.3) / 0.7), n = 0.86 + Math.sin(t * 11) * 0.05 + Math.sin(t * 17.3) * 0.04 + Math.sin(t * 5.1) * 0.05, d = p ? Math.hypot(p.x - X, p.z - Z) : 99;
    for (const o of flames) { const w = Math.sin(t * 6.7 + o.ph) * 0.5 + Math.sin(t * 12.3 + o.ph * 2) * 0.3 + Math.sin(t * 3 + o.ph) * 0.2; o.f.scale.set(o.r * (1 + w * 0.09), o.h * (1 + w * 0.2), o.r * (1 - w * 0.06)); o.f.position.set(o.x + Math.sin(t * 5 + o.ph) * 0.02, 0.1, o.z); o.f.rotation.z = Math.sin(t * 4.1 + o.ph) * 0.07; }
    glowM2.opacity = (0.1 + k * 0.5) * n; haloM.opacity = 0.16 + k * 0.55; signM.emissiveIntensity = k * 0.32; if (lamp) lamp.intensity = (4 + k * 34) * n;
    if (d > 17) return;
    if ((sparkIn -= dt) <= 0) { sparkIn = 0.16 + Math.random() * 0.25; fx.spark(X + (Math.random() - 0.5) * 0.5, 1.0 + Math.random() * 0.4, Z + (Math.random() - 0.5) * 0.5); }
    if ((smokeIn -= dt) <= 0) { smokeIn = 0.55 + Math.random() * 0.3; fx.smoke(X, 1.9, Z); }
    if (d < 9 && (popIn -= dt) <= 0) { popIn = 0.05 + Math.random() * Math.random() * 0.6; fx.crackle(0.13 * (1 - d / 9)); }
  }
  return { root, plots, set, update, warm, trod };
}
