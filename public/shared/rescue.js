// Snowman Rescue: the garden from one seed, and how the snowman grows and melts. The server and every phone use the same sums.
// Times are in seconds since the start. The snowman stands in the middle (0, 0); the deep snow is outside, beyond the sledge tracks and at the sides.
import { dice } from './dice.js';
export const HX = 8.6, HZ = 12.2, TRACK = 6.9, HOME = 2.7, LONG = 210, SIT = 7, RUN = 9.5, WARN = 2.2, BLOW = 3, MAXHATS = 8;
export const GOALS = [2.4, 3.5, 4.6], STEP = [0.1, 0.19, 0.26], WANT = [{ coal: 2, carrot: 1 }, { stick: 2 }, { scarf: 1, hat: 1 }], GIANT = 2.6;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
let last = null;
export function yard(seed) {
  if (last?.seed === seed) return last; const r = dice(seed), trees = [], ice = [], spots = [], off = (x, z, m) => [...trees, ...ice, ...spots].every(o => Math.hypot(o.x - x, o.z - z) > m + (o.r || 0)), side = () => (r() < 0.5 ? -1 : 1);
  for (let k = 0, n = 0; k < 8 && n < 400; n++) { const end = k < 6, x = end ? (r() * 2 - 1) * 7.4 : side() * (6.6 + r() * 1.2), z = end ? (k % 2 ? 1 : -1) * (8.9 + r() * 2.4) : (r() * 2 - 1) * 4.2; if (!off(x, z, 1.9)) continue; trees.push({ x, z, r: 0.5, h: 3 }); k++; }
  for (let k = 0, n = 0; k < 5 && n < 400; n++) { const end = k < 2, x = end ? (r() * 2 - 1) * 5.4 : (k % 2 ? 1 : -1) * (4.6 + r() * 2), z = end ? (k ? 1 : -1) * (9.4 + r() * 1.4) : (r() * 2 - 1) * 4.6, q = 1.05 + r() * 0.5; if (!off(x, z, q + 0.75)) continue; ice.push({ x, z, r: q }); k++; }
  for (let k = 0, n = 0; k < 16 && n < 900; n++) { const end = k < 11, x = end ? (r() * 2 - 1) * 7.4 : (k % 2 ? 1 : -1) * (5.9 + r() * 1.7), z = end ? (k % 2 ? 1 : -1) * (8.6 + r() * 2.7) : (r() * 2 - 1) * 5; if (!off(x, z, 0.95)) continue; spots.push({ x, z }); k++; }
  const sleds = [], suns = [52, 112, 168].map(t => ({ t: t + r() * 8, d: 14 })), ravens = [78, 104, 134, 160, 186].map(t => t + r() * 8), gusts = [30, 66, 98, 128, 156, 190].map(t => ({ t: t + r() * 9, a: Math.floor(r() * 8) * Math.PI / 4 }));
  for (let t = 9, k = 0; t < LONG; k++) { sleds.push({ t, z: (k < 2 ? k % 2 : r() < 0.5) ? TRACK : -TRACK, dir: side() }); t += t > 120 ? 3.6 + r() * 2.8 : 5 + r() * 3.4; }
  return (last = { seed, trees, ice, spots, sleds, suns, ravens, gusts });
}
// how much a metre of rolling adds: nothing on the trodden snow around the snowman, most at the far ends
export const deep = (x, z) => (Math.abs(z) > TRACK + 0.9 ? 0.105 : Math.abs(x) > 5.1 && Math.abs(z) < TRACK - 0.9 ? 0.07 : 0);
export const speed = (hold, s, helpers = 0) => (!hold ? 5.2 : hold === 'ball' ? 4.7 - 1.7 * s : hold === 'giant' ? (helpers ? 3.5 + Math.min(2, helpers - 1) * 0.4 : 1.35) : 4.9);
export const units = (kind, s) => (kind === 'giant' ? GIANT : s * s), radius = (kind, s) => (kind === 'giant' ? 1.05 : 0.2 + 0.46 * s);
export const need = (n) => [20, 54, 84, 116, 142, 168, 192, 216][clamp(n, 1, 8) - 1];                     // how much snow makes a really big one, for so many people
export const icy = (Y, x, z) => Y.ice.some(o => Math.hypot(o.x - x, (o.z - z) * 1.25) < o.r);
// a place where somebody can stand and that everybody can reach: inside the fence, not in a tree, not on a track, not under the snowman
export function free(Y, x, z) {
  x = clamp(x, -HX + 0.7, HX - 0.7); z = clamp(z, -HZ + 0.7, HZ - 0.7); for (let k = 0; k < 3; k++) { for (const o of [...Y.trees, { x: 0, z: 0, r: HOME + 0.3 }]) { const d = Math.hypot(x - o.x, z - o.z), m = o.r + 0.65; if (d < m) { const a = d > 0.01 ? Math.atan2(x - o.x, z - o.z) : 1; x = o.x + Math.sin(a) * m; z = o.z + Math.cos(a) * m; } } if (Math.abs(Math.abs(z) - TRACK) < 1.15) z = Math.sign(z) * (TRACK + (Math.abs(z) > TRACK ? 1.2 : -1.2)); x = clamp(x, -HX + 0.7, HX - 0.7); z = clamp(z, -HZ + 0.7, HZ - 0.7); }
  return [Math.round(x * 100) / 100, Math.round(z * 100) / 100];
}
export const sledX = (e, t) => e.dir * (RUN * (t - e.t) - 14);                                          // where the sledge is on its track, −14 to 14
export const sledOn = (e, t) => t > e.t && t < e.t + 28 / RUN;
export const steps = (v) => STEP.filter(q => v >= q - 1e-9).length;
export const whole = (got) => WANT.every(w => Object.entries(w).every(([k, n]) => got[k] >= n));
// what is left of the snow at the time "to". A finished ball never melts away, a parasol stops the sun, and a complete snowman melts half as fast
export function snowAt(s, to) {
  const from = Math.max(0, s.vt), end = Math.max(from, Math.min(to, LONG)); let cost = (end - from) * 0.00045;
  for (const q of yard(s.seed).suns) { const a = Math.max(from, q.t, s.shade || 0), b = Math.min(end, q.t + q.d); if (b > a) cost += (b - a) * 0.0045; }
  return Math.max(Math.min(s.v, [0, ...STEP][steps(s.v)]), s.v - cost * (whole(s.got) ? 0.5 : 1));
}
// the three balls and the height in metres
export function shape(v, got) {
  const [A, B, C] = STEP, k = v >= C ? Math.sqrt(v / C) : 1, part = (a, b) => (v >= b ? 1 : v <= a ? 0 : Math.cbrt((v - a) / (b - a))), r = [0.524 * k * Math.max(0.3, part(0, A)), 0.388 * k * part(A, B), 0.283 * k * part(B, C)], y = [r[0] * 0.86]; let top = y[0] + r[0];
  y.push(y[0] + (r[0] + r[1]) * 0.8); if (r[1]) top = Math.max(top, y[1] + r[1]); y.push(y[1] + (r[1] + r[2]) * 0.8); if (r[2]) top = Math.max(top, y[2] + r[2]);
  if (whole(got)) { const q = (top + 0.25) / top; for (let i = 0; i < 3; i++) { r[i] *= q; y[i] *= q; } top += 0.25; } const head = top; if (got.hat) top += r[2] * 0.75 + (got.hat - 1) * 0.1; return { r, y, head, h: v > 0 ? top : 0 };
}
