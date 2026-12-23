// The toy on top of every game's stand in the tower: a tiny model of the game itself, so you can see what it is before you read it.
// b = a batch from kit3d.js. fx(x, y, z, build, move) makes a part that moves: build(b) puts it together, move(group, time) is called every frame.
// Everything has to fit on a round stand: 0.85 to each side, y = 0 is the top of the stand.
const TAU = Math.PI * 2, WOOD = '#9a6a45', DARK = '#5a3a26', SNOW = '#f7fbff', RED = '#d94141', GREEN = '#2f8a4e', GOLD = '#f2b544', BLUE = '#3f8fb0', BRASS = '#d9a441', INK = '#23243a', CREAM = '#fff6e0';
export const ring = (n, r, fn, a0 = 0) => { for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; fn(Math.cos(a) * r, Math.sin(a) * r, a, i); } };
export function gift(b, x, y, z, s, col, rib = '#ffffff', ry = 0) { b.at(x, y, z, ry, () => { b.rbox(1, 0.86, 1, 0.06, col, 0, 0.43, 0); b.box(0.2, 0.88, 1.02, rib, 0, 0.43, 0); b.box(1.02, 0.88, 0.2, rib, 0, 0.43, 0); for (const k of [-1, 1]) b.sph(0.17, rib, k * 0.17, 0.95, 0, { s: [1.3, 0.75, 0.7], rz: k * 0.5, seg: 10 }); }, s); }
export function snowman(b, x, y, z, s, { hat = INK, scarf = RED, ry = 0 } = {}) {
  b.at(x, y, z, ry, () => {
    b.sph(0.5, SNOW, 0, 0.42, 0); b.sph(0.36, SNOW, 0, 1.08, 0); b.sph(0.26, SNOW, 0, 1.6, 0); b.tor(0.27, 0.07, scarf, 0, 1.36, 0, { rx: Math.PI / 2 }); b.box(0.13, 0.36, 0.06, scarf, 0.14, 1.17, 0.3, { rx: -0.2 });
    b.cone(0.055, 0.3, '#f0792b', 0, 1.6, 0.36, { rx: Math.PI / 2, seg: 8 }); for (const k of [-1, 1]) { b.sph(0.035, INK, k * 0.09, 1.68, 0.235, { seg: 8 }); b.rod([k * 0.3, 1.12, 0], [k * 0.78, 1.42, 0.05], 0.03, DARK); }
    for (const v of [0.98, 1.16]) b.sph(0.04, INK, 0, v, 0.35, { seg: 8 }); b.cyl(0.33, 0.33, 0.04, hat, 0, 1.82, 0); b.cyl(0.2, 0.21, 0.32, hat, 0, 1.98, 0); b.cyl(0.213, 0.215, 0.07, scarf, 0, 1.88, 0);
  }, s);
}
export function pine(b, x, y, z, s, snowy = true) { b.at(x, y, z, 0, () => { b.cyl(0.1, 0.13, 0.4, DARK, 0, 0.2, 0, { seg: 8 }); for (let i = 0; i < 3; i++) { b.cone(0.72 - i * 0.18, 0.8, i % 2 ? '#357047' : '#2c5f3b', 0, 0.62 + i * 0.44, 0, { seg: 10 }); if (snowy) b.cone(0.4 - i * 0.1, 0.32, SNOW, 0, 0.88 + i * 0.44, 0, { seg: 10 }); } }, s); }
const pawn = (b, x, z, c, s = 1, y = 0) => b.at(x, y, z, 0, () => { b.cone(0.13, 0.34, c, 0, 0.17, 0, { seg: 14 }); b.sph(0.085, c, 0, 0.38, 0, { seg: 12 }); }, s);
const flag = (b, x, y, z, h, c) => { b.cyl(0.012, 0.012, h, '#e9e4da', x, y + h / 2, z, { seg: 6 }); b.cone(0.09, 0.24, c, x + 0.12, y + h - 0.09, z, { rz: -Math.PI / 2, seg: 3, s: [1, 1, 0.25] }); };
const lens = (b, x, y, z, s, rz) => b.at(x, y, z, 0, () => { b.tor(0.2, 0.035, BRASS, 0, 0, 0, { m: 'metal' }); b.cyl(0.19, 0.19, 0.012, '#bfe4f2', 0, 0, 0, { rx: Math.PI / 2 }); b.rod([Math.cos(rz) * 0.22, Math.sin(rz) * 0.22, 0], [Math.cos(rz) * 0.55, Math.sin(rz) * 0.55, 0], 0.04, DARK); }, s);

export const TOYS = {
  lava(b, fx) {
    b.cyl(0.84, 0.84, 0.06, '#ff7a1c', 0, 0.03, 0, { m: 'glow', seg: 36 }); b.tor(0.84, 0.05, '#4a2a22', 0, 0.05, 0, { rx: Math.PI / 2 }); ring(9, 0.6, (x, z, a, i) => b.cyl(0.05 + (i % 3) * 0.03, 0.05 + (i % 3) * 0.03, 0.02, '#ffd257', x * (0.6 + (i % 4) * 0.13), 0.065, z * (0.6 + (i % 4) * 0.13), { m: 'glow', seg: 10 }));
    gift(b, -0.32, 0.04, -0.3, 0.42, RED, '#fff', 0.3); gift(b, 0.38, 0.04, -0.22, 0.36, BLUE, '#fff', -0.2); gift(b, -0.42, 0.02, 0.36, 0.3, '#8a5fc0', GOLD, 0.7);
    fx(0.2, 0, 0.38, (q) => gift(q, 0, 0, 0, 0.36, GREEN, GOLD, 0.2), (g, t) => { const k = (t * 0.35) % 1; g.position.y = k < 0.55 ? 0 : -0.36 * Math.min(1, (k - 0.55) * 3); g.rotation.z = k > 0.35 && k < 0.55 ? Math.sin(t * 34) * 0.05 : 0; });
    fx(-0.3, 0.4, -0.3, (q) => pawn(q, 0, 0, '#f6a7b8', 0.85), (g, t) => { g.position.y = 0.4 + Math.abs(Math.sin(t * 3.2)) * 0.16; });
  },
  wacky(b, fx) {
    b.cyl(0.84, 0.88, 0.1, SNOW, 0, 0.05, 0, { seg: 36 }); b.tor(0.58, 0.13, '#cfe3ee', 0, 0.09, 0, { rx: Math.PI / 2, s: [1, 1, 0.25] });
    for (const k of [-1, 1]) for (let i = 0; i < 5; i++) b.cyl(0.035, 0.035, 0.1, i % 2 ? RED : '#fff', 0.58 + k * 0.2, 0.15 + i * 0.1, 0, { seg: 10 });
    b.box(0.56, 0.14, 0.06, RED, 0.58, 0.68, 0); b.box(0.4, 0.05, 0.065, '#fff', 0.58, 0.68, 0); pine(b, 0, 0.08, 0, 0.42); pine(b, -0.2, 0.08, 0.16, 0.26); ring(3, 0.58, (x, z) => b.cyl(0.05, 0.05, 0.2, WOOD, x, 0.2, z, { rx: Math.PI / 2, ry: 1, seg: 10 }), 1.6);
    fx(0, 0.12, 0, (q) => q.at(0.58, 0, 0, 0, () => { for (const k of [-1, 1]) q.rod([k * 0.08, 0.03, -0.18], [k * 0.08, 0.03, 0.16], 0.014, DARK); q.box(0.22, 0.03, 0.3, RED, 0, 0.09, -0.02); pawn(q, 0, -0.03, GOLD, 0.62, 0.1); }), (g, t) => { g.rotation.y = -t * 1.1; });
  },
  chairs(b, fx) {
    b.cyl(0.84, 0.84, 0.03, '#8d2f3c', 0, 0.015, 0, { seg: 36 }); b.tor(0.76, 0.02, GOLD, 0, 0.035, 0, { rx: Math.PI / 2 });
    ring(5, 0.52, (x, z, a, i) => b.at(x, 0.03, z, Math.atan2(x, z), () => { const c = [RED, GREEN, GOLD, BLUE, '#8a5fc0'][i]; b.box(0.2, 0.03, 0.2, c, 0, 0.18, 0); b.box(0.2, 0.24, 0.03, c, 0, 0.3, -0.09); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.cyl(0.013, 0.013, 0.18, DARK, u * 0.08, 0.09, v * 0.08, { seg: 6 }); }));
    b.rbox(0.26, 0.12, 0.26, 0.02, WOOD, 0, 0.09, 0); b.cone(0.17, 0.26, BRASS, 0.05, 0.46, 0, { rz: 2.3, m: 'metal', seg: 18 }); b.rod([-0.06, 0.16, 0], [-0.05, 0.38, 0], 0.014, BRASS);
    fx(0, 0.165, 0, (q) => { q.cyl(0.11, 0.11, 0.014, INK, 0, 0, 0); q.cyl(0.035, 0.035, 0.018, RED, 0.0, 0, 0, { seg: 12 }); q.box(0.02, 0.019, 0.05, '#fff', 0.07, 0, 0); }, (g, t) => { g.rotation.y = t * 4; });
  },
  snowfight(b, fx) {
    b.cyl(0.84, 0.88, 0.08, SNOW, 0, 0.04, 0, { seg: 36 });
    for (const k of [-1, 1]) { for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - (r === 2 ? 2 : 0); i++) { const a = (i - (r === 2 ? 1 : 2) + (r % 2) * 0.4) * 0.34; b.rbox(0.17, 0.11, 0.12, 0.03, r % 2 ? '#dbe9f3' : '#ffffff', k * (0.7 - Math.cos(a) * 0.36), 0.13 + r * 0.11, Math.sin(a) * 0.46, { ry: k * a }); } flag(b, k * 0.62, 0.08, 0, 0.72, k > 0 ? RED : BLUE); pawn(b, k * 0.56, k * 0.12, k > 0 ? RED : BLUE, 0.8, 0.08); }
    b.at(0.1, 0.08, 0.6, 0, () => { ring(5, 0.1, (x, z) => b.sph(0.075, '#fff', x, 0.06, z, { seg: 10 })); b.sph(0.075, '#fff', 0, 0.16, 0, { seg: 10 }); });
    fx(0, 0, 0, (q) => q.sph(0.06, '#ffffff', 0, 0, 0, { seg: 10 }), (g, t) => { const k = (t * 0.7) % 2, f = k < 1 ? k : 2 - k; g.position.set(-0.5 + f * 1, 0.42 + Math.sin(f * Math.PI) * 0.42, (k < 1 ? -1 : 1) * 0.04); });
  },
  sketch(b, fx) {
    for (const k of [-1, 1]) b.rod([k * 0.3, 0, 0.16], [k * 0.08, 1.16, -0.1], 0.024, WOOD); b.rod([0, 0, -0.42], [0, 1.1, -0.1], 0.024, WOOD); b.box(0.68, 0.04, 0.09, WOOD, 0, 0.34, 0.12);
    b.at(0, 0.66, 0.05, 0, () => { b.box(0.7, 0.56, 0.03, '#ffffff', 0, 0, 0, { rx: -0.2 }); b.cone(0.15, 0.3, GREEN, -0.1, 0.0, 0.025, { rx: -0.2, s: [1, 1, 0.12] }); b.sph(0.045, GOLD, -0.1, 0.19, 0.005, { s: [1, 1, 0.3], seg: 10 }); b.sph(0.08, RED, 0.17, -0.12, 0.05, { s: [1, 1, 0.15], seg: 12 }); b.box(0.5, 0.025, 0.012, BLUE, 0, -0.2, 0.065, { rx: -0.2 }); });
    [[0.52, 0.34, RED], [0.62, 0.1, GOLD], [0.48, -0.12, BLUE], [-0.56, 0.3, GREEN]].forEach(([x, z, c]) => { b.cyl(0.085, 0.075, 0.13, '#e9e4da', x, 0.065, z, { seg: 14 }); b.cyl(0.075, 0.075, 0.012, c, x, 0.132, z, { seg: 14 }); });
    fx(0.2, 0.6, 0.3, (q) => { q.cyl(0.035, 0.035, 0.42, GOLD, 0, 0.26, 0, { seg: 8 }); q.cone(0.035, 0.09, '#f1d9b5', 0, 0.005, 0, { rx: Math.PI, seg: 8 }); q.cyl(0.036, 0.036, 0.06, RED, 0, 0.49, 0, { seg: 8 }); }, (g, t) => { g.position.set(0.1 + Math.sin(t * 1.7) * 0.2, 0.62 + Math.sin(t * 3.1) * 0.12, 0.22); g.rotation.set(0.55, 0, -0.5 + Math.sin(t * 1.7) * 0.12); });
  },
  build(b, fx) {
    b.cyl(0.84, 0.84, 0.04, '#8cc68f', 0, 0.02, 0, { seg: 36 }); const S = 0.19, put = (x, y, z, c) => b.rbox(S * 0.97, S * 0.97, S * 0.97, 0.018, c, x * S, 0.04 + (y + 0.5) * S, z * S);
    for (let x = -2; x <= 1; x++) for (let z = -1; z <= 1; z++) for (let y = 0; y < 2; y++) if (x === -2 || x === 1 || z !== 0) if (!(z === 1 && x === 0 && y < 2)) put(x, y, z, (x + y) & 1 ? '#c9673f' : '#e08a55');
    for (let x = -2; x <= 1; x++) for (let z = -1; z <= 1; z++) put(x, 2, z, RED); for (let x = -2; x <= 1; x++) put(x, 3, 0, SNOW); put(1, 3, -1, '#7b7f8c');
    [[3, 0, 1], [3, 1, 1], [3, 0, -2]].forEach(([x, y, z], i) => put(x, y, z, [GREEN, '#57b36e', GOLD][i]));
    fx(0, 0, 0, (q) => q.rbox(S, S, S, 0.018, GOLD, 0, 0, 0), (g, t) => { const k = (t * 0.45) % 1; g.position.set(3 * S, 0.04 + 1.5 * S + (1 - Math.min(1, k * 1.6)) * 0.6, -2 * S); g.rotation.y = (1 - Math.min(1, k * 1.6)) * 2; });
  },
  traitor(b, fx) {
    b.cyl(0.84, 0.84, 0.03, '#3a2a5c', 0, 0.015, 0, { seg: 36 }); b.tor(0.74, 0.016, GOLD, 0, 0.035, 0, { rx: Math.PI / 2 });
    ring(7, 0.56, (x, z, a, i) => { if (i !== 2) pawn(b, x, z, GREEN, 1, 0.03); });
    fx(Math.cos(TAU * 2 / 7) * 0.56, 0.03, Math.sin(TAU * 2 / 7) * 0.56, (q) => { pawn(q, 0, 0, RED, 1.12); q.cone(0.07, 0.13, RED, 0.07, 0.55, 0, { rz: -0.35, seg: 10 }); q.cone(0.07, 0.13, RED, -0.07, 0.55, 0, { rz: 0.35, seg: 10 }); }, (g, t) => { g.rotation.y = Math.sin(t * 1.3) * 0.9; g.position.y = 0.03 + Math.max(0, Math.sin(t * 2.6)) * 0.05; });
    b.at(0, 0.03, 0, 0.785, () => { b.cyl(0.03, 0.03, 0.5, BRASS, 0, 0.25, 0, { m: 'metal' }); b.sph(0.26, CREAM, 0, 0.66, 0, { s: [0.86, 1.1, 0.42] }); for (const k of [-1, 1]) { b.sph(0.055, INK, k * 0.095, 0.71, 0.1, { s: [1.3, 0.55, 0.3], rz: k * 0.35, seg: 10 }); } b.tor(0.1, 0.018, RED, 0, 0.6, 0.095, { arc: Math.PI, rz: Math.PI }); });
  },
  undercover(b, fx) {
    b.cyl(0.84, 0.84, 0.03, '#33405e', 0, 0.015, 0, { seg: 36 }); b.at(-0.05, 0.03, -0.1, 0.5, () => { b.cyl(0.5, 0.5, 0.03, '#5d4a3a', 0, 0.1, 0, { s: [1.1, 1, 0.92] }); b.cyl(0.24, 0.3, 0.32, '#6b5644', 0, 0.27, 0); b.sph(0.24, '#6b5644', 0, 0.42, 0, { s: [1, 0.35, 1] }); b.cyl(0.303, 0.306, 0.08, INK, 0, 0.16, 0); });
    b.at(0.42, 0.045, 0.42, -0.5, () => { b.box(0.4, 0.02, 0.27, CREAM, 0, 0, 0); b.cyl(0.045, 0.045, 0.02, RED, 0, 0.012, 0.0, { seg: 12 }); b.rod([-0.19, 0.012, -0.12], [0, 0.014, 0], 0.006, '#c9b58a'); b.rod([0.19, 0.012, -0.12], [0, 0.014, 0], 0.006, '#c9b58a'); });
    fx(-0.42, 0.42, 0.4, (q) => lens(q, 0, 0, 0, 1.05, -1.0), (g, t) => { g.position.x = -0.38 + Math.sin(t * 0.9) * 0.2; g.position.y = 0.46 + Math.sin(t * 1.8) * 0.05; g.rotation.y = 0.6; });
  },
  murder(b, fx) {
    b.cyl(0.84, 0.84, 0.03, '#4b3a34', 0, 0.015, 0, { seg: 36 }); for (const [x, z, r] of [[0, 0, 0.42], [0.26, 0.14, 0.24], [-0.28, 0.1, 0.2], [0.05, -0.28, 0.24]]) b.cyl(r, r, 0.02, '#cfe8f6', x, 0.04, z, { seg: 24 });
    b.sph(0.27, SNOW, 0, 0.09, 0, { s: [1, 0.55, 1] }); b.cone(0.045, 0.24, '#f0792b', 0.2, 0.09, 0.26, { rz: 1.4, ry: 0.6, seg: 8 }); b.at(-0.32, 0.12, 0.22, 0, () => { b.cyl(0.2, 0.2, 0.025, INK, 0, 0, 0, { rz: 0.5 }); b.cyl(0.12, 0.125, 0.2, INK, -0.05, 0.09, 0, { rz: 0.5 }); });
    for (const k of [-1, 1]) b.rod([k * 0.24, 0.07, -0.1], [k * 0.52, 0.08, -0.34], 0.018, DARK); ring(5, 0.66, (x, z, a, i) => { b.box(0.1, 0.09, 0.02, GOLD, x, 0.075, z, { ry: -a + 1.57 }); }, 0.3);
    fx(0.35, 0.5, 0.1, (q) => lens(q, 0, 0, 0, 1.1, -0.9), (g, t) => { g.position.set(Math.cos(t * 0.8) * 0.34, 0.5, Math.sin(t * 0.8) * 0.3); g.rotation.set(-0.5, 0.78, 0); });
  },
  whoami(b, fx) {
    b.cyl(0.84, 0.84, 0.03, '#7a5aa8', 0, 0.015, 0, { seg: 36 }); b.at(0, 0.03, 0, 0.785, () => { b.sph(0.36, '#e3ddf2', 0, 0.14, 0, { s: [1.2, 0.75, 0.8] }); b.cyl(0.1, 0.12, 0.14, '#f0c8a8', 0, 0.42, 0); b.sph(0.27, '#f3c6a2', 0, 0.68, 0); b.sph(0.285, '#4a2e1e', 0, 0.74, -0.05, { s: [1, 0.86, 0.92] }); for (const k of [-1, 1]) b.sph(0.03, INK, k * 0.09, 0.66, 0.25, { seg: 8 }); });
    fx(0, 0.96, 0, (q) => { q.box(0.42, 0.32, 0.03, GOLD, 0, 0, 0); q.box(0.37, 0.27, 0.034, CREAM, 0, 0, 0); q.tor(0.055, 0.017, RED, 0, 0.045, 0.02, { arc: 4.2, rz: -1.2 }); q.box(0.034, 0.05, 0.02, RED, 0, -0.03, 0.02); q.sph(0.02, RED, 0, -0.085, 0.02, { seg: 8 }); }, (g, t) => { g.position.set(0.21, 0.9 + Math.sin(t * 2) * 0.015, 0.21); g.rotation.y = 0.785 + Math.sin(t * 1.4) * 0.25; });
  },
  quiz(b, fx) {
    b.at(0, 0, 0, 0.785, () => { b.rbox(0.9, 0.5, 0.62, 0.05, '#16616f', 0, 0.25, 0); b.box(0.92, 0.05, 0.64, GOLD, 0, 0.09, 0); for (let i = 0; i < 5; i++) b.sph(0.035, i % 2 ? '#fff2b0' : '#ffd257', -0.34 + i * 0.17, 0.33, 0.315, { m: 'glow', seg: 8 }); b.cyl(0.3, 0.33, 0.07, '#e9e4da', 0, 0.535, 0); });
    fx(0, 0.57, 0, (q) => q.sph(0.25, RED, 0, 0, 0, { s: [1, 0.62, 1] }), (g, t) => { const k = (t * 0.6) % 1; g.position.y = 0.57 - (k < 0.14 ? Math.sin(k / 0.14 * Math.PI) * 0.06 : 0); });
    fx(0, 1.02, 0, (q) => { q.sph(0.13, '#ffe58a', 0, 0.06, 0, { m: 'glow' }); q.cyl(0.06, 0.05, 0.1, '#aab0ba', 0, -0.09, 0, { m: 'metal', seg: 12 }); }, (g, t) => { g.position.y = 1.04 + Math.sin(t * 2) * 0.05; g.scale.setScalar(1 + Math.max(0, Math.sin(t * 3.77)) * 0.12); });
  },
  puzzle(b, fx) {
    b.at(0, 0, 0, 0.785, () => { b.box(1.16, 0.05, 1.0, WOOD, 0, 0.025, 0); const cols = ['#8fd0ea', '#8fd0ea', '#cfe8f6', '#57b36e', '#2f8a4e', '#57b36e', SNOW, SNOW, '#e4eef5']; for (let i = 0; i < 9; i++) { if (i === 5) continue; const x = (i % 3 - 1) * 0.34, z = (((i / 3) | 0) - 1) * 0.3; b.rbox(0.325, 0.07, 0.285, 0.02, cols[i], x, 0.085, z); if (i % 3 < 2 && i !== 4) b.cyl(0.05, 0.05, 0.07, cols[i], x + 0.17, 0.086, z, { seg: 12 }); } b.sph(0.06, RED, -0.02, 0.12, -0.02, { s: [1, 0.3, 1], seg: 10 }); });
    fx(0, 0, 0, (q) => q.at(0, 0, 0, 0.785, () => { q.rbox(0.325, 0.07, 0.285, 0.02, '#57b36e', 0, 0, 0); q.sph(0.045, RED, 0, 0.035, 0, { s: [1, 0.35, 1], seg: 10 }); }), (g, t) => { const k = 0.5 + 0.5 * Math.sin(t * 1.5); g.position.set(0.34 * 0.707, 0.1 + k * 0.42, -0.34 * 0.707); g.rotation.y = k * 0.7; });
  },
  escape(b, fx) {
    b.cyl(0.84, 0.84, 0.03, '#6a4a3a', 0, 0.015, 0, { seg: 36 }); b.at(-0.1, 0.03, -0.1, 0.785, () => { b.box(0.86, 1.14, 0.1, DARK, 0, 0.57, 0); b.box(0.68, 1.02, 0.12, '#8a3b30', 0, 0.52, 0.01); for (const [x, y] of [[-0.16, 0.76], [0.16, 0.76], [-0.16, 0.3], [0.16, 0.3]]) b.box(0.24, 0.34, 0.03, '#a24a3c', x, y, 0.07); b.sph(0.045, BRASS, 0.27, 0.53, 0.11, { m: 'metal', seg: 12 }); });
    b.at(0.32, 0.03, 0.32, 0.785, () => { b.rbox(0.34, 0.28, 0.14, 0.03, BRASS, 0, 0.14, 0, { m: 'metal' }); b.tor(0.115, 0.03, '#aab0ba', 0, 0.28, 0, { arc: Math.PI, m: 'metal' }); b.cyl(0.032, 0.032, 0.02, INK, 0, 0.16, 0.07, { rx: Math.PI / 2, seg: 10 }); b.box(0.022, 0.08, 0.02, INK, 0, 0.11, 0.07); });
    fx(0.5, 0.75, 0.1, (q) => { q.tor(0.09, 0.025, GOLD, 0, 0.14, 0, { m: 'metal' }); q.cyl(0.022, 0.022, 0.28, GOLD, 0, -0.08, 0, { m: 'metal', seg: 8 }); q.box(0.09, 0.03, 0.03, GOLD, 0.05, -0.2, 0, { m: 'metal' }); q.box(0.07, 0.03, 0.03, GOLD, 0.045, -0.13, 0, { m: 'metal' }); }, (g, t) => { g.position.y = 0.74 + Math.sin(t * 1.8) * 0.05; g.rotation.y = t * 1.2; });
  },
  golf(b, fx) {
    b.cyl(0.84, 0.88, 0.1, SNOW, 0, 0.05, 0, { seg: 36 }); b.cyl(0.4, 0.4, 0.02, '#bfe0f0', 0.3, 0.105, 0.24, { seg: 28 }); b.cyl(0.06, 0.06, 0.022, INK, 0.38, 0.107, 0.3, { seg: 14 }); flag(b, 0.38, 0.1, 0.3, 0.68, RED);
    b.at(-0.3, 0.1, -0.24, 0.785, () => { b.cyl(0.14, 0.24, 0.6, '#c9673f', 0, 0.3, 0, { seg: 10 }); b.cone(0.2, 0.2, SNOW, 0, 0.7, 0, { seg: 10 }); b.box(0.14, 0.2, 0.05, INK, 0, 0.1, 0.21); });
    fx(-0.3 + 0.13, 0.7, -0.24 + 0.13, (q) => { for (let i = 0; i < 4; i++) q.at(0, 0, 0, 0, () => q.box(i % 2 ? 0.62 : 0.075, i % 2 ? 0.075 : 0.62, 0.02, i % 2 ? '#ffffff' : '#f4e6cf', 0, 0, 0)); q.sph(0.05, RED, 0, 0, 0.02, { seg: 10 }); }, (g, t) => { g.rotation.set(0, 0.785, t * 1.1); g.rotation.order = 'YXZ'; });
    fx(0, 0.14, 0, (q) => q.sph(0.045, '#fffdf0', 0, 0, 0, { seg: 12 }), (g, t) => { const k = Math.min(1, ((t * 0.3) % 1) * 1.5), e = 1 - (1 - k) * (1 - k); g.position.set(-0.3 + e * 0.68, 0.145 - (k >= 1 ? 0.05 : 0), 0.62 - e * 0.32); });
  },
  tennis(b, fx) {
    b.at(0, 0, 0, 0.785, () => { b.box(1.26, 0.05, 0.72, '#1f6f86', 0, 0.42, 0); b.box(1.28, 0.012, 0.03, '#fff', 0, 0.447, 0); for (const [w, d, x, z] of [[1.26, 0.03, 0, 0.345], [1.26, 0.03, 0, -0.345], [0.03, 0.72, 0.615, 0], [0.03, 0.72, -0.615, 0]]) b.box(w, 0.012, d, '#fff', x, 0.447, z); b.box(0.015, 0.13, 0.8, '#eef3f6', 0, 0.51, 0); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(0.05, 0.4, 0.05, INK, x * 0.5, 0.2, z * 0.27);
      for (const k of [-1, 1]) { b.cyl(0.12, 0.12, 0.025, k > 0 ? RED : INK, k * 0.68, 0.6, k * 0.12, { rz: Math.PI / 2 }); b.rod([k * 0.68, 0.49, k * 0.12], [k * 0.68, 0.38, k * 0.12], 0.02, WOOD); } });
    fx(0, 0.5, 0, (q) => q.sph(0.035, '#fff7d0', 0, 0, 0, { seg: 10 }), (g, t) => { const k = (t * 0.9) % 2, f = k < 1 ? k : 2 - k, u = -0.6 + f * 1.2, h = f < 0.7 ? Math.abs(Math.cos(f / 0.7 * Math.PI / 2)) * 0.22 : Math.sin((f - 0.7) / 0.3 * Math.PI / 2) * 0.13; const s = k < 1 ? h : f > 0.3 ? Math.abs(Math.cos((1 - f) / 0.7 * Math.PI / 2)) * 0.22 : Math.sin((0.3 - f) / 0.3 * Math.PI / 2) * 0.13; g.position.set(u * 0.707, 0.49 + s, -u * 0.707); });
  },
  soccer(b, fx) {
    b.cyl(0.84, 0.86, 0.06, '#dff0f9', 0, 0.03, 0, { seg: 36 }); b.tor(0.8, 0.03, RED, 0, 0.07, 0, { rx: Math.PI / 2 }); b.tor(0.2, 0.012, RED, 0, 0.062, 0, { rx: Math.PI / 2 }); b.at(0, 0, 0, 0.785, () => { b.box(0.02, 0.012, 1.5, RED, 0, 0.062, 0); for (const k of [-1, 1]) { for (const z of [-0.22, 0.22]) b.cyl(0.02, 0.02, 0.32, '#fff', k * 0.62, 0.22, z, { seg: 8 }); b.cyl(0.02, 0.02, 0.48, '#fff', k * 0.62, 0.38, 0, { rx: Math.PI / 2, seg: 8 }); b.box(0.012, 0.3, 0.44, '#b9d4e4', k * 0.72, 0.2, 0, { rz: k * 0.35 }); } });
    fx(0, 0.15, 0, (q) => { q.sph(0.11, '#ffffff', 0, 0, 0); for (const [x, y, z] of [[0, 1, 0], [0.9, 0.44, 0], [0.28, 0.44, 0.85], [-0.72, 0.44, 0.53], [-0.72, 0.44, -0.53], [0.28, 0.44, -0.85], [0, -1, 0], [-0.9, -0.44, 0], [0.72, -0.44, 0.53], [0.72, -0.44, -0.53]]) q.sph(0.034, INK, x * 0.093, y * 0.093, z * 0.093, { seg: 6 }); }, (g, t) => { const u = Math.sin(t * 1.1) * 0.5; g.position.set(u * 0.707, 0.17, -u * 0.707); g.rotation.set(0, 0, -u * 9); });
  },
  kitchen(b, fx) {
    b.at(0, 0, 0, 0.785, () => { b.rbox(1.12, 0.46, 0.66, 0.03, '#e9e4da', 0, 0.23, 0); b.box(1.16, 0.05, 0.7, WOOD, 0, 0.48, 0); b.rbox(0.4, 0.28, 0.02, 0.01, INK, -0.28, 0.22, 0.335); b.box(0.32, 0.18, 0.015, '#ffb14a', -0.28, 0.22, 0.345, { m: 'glow' }); for (let i = 0; i < 3; i++) b.cyl(0.028, 0.028, 0.03, RED, 0.12 + i * 0.13, 0.4, 0.34, { rx: Math.PI / 2, seg: 10 });
      b.cyl(0.17, 0.15, 0.2, '#b8bec8', -0.28, 0.61, -0.04, { m: 'metal' }); b.cyl(0.155, 0.155, 0.01, '#d96a2c', -0.28, 0.7, -0.04); for (const k of [-1, 1]) b.sph(0.03, INK, -0.28 + k * 0.19, 0.64, -0.04, { seg: 8 });
      b.box(0.42, 0.02, 0.3, '#aab0ba', 0.27, 0.515, 0.02, { m: 'metal' }); for (const [x, z, c] of [[0.15, -0.05, '#c98a4b'], [0.29, -0.05, '#c98a4b'], [0.4, 0.08, '#c98a4b'], [0.2, 0.1, '#c98a4b']]) { b.cyl(0.055, 0.055, 0.025, c, x, 0.54, z, { seg: 12 }); b.sph(0.02, RED, x, 0.553, z, { seg: 6 }); } });
    for (let i = 0; i < 2; i++) fx(0, 0, 0, (q) => q.sph(0.07, '#ffffff', 0, 0, 0, { seg: 10 }), (g, t) => { const k = (t * 0.5 + i * 0.5) % 1; g.position.set(-0.2 * 1.0 - 0.02 + Math.sin(t * 2 + i) * 0.03, 0.76 + k * 0.4, 0.17); g.scale.setScalar(Math.sin(k * Math.PI) * 0.9 + 0.001); });
  },
  rescue(b, fx) { b.cyl(0.84, 0.88, 0.08, SNOW, 0, 0.04, 0, { seg: 36 }); snowman(b, -0.05, 0.05, -0.05, 0.54, { ry: 0.785 }); b.sph(0.13, SNOW, 0.5, 0.18, 0.1, { seg: 12 }); b.sph(0.09, SNOW, 0.36, 0.14, 0.42, { seg: 12 }); b.cone(0.045, 0.22, '#f0792b', 0.12, 0.11, 0.56, { rz: 1.5, seg: 8 }); fx(0, 0, 0, (q) => { q.sph(0.035, '#ffffff', 0, 0, 0, { seg: 8 }); q.sph(0.028, '#ffffff', 0.5, -0.3, 0.2, { seg: 8 }); q.sph(0.032, '#ffffff', -0.4, -0.15, 0.45, { seg: 8 }); }, (g, t) => { g.position.y = 1.2 - ((t * 0.25) % 1) * 0.9; g.rotation.y = t * 0.5; }); },
  bomb(b, fx) {
    b.cyl(0.84, 0.84, 0.03, '#2c4a38', 0, 0.015, 0, { seg: 36 }); b.sph(0.4, '#2b2c3c', 0, 0.44, 0, { seg: 22 }); b.cyl(0.12, 0.14, 0.12, '#565a6e', 0.0, 0.85, 0, { m: 'metal' }); b.tor(0.13, 0.02, '#c9b58a', 0.13, 0.9, 0, { arc: Math.PI, rz: 0 });
    b.at(0, 0.44, 0, 0.785, () => { b.rbox(0.34, 0.18, 0.06, 0.02, INK, 0, 0.02, 0.38); b.box(0.27, 0.11, 0.02, '#ff5a45', 0, 0.02, 0.415, { m: 'glow' }); }); [[RED, -0.5], [GOLD, -0.15], [BLUE, 0.2], [GREEN, 0.55]].forEach(([c, a], i) => b.tor(0.41, 0.017, c, 0, 0.44, 0, { ry: a - 0.1, rx: 0.4 + i * 0.12, arc: Math.PI }));
    ring(8, 0.68, (x, z, a, i) => b.box(0.06, 0.012, 0.06, [RED, GOLD, BLUE, '#fff'][i % 4], x, 0.036, z, { ry: a * 2 }));
    fx(0.26, 0.9, 0, (q) => { q.sph(0.05, '#ffe58a', 0, 0, 0, { m: 'glow', seg: 8 }); for (let i = 0; i < 6; i++) q.box(0.02, 0.17, 0.02, '#ffb14a', 0, 0, 0, { m: 'glow', rz: i * 0.52, ry: i }); }, (g, t) => { g.scale.setScalar(0.7 + Math.random() * 0.6); g.rotation.z = t * 9; });
  },
  defense(b, fx) {
    b.cyl(0.84, 0.88, 0.08, SNOW, 0, 0.04, 0, { seg: 36 }); b.cyl(0.27, 0.31, 0.62, '#b4bccb', -0.18, 0.39, -0.18, { seg: 16 }); b.cyl(0.33, 0.3, 0.08, '#9aa3b5', -0.18, 0.72, -0.18, { seg: 16 }); ring(8, 0.28, (x, z, a) => b.box(0.11, 0.11, 0.08, '#b4bccb', -0.18 + x, 0.81, -0.18 + z, { ry: -a + 1.57 })); b.box(0.13, 0.22, 0.03, DARK, -0.18 + 0.2, 0.2, -0.18 + 0.2, { ry: 0.785 });
    ring(4, 0.62, (x, z, a, i) => { if (i < 3) { b.at(x, 0.08, z, 0, () => { b.sph(0.1, '#5fae57', 0, 0.1, 0, { seg: 12 }); for (const k of [-1, 1]) b.cone(0.03, 0.1, '#5fae57', k * 0.1, 0.13, 0, { rz: -k * 1.2, seg: 6 }); b.sph(0.02, INK, 0.05, 0.13, 0.08, { seg: 6 }); b.cone(0.07, 0.12, RED, 0, 0.22, 0, { seg: 8 }); }); } }, 0.1);
    fx(-0.18, 0.86, -0.18, (q) => { q.sph(0.12, '#565a6e', 0, 0, 0, { m: 'metal', seg: 12 }); q.cyl(0.055, 0.075, 0.36, '#565a6e', 0, 0.05, 0.17, { rx: Math.PI / 2 - 0.2, m: 'metal', seg: 12 }); }, (g, t) => { g.rotation.y = 0.8 + Math.sin(t * 0.9) * 0.9; });
  },
  ladders(b, fx) {
    b.at(0, 0, 0, 0.785, () => { const S = 0.2; b.box(S * 6 + 0.08, 0.05, S * 6 + 0.08, DARK, 0, 0.025, 0); for (let i = 0; i < 36; i++) b.box(S * 0.97, 0.02, S * 0.97, [CREAM, '#8fcf9a', '#f6c9c0', '#a9d6ea'][(i % 6 + ((i / 6) | 0)) % 4], (i % 6 - 2.5) * S, 0.06, (((i / 6) | 0) - 2.5) * S);
      for (const k of [-1, 1]) b.rod([-0.38 + k * 0.05, 0.1, 0.42], [-0.12 + k * 0.05, 0.13, -0.42], 0.016, WOOD); for (let i = 0; i < 6; i++) { const f = (i + 0.5) / 6; b.rod([-0.38 + f * 0.26 - 0.05, 0.105 + f * 0.03, 0.42 - f * 0.84], [-0.38 + f * 0.26 + 0.05, 0.105 + f * 0.03, 0.42 - f * 0.84], 0.012, WOOD); }
      let last = null; for (let i = 0; i <= 12; i++) { const f = i / 12, p = [0.3 + Math.sin(f * 9) * 0.09, 0.12, -0.44 + f * 0.84]; if (last) b.rod(last, p, 0.034 - f * 0.018, i % 2 ? GREEN : '#57b36e', { seg: 8 }); b.sph(0.034 - f * 0.017, GREEN, ...p, { seg: 8 }); last = p; } b.sph(0.062, GREEN, 0.3, 0.14, -0.47, { s: [1, 0.8, 1.3], seg: 10 }); for (const k of [-1, 1]) b.sph(0.014, '#fff', 0.3 + k * 0.03, 0.18, -0.5, { seg: 6 }); });
    fx(0, 0.07, 0, (q) => pawn(q, 0, 0, RED, 0.62), (g, t) => { const k = Math.floor(t * 1.4) % 6, f = Math.min(1, (t * 1.4) % 1 * 2), u = (-2.5 + k + f - 1 + 0.5) * 0.2 + 0.1, v = 0.5; g.position.set((u + v) * 0.707, 0.07 + Math.sin(f * Math.PI) * 0.12, (v - u) * 0.707); });
    fx(-0.5, 0.45, -0.5, (q) => { q.rbox(0.2, 0.2, 0.2, 0.035, '#fffdf6', 0, 0, 0); for (const [x, y, z] of [[0, 0.1, 0], [0.05, 0.05, 0.1], [-0.05, -0.05, 0.1], [0.1, 0.05, 0.05], [0.1, 0, 0], [0.1, -0.05, -0.05]]) q.sph(0.022, RED, x, y, z, { seg: 8 }); }, (g, t) => { g.position.y = 0.5 + Math.sin(t * 2) * 0.06; g.rotation.set(t * 0.9, t * 1.2, 0); });
  },
  ttt(b, fx) {
    b.at(0, 0, 0, 0.785, () => { b.box(0.9, 0.06, 0.34, DARK, 0, 0.03, 0); b.box(0.96, 0.96, 0.06, '#2a3878', 0, 0.56, 0); for (const k of [-1, 1]) { b.box(0.024, 0.82, 0.03, CREAM, k * 0.145, 0.56, 0.03); b.box(0.82, 0.024, 0.03, CREAM, 0, 0.56 + k * 0.145, 0.03); }
      const X = (x, y) => { for (const k of [-1, 1]) b.box(0.05, 0.25, 0.04, '#ff6b5e', x * 0.29, 0.56 + y * 0.29, 0.05, { rz: k * 0.785 }); }, O = (x, y) => b.tor(0.085, 0.026, '#7fd0f0', x * 0.29, 0.56 + y * 0.29, 0.05); X(-1, 1); X(0, 0); O(1, 1); O(-1, -1); O(0, 1); });
    fx(0, 0, 0, (q) => q.at(0, 0, 0, 0.785, () => { for (const k of [-1, 1]) q.box(0.05, 0.25, 0.04, '#ff6b5e', 0, 0, 0, { rz: k * 0.785 }); }), (g, t) => { const k = Math.min(1, ((t * 0.4) % 1) * 3), u = 0.29, w = 0.05 + (1 - k) * 0.5; g.position.set((u + w) * 0.707, 0.56 - 0.29, (w - u) * 0.707); });
  },
};
