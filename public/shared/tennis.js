// Table Tennis: how a ball flies. The server and every phone use this same code (only + - * / and square roots). Nobody sends positions of the ball: a hit is
// one short message (when, which way, how hard, how much spin), and the whole flight up to the next hit follows from it.
// The table lies along z: side 0 stands at +z, side 1 at -z. x and z are the middle of the ball, y is its height above the ice. A flight is a list of legs:
// [start in seconds, x, y, z, vx, vy, vz, sideways pull, gravity]. ti = the best moment to hit it back (ms), land = when it touches the table, end = when it is over.
export const W = 2.2, L = 4, TOP = 0.85, NET = 0.42, RB = 0.13, PLANE = 4.5, EARLY = 320, LATE = 170, REACH = 0.75, RUN = 6, FAR = 3, G = 12;
const ON = TOP + RB, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), r3 = (v) => Math.round(v * 1000) / 1000;

export function at(f, ms) { const t = ms / 1000; let l = f.legs[0]; for (const q of f.legs) if (q[0] <= t) l = q; const d = t - l[0]; return [l[1] + l[4] * d + l[7] * d * d / 2, l[2] + l[5] * d - l[8] * d * d / 2, l[3] + l[6] * d]; }
export const legOf = (f, ms) => { let k = 0; f.legs.forEach((q, i) => { if (q[0] * 1000 <= ms) k = i; }); return k; };
// how early (-1) or late (+1) a swing at this moment is; 0 is perfect
export const timing = (f, u) => (u < f.ti ? (u - f.ti) / EARLY : (u - f.ti) / LATE);
// an early swing still waits for the ball: this is when the bat really touches it
export const contact = (f, u) => Math.round(clamp(u, Math.max(f.ti - 110, f.land + 30), f.ti + LATE));

// by = the side that hits, from = where the ball is, a = aim (-100 left … 100 right, seen by the one who hits), p = power (0 … 100), s = spin (-100 … 100), err = timing, n = how many hits before this one
function shoot(by, from, { a, p, s, err = 0, n = 0, first = null }) {
  const m = by ? -1 : 1, x0 = from[0] * m, y0 = from[1], z0 = from[2] * m, t0 = first ? first[0] : 0, spin = s / 100, high = clamp((y0 - ON - 0.55) / 0.7, 0, 1), pw = p / 100, late = err > 0, bad = err < 0 ? -err : err;
  // a hard swing at the wrong moment goes wrong; a calm one never does. A high ball forgives more.
  const wild = first ? 0 : bad * (0.55 + 0.45 * pw) + clamp(pw - 0.5, 0, 1) * 1.15 + Math.min(n, 12) * 0.008 - high * 0.22, how = wild <= 1 || p < 45 ? 'in' : late ? 'net' : 'out';
  const pace = 1 - Math.min(0.5, 0.05 * n), g = G + 11 * pw * pw, tx = clamp(x0 * 0.55 + a * 0.027, -1.95, 1.95), tz = how === 'out' ? -(L + 1) : -(2.3 + 1.2 * pw), ax = spin * 3.4;
  let T = (1 - 0.44 * pw) * pace * (1 - high * 0.08) * (bad < 0.22 ? 0.96 : 1); if (T < 0.38) T = 0.38; if (first) T = 0.86 - 0.2 * pw;
  const legs = first ? [first[1]] : [], put = (...l) => legs.push(l), done = (land, ti, end) => ({ by, n, how, land: Math.round(land * 1000), ti: Math.round(ti * 1000), end: Math.round(end * 1000), legs: legs.map(l => [l[0], l[1] * m, l[2], l[3] * m, l[4] * m, l[5], l[6] * m, l[7] * m, l[8]].map(r3)) });
  if (how === 'net') { const t = T * 0.6, y = TOP + 0.24, vx = (tx - x0) * 0.5 / t, vy = (y - y0) / t + g * t / 2; put(t0, x0, y0, z0, vx, vy, (0.12 - z0) / t, 0, g); const x = x0 + vx * t, d = Math.sqrt(2 * (y - ON + 0.02) / G); put(t0 + t, x, y, 0.12, vx * 0.12, 0, 0.35, 0, G); put(t0 + t + d, x + vx * 0.12 * d, ON, 0.12 + 0.35 * d, vx * 0.1, 0.9, 0.5, 0, G); return done(t0 + t + d, t0 + t + d, t0 + t + d + 0.15); }
  let vz, vy; for (let k = 0; k < 90; k++) { vz = (tz - z0) / T; vy = (ON - y0) / T + g * T / 2; const q = -z0 / vz; if (y0 + vy * q - g * q * q / 2 >= TOP + NET + RB + 0.03) break; T += 0.015; }
  const vx = (tx - x0) / T - ax * T / 2; put(t0, x0, y0, z0, vx, vy, vz, ax, g); const land = t0 + T; if (how === 'out') return done(land, land, land + 0.25);
  // the bounce: a little slower, always high enough to be hit, and spin makes it jump to the side
  const uy = Math.max(2.9, (g * T - vy) * 0.8), uz = vz * 0.86, q = (PLANE + tz) / -uz; let ux = (vx + ax * T) * 0.9 + spin * 1.3; ux = clamp(tx + ux * q, -FAR + 0.1, FAR - 0.1); ux = (ux - tx) / q; put(land, tx, ON, tz, ux, uy, uz, 0, G);
  const fall = (uy + Math.sqrt(uy * uy + 2 * G * (ON - RB))) / G; put(land + fall, tx + ux * fall, RB, tz + uz * fall, ux * 0.6, 2.2, uz * 0.6, 0, G); return done(land, land + q, land + fall + 0.3);
}
// a serve: once on the own half, then over the net. Always good, never very fast.
export function serve(by, { a, p, s }) { const m = by ? -1 : 1, x = 0.35, y = ON + 0.42, z = PLANE, t = 0.27, x1 = x * 0.8, z1 = 2.4; return shoot(by, [x1 * m, ON, z1 * m], { a, p: Math.min(p, 80), s, first: [t, [0, x, y, z, (x1 - x) / t, (ON - y) / t + G * t / 2, (z1 - z) / t, 0, G]] }); }
export const hand = (by) => { const m = by ? -1 : 1; return [0.35 * m, ON + 0.42, PLANE * m]; };
// hitting the flight f back, with a swing at the moment u (ms after the flight began)
export function answer(f, { u, a, p, s }) { return shoot(1 - f.by, at(f, contact(f, u)), { a, p, s, err: timing(f, u), n: f.n + 1 }); }
