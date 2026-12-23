// Snowman Dash: the classic race-home board game. Four snowmen each; a 6 brings one out, landing on someone sends them back.
// A snowman's place: -1 = waiting at home, 0-50 = steps along the ring from your own start, 51-55 = your home lane, 56 = home.
import { nextFrom, active, note, int } from './util.js';
export const min = 2, max = 4, HOME = 56, RING = 52;
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);                      // starts and star squares: nobody is sent back from here
export const square = (s, p, at) => (at < 0 || at > 50 ? null : (s.side[p] * 13 + at) % RING);

export function create(n, rng) {
  return { side: n === 2 ? [0, 2] : Array.from({ length: n }, (_, i) => i), men: Array.from({ length: n }, () => [-1, -1, -1, -1]), die: 0, by: -1, moves: [], sixes: 0,
    turn: Math.floor(rng() * n), out: Array(n).fill(false), over: false, n: 0, log: [] };
}
const legal = (s, p, d) => s.men[p].map((at, i) => ((at < 0 ? d === 6 : at + d <= HOME && at !== HOME) ? i : -1)).filter(i => i >= 0);
function next(s) { s.turn = nextFrom(s, s.turn); s.moves = []; s.sixes = 0; }
function move(s, p, i) {
  const from = s.men[p][i], to = from < 0 ? 0 : from + s.die; s.men[p][i] = to; s.moves = [];
  let again = s.die === 6; const at = square(s, p, to);
  if (at !== null && !SAFE.has(at)) s.men.forEach((m, q) => { if (q !== p && !s.out[q]) m.forEach((x, j) => { if (square(s, q, x) === at) { m[j] = -1; again = true; note(s, 'bump', p, { q }); } }); });
  if (to === HOME) { again = true; note(s, 'home', p); }
  if (s.men[p].every(x => x === HOME)) { s.over = [p]; return; }
  if (!again) next(s);
}
export function act(s, p, a, rng) {
  if (s.turn !== p) return 'It is not your turn yet.';
  if (a.k === 'roll') {
    if (s.moves.length) return 'Move a snowman first.';
    s.die = 1 + Math.floor(rng() * 6); s.by = p; s.sixes = s.die === 6 ? s.sixes + 1 : 0; note(s, 'roll', p, { x: s.die });
    if (s.sixes === 3) { note(s, 'sixes', p); next(s); return; }
    s.moves = legal(s, p, s.die);
    if (!s.moves.length) { if (s.die === 6) return; next(s); return; }
    if (new Set(s.moves.map(i => s.men[p][i])).size === 1) move(s, p, s.moves[0]);   // only one choice: it moves by itself
    return;
  }
  if (a.k === 'move') { if (!s.moves.includes(a.i)) return 'That snowman can\'t move.'; move(s, p, a.i); return; }
  return 'That move does not exist.';
}
export function auto(s, rng) { const p = s.turn; if (!s.moves.length) act(s, p, { k: 'roll' }, rng); if (!s.over && s.turn === p && s.moves.length) act(s, p, { k: 'move', i: s.moves[0] }, rng); }
export function quit(s, p) { if (s.turn === p) next(s); s.out[p] = true; s.men[p] = [-1, -1, -1, -1]; note(s, 'quit', p); const left = active(s); if (left.length < 2) s.over = left; }
export function view(s, p = null) {
  const v = { turn: s.turn, over: s.over, out: s.out, n: s.n, log: s.log, side: s.side, men: s.men, die: s.die, by: s.by, moves: s.moves };
  if (int(p) >= 0) v.me = p; return v;
}
