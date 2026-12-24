// Floor Is Lava on the phone: presents floating in lava, giant snowballs from the sky, and everybody shoving everybody.
// Every phone builds the same level from the round's seed number and moves its own character. Falling in is reported to the server.
import { THREE, batch, label, dispose, mat, clamp, lerp } from '../stage.js?v=26';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { level, lavaAt, LEN, HALF } from '../shared/lava.js';
import { listed, signed } from './kit.js?v=26';
export const stage = true;
const PAPER = ['#d42f33', '#1f8f4c', '#2f7fd0', '#f2a71b', '#8a45c4'], GIFT = { wings: ['🚀', 'Double jump!', '#7fd0ff'], shield: ['🛡️', 'Lava shield!', '#9be37a'], push: ['💥', 'Mega shove!', '#ffb14a'] }, WARN = 2.6, FALL = 1.25;

export default (st, ctx) => {
  const { scene, fx, sfx, cam } = st, people = st.crew(), me = st.people[ctx.me()] || null; let g = null, L = null, world = null, round = 0, seen = [], alive = false, power = {}, near = -1, phase = '', watch = -1, box, ribbon, rocks = [], gifts = [], lavaY = -0.35;
  scene.background = new THREE.Color('#4a1420'); scene.fog = new THREE.Fog('#4a1420', 24, 52); st.hemi.color.set('#ffe3d2'); st.hemi.groundColor.set('#ff5a20'); st.hemi.intensity = 1.1; st.sun.intensity = 2.4; (st.turn = (tall) => Object.assign(cam, tall ? { dist: 17.5, pitch: 0.92, wide: 42, fov: 40 } : { dist: 20.5, pitch: 0.86, wide: 42, fov: 40 }))(st.tall);
  st.pad([{ id: 'push', icon: '✋', label: 'Shove', key: 'e', key2: 'f' }, { id: 'jump', icon: '⤒', label: 'Jump', key: ' ', big: true }]);

  // the lava: dark plates with glowing cracks in between (every point of the picture asks which two plates are nearest)
  function cracks(cells, hot, warm, dark, seed) {
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const q = c.getContext('2d'), img = q.createImageData(N, N), pts = Array.from({ length: cells }, (_, i) => [((i * 0.754877 + seed) % 1) * N, ((i * 0.569840 + seed * 0.7) % 1) * N]), mixTo = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 1e9, b = 1e9; const wx = x + Math.sin(y * 0.0982) * 7, wy = y + Math.sin(x * 0.0982) * 7; for (const p of pts) { let dx = Math.abs(wx - p[0]) % N, dy = Math.abs(wy - p[1]) % N; if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy; const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      const e = Math.sqrt(b) - Math.sqrt(a), k = e < 1.4 ? 0 : Math.min(1, (e - 1.4) / 11), col = k < 0.35 ? mixTo(hot, warm, k / 0.35) : mixTo(warm, dark, (k - 0.35) / 0.65), i = (y * N + x) * 4; img.data.set([col[0], col[1], col[2], 255], i); }
    q.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  const t1 = cracks(15, [255, 176, 62], [226, 74, 14], [116, 20, 12], 0.13), t2 = cracks(9, [255, 150, 50], [90, 20, 4], [0, 0, 0], 0.61); t1.repeat.set(9, 9); t2.repeat.set(6, 6);
  const flat = new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), lava = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: t1 })), shine = new THREE.Mesh(flat.clone(), new THREE.MeshBasicMaterial({ map: t2, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(lava, shine);
  { const b = batch(), C = PAPER; for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + 0.2, r = 19 + (i * 7) % 6, h = 2 + (i * 5) % 6, w = 2.4 + (i % 3) * 0.7; b.at(Math.cos(a) * r, -1, Math.sin(a) * r, a * 2, () => { b.rbox(w, h, w, 0.12, C[i % 5], 0, h / 2, 0); b.box(0.36, h + 0.04, w + 0.04, '#fff6e0', 0, h / 2, 0); b.box(w + 0.04, h + 0.04, 0.36, '#fff6e0', 0, h / 2, 0); }); } b.done(scene, { cast: false }); }
  // one present, drawn many times: the box in its own colour and a ribbon with a bow
  const boxGeo = new RoundedBoxGeometry(HALF * 2, 3.4, HALF * 2, 2, 0.14).translate(0, -1.7, 0), bow = (() => { const w = HALF * 2 + 0.03, a = [new THREE.BoxGeometry(0.34, 3.43, w).translate(0, -1.69, 0), new THREE.BoxGeometry(w, 3.43, 0.34).translate(0, -1.69, 0)]; return mergeGeometries(a); })();
  const ringGeo = new THREE.RingGeometry(0.72, 1.05, 30).rotateX(-Math.PI / 2), ballGeo = new THREE.IcosahedronGeometry(0.95, 2), snow = mat({ color: '#eef5ff', roughness: 0.7 }), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), v4 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);

  function build() {
    if (world) { world.removeFromParent(); dispose(world); for (const o of gifts) { o.icon.removeFromParent(); o.icon.material.map.dispose(); o.icon.material.dispose(); } } world = new THREE.Group(); scene.add(world); L = level(g.seed, g.round); const n = L.tiles.length;
    box = new THREE.InstancedMesh(boxGeo.clone(), mat({ roughness: 0.7 }), n); ribbon = new THREE.InstancedMesh(bow.clone(), mat({ color: '#ffe9bd', roughness: 0.6 }), n); for (const o of [box, ribbon]) { o.castShadow = !st.lite || o === box; o.receiveShadow = true; o.frustumCulled = false; world.add(o); }
    const c = new THREE.Color(); L.tiles.forEach((t, i) => { box.setColorAt(i, c.set(PAPER[t.look])); t.sin = Math.sin(t.turn); t.cos = Math.cos(t.turn); }); rocks = []; gifts = L.gifts.map((q, i) => { const [icon, , color] = GIFT[q.kind], group = new THREE.Group(), b = batch(); b.rbox(0.62, 0.5, 0.62, 0.06, color, 0, 0, 0); b.box(0.13, 0.52, 0.64, '#ffffff', 0, 0, 0); b.box(0.64, 0.52, 0.13, '#ffffff', 0, 0, 0); b.done(group); group.visible = false; world.add(group); const s = label(icon, { back: '#ffffff', size: 0.6 }); s.visible = false; scene.add(s); return { ...q, i, group, icon: s }; });
    L.rocks.forEach(r => { r.done = false; }); people.forEach((A, i) => { const s = L.tiles[L.starts[i % L.starts.length]]; A.show(!g.out[i]); A.place(s.x, s.y, s.z, Math.atan2(-s.x, -s.z)); A.cheer = false; A.fallen = false; }); alive = !!me && !g.out[ctx.me()]; power = {}; watch = -1; seen = g.fell.map(() => false); st.button('push', { icon: '✋', label: 'Shove', glow: false });
    if (me) cam.look(me.x, 1, me.z, true); else cam.look(0, 1, 0, true);
  }
  const drop = (T, t) => (t < T.gone ? 0 : Math.min(6, (t - T.gone) * (0.8 + (t - T.gone) * 2.2)));
  function tileAt(x, z, t, pad = 0.14) { let hit = null, top = -99; for (const T of L.tiles) { const dx = x - T.x, dz = z - T.z; if (dx * dx + dz * dz > 4) continue; const u = Math.abs(dx * T.cos - dz * T.sin), v = Math.abs(dx * T.sin + dz * T.cos); if (u > HALF + pad || v > HALF + pad) continue; const y = T.y - drop(T, t); if (y > top) { top = y; hit = T; } } return hit && top > lavaY - 1 ? [top, hit] : null; }
  function splash(A) { fx.burst(A.x, lavaY + 0.1, A.z, { n: 26, color: ['#ffd23c', '#ff7a1c', '#e8390c'], speed: 3.6, up: 6.5, size: 1.5, max: 1 }); sfx.splash(); A.fallen = true; A.show(false); }
  function fall() { if (power.shield) { power.shield = false; me.vy = 14.5; me.air = true; me.y = lavaY + 0.1; sfx.hop(); fx.burst(me.x, lavaY + 0.2, me.z, { n: 20, color: ['#9be37a', '#ffffff'], up: 5 }); st.say('Saved!', '', 800); return; }
    alive = false; seen[ctx.me()] = true; splash(me); cam.shake = 1; ctx.act({ k: 'fell' }); st.say('Splash!', people.length > 1 ? 'You are watching now' : '', 1700, 'bad'); }
  const hurl = (dx, dz, power, up, stun) => { me.vx = dx * power; me.vz = dz * power; me.vy = up; me.air = true; me.stun = stun; me.y += 0.05; };
  function shove() {
    const mega = power.push, dx = Math.sin(me.goal), dz = Math.cos(me.goal), reach = mega ? 3.4 : 2; power.push = false; me.arm('push', 0.34); if (!me.air) { me.vx += dx * 3.4; me.vz += dz * 3.4; } sfx.whoosh(); st.shout([1, Math.round(dx * 100), Math.round(dz * 100), mega ? 1 : 0]); st.button('push', { cool: 1.3, icon: '✋', label: 'Shove', glow: false });
    for (const A of people) if (A !== me && !A.fallen && !A.hidden) { const x = A.x - me.x, z = A.z - me.z, d = Math.hypot(x, z); if (d < reach && Math.abs(A.y - me.y) < 1.6 && (x * dx + z * dz) / (d || 1) > 0.15) { sfx.hit(); fx.burst(A.x, A.y + 0.9, A.z, { n: 10, color: '#ffffff', speed: 3, up: 2 }); } } if (mega) { fx.burst(me.x + dx, me.y + 0.8, me.z + dz, { n: 22, color: ['#ffb14a', '#fff2c0'], speed: 6, up: 2 }); cam.shake = 0.5; }
  }
  function live(p, a) {
    if (a[0] === 0) { st.hearPos(p, a); return; } const A = people[p]; if (a[0] !== 1 || !A) return; A.arm('push', 0.34); if (!alive || !me) return; const dx = a[1] / 100, dz = a[2] / 100, mega = a[3], x = me.x - A.x, z = me.z - A.z, d = Math.hypot(x, z);
    if (d < (mega ? 3.6 : 2.2) && Math.abs(A.y - me.y) < 1.7 && (x * dx + z * dz) / (d || 1) > 0.1) { hurl(dx, dz, mega ? 13 : 8.2, mega ? 6.5 : 3.6, 0.38); sfx.hit(); cam.shake = 0.6; fx.burst(me.x, me.y + 0.9, me.z, { n: 12, speed: 3 }); ctx.say(p, 'Hehe!'); }
  }
  function frame(dt, T) {
    if (!g) return; const t = (ctx.now() - g.t0) / 1000, run = g.phase === 'run', going = run && st.countdown(g.t0, 'Jump!'); lavaY = lavaAt(run ? t : LEN); lava.position.y = lavaY; shine.position.y = lavaY + 0.03; t1.offset.set(T * 0.012, T * 0.009); t2.offset.set(-T * 0.02, T * 0.014);
    if (run && Math.random() < dt * (st.lite ? 5 : 9)) { const c = me && alive ? me : cam; fx.one({ x: c.x + (Math.random() - 0.5) * 20, y: lavaY, z: c.z + (Math.random() - 0.5) * 20, vx: 0, vz: 0, vy: 1.5 + Math.random() * 2, g: -0.5, color: Math.random() < 0.5 ? '#ffb02e' : '#ff6a1a', size: 0.8, max: 1.5 }); }
    L.tiles.forEach((o, i) => { const left = o.gone - t, shake = going && left < WARN && left > -0.5 ? (1 - left / WARN) * 0.055 : 0, y = o.y - (going ? drop(o, t) : 0) + Math.sin(T * 1.3 + i) * 0.03; e4.set(Math.sin(T * 31 + i) * shake, o.turn, Math.cos(T * 27 + i) * shake); m4.compose(v4.set(o.x, y, o.z), q4.setFromEuler(e4), one); box.setMatrixAt(i, m4); ribbon.setMatrixAt(i, m4); }); box.instanceMatrix.needsUpdate = ribbon.instanceMatrix.needsUpdate = true;
    // giant snowballs: a ring on the present shows where the next one lands
    if (going) for (const r of L.rocks) { if (r.done || t < r.t - FALL) continue; if (t < r.t) { if (!r.ball) { r.ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#23122e', transparent: true, opacity: 0.8, depthWrite: false })); r.ring.renderOrder = 3; r.ball = new THREE.Mesh(ballGeo, snow); r.ball.castShadow = true; world.add(r.ring, r.ball); } const k = 1 - (r.t - t) / FALL, on = tileAt(r.x, r.z, t, 0.3); r.ring.position.set(r.x, (on ? on[0] : lavaY) + 0.05, r.z); r.ring.scale.setScalar(1.9 - k * 0.85); r.ball.position.set(r.x, lerp(16, (on ? on[0] : lavaY) + 0.8, k * k), r.z); r.ball.rotation.set(T * 3, 0, T * 2); continue; }
      r.done = true; if (!r.ball) continue; const p = r.ball.position; fx.burst(p.x, p.y - 0.4, p.z, { n: 20, color: ['#ffffff', '#dcecff'], speed: 5, up: 4, size: 1.6 }); r.ball.removeFromParent(); r.ring.removeFromParent(); r.ring.material.dispose(); const d = me && alive ? Math.hypot(me.x - r.x, me.z - r.z) : 9; if (d < 9) { sfx.thud(); cam.shake = Math.max(cam.shake, 0.85 - d * 0.08); } if (alive && me && d < 1.5 && Math.abs(me.y - (p.y - 0.8)) < 1.7) { const a = d > 0.1 ? Math.atan2(me.x - r.x, me.z - r.z) : me.goal; hurl(Math.sin(a), Math.cos(a), 8.5, 6, 0.6); sfx.hit(); } }
    for (const o of gifts) { const who = g.took?.[o.i], T0 = L.tiles[o.tile], on = going && t > o.t && t < T0.gone && who === undefined && !o.mine; if (o.group.visible !== on) { o.group.visible = o.icon.visible = on; if (on) fx.burst(T0.x, T0.y + 0.8, T0.z, { n: 8, color: GIFT[o.kind][2] }); } if (!on) continue; const y = T0.y + 0.62 + Math.sin(T * 3 + o.i) * 0.1; o.group.position.set(T0.x, y, T0.z); o.group.rotation.y = T * 1.6; o.icon.position.set(T0.x, y + 0.75, T0.z);
      if (alive && me && Math.hypot(me.x - T0.x, me.z - T0.z) < 0.85 && Math.abs(me.y - T0.y) < 1.3) { o.mine = true; ctx.act({ k: 'gift', i: o.i }); power[o.kind] = true; sfx.pick(); st.say(GIFT[o.kind][1], '', 1100); fx.burst(me.x, me.y + 1, me.z, { n: 16, color: [GIFT[o.kind][2], '#ffffff'] }); if (o.kind === 'push') st.button('push', { icon: '💥', label: 'Mega!', glow: true }); } }
    // my own character
    if (me && alive) {
      const ground = (x, z) => tileAt(x, z, going ? t : 0)?.[0] ?? null;
      if (going) {
        const want = st.input.hit('jump'), can = !me.air || me.coyote > 0; if (want && me.air && !can && power.wings) { power.wings = false; me.vy = 9.6; me.squash = -0.14; sfx.hop(); fx.burst(me.x, me.y, me.z, { n: 12, color: ['#7fd0ff', '#ffffff'], up: -1 }); } else if (want && can && me.stun <= 0) { me.vy = 8.6; me.air = true; me.coyote = 0; me.squash = -0.14; sfx.jump(); }
        if (st.input.hit('push') && me.stun <= 0) shove(); st.walk(me, dt, { speed: 5.2, ground }); if (me.y < lavaY - 0.05) fall();
        const T0 = tileAt(me.x, me.z, t); if (alive && T0 && !me.air && T0[1].gone - t < WARN && T0[1] !== near) { near = T0[1]; sfx.warn(); } if (alive) st.sendMe(me, g.t0, (me.air ? 1 : 0) | (me.stun > 0 ? 2 : 0) | (power.shield ? 4 : 0));
      } else { me.goal = Math.atan2(-me.x, -me.z); me.y = ground(me.x, me.z) ?? me.y; me.ground = me.y; }
    }
    people.forEach((A, i) => { if (A === me || A.fallen || A.hidden) return; if (going) { const bits = A.follow(t - 0.14, dt); A.air = !!(bits & 1); if (bits & 2 && A.stun <= 0) A.stun = 0.2; const on = tileAt(A.x, A.z, t); A.ground = on ? on[0] : -99; } });
    // the camera stays with me, or with somebody who is still standing
    if (me && (alive || !people.some(A => !A.fallen && !A.hidden))) cam.look(me.x, Math.max(0.4, me.fallen ? 1 : me.y * 0.7), me.z); else { if (watch < 0 || people[watch].fallen || people[watch].hidden) watch = people.findIndex(A => !A.fallen && !A.hidden); const A = people[watch]; if (A) cam.look(A.x, A.y * 0.7, A.z); else cam.look(0, 1, 0); }
    st.button('jump', { glow: !!power.wings, label: power.wings ? 'Jump ×2' : 'Jump' });
  }
  st.point = { down() { if (alive) return false; const live = people.map((A, i) => i).filter(i => !people[i].fallen && !people[i].hidden); if (live.length) watch = live[(live.indexOf(watch) + 1) % live.length]; return false; } };
  function update(v) {
    const fresh = !g || v.round !== round; g = v; if (fresh) { round = v.round; build(); st.cd = undefined; if (ctx.now() < v.t0) st.say(`Round ${v.round} of ${v.rounds}`, v.round === 1 ? 'The floor is lava!' : 'It sinks faster now', 1800); }
    v.fell.forEach((f, i) => { if (f !== null && !seen[i]) { seen[i] = true; if (i === ctx.me()) { if (alive) { alive = false; splash(people[i]); } } else if (!people[i].fallen) splash(people[i]); } }); v.out.forEach((o, i) => { if (o && !people[i].hidden) { people[i].fallen = true; people[i].show(false); } });
    if (v.phase !== phase) { phase = v.phase; if (phase === 'show') { alive = false; const last = people.map((A, i) => i).filter(i => v.fell[i] === null && !v.out[i]); st.say(last.length ? `${listed(last.map(i => ctx.name(i)))} ${last.length > 1 || last[0] === ctx.me() ? 'are' : 'is'} still standing!` : 'Everybody fell in!', people.length > 1 && me ? `${signed(v.gain[ctx.me()])} for you` : '', 4200); if (people.length > 1) sfx.good(); for (const i of last) people[i].cheer = true; } }
    st.crewLine((i) => (v.out[i] ? null : { note: v.score[i], dim: v.fell[i] !== null && v.phase === 'run', on: i === ctx.me() }));
  }
  return { update, frame(dt, t) { frame(dt, t); if (g) st.top(`Round ${g.round} of ${g.rounds}`, g.phase !== 'run' ? 0 : ctx.now() < g.t0 ? ctx.now() + LEN * 1000 : g.t0 + LEN * 1000, 10); }, live, over() { alive = false; }, wants: () => alive, stop() { snow.dispose(); for (const x of [boxGeo, bow, ringGeo, ballGeo]) x.dispose(); } };
};
