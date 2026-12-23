// Musical Chairs. The server stops the music at a moment nobody knows, and gives each chair to the first person who gets there.
// Whoever is left standing is out, one chair goes away, and the music starts again.
import { active, note, int, shuffle } from './util.js';
export const live = true, min = 3, max = 10, READY = 6000, GRAB = 7000, SHOW = 3600;
const up = (s) => active(s).filter(i => s.up[i]);

export function create(n, rng, now) {
  const s = { round: 0, up: Array(n).fill(true), order: shuffle([...Array(n).keys()], rng), seat: [], score: Array(n).fill(0), lost: [], dull: 0, out: Array(n).fill(false), over: false, n: 0, log: [] };
  begin(s, rng, now, READY); return s;
}
function begin(s, rng, now, wait) {
  s.round++; s.phase = 'walk'; s.t0 = now + wait; s.seat = Array(Math.max(1, up(s).length - 1)).fill(null); s.song = 1 + Math.floor(rng() * 4); s.lost = [];
  const long = 4600 + rng() * 6400; s.stop = s.t0 + long; s.trick = s.round > 1 && long > 6500 && rng() < 0.6 ? s.t0 + 1800 + rng() * (long - 3600) : 0; s.until = s.trick || s.stop;     // a trick = the record jumps, but the music goes on
}
function finish(s, now) {
  const all = up(s), sat = all.filter(p => s.seat.includes(p)); s.phase = 'show'; s.until = now + SHOW; s.dull = sat.length ? 0 : s.dull + 1;
  if (sat.length) { s.lost = all.filter(p => !s.seat.includes(p)); for (const p of s.lost) { s.up[p] = false; note(s, 'lost', p); } } for (const p of sat) s.score[p]++;
}
export function act(s, p, a, rng, now) {
  if (a.k !== 'sit') return 'That does nothing here.'; if (!s.up[p] || s.phase === 'show') return; if (s.phase === 'walk') return 'The music is still playing!'; if (s.seat.includes(p)) return;
  const i = int(a.i); if (i < 0 || i >= s.seat.length) return 'There is no chair there.'; if (s.seat[i] !== null) return 'Somebody was faster!';
  s.seat[i] = p; note(s, 'sit', p, { i }); settle(s, now);
}
const settle = (s, now) => { if (s.phase === 'grab' && (s.seat.every(x => x !== null) || up(s).every(p => s.seat.includes(p)))) finish(s, now); };
export function tick(s, rng, now) {
  if (s.phase === 'walk') { if (s.trick && now < s.stop) { s.trick = 0; s.until = s.stop; note(s, 'trick', -1); return; } s.phase = 'grab'; s.stopped = now; s.until = now + GRAB; return; }
  if (s.phase === 'grab') return finish(s, now);
  const left = up(s); if (left.length < 2 || s.dull > 2) { s.over = left; return; } begin(s, rng, now, 2600);
}
export function quit(s, p, rng, now) {
  s.out[p] = true; s.up[p] = false; note(s, 'quit', p); const i = s.seat.indexOf(p); if (i >= 0) s.seat[i] = null; const left = up(s); if (left.length < 2) { s.over = left; return; }
  if (s.phase === 'walk') s.seat = s.seat.slice(0, left.length - 1); else settle(s, now);
}
export const relay = (s, p, a) => s.up[p] && ((a[0] === 0 && a.length === 7) || (a[0] === 1 && a.length === 3));
export const hush = (s) => s.phase === 'walk';                                               // the page must not know when the music stops
export function view(s, p = null) { const v = { round: s.round, phase: s.phase, t0: s.t0, until: s.phase === 'walk' ? 0 : s.until, song: s.song, order: s.order, seat: s.seat, up: s.up, lost: s.lost, stopped: s.stopped || 0, score: s.score, out: s.out, over: s.over, n: s.n, log: s.log }; if (p !== null) v.me = p; return v; }
