// The stage: action games fill the whole screen with a little 3D world of their own, on the same canvas as the house (which stands still
// meanwhile). This file has everything those games share: the characters and how they move, a joystick and big buttons for thumbs, the camera,
// sparks and splashes, sounds, and the line to the other phones. One game = one file in play/ with "export const stage = true".
//   export default (st, ctx) => ({ update(g, pub), frame(dt, t), live(p, a), stop() })      (st = the engine below, ctx = the game panel's helpers)
import * as THREE from 'three';
import { el } from './ui.js?v=26';
import { batch, bakeChar, label, dispose, SOLID, GLOW } from './kit3d.js?v=26';
import { fill, part, rank, signed } from './play/kit.js?v=26';

export { THREE, batch, label, dispose, SOLID, GLOW };
// The house lights its rooms with soft reflections all around. In an action game that washes the colours out, so there it is only a little of it.
const ROOM_LIGHT = 0.28;
export const mat = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.82, envMapIntensity: ROOM_LIGHT, ...o });
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createStage(app) {                          // app: { renderer, environment, makeChar(look, i), lite, reduced, music(on) }
  const root = document.querySelector('#stage'); let now = null;            // the game that is running
  const keys = new Set(); let menuOpen = false;

  // ───────── the parts of the screen ─────────
  const title = part(el('div', { class: 'st-title' })), time = el('time', { class: 'st-time' }), crew = part(el('div', { class: 'st-crew' })), banner = part(el('div', { class: 'st-banner', 'aria-live': 'assertive' })), info = part(el('div', { class: 'st-info' })), pad = el('div', { class: 'st-pad' }), tip = el('div', { class: 'st-tip', 'aria-live': 'polite' }), menu = part(el('div', { class: 'st-menu' }));
  const joy = el('div', { class: 'st-joy', 'aria-hidden': 'true' }, el('i')), zone = el('div', { class: 'st-zone' }), menuBtn = el('button', { type: 'button', class: 'st-more', 'aria-label': 'Menu: rules and leaving', text: '☰', onclick: () => { menuOpen = !menuOpen; drawMenu(); } });
  const off = el('button', { type: 'button', class: 'st-off', text: '📺 Stop watching', onclick: () => leaveTV() });     // only for people who watch
  const leaveTV = () => { const b = now?.back; api.hide(); b?.(); };
  root.append(off, zone, el('div', { class: 'st-top' }, menuBtn, title.node, time), crew.node, info.node, banner.node, tip, joy, pad, menu.node);
  function drawMenu() {
    menu.node.hidden = !menuOpen; if (!menuOpen || !now) return; loose(); const c = now.ctx, plays = c.me() >= 0;
    menu([c.id, plays, Date.now()], () => el('div', {}, el('h2', { text: c.info.name }), el('ul', { class: 'rules' }, c.info.rules.map(r => el('li', { text: r }))), el('div', { class: 'row' }, plays ? el('button', { type: 'button', class: 'ghost', text: 'Leave the game', onclick: () => { shut(); c.leave(); } }) : null, el('button', { type: 'button', class: 'primary', text: plays ? 'Keep playing' : 'Keep watching', onclick: () => { menuOpen = false; drawMenu(); } }), plays ? null : el('button', { type: 'button', class: 'ghost', text: 'Stop watching', onclick: leaveTV }))));
  }

  // ───────── joystick, buttons and keys ─────────
  const input = { x: 0, z: 0, pressed: new Set(), held: new Set(), hit(id) { const h = this.pressed.has(id); this.pressed.delete(id); return h; }, holds(id) { return this.held.has(id); } };
  let stick = null; const knob = joy.firstChild;
  const freeStick = () => { stick = null; input.x = input.z = 0; knob.style.transform = ''; joy.style.left = joy.style.top = ''; joy.classList.remove('on'); };
  // a finger or key whose "up" never arrives (app in the background, the menu on top, the game closed) must not keep running or block the next touch
  function loose() { keys.clear(); input.held.clear(); input.pressed.clear(); freeStick(); const p = now?.point; if (p && p.id != null) { p.id = null; p.cancel?.(); } }
  addEventListener('blur', loose); addEventListener('pagehide', loose); document.addEventListener('visibilitychange', loose);
  // a first finger on the glass means the joystick's old one is long gone
  zone.addEventListener('pointerdown', (e) => {
    if (!now) return; e.preventDefault(); if (stick && e.isPrimary && e.pointerType === stick.type) freeStick(); const p = now.point; if (p && p.down?.(e.clientX, e.clientY, e) !== false) { p.id = e.pointerId; zone.setPointerCapture(e.pointerId); return; }
    if (stick || !now.walks || e.clientX > innerWidth * 0.62) return; zone.setPointerCapture(e.pointerId); stick = { id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY }; joy.style.left = e.clientX + 'px'; joy.style.top = e.clientY + 'px'; joy.classList.add('on');
  });
  zone.addEventListener('pointermove', (e) => {
    if (now?.point && now.point.id === e.pointerId) { now.point.move?.(e.clientX, e.clientY, e); return; } if (!stick || stick.id !== e.pointerId) return;
    let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const d = Math.hypot(dx, dy), R = 52; if (d > R) { stick.x += dx * (1 - R / d); stick.y += dy * (1 - R / d); joy.style.left = stick.x + 'px'; joy.style.top = stick.y + 'px'; dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`; const k = Math.min(1, Math.hypot(dx, dy) / R), a = Math.atan2(dy, dx), s = k < 0.18 ? 0 : (k - 0.18) / 0.82; input.x = Math.cos(a) * s; input.z = Math.sin(a) * s;
  });
  const letGo = (e) => { if (now?.point && now.point.id === e.pointerId) { now.point.id = null; if (e.type === 'pointerup') now.point.up?.(e.clientX, e.clientY, e); else now.point.cancel?.(); return; } if (stick && stick.id === e.pointerId) freeStick(); };
  zone.addEventListener('pointerup', letGo); zone.addEventListener('pointercancel', letGo); zone.addEventListener('lostpointercapture', letGo); root.addEventListener('contextmenu', (e) => e.preventDefault());
  const KEY = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
  addEventListener('keydown', (e) => {
    if (!now || !api.shown() || e.target.closest?.('input, textarea')) return; const k = e.key.toLowerCase(); if (k === 'escape') { menuOpen = !menuOpen; drawMenu(); return; } if (KEY[k]) { keys.add(k); e.preventDefault(); }
    const b = now.buttons.find(q => q.key === k || q.key2 === k); if (b) { e.preventDefault(); if (!e.repeat) press(b.id); }
  });
  addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); keys.delete(k); const b = now?.buttons.find(q => q.key === k || q.key2 === k); if (b) input.held.delete(b.id); });
  function press(id) { const b = now?.buttons.find(q => q.id === id); if (!b || b.node.hidden || b.node.classList.contains('cool')) return; input.pressed.add(id); input.held.add(id); b.node.classList.add('down'); setTimeout(() => b.node.classList.remove('down'), 110); }
  function makePad(list, mid = false) {
    pad.classList.toggle('mid', mid); input.held.clear(); input.pressed.clear(); now.buttons = list; fill(pad, list.map(b => { b.node = el('button', { type: 'button', class: 'st-b' + (b.big ? ' big' : ''), 'aria-label': b.label }, el('i', { text: b.icon }), el('span', { text: b.label })); b.node.addEventListener('pointerdown', (e) => { e.preventDefault(); b.node.setPointerCapture(e.pointerId); press(b.id); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.node.addEventListener(n, () => input.held.delete(b.id)); return b.node; }));
  }
  function readKeys() { if (stick) return; if (now.auto) { input.x = now.auto.x; input.z = now.auto.z; return; } let x = 0, z = 0; for (const k of keys) { x += KEY[k][0]; z += KEY[k][1]; } const d = Math.hypot(x, z) || 1; input.x = x / d; input.z = z / d; }

  // ───────── sounds ─────────
  function sounds(snd) {
    const sweep = (f0, f1, dur, type = 'sine', vol = 0.06, wait = 0) => { if (!snd.on()) return; const a = snd.ctx(), t = a.currentTime + wait, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05); };
    let noiseBuf = null; const noise = (dur, freq, vol = 0.1, q = 0.8, to = freq) => { if (!snd.on()) return; const a = snd.ctx(), t = a.currentTime; if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + dur + 0.05); };
    const notes = (list, gap, type = 'triangle', vol = 0.07, len = 0.3) => list.forEach((f, i) => snd.tone(f, i * gap, len, type, vol));
    return { sweep, noise, notes, jump: () => sweep(280, 620, 0.16, 'sine', 0.05), land: () => noise(0.09, 260, 0.05), hop: () => sweep(420, 900, 0.14, 'triangle', 0.05), hit: () => { noise(0.16, 500, 0.16, 0.7, 180); sweep(220, 90, 0.16, 'triangle', 0.08); }, thud: () => { noise(0.3, 160, 0.22, 0.6, 70); sweep(110, 45, 0.28, 'sine', 0.13); }, splash: () => { noise(0.55, 900, 0.16, 0.5, 200); sweep(300, 60, 0.5, 'sine', 0.07); }, whoosh: () => noise(0.2, 700, 0.07, 1.2, 1900), throw: () => noise(0.13, 900, 0.05, 1.4, 2000), pick: () => notes([784, 1047, 1319], 0.055, 'triangle', 0.055, 0.22), tick: () => snd.tone(660, 0, 0.14, 'triangle', 0.08), go: () => notes([880, 1320], 0.07, 'triangle', 0.09, 0.4), good: () => notes([659, 784, 1047], 0.08), bad: () => sweep(330, 120, 0.35, 'triangle', 0.07), win: () => notes([523, 659, 784, 1047, 1319], 0.1, 'triangle', 0.08, 0.5), bell: () => notes([1568, 2093], 0.03, 'sine', 0.05, 0.7), warn: () => notes([520, 520], 0.12, 'square', 0.02, 0.08) };
  }

  // ───────── characters ─────────
  const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 31); r.addColorStop(0, 'rgba(10,10,30,.55)'); r.addColorStop(0.6, 'rgba(10,10,30,.32)'); r.addColorStop(1, 'rgba(10,10,30,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.userData = { keep: true }; return t; })();
  const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); blobGeo.userData.keep = true;
  function avatar(st, i, { tag = true, scale = 1 } = {}) {
    const c = app.makeChar(st.ctx.look(i) || {}, i); c.bubble.remove(); bakeChar(c); c.root.traverse(o => { if (o.isMesh) o.castShadow = !o.userData.solo && (!app.lite || o.parent !== c.hat); }); st.scene.add(c.root); c.root.scale.setScalar(scale);
    const blob = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); blob.scale.setScalar(0.95 * scale); blob.renderOrder = 2; st.scene.add(blob);
    const mine = i === st.ctx.me(), name = tag ? label(mine ? 'You' : st.ctx.name(i), { color: mine ? '#23243a' : '#ffffff', back: mine ? '#ffffff' : 'rgba(35,36,58,.78)', dot: st.ctx.color(i), size: 1 }) : null; if (name) st.scene.add(name);
    const A = { i, c, blob, name, mine, scale, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, goal: 0, v: 0, phase: i, ground: 0, on: true, air: false, stun: 0, slide: false, sit: false, carry: false, cheer: false, armT: 0, armKind: '', squash: 0, hidden: false, net: [], lean: 0, tagUp: 2.0, tagK: 1, nameW: name ? name.scale.x : 1,
      place(x, y, z, yaw) { Object.assign(A, { x, y, z, vx: 0, vy: 0, vz: 0, ground: y, on: true, air: false, stun: 0, net: [], v: 0 }); if (yaw !== undefined) A.yaw = A.goal = yaw; },
      arm(kind, s = 0.35) { A.armKind = kind; A.armT = A.armLen = s; }, show(v) { A.hidden = !v; c.root.visible = v; blob.visible = v; if (name) name.visible = v; },
      // where the others are comes in about ten times a second; this plays it back a moment later, so it looks smooth
      hear(t, x, y, z, yaw, bits = 0) { const n = A.net, z0 = n[n.length - 1]; if (z0 && t <= z0.t) { if (t > z0.t - 1.5) return; n.length = 0; } if (!n.length || Math.hypot(n[n.length - 1].x - x, n[n.length - 1].z - z) > 6) n.length = 0; n.push({ t, x, y, z, yaw, bits }); if (n.length > 12) n.shift(); },
      follow(t, dt) { const n = A.net; if (!n.length) return 0; let b = n.length - 1; while (b > 0 && n[b - 1].t > t) b--; const q = n[b], p = n[b - 1] || q, k = q.t > p.t ? clamp((t - p.t) / (q.t - p.t), 0, 1.6) : 1, ox = A.x, oz = A.z; A.x = lerp(p.x, q.x, k); A.y = lerp(p.y, q.y, Math.min(1, k)); A.z = lerp(p.z, q.z, k); A.goal = q.yaw; const s = Math.hypot(A.x - ox, A.z - oz) / Math.max(dt, 0.001); A.v = lerp(A.v, s > 14 ? 0 : s, Math.min(1, dt * 12)); return q.bits; },
      gone() { c.root.removeFromParent(); blob.removeFromParent(); blob.material.dispose(); dispose(c.root); if (name) { name.removeFromParent(); name.material.map.dispose(); name.material.dispose(); } } };
    return A;
  }
  function pose(A, dt, t) {
    const c = A.c, K = Math.min(1, dt * 17), L = (o, k, v) => { o[k] += (v - o[k]) * K; }, w = smooth(0.15, 1.1, A.v), run = smooth(2, 4.6, A.v); A.yaw = turnTo(A.yaw, A.goal, Math.min(1, dt * 12)); c.root.position.set(A.x, A.y, A.z); c.root.rotation.y = A.yaw;
    A.phase += Math.min(A.v, 8) * dt / lerp(0.42, 0.66, run) * Math.PI; const ph = A.phase, [l0, l1] = c.legs, arms = c.arms; if (A.stun > 0) A.stun -= dt; if (A.armT > 0) A.armT -= dt; const reach = A.armT > 0 ? Math.sin((1 - A.armT / A.armLen) * Math.PI) : 0;
    let up = 0, tilt = 0, roll = 0;
    if (A.sit) { for (const l of c.legs) { L(l.thigh.rotation, 'x', -1.45); L(l.knee.rotation, 'x', 1.4); L(l.ankle.rotation, 'x', 0.05); } for (const a of arms) { L(a.sh.rotation, 'x', -0.4); L(a.elbow.rotation, 'x', -0.7); L(a.sh.rotation, 'z', 0.12 * a.s); } }
    else if (A.slide) { L(l0.thigh.rotation, 'x', -1.35); L(l1.thigh.rotation, 'x', -1.1); L(l0.knee.rotation, 'x', 0.1); L(l1.knee.rotation, 'x', 0.5); for (const a of arms) { L(a.sh.rotation, 'x', 0.7); L(a.sh.rotation, 'z', 0.75 * a.s); L(a.elbow.rotation, 'x', -0.2); } tilt = -0.75; up = -0.24; }
    else if (A.air) { L(l0.thigh.rotation, 'x', -0.95); L(l0.knee.rotation, 'x', 1.25); L(l1.thigh.rotation, 'x', 0.25); L(l1.knee.rotation, 'x', 0.75); for (const a of arms) { L(a.sh.rotation, 'x', -0.35); L(a.sh.rotation, 'z', (A.vy > 0 ? 2.1 : 1.55 + Math.sin(t * 26) * 0.25) * a.s); L(a.elbow.rotation, 'x', -0.2); } tilt = 0.1; }
    else if (A.stun > 0) { for (const l of c.legs) { L(l.thigh.rotation, 'x', -0.35); L(l.knee.rotation, 'x', 0.7); } arms.forEach((a) => { L(a.sh.rotation, 'x', -0.9 + Math.sin(t * 22 + a.s) * 0.5); L(a.sh.rotation, 'z', 1.0 * a.s); }); roll = Math.sin(t * 17) * 0.16; tilt = -0.2; }
    else if (A.cheer) { const j = Math.abs(Math.sin(t * 6 + A.i)); up = j * 0.42; roll = Math.sin(t * 6 + A.i) * 0.09; for (const l of c.legs) { L(l.thigh.rotation, 'x', -0.25 * (1 - j)); L(l.knee.rotation, 'x', 0.5 * (1 - j)); L(l.ankle.rotation, 'x', 0); } for (const a of arms) { L(a.sh.rotation, 'x', -0.25); L(a.sh.rotation, 'z', (2.3 + Math.sin(t * 12) * 0.28) * a.s); L(a.elbow.rotation, 'x', -0.2); } }
    else {
      const amp = w * lerp(0.55, 0.95, run); c.legs.forEach((l, i) => { const p = ph + (i ? Math.PI : 0), th = -Math.sin(p) * amp, kn = w * (0.12 + lerp(0.85, 1.6, run) * Math.pow(Math.max(0, Math.cos(p)), 1.4)); L(l.thigh.rotation, 'x', th); L(l.knee.rotation, 'x', kn); L(l.ankle.rotation, 'x', -(th + kn) * 0.8); });
      arms.forEach((a) => { const p = ph + (a.s > 0 ? 0 : Math.PI); L(a.sh.rotation, 'x', A.carry ? -1.35 : -Math.sin(p) * amp * 0.9 + Math.sin(t * 1.8 + A.i) * 0.03); L(a.sh.rotation, 'z', (A.carry ? 0.02 : 0.14 + run * 0.12) * a.s); L(a.elbow.rotation, 'x', A.carry ? -0.35 : -0.25 - run * 1.0); }); up = Math.abs(Math.sin(ph)) * 0.05 * w + (1 - w) * Math.sin(t * 2.2 + A.i) * 0.006; tilt = run * 0.2; roll = A.lean;
    }
    if (reach) { const both = A.armKind === 'push', a = arms[1]; if (A.armKind === 'chop') { a.sh.rotation.x = -1.5 + Math.sin(t * 24) * 0.5; } else { a.sh.rotation.x = A.armKind === 'throw' ? -2.9 + reach * 2.2 : -1.55 * reach; a.elbow.rotation.x = -0.35 * (1 - reach); if (both) { arms[0].sh.rotation.x = a.sh.rotation.x; arms[0].elbow.rotation.x = a.elbow.rotation.x; } } tilt += 0.25 * reach; }
    A.squash = lerp(A.squash, 0, Math.min(1, dt * 9)); c.body.scale.set(1 + A.squash * 0.5, 1 - A.squash, 1 + A.squash * 0.5); L(c.body.position, 'y', up + (A.sit ? c.sitY : 0)); L(c.body.rotation, 'x', tilt * 0.6); L(c.body.rotation, 'z', roll); L(c.spine.rotation, 'x', tilt * 0.4); L(c.head.rotation, 'x', -tilt * 0.5);
    c.hairBack.rotation.x = -clamp(A.v * 0.05, 0, 0.25) + clamp(-A.vy * 0.03, -0.3, 0.3); A.blink = (A.blink ?? 2) - dt; const eye = A.blink < 0.13 ? 0.12 : 1; if (A.blink < 0) A.blink = 2 + Math.random() * 3; for (const e of c.eyes) e.scale.y = eye;
    const h = Math.max(0, A.y - A.ground); A.blob.position.set(A.x, A.ground + 0.025, A.z); A.blob.scale.setScalar((0.95 + h * 0.12) * A.scale); A.blob.material.opacity = A.ground < -50 ? 0 : clamp(1 - h * 0.12, 0.25, 1); if (A.name) { const k = now.px * (A.mine ? 25 : 22) * A.tagK; A.name.scale.set(k * A.nameW, k, 1); A.name.position.set(A.x, A.y + (A.tagUp + (A.sit ? -0.4 : 0)) * A.scale + up + k * 0.55 / Math.max(0.4, Math.cos(now.cam.pitch)), A.z); }
  }

  // ───────── sparks, snow puffs and numbers that pop up ─────────
  function effects(scene) {
    const N = app.lite ? 150 : 260, mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 0), new THREE.MeshLambertMaterial({ color: '#ffffff' }), N), list = Array.from({ length: N }, () => ({ life: 0 })), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = V(1, 1, 1), p = V(0, 0, 0), col = new THREE.Color(); let next = 0; const words = [];
    mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < N; i++) { mesh.setMatrixAt(i, m.makeScale(0, 0, 0)); mesh.setColorAt(i, col.set('#fff')); } scene.add(mesh);
    const one = (o) => { const i = next++ % N; Object.assign(list[i], { g: 9, spin: Math.random() * 9, size: 1, max: 0.8, drag: 0, ...o }); list[i].life = list[i].max; mesh.setColorAt(i, col.set(o.color || '#ffffff')); mesh.instanceColor.needsUpdate = true; };
    return { one, burst(x, y, z, { n = 14, color = '#ffffff', speed = 3.4, up = 3, size = 1, max = 0.75, g = 9, spread = 0.2 } = {}) { const cs = [].concat(color); for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, r = Math.random(); one({ x: x + Math.cos(a) * spread * r, y, z: z + Math.sin(a) * spread * r, vx: Math.cos(a) * speed * r, vz: Math.sin(a) * speed * r, vy: up * (0.4 + Math.random() * 0.8), color: cs[i % cs.length], size: size * (0.6 + Math.random() * 0.8), max: max * (0.6 + Math.random() * 0.6), g }); } },
      word(x, y, z, text, color = '#ffffff') { const w = label(text, { color, back: '', size: 1 }), k = now.px * 34; w.scale.multiplyScalar(k); w.position.set(x, y, z); scene.add(w); words.push({ w, t: 0 }); },
      update(dt) { list.forEach((o, i) => { if (o.life <= 0) return; o.life -= dt; if (o.life <= 0) { mesh.setMatrixAt(i, m.makeScale(0, 0, 0)); return; } o.vy -= o.g * dt; if (o.drag) { o.vx *= 1 - o.drag * dt; o.vz *= 1 - o.drag * dt; } o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const k = Math.min(1, o.life / o.max * 1.8) * o.size; e.set(o.spin + o.life * 5, o.spin, o.life * 4); mesh.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), q.setFromEuler(e), s.set(k, k, k))); }); mesh.instanceMatrix.needsUpdate = true;
        for (let i = words.length - 1; i >= 0; i--) { const o = words[i]; o.t += dt; o.w.position.y += dt * now.px * 62; o.w.material.opacity = clamp(3.2 - o.t * 2.6); if (o.t > 1.25) { o.w.removeFromParent(); o.w.material.map.dispose(); o.w.material.dispose(); words.splice(i, 1); } } } };
  }

  // ───────── one game on the stage ─────────
  function shut() { menuOpen = false; drawMenu(); }
  function open(M, ctx, back) {
    if (now) stop(); const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 160); scene.environment = app.environment;
    const sun = new THREE.DirectionalLight('#fff3df', 2.3), hemi = new THREE.HemisphereLight('#ffffff', '#c9d2e4', 1), sunOff = V(7, 15, 8); sun.castShadow = true; sun.shadow.mapSize.setScalar(app.lite ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035; scene.add(sun, sun.target, hemi);
    const st = now = { ctx, M, back, scene, camera, sun, hemi, sunOff, input, buttons: [], walks: true, point: null, on: false, ended: false, all: [], people: [], g: null, t: 0, sfx: sounds(ctx.sound), fx: null, C: ctx.C, lite: app.lite, reduced: app.reduced, touch: ctx.touch, now: ctx.now, me: ctx.me(), px: 0.02, hold: null, party: null, tall: innerWidth < innerHeight, turn: null,      // turn(tall): the phone was turned, a game frames its picture again
      cam: { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, dist: 13, pitch: 0.86, yaw: 0, fov: 40, wide: 40, ease: 5, shake: 0, snap: true, look(x, y, z, now) { this.tx = x; this.ty = y; this.tz = z; if (now) this.snap = true; } },
      avatar: (i, o) => { const a = avatar(st, i, o); st.all.push(a); return a; }, crew(o) { st.people = Array.from({ length: ctx.count() }, (_, i) => st.avatar(i, o)); return st.people; },
      shadow(size) { const s = sun.shadow.camera; s.left = s.bottom = -size; s.right = s.top = size; s.near = 1; s.far = 60; s.updateProjectionMatrix(); }, pad: makePad,
      button(id, o) { const b = st.buttons.find(q => q.id === id); if (!b) return; if ('hidden' in o) { b.node.hidden = o.hidden; if (o.hidden) input.held.delete(id); } if (o.icon && o.icon !== b.icon) { b.icon = o.icon; b.node.firstChild.textContent = o.icon; } if (o.label && o.label !== b.label) { b.label = o.label; b.node.lastChild.textContent = o.label; b.node.setAttribute('aria-label', o.label); } if ('glow' in o) b.node.classList.toggle('glow', !!o.glow); if (o.cool) { b.node.style.setProperty('--cool', o.cool + 's'); b.node.classList.remove('cool'); void b.node.offsetWidth; b.node.classList.add('cool'); clearTimeout(b.timer); b.timer = setTimeout(() => b.node.classList.remove('cool'), o.cool * 1000); } },
      say(text, sub = '', ms = 1600, cls = '') { clearTimeout(st.sayT); banner.reset(); banner.node.className = 'st-banner ' + cls; banner([text, sub], () => (text ? [el('b', { text }), sub ? el('span', { text: sub }) : null] : null)); if (ms) st.sayT = setTimeout(() => { banner.reset(); banner(['', Date.now()], () => null); }, ms); },
      // 3 · 2 · 1 · go, in step on every phone. Returns true once the round is running
      countdown(t0, word = 'Go!') { const left = (t0 - ctx.now()) / 1000, n = Math.ceil(left); if (n !== st.cd) { const old = st.cd; st.cd = n; if (n > 0 && n <= 3) { st.say(String(n), '', 950, 'num'); st.sfx.tick(); } else if (n <= 0 && old > 0 && old < 9) { st.say(word, '', 800, 'num go'); st.sfx.go(); } } return left <= 0; },
      top(sub, until, tight = 5) { title([ctx.id, sub], () => [el('b', { text: ctx.info.tag || ctx.info.name }), el('span', { text: sub || '' })]); const s = until ? Math.max(0, Math.ceil((until - ctx.now()) / 1000)) : null; if (st.secs !== s) { st.secs = s; time.textContent = s === null ? '' : s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s); time.classList.toggle('late', s !== null && s <= tight && s > 0); } },
      // the faces under the top bar. show(i) → { note, dim, on, badge } or null
      crewLine(show) { const l = Array.from({ length: ctx.count() }, (_, i) => show(i)); crew([l], () => l.map((x, i) => (x ? el('span', { class: 'st-one' + (x.dim ? ' dim' : '') + (x.on ? ' on' : ''), style: x.color ? `--k:${x.color}` : '' }, ctx.face(i), x.note !== undefined && x.note !== '' ? el('small', { text: String(x.note) }) : null) : null))); },
      // one quiet line above the buttons: what to do next. With a time it is a remark that goes away again
      tip(text = '', ms = 0) { if (ms) { st.tipTo = Date.now() + ms; clearTimeout(st.tipT); st.tipT = setTimeout(() => { st.tipTo = 0; tip.className = 'st-tip'; tip.textContent = st.tipText || ''; }, ms); tip.className = 'st-tip loud'; tip.textContent = text; } else { if (st.tipText === text) return; st.tipText = text; if (!(st.tipTo > Date.now())) tip.textContent = text; } },
      dress(cls = '') { root.dataset.look = cls; }, info: (key, make) => info(key, make), send(a, every = 0.095) { if (st.t - (st.sentT ?? -9) < every) return false; const k = a.slice(1).join(); if (k === st.sentK && st.t - st.sentT < 0.9) return false; st.sentT = st.t; st.sentK = k; ctx.live(a); return true; }, shout: (a) => ctx.live(a),
      // the usual message about where I am: [0, time, x, y, z, yaw, bits]
      sendMe(A, t0, bits = 0) { return st.send([0, Math.round((ctx.now() - t0) / 10), Math.round(A.x * 100), Math.round(A.y * 100), Math.round(A.z * 100), Math.round(Math.atan2(Math.sin(A.goal), Math.cos(A.goal)) * 100), bits]); }, hearPos(p, a) { st.people[p]?.hear(a[1] / 100, a[2] / 100, a[3] / 100, a[4] / 100, a[5] / 100, a[6] || 0); },
      // where on the floor (height y) a finger points
      floorAt(px, py, y = 0) { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(px / innerWidth * 2 - 1, -(py / innerHeight) * 2 + 1), camera); const d = r.ray.direction, o = r.ray.origin, k = (y - o.y) / d.y; return k > 0 ? [o.x + d.x * k, o.z + d.z * k] : null; },
      // walking and jumping for my own character. ground(x, z, A) → height of the floor there, or null for nothing
      walk(A, dt, { speed = 5, accel = 14, ground = () => 0, gravity = 22, jump = 0, solids = null, radius = 0.32, step = 0.35, ice = 0 } = {}) {
        const ctl = A.stun > 0 ? 0 : A.air ? 0.55 : 1, k = Math.min(1, dt * accel * ctl * (ice ? 1 / ice : 1)); A.vx += (input.x * speed - A.vx) * k; A.vz += (input.z * speed - A.vz) * k; if (A.stun <= 0 && Math.hypot(input.x, input.z) > 0.1) A.goal = Math.atan2(input.x, input.z);
        if (jump && !A.air && A.stun <= 0) { A.vy = jump; A.air = true; A.squash = -0.14; st.sfx.jump(); } let nx = A.x + A.vx * dt, nz = A.z + A.vz * dt; if (solids) [nx, nz] = solids(nx, nz, A); const gh = ground(nx, nz, A), here = gh === null ? -99 : gh;
        if (here > A.y + step) { const a = ground(nx, A.z, A) ?? -99, b = ground(A.x, nz, A) ?? -99; if (a <= A.y + step) { nz = A.z; A.vz = 0; } else if (b <= A.y + step) { nx = A.x; A.vx = 0; } else { nx = A.x; nz = A.z; A.vx = A.vz = 0; } } A.x = nx; A.z = nz; const g = ground(A.x, A.z, A), h = g === null ? -99 : g; A.ground = h;
        if (A.air || h < A.y - 0.06) { if (!A.air) { A.air = true; A.coyote = 0.1; } A.vy -= gravity * dt; A.y += A.vy * dt; if (A.y <= h && A.vy <= 0) { A.y = h; if (A.vy < -4) { A.squash = 0.22; st.sfx.land(); st.fx.burst(A.x, A.y + 0.05, A.z, { n: 5, speed: 1.6, up: 0.8, size: 0.7, max: 0.4 }); } A.vy = 0; A.air = false; } } else A.y = h; A.coyote = Math.max(0, (A.coyote || 0) - dt); A.v = lerp(A.v, Math.hypot(A.vx, A.vz), Math.min(1, dt * 14)); } };
    st.fx = effects(scene); st.shadow(9); info.reset(); info([''], () => null); crew.reset(); banner.reset(); banner([''], () => null); fill(pad); tip.textContent = ''; tip.className = 'st-tip'; root.dataset.look = ''; menuOpen = false; drawMenu(); root.style.setProperty('--fc', ctx.floor.color); root.style.setProperty('--fi', ctx.floor.ink); st.game = M.default(st, ctx); root.classList.toggle('nojoy', !st.walks); return api;
  }
  function stop() { if (!now) return; const st = now; api.hide(); now = null; try { st.game.stop?.(); } catch (e) { console.error(e); } clearTimeout(st.sayT); clearTimeout(st.tipT); clearTimeout(st.endT); for (const a of st.all) a.gone(); st.sun.shadow.map?.dispose(); dispose(st.scene); input.x = input.z = 0; input.pressed.clear(); input.held.clear(); fill(pad); }
  function frame(dt, t) {
    const st = now; if (!st) return null; st.t = t; if (st.hold?.fn()) st.hold.go(); readKeys(); if (st.ended) { input.x = input.z = 0; } st.game.frame(dt, t); input.pressed.clear(); for (const a of st.all) if (!a.hidden) pose(a, dt, t); if (st.party?.length && Math.random() < dt * 7) { const a = st.people[st.party[Math.floor(Math.random() * st.party.length)]]; st.fx.burst(a.x + (Math.random() - 0.5) * 3, a.y + 3 + Math.random() * 1.5, a.z + (Math.random() - 0.5) * 2, { n: 12, color: ['#ffe08a', '#ff6f61', '#7fd8a0', '#8fc7ff', '#ffffff'], speed: 2.6, up: 2.4, size: 0.9, max: 1.5, g: 4 }); } st.fx.update(dt);
    const c = st.cam, k = c.snap ? 1 : Math.min(1, dt * c.ease), asp = innerWidth / innerHeight || 1; c.snap = false; if (asp < 1 !== st.tall) { st.tall = asp < 1; st.turn?.(st.tall); } c.x = lerp(c.x, c.tx, k); c.y = lerp(c.y, c.ty, k); c.z = lerp(c.z, c.tz, k); c.shake = Math.max(0, c.shake - dt * 1.6); const sh = st.reduced ? 0 : c.shake * c.shake * 0.5;
    // on an upright phone the picture is narrow: open the lens so that the same width stays visible
    const half = Math.tan(c.wide * Math.PI / 360), fov = asp < 1 ? Math.min(78, Math.atan(half / asp * 0.92) * 360 / Math.PI) : c.fov; if (Math.abs(st.camera.fov - fov) > 0.05 || st.camera.aspect !== asp) { st.camera.fov = fov; st.camera.aspect = asp; st.camera.updateProjectionMatrix(); } st.px = 2 * c.dist * Math.tan(fov * Math.PI / 360) / innerHeight;
    const cp = Math.cos(c.pitch), y = c.y + Math.sin(c.pitch) * c.dist; st.camera.position.set(c.x + Math.sin(c.yaw) * cp * c.dist + (Math.random() - 0.5) * sh, y + (Math.random() - 0.5) * sh, c.z + Math.cos(c.yaw) * cp * c.dist); st.camera.lookAt(c.x, c.y, c.z);
    st.sun.target.position.set(c.x, c.y, c.z); st.sun.position.set(c.x + st.sunOff.x, c.y + st.sunOff.y, c.z + st.sunOff.z); return st;
  }
  const api = {
    shown: () => !!now?.on, get engine() { return now; }, frame, wants: () => !!now?.game.wants?.(),
    show() { if (!now || now.on) return; loose(); now.on = true; SOLID.envMapIntensity = ROOM_LIGHT; root.classList.remove('hidden'); document.body.classList.add('in-stage'); app.music?.(false); document.activeElement?.blur?.(); },
    hide() { if (!now?.on) return; loose(); now.on = false; SOLID.envMapIntensity = 1; root.classList.add('hidden'); document.body.classList.remove('in-stage'); shut(); app.music?.(true); },
    update(g, pub, mine) { if (!now) return; now.g = mine || g; now.me = mine ? mine.me : -1; root.classList.toggle('watching', now.me < 0); now.game.update(now.g, pub); if (!now.ended) for (const A of now.people || []) if (now.g.out?.[A.i] && !A.hidden) A.show(false); if (menuOpen) drawMenu(); }, live(p, a) { now?.game.live?.(p, a); }, extra(x) { now?.game.extra?.(x); }, stop,
    // the last round is over: let the winners jump for a moment, then go back to the table
    end(g, pub, done) { const st = now; if (!st || st.ended) return; st.ended = true; st.g = g; const wait = st.game.over?.(g, pub), go = () => { if (now !== st) return; clearTimeout(st.endT); st.hold = null; finale(st, pub, done); }; if (typeof wait === 'function' && st.on) { st.hold = { fn: wait, go }; st.endT = setTimeout(go, 9000); } else go(); },
  };
  function finale(st, pub, done) { const won = (pub.winners || []).map(s => pub.players.indexOf(s)).filter(i => i >= 0), alone = pub.players.length < 2, me = st.me; for (const i of won) { const a = st.people[i]; if (a) { a.cheer = !a.sit; a.stun = 0; a.slide = false; a.goal = st.cam.yaw; } } st.party = won.filter(i => st.people[i] && !st.people[i].hidden); if (won.length) { st.sfx.win(); st.say(alone ? 'Well done!' : won.includes(me) ? 'You win!' : won.length > 2 ? 'What a team!' : `${won.map(i => st.ctx.name(i)).join(' & ')} won!`, '', 0, 'win'); } st.game.party?.(won); st.endT = setTimeout(done, st.on ? 4200 : 300); }
  return { load: () => Promise.resolve(), open, frame: (dt, t) => (now?.on ? frame(dt, t) : null), on: () => !!now?.on, get engine() { return now; } };
}
