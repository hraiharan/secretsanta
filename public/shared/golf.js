// Snow Golf: the holes and how a ball rolls. The phones and the server run exactly this code, step by step, with only + - * / and square roots
// (sine is made here too), so a stroke ends in the same place everywhere. x is left and right, z gets smaller from the tee to the cup, t = seconds since the hole began.
import { dice, mix } from './dice.js';
export const R = 0.16, WALL = 0.12, CUP = 0.27, FAST = 9.6, SLOW = 1, DT = 1 / 120, MOST = 7, LONGEST = 14;     // ball, half a border, cup, fastest and slowest stroke, one step, strokes per hole, seconds a ball may roll
const TAU = 6.283185307179586, G = 9;
export function sin(a) { a = a / TAU; a = (a - Math.floor(a + 0.5)) * TAU; if (a > TAU / 4) a = TAU / 2 - a; if (a < -TAU / 4) a = -TAU / 2 - a; const b = a * a; return a * (1 - b / 6 * (1 - b / 20 * (1 - b / 42 * (1 - b / 72 * (1 - b / 110))))); }
export const cos = (a) => sin(a + TAU / 4);

// ───────── the holes ─────────
// line: the outside, a border all around. walls: more borders. posts: round things [x, z, r, look]. ice, water: [x0, z0, x1, z1] or [x, z, r]. bridge: dry again.
// ramps: [x0, x1, from z, to z, higher by]. mounds: [x, z, r, height]. way: the walk from the tee to the cup, for the bots and the camera. moves: see moverAt
const box = (x, z0, z1) => [[-x, z0], [x, z0], [x, z1], [-x, z1]];
export const HOLES = [
  { name: 'First snow', par: 2, level: 1, tee: [0, 0], cup: [0, -10], line: box(1.9, 1.2, -11.2), posts: [[0, -5.2, 0.55, 'man'], [-1.25, -7.6, 0.3, 'cane'], [1.25, -7.6, 0.3, 'cane']], mounds: [[-1, -3, 1.3, 0.16]] },
  { name: 'Round the corner', par: 2, level: 1, tee: [1.5, 0], cup: [-1.9, -8], line: [[0.1, 1.2], [2.9, 1.2], [2.9, -7.7], [1.3, -9.4], [-3, -9.4], [-3, -6.5], [0.1, -6.5]], ice: [[0.1, -4.6, 2.9, -6.5]], posts: [[-0.3, -8.9, 0.26, 'cane']], way: [[1.5, -7.9]] },
  { name: 'The little bridge', par: 2, level: 1, tee: [-1, 0], cup: [0.9, -10], line: box(2.1, 1.2, -11.2), water: [[-2.1, -4.4, 2.1, -7]], bridge: [[-0.65, -4.4, 0.65, -7]], ramps: [[-0.65, 0.65, -4.3, -5.7, 0.2], [-0.65, 0.65, -5.7, -7.1, -0.2]], way: [[0, -3.6], [0, -7.8]] },
  { name: 'Over the hill', par: 2, level: 1, tee: [0, 0], cup: [0.8, -11.2], line: box(1.9, 1.2, -12.6), ramps: [[-9, 9, -2.8, -5.2, 0.8], [-9, 9, -7, -9.2, -0.8]], posts: [[-0.9, -10.2, 0.26, 'cane']] },
  { name: 'The windmill', par: 3, level: 2, tee: [0.9, 0], cup: [-1, -11.6], line: box(1.9, 1.2, -13), walls: [[-1.9, -6.2, -0.55, -6.2], [0.55, -6.2, 1.9, -6.2], [-0.55, -6.2, -0.55, -7.8], [0.55, -6.2, 0.55, -7.8], [-1.9, -7.8, -0.55, -7.8], [0.55, -7.8, 1.9, -7.8]], moves: [{ k: 'mill', x: 0, z: -5.75, w: 1.05 }], posts: [[0, -10, 0.4, 'snow']], way: [[0, -4.8], [0, -8.4]] },
  { name: 'The frozen lake', par: 3, level: 2, tee: [0, 0], cup: [-1.4, -11], line: [[-1.6, 1.2], [1.6, 1.2], [1.6, -1.6], [2.7, -2.8], [2.7, -9.4], [1.2, -12.2], [-2.7, -12.2], [-2.7, -2.8], [-1.6, -1.6]], ice: [[-2.7, -2.8, 2.7, -9.2]], water: [[1, -6.6, 0.85]], posts: [[-1.3, -5, 0.4, 'snow'], [-0.6, -8.4, 0.34, 'snow']], way: [[0, -3]] },
  { name: 'Penguin crossing', par: 3, level: 2, tee: [0, 0], cup: [0, -11], line: box(2.3, 1.2, -12.3), moves: [{ k: 'penguin', x: 0, z: -4.2, a: 1.45, w: 1.15, f: 0 }, { k: 'penguin', x: 0, z: -7.7, a: 1.45, w: 1.4, f: 2.4 }], posts: [[0, -9.4, 0.3, 'cane']] },
  { name: 'The slippery run', par: 3, level: 2, tee: [-1.2, 0], cup: [1.2, -13.2], line: box(2.1, 1.2, -14.4), walls: [[-2.1, -4, 0.7, -4], [2.1, -8, -0.7, -8]], ramps: [[-9, 9, -4.6, -11.4, -0.7]], ice: [[-2.1, -8.6, 2.1, -11.2]], posts: [[0.2, -11.9, 0.3, 'snow']], way: [[1.4, -3.6], [1.3, -5.2], [-1.4, -7.4], [-1.4, -9]] },
  { name: 'The cup on the sleigh', par: 2, level: 3, tee: [0, 0], cup: [0, -9.6], line: box(2.3, 1.2, -10.9), walls: [[-0.75, -5.4, 0.75, -5.4]], moves: [{ k: 'cup', x: 0, z: -9.6, a: 1.55, w: 0.95 }], mounds: [[-1.5, -3.2, 1, 0.14], [1.5, -3.2, 1, 0.14]], way: [[1.5, -5.4]] },
  { name: 'Candy carousel', par: 3, level: 3, tee: [0, 0], cup: [0, -11.4], line: [[-1.3, 1.2], [1.3, 1.2], [1.3, -2.2], [2.6, -3.7], [2.6, -7.3], [1.3, -8.8], [1.3, -12.6], [-1.3, -12.6], [-1.3, -8.8], [-2.6, -7.3], [-2.6, -3.7], [-1.3, -2.2]], moves: [{ k: 'spin', x: 0, z: -5.5, l: 1.75, w: 0.95 }], posts: [[0, -5.5, 0.3, 'hub']], mounds: [[0, -9.6, 0.9, 0.12]], way: [[1.7, -5.5], [0.4, -8.8]] },
];
const flip = (h) => { const l = (a) => a?.map(q => (q.length === 4 ? [-q[2], q[1], -q[0], q[3]] : [-q[0], q[1], q[2]])); return { ...h, flip: true, tee: [-h.tee[0], h.tee[1]], cup: [-h.cup[0], h.cup[1]], line: h.line.map(([x, z]) => [-x, z]).reverse(), walls: h.walls?.map(([a, b, c, d]) => [-a, b, -c, d]), posts: h.posts?.map(([x, ...o]) => [-x, ...o]), ice: l(h.ice), water: l(h.water), bridge: l(h.bridge), ramps: h.ramps?.map(([a, b, ...o]) => [-b, -a, ...o]), mounds: h.mounds?.map(([x, ...o]) => [-x, ...o]), way: h.way?.map(([x, z]) => [-x, z]), moves: h.moves?.map(m => ({ ...m, x: -m.x, w: -m.w })) }; };
const made = new Map();
export function hole(code) {                                                              // 0 to 9, plus 100: the same hole in a mirror
  if (!made.has(code)) { const h = { ...(code >= 100 ? flip(HOLES[code - 100]) : HOLES[code]) }; for (const k of ['walls', 'posts', 'ice', 'water', 'bridge', 'ramps', 'mounds', 'moves', 'way']) h[k] ||= []; h.edge = h.line.map(([x, z], i) => { const [a, b] = h.line[(i + 1) % h.line.length]; return [x, z, a, b]; }); h.all = [...h.edge, ...h.walls]; h.sled = h.moves.find(m => m.k === 'cup'); h.end = Math.min(...h.line.map(p => p[1])); made.set(code, h); }
  return made.get(code);
}
// four holes: an easy one, two with a surprise, and at the end something that turns or runs away
export function course(seed, n = 4) { const r = dice(seed), of = (l) => mix(HOLES.map((h, i) => (h.level === l ? i : -1)).filter(i => i >= 0), r), a = of(1), b = of(2), c = of(3); return [a[0], b[0], r() < 0.5 ? a[1] : b[1], c[0]].slice(0, n).map(i => i + (r() < 0.5 ? 100 : 0)); }

// ───────── the ground ─────────
const within = (q, x, z) => (q.length === 4 ? x > q[0] && x < q[2] && z < q[1] && z > q[3] : (x - q[0]) * (x - q[0]) + (z - q[1]) * (z - q[1]) < q[2] * q[2]), any = (l, x, z) => { for (const q of l) if (within(q, x, z)) return true; return false; };
export const onIce = (h, x, z) => any(h.ice, x, z), wet = (h, x, z) => any(h.water, x, z) && !any(h.bridge, x, z);
export function inside(h, x, z) { let c = false; for (const [a, b, p, q] of h.edge) if ((b > z) !== (q > z) && x < (p - a) * (z - b) / (q - b) + a) c = !c; return c; }
export function height(h, x, z) { let y = 0; for (const [a, b, p, q, up] of h.ramps) if (x >= a && x <= b) { const k = (p - z) / (p - q), s = k < 0 ? 0 : k > 1 ? 1 : k; y += up * s * s * (3 - 2 * s); } for (const [a, b, r, up] of h.mounds) { const d = ((x - a) * (x - a) + (z - b) * (z - b)) / (r * r); if (d < 1) y += up * (1 - d) * (1 - d); } return y; }

// ───────── things that move ─────────
// mill: a blade comes down four times in one turn and sweeps across the door. penguin: walks from side to side and takes the ball along. spin: a bar that turns. cup: the cup itself
export function moverAt(m, t) {
  if (m.k === 'mill') { const q = TAU / 4, a = m.w * t, k = a - Math.floor(a / q + 0.5) * q; return { a, on: k > -0.62 && k < 0.62, x: m.x + 1.75 * sin(k) / cos(k), v: 1.75 * m.w / (cos(k) * cos(k)) }; }
  if (m.k === 'spin') { const a = m.w * t; return { a, dx: cos(a), dz: -sin(a) }; }
  const s = m.w * t + (m.f || 0); return { x: m.x + m.a * sin(s), v: m.a * m.w * cos(s) };
}
export const cupAt = (h, t) => (h.sled ? [moverAt(h.sled, t).x, h.sled.z] : h.cup);
// a ball that lies where something will come past is not at rest yet
const waits = (h, b) => { for (const m of h.moves) { if (m.k === 'spin') { const d = (b.x - m.x) * (b.x - m.x) + (b.z - m.z) * (b.z - m.z), l = m.l + R + 0.1; if (d < l * l) return true; } else { const e = m.k === 'mill' ? 0.3 : m.k === 'cup' ? 0.2 : 0.55, w = m.k === 'mill' ? 0.9 : m.a + (m.k === 'cup' ? 0.1 : 0.5); if (b.z - m.z < e && m.z - b.z < e && b.x - m.x < w && m.x - b.x < w) return true; } } return false; };

// ───────── the ball ─────────
// a = direction in tenths of a degree (0 = up the course, 900 = right), p = power from 0 to 100, ms = when, counted from the start of the hole. Whole numbers, so that nothing gets lost on the way
export const speedOf = (p) => SLOW + (FAST - SLOW) * p / 100;
export function strike(x, z, a, p, ms) { const v = speedOf(p), r = a / 3600 * TAU; return { x, z, vx: v * sin(r), vz: -v * cos(r), t0: ms / 1000, k: 0, how: 'roll', carry: 0, free: 0, by: -1, hit: 0 }; }
function push(b, nx, nz, d, need, e, wx, wz) {                                             // out of the thing, and off it
  b.x += nx * (need - d); b.z += nz * (need - d); const v = (b.vx - wx) * nx + (b.vz - wz) * nz; if (v < 0) { b.vx -= (1 + e) * v * nx; b.vz -= (1 + e) * v * nz; if (-v > b.hit) b.hit = -v; }
}
function bar(b, x0, z0, x1, z1, w, e, vel) { const dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz, q = l ? ((b.x - x0) * dx + (b.z - z0) * dz) / l : 0, k = q < 0 ? 0 : q > 1 ? 1 : q, px = x0 + dx * k, pz = z0 + dz * k, ax = b.x - px, az = b.z - pz, d2 = ax * ax + az * az, need = R + w; if (d2 >= need * need || d2 < 1e-12) return; const d = Math.sqrt(d2), [wx, wz] = vel ? vel(px, pz) : [0, 0]; push(b, ax / d, az / d, d, need, e, wx, wz); }
export function step(h, b, still = false) {                                               // one step. still = without the things that move (for the dotted line)
  b.k++; const t = b.t0 + b.k * DT, ox = b.x, oz = b.z; b.hit = 0;
  if (b.carry > 0) { const m = h.moves[b.by], o = moverAt(m, t), s = o.v < 0 ? -1 : 1; b.carry -= DT; b.x = o.x + s * 0.46; b.z = m.z + 0.1; if (b.carry <= 0) { b.vx = s * 2.6; b.vz = 1.5; b.free = 0.7; } return b; }
  if (b.free > 0) b.free -= DT; const gx = (height(h, b.x + 0.03, b.z) - height(h, b.x - 0.03, b.z)) / 0.06 * G, gz = (height(h, b.x, b.z + 0.03) - height(h, b.x, b.z - 0.03)) / 0.06 * G; let v = Math.sqrt(b.vx * b.vx + b.vz * b.vz); const ice = onIce(h, b.x, b.z), late = b.k * DT > 9 ? (b.k * DT - 9) * 2 : 0, rub = (ice ? 0.45 : 2 + 0.12 * v) + late, pull = Math.sqrt(gx * gx + gz * gz);
  const [cx, cz] = still ? h.cup : cupAt(h, t), qx = cx - b.x, qz = cz - b.z, q = Math.sqrt(qx * qx + qz * qz);
  if (!still && q < CUP * 0.8 && v < 5) { b.how = 'in'; b.x = cx; b.z = cz; return b; }
  if (v < 0.07 && pull <= rub) { b.vx = b.vz = 0; if (still || !waits(h, b) || b.k * DT > LONGEST) { b.how = 'rest'; return b; } } else { b.vx -= gx * DT; b.vz -= gz * DT; v = Math.sqrt(b.vx * b.vx + b.vz * b.vz); const n = v > rub * DT ? (v - rub * DT) / v : 0; b.vx *= n; b.vz *= n; }
  if (!still && q < 0.5 && v < 4 && q > 0.01) { const k = 7 * (1 - q / 0.5) * DT / q; b.vx += qx * k; b.vz += qz * k; }                                       // the edge of the cup helps a little
  b.x += b.vx * DT; b.z += b.vz * DT;
  for (const [x0, z0, x1, z1] of h.all) { const m = R + WALL; if ((b.x < x0 - m && b.x < x1 - m) || (b.x > x0 + m && b.x > x1 + m) || (b.z < z0 - m && b.z < z1 - m) || (b.z > z0 + m && b.z > z1 + m)) continue; bar(b, x0, z0, x1, z1, WALL, 0.72); }
  for (const [x, z, r] of h.posts) { const ax = b.x - x, az = b.z - z, d2 = ax * ax + az * az, need = R + r; if (d2 < need * need && d2 > 1e-12) { const d = Math.sqrt(d2); push(b, ax / d, az / d, d, need, 0.8, 0, 0); } }
  if (!still) for (let i = 0; i < h.moves.length; i++) {
    const m = h.moves[i]; if (m.k === 'cup') continue; const o = moverAt(m, t); if (m.k === 'mill') { if (o.on) bar(b, o.x - 0.14, m.z, o.x + 0.14, m.z, 0.1, 0.5, () => [o.v, 0]); continue; }
    if (m.k === 'spin') { bar(b, m.x - o.dx * m.l, m.z - o.dz * m.l, m.x + o.dx * m.l, m.z + o.dz * m.l, 0.13, 0.4, (x, z) => [m.w * (z - m.z), -m.w * (x - m.x)]); continue; }
    if (b.free <= 0) { const ax = b.x - o.x, az = b.z - m.z; if (ax * ax + az * az < 0.58 * 0.58) { b.carry = 1.25; b.by = i; b.hit = 2; return b; } }
  }
  if (!inside(h, b.x, b.z)) { b.x = ox; b.z = oz; b.vx *= -0.3; b.vz *= -0.3; }
  if (wet(h, b.x, b.z)) { b.how = 'out'; return b; } if (b.k * DT > LONGEST + 2) b.how = 'rest'; return b;
}
// a whole stroke: where the ball ends, and after how many ms
export function roll(h, x, z, a, p, ms) { const b = strike(x, z, a, p, ms); while (b.how === 'roll') step(h, b); return { x: b.how === 'out' ? x : b.x, z: b.how === 'out' ? z : b.z, how: b.how, ms: Math.round(b.k * DT * 1000) }; }
export const called = (n, par) => (n > MOST ? 'not in this time' : n === 1 ? 'hole in one' : n - par <= -2 ? 'eagle' : n - par === -1 ? 'birdie' : n === par ? 'par' : n - par === 1 ? 'bogey' : `${n - par} over par`);
