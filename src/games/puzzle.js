// Puzzle Rush: everybody gets the same Christmas picture in pieces, mixed up in the same way. Swap pieces until the picture is whole again.
// Three rounds of 9, 16 and 25 pieces; in the last one some pieces are turned as well. The server keeps everybody's pieces and says who is done.
// What a move does is in public/shared/puzzle.js, so that a phone can show your own moves at once. Moves are numbered: one that is sent twice
// counts once, and when one got lost the phone sends it again.
import { shuffle, active, here, note, int, best, seedOf } from './util.js';
import { LEVELS, SCENES, SAYS, play, right, points, pack } from '../../public/shared/puzzle.js';
export const live = true, min = 2, max = 6, solo = true, LOOK = 4500, SHOW = 9000, RUSH = 25000;

export function create(n, rng, now) {
  const pics = shuffle(Array.from({ length: SCENES }, (_, i) => i), rng).slice(0, LEVELS.length).map(k => [k, seedOf(rng)]);
  const s = { pics, r: -1, phase: 'look', from: 0, until: 0, span: LOOK, o: [], t: [], seq: [], done: [], order: [], gain: [], score: Array(n).fill(0), seen: [], out: Array(n).fill(false), over: false, n: 0, log: [] };
  next(s, rng, now); return s;
}
// Mixed so that every picture is equally hard: the pieces form one single ring, so none of them lies where it belongs and it always takes
// the same number of swaps. Of a few tries we take the one where the fewest neighbours are still together.
export function mixUp({ side, turned }, rng) {
  const n = side * side; let o = null, least = Infinity;
  for (let go = 0; go < 20 && least; go++) {
    const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * i); [a[i], a[j]] = [a[j], a[i]]; }
    let pairs = 0; for (let i = 0; i < n; i++) { if (i % side < side - 1 && a[i] % side < side - 1 && a[i + 1] === a[i] + 1) pairs++; if (a[i + side] === a[i] + side) pairs++; }
    if (pairs < least) { least = pairs; o = a; }
  }
  const t = Array(n).fill(0); shuffle(Array.from({ length: n }, (_, i) => i), rng).slice(0, turned).forEach((i, k) => { t[i] = 1 + k % 3; });
  return { o, t };
}
function next(s, rng, now) {
  s.r++; const m = mixUp(LEVELS[s.r], rng), all = (f) => s.out.map(f);
  s.phase = 'look'; s.from = s.until = now + LOOK; s.span = LOOK; s.o = all(() => [...m.o]); s.t = all(() => [...m.t]); s.seq = all(() => 0); s.done = all(() => null); s.gain = all(() => 0); s.order = [];
}
const go = (s) => { s.phase = 'play'; s.span = LEVELS[s.r].time; s.until = s.from + s.span; }, board = (s, p) => ({ o: s.o[p], t: s.t[p] });

export function act(s, p, a, rng, now) {
  if (a.k !== 'swap' && a.k !== 'turn') return 'Drag a piece onto another one to swap them.';
  if (a.r !== undefined && a.r !== s.r) return SAYS.late;                             // a move from the last round that was still on its way
  if (s.phase === 'look') { if (now < s.from - 500) return SAYS.wait; go(s); }
  if (s.phase !== 'play' || s.done[p] !== null) return SAYS.late;
  const no = a.n === undefined ? s.seq[p] + 1 : int(a.n); if (no < 1) return 'That is not a move.';
  if (no <= s.seq[p]) return; if (no > s.seq[p] + 1) return SAYS.lost;
  if (!play(board(s, p), a.k === 'swap' ? { k: 'swap', a: int(a.a), b: int(a.b) } : { k: 'turn', i: int(a.i) })) return a.k === 'swap' ? 'Pick two different pieces.' : 'That piece is already the right way up.';
  s.seq[p] = no; if (right(board(s, p)) < s.o[p].length) return;
  s.done[p] = Math.max(0, now - s.from); s.order.push(p); note(s, 'done', p, { ms: s.done[p] });
  if (s.order.length === 1 && s.until > now + RUSH) { s.until = now + RUSH; s.span = RUSH; }
  nudge(s, rng, now);
}
export function nudge(s, rng, now) { const l = here(s); if (s.phase === 'play' && l.length && l.every(i => s.done[i] !== null)) s.until = Math.min(s.until, now + 1600); }
export function tick(s, rng, now) {
  if (s.phase === 'look') return go(s);
  if (s.phase === 'play') {
    for (const p of active(s)) { s.gain[p] = points(s.o[p].length, right(board(s, p)), s.order.indexOf(p)); s.score[p] += s.gain[p]; }
    const w = s.order[0] ?? -1; s.seen.push({ p: s.pics[s.r], w, ms: w < 0 ? 0 : s.done[w] }); note(s, 'round', Math.max(0, w)); s.phase = 'show'; s.span = SHOW; s.until = now + SHOW; return;
  }
  if (s.r === LEVELS.length - 1) s.over = best(s, s.score); else next(s, rng, now);
}
export function quit(s, p, rng, now) { s.out[p] = true; note(s, 'quit', p); const left = active(s); if (!left.length || (left.length < 2 && s.out.length > 1)) s.over = left; else nudge(s, rng, now); }
// everybody may see all the boards (whoever is done looks over the shoulders of the others), but never the pictures that are still to come
export function view(s, p = null) {
  const v = { r: s.r, count: LEVELS.length, pic: s.pics[s.r], phase: s.phase, from: s.from, until: s.until, span: s.span, b: s.o.map(pack), t: LEVELS[s.r].turned ? s.t.map(pack) : null, right: s.o.map((_, i) => right(board(s, i))), done: s.done, order: s.order, gain: s.gain, score: s.score, seen: s.seen, out: s.out, over: s.over, n: s.n, log: s.log };
  if (p !== null) { v.me = p; v.seq = s.seq[p]; }
  return v;
}
