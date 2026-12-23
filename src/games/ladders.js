// Snakes & Ladders on a giant 8 × 8 board. Turn game. Square 0 is the start mat in front of the board, 64 is home.
import { nextFrom, active, note } from './util.js';
import { UP, DOWN, LAST } from '../../public/shared/ladders.js';
export const min = 2, max = 4;

export const create = (n, rng) => ({ at: Array(n).fill(0), turn: Math.floor(rng() * n), die: 0, by: -1, sixes: 0, out: Array(n).fill(false), over: false, n: 0, log: [] });
export function act(s, p, a, rng) {
  if (s.turn !== p) return 'It is not your turn yet.';
  if (a.k !== 'roll') return 'Roll the dice.';
  const x = s.die = 1 + Math.floor(rng() * 6), from = s.at[p]; s.by = p;
  const on = from + x > LAST ? from : from + x, to = UP[on] || DOWN[on] || on; s.at[p] = to;
  note(s, 'step', p, { x, from, on, to, go: to > on ? 'up' : to < on ? 'down' : on === from ? 'stay' : '' });
  if (to === LAST) { s.over = [p]; return; }
  s.sixes = x === 6 ? s.sixes + 1 : 0;
  if (x !== 6 || s.sixes >= 3) { s.sixes = 0; s.turn = nextFrom(s, p); }     // a six rolls again, but not three times in a row
}
export function auto(s, rng) { act(s, s.turn, { k: 'roll' }, rng); }
export function quit(s, p) {
  if (s.turn === p) { s.sixes = 0; s.turn = nextFrom(s, p); }
  s.out[p] = true; note(s, 'quit', p); const left = active(s); if (left.length < 2) s.over = left;
}
export function view(s, p = null) { const v = { turn: s.turn, over: s.over, out: s.out, at: s.at, die: s.die, by: s.by, n: s.n, log: s.log }; if (p !== null) v.me = p; return v; }
