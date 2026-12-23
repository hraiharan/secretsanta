// Snow Golf: four short holes, everybody plays at the same time. A phone sends only the direction, the power and the moment of a stroke. The server rolls the ball with the
// same code as the phones (public/shared/golf.js), so it knows where the ball ends before it gets there, and nobody can say that their ball is in when it is not.
// Seven strokes and one minute for each hole. One stroke is worth 7 points, two are worth 6, and so on; a ball that is not in gives nothing. Water costs one stroke more.
import { active, here, note, int, seedOf, best } from './util.js';
import { course, hole, roll, called, MOST } from '../../public/shared/golf.js';
export const live = true, min = 2, max = 8, solo = true, HOLES = 4, READY = 5500, LONG = 60000, SHOW = 8000;

export function create(n, rng, now) { const seed = seedOf(rng), s = { seed, holes: course(seed, HOLES), hole: -1, score: Array(n).fill(0), card: Array.from({ length: n }, () => []), out: Array(n).fill(false), away: Array(n).fill(false), over: false, n: 0, log: [] }; begin(s, now, 1500); return s; }
function begin(s, now, more = 0) { s.hole++; const h = hole(s.holes[s.hole]); s.phase = 'play'; s.t0 = now + READY + more; s.until = s.t0 + LONG; s.pos = s.out.map(() => [...h.tee]); s.strokes = s.out.map(() => 0); s.home = s.out.map(() => false); s.shot = s.out.map(() => null); }
const ended = (s, p) => s.home[p] || s.strokes[p] >= MOST, free = (s, p) => (s.shot[p] ? s.shot[p].t + s.shot[p].ms : 0);
// everybody has finished: wait until the last ball has stopped, then the scores
function check(s, now) { if (s.phase !== 'play') return; const w = here(s); if (w.length && w.every(p => ended(s, p))) s.until = Math.min(s.until, Math.max(now + 300, s.t0 + Math.max(...w.map(p => free(s, p))) + 1600)); }
export function act(s, p, a, rng, now) {
  if (a.k !== 'hit') return 'That does nothing here.'; if (s.phase !== 'play' || now < s.t0 - 400) return 'Wait for the start.'; if (ended(s, p)) return 'You are done with this hole.'; if (now > s.t0 + LONG + 800) return 'The time is up.';
  const dir = int(a.a), pow = int(a.p), h = hole(s.holes[s.hole]), clock = Math.round(now - s.t0); if (dir < 0 || dir >= 3600 || pow < 0 || pow > 100) return 'Drag back from the ball, then let go.'; if (int(a.i) !== s.strokes[p] + 1) return 'That stroke has been counted already.';
  let t = int(a.t); if (t < clock - 2500 || t > clock + 400) t = clock; t = Math.max(0, t); if (t < free(s, p) - 60) return 'Wait until your ball has stopped.'; const [x, z] = s.pos[p], r = roll(h, x, z, dir, pow, t);
  s.strokes[p]++; if (r.how === 'out') s.strokes[p] = Math.min(MOST, s.strokes[p] + 1); if (r.how === 'in') s.home[p] = true; s.pos[p] = [r.x, r.z]; s.shot[p] = { i: s.strokes[p], x, z, a: dir, p: pow, t, ms: r.ms, how: r.how }; note(s, r.how, p, { x: s.strokes[p] }); s.until = Math.max(s.until, s.t0 + t + r.ms + 900); check(s, now);
}
export function nudge(s, rng, now) { check(s, now); }
export function tick(s, rng, now) {
  if (s.phase === 'play') { s.out.forEach((o, p) => { const n = s.home[p] ? s.strokes[p] : MOST + 1; s.card[p].push(n); if (!o) s.score[p] += MOST + 1 - n; }); s.phase = 'show'; s.until = now + SHOW; return; }
  if (s.hole + 1 >= s.holes.length) { s.over = best(s, s.score); return; } begin(s, now);
}
export function quit(s, p, rng, now) { s.out[p] = true; note(s, 'quit', p); const left = active(s); if (!left.length || (left.length < 2 && s.out.length > 1)) { s.over = left; return; } check(s, now); }
export function view(s, p = null) { const v = { phase: s.phase, holes: s.holes, hole: s.hole, t0: s.t0, until: s.until, pos: s.pos, strokes: s.strokes, home: s.home, shot: s.shot, card: s.card, score: s.score, out: s.out, over: s.over, n: s.n, log: s.log }; if (p !== null) v.me = p; return v; }
export { called };
