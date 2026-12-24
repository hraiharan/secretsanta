// The games tower: eight floors above the common room. Every floor is a small world of its own (its own scene, walk map and lights),
// built the first time somebody rides up, so the house itself never gets slower. The lift stands in the corner that faces the camera
// and the game stands sit left and right of it: that way a whole floor fits on a phone that is held upright.
// This file builds what all floors share, like a cut-open model: the slab on its steel beams, two walls with deep windows, the lift,
// the tables and the signs. What is different on every floor is in floors.js, the building parts are in arch.js.
import * as THREE from 'three';
import { batch, liftPortal, addSkin } from './kit3d.js?v=26';
import { skins } from './surfaces.js?v=26';
import { TOYS } from './toys.js?v=26';
import { FLOORS, FELT, HALF, WALL } from './floors.js?v=26';
import { wall, wallEdges, lit, steelWindow, softShadows, tone, STEEL, STEEL2, BRASS, SNOW, CREAM, WALNUT, WARM } from './arch.js?v=26';

const CUT = -9.75, TAU = Math.PI * 2, R2 = Math.SQRT2, INK = '#23243a', TH = 0.24;
export { HALF };
export const uv = (u, v) => [(u + v) / R2, (v - u) / R2];                 // u = to the right on the screen, v = towards you
const PLACES = { 2: [[-2.4, 0.2], [2.4, 0.2]], 3: [[-2.4, -1.5], [2.4, -1.5], [0, 3.4]], 4: [[-2.36, -1.8], [2.36, -1.8], [-2.36, 3.45], [2.36, 3.45]] };

// ───────── tables and seats ─────────
// a chair with a padded seat and a bent back; it looks towards +z
function chair(b, c, wood) {
  b.rbox(0.42, 0.075, 0.4, 0.032, c, 0, 0.485, 0.01, { m: 'cloth' }); b.rbox(0.42, 0.045, 0.4, 0.015, wood, 0, 0.435, 0.01, { m: 'grain' }); for (const s of [-1, 1]) { b.rod([s * 0.17, 0.42, 0.17], [s * 0.19, 0, 0.2], 0.021, wood, { r2: 0.015, seg: 7 }); b.rod([s * 0.17, 0.42, -0.16], [s * 0.19, 0, -0.23], 0.021, wood, { r2: 0.015, seg: 7 }); b.rod([s * 0.175, 0.42, -0.17], [s * 0.165, 0.92, -0.27], 0.017, wood, { seg: 7 }); b.rod([s * 0.06, 0.45, -0.18], [s * 0.055, 0.8, -0.265], 0.01, wood, { seg: 5 }); }
  b.rbox(0.4, 0.2, 0.04, 0.018, c, 0, 0.85, -0.258, { m: 'cloth', rx: -0.18 }); b.rbox(0.44, 0.045, 0.05, 0.02, wood, 0, 0.965, -0.283, { m: 'grain', rx: -0.18 });
}
// a stool on a light steel frame
function stool(b, x, z, c, wood) { b.cyl(0.2, 0.19, 0.075, c, x, 0.482, z, { seg: 20, m: 'cloth' }); b.cyl(0.196, 0.196, 0.022, wood, x, 0.437, z, { seg: 20, m: 'grain' }); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.78; b.rod([x + Math.cos(a) * 0.12, 0.43, z + Math.sin(a) * 0.12], [x + Math.cos(a) * 0.205, 0, z + Math.sin(a) * 0.205], 0.0125, STEEL, { seg: 6 }); } b.tor(0.166, 0.0095, STEEL, x, 0.2, z, { rx: Math.PI / 2, seg: 18 }); }
// the round stand most games have their model on: fluted wood on a dark foot, with a line of light under the top
function stand(b, x, z, S, F) {
  b.cyl(0.74, 0.74, 0.05, '#121214', x, 0.025, z, { seg: 32 }); b.cyl(0.8, 0.8, 0.4, tone(S.stand, 0.62), x, 0.25, z, { seg: 32 }); for (let i = 0; i < 40; i++) { const a = i * TAU / 40; b.cyl(0.05, 0.05, 0.4, S.stand, x + Math.cos(a) * 0.8, 0.25, z + Math.sin(a) * 0.8, { seg: 7, m: 'grain', uv: [i * 0.13, i * 0.37] }); }
  b.tor(0.83, 0.014, F.glow || F.color, x, 0.462, z, { rx: Math.PI / 2, m: 'glow', seg: 40 }); b.cyl(0.98, 0.93, 0.075, S.top, x, 0.5225, z, { seg: 48, m: S.topM || 'grain' }); b.tor(0.975, 0.013, BRASS, x, 0.548, z, { rx: Math.PI / 2, m: 'metal', seg: 48 });
}
// a real card table with chairs, for the games that are played with cards and a board; what lies on it is drawn by tabletop.js
function cardTable(b, x, z, id, n, L, S) {
  const square = id === 'race', top = square ? 1.6 : 2.1, R = square ? 1.25 : 1.6, seats = [], w = WALNUT;
  b.at(x, 0, z, 0, () => {
    if (square) { b.rbox(top, 0.07, top, 0.03, w, 0, 0.74, 0, { m: 'grain' }); b.rbox(top - 0.16, 0.012, top - 0.16, 0.005, FELT[id], 0, 0.78, 0, { m: 'cloth' }); b.box(1.24, 0.12, 1.24, tone(w, 0.8), 0, 0.66, 0, { m: 'grain' }); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.lathe([[0.03, 0], [0.045, 0.04], [0.028, 0.1], [0.05, 0.42], [0.06, 0.6], [0.06, 0.7]], w, i * 0.6, 0, j * 0.6, { seg: 12, m: 'grain' }); }
    else { b.cyl(top / 2, top / 2 - 0.03, 0.075, w, 0, 0.738, 0, { seg: 44, m: 'grain' }); b.cyl(top / 2 - 0.13, top / 2 - 0.13, 0.012, FELT[id], 0, 0.78, 0, { seg: 40, m: 'cloth' }); b.tor(top / 2 - 0.13, 0.009, BRASS, 0, 0.784, 0, { rx: Math.PI / 2, m: 'metal', seg: 44 }); b.cyl(top / 2 - 0.1, top / 2 - 0.16, 0.09, tone(w, 0.8), 0, 0.66, 0, { seg: 36, m: 'grain' });
      b.lathe([[0.2, 0.1], [0.24, 0.14], [0.13, 0.22], [0.1, 0.32], [0.17, 0.42], [0.19, 0.48], [0.11, 0.56], [0.2, 0.64]], w, 0, 0, 0, { seg: 22, m: 'grain' }); for (let i = 0; i < 4; i++) b.at(0, 0, 0, i * Math.PI / 2 + 0.785, () => { b.rod([0.12, 0.16, 0], [0.5, 0.05, 0], 0.055, w, { r2: 0.04, seg: 8 }); b.sph(0.055, BRASS, 0.52, 0.045, 0, { m: 'metal', seg: 10, s: [1.1, 0.8, 1] }); }); }
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + (square ? Math.PI / 4 : Math.PI / 2), cx = Math.cos(a) * R, cz = Math.sin(a) * R, out = 1 + (square ? 0.72 : 0.62) / R;
      b.at(cx, 0, cz, Math.atan2(-cx, -cz), () => chair(b, S.seat, tone(w, 0.92)));
      seats.push({ seat: [x + cx, z + cz], app: [x + cx * out, z + cz * out], y: 0.52 - 0.05 - 0.275, yaw: Math.atan2(-cx, -cz), table: id, i, L });
    }
  });
  return seats;
}

// ───────── walking about ─────────
function makeNav(rects, rounds) {
  const PAD = 0.26, S = 0.2, N = 62, X0 = -6.1, inside = HALF - 0.28;
  const ok = (x, z) => { if (Math.abs(x) > inside || Math.abs(z) > inside || x + z < CUT + 0.55) return false; for (const [a, b, c, d] of rects) if (x > a - PAD && x < b + PAD && z > c - PAD && z < d + PAD) return false; for (const [cx, cz, R] of rounds) if ((x - cx) ** 2 + (z - cz) ** 2 < (R + PAD) ** 2) return false; return true; };
  const free = new Uint8Array(N * N), P = (i) => X0 + i * S; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) free[i + j * N] = ok(P(i), P(j)) ? 1 : 0;
  const cell = (x, z) => { let i = Math.max(0, Math.min(N - 1, Math.round((x - X0) / S))), j = Math.max(0, Math.min(N - 1, Math.round((z - X0) / S))); for (let R = 0; R < 12; R++) for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== R) continue; const q = i + a, w = j + b; if (q >= 0 && w >= 0 && q < N && w < N && free[q + w * N]) return q + w * N; } return i + j * N; };
  const line = (ax, az, bx, bz) => { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.08)); for (let k = 1; k <= n; k++) if (!ok(ax + (bx - ax) * k / n, az + (bz - az) * k / n)) return false; return true; };
  function path(ax, az, bx, bz) {
    if (ok(bx, bz) && line(ax, az, bx, bz)) return [{ x: bx, z: bz }];
    const s = cell(ax, az), e = cell(bx, bz), g = new Float32Array(N * N).fill(Infinity), from = new Int32Array(N * N).fill(-1), shut = new Uint8Array(N * N), heap = [[0, s]], ei = e % N, ej = (e / N) | 0; g[s] = 0;
    const push = (f, n) => { heap.push([f, n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i, a = i * 2 + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (a + 1 < heap.length && heap[a + 1][0] < heap[m][0]) m = a + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top[1]; };
    while (heap.length) { const c = pop(); if (c === e) break; if (shut[c]) continue; shut[c] = 1; const i = c % N, j = (c / N) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const q = i + a, w = j + b, n = q + w * N; if (q < 0 || w < 0 || q >= N || w >= N || !free[n] || (a && b && (!free[i + a + j * N] || !free[i + (j + b) * N]))) continue; const d = g[c] + (a && b ? 1.414 : 1); if (d < g[n]) { g[n] = d; from[n] = c; push(d + Math.hypot(q - ei, w - ej), n); } } }
    if (e !== s && from[e] < 0) return []; const all = []; for (let n = e; n >= 0; n = from[n]) { all.unshift({ x: P(n % N), z: P((n / N) | 0) }); if (n === s) break; } if (ok(bx, bz)) all.push({ x: bx, z: bz });
    const out = []; let x = ax, z = az, k = 0; while (k < all.length) { let far = k; for (let q = all.length - 1; q > k; q--) if (line(x, z, all[q].x, all[q].z)) { far = q; break; } out.push(all[far]); x = all[far].x; z = all[far].z; k = far + 1; } return out;
  }
  return { ok, path };
}

// ───────── words on signs, boards and labels ─────────
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.redraw = () => { draw(c.getContext('2d'), w, h); t.needsUpdate = true; }; t.redraw(); return t; };
const pill = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif', FO = 'Fredoka, sans-serif';

export function createTower({ C, environment, lite }) {
  const built = new Map(), top = C.floors.length - 1;
  const floor = (n) => { if (!built.has(n)) built.set(n, build(n)); return built.get(n); };

  function build(n) {
    const S = FLOORS[n], F = C.floors[n], L = n + 1, roof = n === top, scene = new THREE.Scene(), b = batch(), moving = [], rects = [], rounds = [], seatSpots = [], places = PLACES[F.games.length].map(p => uv(...p)); scene.environment = environment; skins('grain', 'cloth', 'concrete', ...(S.skins || []));
    let sd = 900 + n * 31; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    const fx = (x, y, z, make, move, parent = scene) => { const g = new THREE.Group(), q = batch(); g.position.set(x, y, z); make(q); q.done(g, { cast: !lite }); parent.add(g); moving.push([g, move]); return g; };
    // light: the same set on every floor, so the graphics chip only has to prepare it once
    const hemi = new THREE.HemisphereLight(S.sky, S.ground, S.hemi), sun = new THREE.DirectionalLight(S.sunny || '#fff1dc', S.sun); sun.position.set(8, 15, 5.5); sun.castShadow = true; sun.shadow.mapSize.setScalar(lite ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 9, bottom: -9, near: 2, far: 34 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3; scene.add(hemi, sun);
    const lamps = [[-6.2, -0.9], [6.2, -0.9]].map(([u, v], i) => { const l = new THREE.PointLight(S.light[i], S.lamp ?? 12, 13, 1.7), [x, z] = uv(u, v); l.position.set(x * 0.92, S.lampY || 2.7, z * 0.92); scene.add(l); return l; });

    // ───────── the shell: a slab on steel beams, cut open towards you, and two walls ─────────
    const E = HALF + 0.12, A0 = -HALF - TH; b.box(HALF * 2 + TH + 0.12, 0.07, HALF * 2 + TH + 0.12, S.edge, (E + A0) / 2, -0.037, (E + A0) / 2, { m: S.edgeM || 'grain' }); b.box(E - A0 - 0.1, 0.3, E - A0 - 0.1, '#8d8a86', (E + A0) / 2 - 0.05, -0.62, (E + A0) / 2 - 0.05, { m: 'concrete' });
    for (const s of [0, 1]) b.at(0, 0, 0, s ? 0 : Math.PI / 2, () => {                     // the two front edges: an I-beam with stiffeners, and a line of light in the floor's own colour
      const len = E - A0, c = s ? (E + A0) / 2 : -(E + A0) / 2; b.box(len, 0.045, 0.16, STEEL, c, -0.095, E - 0.03); b.box(len, 0.3, 0.05, STEEL2, c, -0.26, E - 0.07); b.box(len, 0.05, 0.16, STEEL, c, -0.43, E - 0.03); b.box(len - 0.04, 0.028, 0.05, S.glow || F.color, c, -0.395, E + 0.005, { m: 'glow' });
      for (let i = 0; i < 9; i++) b.box(0.035, 0.29, 0.1, STEEL, c - len / 2 + 0.35 + i * (len - 0.7) / 8, -0.265, E - 0.02);
    });
    const onL = (z, fn) => b.at(-HALF, 0, z, Math.PI / 2, () => fn(b)), onR = (x, fn) => b.at(x, 0, -HALF, 0, () => fn(b));
    if (!roof) for (const [k, on, flip] of [['L', onL, -1], ['R', onR, 1]]) on(0, () => {       // along a wall x runs to the right; on the left wall that is towards the lift
      const w = S.walls[k], place = (list) => (list || []).map(([a, c, y0, y1]) => (flip > 0 ? [a, c, y0, y1] : [-c, -a, y0, y1])), holes = place(w.holes), doors = place(w.doors), lp = (S.walls.lamps?.[k] || []).map(([x, y, s]) => [x * flip, y, s]), inner = flip > 0 ? { left: false } : { right: false };
      wall(b, -HALF, HALF, WALL, w.c || S.wall, { m: w.m || S.wallM || 'solid', holes: [...holes, ...doors], th: TH, step: 0.28, light: lit({ x0: -HALF, x1: HALF, h: WALL, base: S.walls.base ?? 0.92, led: S.walls.led ?? 0.3, lamps: lp, ...inner }) });
      wallEdges(b, -HALF - (flip < 0 ? 0 : TH), HALF + (flip < 0 ? TH : 0), WALL, { th: TH, led: S.walls.led === 0 ? '' : S.walls.ledC || WARM, skirt: S.walls.skirt ?? STEEL }); for (const [a, c, y0, y1] of holes) steelWindow(b, a, c, y0, y1, { view: 'view', uv: [flip > 0 ? 0.5 : 0.02, 0.08 - n * 0.012], th: TH, ...(w.win || {}) });
    });
    // a picture painted on a canvas, somewhere in the room (it is lit like everything else)
    const pic = (pw, ph, w, h, x, y, z, ry, draw, font = '') => { const t = canvas(lite ? pw * 0.75 | 0 : pw, lite ? ph * 0.75 | 0 : ph, (g, cw, ch) => { g.setTransform(cw / pw, 0, 0, ch / ph, 0, 0); draw(g, pw, ph); }), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); if (font) document.fonts?.load(font).then(() => t.redraw()).catch(() => {}); return m; };
    const T = S.build(b, { pic, L: onL, R: onR, rect: (...a) => rects.push(a), round: (...a) => rounds.push(a), fx, r, T: places, top: WALL, scene, lite, F, uv, n }) || {};

    // the floor itself, painted; everything that stands on it leaves a soft shadow
    function layFloor() { const W = lite ? 1024 : 2048, u = W / (HALF * 2), X = (v) => (v + HALF) * u, tex = canvas(W, W, (g) => {
      sd = 4200 + n * 77; S.paint(g, { W, u, X, r, places, uv, leafy: !!sky?.leafy }); if (!roof) { for (const d of [0, 1]) { const q = d ? g.createLinearGradient(0, 0, 1.5 * u, 0) : g.createLinearGradient(0, 0, 0, 1.5 * u); q.addColorStop(0, 'rgba(20,8,10,.5)'); q.addColorStop(0.25, 'rgba(20,8,10,.22)'); q.addColorStop(1, 'rgba(20,8,10,0)'); g.fillStyle = q; g.fillRect(0, 0, W, W); } }
      const q = g.createRadialGradient(W * 0.5, W * 0.5, W * 0.28, W * 0.5, W * 0.5, W * 0.74); q.addColorStop(0, 'rgba(16,8,16,0)'); q.addColorStop(1, `rgba(16,8,16,${S.vignette ?? 0.34})`); g.fillStyle = q; g.fillRect(0, 0, W, W);
      softShadows(g, X, u, rects, rounds.map(([x, z, R]) => [x, z, R * 0.86]), { a: S.shadow ?? 0.5 }); softShadows(g, X, u, [], seatSpots, { a: 0.3, blur: 0.16, grow: -0.04 });
    });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), new THREE.MeshStandardMaterial({ map: tex, roughness: S.gloss ?? 0.72, ...(S.floorM || {}) })); m.rotation.x = -Math.PI / 2; m.position.y = 0.0015; m.receiveShadow = true; scene.add(m); return m; }

    // the lift: across the corner, facing you. Its shaft is closed on top, with the cross that marks a shaft on every plan
    const LX = -5.2, portal = liftPortal(scene, { x: LX, z: LX, ry: Math.PI / 4, top, cast: !lite });
    if (!roof) { b.at(LX, 0, LX, Math.PI / 4, () => { const h = WALL, c = S.lift || S.wall, m = S.liftM || S.walls.R.m || S.wallM || 'solid', li = lit({ x0: -1.8, x1: 1.8, h, led: S.walls.led ?? 0.3, left: false, right: false }); for (const s of [-1, 1]) b.pane(0.7, h, c, s * 1.46, h / 2, 0.02, { m, nx: 2, ny: 10, shadeAt: li }); b.pane(2.3, h - 2.6, c, 0, h - (h - 2.6) / 2, 0.02, { m, nx: 4, ny: 4, shadeAt: li }); b.box(3.62, 0.1, 0.12, STEEL, 0, h + 0.05, 0.03); if (S.walls.led !== 0) b.box(3.4, 0.022, 0.022, S.walls.ledC || WARM, 0, h - 0.03, 0.05, { m: 'glow' }); for (const s of [-1, 1]) b.box(0.7, 0.12, 0.03, S.walls.skirt ?? STEEL, s * 1.46, 0.06, 0.035); });
      const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(3.72, 0); tri.lineTo(0, 3.72); b.geo(new THREE.ExtrudeGeometry(tri, { depth: 0.06, bevelEnabled: false }), '#26272c', A0, WALL + 0.04, A0, { rx: Math.PI / 2 }); b.rod([A0 + 0.2, WALL + 0.055, A0 + 0.2], [A0 + 1.8, WALL + 0.055, A0 + 1.8], 0.014, '#6a6c74', { seg: 4 }); b.rod([A0 + 3.2, WALL + 0.055, A0 + 0.2], [A0 + 0.2, WALL + 0.055, A0 + 3.2], 0.014, '#6a6c74', { seg: 4 }); }
    b.at(LX, 0, LX, Math.PI / 4, () => { b.cyl(1.0, 1.0, 0.014, S.mat || '#2a2b30', 0, 0.008, 0.95, { s: [1.12, 1, 0.55], seg: 36, m: 'cloth' }); b.tor(0.93, 0.012, BRASS, 0, 0.014, 0.95, { rx: Math.PI / 2, s: [1.12, 0.55, 1], m: 'metal', seg: 40 }); });
    portal.needle(n, true);

    // the game stands, each with its toy, its stools and a label
    const tables = [], games = F.games;
    games.forEach((id, k) => {
      const [x, z] = places[k], I = C.games[id], real = !!I.table, seats = real ? cardTable(b, x, z, id, I.max, L, S) : [], H = real ? 0 : 0.56, max = real ? 0 : I.max;
      if (!real) stand(b, x, z, S, F);
      for (let i = 0; i < max; i++) {
        const a = (i / max) * TAU + (max === 2 ? -Math.PI / 4 : max === 4 ? 0 : -Math.PI * 0.75), sx = x + Math.cos(a) * 1.62, sz = z + Math.sin(a) * 1.62; stool(b, sx, sz, S.seat, S.stoolWood || S.stand);
        seats.push({ seat: [sx, sz], app: [x + Math.cos(a) * 2.22, z + Math.sin(a) * 2.22], y: 0.52 - 0.275 - 0.05, yaw: Math.atan2(x - sx, z - sz), table: id, i, L });
      }
      for (const q of seats) seatSpots.push([...q.seat, 0.2]);
      rounds.push([x, z, real ? (id === 'race' ? 0.95 : 1.12) : 1.05]); const g = new THREE.Group(); g.position.set(x, H, z); scene.add(g);
      if (!real) b.at(x, H, z, 0, () => { TOYS[id](b, (tx, ty, tz, make, move) => fx(tx, ty, tz, make, move, g)); });
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.75, 12), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); hit.position.set(x, 0.88, z); scene.add(hit);
      // the label: name on top, what is going on below. It keeps the same size on the screen.
      const st = { sub: '', busy: false }, LW = 520, LH = 120, nm = I.tag || I.name, tag = canvas(LW, LH, (c) => {
        c.clearRect(0, 0, LW, LH); c.font = `600 45px ${FO}`; const w1 = c.measureText(nm).width + 60; c.font = `500 35px ${FO}`; const w2 = c.measureText(st.sub).width, w = Math.min(LW - 8, Math.max(w1, w2) + 46), x0 = (LW - w) / 2;
        c.fillStyle = 'rgba(20,20,40,.3)'; pill(c, x0 + 2, 9, w, LH - 12, 34); c.fill(); c.fillStyle = st.busy ? F.color : I.soon ? '#d9d6e0' : '#fffdf9'; pill(c, x0, 3, w, LH - 12, 34); c.fill(); c.textBaseline = 'middle'; c.textAlign = 'left';
        c.font = `41px ${EMOJI}`; c.fillText(I.icon, LW / 2 - w1 / 2, 39); c.fillStyle = st.busy ? F.ink : INK; c.font = `600 45px ${FO}`; c.fillText(nm, LW / 2 - w1 / 2 + 60, 38); c.textAlign = 'center'; c.font = `500 35px ${FO}`; c.globalAlpha = st.busy ? 0.95 : 0.78; c.fillText(st.sub, LW / 2, 82); c.globalAlpha = 1;
      });
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tag, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); sprite.position.set(x, 1.98, z); sprite.renderOrder = 9; sprite.userData.aspect = LW / LH; scene.add(sprite);
      const set = (pub) => { const c = pub?.seats.length || 0, busy = pub?.phase === 'playing', sub = I.soon ? 'Opening soon' : busy ? 'Playing now' : c ? `${c} waiting · ${I.min}–${I.max} players` : `${I.min === I.max ? I.min : I.min + '–' + I.max} players · ${I.time}`; if (sub === st.sub && busy === st.busy && c > 0 === st.wait) return; st.sub = sub; st.busy = busy || c > 0; st.wait = c > 0; tag.redraw(); };
      const t = { id, c: [x, z], seats, group: g, real, topY: real ? 0.79 : H, hit, sprite, set, L }; set(null); tables.push(t); document.fonts?.load(`600 46px ${FO}`).then(() => tag.redraw()).catch(() => {});
    });
    const ground = layFloor(); let painted = !!sky?.leafy;

    // the floor's number and name in big letters on the left wall, its champions on the right
    const [num, word] = S.sign || ['#ffffff', '#ffffff'], [w1, ...w2] = F.name.split(' '), sign = canvas(1024, 512, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; const put = (t, x, y, c) => { g.fillStyle = 'rgba(0,0,0,.34)'; g.fillText(t, x + 5, y + 8); g.fillStyle = c; g.fillText(t, x, y); }; g.font = `700 560px ${FO}`; const nw = g.measureText(n).width; put(n, 30, 440, num); const x = 30 + nw + 50, fit = (t, s) => { g.font = `600 ${s}px ${FO}`; while (g.measureText(t).width > w - x - 14) g.font = `600 ${s -= 4}px ${FO}`; return s; }, s = Math.min(fit(w1, 176), fit(w2.join(' '), 176)); g.font = `600 ${s}px ${FO}`; put(w1, x, 440 - s * 1.06, word); put(w2.join(' '), x, 440, word);
    });
    let wins = {}; const board = canvas(896, 480, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.fillStyle = '#15161b'; pill(g, 3, 3, w - 6, h - 6, 20); g.fill(); g.lineWidth = 5; g.strokeStyle = BRASS; pill(g, 14, 14, w - 28, h - 28, 12); g.stroke(); g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `44px ${EMOJI}`; g.fillText('🏆', 46, 74); g.fillStyle = '#f0c877'; g.font = `600 54px ${FO}`; g.fillText('Champions', 112, 76); const step = Math.min(88, 330 / games.length);
      games.forEach((id, i) => { const y = 160 + i * step, wn = wins[id]; g.fillStyle = 'rgba(240,200,119,.28)'; g.fillRect(46, y - step / 2, w - 92, 1.5); g.textAlign = 'left'; g.fillStyle = '#f4efe2'; g.font = `38px ${EMOJI}`; g.fillText(C.games[id].icon, 46, y + 2); g.font = `500 40px ${FO}`; let nm = C.games[id].name; while (g.measureText(nm).width > 400) nm = nm.slice(0, -2) + '…'; g.fillText(nm, 112, y + 3); g.textAlign = 'right'; g.fillStyle = wn ? '#ffdf94' : 'rgba(244,239,226,.42)'; g.font = `${wn ? 600 : 400} 38px ${FO}`; let who = wn ? `${wn.name} · ${wn.wins}` : 'nobody yet'; while (g.measureText(who).width > 310) who = who.slice(0, -2) + '…'; g.fillText(who, w - 48, y + 3); });
    });
    const hang = (t, w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };
    if (T.signs) T.signs({ hang, sign, board, b }); else { hang(sign, 3.7, 1.85, -HALF + 0.04, 2.14, -1.2, Math.PI / 2); onR(-1.2, () => { b.box(3.08, 1.68, 0.06, STEEL, 0, 2.14, 0.03); }); hang(board, 3.0, 1.607, -1.2, 2.14, -HALF + 0.065, 0); }
    document.fonts?.load(`600 50px ${FO}`).then(() => { sign.redraw(); board.redraw(); }).catch(() => {});

    // the gallery in the Art Studio: the best builds, newest first, three on each wall
    const art = []; if (n === 3) for (const [x, y, z, ry] of [[-HALF + 0.05, 2.12, 2.25, Math.PI / 2], [2.25, 2.12, -HALF + 0.05, 0]]) {
      const part = { list: [], mini: null }; part.tex = canvas(lite ? 768 : 1152, lite ? 226 : 339, (g, w, h) => { g.setTransform(w / 1152, 0, 0, h / 339, 0, 0); g.clearRect(0, 0, 1152, 339); g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let i = 0; i < 3; i++) { const q = part.list[i], cx = 192 + i * 384, l = cx - 164; g.fillStyle = 'rgba(40,30,22,.16)'; for (const [d, e] of [[14, 14], [9, 9], [5, 5]]) g.fillRect(l + d, 4 + e, 328, 318); g.fillStyle = '#1c1d21'; g.fillRect(l, 2, 328, 318); g.fillStyle = q ? '#ffffff' : '#f3ede1'; g.fillRect(l + 9, 11, 310, 300);
          if (!q) { g.fillStyle = '#8b7d6a'; g.font = `600 32px ${FO}`; g.fillText(i ? '' : 'Your build', cx, 146); g.fillText(i ? '' : 'could hang here', cx, 186); continue; } if (part.mini) g.drawImage(part.mini(q.d, 228), cx - 114, 18, 228, 228);
          g.fillStyle = INK; g.font = '700 40px Caveat, cursive'; let s = `${q.word}, by ${q.name}`; while (g.measureText(s).width > 292) s = s.slice(0, -2) + '…'; g.fillText(s, cx, 278); } });
      part.m = hang(part.tex, 3.3, 0.971, x, y, z, ry); art.push(part);
    }
    document.fonts?.load('700 40px Caveat').then(() => art.forEach(p => p.tex.redraw())).catch(() => {});

    b.done(scene, { cast: true, ao: 0 }); const nav = makeNav(rects, rounds);
    return {
      n, L, scene, tables, portal, roof, sun, hemi, lamps, color: F.color, walkable: nav.ok, findPath: nav.path, stand: [-4.05, -4.05], look: [LX, 1.4, LX], marker: [-4.95, 3.75, -4.95],
      landing: (slot) => { const k = ((slot % 5) - 2) * 0.62, v = slot > 4 ? -4.6 : -5.4; return uv(k, v); },
      art: art.map(p => p.m), setGallery: (list, mini) => art.forEach((p, i) => { p.list = list.slice(i * 3, i * 3 + 3); p.mini = mini; p.tex.redraw(); }),
      setScores: (by) => { wins = by || {}; board.redraw(); },
      // leafy = the garden down there is green. The snow on the roof's own floor is part of its picture, so that one is painted again
      arrive(night, leafy = !!sky.leafy) { sky.night = night; sky.leafy = leafy; sky.redraw(); if (roof && painted !== leafy) { painted = leafy; ground.material.map.redraw(); } T.arrive?.(night, { hemi, sun, lamps, ground, leafy }); },
      update(dt, t, ppu) { for (const [g, move] of moving) move(g, t); portal.update(dt); T.update?.(dt, t, ground); for (const q of tables) { const h = 40 / ppu; q.sprite.scale.set(h * q.sprite.userData.aspect, h, 1); } },
    };
  }

  // what you see through the windows follows the clock: hills, a wood, and the lights of a village in the snow (or in the green, like the garden)
  let sky = null; sky = canvas(1024, 384, (g, w, h) => { const leafy = !!sky?.leafy;
    let s = 71; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, k = Math.max(0, Math.min(1, ((sky?.night ?? 0.3) - 0.3) / 0.6)), mix = (a, c) => '#' + new THREE.Color(a).lerp(new THREE.Color(c), k).getHexString(), gr = g.createLinearGradient(0, 0, 0, h * 0.72); gr.addColorStop(0, mix('#7fb4e2', '#0e1438')); gr.addColorStop(0.7, mix('#cfe4f3', '#333c7c')); gr.addColorStop(1, mix('#f3efe6', '#59588f')); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (k > 0.35) { for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(255,255,255,${(0.3 + r() * 0.7) * k})`; const q = 0.8 + r() * 1.5; g.fillRect(r() * w, r() * h * 0.55, q, q); } const q = g.createRadialGradient(790, 70, 8, 790, 70, 90); q.addColorStop(0, 'rgba(255,244,210,.55)'); q.addColorStop(1, 'rgba(255,244,210,0)'); g.fillStyle = q; g.fillRect(690, 0, 200, 170); g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(790, 70, 21, 0, 7); g.fill(); g.fillStyle = 'rgba(210,190,150,.4)'; for (const [x, y, q2] of [[783, 64, 5], [797, 74, 4], [789, 81, 3]]) { g.beginPath(); g.arc(x, y, q2, 0, 7); g.fill(); } }
    const hill = (y, a, c, f, ph) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, y - Math.abs(Math.sin(x / w * Math.PI * f + ph)) * a - Math.sin(x * 0.031 + ph) * a * 0.14); g.lineTo(w, h); g.fill(); }; hill(h * 0.66, 96, leafy ? mix('#a5c6bd', '#28386a') : mix('#b7cbdc', '#2c356c'), 3, 0.4); hill(h * 0.7, 60, leafy ? mix('#97c192', '#2c476a') : mix('#d5e2ec', '#3a457f'), 4, 1.7); hill(h * 0.76, 34, leafy ? mix('#8abb6b', '#345468') : mix('#f1f6fa', '#566198'), 3, 2.6);
    const tree = (x, y, q, c, sn) => { for (let i = 0; i < 4; i++) { const R = (13 - i * 2.7) * q, yy = y - i * 9 * q; g.fillStyle = c; g.beginPath(); g.moveTo(x - R, yy); g.lineTo(x, yy - 17 * q); g.lineTo(x + R, yy); g.fill(); g.fillStyle = sn; g.beginPath(); g.moveTo(x - R * 0.5, yy - 8 * q); g.lineTo(x, yy - 17 * q); g.lineTo(x + R * 0.36, yy - 10 * q); g.fill(); } }, dk = mix('#4f7a63', '#1a2850'), sn = leafy ? mix('#76a365', '#2b4660') : mix('#ffffff', '#8c9ad0');
    for (let i = 0; i < 90; i++) tree(r() * w, h * (0.75 + r() * 0.05), 0.5 + r() * 0.35, dk, sn); g.fillStyle = leafy ? mix('#93c465', '#3d6166') : mix('#ffffff', '#7e8cc4'); g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * 0.82 + Math.sin(x * 0.012) * 9); g.lineTo(w, h); g.fill();
    for (let i = 0; i < 17; i++) { const x = 20 + i * 61 + r() * 26, y = h * (0.83 + r() * 0.08), q = 0.8 + r() * 0.6, bw = 24 * q, bh = 15 * q; g.fillStyle = mix('#8a5a46', '#2b2546'); g.fillRect(x, y - bh, bw, bh); g.fillStyle = leafy ? mix(['#c4664a', '#b3553f', '#a8743f'][i % 3], '#4c3350') : mix('#f9fbfd', '#aab6e0'); g.beginPath(); g.moveTo(x - 4, y - bh + 1); g.lineTo(x + bw / 2, y - bh - 12 * q); g.lineTo(x + bw + 4, y - bh + 1); g.fill(); g.fillStyle = k > 0.3 ? '#ffd98a' : '#6d8294'; for (const o of [0.2, 0.6]) g.fillRect(x + bw * o, y - bh * 0.7, bw * 0.2, bh * 0.36); if (k > 0.3) { const z = g.createRadialGradient(x + bw / 2, y - bh / 2, 1, x + bw / 2, y - bh / 2, 26 * q); z.addColorStop(0, 'rgba(255,205,120,.35)'); z.addColorStop(1, 'rgba(255,205,120,0)'); g.fillStyle = z; g.fillRect(x - 20, y - 50, bw + 40, 70); } }
    for (let i = 0; i < 26; i++) tree(r() * w, h * (0.95 + r() * 0.09), 1 + r() * 0.8, mix('#3b6450', '#121c3d'), sn); g.globalAlpha = 0.09; g.fillStyle = '#fff'; for (const x of [60, 330, 640, 900]) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 150, 0); g.lineTo(x + 190, 0); g.lineTo(x + 40, h); g.fill(); } g.globalAlpha = 1;
  });
  addSkin('view', new THREE.MeshBasicMaterial({ map: Object.assign(sky, { wrapS: THREE.RepeatWrapping }), toneMapped: false }), { tile: [16, 6] });
  return { floor, built: () => [...built.values()], has: (n) => built.has(n) };
}
