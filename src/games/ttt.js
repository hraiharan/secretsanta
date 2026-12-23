// Tic-Tac-Toe Tournament: 2 to 8 people, knockout. Every match of a round is played at the same time. With two people it is best of three.
// A draw goes to a tie-break where you only keep your last three marks, so somebody always wins.
import { shuffle, active, note, int } from './util.js';
export const live = true, min = 2, max = 8, MOVE = 15000, REST = 4500;
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const wonBy = (b) => { for (const l of LINES) if (b[l[0]] !== null && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) return l; return null; };

const match = (a, b, first, now) => ({ ab: [a, b], board: Array(9).fill(null), turn: first, marks: [], fade: false, until: now + MOVE + 1500, won: null, line: null, score: [0, 0], first });
function round(s, field, rng, now) {
  s.round++; const list = []; field = shuffle([...field], rng); s.bye = field.length % 2 ? field.pop() : -1;
  for (let i = 0; i < field.length; i += 2) list.push(match(field[i], field[i + 1], rng() < 0.5 ? 0 : 1, now));
  s.matches = list; s.phase = 'play'; clock(s);
}
const clock = (s) => { s.until = Math.min(...s.matches.filter(m => m.won === null).map(m => m.until)); };
export function create(n, rng, now) {
  const s = { need: n === 2 ? 2 : 1, round: 0, matches: [], bye: -1, phase: 'play', past: [], out: Array(n).fill(false), over: false, until: 0, n: 0, log: [] };
  round(s, Array.from({ length: n }, (_, i) => i), rng, now); return s;
}
function place(s, m, i, now) {
  m.board[i] = m.turn; m.marks.push(i); const side = m.turn, line = wonBy(m.board); m.turn = 1 - m.turn; m.until = now + MOVE;
  if (line) {
    m.line = line; m.score[side]++;
    if (m.score[side] >= s.need) return done(s, m, side, now);
    m.again = now + 2600; m.until = m.again; return;                                     // best of three: the next game starts by itself
  }
  if (m.fade) { const mine = m.marks.filter(c => m.board[c] === m.turn); if (mine.length >= 3) m.gone = mine[0]; else m.gone = -1; }
  else if (m.board.every(c => c !== null)) { m.drawn = true; m.again = now + 2200; m.until = m.again; }
}
function again(m, now) { const tie = m.drawn; Object.assign(m, { board: Array(9).fill(null), marks: [], line: null, drawn: false, again: 0, gone: -1, fade: tie || m.fade, first: 1 - m.first }); m.turn = m.first; m.until = now + MOVE; m.long = 0; }
function done(s, m, side, now) {
  m.won = side; note(s, 'beat', m.ab[side], { q: m.ab[1 - side] });
  if (s.matches.every(x => x.won !== null)) { s.phase = 'rest'; s.until = now + REST; }
}
export function act(s, p, a, rng, now) {
  const m = s.matches.find(x => x.won === null && x.ab.includes(p)); if (!m || s.phase !== 'play') return 'You have no match right now.';
  if (m.again) return 'The next game starts in a moment.';
  if (m.ab[m.turn] !== p) return 'It is not your turn yet.';
  const i = int(a.i); if (i < 0 || i > 8 || (m.board[i] !== null && i !== m.gone)) return 'Pick an empty square.';
  put(s, m, i, now); if (s.phase === 'play') clock(s);
}
function put(s, m, i, now) {
  if (m.fade && m.gone >= 0) { m.board[m.gone] = null; m.marks = m.marks.filter(c => c !== m.gone); m.gone = -1; }
  m.long = (m.long || 0) + 1; place(s, m, i, now);
  if (m.fade && m.long > 40 && m.won === null && !m.line) done(s, m, m.turn, now);         // nobody can finish it: the one who is still thinking wins
}
export function tick(s, rng, now) {
  if (s.phase === 'rest') {
    const field = s.matches.map(m => m.ab[m.won]); if (s.bye >= 0) field.push(s.bye);
    s.past.push(s.matches.map(m => [m.ab[0], m.ab[1], m.won])); const left = field.filter(i => !s.out[i]);
    if (left.length < 2) { s.over = left.length ? left : active(s).slice(0, 1); return; }
    return round(s, left, rng, now);
  }
  for (const m of s.matches) {
    if (m.won !== null || m.until > now) continue;
    if (m.again) { again(m, now); continue; }
    const free = m.board.map((c, i) => (c === null ? i : -1)).filter(i => i >= 0); note(s, 'slow', m.ab[m.turn]);
    put(s, m, free[Math.floor(rng() * free.length)] ?? m.gone, now);
  }
  if (s.phase === 'play') clock(s);
}
export function quit(s, p, rng, now) {
  s.out[p] = true; note(s, 'quit', p); if (s.bye === p) s.bye = -1;
  const m = s.matches.find(x => x.won === null && x.ab.includes(p)); if (m) { done(s, m, 1 - m.ab.indexOf(p), now); if (s.phase === 'play') clock(s); }
  const left = active(s); if (left.length < 2) s.over = left;
}
export function view(s, p = null) {
  const v = { round: s.round, need: s.need, phase: s.phase, matches: s.matches.map(({ ab, board, turn, fade, until, won, line, score, gone, drawn, again }) => ({ ab, board, turn, fade, until, won, line, score, gone, drawn, again })), bye: s.bye, past: s.past, out: s.out, over: s.over, until: s.until, n: s.n, log: s.log };
  if (p !== null) v.me = p; return v;
}
