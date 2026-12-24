// Building blocks for the tower floors and the action games, made to be cheap for phones: everything that stands still is melted
// together into one or two big coloured meshes, so a whole room costs the graphics chip about as much as a single chair.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SOLID = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
export const METAL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.85 });
export const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const SATIN = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.05 });            // paint, leather, glazed pots
const MATS = { solid: SOLID, metal: METAL, glow: GLOW, satin: SATIN }; for (const m of Object.values(MATS)) m.userData.keep = true;   // shared by everything: never cloned or thrown away
// Materials with a picture on them (surfaces.js) join in by name. The picture is laid on in real size: one copy covers `tile` metres.
// along = it follows the longest side of a part, like the grain of a piece of wood.
export const hasSkin = (name) => !!MATS[name];
export function addSkin(name, material, { tile = 1, along = false } = {}) { Object.assign(material.userData, { keep: true, tile, along }); MATS[name] = material; }

const shapes = new Map(), shape = (key, make) => { let g = shapes.get(key); if (!g) shapes.set(key, g = ready(make())); return g; };
function ready(g) {                                                       // every part needs the same set of data to be merged
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g;
}
const UP = new THREE.Vector3(0, 1, 0), _c = new THREE.Color(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export function tinted(g, color, shade = null) {                        // shade(x, y, z) makes single corners lighter or darker: light that falls on a wall, dark corners
  _c.set(color); const p = g.attributes.position, n = p.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1; a[i * 3] = _c.r * k; a[i * 3 + 1] = _c.g * k; a[i * 3 + 2] = _c.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
function lay(g, { tile, along }, s, o) {                                  // where on the picture every corner lies, seen from the side its face looks to
  const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, a = new Float32Array(n * 2), [du, dv] = o.uv || [(s.x * 7.13 + n * 0.317 + (o.n || 0) * 0.377) % 1, (s.y * 3.71 + (o.n || 0) * 0.619) % 1], tu = tile[0] || tile, tv = tile[1] || tile; let turn = !!o.turn, long = 1;
  if (along) { if (!g.boundingBox) g.computeBoundingBox(); const q = g.boundingBox, x = (q.max.x - q.min.x) * s.x, y = (q.max.y - q.min.y) * s.y, z = (q.max.z - q.min.z) * s.z; long = x > y && x > z ? 0 : z > y ? 2 : 1; }
  for (let i = 0, j = 0; i < n; i++, j += 3) { const x = P[j] * s.x, y = P[j + 1] * s.y, z = P[j + 2] * s.z, nx = Math.abs(N[j] / s.x), ny = Math.abs(N[j + 1] / s.y), nz = Math.abs(N[j + 2] / s.z), f = ny > nx && ny > nz ? 1 : nx > nz ? 0 : 2; let u = f === 0 ? z : x, v = f === 1 ? z : y; if (along ? (f === 0 ? long === 2 : long === 0) : turn) { const w = u; u = v; v = w; } a[i * 2] = u / tu + du; a[i * 2 + 1] = v / tv + dv; }
  return a;
}
// a box with round edges, made from a plain list of directions: much quicker than working out every box from the start
const round = {}; function roundBox(w, h, d, r, k) {
  const T = round[k] ||= (() => { const g = new THREE.BoxGeometry(1, 1, 1, k, k, k), p = g.attributes.position.array, dir = new Float32Array(p.length), v = new THREE.Vector3(); for (let i = 0; i < p.length; i += 3) { v.set(p[i] - Math.sign(p[i]) * 0.5 / k, p[i + 1] - Math.sign(p[i + 1]) * 0.5 / k, p[i + 2] - Math.sign(p[i + 2]) * 0.5 / k).normalize().toArray(dir, i); } return { dir, side: Float32Array.from(p, Math.sign), index: g.index }; })();
  r = Math.min(w / 2, h / 2, d / 2, r); const half = [w / 2 - r, h / 2 - r, d / 2 - r], n = T.dir.length, p = new Float32Array(n), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) p[i] = half[i % 3] * T.side[i] + T.dir[i] * r;
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(T.dir, 3)); g.setIndex(T.index); return g;
}

// const b = batch(); b.box(w, h, d, colour, x, y, z, { ry, m: 'glow' }); … ; b.done(parent)
// Options: rx, ry, rz (turns), s (scale: a number or [x, y, z]), m ('solid', 'metal', 'glow', 'satin' or a surface from surfaces.js),
// only ('santa', 'play', 'snow' or 'green': a part that belongs to one kind of house or one look, see looks.js; b.only('snow', () => { … }) marks a whole group),
// turn (the picture lies on its side), shade (see tinted; shadeAt is the same, but measured before b.at moves the part). b.at(x, y, z, ry, () => { … }, scale) builds a group of parts somewhere else.
export function batch() {
  const parts = { solid: [], metal: [], glow: [] }, stack = [new THREE.Matrix4()], m = new THREE.Matrix4(), M = new THREE.Matrix4(), N3 = new THREE.Matrix3(); let count = 0, tag = '';
  // stamp a shape somewhere: only its numbers are kept, and done() lays them all behind each other. [sx, sy, sz] = the size for shapes that are 1 metre big, q = a turn that is already worked out
  function geo(g, color, x = 0, y = 0, z = 0, o = {}, sx = 1, sy = sx, sz = sx, q = null) {
    const s = o.s ?? 1, k = o.m || 'solid', skin = MATS[k]?.userData, P = g.attributes.position.array, R = g.attributes.normal.array, len = P.length, pos = new Float32Array(len), nor = new Float32Array(len), col = new Float32Array(len); if (!q) { _e.set(o.rx || 0, o.ry || 0, o.rz || 0); q = _q.setFromEuler(_e); } Array.isArray(s) ? _s.set(s[0] * sx, s[1] * sy, s[2] * sz) : _s.set(s * sx, s * sy, s * sz);
    m.compose(_p.set(x, y, z), q, _s); const uv = skin?.tile ? lay(g, skin, _s, { n: count++, ...o }) : null, S = stack[stack.length - 1]; M.multiplyMatrices(S, m); const e = M.elements, l = m.elements, w = N3.getNormalMatrix(M).elements, near = o.shadeAt, far = o.shade; _c.set(color); const cr = _c.r, cg = _c.g, cb = _c.b;
    for (let i = 0; i < len; i += 3) {
      const a = P[i], b2 = P[i + 1], c = P[i + 2], X = e[0] * a + e[4] * b2 + e[8] * c + e[12], Y = e[1] * a + e[5] * b2 + e[9] * c + e[13], Z = e[2] * a + e[6] * b2 + e[10] * c + e[14]; pos[i] = X; pos[i + 1] = Y; pos[i + 2] = Z;
      const d = R[i], f = R[i + 1], h = R[i + 2], nx = w[0] * d + w[3] * f + w[6] * h, ny = w[1] * d + w[4] * f + w[7] * h, nz = w[2] * d + w[5] * f + w[8] * h, L = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nor[i] = nx * L; nor[i + 1] = ny * L; nor[i + 2] = nz * L;
      const v = near ? near(l[0] * a + l[4] * b2 + l[8] * c + l[12], l[1] * a + l[5] * b2 + l[9] * c + l[13], l[2] * a + l[6] * b2 + l[10] * c + l[14]) : far ? far(X, Y, Z) : 1; col[i] = cr * v; col[i + 1] = cg * v; col[i + 2] = cb * v;
    }
    const on = o.only || tag; (parts[on ? `${k}#${on}` : k] ||= []).push({ pos, nor, col, uv, idx: g.index.array }); return b;
  }
  const n = (v) => +v.toFixed(4), b = {
    geo: (g, ...a) => geo(ready(g), ...a),
    box: (w, h, d, c, x, y, z, o) => geo(shape('b', () => new THREE.BoxGeometry(1, 1, 1)), c, x, y, z, o, w, h, d),
    rbox: (w, h, d, r, c, x, y, z, o) => geo(shape(`r${n(w)},${n(h)},${n(d)},${n(r)}`, () => roundBox(w, h, d, r, r < 0.032 ? 3 : 5)), c, x, y, z, o),
    cyl: (rt, rb, h, c, x, y, z, o = {}) => { const g = o.seg || 20; return rt ? geo(shape(`c${(rb / rt).toFixed(3)},${g}`, () => new THREE.CylinderGeometry(1, rb / rt, 1, g)), c, x, y, z, o, rt, h, rt) : b.cone(rb, h, c, x, y, z, { ...o, seg: g }); },
    cone: (r, h, c, x, y, z, o = {}) => { const g = o.seg || 16; return geo(shape(`k${g}`, () => new THREE.ConeGeometry(1, 1, g)), c, x, y, z, o, r, h, r); },
    sph: (r, c, x, y, z, o = {}) => { const g = o.seg || 16; return geo(shape(`s${g}`, () => new THREE.SphereGeometry(1, g, Math.max(6, Math.round(g * 0.7)))), c, x, y, z, o, r); },
    tor: (R, r, c, x, y, z, o = {}) => geo(shape(`t${n(R)},${n(r)},${n(o.arc || 7)},${o.seg || 28}`, () => new THREE.TorusGeometry(R, r, o.seg ? 6 : 8, o.seg || 28, o.arc || Math.PI * 2)), c, x, y, z, o),
    pane: (w, h, c, x, y, z, o = {}) => { const u = o.nx || 1, v = o.ny || 1; return geo(shape(`p${u},${v}`, () => new THREE.PlaneGeometry(1, 1, u, v)), c, x, y, z, o, w, h, 1); },                       // flat, seen from one side; nx, ny = in how many pieces (for shade)
    lathe: (pts, c, x, y, z, o = {}) => geo(ready(new THREE.LatheGeometry(pts.map(([a, q]) => new THREE.Vector2(Math.max(a, 0.0001), q)), o.seg || 24)), c, x, y, z, o),   // turned on a lathe: pots, lampshades, table legs
    rod: (a, c, r, color, o = {}) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...c), d = B.clone().sub(A), l = d.length(), g = o.seg || 8, k = (o.r2 ?? r) / r; A.add(B).multiplyScalar(0.5); return geo(shape(`c${k.toFixed(3)},${g}`, () => new THREE.CylinderGeometry(1, k, 1, g)), color, A.x, A.y, A.z, { m: o.m, only: o.only }, r, l, r, _q.setFromUnitVectors(UP, d.normalize())); },
    only(name, fn) { const was = tag; tag = name; fn(b); tag = was; return b; },
    at(x, y, z, ry, fn, s = 1) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)), new THREE.Vector3(s, s, s)).premultiply(stack[stack.length - 1]); stack.push(m); fn(b); stack.pop(); return b; },
    // mats = other materials for some of the names, only here. ao = a floor height: whatever stands near it gets a little darker towards the bottom, the way corners do
    done(parent, { cast = true, mats = {}, ao = null } = {}) {
      const g = new THREE.Group();
      for (const key of Object.keys(parts)) {
        const list = parts[key], [k, only] = key.split('#'); if (!list.length) continue; const mt = mats[k] || MATS[k], lit = k !== 'glow' && !mt.isMeshBasicMaterial; let len = 0, ind = 0; for (const q of list) { len += q.pos.length; ind += q.idx.length; }
        const pos = new Float32Array(len), nor = new Float32Array(len), col = new Float32Array(len), uv = list[0].uv ? new Float32Array(len / 3 * 2) : null, idx = len / 3 > 65535 ? new Uint32Array(ind) : new Uint16Array(ind); let a = 0, e = 0;
        for (const q of list) { pos.set(q.pos, a); nor.set(q.nor, a); col.set(q.col, a); if (uv) uv.set(q.uv, a / 3 * 2); const first = a / 3, ix = q.idx; for (let i = 0; i < ix.length; i++) idx[e++] = ix[i] + first; a += q.pos.length; } parts[key] = [];
        if (ao !== null && lit) for (let i = 0; i < len; i += 3) { const v = 0.7 + 0.3 * Math.min(1, Math.max(0, (pos[i + 1] - ao) / 0.55)); if (v < 1) { col[i] *= v; col[i + 1] *= v; col[i + 2] *= v; } }
        const all = new THREE.BufferGeometry(); all.setAttribute('position', new THREE.BufferAttribute(pos, 3)); all.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); all.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (uv) all.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); all.setIndex(new THREE.BufferAttribute(idx, 1));
        const mesh = new THREE.Mesh(all, mt); mesh.name = k; if (only) { mesh.userData.only = only; mesh.visible = only === 'santa' || only === 'snow'; } mesh.castShadow = cast && lit && !mt.transparent; mesh.receiveShadow = lit; g.add(mesh);
      }
      parent?.add(g); return g;
    },
  };
  return b;
}

// A character from the house has about 80 parts. In an action game with ten people that is a lot, so each arm, leg and head
// is melted into one piece. It looks the same and still moves with the same joints.
export function bakeChar(c) {
  if (c.style) return c;          // the people of people.js are already made of a few pieces
  const skin = new THREE.Color(c.cfg.skin || '#f3c6a2'), nodes = []; c.root.traverse(o => { if (!o.isMesh) nodes.push(o); });
  for (const node of nodes) {
    const list = node.children.filter(o => o.isMesh); if (!list.length) continue; const geos = [];
    for (const m of list) {
      const mt = Array.isArray(m.material) ? m.material[0] : m.material, col = new THREE.Color(mt.map && c.cfg.shirt ? c.cfg.shirt : mt.color || '#ffffff'); if (mt.transparent && mt.opacity < 0.9) col.lerp(skin, 1 - mt.opacity);
      m.updateMatrix(); const g = ready(m.geometry.clone()).applyMatrix4(m.matrix); if (m.matrix.determinant() < 0) g.index.array.reverse(); geos.push(tinted(g, col)); node.remove(m); m.geometry.dispose(); mt.map?.dispose(); mt.dispose();
    }
    const one = new THREE.Mesh(mergeGeometries(geos), SOLID); one.castShadow = true; one.receiveShadow = false; for (const g of geos) g.dispose(); node.add(one);
  }
  return c;
}

// text on a little card that always faces the camera (names over heads, numbers that pop up)
export function label(text, { color = '#ffffff', back = 'rgba(35,36,58,.82)', dot = '', size = 0.34, depth = false } = {}) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), F = '600 44px Fredoka, sans-serif'; g.font = F; const pad = back ? 22 : 6, d = dot ? 34 : 0, w = Math.ceil(g.measureText(text).width) + pad * 2 + d; cv.width = w; cv.height = 66;
  g.font = F; if (back) { g.fillStyle = back; g.beginPath(); g.roundRect ? g.roundRect(0, 4, w, 58, 29) : g.rect(0, 4, w, 58); g.fill(); }
  if (dot) { g.fillStyle = dot; g.beginPath(); g.arc(pad + 10, 33, 11, 0, 7); g.fill(); }
  g.fillStyle = color; g.textBaseline = 'middle'; if (!back) { g.lineWidth = 8; g.strokeStyle = 'rgba(30,30,50,.75)'; g.lineJoin = 'round'; g.strokeText(text, pad + d, 35); } g.fillText(text, pad + d, 35);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: depth, depthWrite: false, toneMapped: false })); s.scale.set(size * w / 66, size, 1); s.renderOrder = 20; return s;
}
export function dispose(root) {
  root.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (m === SOLID || m === METAL || m === GLOW || m.userData.keep) continue; if (m.map && !m.map.userData?.keep) m.map.dispose(); m.dispose(); } });
}

// The lift's doors, the same on every floor: a pine-green frame with brass edges, a dial on top and half a snowflake on each door.
// open(1) slides the doors apart, needle(n) points the dial at floor n of `top`. Faces +z; the doorway is 1.3 wide.
export function liftPortal(parent, { x = 0, y = 0, z = 0, ry = 0, top = 7, cast = true } = {}) {
  const G1 = '#1d4436', G2 = '#286049', BR = '#e0aa45', W = 1.3, H = 2.3, P = 0.5, metal = { m: 'metal' }, root = new THREE.Group(); root.position.set(x, y, z); root.rotation.y = ry; parent.add(root);
  const b = batch(); b.box(W, H, 0.03, '#ffdf9e', 0, H / 2, 0.02, { m: 'glow' }); b.box(W * 0.9, H * 0.8, 0.032, '#ffedc4', 0, H * 0.52, 0.022, { m: 'glow' }); b.box(W, 0.05, 0.05, BR, 0, 0.95, 0.06, metal);
  for (const s of [-1, 1]) { b.box(P, H + 0.12, 0.28, G1, s * (W + P) / 2, (H + 0.12) / 2, 0.14); b.box(0.05, H, 0.31, BR, s * (W / 2 + 0.025), H / 2, 0.155, metal); b.box(0.05, H, 0.3, BR, s * (W / 2 + P - 0.02), H / 2, 0.145, metal); b.box(P + 0.08, 0.12, 0.34, BR, s * (W + P) / 2, 0.06, 0.16, metal); }
  b.box(W + P * 2 + 0.1, 0.34, 0.34, G1, 0, H + 0.27, 0.17); for (const v of [0.12, 0.43]) b.box(W + P * 2 + 0.14, 0.045, 0.37, BR, 0, H + v, 0.17, metal);
  b.cyl(0.52, 0.52, 0.05, BR, 0, H + 0.44, 0.13, { rx: Math.PI / 2, seg: 40, m: 'metal' }); b.cyl(0.46, 0.46, 0.06, '#fff6e0', 0, H + 0.44, 0.14, { rx: Math.PI / 2, seg: 40 });
  const deg = (n) => (78 - (n / top) * 156) * Math.PI / 180; for (let i = 0; i <= top; i++) { const a = deg(i) + Math.PI / 2; b.box(0.022, 0.075, 0.012, '#3b2a08', Math.cos(a) * 0.38, H + 0.44 + Math.sin(a) * 0.38, 0.175, { rz: a - Math.PI / 2 }); }
  b.box(0.13, 0.3, 0.03, BR, W / 2 + P / 2, 1.18, 0.29, metal); for (const v of [1.25, 1.12]) b.cyl(0.035, 0.035, 0.03, '#ffe8a8', W / 2 + P / 2, v, 0.31, { rx: Math.PI / 2, m: 'glow', seg: 12 }); b.done(root, { cast });
  const doors = [-1, 1].map(s => { const g = new THREE.Group(), q = batch(), w = W / 2; q.box(w, H, 0.05, G2, 0, H / 2, 0.09); for (const v of [0.1, H - 0.1]) q.box(w - 0.1, 0.02, 0.012, BR, 0, v, 0.118, metal); q.box(0.02, H - 0.2, 0.012, BR, s * (w / 2 - 0.05), H / 2, 0.118, metal);
    const c = -s * w / 2, cy = 1.25; for (const a of [90, 150, 210, 270].map(v => v * Math.PI / 180)) { const dx = Math.cos(a) * -s, dy = Math.sin(a), tip = (r, t) => [c + Math.cos(a + t) * -s * r, cy + Math.sin(a + t) * r, 0.12]; q.rod([c, cy, 0.12], [c + dx * 0.5, cy + dy * 0.5, 0.12], 0.012, BR, { m: 'metal', seg: 6 }); for (const t of [-0.3, 0.3]) if ((dx || 1) && !(Math.abs(Math.cos(a)) < 0.01 && Math.cos(a + t) > 0)) q.rod([c + dx * 0.28, cy + dy * 0.28, 0.12], tip(0.42, t), 0.01, BR, { m: 'metal', seg: 6 }); }
    q.done(g, { cast: false }); g.position.x = s * W / 4; root.add(g); return g; });
  const hand = new THREE.Group(), q = batch(); q.box(0.03, 0.34, 0.012, '#c33a31', 0, 0.16, 0); q.sph(0.045, BR, 0, 0, 0, { m: 'metal', seg: 12 }); q.done(hand, { cast: false }); hand.position.set(0, H + 0.45, 0.19); root.add(hand);
  let k = 0, goal = 0, at = 0, to = 0; hand.rotation.z = deg(0);
  return { root, width: W + P * 2, height: H + 0.98, open: (v) => { goal = v; }, needle: (n, now) => { to = n; if (now) { at = n; hand.rotation.z = deg(n); } },
    update(dt) { if (k !== goal) { k += Math.sign(goal - k) * Math.min(Math.abs(goal - k), dt * 2.2); const e = k * k * (3 - 2 * k); doors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * (W / 4 + e * 0.5); }); } if (at !== to) { at += (to - at) * Math.min(1, dt * 3); if (Math.abs(to - at) < 0.01) at = to; hand.rotation.z = deg(at); } } };
}
