// Table Tennis: two people play best of three sets to 7; three to eight play a knockout with sets to 5, all matches of a round at the same time.
// A hit is one message: { k: 'hit', i: number of the hit, u: when (ms after the ball came off the other bat), a: aim, p: power, s: spin }. The server works out the flight with the
// same code as the phones and says when it begins (T = the moment the message came in), so a slow line makes the ball wait at the far end for a moment, but never takes time away
// from the one who has to answer. No answer in time: the point goes to the one who hit. So being silent always loses, and a message can only win what a real hit could win.
import { shuffle, active, note, int } from './util.js';
import { at, serve, answer, contact, EARLY, LATE, REACH, RUN } from '../../public/shared/tennis.js';
export const live = true, min = 2, max = 8, GRACE = 900, SERVE = 7000, LAZY = 2200, PAUSE = 1900, REST = 7000, LOST = 8000;

const fresh = (a, b, first, from) => ({ ab: [a, b], pts: [0, 0], sets: [0, 0], games: [], first, serve: first, st: 'serve', from, until: from + SERVE, i: 0, f: null, x: [0, 0], t: [from, from], lazy: [0, 0], off: [0, 0], last: null, won: null, new: false });
export function create(n, rng, now) {
  const s = { to: n === 2 ? 7 : 5, cap: n === 2 ? 10 : 7, need: n === 2 ? 2 : 1, round: 0, field: shuffle(Array.from({ length: n }, (_, i) => i), rng), matches: [], bye: -1, past: [], phase: 'play', t0: 0, out: Array(n).fill(false), away: Array(n).fill(false), over: false, until: 0, n: 0, log: [] };
  round(s, rng, now, n === 2 ? 5500 : 9000); return s;
}
// an odd number: the last one in the line gets a free pass, and stands first in the next line, so nobody gets two of them in a row
function round(s, rng, now, wait) { s.round++; const q = [...s.field]; s.bye = q.length % 2 ? q.pop() : -1; s.t0 = now + wait; s.matches = []; for (let i = 0; i < q.length; i += 2) s.matches.push(fresh(q[i], q[i + 1], rng() < 0.5 ? 0 : 1, s.t0)); s.phase = 'play'; watch(s, now); clock(s); }
const clock = (s) => { if (s.phase === 'play') s.until = Math.min(...s.matches.filter(m => m.won === null).map(m => Math.min(m.until, ...m.off.filter(Boolean)))); };
const watch = (s, now) => { for (const m of s.matches) if (m.won === null) m.ab.forEach((p, k) => { m.off[k] = s.away[p] ? m.off[k] || now + LOST : 0; }); };
function done(s, m, side, now) {
  m.won = side; m.st = 'done'; m.off = [0, 0]; note(s, 'beat', m.ab[side], { q: m.ab[1 - side] }); if (s.matches.some(x => x.won === null)) return;
  const left = s.matches.map(x => x.ab[x.won]); s.field = s.bye >= 0 ? [s.bye, ...left] : left; s.phase = 'rest'; s.until = now + (s.field.length < 2 ? 3400 : REST);
}
function point(s, m, side, why, now) {
  m.pts[side]++; m.last = { n: (m.last?.n || 0) + 1, w: side, why, by: m.f?.by ?? m.serve, len: m.f ? m.f.n + 1 : 0 }; const p = m.pts[side], q = m.pts[1 - side]; m.st = 'pause'; m.until = now + PAUSE;
  if ((p >= s.to && p - q >= 2) || p >= s.cap) { m.sets[side]++; m.games.push([...m.pts]); if (m.sets[side] >= s.need) return done(s, m, side, now); m.new = true; m.until = now + PAUSE + 2200; }
}
function ready(s, m, now) {
  if (m.new) { m.new = false; m.pts = [0, 0]; m.first = 1 - m.first; } const sum = m.pts[0] + m.pts[1], tight = Math.min(...m.pts) >= s.to - 1; m.serve = (m.first + (tight ? sum : Math.floor(sum / 2))) % 2;
  m.st = 'serve'; m.from = now + 300; m.until = m.from + (m.lazy[m.serve] > 1 ? LAZY : SERVE); m.x = [0, 0]; m.t = [now, now];
}
function fly(m, f, T) { m.i++; f.i = m.i; f.T = Math.round(T); m.f = f; m.st = 'fly'; m.until = f.T + (f.how === 'in' ? f.ti + LATE + GRACE : f.end + 150); }

export function act(s, p, a, rng, now) {
  const m = s.matches.find(x => x.won === null && x.ab.includes(p)); if (!m || s.phase !== 'play') return 'You have no match right now.'; const me = m.ab.indexOf(p), f = m.f;
  if (a.k !== 'hit' && a.k !== 'miss') return 'That does nothing here.'; if (int(a.i) !== m.i + 1) return 'That ball is gone.';
  if (a.k === 'miss') { if (m.st !== 'fly' || f.by === me || f.how !== 'in') return 'That ball is not yours.'; point(s, m, f.by, f.n ? 'miss' : 'ace', now); clock(s); return; }
  if (![a.a, a.p, a.s].every(Number.isInteger) || a.a < -100 || a.a > 100 || a.p < 0 || a.p > 100 || a.s < -100 || a.s > 100) return 'Swipe up to hit the ball.';
  if (m.st === 'serve') { if (m.serve !== me) return 'It is not your serve.'; if (now < m.from - 300) return 'Wait a moment.'; m.lazy[me] = 0; fly(m, serve(me, a), Math.max(now, m.from)); clock(s); return; }
  if (m.st !== 'fly' || f.by === me || f.how !== 'in') return 'That ball is not yours.';
  const u = int(a.u); if (u < 0 || u < f.ti - EARLY || u > f.ti + LATE) return 'Too early or too late.'; if (now < f.T + u - 300) return 'The ball is not there yet.'; if (now > m.until) return 'Too late.';
  // could they get there? From where they hit the last time, as fast as anybody can run
  const c = contact(f, u), x = at(f, c)[0], t = f.T + c; if (Math.abs(x - m.x[me]) > RUN * Math.max(0, t - m.t[me]) / 1000 + 2 * REACH + 0.3) return 'That ball is too far away.';
  m.x[me] = x; m.t[me] = t; m.lazy[me] = 0; fly(m, answer(f, { u, a: a.a, p: a.p, s: a.s }), Math.max(now, t)); clock(s);
}
export function nudge(s, rng, now) { watch(s, now); clock(s); }
export function tick(s, rng, now) {
  if (s.phase === 'rest') { s.past.push(line(s)); s.field = s.field.filter(i => !s.out[i]); if (s.field.length < 2) { s.over = s.field.length ? s.field : active(s).slice(0, 1); return; } return round(s, rng, now, 4200); }
  watch(s, now);
  for (const m of s.matches) {
    if (m.won !== null) continue; const gone = m.off.findIndex(t => t && t <= now); if (gone >= 0) { note(s, 'gone', m.ab[gone]); done(s, m, 1 - gone, now); continue; } if (m.until > now) continue;
    if (m.st === 'serve') { m.lazy[m.serve]++; fly(m, serve(m.serve, { a: 0, p: 10, s: 0 }), now); } else if (m.st === 'fly') { if (m.f.how === 'in') point(s, m, m.f.by, m.f.n ? 'miss' : 'ace', now); else point(s, m, 1 - m.f.by, m.f.how, now); } else ready(s, m, now);
  }
  clock(s);
}
// in the fast messages a player tells where they stand ([0, x * 100]), and somebody who watches can cheer ([1, number of the match])
export function relay(s, p, a) { const m = s.matches.find(x => x.won === null && x.ab.includes(p)); if (a[0] === 0) return a.length === 2 && !!m && Number.isInteger(a[1]) && Math.abs(a[1]) <= 400; return a[0] === 1 && a.length === 2 && !m && !!s.matches[a[1]]; }
export function quit(s, p, rng, now) {
  s.out[p] = true; note(s, 'quit', p); const left = active(s); if (left.length < 2) { s.over = left; return; } if (s.bye === p) s.bye = -1; s.field = s.field.filter(i => i !== p);
  const m = s.matches.find(x => x.won === null && x.ab.includes(p)); if (m && s.phase === 'play') done(s, m, 1 - m.ab.indexOf(p), now); clock(s);
}
const line = (s) => ({ m: s.matches.map(m => [...m.ab, m.won, ...(s.need > 1 ? m.sets : m.pts)]), bye: s.bye });
export function view(s, p = null) {
  const v = { to: s.to, need: s.need, round: s.round, size: s.out.length, phase: s.phase, t0: s.t0, until: s.until, bye: s.bye, past: s.past, last: s.field.length < 2, matches: s.matches.map(({ ab, pts, sets, games, serve, st, from, until, i, f, last, won, x, new: brk }) => ({ ab, pts, sets, games, serve, st, from, until, i, f, last, won, x, new: brk })), out: s.out, over: s.over, n: s.n, log: s.log };
  if (p !== null) v.me = p; return v;
}
