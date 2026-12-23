// Christmas Kitchen. Everybody cooks together: fetch, chop, bake or boil, put it on a plate and serve what the tickets ask for.
// What happens when somebody uses a square of the kitchen is in public/shared/kitchen.js, so that a phone can show it at once.
import { stations, MENU, dish, use } from '../../public/shared/kitchen.js';
import { active, note, int } from './util.js';
export const live = true, min = 2, max = 6, solo = true, options = { map: ['open', 'split'] };
export const LONG = 210000, READY = 6000;
const hurry = (n) => [30000, 22000, 16500, 13500, 11500, 10000][n - 1];                                              // how often a new ticket comes in

export function create(n, rng, now, opts = {}) {
  const map = n < 2 ? 'open' : opts.map === 'split' ? 'split' : 'open', per = hurry(n) / 1000, base = LONG / 1000 / per * 25;
  const s = { map, t0: now + READY, end: now + READY + LONG, hold: Array(n).fill(null), st: stations(map).map(() => null), orders: [], ids: 0, nextAt: now + READY, score: 0, combo: 0, served: 0, lost: 0, plates: Array(n).fill(0), out: Array(n).fill(false), over: false, n: 0, log: [], goals: [0.35, 0.85, 1.5].map(k => Math.round(base * k / 10) * 10) };
  order(s, rng, s.t0); clock(s); return s;
}
export const stars = (s) => s.goals.filter(g => s.score >= g).length;
const clock = (s) => { s.until = Math.min(s.end, ...s.orders.map(o => o.until), s.orders.length < 4 ? s.nextAt : Infinity); };
// tickets get longer as the evening goes on
function order(s, rng, now) {
  const k = (now - s.t0) / LONG, n = s.out.length, lv = k < 0.24 ? 0 : k < 0.6 ? (rng() < 0.8 ? 1 : 0) : rng() < 0.7 ? 2 : 1, list = MENU[lv], last = s.orders[s.orders.length - 1]; let parts = list[Math.floor(rng() * list.length)];
  if (last && dish(last.parts) === dish(parts)) parts = list[(list.indexOf(parts) + 1) % list.length];
  const time = (42 + parts.length * 16 + (n < 3 ? 16 : 0) + (s.map === 'split' ? 8 : 0)) * 1000; s.orders.push({ id: ++s.ids, parts, from: now, until: now + time }); s.nextAt = now + hurry(n) * (1.15 - k * 0.35);
}
export function tick(s, rng, now) {
  if (now >= s.end) { s.over = stars(s) ? active(s) : []; return; }
  const late = s.orders.filter(o => o.until <= now); if (late.length) { s.orders = s.orders.filter(o => o.until > now); s.lost += late.length; s.combo = 0; s.score = Math.max(0, s.score - 10 * late.length); note(s, 'late', -1, { x: late.length }); }
  if (s.orders.length < 4 && now >= s.nextAt) order(s, rng, now); if (!s.orders.length) order(s, rng, now); clock(s);
}
export function act(s, p, a, rng, now) {
  if (a.k !== 'use') return 'That does nothing here.'; if (now < s.t0 - 300) return 'Wait for the bell.';
  const e = use(s, p, int(a.i), now, (k, x) => note(s, k, p, x)); if (e) return e; if (!s.orders.length) s.nextAt = Math.min(s.nextAt, now + 1500); clock(s);
}
export function quit(s, p) { s.out[p] = true; s.hold[p] = null; note(s, 'quit', p); if (!active(s).length) s.over = []; }
export const nudge = () => {};
export const relay = (s, p, a) => (a[0] === 0 && a.length === 7) || (a[0] === 1 && a.length === 2);
// in the split kitchen the players with an even number work in the upper half (crates and boards), the others in the lower half. If a side has nobody left, the gate in the middle opens
export function view(s, p = null, now) { const v = { map: s.map, gate: s.map === 'split' && [0, 1].some(k => !s.out.some((o, i) => i % 2 === k && !o && !s.away?.[i])), t0: s.t0, end: s.end, until: s.until, hold: s.hold, st: s.st, orders: s.orders, score: s.score, combo: s.combo, goals: s.goals, stars: stars(s), served: s.served, lost: s.lost, plates: s.plates, out: s.out, over: s.over, n: s.n, log: s.log }; if (p !== null) v.me = p; return v; }
