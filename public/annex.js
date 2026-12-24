// The two buildings left of the plaza, in the style of the house. The common room is a glass pavilion under a flat black roof with a big
// skylight. The games tower behind it is a stack of glass boxes, one storey for every floor, lit in that floor's colour, with a glass lift in front.
// plaza.js calls buildAnnex(…). Whatever would hide the room while you are inside goes into `roof`, which fades away.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { batch, addSkin, hasSkin, GLOW } from './kit3d.js?v=26';
import { skins } from './surfaces.js?v=26';
import * as A from './arch.js?v=26';

const { STEEL, STEEL2, OAK, BRASS, SNOW, WARM, tone, dice } = A, Q = Math.PI / 2, FO = 'Fredoka, sans-serif';
const RF = { x0: -18.9, x1: -7.1, z0: 10.46, z1: 22.4, y: 3.2, h: 0.42, sky: [-17.0, -9.6, 12.2, 20.2] };                          // the roof of the pavilion and the skylight in it
const TW = { y: 3.55, h: 1.24, core: [-14.6, -12.3], box: [[-15.7, -11.3, 5.4, 9.6], [-15.7, -11.3, 5.4, 9.6], [-15.2, -10.7, 5.9, 9.75], [-15.2, -10.7, 5.9, 9.75], [-16.3, -11.8, 5.2, 9.5], [-16.3, -11.8, 5.2, 9.5], [-15.6, -11.2, 5.5, 9.7]] };   // the seven storeys: x0, x1, z0, z1
const TOP = TW.y + TW.h * TW.box.length;
const WALLS = ['#7a2c37', '#6a3f86', '#dccfb9', '#5d4487', '#2f8290', '#d3b685', '#2f8a60'], GROUND = ['#8a5a38', '#3a2350', '#b0a796', '#5a3826', '#9fb3b2', '#c39a62', '#98b7a0'], LINE = ['#ff5a4a', '#ff7a3a', '#ffc24e', '#b18cff', '#4fe0e8', '#7fd0ff', '#6fe09a', '#ffcf7a'];

// the house's own wood and snow, so everything here matches it
function woods(TEX, MAT) { if (hasSkin('cedar')) return; const like = (map, rough) => new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: rough }); addSkin('cedar', like(TEX.wood, 0.62), { tile: 2.3 }); addSkin('deck', like(TEX.deck, 0.7), { tile: 2.2 }); addSkin('snow', MAT.snow); }

// how high the buildings are at this place (0 = open sky): no snow falls below that
export const roofAt = (x, z) => (x > -16.4 && x < -10.6 && z > 5.1 && z <= 10.46 ? TOP + 0.1 : x > RF.x0 && x < RF.x1 + 0.2 && z > RF.z0 && z < RF.z1 ? RF.y + RF.h + 0.15 : 0);

// words cut out of steel: a lit face and a dark edge a few centimetres deep, standing in the plane that looks towards +z
function letters(canvasTex, parent, text, w, h, { x, y, z, ry = 0, deep = 0.1, down = false, face = '#ffe9bd', day = face, edge = '#5a3d26', px = 210 }) {
  const W = down ? 200 : 2048, H = Math.round(W * h / w), tex = canvasTex(W, H, () => {}), draw = () => {
    const g = tex.image.getContext('2d'); g.clearRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${px}px ${FO}`; if (down) [...text].forEach((c, i) => g.fillText(c, W / 2, H * (i + 0.55) / text.length)); else { try { g.letterSpacing = '14px'; } catch { /* older phones */ } g.fillText(text, W / 2, H * 0.54); } tex.needsUpdate = true; };
  draw(); document.fonts?.load(`600 ${px}px ${FO}`).then(draw).catch(() => {});
  const g = new THREE.Group(), layers = [1, 2, 3, 4].map(i => new THREE.PlaneGeometry(w, h).translate(0, 0, -deep * i / 4)), o = { map: tex, transparent: true, toneMapped: false };
  const side = new THREE.Mesh(mergeGeometries(layers.reverse()), new THREE.MeshBasicMaterial({ ...o, color: edge })), front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ ...o, color: face })); side.renderOrder = 4; front.renderOrder = 5; g.add(side, front); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const base = new THREE.Color(face), noon = new THREE.Color(day); return (night) => front.material.color.copy(noon).lerp(base, night).multiplyScalar(0.96 + 0.2 * night);
}

// The room itself: an oiled oak floor laid in herringbone with soft shadows under the furniture, two walls of dark cedar washed with light
// from above, slim steel posts, and the cut edge of the walls on top (you see it once the roof is gone).
export function buildShell({ hallG, HALL, TEX, canvasTex, bx, MAT, LIFT, lite }) {
  const { x0: X0, x1: X1, z0: Z0, z1: Z1, floor: HF, wall: WH } = HALL, W = X0 + 0.2, N = Z0 + 0.2, CZ = (Z0 + Z1) / 2, h = WH - HF, r = dice(5150); woods(TEX, MAT);
  bx(X0 - 0.15, X1 + 0.15, -0.02, 0.06, Z0 - 0.15, Z1 + 0.15, MAT.stone, hallG);
  // ───────── floor ─────────
  const u = lite ? 118 : 190, FW = Math.round((X1 - W) * u), FH = Math.round((Z1 - N) * u), X = (v) => (v - W) * u, down = (z) => z - N + W;       // softShadows uses one ruler for both directions, so z is moved over to where x starts
  const tex = canvasTex(FW, FH, (g) => {
    const S = Math.max(FW, FH), b = 0.3 * u; g.fillStyle = '#4a2e1c'; g.fillRect(0, 0, FW, FH); g.save(); g.beginPath(); g.rect(b, b, FW - b * 2, FH - b * 2); g.clip(); A.herringbone(g, r, S, u * 0.17, [158, 108, 68], 5, 30); g.restore(); g.strokeStyle = '#d8a04a'; g.lineWidth = u * 0.022; g.strokeRect(b, b, FW - b * 2, FH - b * 2); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = u * 0.012; g.strokeRect(b - u * 0.03, b - u * 0.03, FW - b * 2 + u * 0.06, FH - b * 2 + u * 0.06);
    for (const d of [0, 1]) { const q = d ? g.createLinearGradient(0, 0, 1.6 * u, 0) : g.createLinearGradient(0, 0, 0, 1.6 * u); q.addColorStop(0, 'rgba(22,10,6,.6)'); q.addColorStop(0.3, 'rgba(22,10,6,.24)'); q.addColorStop(1, 'rgba(22,10,6,0)'); g.fillStyle = q; g.fillRect(0, 0, FW, FH); }
    const fire = g.createRadialGradient(X(W + 1.5), (CZ - N) * u, 0, X(W + 1.5), (CZ - N) * u, 3.4 * u); fire.addColorStop(0, 'rgba(255,176,92,.3)'); fire.addColorStop(1, 'rgba(255,176,92,0)'); g.fillStyle = fire; g.fillRect(0, 0, FW, FH);
    const box = (a, c, z0, z1) => [a, c, down(z0), down(z1)], dot = (x, z, R) => [x, down(z), R];
    A.softShadows(g, X, u, [box(W, W + 1.2, 14.4, 17.6), box(-16.4, -13.8, 13.24, 14.14), box(-16.4, -13.8, 17.86, 18.76), box(-18.1, -15.1, N, 11.42), box(W, W + 0.44, 11.52, 14.2), box(W, W + 0.38, 17.66, 18.88), box(W, W + 0.8, 19.1, 20.8), box(W + 1.18, W + 1.56, 19.32, 20.6), box(LIFT.x - 1.15, LIFT.x + 1.15, N, N + 0.32)], [dot(-9.35, 11.55, 0.8), dot(-17.95, 21, 0.26), dot(-14.2, 21, 0.24), dot(-8.85, 18.35, 0.2), dot(-10.5, 18.15, 0.24), dot(-13.42, 18.72, 0.16), dot(-16.9, 14.48, 0.38)], { a: 0.55, blur: 0.4 });
  });
  bx(X0, X1, 0, HF - 0.001, Z0, Z1, MAT.trim, hallG); const floor = new THREE.Mesh(new THREE.PlaneGeometry(X1 - W, Z1 - N), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.58 })); floor.rotation.x = -Q; floor.position.set((W + X1) / 2, HF + 0.001, (N + Z1) / 2); floor.receiveShadow = true; hallG.add(floor);
  // ───────── walls ─────────
  const b = batch(), PL = '#b9aa9c', led = { led: 0.6, base: 0.95 }; bx(X0, X1, 0, WH, Z0, Z0 + 0.19, MAT.dark2, hallG); bx(X0, X0 + 0.19, 0, WH, Z0, Z1, MAT.dark2, hallG);
  const side = (x0, x1, posts, lamps, open) => { A.wall(b, x0, x1, h, PL, { m: 'cedar', step: 0.3, light: A.lit({ x0, x1, h, ...led, lamps, ...open }) }); A.wallEdges(b, x0, x1, h, { th: 0.2, led: WARM }); for (const x of posts) { b.box(0.1, h, 0.05, STEEL, x, h / 2, 0.025); b.box(0.03, h, 0.07, STEEL2, x, h / 2, 0.035); } };
  b.at(0, HF, N, 0, () => side(W, X1, [-14.82, -12.14, -10.34], [[-17.9, 2.62, 0.5], [-15.3, 2.62, 0.5], [-11.2, 3.0, 0.5]], { right: false }));
  b.at(W, HF, 0, Q, () => side(-Z1, -N, [-14.33, -17.63, -18.98, -21.36], [[-20.1, 3.0, 0.55]], { left: false })); b.done(hallG, { cast: false });
}

export function buildAnnex({ scene, hallG, roof, HALL, LIFT, MAT, TEX, glassM, canvasTex, glassWall, lightString, icicles, ob, lite }) {
  const { x0: X0, x1: X1, z0: Z0, z1: Z1, floor: HF, wall: WH, door: [D0, D1] } = HALL, zc = (Z0 + Z1) / 2, r = dice(8128);
  woods(TEX, MAT); skins('stone', 'grain');
  const lampM = GLOW.clone(); lampM.userData = {}; const W = '#ffffff', cedar = { m: 'cedar' }, snow = { m: 'snow' }, glow = { m: 'glow' };

  // ═════════ the pavilion ═════════
  // ───────── what always stays: the glass, the posts, the doors ─────────
  glassWall(X0, X1, Z1, Z1, HF, WH, hallG); glassWall(X1, X1, Z0, D0 - 0.1, HF, WH, hallG); glassWall(X1, X1, D1 + 0.1, Z1, HF, WH, hallG);
  {
    const b = batch(); for (const [x, z] of [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]]) b.box(0.18, WH, 0.18, STEEL, x, WH / 2, z); for (const z of [D0 - 0.07, D1 + 0.07]) b.box(0.16, WH, 0.14, STEEL, X1, WH / 2, z);
    b.box(X1 - X0 + 0.3, 0.1, 0.12, STEEL2, (X0 + X1) / 2, 0.07, Z1 + 0.1); for (const [a, e] of [[Z0, D0 - 0.1], [D1 + 0.1, Z1 + 0.15]]) b.box(0.12, 0.1, e - a, STEEL2, X1 + 0.1, 0.07, (a + e) / 2);
    b.box(X1 + 1.15 - X1, 0.05, D1 - D0 + 0.4, '#8f8f92', X1 + 0.62, 0.012, zc); b.box(0.5, 0.075, D1 - D0, '#a9a6a0', X1 + 0.25, 0.037, zc);                           // a stone step up to the doors
    // two doors of steel and glass, standing open against the sides of the porch
    for (const [z, s] of [[D0 + 0.035, 1], [D1 - 0.035, -1]]) b.at(X1 + 0.1, HF, z, 0, () => {
      const w = 1.0, h = 2.42; for (const x of [0.035, w - 0.035]) b.box(0.07, h, 0.05, STEEL, x, h / 2, 0); for (const y of [0.09, 1.02, h - 0.035]) b.box(w, y < 0.2 ? 0.18 : 0.07, 0.05, STEEL, w / 2, y, 0); b.box(w - 0.1, h - 0.1, 0.012, W, w / 2, h / 2, 0, { m: 'glass' }); for (const k of [-1, 1]) b.box(0.03, 0.7, 0.03, BRASS, w - 0.12, 1.12, k * 0.06, { m: 'metal' });
      b.only('santa', () => { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; b.sph(0.085, i % 2 ? '#3f7a3f' : '#356a39', w / 2 + Math.cos(a) * 0.2, 1.68 + Math.sin(a) * 0.2, s * 0.05, { seg: 7 }); if (i % 3 === 0) b.sph(0.034, '#d94141', w / 2 + Math.cos(a) * 0.2, 1.68 + Math.sin(a) * 0.2, 0.13, { seg: 7 }); } b.box(0.16, 0.1, 0.03, '#d94141', w / 2, 1.46, 0.14); }); });
    b.done(hallG, { cast: true, mats: { glass: glassM } });
    // planters under the edge of the roof
    const p = batch(); for (const [x, w] of [[-14.55, 3.5], [-10.15, 3.1]]) p.at(x, 0, Z1 + 0.62, 0, () => A.planter(p, w, 0.4, 0.4, { seed: Math.round(w * 7), snowM: 'snow', snow: 0.45 })); p.at(X1 + 0.62, 0, 12.55, Q, () => A.planter(p, 2.7, 0.4, 0.4, { kind: 'grass', seed: 5 })); p.done(hallG, { cast: !lite });
  }

  // ───────── what fades when you go in: roof, porch, chimney, sign ─────────
  const b = batch(), { y: RY, h: RH, sky: [S0, S1, T0, T1] } = RF, rt = RY + RH;
  const slab = (x0, x1, z0, z1) => b.box(x1 - x0, RH, z1 - z0, STEEL, (x0 + x1) / 2, RY + RH / 2, (z0 + z1) / 2); slab(RF.x0, S0, RF.z0, RF.z1); slab(S1, RF.x1, RF.z0, RF.z1); slab(S0, S1, RF.z0, T0); slab(S0, S1, T1, RF.z1);
  for (const y of [RY + 0.03, rt - 0.03]) { b.box(0.03, 0.06, RF.z1 - RF.z0 + 0.06, STEEL2, RF.x1 + 0.015, y, (RF.z0 + RF.z1) / 2); b.box(RF.x1 - RF.x0 + 0.06, 0.06, 0.03, STEEL2, (RF.x0 + RF.x1) / 2, y, RF.z1 + 0.015); }
  b.box(0.02, 0.045, RF.z1 - RF.z0 - 0.1, WARM, RF.x1 + 0.03, RY + 0.085, (RF.z0 + RF.z1) / 2, glow); b.box(RF.x1 - RF.x0 - 0.1, 0.045, 0.02, WARM, (RF.x0 + RF.x1) / 2, RY + 0.085, RF.z1 + 0.03, glow);        // a line of warm light all along the edge
  // snow lying on the roof, thicker in some places, with soft edges. In the green garden there is a roof of moss and herbs instead
  const lie = (x0, x1, z0, z1) => { b.rbox(x1 - x0, 0.17, z1 - z0, 0.075, SNOW, (x0 + x1) / 2, rt + 0.05, (z0 + z1) / 2, snow); b.rbox(x1 - x0 - 0.1, 0.12, z1 - z0 - 0.1, 0.05, '#6f9a45', (x0 + x1) / 2, rt + 0.03, (z0 + z1) / 2, { only: 'green' }); }; lie(RF.x0 + 0.04, S0 - 0.12, RF.z0 + 0.04, RF.z1 - 0.05); lie(S1 + 0.12, RF.x1 - 0.05, RF.z0 + 0.04, RF.z1 - 0.05); lie(S0 - 0.3, S1 + 0.3, RF.z0 + 0.04, T0 - 0.12); lie(S0 - 0.3, S1 + 0.3, T1 + 0.12, RF.z1 - 0.05);
  for (let i = 0; i < 26; i++) { const e = i % 4, x = e === 0 ? S1 + 0.5 + r() * 1.5 : e === 1 ? RF.x0 + 0.4 + r() * 1.1 : S0 + r() * (S1 - S0), z = e < 2 ? RF.z0 + 0.6 + r() * 10.6 : e === 2 ? RF.z0 + 0.4 + r() * 1 : T1 + 0.5 + r() * 1.4; b.sph(0.4, SNOW, x, rt + 0.1, z, { ...snow, s: [1 + r() * 0.9, 0.16 + r() * 0.12, 0.8 + r() * 0.8], seg: 12 }); b.sph(0.34, ['#86ad52', '#5f8c3e', '#a9b85a', '#7d9f4c'][i % 4], x, rt + 0.06, z, { s: [1.2 + (i % 3) * 0.3, 0.2, 1], seg: 10, only: 'green' }); }
  // the skylight: a frame, wooden beams under it, steel bars and glass; a bit of snow is left in the corners
  for (const x of [S0 - 0.05, S1 + 0.05]) b.box(0.14, 0.32, T1 - T0 + 0.24, STEEL, x, rt + 0.12, (T0 + T1) / 2); for (const z of [T0 - 0.05, T1 + 0.05]) b.box(S1 - S0 + 0.24, 0.32, 0.14, STEEL, (S0 + S1) / 2, rt + 0.12, z);
  for (let i = 1; i < 4; i++) b.box(0.11, 0.28, T1 - T0, W, S0 + (S1 - S0) * i / 4, RY + 0.2, (T0 + T1) / 2, cedar);
  for (let i = 1; i < 8; i++) b.box(0.045, 0.07, T1 - T0, STEEL2, S0 + (S1 - S0) * i / 8, rt + 0.25, (T0 + T1) / 2); for (let i = 1; i < 5; i++) b.box(S1 - S0, 0.06, 0.045, STEEL2, (S0 + S1) / 2, rt + 0.25, T0 + (T1 - T0) * i / 5);
  b.box(S1 - S0, 0.02, T1 - T0, '#e9f4ff', (S0 + S1) / 2, rt + 0.235, (T0 + T1) / 2, { m: 'glass' });
  for (const [x, z, s] of [[S0 + 0.5, T0 + 0.35, 1.2], [S0 + 0.3, T0 + 1.2, 0.8], [S1 - 0.5, T0 + 0.3, 0.9], [S0 + 0.35, T1 - 0.4, 1], [S0 + 3.2, T0 + 0.2, 0.9]]) b.sph(0.5, SNOW, x, rt + 0.26, z, { ...snow, s: [s * 1.1, 0.12, s * 0.75], seg: 14 });
  // slim posts carry the edge of the roof
  for (const [x, z] of [[-18.72, 22.22], [-15.0, 22.22], [-11.3, 22.22], [-7.28, 22.22], [-7.28, 19.9], [-7.28, 10.64]]) { b.box(0.1, RY, 0.1, STEEL, x, RY / 2, z); b.box(0.24, 0.03, 0.24, STEEL2, x, 0.03, z); }
  // the porch: cedar outside, a frame of black steel, and light round the way in
  const P0 = 14.42, P1 = 17.58, PX = -6.95, PH = 3.78, px = (X1 + PX) / 2, pw = PX - X1; for (const [z, s] of [[P0 + 0.16, 1], [P1 - 0.16, -1]]) { b.box(pw, PH, 0.32, W, px, PH / 2, z, cedar); b.box(0.09, PH + 0.02, 0.36, STEEL, PX + 0.02, PH / 2, z); b.box(0.02, 2.9, 0.035, WARM, PX + 0.075, 1.6, z + s * 0.14, glow); }
  b.box(pw, 0.62, P1 - P0 - 0.6, W, px, PH - 0.31, zc, cedar); b.box(0.09, 0.66, P1 - P0, STEEL, PX + 0.02, PH - 0.32, zc); b.box(pw + 0.12, 0.07, P1 - P0 + 0.06, STEEL, px + 0.02, PH + 0.03, zc); b.box(0.02, 0.035, P1 - P0 - 0.64, WARM, PX + 0.075, PH - 0.7, zc, glow); b.rbox(pw + 0.06, 0.14, P1 - P0, 0.06, SNOW, px, PH + 0.11, zc, snow);
  b.box(0.05, WH - 2.62, D1 - D0, W, X1, (WH + 2.62) / 2, zc, { m: 'glass' }); b.box(0.09, 0.09, D1 - D0 + 0.1, STEEL, X1, 2.62, zc);
  for (const z of [P0 - 0.35, P1 + 0.35]) b.at(PX + 0.02, 0, z, 0, () => { b.box(0.26, 0.05, 0.26, STEEL, 0, 0.05, 0); b.box(0.15, 0.42, 0.15, '#ffd48a', 0, 0.3, 0, glow); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(0.025, 0.5, 0.025, STEEL, i * 0.11, 0.3, j * 0.11); b.box(0.26, 0.04, 0.26, STEEL, 0, 0.56, 0); b.rbox(0.27, 0.06, 0.27, 0.025, SNOW, 0, 0.6, 0, snow); });                   // lanterns
  // a closed bay of cedar at the quiet end, and firewood by the door
  b.box(2.1, RY, 0.26, W, X0 + 1.02, RY / 2, Z1 + 0.2, cedar); b.box(0.06, RY, 0.3, STEEL, X0 + 2.09, RY / 2, Z1 + 0.2);
  b.at(X1 + 0.38, 0.03, 19.05, Q, () => { const w = 1.5, h = 1.25; for (const s of [-1, 1]) b.box(0.05, h, 0.36, STEEL, s * w / 2, h / 2, 0); for (const y of [0.05, h]) b.box(w + 0.05, 0.05, 0.36, STEEL, 0, y, 0); for (let j = 0; j < 7; j++) for (let i = 0; i < 8 - (j % 2) - (j === 6 ? 3 : 0); i++) { const R = 0.082 + r() * 0.012, x = -w / 2 + 0.115 + (j % 2) * 0.09 + i * 0.18, y = 0.16 + j * 0.155; b.cyl(R, R, 0.36, ['#6b4a35', '#7a5640', '#5d4030'][(i + j) % 3], x, y, 0, { rx: Q, seg: 7 }); b.cyl(R * 0.8, R * 0.8, 0.37, ['#d9b27c', '#e3c08e', '#cfa56c'][(i * 2 + j) % 3], x, y, 0, { rx: Q, seg: 7 }); } b.rbox(w + 0.1, 0.09, 0.4, 0.04, SNOW, 0, h + 0.06, 0, snow); });
  // the chimney of the fireplace
  b.box(0.86, 1.75, 1.5, '#a39c95', X0 + 0.36, rt + 0.87, zc, { m: 'stone' }); b.box(1.0, 0.09, 1.64, STEEL, X0 + 0.36, rt + 1.78, zc); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(0.05, 0.24, 0.05, STEEL, X0 + 0.36 + i * 0.34, rt + 1.93, zc + j * 0.6); b.box(0.98, 0.06, 1.6, STEEL, X0 + 0.36, rt + 2.07, zc); b.rbox(0.98, 0.15, 1.6, 0.06, SNOW, X0 + 0.36, rt + 2.17, zc, snow); b.sph(0.5, SNOW, X0 + 0.75, rt + 0.1, zc + 0.9, { ...snow, s: [1.1, 0.3, 0.8], seg: 12 });
  // the name stands on the edge of the roof
  b.box(0.07, 0.07, 5.9, STEEL, RF.x1 + 0.12, PH + 0.27, zc); for (let i = 0; i < 7; i++) { const z = zc - 2.7 + i * 0.9; b.rod([RF.x1 + 0.12, PH + 0.27, z], [RF.x1 - 0.55, rt + 0.05, z], 0.018, STEEL, { seg: 5 }); b.box(0.05, PH + 0.25 - rt, 0.05, STEEL, RF.x1 + 0.12, (PH + 0.25 + rt) / 2, z); }
  const name = letters(canvasTex, roof, 'COMMON ROOM', 5.9, 0.92, { x: RF.x1 + 0.17, y: PH + 0.72, z: zc, ry: Q, deep: 0.13, day: '#f08a2a', edge: '#241811' });
  const lid = b.done(roof, { cast: true, mats: { glow: lampM, glass: glassM } }), lamps = lid.children.find(m => m.name === 'glow');
  icicles(roof, [[RF.x0, RF.z1 + 0.02, RF.x1, RF.z1 + 0.02, RY], [RF.x1 + 0.02, RF.z0, RF.x1 + 0.02, P0 - 0.1, RY], [RF.x1 + 0.02, P1 + 0.1, RF.x1 + 0.02, RF.z1, RY]]);
  const ex = RF.x1 + 0.06, ez = RF.z1 + 0.06; lightString(roof, [[RF.x0, RY + 0.02, ez, RF.x1, RY + 0.02, ez, 1.15, 0.14], [ex, RY + 0.02, ez, ex, RY + 0.02, P1 + 0.05, 1.15, 0.14], [ex, RY + 0.02, P0 - 0.05, ex, RY + 0.02, RF.z0 + 0.1, 1.15, 0.14]]);
  ob(0, X1, PX + 0.05, P0, 14.75); ob(0, X1, PX + 0.05, 17.25, P1);

  // ═════════ the games tower ═════════
  const inM = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), glint = canvasTex(256, 384, (g, w, h) => {                     // the sky mirrored in the glass: soft slanting bands
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(214,232,248,.62)'); s.addColorStop(1, 'rgba(190,214,236,.2)'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.save(); g.transform(1, 0, -0.55, 1, 0, 0);
    for (const [x, q, a] of [[60, 34, 0.5], [112, 12, 0.36], [230, 60, 0.42], [330, 18, 0.3], [390, 40, 0.42]]) { const l = g.createLinearGradient(x - q, 0, x + q, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, `rgba(255,255,255,${a})`); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(x - q, 0, q * 2, h); } g.restore(); });
  glint.wrapS = glint.wrapT = THREE.RepeatWrapping; const panesM = new THREE.MeshBasicMaterial({ map: glint, transparent: true, depthWrite: false, toneMapped: false }); addSkin('inside', inM); addSkin('panes', panesM, { tile: [5.5, 8] });
  const t = batch(), inside = (o = {}) => ({ m: 'inside', ...o }), H = TW.h, SLAB = 0.18;
  // things behind the glass are painted with their own light: brighter towards the top
  const cube = (w, h, d, c, x, y, z, o) => t.box(w, h, d, c, x, y + h / 2, z, inside({ shadeAt: (_, q) => 0.7 + 0.45 * (q - y) / h, ...o })), ball = (R, c, x, y, z, o) => t.sph(R, c, x, y, z, inside({ seg: 8, shadeAt: (_, q) => 0.85 + 0.3 * (q - y) / R, ...o }));
  const guest = (x, z, c, hair = '#4a3226', h = 1) => { t.cyl(0.05 * h, 0.08 * h, 0.27 * h, c, x, 0.135 * h, z, inside({ seg: 8, shadeAt: (_, q) => 0.75 + 0.9 * q })); ball(0.066 * h, '#f0c8a4', x, 0.33 * h, z); ball(0.07 * h, hair, x, 0.352 * h, z - 0.012, { s: [1, 0.75, 1] }); };
  const round = (x, z, top, chair) => { t.cyl(0.21, 0.21, 0.025, top, x, 0.22, z, inside({ seg: 14 })); cube(0.05, 0.21, 0.05, '#4a3020', x, 0, z); for (const a of [0.4, 2.5, 4.4]) cube(0.09, 0.2, 0.09, chair, x + Math.cos(a) * 0.3, 0, z + Math.sin(a) * 0.24); }, hang = (x, z, c) => { t.cone(0.1, 0.07, c, x, 0.8, z, inside({ seg: 10 })); t.cyl(0.075, 0.075, 0.012, '#ffeebb', x, 0.762, z, { ...glow, seg: 10 }); };
  const DECO = [                                                          // one small scene per floor along the long side (x from -1.8 to 1.8, the glass is at z = +0.3)
    () => { round(-1.0, 0.02, '#3f8a55', '#c33a3a'); round(0.35, 0.02, '#c44a44', '#c33a3a'); round(1.5, 0.02, '#4677b8', '#c33a3a'); for (const x of [-1.0, 0.35, 1.5]) hang(x, 0.05, '#2f6b45'); guest(-0.42, 0, '#e8b04a'); },
    () => { for (let i = 0; i < 10; i++) cube(0.36, 0.012, 0.54, ['#ff5d9e', '#ff9a4a', '#8a5cff', '#3b2a80', '#ffcf4a'][(i * 3) % 5], -1.7 + i * 0.37, 0, 0.03); for (const x of [-1.62, 1.62]) { cube(0.24, 0.52, 0.2, '#17131f', x, 0, -0.12); for (const y of [0.14, 0.36]) t.cyl(0.075, 0.075, 0.02, '#ff8a3a', x, y, -0.01, inside({ rx: Q, seg: 10 })); } ball(0.12, '#f2e8ff', 0.1, 0.76, 0.02); guest(-0.8, 0.05, '#4fd0e0'); guest(-0.2, -0.05, '#ffd04a', '#2a2020'); guest(0.75, 0.06, '#ff6a6a', '#c98a4a'); },
    () => { [['#e4573d', 0.34], ['#3f8fc4', 0.26], ['#f0b53c', 0.36], ['#5aa469', 0.28], ['#8a5cc0', 0.34]].forEach(([c, w], i) => { const x = -1.6 + i * 0.72; cube(w + 0.05, 0.36, 0.02, '#2a2a2e', x, 0.36, -0.28); cube(w, 0.31, 0.02, c, x, 0.385, -0.268); }); cube(0.5, 0.2, 0.22, '#c9995c', -1.1, 0, 0.0); for (let i = 0; i < 4; i++) cube(0.05, 0.07, 0.05, ['#e4573d', '#3f8fc4', '#f0b53c', '#5aa469'][i], -1.28 + i * 0.11, 0.2, 0); cube(0.3, 0.34, 0.03, '#ffffff', 0.55, 0.16, 0.05, { rx: -0.2 }); t.rod([0.42, 0, 0.08], [0.55, 0.55, 0], 0.012, '#9a6a3a', { m: 'inside' }); t.rod([0.68, 0, 0.08], [0.55, 0.55, 0], 0.012, '#9a6a3a', { m: 'inside' }); guest(0.92, 0.1, '#5a8fd0', '#8a4a2a'); },
    () => { cube(2.3, 0.72, 0.1, '#4a2c1c', -0.6, 0, -0.25); for (let j = 0; j < 3; j++) for (let i = 0; i < 17; i++) cube(0.075, 0.13 + ((i * 7 + j * 3) % 5) * 0.012, 0.05, ['#a8433c', '#3f6d8a', '#c79a45', '#4f7d55', '#7a5a9a', '#d9c7a0'][(i * 5 + j * 2) % 6], -1.68 + i * 0.133, 0.05 + j * 0.23, -0.18); cube(0.3, 0.17, 0.26, '#b33d48', 1.15, 0, 0); cube(0.3, 0.36, 0.08, '#b33d48', 1.15, 0, -0.14); cube(0.02, 0.5, 0.02, '#d8a04a', 1.5, 0, 0); t.cone(0.1, 0.12, '#ffd892', 1.5, 0.55, 0, { ...glow, seg: 10 }); guest(0.75, 0.08, '#3a3a52', '#1f1a1a'); },
    () => { cube(1.5, 0.24, 0.24, '#f3f6f6', -0.9, 0, -0.06); for (let i = 0; i < 4; i++) t.cyl(0.035, 0.05, 0.13, ['#ff7a6a', '#5fe0d0', '#ffd04a', '#8ac6ff'][i], -1.4 + i * 0.27, 0.305, -0.04, { ...glow, seg: 8 }); cube(0.8, 0.52, 0.14, '#123840', 0.75, 0, -0.22); for (let i = 0; i < 15; i++) cube(0.06, 0.035, 0.02, ['#5fe0e8', '#ffb84a', '#7af0a0'][(i * 7) % 3], 0.45 + (i % 5) * 0.15, 0.14 + (i / 5 | 0) * 0.13, -0.14); ball(0.11, '#ffe9a0', 1.55, 0.36, 0); cube(0.09, 0.24, 0.09, '#8a9a9c', 1.55, 0, 0); guest(-0.05, 0.08, '#ffffff', '#6a6a70'); },
    () => { cube(3.7, 0.09, 0.02, '#3f8fc9', 0, 0.3, -0.29); cube(0.62, 0.03, 0.34, '#2f86c0', -0.8, 0.22, 0); cube(0.015, 0.08, 0.36, '#ffffff', -0.8, 0.25, 0); for (const x of [-1.05, -0.55]) cube(0.03, 0.22, 0.26, '#23262c', x, 0, 0); guest(-1.38, 0, '#ff8a3a'); guest(-0.2, 0, '#5ac07a', '#2a2020'); [['#ff8a3a', 0.4], ['#ffffff', 0.72], ['#e4573d', 1.0], ['#ffd04a', 1.26]].forEach(([c, x]) => ball(0.085, c, x, 0.085, 0.02)); cube(0.36, 0.26, 0.02, '#ffffff', 1.55, 0.5, -0.28); },
    () => { cube(1.5, 0.26, 0.26, '#f7f3ea', -1.0, 0, -0.08); cube(0.36, 0.28, 0.27, '#d9483b', -0.85, 0, -0.07); cube(0.22, 0.1, 0.02, '#ffb84a', -0.85, 0.08, 0.07); cube(1.7, 0.14, 0.26, '#2c2f36', 0.9, 0, 0); ['#e4573d', '#4fae70', '#f0b53c', '#4f8fd0', '#c05ac0'].forEach((c, i) => { cube(0.17, 0.16, 0.17, c, 0.22 + i * 0.33, 0.14, 0); cube(0.04, 0.165, 0.175, '#ffffff', 0.22 + i * 0.33, 0.14, 0); }); guest(-1.45, 0.12, '#ffffff'); guest(-0.1, 0.1, '#e8884a', '#c98a4a'); },
  ];
  const shelf = (i, w) => { if (w > 0.8) { cube(w * 0.5, 0.2, 0.2, tone(GROUND[i], 0.7), -w * 0.12, 0, -0.1); t.cyl(0.05, 0.035, 0.09, '#f3ede2', -w * 0.2, 0.245, -0.1, inside({ seg: 8 })); for (let k = 0; k < 6; k++) ball(0.05, k % 2 ? '#4f8a4a' : '#6aa35a', -w * 0.2 + Math.cos(k * 1.05) * 0.05, 0.33 + (k % 3) * 0.035, -0.1 + Math.sin(k * 1.05) * 0.05); } };
  TW.box.forEach(([x0, x1, z0, z1], i) => {
    const y = TW.y + i * H, first = !i || TW.box[i - 1][0] !== x0, o = first ? 0.1 : 0.04, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, gh = H - SLAB, gy = y + SLAB + gh / 2, [K0, K1] = TW.core, IN = 0.62;
    t.box(w + o * 2, SLAB, d + o * 2, STEEL, cx, y + SLAB / 2, cz); t.box(0.02, 0.04, d + o * 2, LINE[i], x1 + o + 0.008, y + 0.115, cz, glow); t.box(w + o * 2, 0.04, 0.02, LINE[i], cx, y + 0.115, z1 + o + 0.008, glow);
    t.box(w - 0.06, 0.012, d - 0.06, GROUND[i], cx, y + SLAB + 0.004, cz, inside());
    const wash = (len) => (x, q) => 0.62 + 0.62 * Math.exp(-(gh / 2 - q) / 0.34) + 0.16 * Math.cos(x * 5.2), back = (len, x, z, ry, k = 1) => t.pane(len, gh, tone(WALLS[i], k), x, gy, z, inside({ ry, nx: Math.max(2, Math.round(len / 0.3)), ny: 5 }));
    t.at(x1 - IN, gy, (z0 + z1 - IN) / 2, Q, () => t.pane(d - IN, gh, WALLS[i], 0, 0, 0, inside({ nx: 13, ny: 5, shadeAt: wash() }))); t.at((x0 + x1 - IN) / 2, gy, z1 - IN, 0, () => t.pane(w - IN, gh, tone(WALLS[i], 0.86), 0, 0, 0, inside({ nx: 13, ny: 5, shadeAt: wash() })));
    back(IN, x1 - IN / 2, z0 + 0.04, 0, 0.7); back(IN, x0 + 0.04, z1 - IN / 2, Q, 0.7);
    t.at(x1 - 0.32, y + SLAB, cz - 0.1, Q, () => DECO[i]()); if (K0 - x0 > 0.5) t.at((x0 + K0) / 2, y + SLAB, z1 - 0.32, 0, () => shelf(i, K0 - x0)); if (x1 - K1 > 0.5) t.at((x1 + K1) / 2 + 0.1, y + SLAB, z1 - 0.3, 0, () => { guest(0.05, 0.02, ['#d9a04a', '#5ac0a0', '#e4573d', '#7a5cc0', '#f0f0f0', '#ff8a3a', '#4f8fd0'][i], i % 2 ? '#2a2020' : '#8a5a3a'); });
    for (let q = 0; q < 5; q++) t.sph(0.036, '#ffe9b8', x1 - 0.2, y + H - 0.24, z0 + 0.5 + q * (d - 1.0) / 4, { ...glow, seg: 8 });
    t.pane(d - 0.08, gh, W, x1 - 0.015, gy, cz, { m: 'panes', ry: Q, uv: [-cz / 5.5, gy / 8] }); for (const [a, e] of [[x0 + 0.04, K0], [K1, x1 - 0.04]]) t.pane(e - a, gh, W, (a + e) / 2, gy, z1 - 0.015, { m: 'panes', uv: [(a + e) / 11 + 0.4, gy / 8] });
    const n = Math.round(d / 0.7); for (let q = 0; q <= n; q++) t.box(0.075, gh, q % n ? 0.04 : 0.1, STEEL, x1, gy, z0 + 0.03 + q * (d - 0.06) / n); for (const [a, e] of [[x0, K0], [K1, x1]]) { const m = Math.max(1, Math.round((e - a) / 0.62)); for (let q = 0; q <= m; q++) t.box(q % m ? 0.04 : 0.09, gh, 0.075, STEEL, a + 0.03 + q * (e - a - 0.06) / m, gy, z1); }
    for (let z = z0; z < z1 - 0.3;) { const l = 0.5 + r() * 1.3, e = Math.min(z1, z + l); if (r() < 0.72) t.rbox(0.11, 0.055, e - z, 0.022, SNOW, x1 + o - 0.02, y + SLAB + 0.022, (z + e) / 2, snow); z = e + 0.05 + r() * 0.3; }                      // snow left on the ledges
    for (const [a, e] of [[x0, K0], [K1, x1]]) if (r() < 0.8) t.rbox((e - a) * (0.6 + r() * 0.35), 0.055, 0.11, 0.022, SNOW, (a + e) / 2, y + SLAB + 0.022, z1 + o - 0.02, snow);
  });
  // the terraces where a box is pushed back: boards, a glass rail, little pines
  const by = TW.y + 4 * H; t.box(1.14, 0.1, 3.95, STEEL, -11.23, by + 0.05, 7.83); t.box(1.02, 0.03, 3.8, W, -11.24, by + 0.11, 7.82, { m: 'deck' }); A.glassRail(t, [-10.7, 5.95], [-10.7, 9.72], by + 0.1, { h: 0.42, step: 0.95, snowM: 'snow' }); A.glassRail(t, [-10.7, 9.72], [-11.75, 9.72], by + 0.1, { h: 0.42, step: 0.6, snowM: 'snow' }); for (const [z, s] of [[6.3, 0.5], [6.85, 0.38], [9.2, 0.46]]) A.smallPine(t, -11.15, by + 0.12, z, s, 'snow'); t.rbox(0.62, 0.05, 1.1, 0.02, SNOW, -11.3, by + 0.13, 8.05, snow);
  const cy = TW.y + 6 * H; t.rbox(0.62, 0.1, 3.9, 0.04, SNOW, -15.97, cy + 0.04, 7.4, snow); t.rbox(0.4, 0.09, 3.6, 0.04, SNOW, -15.5, TW.y + 2 * H + 0.03, 7.6, snow);
  // the core of cedar with the glass lift in front of it
  const [K0, K1] = TW.core, kx = (K0 + K1) / 2, kw = K1 - K0, HY = TOP + 1.42, LX0 = LIFT.x - 0.7, LX1 = LIFT.x + 0.7, LZ = 10.4, FZ = 9.88;
  t.box(kw, HY - TW.y, 0.62, W, kx, (HY + TW.y) / 2, FZ - 0.31, cedar); for (const x of [K0, K1]) t.box(0.07, HY - TW.y, 0.66, STEEL, x, (HY + TW.y) / 2, FZ - 0.31); for (const x of [LX0 + 0.12, LX1 - 0.12]) t.box(0.03, TOP - TW.y - 0.2, 0.02, WARM, x, (TOP + TW.y) / 2, FZ + 0.015, glow);
  for (const x of [LX0, LX1]) t.box(0.06, TOP + 0.35 - TW.y, 0.06, STEEL, x, (TOP + 0.35 + TW.y) / 2, LZ); for (let i = 0; i <= TW.box.length; i++) { const y = TW.y + i * H + 0.09; t.box(LX1 - LX0 + 0.06, 0.06, 0.06, STEEL, LIFT.x, y, LZ); for (const x of [LX0, LX1]) t.box(0.05, 0.05, LZ - FZ, STEEL, x, y, (LZ + FZ) / 2); }
  t.box(LX1 - LX0, TOP - TW.y + 0.3, 0.012, W, LIFT.x, (TOP + TW.y + 0.3) / 2, LZ, { m: 'glass' }); t.box(0.012, TOP - TW.y + 0.3, LZ - FZ, W, LX1, (TOP + TW.y + 0.3) / 2, (LZ + FZ) / 2, { m: 'glass' }); t.box(LX1 - LX0 + 0.14, 0.09, LZ - FZ + 0.1, STEEL, LIFT.x, TOP + 0.38, (LZ + FZ) / 2 + 0.02); t.rbox(LX1 - LX0 + 0.12, 0.1, LZ - FZ + 0.06, 0.04, SNOW, LIFT.x, TOP + 0.46, (LZ + FZ) / 2 + 0.02, snow);
  // the roof garden with the lift house and the star
  {
    const [x0, x1, z0, z1] = TW.box[6], w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, y = TOP; t.box(w + 0.24, 0.2, d + 0.24, STEEL, cx, y + 0.1, cz); t.box(0.02, 0.04, d + 0.24, LINE[7], x1 + 0.128, y + 0.12, cz, glow); t.box(w + 0.24, 0.04, 0.02, LINE[7], cx, y + 0.12, z1 + 0.128, glow); t.box(w, 0.03, d, W, cx, y + 0.205, cz, { m: 'deck' });
    const yy = y + 0.22, rail = { h: 0.44, step: 0.9, snowM: 'snow' }; A.glassRail(t, [x1 + 0.05, z0], [x1 + 0.05, z1 + 0.05], yy, rail); A.glassRail(t, [x1 + 0.05, z1 + 0.05], [K1 + 0.05, z1 + 0.05], yy, { ...rail, step: 0.6 }); A.glassRail(t, [K0 - 0.05, z1 + 0.05], [x0 - 0.05, z1 + 0.05], yy, { ...rail, step: 0.6 }); A.glassRail(t, [x0 - 0.05, z1], [x0 - 0.05, z0], yy, rail); A.glassRail(t, [x0, z0 - 0.02], [x1, z0 - 0.02], yy, rail);
    t.at(K0 + kw / 2, yy, 8.55, 0, () => { t.box(kw, 1.2, 1.5, W, 0, 0.6, 0.35, cedar); t.box(kw + 0.3, 0.12, 1.9, STEEL, 0, 1.26, 0.36); t.rbox(kw + 0.26, 0.17, 1.86, 0.07, SNOW, 0, 1.38, 0.36, snow); });
    t.at(-12.1, yy, 6.5, 0, () => A.pergola(t, 1.35, 1.2, 0.86, { slats: 7, snowM: 'snow' })); t.cyl(0.2, 0.14, 0.12, STEEL2, -12.1, yy + 0.14, 6.5, { seg: 14 }); for (const [dx, h] of [[-0.07, 0.2], [0.03, 0.3], [0.1, 0.18]]) t.cone(0.07, h, '#ffb14a', -12.1 + dx, yy + 0.2 + h / 2, 6.5 + dx * 0.4, { ...glow, seg: 7 }); for (const z of [6.15, 6.86]) t.rbox(0.8, 0.13, 0.2, 0.05, '#c65a3a', -12.1, yy + 0.09, z);
    for (const [x, z, s] of [[-11.5, 8.0, 0.62], [-11.55, 9.3, 0.5], [-15.2, 9.25, 0.6], [-15.2, 6.0, 0.7], [-13.6, 5.9, 0.55]]) A.smallPine(t, x, yy, z, s, 'snow'); A.festoon(t, [-11.3, yy + 1.0, 5.7], [-12.3, yy + 1.25, 9.4], 0.2, 9); for (const [x, z, s] of [[-14.6, 7.0, 1], [-11.7, 7.4, 0.6]]) t.sph(0.5, SNOW, x, yy, z, { ...snow, s: [s * 1.2, 0.12, s], seg: 14 });
    const sy = yy + 1.45; t.cyl(0.03, 0.045, 0.72, BRASS, kx, sy + 0.36, 8.9, { m: 'metal', seg: 10 }); t.at(kx, sy + 1.05, 8.9, Math.PI / 4, () => { for (let i = 0; i < 5; i++) t.cone(0.17, 0.52, '#ffe08a', Math.cos(i * Math.PI * 0.4 + Q) * 0.28, Math.sin(i * Math.PI * 0.4 + Q) * 0.28, 0, { rz: i * Math.PI * 0.4, s: [1, 1, 0.45], seg: 4, m: 'glow' }); t.sph(0.21, '#ffe9a8', 0, 0, 0, { m: 'glow', s: [1, 1, 0.55] }); });
  }
  // the foot of the tower: stairs behind a tall window, cedar beside it
  {
    const x1 = -11.4, z0 = 5.6, z1 = 9.7; t.box(4.2, TW.y, 4.1, '#55555a', -13.5, TW.y / 2, 7.65); for (const z of [z0, 7.72, z1]) t.box(0.14, TW.y, 0.14, STEEL, x1, TW.y / 2, z); t.box(0.1, TW.y - 0.1, 1.92, W, x1, TW.y / 2, 8.72, cedar); t.box(0.16, 0.2, 4.2, STEEL, x1, 0.1, 7.65);
    t.at(x1 + 0.03, 0.2, 6.66, Q, () => { t.pane(1.96, 3.25, '#e9b877', 0, 1.62, 0, inside({ nx: 6, ny: 8, shadeAt: (_, y) => 0.55 + 0.16 * y })); for (let i = 0; i < 12; i++) { cube(0.17, 0.05, 0.02, '#7a5236', -0.88 + i * 0.16, 0.1 + i * 0.25, 0.012); } t.rod([-0.95, 0.5, 0.02], [0.95, 3.2, 0.02], 0.02, '#3a2a20', { m: 'inside', seg: 5 }); for (const x of [-0.33, 0.33]) t.box(0.05, 3.3, 0.06, STEEL, x, 1.65, 0.05); for (const y of [1.1, 2.2]) t.box(1.96, 0.05, 0.06, STEEL, 0, y, 0.05); t.pane(1.96, 3.25, W, 0, 1.62, 0.04, { m: 'panes' }); });
  }
  // the name on a slim blade of steel by the front corner
  t.box(0.92, 4.4, 0.13, STEEL, -10.05, 7.15, 9.28); t.box(0.03, 4.46, 0.17, '#ffcf7a', -9.58, 7.15, 9.28, glow); for (const y of [6.3, 8.2]) t.box(0.2, 0.06, 0.06, STEEL, -10.6, y, 9.28); t.rbox(0.94, 0.08, 0.17, 0.03, SNOW, -10.05, 9.39, 9.28, snow);
  const games = letters(canvasTex, scene, 'GAMES', 0.86, 4.2, { x: -10.05, y: 7.15, z: 9.4, down: true, deep: 0.05, px: 176 });
  t.done(scene, { cast: true, mats: { glow: lampM, glass: glassM } });

  // the cab of the lift rides up and down
  const cab = new THREE.Group(), c = batch(); c.box(1.16, 0.92, 0.36, '#ffdf9e', 0, 0.5, 0, inside()); c.box(1.0, 0.7, 0.37, '#fff0c8', 0, 0.5, 0, inside()); for (const y of [0.02, 0.98]) c.box(1.22, 0.07, 0.42, '#1f4a3a', 0, y, 0, inside()); for (const x of [-0.59, 0, 0.59]) c.box(0.045, 0.94, 0.42, '#d8a04a', x, 0.5, 0, inside()); for (const [x, col] of [[-0.27, '#c8453a'], [0.26, '#3f6fae']]) { c.cyl(0.07, 0.1, 0.36, col, x, 0.24, 0.19, inside({ seg: 8 })); c.sph(0.085, '#f0c8a4', x, 0.5, 0.19, inside({ seg: 8 })); c.sph(0.09, '#4a3226', x, 0.53, 0.18, inside({ seg: 8, s: [1, 0.7, 1] })); } c.done(cab, { cast: false }); cab.position.set(LIFT.x, TW.y + 0.1, 10.13); scene.add(cab);
  let at = 0, to = 3, rest = 0;
  return {
    call: (n) => { to = Math.max(0, Math.min(6, n - 1)); rest = 5; },            // somebody rides to floor n
    update(dt, time, night) {
      inM.color.setScalar(0.72 + 0.24 * night); panesM.opacity = 0.8 - 0.62 * night; const k = 0.82 + 0.34 * night; lampM.color.setScalar(k); if (lamps.material !== lampM) lamps.material.color.setScalar(k); name(night); games(night);
      if (Math.abs(to - at) > 0.004) { at += Math.sign(to - at) * Math.min(Math.abs(to - at), dt * Math.min(1.1, 0.12 + Math.abs(to - at) * 1.4)); cab.position.y = TW.y + 0.12 + at * H; } else if ((rest -= dt) < 0) { rest = 3 + Math.random() * 6; to = Math.floor(Math.random() * 7); }
    },
  };
}
