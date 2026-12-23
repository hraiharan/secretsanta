// Wacky Race: a whole track from one seed. Places are given as s (how far along) and u (how far left or right of the middle).
// The track winds and goes downhill: bend(T, s) and hill(T, s) say where its middle is. Everything that moves only depends on the time t
// in seconds since the start, so it is in the same place on every phone.
import { dice, mix } from './dice.js';
export const HALF = 3.4;                                                             // half the width of the road
const KINDS = ['hurdles', 'arches', 'balls', 'hammers', 'spinner', 'floes', 'beam', 'doors', 'ice', 'duck'];

export function track(seed, round = 1) {
  const r = dice(seed), n = 6 + round, bag = mix([...KINDS], r), parts = [], boosts = [], w = [2.2 + r() * 1.6, 0.045 + r() * 0.02, r() * 6, 1.2 + r(), 0.11 + r() * 0.03, r() * 6]; let s = 16;
  while (parts.length < n) {
    const k = bag[parts.length % bag.length], fast = 0.85 + round * 0.13, a = s, p = { k, a };
    if (k === 'hurdles') { p.rows = Array.from({ length: 2 + (round > 1) }, (_, i) => a + 2 + i * 5.4); p.b = p.rows[p.rows.length - 1] + 2; }
    if (k === 'arches') { p.rows = Array.from({ length: 2 }, (_, i) => a + 2 + i * 6.4); p.b = p.rows[p.rows.length - 1] + 2.4; }
    if (k === 'duck') { p.rows = [a + 2, a + 12.4]; p.low = [a + 7.2]; p.b = a + 14.6; }
    if (k === 'balls') { p.b = a + 22; p.v = 5.2 * fast; p.list = Array.from({ length: 3 + round }, (_, i) => ({ u: (i % 3 - 1) * 2.15 + (r() - 0.5) * 0.5, at: (i + r() * 0.5) / (3 + round) })); }
    if (k === 'hammers') { p.list = Array.from({ length: 3 }, (_, i) => ({ s: a + 2.4 + i * 4.6, w: (1.45 + r() * 0.35) * fast, f: r() * 6.3 })); p.b = a + 14; }
    if (k === 'spinner') { p.c = a + 4.6; p.w = (r() < 0.5 ? -1 : 1) * (1.35 + r() * 0.3) * fast; p.f = r() * 6; p.b = a + 9.4; }
    if (k === 'floes') { p.list = []; for (let i = 0; i < 4 + (round > 2); i++) { const two = i % 2 === 0, m = !two && round > 1 ? 1.5 : 0; if (two) for (const e of [-1, 1]) p.list.push({ u: e * (1.75 + r() * 0.3), s: a + 1.9 + i * 3.15, m: 0 }); else p.list.push({ u: (r() - 0.5) * 1.6, s: a + 1.9 + i * 3.15, m, w: 0.9 * fast, f: r() * 6 }); } p.b = p.list[p.list.length - 1].s + 1.9; }
    if (k === 'beam') { p.b = a + 16; p.side = r() < 0.5 ? -1 : 1; p.rows = [a + 4, a + 8.6, a + 13]; }                                 // a narrow plank straight across, or the wide side with hurdles
    if (k === 'doors') { p.walls = [a + 2, a + 8.4].map((q, i) => { const real = [mix([0, 1, 2, 3], r)[0]]; if (round < 3 && i === 0) real.push((real[0] + 2) % 4); return { s: q, real }; }); p.b = a + 10.6; }
    if (k === 'ice') { p.b = a + 17; p.list = Array.from({ length: 5 + round }, (_, i) => ({ s: a + 3 + i * (12.5 / (4 + round)), u: (r() - 0.5) * 5 })); }
    parts.push(p); s = p.b + 5.5 + r() * 2; if (r() < 0.6) boosts.push({ s: p.b + 2.4, u: (r() - 0.5) * 4 });
  }
  return { seed, round, parts, boosts, w, len: s + 5 };
}
export const bend = (T, s) => { const k = Math.min(1, Math.max(0, s / 14)); return k * (T.w[0] * Math.sin(s * T.w[1] + T.w[2]) + T.w[3] * Math.sin(s * T.w[4] + T.w[5]) - T.w[0] * Math.sin(T.w[2]) - T.w[3] * Math.sin(T.w[5])); };
export const hill = (T, s) => (T.len - Math.min(s, T.len + 4)) * 0.055 + Math.sin(s * 0.1) * 0.22;
export const partAt = (T, s) => T.parts.find(p => s >= p.a && s <= p.b) || null;
export const floeAt = (f, t) => f.u + (f.m ? Math.sin(t * f.w + f.f) * f.m : 0);
// how high the ground is at a place, or null when there is nothing to stand on
export function groundAt(T, u, s, t) {
  if (s < -8 || s > T.len + 14 || Math.abs(u) > HALF + 0.2) return null; const p = partAt(T, s), h = hill(T, s);
  if (p?.k === 'floes') { for (const f of p.list) if (Math.abs(s - f.s) < 1.28 && Math.abs(u - floeAt(f, t)) < 1.28) return hill(T, f.s); return null; }
  if (p?.k === 'beam') { const v = u * p.side; return v > 1.55 && v < 2.55 ? h : v < 0.5 ? h : null; }
  return h;
}
export const ballAt = (p, b, t) => { const L = p.b - p.a + 6; return p.b + 3 - ((t * p.v + b.at * L) % L); };                       // rolling snowballs come towards you
export const hammerAt = (h, t) => Math.sin(t * h.w + h.f) * 3.1;
export const spinAt = (p, t) => p.f + t * p.w;
export const doorU = (i) => (i - 1.5) * 1.7;
