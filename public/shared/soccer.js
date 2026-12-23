// Snow Soccer: the rink, how people glide and how the ball rolls. The server and every phone use this same code (only + - * / and square roots), so a kick is one short
// message and the whole way of the ball follows from it: friction, snowbanks, posts, and the two penguins in the goals, who move by the clock.
// Team 0 (red) guards the goal at +z, team 1 (blue) the goal at -z. A ball is either free (x, z, vx, vz at the time T) or somebody has it (own = player number).
export const RB = 0.24, R = 0.42, REACH = 0.9, FEET = 0.62, RUN = 5.6, CARRY = 5, DASH = 10.5, STEAL = 1.2, DT = 1 / 60, POST = 0.1, BACK = 350;
// the smaller team gets the big penguin; big = [red, blue]
export function rink(n, big = [0, 0]) { const [W, L, G, A] = n < 3 ? [5, 7.8, 1.3, 2.7] : n < 7 ? [6, 9.6, 1.5, 2.6] : [7.4, 12, 1.75, 2.7]; return { W, L, G, A, C: 2.4, big }; }
const abs = (v) => (v < 0 ? -v : v), len = (x, z) => Math.sqrt(x * x + z * z);
export function keeper(f, side, t) { let u = t * (f.big[side] ? 0.36 : 0.42) + side * 0.37; u -= Math.floor(u); const w = u < 0.5 ? u * 2 : 2 - u * 2, r = f.big[side] ? 0.8 : f.W < 5.5 ? 0.62 : 0.54, a = f.G - r * 0.55; return { x: (w * w * (3 - 2 * w) * 2 - 1) * a, z: (side ? -1 : 1) * (f.L - 0.8), r }; }
// keep something round inside the snowbanks (with round corners). Gives [x, z, nx, nz]: n points back into the rink when it touched
export function fence(f, x, z, r) {
  const sx = x < 0 ? -1 : 1, sz = z < 0 ? -1 : 1, cx = f.W - f.C, cz = f.L - f.C, ax = x * sx, az = z * sz; if (ax > cx && az > cz) { const dx = ax - cx, dz = az - cz, d = len(dx, dz), m = f.C - r; return d > m ? [sx * (cx + dx / d * m), sz * (cz + dz / d * m), -sx * dx / d, -sz * dz / d] : [x, z, 0, 0]; }
  if (ax > f.W - r) return [sx * (f.W - r), z, -sx, 0]; if (az > f.L - r) return [x, sz * (f.L - r), 0, -sz]; return [x, z, 0, 0];
}
export const inArea = (f, x, z, more = 0) => len(x, f.L - abs(z)) < f.A + more;
// somebody on skates: they speed up slowly and stop slowly. Nobody but the penguins may stand in the half circles in front of the goals
export function glide(f, o, ix, iz, max, dt, grip = 4.2) {
  const k = Math.min(1, dt * (ix || iz ? grip : grip * 0.42)); o.vx += (ix * max - o.vx) * k; o.vz += (iz * max - o.vz) * k; let x = o.x + o.vx * dt, z = o.z + o.vz * dt, nx, nz; const stop = () => { const v = o.vx * nx + o.vz * nz; if (v < 0) { o.vx -= v * nx * 1.3; o.vz -= v * nz * 1.3; } };
  const gz = z < 0 ? -f.L : f.L, dz = z - gz, d = len(x, dz), m = f.A + R; if (d < m && d > 0.001) { nx = x / d; nz = dz / d; x = nx * m; z = gz + nz * m; stop(); } [x, z, nx, nz] = fence(f, x, z, R); if (nx || nz) stop(); o.x = x; o.z = z;
}
export const ball = (b) => ({ x: b.x, z: b.z, vx: b.vx, vz: b.vz, k: 0, T: b.T, how: '', side: -1, hit: 0, saved: -1 });
// one sixtieth of a second. how = 'goal' or 'rest' when it is over; hit = how hard it touched something, saved = the penguin that stopped it
export function step(f, o) {
  if (o.how) return o; o.k++; o.hit = 0; o.saved = -1; let v = len(o.vx, o.vz); const slow = v - (0.8 + v * 0.34) * DT; if (slow > 0 && v > 0) { o.vx *= slow / v; o.vz *= slow / v; v = slow; } else { o.vx = o.vz = 0; v = 0; }
  o.x += o.vx * DT; o.z += o.vz * DT; const back = (nx, nz, keep) => { const q = o.vx * nx + o.vz * nz; if (q < 0) { o.vx -= q * nx * (1 + keep); o.vz -= q * nz * (1 + keep); o.hit = Math.max(o.hit, -q); } }, sz = o.z < 0 ? -1 : 1;
  if (abs(o.x) < f.G && o.z * sz > f.L - RB) { if (o.z * sz > f.L + RB) { o.how = 'goal'; o.side = sz > 0 ? 1 : 0; return o; } } else { const [x, z, nx, nz] = fence(f, o.x, o.z, RB); if (nx || nz) { o.x = x; o.z = z; back(nx, nz, 0.74); } }
  for (const s of [-1, 1]) { const dx = o.x - s * f.G, dz = o.z - sz * f.L, d = len(dx, dz); if (d < RB + POST && d > 0.0001) { o.x = s * f.G + dx / d * (RB + POST); o.z = sz * f.L + dz / d * (RB + POST); back(dx / d, dz / d, 0.7); } }
  const side = sz > 0 ? 0 : 1, t = o.T / 1000 + o.k * DT, p = keeper(f, side, t), dx = o.x - p.x, dz = o.z - p.z, d = len(dx, dz); if (d < p.r + RB) { const nx = d > 0.001 ? dx / d : 0, nz = d > 0.001 ? dz / d : -sz; o.x = p.x + nx * (p.r + RB); o.z = p.z + nz * (p.r + RB); if (v > 1.5) o.saved = side; back(nx, nz, 0.45); if (o.vz * sz > -4) o.vz = -sz * 4; }
  if (v < 0.4) { if (inArea(f, o.x, o.z, -0.3)) { o.vz = -sz * f.L * 0.75; o.vx = o.x < 0 ? -3.5 : 3.5; o.saved = side; } else o.how = 'rest'; } if (o.k > 1500 && !o.how) o.how = 'rest'; return o;
}
export function after(f, b, ms) { const o = ball(b), n = Math.floor(ms / 1000 / DT); while (o.k < n && !o.how) step(f, o); return o; }
// all the way to the end: when is it a goal, and in whose favour?
export function whole(f, b) { const o = ball(b); while (!o.how) step(f, o); return { ...b, how: o.how, side: o.side, end: Math.round(o.k * DT * 1000) }; }
// where the ball lies in front of somebody's feet, and how fast a kick of the power p (0 … 100) is
export function feet(f, x, z, dx, dz) { const q = fence(f, x + dx * FEET, z + dz * FEET, RB); return [q[0], q[1]]; }
export const speed = (p) => 6.5 + p * 0.115;
// the places for the kick-off: j = number in the team, n = size of the team
export function spot(f, side, j, n) { const s = side ? -1 : 1, row = n > 3 && j > 2 ? 1 : 0, w = n > 3 ? (row ? n - 3 : 3) : n, c = row ? j - 3 : j; return [(c - (w - 1) / 2) * Math.min(3.4, f.W * 0.62) * s, s * (row ? f.L * 0.58 : f.L * 0.32)]; }
