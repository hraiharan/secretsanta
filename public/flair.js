// What coins can buy, in 3D: stardust behind your feet, a baby penguin that follows you, and fireworks for everybody.
import * as THREE from 'three';
import { batch } from './kit3d.js?v=26';

const Q = Math.PI / 2, STAR = ['#ffd35c', '#fff3c4', '#ffb84d', '#bfe9ff'].map(c => new THREE.Color(c)), SHELL = ['#ffcf4a', '#ff5a4d', '#6fd3ff', '#7ee08a', '#ff8fc8', '#fff1c9'].map(c => new THREE.Color(c));

export function createFlair({ sceneNow, px, reduced, hidden, sound }) {
  // ───────── all the little lights are one cloud of points, so they cost one draw call together ─────────
  const N = reduced ? 260 : 2600, pos = new Float32Array(N * 3), tint = new Float32Array(N * 3), look = new Float32Array(N * 2), dots = Array.from({ length: N }, () => ({ life: 0, all: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, size: 0 }));
  const geo = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['tint', tint, 3], ['look', look, 2]]) { const t = new THREE.BufferAttribute(a, n); t.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, t); }
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 60 } },
    vertexShader: 'attribute vec3 tint; attribute vec2 look; uniform float px; varying vec3 vC; varying float vA; void main() { vC = tint; vA = look.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.0, look.x * px); }',
    fragmentShader: 'varying vec3 vC; varying float vA; void main() { vec2 p = abs(gl_PointCoord - 0.5) * 2.0; float d = length(p), glow = max(0.0, 1.0 - d), ray = max(0.0, 1.0 - d - p.x * p.y * 22.0); float a = clamp(glow * glow * 0.6 + ray * 1.5, 0.0, 1.0) * vA; if (a < 0.02) discard; gl_FragColor = vec4(mix(vC, vec3(1.0), smoothstep(0.45, 0.95, glow)), a); }' });
  const cloud = new THREE.Points(geo, mat); cloud.frustumCulled = false; cloud.visible = false; cloud.renderOrder = 5; let at = 0, alive = 0;
  function spark(c, x, y, z, vx, vy, vz, size, life, g = 0, drag = 0) { const d = dots[at], i = at; at = (at + 1) % N; Object.assign(d, { x, y, z, vx, vy, vz, size, life, all: life, g, drag }); tint[i * 3] = Math.sqrt(c.r); tint[i * 3 + 1] = Math.sqrt(c.g); tint[i * 3 + 2] = Math.sqrt(c.b); }
  const pick = (l) => l[Math.random() * l.length | 0], r = (k = 1) => (Math.random() - 0.5) * 2 * k;
  function drift(dt, t) {
    alive = 0; for (let i = 0; i < N; i++) { const d = dots[i]; if (d.life <= 0) { look[i * 2] = 0; continue; } alive++; d.life -= dt; const k = Math.exp(-d.drag * dt); d.vx *= k; d.vz *= k; d.vy = d.vy * k - d.g * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      const u = Math.max(0, d.life / d.all); pos[i * 3] = d.x; pos[i * 3 + 1] = d.y; pos[i * 3 + 2] = d.z; look[i * 2] = d.size * (0.45 + 0.55 * u) * (0.8 + 0.2 * Math.sin(t * 17 + i * 3)); look[i * 2 + 1] = Math.min(1, u * 2.4); }
    cloud.visible = alive > 0; if (!alive) return; const s = sceneNow(); if (cloud.parent !== s) s.add(cloud); mat.uniforms.px.value = px(); for (const k in geo.attributes) geo.attributes[k].needsUpdate = true;
  }

  // ───────── fireworks: rockets that climb and burst above wherever you are ─────────
  const shells = [];
  function fireworks(center) { const n = reduced ? 4 : 11; for (let i = 0; i < n; i++) shells.push({ in: 0.15 + i * 0.48 + Math.random() * 0.25, x: center.x - 1.6 + r(3), z: center.z - 1.6 + r(3), y: center.y + 0.6, top: center.y + 3.6 + Math.random() * 2.4, c: SHELL[i % SHELL.length], c2: pick(SHELL), v: 0 }); }
  function launch(dt) {
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i]; if ((s.in -= dt) > 0) continue; if (!s.v) { s.v = 9; sound('up'); }
      s.y += s.v * dt; s.v = Math.max(2, s.v - 5 * dt); spark(STAR[0], s.x + r(0.02), s.y, s.z + r(0.02), r(0.1), -0.6, r(0.1), 0.2, 0.4);
      if (s.y < s.top) continue; shells.splice(i, 1); sound('bang');
      if (s.kind) { open(s); continue; }
      const n = reduced ? 26 : 84; for (let k = 0; k < n; k++) { const u = 1 - 2 * (k + 0.5) / n, a = k * 2.39996, w = Math.sqrt(1 - u * u), v = 3.9 * (0.86 + Math.random() * 0.2); spark(k % 3 ? s.c : s.c2, s.x, s.y, s.z, Math.cos(a) * w * v, u * v + 0.5, Math.sin(a) * w * v, (k % 4 ? 0.36 : 0.62) + Math.random() * 0.16, 1.05 + Math.random() * 0.6, 1.5, 1.7); }
    }
  }

  // ───────── the big show on New Year's Eve. view = what the camera sees: { o: the middle, r: to the right, u: up, f: away from you, w, h }.
  // So the rockets burst inside the picture on every screen, most of them in the sky behind the roof.
  const GOLD = new THREE.Color('#ffc95e'), WHITE = new THREE.Color('#fff6e0'), spot = (v, x, y, z) => v.o.clone().addScaledVector(v.r, x * v.w / 2).addScaledVector(v.u, y * v.h / 2).addScaledVector(v.f, z);
  function show(v, roof, end) {
    const back = roof && Math.random() < 0.72, side = Math.random() < 0.5 ? -1 : 1, p = spot(v, back ? side * (0.3 + Math.random() * 0.62) : r(0.85), back ? 0.3 + Math.random() * 0.6 : 0.42 + Math.random() * 0.45, back ? 13 : -7), i = Math.random() * 10 | 0;
    shells.push({ in: 0, x: p.x, z: p.z, y: p.y - 3.2, top: p.y, c: pick(SHELL), c2: pick(SHELL), v: 0, view: v, kind: end ? 3 : i < 4 ? 1 : i < 6 ? 2 : i < 8 ? 3 : 4, k: (0.95 + Math.random() * 0.6) * (end ? 1.2 : 1) });
  }
  function open(s) {
    const v = s.view, n = reduced ? 24 : s.kind === 2 ? 60 : 96;
    for (let k = 0; k < n; k++) {
      const a = k * 2.39996, u = 1 - 2 * (k + 0.5) / n, w = Math.sqrt(1 - u * u), f = 4.1 * s.k * (0.88 + Math.random() * 0.16);
      if (s.kind === 2) { const b = k / n * Math.PI * 2, c = Math.cos(b) * f, d = Math.sin(b) * f; spark(k % 2 ? s.c : WHITE, s.x, s.y, s.z, v.r.x * c + v.u.x * d, v.r.y * c + v.u.y * d + 0.3, v.r.z * c + v.u.z * d, 0.5, 1.3 + Math.random() * 0.3, 1.1, 1.7); }        // a ring
      else if (s.kind === 3) spark(k % 5 ? GOLD : WHITE, s.x, s.y, s.z, Math.cos(a) * w * f * 1.05, u * f + 1.1, Math.sin(a) * w * f * 1.05, 0.34 + Math.random() * 0.2, 1.9 + Math.random() * 1.1, 2.1, 1.55);          // a golden willow, which hangs in the sky for a while
      else { const inner = s.kind === 4 && k % 2, q = inner ? 0.5 : 1; spark(inner ? s.c2 : k % 6 ? s.c : WHITE, s.x, s.y, s.z, Math.cos(a) * w * f * q, u * f * q + 0.5, Math.sin(a) * w * f * q, (k % 4 ? 0.36 : 0.6) + Math.random() * 0.14, 1.1 + Math.random() * 0.6, 1.5, 1.7); }
    }
  }
  function write(v, text, roof) {                                      // numbers made of sparks: every spark flies from the middle to its own place and stays there for a moment
    const c = document.createElement('canvas'), W = c.width = 92, H = c.height = 30, g = c.getContext('2d'); g.font = '700 34px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(text, W / 2, H / 2 + 2, W);
    const d = g.getImageData(0, 0, W, H).data, wide = v.w > v.h * 1.2, p = roof ? spot(v, wide ? -0.6 : 0, wide ? 0.5 : 0.36, -8) : spot(v, 0, 0.55, -8), k = Math.min(v.w * (roof && wide ? 0.32 : 0.86), 10) / W, step = reduced ? 4 : 2; sound('bang');
    for (let y = 0; y < H; y += step) for (let x = (y / step) % 2 * step / 2; x < W; x += step) { if (d[(y * W + Math.floor(x)) * 4 + 3] < 128) continue; const a = (x - W / 2) * k * 3.2, b = (H / 2 - y) * k * 3.2; spark(Math.random() < 0.7 ? GOLD : WHITE, p.x, p.y, p.z, v.r.x * a + v.u.x * b, v.r.y * a + v.u.y * b, v.r.z * a + v.u.z * b, 0.42 + Math.random() * 0.1, 3.4 + Math.random() * 0.9, 0.05, 3.2); }
  }

  // ───────── the penguin: it walks exactly where you walked, a few steps behind, so it never ends up inside a table ─────────
  let model = null; const pets = new Map();
  function bird() {
    if (!model) { const b = batch(), NAVY = '#2d3654', CREAM = '#fff8ea', ORANGE = '#f0993c', RED = '#cf3b33'; model = new THREE.Group();
      b.sph(0.15, NAVY, 0, 0.2, 0, { s: [1, 1.22, 0.96], seg: 18 }); b.sph(0.13, CREAM, 0, 0.185, 0.04, { s: [0.92, 1.12, 0.86], seg: 16 }); b.sph(0.122, NAVY, 0, 0.42, 0, { seg: 18 });
      for (const s of [-1, 1]) { b.sph(0.066, CREAM, s * 0.042, 0.41, 0.068, { s: [1, 1.12, 0.75], seg: 12 }); b.sph(0.017, '#15161f', s * 0.046, 0.425, 0.114, { seg: 8 }); b.sph(0.006, '#ffffff', s * 0.05, 0.432, 0.128, { seg: 6 }); b.sph(0.022, '#ffb3a8', s * 0.078, 0.392, 0.094, { s: [1, 0.7, 0.5], seg: 8 }); b.sph(0.075, NAVY, s * 0.155, 0.225, 0.005, { s: [0.3, 1.25, 0.72], rz: s * 0.42, seg: 12 }); b.sph(0.052, ORANGE, s * 0.062, 0.018, 0.045, { s: [1, 0.36, 1.5], seg: 10 }); }
      b.cone(0.03, 0.07, ORANGE, 0, 0.392, 0.145, { rx: Q, seg: 8, s: [1.25, 1, 0.7] }); b.tor(0.102, 0.03, RED, 0, 0.318, 0, { rx: Q }); b.rbox(0.055, 0.13, 0.03, 0.012, RED, 0.066, 0.255, 0.125, { rz: 0.16, rx: -0.12 }); b.box(0.056, 0.02, 0.032, CREAM, 0.056, 0.2, 0.133, { rz: 0.16, rx: -0.12 });
      b.cone(0.085, 0.13, RED, 0, 0.56, -0.005, { seg: 14, rz: -0.2 }); b.tor(0.083, 0.022, CREAM, 0, 0.505, 0, { rx: Q }); b.sph(0.028, CREAM, 0.028, 0.63, -0.005, { seg: 10 }); b.done(model); }
    const g = new THREE.Group(), body = model.clone(); g.add(body); g.scale.setScalar(1.18); return { g, body, path: [], L: -1, home: null, yaw: 0, ph: Math.random() * 6, hop: 3, y: 0 };
  }
  function walkPet(q, c, dt, t) {
    const p = c.root.position, g = q.g.position, end = q.path[q.path.length - 1] || q.last;
    if (!end || q.L !== c.layer || q.home !== c.root.parent || Math.hypot(p.x - end[0], p.z - end[2]) > 1.6) { const a = c.yaw || 0; g.set(p.x - Math.sin(a) * 0.62 + Math.cos(a) * 0.36, p.y, p.z - Math.cos(a) * 0.62 - Math.sin(a) * 0.36); q.path = []; q.last = [p.x, p.y, p.z]; q.L = c.layer; q.home = c.root.parent; q.yaw = a; }
    else if (Math.hypot(p.x - end[0], p.z - end[2]) > 0.1) { q.path.push([p.x, p.y, p.z]); q.last = [p.x, p.y, p.z]; }
    const rest = q.path.length * 0.1; let go = rest > 0.75 ? Math.min(4.8, (rest - 0.7) * 5) * dt : 0; const v = go / Math.max(dt, 1e-3);
    while (go > 0 && q.path.length) { const n = q.path[0], dx = n[0] - g.x, dz = n[2] - g.z, d = Math.hypot(dx, dz); if (d > 0.01) q.to = Math.atan2(dx, dz); if (d <= go) { g.set(...n); q.path.shift(); go -= d; } else { g.x += dx / d * go; g.z += dz / d * go; g.y += (n[1] - g.y) * Math.min(1, go / d); go = 0; } }
    if (v < 0.05) q.to = Math.atan2(p.x - g.x, p.z - g.z) + Math.sin(t * 0.7 + q.ph) * 0.35;                 // standing still: look up at your friend, and around
    let turn = (q.to || 0) - q.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); q.yaw += turn * Math.min(1, dt * 9); q.g.rotation.y = q.yaw;
    const k = Math.min(1, v / 1.2); q.ph += dt * (3 + v * 5.2); q.hop -= dt; const h = q.hop < 0 ? Math.sin(-q.hop / 0.42 * Math.PI) : 0; if (q.hop < -0.42) q.hop = 5 + Math.random() * 8;
    q.body.rotation.z = Math.sin(q.ph) * 0.2 * k; q.body.rotation.x = k * 0.08; q.body.position.y = Math.abs(Math.sin(q.ph)) * 0.03 * k + h * 0.12 * (1 - k);
  }

  function update(chars, dt, t) {
    for (const c of chars) {
      const has = c.member?.has, p = c.root.position, off = !c.root.visible || hidden(c); let q = pets.get(c.slot);
      if (has?.pet) { if (!q) pets.set(c.slot, q = bird()); q.seen = t; if (q.g.parent !== c.root.parent) c.root.parent ? c.root.parent.add(q.g) : q.g.removeFromParent(); q.g.visible = !off; walkPet(q, c, dt, t); }
      if (has?.trail && !off) { const s = c.dust ||= { x: p.x, z: p.z, d: 0, w: 0 }, d = Math.hypot(p.x - s.x, p.z - s.z); s.x = p.x; s.z = p.z; if (d < 1) s.d += d; s.w += dt; while (s.d > 0.13 || s.w > 0.55) { s.d = Math.max(0, s.d - 0.13); s.w = 0; spark(pick(STAR), p.x + r(0.2), p.y + 0.08 + Math.random() * 0.34, p.z + r(0.2), r(0.1), 0.22 + Math.random() * 0.2, r(0.1), 0.15 + Math.random() * 0.15, 0.8 + Math.random() * 0.7); } }
    }
    for (const [slot, q] of pets) if (q.seen !== t) { q.g.removeFromParent(); pets.delete(slot); }
    if (shells.length) launch(dt); if (alive || cloud.visible || dots[(at + N - 1) % N].life > 0) drift(dt, t);
  }
  return { update, fireworks, show, write, busy: () => shells.length > 0 };
}
