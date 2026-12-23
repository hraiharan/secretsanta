// Snowman Rescue. Everybody together: roll snow, find coal, sticks and clothes, and bring it all to the middle before the sun takes it away.
// Phones move their own player and say what they picked up or lost. The server checks that it is possible, first come first served, and keeps the snowman.
import { active, note, int, seedOf } from './util.js';
import { yard, free, deep, units, need, steps, whole, snowAt, shape, GOALS, WANT, LONG, SIT, HOME, MAXHATS } from '../../public/shared/rescue.js';
export const live = true, min = 2, max = 8, solo = true, READY = 6000;
const START = 0.3, GROW = 0.62, sec = (s, now) => (now - s.t0) / 1000, count = (s, k) => s.things.filter(o => o[1] === k).length + s.hold.filter(h => h?.[0] === k).length;

export function create(n, rng, now) {
  const s = { seed: seedOf(rng), t0: now + READY, end: now + READY + LONG * 1000, until: 0, v: 0, vt: 0, st: 0, got: { coal: 0, carrot: 0, stick: 0, scarf: 0, hat: 0 }, things: [], ids: 0, hold: Array(n).fill(null), since: Array(n).fill(0), at: Array(n).fill(null), raven: null, ri: 0, si: 0, shade: 0, hatAt: 0, bigAt: 26, best: 0, top: null, given: Array(n).fill(0), out: Array(n).fill(false), over: false, n: 0, log: [] };
  clock(s); return s;
}
export const stars = (s) => GOALS.filter(g => s.best >= g - 1e-9).length;
// the next moment at which something happens by itself
function clock(s) {
  const Y = yard(s.seed), n = [LONG]; n.push(s.raven ? s.raven.t + SIT : Y.ravens[s.ri] ?? LONG, s.bigAt, Y.suns[s.si] ? Y.suns[s.si].t - 9 : LONG); if (whole(s.got)) n.push(s.hatAt); s.until = s.t0 + Math.round(Math.min(...n) * 1000);
}
function put(s, k, x, z, size = 0) { s.things.push([++s.ids, k, x, z, Math.round(size * 100) / 100]); const balls = s.things.filter(o => o[1] === 'ball'); if (balls.length > 6) s.things.splice(s.things.indexOf(balls[0]), 1); }
function spawn(s, k, rng) {      // on a free spot, for big things and small ones alike
  const all = yard(s.seed).spots, open = all.filter(q => s.things.every(o => Math.hypot(o[2] - q.x, o[3] - q.z) > 0.9)), q = (open.length ? open : all)[Math.floor(rng() * (open.length || all.length))], [x, z] = free(yard(s.seed), q.x, q.z); put(s, k, x, z);
}
// everything that the snowman still needs is somewhere in the garden: on the ground or in somebody's hands
function supply(s, rng) {
  if (s.st < 3) return; let open = s.out.length > 4 ? 2 : 1; for (const w of WANT) { const miss = Object.entries(w).filter(([k, n]) => s.got[k] < n); if (!miss.length) continue; if (!open--) break; for (const [k, n] of miss) for (let c = count(s, k); c < n - s.got[k]; c++) spawn(s, k, rng); }
}
function settle(s, t) { s.v = snowAt(s, t); s.vt = Math.max(0, t); }
function measure(s, p) { const h = Math.floor(shape(s.v, s.got).h * 100 + 1e-6) / 100, had = stars(s); if (h > s.best) { s.best = h; s.top = { v: s.v, got: { ...s.got } }; if (stars(s) > had) note(s, 'star', p, { x: stars(s) }); } }
function lay(s, p, size, broken) {
  const h = s.hold[p]; if (!h) return; s.hold[p] = null; if (h[0] === 'ball' && broken) return; const q = s.at[p] || [0, 5], [x, z] = free(yard(s.seed), q[0] + (broken ? (p % 2 ? 1 : -1) * 1.1 : 0), q[1]); put(s, h[0], x, z, h[0] === 'ball' ? size : 0);
}
const sized = (s, p, a, now) => Math.min(1, Math.max(h0(s.hold[p]), Math.min(int(a) / 100, h0(s.hold[p]) + (now - s.since[p]) / 1000 * GROW))), h0 = (h) => h?.[1] || 0;
const near = (s, p, x, z, d) => !s.at[p] || Math.hypot(s.at[p][0] - x, s.at[p][1] - z) < d;

export function act(s, p, a, rng, now) {
  const t = sec(s, now), h = s.hold[p]; if (t < -0.3) return 'Wait for the start.';
  if (a.k === 'roll') { if (h) return 'Your hands are full.'; if (s.at[p] && !deep(...s.at[p]) && !deep(s.at[p][0] * 1.12, s.at[p][1] * 1.08)) return 'You need deep snow for that.'; s.hold[p] = ['ball', START]; s.since[p] = now; return; }
  if (a.k === 'take') { const i = s.things.findIndex(o => o[0] === int(a.i)), o = s.things[i]; if (h) return 'Your hands are full.'; if (!o) return 'Somebody was faster.'; if (!near(s, p, o[2], o[3], 3.4)) return 'That is too far away.'; s.things.splice(i, 1); s.hold[p] = [o[1], o[4]]; s.since[p] = now; return; }
  if (a.k === 'drop' || a.k === 'lose') { if (!h) return 'You are not carrying anything.'; lay(s, p, sized(s, p, a.s, now), a.k === 'lose'); return; }
  if (a.k === 'shoo') { if (!s.raven || t < s.raven.t + 0.8 || !near(s, p, 0, 0, HOME + 2.6)) return 'There is no raven here.'; s.raven = null; note(s, 'shoo', p); clock(s); return; }
  if (a.k !== 'give') return 'That does nothing here.'; if (!h) return 'You are not carrying anything.'; if (!near(s, p, 0, 0, HOME + 2.2)) return 'Bring it to the middle.';
  settle(s, t); const k = h[0], was = whole(s.got), before = shape(s.v, s.got).h; s.hold[p] = null; s.given[p]++;
  if (k === 'ball' || k === 'giant') { s.v += units(k, sized(s, p, a.s, now)) / need(active(s).length); const st = steps(s.v); if (st > s.st) { s.st = st; note(s, 'step', p, { x: st }); } }
  else if (k === 'shade') { const sun = yard(s.seed).suns.find(q => q.t + q.d > t); s.shade = sun ? sun.t + sun.d : LONG; note(s, 'shade', p); }
  else { s.got[k]++; if (!was && whole(s.got)) { s.hatAt = t + 6; note(s, 'whole', p); } }
  note(s, 'give', p, { t: k, x: Math.round((shape(s.v, s.got).h - before) * 100) }); measure(s, p); supply(s, rng); clock(s);
}
export function tick(s, rng, now) {
  const t = sec(s, now) + 0.002, Y = yard(s.seed); if (t >= LONG) { s.over = stars(s) ? active(s) : []; return; }
  if (s.raven && t >= s.raven.t + SIT) { const k = s.raven.what; s.raven = null; if (s.got[k] > 0) { settle(s, t); s.got[k]--; spawn(s, k, rng); note(s, 'stole', -1, { t: k, i: s.ids }); } }
  if (!s.raven && t >= (Y.ravens[s.ri] ?? 999)) { const can = ['hat', 'carrot', 'scarf', 'stick', 'coal'].filter(k => s.got[k] > 0); if (can.length) { s.raven = { t: Y.ravens[s.ri], what: can[Math.floor(rng() * Math.min(3, can.length))] }; note(s, 'raven', -1); } s.ri++; }
  if (t >= s.bigAt) { if (count(s, 'giant') < (s.out.length > 4 ? 2 : 1)) { spawn(s, 'giant', rng); note(s, 'giant', -1); } s.bigAt = t + (s.out.length > 4 ? 22 : 34); }
  if (Y.suns[s.si] && t >= Y.suns[s.si].t - 9) { if (!count(s, 'shade')) spawn(s, 'shade', rng); note(s, 'sun', -1); s.si++; }
  if (whole(s.got) && t >= s.hatAt) { if (s.got.hat + count(s, 'hat') < MAXHATS && count(s, 'hat') < 2) spawn(s, 'hat', rng); s.hatAt = t + 15; }
  supply(s, rng); clock(s);
}
export function nudge(s) { s.hold.forEach((h, p) => { if (h && s.away?.[p]) lay(s, p, h0(h)); }); }
export function quit(s, p, rng, now) { s.out[p] = true; lay(s, p, h0(s.hold[p])); note(s, 'quit', p); if (!active(s).length) s.over = []; }
export function relay(s, p, a) { if (a[0] !== 0 || a.length !== 7) return false; s.at[p] = [a[2] / 100, a[4] / 100]; return true; }
export function view(s, p = null) { const v = { seed: s.seed, t0: s.t0, end: s.end, until: s.until, v: Math.round(s.v * 1e5) / 1e5, vt: s.vt, st: s.st, got: s.got, things: s.things, hold: s.hold, raven: s.raven, shade: s.shade, best: s.best, stars: stars(s), given: s.given, out: s.out, over: s.over, n: s.n, log: s.log }; if (s.over) v.top = s.top; if (p !== null) v.me = p; return v; }
