// Musical Chairs on the phone: a round carpet that turns while the band plays, a rope round the chairs, and one chair too few.
// The server stops the music (nobody knows when) and gives a chair to the first one who reaches it. This file plays the tune, too.
import { THREE, batch, label, mat, clamp, lerp } from '../stage.js?v=26';
import { shoving } from './action.js?v=26';
import { listed } from './kit.js?v=26';
export const stage = true;
const PI = Math.PI, TURN = 0.42, CLOTH = ['#d3322f', '#2f8a4e', '#f0a51e', '#3f7fd0', '#8a4fc0', '#e0608a', '#1f8f95', '#c9702a', '#5a6fd0'];

// a small band: tune, bass and sleigh bells. stop() cuts it off in the middle of a note, which is the whole point
function band(sound) {
  let bus = null, at = 0, k = 0, song = null, beat = 0.3, sum = 0; const list = sound.carols();
  const note = (f, t, d, type, v) => { const a = sound.ctx(), o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(bus); o.start(t); o.stop(t + d + 0.03); };
  const bell = (t, v) => { const a = sound.ctx(); for (const f of [5200, 6700, 8100]) { const o = a.createOscillator(), g = a.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); o.connect(g).connect(bus); o.start(t); o.stop(t + 0.07); } };
  return {
    playing: () => !!song, beat: () => (bus ? Math.max(0, 1 - ((sound.ctx().currentTime * 1 / beat) % 1)) : 0),
    start(i, fast) { this.stop(false); const c = list[(i - 1) % list.length]; if (!c) return; song = c; beat = c.beat * fast; k = 0; sum = 0; if (!sound.on()) return; const a = sound.ctx(); bus = a.createGain(); bus.gain.value = 1; bus.connect(a.destination); at = a.currentTime + 0.08; },
    stop(scratch) { song = null; if (!bus) return; const a = sound.ctx(), b = bus; bus = null; b.gain.setValueAtTime(b.gain.value, a.currentTime); b.gain.linearRampToValueAtTime(0, a.currentTime + 0.025); setTimeout(() => b.disconnect(), 300); return scratch; },
    skip() { if (!bus) return; const a = sound.ctx(), t = a.currentTime; bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(0, t + 0.01); bus.gain.setValueAtTime(1, t + 0.42); },
    update() { if (!song || !bus) return; const a = sound.ctx(); while (at < a.currentTime + 0.25) { const [f, d] = song.notes[k % song.notes.length], len = d * beat; if (f) { note(f, at, len * 1.25, 'triangle', 0.085); note(f * 2, at, len * 0.7, 'sine', 0.028); } if (Math.abs(sum - Math.round(sum)) < 0.01) { const b = Math.round(sum); note((f || 392) / (b % 2 ? 3 : 4), at, 0.16, 'triangle', b % 2 ? 0.05 : 0.09); bell(at, 0.0042); } sum += d; at += len; k++; } },
  };
}

export default (st, ctx) => {
  const { scene, fx, sfx, cam } = st, music = band(ctx.sound); let v = null, round = 0, phase = '', chairs = [], ring = null, rope = [], ropeK = 0, R = { c: 1, r: 2, o: 4 }, turn = 0, asked = 0, stopAt = 0, heard = -1, wasSat = new Set();
  scene.background = new THREE.Color('#5a2433'); scene.fog = new THREE.Fog('#5a2433', 24, 50); st.hemi.color.set('#fff0dc'); st.hemi.groundColor.set('#b06a4a'); st.hemi.intensity = 1; st.sun.intensity = 2.2; st.sunOff.set(5, 14, 6); st.shadow(9);
  let up = st.tall; st.turn = (t) => { up = t; }; const D = (w) => (up ? (w + 0.7) / 0.707 + 2.4 : w * 1.12 + 2); Object.assign(cam, { dist: 17, pitch: 0.98, wide: 42, fov: 40, ease: 4 }); st.px = 0.03; cam.look(0, 0, 0.4, true);
  st.pad([{ id: 'push', icon: '✋', label: 'Shove', key: ' ', key2: 'e', big: true }]);
  const people = st.crew(), me = people[ctx.me()] || null, shove = shoving(st, { people, me, power: 7.5, up: 2.6, cool: 1.4, may: () => !!me && v && v.up[me.i] && !me.sit && v.phase !== 'show' });

  // ───────── the hall ─────────
  { const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d'); for (let r = 0; r < 16; r++) for (let c = 0; c < 4; c++) { const x = c * 128 + (r % 2) * 64; g.fillStyle = ['#a8683c', '#9c5f36', '#b27242', '#a2643a'][(r * 3 + c * 5) % 4]; g.fillRect(x, r * 32, 128, 32); g.fillRect(x - 512, r * 32, 128, 32); g.fillStyle = 'rgba(50,20,8,.35)'; g.fillRect(x, r * 32, 128, 2); g.fillRect(x, r * 32, 2, 32); } const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-PI / 2), mat({ map: t, roughness: 0.65 })); floor.receiveShadow = true; scene.add(floor);
    const b = batch(), C = ['#ffd76a', '#ff8a70', '#8fe0a8', '#9cc9ff'];
    // the back of the hall: a stage with a curtain, the gramophone, a tree, and a bench for people who are out
    b.box(26, 6, 0.4, '#7c3040', 0, 3, -10.4); for (let i = 0; i < 16; i++) b.cyl(0.42, 0.42, 5.4, i % 2 ? '#b03a48' : '#9c2f3e', -8.2 + i * 1.1, 2.7, -10, { seg: 10 }); b.box(20, 0.5, 0.7, '#e0a63e', 0, 5.4, -9.9); b.rbox(12, 0.5, 3, 0.1, '#8a4c2c', 0, 0.2, -8.4); for (let i = 0; i < 24; i++) b.sph(0.11, C[i % 4], -6 + i * 0.52, 0.5, -6.86, { m: 'glow', seg: 8 });
    b.at(3.6, 0.45, -8, -0.5, () => { b.rbox(1.5, 0.9, 1.3, 0.08, '#6b3f24', 0, 0.45, 0); b.cyl(0.55, 0.55, 0.06, '#22202c', 0, 0.94, 0, { seg: 26 }); b.cyl(0.18, 0.18, 0.07, '#d3322f', 0, 0.95, 0, { seg: 14 }); b.rod([0.5, 0.95, -0.5], [0.35, 1.9, -0.45], 0.06, '#e0a63e'); b.cyl(0.85, 0.12, 1.1, '#e8b04a', 0.1, 2.35, -0.15, { rx: 0.9, rz: 0.3, seg: 18 }); });
    b.at(-4.4, 0.45, -8.4, 0, () => { b.cyl(0.18, 0.22, 0.6, '#5b3a26', 0, 0.3, 0, { seg: 8 }); [[1.4, 1.7, 1.3], [1.1, 1.5, 2.3], [0.75, 1.3, 3.2]].forEach(([r, h, y]) => b.cone(r, h, '#2c7a50', 0, y, 0, { seg: 12 })); for (let i = 0; i < 14; i++) { const a = i * 2.4, y = 0.9 + i * 0.2, r = 1.25 - i * 0.075; b.sph(0.1, C[i % 4], Math.cos(a) * r, y, Math.sin(a) * r, { m: 'glow', seg: 7 }); } b.sph(0.25, '#ffe08a', 0, 4, 0, { m: 'glow', seg: 8 }); });
    for (let i = 0; i < 30; i++) { const x = -9 + i * 0.62; b.sph(0.1, C[i % 4], x, 5 - Math.abs(Math.sin(i / 29 * PI * 3)) * 0.8, -9.5, { m: 'glow', seg: 7 }); }
    b.done(scene); }
  const carpet = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 768; const g = cv.getContext('2d'), c = 384; const disc = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(c, c, r, 0, 7); g.fill(); }; disc(382, '#8c1f2c'); disc(366, '#f0b64a'); disc(356, '#c32f36'); for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI; g.save(); g.translate(c + Math.cos(a) * 300, c + Math.sin(a) * 300); g.rotate(a); g.fillStyle = i % 2 ? '#f6dfae' : '#e8893a'; g.beginPath(); g.moveTo(-34, 0); g.lineTo(0, -20); g.lineTo(34, 0); g.lineTo(0, 20); g.fill(); g.restore(); } disc(236, '#8c1f2c'); disc(228, '#2c6e52'); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; g.strokeStyle = 'rgba(255,240,210,.5)'; g.lineWidth = 6; g.beginPath(); g.moveTo(c + Math.cos(a) * 60, c + Math.sin(a) * 60); g.lineTo(c + Math.cos(a) * 205, c + Math.sin(a) * 205); g.stroke(); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-PI / 2), mat({ map: t, roughness: 0.95 })); m.position.y = 0.02; m.receiveShadow = true; scene.add(m); return m; })();

  const chair = (i) => { const g = new THREE.Group(), b = batch(), c = CLOTH[i % CLOTH.length]; for (const x of [-0.27, 0.27]) { b.box(0.07, 0.45, 0.07, '#8a5630', x, 0.22, 0.24); b.box(0.07, 1.12, 0.07, '#8a5630', x, 0.56, -0.26); } b.rbox(0.66, 0.1, 0.62, 0.04, '#a86c3c', 0, 0.45, 0); b.rbox(0.58, 0.12, 0.54, 0.05, c, 0, 0.54, 0.01); for (const y of [0.78, 1.02]) b.box(0.52, 0.12, 0.05, '#a86c3c', 0, y, -0.26); b.sph(0.06, '#f0b64a', -0.27, 1.15, -0.26, { seg: 8 }); b.sph(0.06, '#f0b64a', 0.27, 1.15, -0.26, { seg: 8 }); b.done(g); scene.add(g); return g; };
  const note = (() => { const list = []; return { add() { const l = label(['♪', '♫', '♬'][Math.floor(Math.random() * 3)], { color: '#ffe08a', back: '', size: 0.9 }); l.position.set(3.4 + Math.random() * 0.8, 3, -7.6); l.userData.t = 0; scene.add(l); list.push(l); }, update(dt) { for (let i = list.length - 1; i >= 0; i--) { const l = list[i]; l.userData.t += dt; l.position.y += dt * 1.3; l.position.x += Math.sin(l.userData.t * 4 + i) * dt * 0.9; l.material.opacity = clamp(2.2 - l.userData.t); if (l.userData.t > 2.2) { l.removeFromParent(); l.material.map.dispose(); l.material.dispose(); list.splice(i, 1); } } } }; })();
  const place = (i) => { const n = chairs.length; if (n < 2) return [0, 0, 0]; const a = i / n * 2 * PI + 0.3; return [Math.sin(a) * R.c, Math.cos(a) * R.c, a]; };

  function build() {                                                                 // a new round: fewer chairs, a smaller carpet
    const n = v.seat.length; while (chairs.length > n) { const c = chairs.pop(); fx.burst(c.position.x, 0.6, c.position.z, { n: 14, color: '#c98d4e' }); c.removeFromParent(); } while (chairs.length < n) chairs.push(chair(chairs.length)); R.c = n < 2 ? 0 : Math.max(0.72, n * 1.0 / (2 * PI)); R.r = R.c + 1.2; R.o = R.r + 1.75 + Math.min(0.5, n * 0.06);
    chairs.forEach((c, i) => { const [x, z, a] = place(i); c.position.set(x, 0, z); c.rotation.y = a; c.scale.setScalar(1); }); carpet.scale.setScalar(R.o + 0.25); rope.forEach(o => o.removeFromParent()); rope = [];
    { const g = new THREE.Group(), b = batch(), k = Math.max(6, Math.round(R.r * 2.6)); let old = null; for (let i = 0; i <= k * 4; i++) { const a = i / (k * 4) * 2 * PI, y = 0.72 - (i % 4 === 2 ? 0.16 : i % 4 ? 0.12 : 0), p = [Math.sin(a) * R.r, y, Math.cos(a) * R.r]; if (old) b.rod(old, p, 0.045, '#d3322f', { seg: 6 }); old = p; if (i % 4 === 0 && i < k * 4) { b.cyl(0.05, 0.05, 0.8, '#e8b04a', p[0], 0.4, p[2], { seg: 8 }); b.sph(0.09, '#e8b04a', p[0], 0.84, p[2], { seg: 8 }); b.cyl(0.14, 0.16, 0.05, '#e8b04a', p[0], 0.03, p[2], { seg: 10 }); } } b.done(g); scene.add(g); rope.push(g); }
    const l = v.order.filter(i => v.up[i]); l.forEach((i, k) => { const A = people[i], a = k / l.length * 2 * PI + 0.2, r = (R.r + R.o) / 2; A.sit = A.cheer = false; A.place(Math.sin(a) * r, 0.03, Math.cos(a) * r, a + PI / 2); A.show(true); if (phase) fx.burst(A.x, 0.5, A.z, { n: 6 }); }); wasSat = new Set(); asked = 0; ropeK = 0; turn = 0; bench();
    if (me && v.up[me.i]) st.tip(v.round === 1 ? 'Stay on the carpet. When the music stops, run to a chair!' : ''); else if (me) st.tip('You are out. Watch them fight over it!');
  }
  function bench() { let k = 0; people.forEach((A, i) => { if (v.out[i]) { A.show(false); return; } if (v.up[i]) return; if (!v.lost.includes(i) || v.phase !== 'show') { A.place(-1.9 + k * 0.95 + (k > 3 ? 0.4 : 0), 0.16, -6.95, 0); A.sit = true; A.stun = 0; A.cheer = false; } k++; }); }
  const reach = () => D(R.o * 2);

  function update(g) {
    const first = !v; v = g; if (first) { heard = g.n; } if (g.round !== round) { round = g.round; build(); phase = 'walk'; music.stop(); st.cd = undefined; if (first) cam.dist = reach(); st.say(first ? 'Musical Chairs' : g.seat.length > 1 ? `${g.seat.length} chairs left` : 'The last chair!', first ? `${g.seat.length + 1} people, ${g.seat.length} chairs` : '', 1700); }
    for (const e of g.log) if (e.n > heard) { if (e.k === 'trick') { music.skip(); sfx.noise(0.3, 1800, 0.1, 3, 500); } if (e.k === 'quit') people[e.p].show(false); } heard = g.n;
    g.seat.forEach((p, i) => { if (p === null || wasSat.has(p)) return; wasSat.add(p); const A = people[p], [x, z, a] = place(i); A.place(x, 0.12, z, a); A.sit = true; fx.burst(x, 0.8, z, { n: 12, color: ['#ffe08a', '#ffffff'] }); if (p === ctx.me()) { sfx.good(); st.say('Got one!', '', 900); st.tip(''); } else sfx.land(); });
    if (g.phase !== phase) {
      if (g.phase === 'grab') { music.stop(); stopAt = performance.now(); sfx.noise(0.25, 2600, 0.16, 4, 300); sfx.thud(); cam.shake = 0.6; st.say(me && g.up[me.i] ? 'Sit down!' : 'The music stopped!', '', 1100, 'go'); st.tip(''); }
      if (g.phase === 'show') { music.stop(); const names = g.lost.map(i => ctx.name(i)); for (const i of g.lost) { people[i].stun = 3; fx.burst(people[i].x, 1.2, people[i].z, { n: 16, color: '#c9d6ff' }); } const mine = g.lost.includes(ctx.me()); st.say(!names.length ? 'Nobody sat down!' : mine ? 'No chair for you!' : `${listed(names)} ${names.length > 1 ? 'are' : 'is'} out`, !names.length ? 'Again!' : '', 2400, mine ? 'bad' : ''); mine ? sfx.bad() : sfx.good(); }
      phase = g.phase;
    }
    st.crewLine((i) => (g.out[i] ? null : { dim: !g.up[i], on: g.seat.includes(i), note: g.up[i] && g.seat.includes(i) ? '✓' : '' })); st.button('push', { hidden: !me || !g.up[me.i] });
  }

  function frame(dt, T) {
    if (!v) return; const t = ctx.now(), walk = v.phase === 'walk', on = walk && st.countdown(v.t0, 'Go!'), free = v.phase === 'grab';
    if (on && !music.playing()) music.start(v.song, Math.max(0.62, 1 - v.round * 0.045)); music.update(); if (on) { turn += dt; if (Math.random() < dt * 2.2) note.add(); } note.update(dt); carpet.rotation.y = lerp(carpet.rotation.y, carpet.rotation.y + (on ? TURN * dt : 0), 1);
    ropeK = lerp(ropeK, walk ? 0 : 1, Math.min(1, dt * 9)); rope.forEach(g => { g.position.y = -ropeK * 1.05; g.visible = ropeK < 0.97; }); people.forEach(A => { A.tagK = A.sit && A !== me ? 0.001 : 1; }); chairs.forEach((c, i) => { const s = free && v.seat[i] === null ? 1 + Math.sin(T * 13) * 0.05 : 1; c.scale.set(s, s, s); });
    if (me && v.up[me.i] && !me.sit) {
      if (on) { const a = TURN * dt, x = me.x * Math.cos(a) + me.z * Math.sin(a), z = -me.x * Math.sin(a) + me.z * Math.cos(a); me.x = x; me.z = z; }      // the carpet carries you along
      if ((on || free) && st.input.hit('push')) shove.push();
      st.walk(me, dt, { speed: on || free ? 4.6 : 0, accel: 13, ground: () => 0.03, solids: (x, z) => { const d = Math.hypot(x, z) || 1e-3, lo = walk ? R.r + 0.34 : 0, hi = R.o + (free ? 0.6 : 0), k = clamp(d, lo, hi) / d; return [x * k, z * k]; } }); if (!(on || free)) { me.vx = me.vz = 0; if (walk) me.goal = Math.atan2(me.x, me.z) + PI / 2; }
      if (free) { let best = 0.86, hit = -1; v.seat.forEach((p, i) => { if (p !== null) return; const [x, z] = place(i), d = Math.hypot(me.x - x, me.z - z); if (d < best) { best = d; hit = i; } }); if (hit >= 0 && T - asked > 0.22 && me.stun <= 0) { asked = T; ctx.act({ k: 'sit', i: hit, n: Math.round(T * 10) }); } }
      if (on || free) st.sendMe(me, v.t0, (me.air ? 1 : 0) | (me.stun > 0 ? 2 : 0));
    }
    people.forEach((A, i) => { if (A === me || A.hidden || A.sit || !v.up[i]) { if (A.sit) { A.v = 0; A.ground = 0.03; } return; } if (on || free) { const bits = A.follow((t - v.t0) / 1000 - 0.13, dt); A.air = !!(bits & 1); if (bits & 2 && A.stun <= 0) A.stun = 0.2; A.ground = 0.03; } else A.v = lerp(A.v, 0, dt * 9); });
    cam.dist = lerp(cam.dist, st.ended ? 10 : reach(), Math.min(1, dt * 2)); const w = st.ended && v.over?.length ? people[v.over[0]] : null; cam.look(w ? w.x : me && v.up[me.i] ? me.x * 0.12 : 0, 0.2, (w ? w.z : me && v.up[me.i] ? me.z * 0.1 : 0) + 0.3);
    st.top(v.seat.length > 1 ? `Round ${v.round} · ${v.seat.length} chairs` : 'The last chair', free ? v.until : 0, 3);
  }
  return { update, frame, live(p, a) { if (a[0] === 0) st.hearPos(p, a); else shove.hear(p, a); }, over(g) { music.stop(); st.tip(''); v = { ...v, ...g }; for (const i of g.over || []) { people[i].sit = false; people[i].place(0, 0.03, 1.1, 0); } }, wants: () => !!v && !!me && v.up[me.i], stop() { music.stop(); }, refused: () => false };
};
export const result = (g) => ({ title: g.over?.length > 1 ? 'Nobody wanted the last chair!' : '' });
