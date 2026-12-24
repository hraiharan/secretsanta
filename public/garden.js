// The green summer garden: what a games house looks like without snow. Grass, leafy trees between the pines, flower borders where the
// snow would lie in heaps, wild flowers in the field, butterflies by day and fireflies by night. looks.js hides the snow itself.
// This file is only loaded, and all of this only made, when a house uses the look for the first time.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { batch, tinted } from './kit3d.js?v=26';

const TAU = Math.PI * 2, Q = Math.PI / 2, UP = new THREE.Vector3(0, 1, 0);
const dice = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

export function createGarden({ scene, canvasTex, LAND, PL, piles, free, gnome, bed, lite }) {
  const grown = [];                                              // everything that has to grow when the snow melts, see grow()
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const r = dice(4242), pick = (l) => l[r() * l.length | 0], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  // everything here is one kind of material (with vertexColors), so the graphics chip has only one thing to learn
  const mats = [], std = (o) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, vertexColors: true, ...o }); mats.push([m, m.color.clone()]); return m; }, WHITE = new THREE.Color('#ffffff'), air = new THREE.Color();
  // the same shape seen from both sides, both lit from above: a blade of grass is never black
  const both = (g) => { const n = g.attributes.position.count, i = g.index ? [...g.index.array] : Array.from({ length: n }, (_, k) => k); g.setIndex([...i, ...i.map((_, k) => i[k - k % 3 + [0, 2, 1][k % 3]])]); return g; };
  // many copies of one shape: list = [x, y, z, turn, width, height, colour]
  const many = (geo, material, list, cast = false) => {
    if (!geo.attributes.color) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3)); const o = new THREE.InstancedMesh(geo, material, Math.max(1, list.length)); o.count = list.length;
    list.forEach(([x, y, z, a, w, h, c], i) => { o.setMatrixAt(i, m4.compose(p.set(x, y, z), q.setFromAxisAngle(UP, a), s.set(w, h, w))); o.setColorAt(i, col.set(c || '#ffffff')); });
    o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); root.add(o); grown.push({ o, list, at: null, is: new Float32Array(list.length).fill(1) }); return o;
  };

  // ───────── the ground: other pictures on the same surfaces ─────────
  const GRASS = ['#6f9f45', '#7dac4f', '#64933e', '#88b558'];
  const grass = (g, W, H, n, soft = 26) => {                     // soft light and dark patches, then blades. What goes over one side comes back on the other, so it can be laid side by side
    g.fillStyle = '#74a448'; g.fillRect(0, 0, W, H); const wrap = (x, y, R, f) => { for (const a of x < R ? [0, W] : x > W - R ? [0, -W] : [0]) for (const b of y < R ? [0, H] : y > H - R ? [0, -H] : [0]) f(x + a, y + b); };
    for (let i = 0; i < soft; i++) { const R = W * (0.1 + r() * 0.12), c = i % 2 ? '150,190,92' : '82,126,52'; wrap(r() * W, r() * H, R, (x, y) => { const k = g.createRadialGradient(x, y, 0, x, y, R); k.addColorStop(0, `rgba(${c},.34)`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(x - R, y - R, R * 2, R * 2); }); }
    for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H, h = 4 + r() * 7; g.strokeStyle = GRASS[r() * 4 | 0]; g.globalAlpha = 0.35 + r() * 0.4; g.lineWidth = 1 + r() * 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y - h); g.stroke(); } g.globalAlpha = 1;
  };
  const lawnTex = canvasTex(2048, 2048, (g, W) => {
    const k = W / (2 * PL), X = (v) => (v + PL) * k; grass(g, W, W, 26000, 40);
    g.save(); g.translate(W / 2, W / 2); g.rotate(Math.PI / 4); for (let i = -12; i < 12; i += 2) { g.fillStyle = 'rgba(214,240,150,.10)'; g.fillRect(i * W / 15, -W, W / 15, W * 2); g.fillStyle = 'rgba(30,70,20,.07)'; g.fillRect((i + 1) * W / 15, -W, W / 15, W * 2); } g.restore();      // mown in stripes
    for (let i = 0; i < 420; i++) { const x = r() * W, y = r() * W, c = r() < 0.75 ? '#fffdf4' : '#ffe071'; g.fillStyle = c; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(x + Math.cos(j * TAU / 5) * 3.2, y + Math.sin(j * TAU / 5) * 3.2, 2.3, 0, 7); g.fill(); } g.fillStyle = '#e9a92c'; g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
    const pave = (x0, x1, z0, z1) => { for (let x = x0; x < x1 - 0.05; x += 0.62) for (let z = z0; z < z1 - 0.05; z += 0.62) { const v = r() * 20; g.fillStyle = `rgb(${200 + v | 0},${188 + v | 0},${166 + v | 0})`; g.beginPath(); g.roundRect(X(x) + 4, X(z) + 4, Math.min(0.62, x1 - x) * k - 8, Math.min(0.62, z1 - z) * k - 8, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(X(x) + 9, X(z) + 7, Math.min(0.62, x1 - x) * k - 18, 3); } };
    pave(-2.0, 0.0, 4.3, 9.2); pave(0.0, 6.9, 6.3, 7.7); pave(5.3, 6.9, -3.0, 6.3);
  });
  const fieldTex = canvasTex(512, 512, (g, W) => grass(g, W, W, 2600, 12)); fieldTex.wrapS = fieldTex.wrapT = THREE.RepeatWrapping; fieldTex.repeat.copy(LAND.field.map.repeat);
  // stone and trodden ground: the same picture in warmer colours
  const warm = (m, c) => { const im = m.map.image, t = canvasTex(im.width, im.height, (g, W, H) => { g.drawImage(im, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = c; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-over'; }); t.repeat.copy(m.map.repeat); t.wrapS = m.map.wrapS; t.wrapT = m.map.wrapT; return t; };
  const swaps = [[LAND.top, lawnTex, 'grass'], [LAND.field, fieldTex, 'grass'], ...LAND.stone.map(m => [m, warm(m, '#ecdcc0'), 'stone']), [LAND.trod, warm(LAND.trod, '#b99a6c'), 'stone'], [LAND.side, fieldTex, 'grass']].map(([m, green, kind]) => ({ m, green, snow: m.map, kind }));

  // ───────── trees ─────────
  const blob = (list) => mergeGeometries(list.map(([x, y, z, R, k]) => tinted(new THREE.IcosahedronGeometry(1, lite ? 1 : 2).scale(R, R * 0.92, R).translate(x, y, z), '#ffffff', (a, b) => k * (0.8 + 0.24 * Math.min(1, Math.max(0, (b - y) / R + 0.5))))));
  const crown = blob([[0, 2.35, 0, 0.98, 1], [0.72, 2.0, 0.22, 0.68, 0.92], [-0.66, 2.05, -0.28, 0.72, 0.95], [0.12, 1.95, -0.74, 0.64, 0.86], [-0.2, 1.92, 0.72, 0.66, 0.97], [0.16, 3.05, -0.08, 0.66, 1.08]]);
  const spots = LAND.spots.map((o, i) => [...o, i]).filter(o => o[2] > 0.1), leafy = spots.filter((_, i) => i % 5 !== 0 && i % 5 !== 3), GREENS = ['#6fa544', '#5b9440', '#83b34d', '#4f8a43', '#94bd55'];
  many(crown, std({ vertexColors: true }), leafy.map(([x, z, k, a], i) => [x, 0, z, a, k * (0.92 + r() * 0.3), k * (0.9 + r() * 0.3), i % 8 === 3 ? '#dc7f9f' : pick(GREENS)]), true);
  many(new THREE.CylinderGeometry(0.1, 0.17, 2, 8).translate(0, 1, 0), std({ color: '#6d5140' }), leafy.map(([x, z, k, a]) => [x, 0, z, a, k, k]), true);
  const gone = new THREE.Matrix4().makeScale(0, 0, 0), kept = leafy.map(o => { const m = new THREE.Matrix4(); LAND.pine.getMatrixAt(o[4], m); return [o[4], m, o[0], o[1], 1]; });

  // ───────── flowers ─────────
  const petal = new THREE.CircleGeometry(0.5, 7).scale(0.62, 1, 1).translate(0, 0.62, 0).rotateX(-Q + 0.32), head = mergeGeometries(Array.from({ length: 5 }, (_, i) => petal.clone().rotateY(i * TAU / 5))), heart = new THREE.SphereGeometry(0.3, 8, 5).scale(1, 0.6, 1).translate(0, 0.08, 0);
  const flowers = [], stems = [], bushes = [], tufts = [], FLOWER = ['#ffffff', '#ffd23f', '#f2658b', '#e2483d', '#8f6fe0', '#5d8ff0', '#ff9b3d'];
  const flower = (x, z, y, k, c) => { flowers.push([x, y, z, r() * 6, k, k, c]); stems.push([x, 0, z, 0, 1, y, '#5c9440']); };
  for (const [x, z, w, , h, yaw] of piles) {                                              // a border of low green and flowers along the house, the fence and the plaza
    const c = pick(FLOWER), d = pick(FLOWER); bushes.push([x, 0, z, yaw + r(), 0.3 + w * 0.26, 0.2 + h * 0.2, pick(['#558f3b', '#639c43', '#477f39', '#6ea548'])]);
    for (let i = 0, n = lite ? 3 : 5; i < n; i++) { const a = r() * TAU, e = (0.14 + r() * 0.3) * (0.7 + w * 0.4); flower(x + Math.cos(a) * e, z + Math.sin(a) * e, 0.24 + h * 0.13 + r() * 0.13, 0.075 + r() * 0.035, r() < 0.6 ? c : d); }
  }
  for (let i = 0; i < (lite ? 26 : 60); i++) {                                            // patches of wild flowers in the field
    let x, z, n = 0; do { const a = r() * TAU, d = 10.5 + r() * 17; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (!free(x, z) && ++n < 30); if (n >= 30) continue; const c = pick(FLOWER), d = pick(FLOWER);
    for (let j = 0, k = 7 + r() * 8; j < k; j++) { const u = x + (r() - 0.5) * 2.2, v = z + (r() - 0.5) * 2.2; if (free(u, v)) flower(u, v, 0.16 + r() * 0.2, 0.08 + r() * 0.045, r() < 0.7 ? c : d); }
  }
  for (let i = 0; i < (lite ? 260 : 900); i++) { const a = r() * TAU, d = 9.6 + r() * 20, x = Math.cos(a) * d, z = Math.sin(a) * d; if (free(x, z)) tufts.push([x, 0, z, r() * 6, 0.7 + r() * 0.8, 0.6 + r() * 0.9, pick(['#7fb04e', '#6b9c43', '#8dbb5a', '#5d8f3c'])]); }
  const clump = blob([[0, 0.32, 0, 0.62, 1], [0.55, 0.2, 0.18, 0.46, 0.94], [-0.52, 0.22, -0.12, 0.5, 0.97], [0.1, 0.18, -0.5, 0.42, 0.88], [-0.12, 0.2, 0.5, 0.44, 0.98]]), blade = (x, z, a, h) => { const g = new THREE.BufferGeometry(), w = 0.022, c = Math.cos(a), e = Math.sin(a); g.setAttribute('position', new THREE.Float32BufferAttribute([x - c * w, 0, z - e * w, x + c * w, 0, z + e * w, x + c * h * 0.35, h, z + e * h * 0.35], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); return g; };
  many(clump, std({ vertexColors: true }), bushes); many(both(head), std({ roughness: 0.75 }), flowers); many(heart, std({ color: '#f0b429' }), flowers.map(f => f.slice(0, 6)));
  many(new THREE.CylinderGeometry(0.007, 0.01, 1, 4).translate(0, 0.5, 0), std({}), stems);
  many(both(mergeGeometries([[0, 0, 0.2, 0.2], [0.03, 0.02, 1.6, 0.16], [-0.03, 0.02, 2.9, 0.18], [0.01, -0.03, 4.1, 0.14], [0, 0.03, 5.2, 0.17]].map(a => blade(...a)))), std({}), tufts);

  // ───────── where the two snowmen stand: a gnome who guards the gate, and a bed of sunflowers ─────────
  const pops = [[gnome[0], gnome[1]], [bed[0], bed[1]]].map(([x, z]) => { const g = new THREE.Group(); root.add(g); return { g, x, z }; });
  { const b = batch(), RED = '#cf3b33', BLUE = '#3d6fb0', SKIN = '#f0bd97', BEARD = '#fbf7ee';
    b.at(gnome[0], 0, gnome[1], gnome[2], () => {
      b.cyl(0.62, 0.66, 0.1, '#a9a196', 0, 0.05, 0, { seg: 26 }); for (const k of [-1, 1]) { b.rbox(0.24, 0.17, 0.4, 0.07, '#5b3a26', k * 0.17, 0.18, 0.08); b.cyl(0.13, 0.14, 0.26, '#6b5a45', k * 0.16, 0.36, 0, { seg: 12 }); }
      b.lathe([[0.001, 0.4], [0.34, 0.42], [0.42, 0.6], [0.38, 0.9], [0.24, 1.12], [0.001, 1.16]], BLUE, 0, 0, 0, { seg: 26 }); b.tor(0.415, 0.035, '#4a2f1e', 0, 0.66, 0, { rx: Q, seg: 28 }); b.box(0.13, 0.1, 0.04, '#e8b64c', 0, 0.66, 0.43, { m: 'metal' });
      for (const k of [-1, 1]) { b.rod([k * 0.3, 1.0, 0], [k * 0.47, 0.72, 0.2], 0.095, BLUE); b.sph(0.095, SKIN, k * 0.48, 0.69, 0.23, { seg: 12 }); } b.sph(0.27, SKIN, 0, 1.24, 0.02, { seg: 20 }); b.sph(0.072, '#e59a7c', 0, 1.22, 0.29, { seg: 12 });
      for (const k of [-1, 1]) { b.sph(0.03, '#2a2020', k * 0.1, 1.31, 0.245, { seg: 8 }); b.sph(0.1, BEARD, k * 0.09, 1.13, 0.25, { s: [1.15, 0.6, 0.7], seg: 12 }); } b.sph(0.25, BEARD, 0, 1.03, 0.16, { s: [1, 1.1, 0.72], seg: 16 }); b.cone(0.2, 0.36, BEARD, 0, 0.8, 0.24, { rx: Math.PI - 0.12, seg: 14 });
      b.cone(0.33, 0.8, RED, 0, 1.76, -0.03, { rx: -0.1, seg: 24 }); b.tor(0.29, 0.05, '#b32f28', 0, 1.39, 0.01, { rx: Q - 0.08, seg: 26 });
      b.rod([0.48, 0.1, 0.27], [0.48, 1.52, 0.27], 0.02, '#7a5236'); b.at(0.48, 1.55, 0.3, 0, () => sunflower(b, 0.2)); }); b.done(pops[0].g);
    b.at(bed[0], 0, bed[1], Math.PI / 4, () => {
      for (const k of [-1, 1]) { b.rbox(1.34, 0.3, 0.09, 0.02, '#9a6a45', 0, 0.15, k * 0.42); b.rbox(0.09, 0.3, 0.92, 0.02, '#8a5e3c', k * 0.64, 0.15, 0); } b.box(1.26, 0.05, 0.82, '#5a3f2c', 0, 0.24, 0);
      [[-0.42, -0.16, 1.55, 0.25], [0.02, -0.2, 1.9, 0.29], [0.44, -0.12, 1.42, 0.24]].forEach(([x, z, h, k], i) => { b.rod([x, 0.24, z], [x + 0.03, h, z], 0.026, '#5f8f3c', { seg: 7 }); for (const [y, d] of [[0.45, 1], [0.62, -1], [0.78, 1]]) b.sph(0.13, '#6fa347', x + d * 0.13, 0.24 + (h - 0.24) * y, z + 0.03, { s: [1.15, 0.16, 0.6], rz: d * 0.45, seg: 9 }); b.at(x + 0.03, h, z + 0.05, (i - 1) * -0.2, () => sunflower(b, k)); });
      for (const [x, z, c] of [[-0.46, 0.22, '#e2483d'], [-0.2, 0.26, '#f2658b'], [0.08, 0.2, '#ffd23f'], [0.32, 0.27, '#8f6fe0'], [0.5, 0.18, '#ffffff']]) { b.sph(0.11, '#5f9a43', x, 0.3, z, { s: [1.1, 0.8, 1], seg: 9 }); for (let i = 0; i < 5; i++) b.sph(0.035, c, x + Math.cos(i * TAU / 5) * 0.06, 0.4 + (i % 2) * 0.02, z + Math.sin(i * TAU / 5) * 0.06, { seg: 7 }); } });
    b.done(pops[1].g); }
  function sunflower(b, R) { b.at(0, 0, 0, 0, () => { for (let i = 0; i < 14; i++) { const a = i * TAU / 14; b.geo(new THREE.SphereGeometry(1, 8, 6), i % 2 ? '#ffc928' : '#f7b21c', Math.cos(a) * R * 0.78, Math.sin(a) * R * 0.78, 0.01, { rz: a, s: [R * 0.36, R * 0.15, R * 0.06] }); } b.cyl(R * 0.52, R * 0.52, R * 0.26, '#5b3a20', 0, 0, 0.01, { rx: Q, seg: 18 }); b.cyl(R * 0.34, R * 0.34, R * 0.28, '#7a5230', 0, 0, 0.012, { rx: Q, seg: 16 }); }); }

  // ───────── butterflies by day, fireflies by night ─────────
  const BF = lite ? 7 : 14, wing = new THREE.ShapeGeometry(new THREE.Shape([[0, -0.02], [0.05, -0.1], [0.12, -0.12], [0.15, -0.05], [0.1, 0.0], [0.18, 0.05], [0.19, 0.14], [0.11, 0.16], [0.03, 0.09], [0, 0.03]].map(a => new THREE.Vector2(...a)))).rotateX(-Q);
  wing.setAttribute('color', new THREE.BufferAttribute(new Float32Array(wing.attributes.position.count * 3).fill(1), 3)); const wings = new THREE.InstancedMesh(both(wing), std({ roughness: 0.6 }), BF * 2); wings.frustumCulled = false; wings.castShadow = false; root.add(wings);
  const flies = Array.from({ length: BF }, (_, i) => { const f = i % 3 === 2 ? pick(piles) : pick(piles.slice(0, 60)), c = pick(['#ff9b3d', '#ffd23f', '#6fb7f2', '#f7f3ff', '#f2658b']); for (const k of [0, 1]) wings.setColorAt(i * 2 + k, col.set(c)); return { x: f[0], z: f[1], a: r() * 6, b: r() * 6, v: 0.35 + r() * 0.3, R: 0.8 + r() * 1.1, yaw: 0, px: f[0], pz: f[1] }; });
  const GN = lite ? 26 : 60, gp = new Float32Array(GN * 3), glow = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: lite ? 9 : 8, sizeAttenuation: false, color: '#e6ff7a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, map: canvasTex(32, 32, (g) => { const k = g.createRadialGradient(16, 16, 0, 16, 16, 16); k.addColorStop(0, '#fff'); k.addColorStop(0.3, 'rgba(255,255,255,.8)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 32, 32); }) }));
  glow.geometry.setAttribute('position', new THREE.BufferAttribute(gp, 3)); glow.frustumCulled = false; root.add(glow); const lamps = Array.from({ length: GN }, () => { const f = pick(piles); return [f[0] + (r() - 0.5) * 3, 0.3 + r() * 1.5, f[1] + (r() - 0.5) * 3, r() * 6, 0.2 + r() * 0.4]; });
  const e = new THREE.Euler(), one = new THREE.Vector3();
  function update(dt, t, night, tint) {
    if (!root.visible) return; air.copy(tint).lerp(WHITE, 0.18); for (const [m, c] of mats) m.color.copy(c).multiply(air);      // blue at night, warm at sunset, like the grass
    const day = Math.max(0, 1 - night * 2.2) * life; wings.visible = day > 0.02;
    if (wings.visible) { flies.forEach((f, i) => {
      const u = t * f.v, x = f.x + Math.sin(u + f.a) * f.R + Math.sin(u * 2.3 + f.b) * 0.35, z = f.z + Math.cos(u * 0.8 + f.b) * f.R + Math.cos(u * 1.9 + f.a) * 0.35, y = 0.75 + Math.sin(u * 1.7 + f.a) * 0.3 + Math.sin(t * 5 + f.b) * 0.05, turn = Math.atan2(x - f.px, z - f.pz); f.px = x; f.pz = z; if (dt > 0) f.yaw = turn; const flap = 0.25 + Math.abs(Math.sin(t * 9 + f.a)) * 1.05;
      for (const k of [0, 1]) { e.set(0, f.yaw + Math.PI, k ? flap : -flap, 'YXZ'); q.setFromEuler(e); wings.setMatrixAt(i * 2 + k, m4.compose(p.set(x, y, z), q, one.set(k ? day : -day, day, day).multiplyScalar(1.7))); }
    }); wings.instanceMatrix.needsUpdate = true; }
    glow.material.opacity = Math.max(0, Math.min(1, (night - 0.45) * 2.4)) * life; glow.visible = glow.material.opacity > 0.02;
    if (glow.visible) { lamps.forEach(([x, y, z, a, v], i) => { const on = Math.sin(t * (0.7 + v) + a * 3) > -0.35; gp[i * 3] = x + Math.sin(t * v + a) * 0.7; gp[i * 3 + 1] = on ? y + Math.sin(t * v * 1.7 + a) * 0.25 : -5; gp[i * 3 + 2] = z + Math.cos(t * v * 0.8 + a) * 0.7; }); glow.geometry.attributes.position.needsUpdate = true; }
  }
  // k = 0: all snow, 1: all green. In between everything grows by itself as soon as the snow is gone where it stands (bareAt, see thaw.js), and the pines
  // make room for the leafy trees. The ground is done by thaw.js until then
  let life = 1, on = null; const part = (k, a, len) => Math.min(1, Math.max(0, (k - a) / len)), out = (v) => (v >= 1 ? 1 : v <= 0 ? 0 : 1 + 2.3 * (v - 1) ** 3 + 1.3 * (v - 1) ** 2);      // a little too far, and back
  function grow(k, bareAt) {
    root.visible = k > 0; const all = k >= 1; if (on !== all) { on = all; for (const w of swaps) { if (!w.m.map !== !(all ? w.green : w.snow)) w.m.needsUpdate = true; w.m.map = all ? w.green : w.snow; } }
    if (!root.visible) { for (const n of kept) turn(n, 1); LAND.pine.instanceMatrix.needsUpdate = LAND.trunk.instanceMatrix.needsUpdate = true; for (const f of grown) f.at = null; return; }
    life = all ? 1 : part(k, 0.8, 0.2);
    for (const f of grown) {
      if (!all) f.at ||= f.list.map(([x, , z]) => bareAt(x, z) + 0.02 + r() * 0.05); let moved = false;
      f.list.forEach(([x, y, z, a, w, h], i) => { const g = all ? 1 : Math.max(0.0001, out(part(k, f.at[i], 0.2))); if (f.is[i] === Math.fround(g)) return; f.is[i] = g; moved = true; f.o.setMatrixAt(i, m4.compose(p.set(x, y * g, z), q.setFromAxisAngle(UP, a), s.set(w * g, h * g, w * g))); });
      if (moved) f.o.instanceMatrix.needsUpdate = true;
    }
    for (const n of kept) turn(n, all ? 0 : 1 - part(k, bareAt(n[2], n[3]) + 0.06, 0.13)); LAND.pine.instanceMatrix.needsUpdate = LAND.trunk.instanceMatrix.needsUpdate = true;
    for (const { g, x, z } of pops) { const v = all ? 1 : Math.max(0.0001, out(part(k, bareAt(x, z) + 0.13, 0.12))); g.scale.setScalar(v); g.position.set(x * (1 - v), 0, z * (1 - v)); g.visible = v > 0.01; }
  }
  function turn(n, v) { if (n[4] === v) return; n[4] = v; const m = v ? m4.copy(n[1]).scale(s.set(v, v, v)) : gone; LAND.pine.setMatrixAt(n[0], m); LAND.trunk.setMatrixAt(n[0], m); }
  return { root, grow, update, swaps };
}
