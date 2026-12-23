// Draw & Guess: one person draws a secret word on their phone, everyone else types guesses. Quick guesses score more, and the artist
// scores for every friend who gets it. The word only goes to the artist (and to the people who have already guessed it).
import { shuffle, active, here, note, int, tidy, plain, slips, best } from './util.js';
import { DRAW } from './words.js';
export const live = true, min = 3, max = 10, PICK = 12000, SHOW = 5500, INK = 9000;
export const options = { pack: ['christmas', 'everyday', 'food', 'india', 'mix'] };

export function create(n, rng, now, o = {}) {
  const pool = o.pack === 'mix' ? Object.values(DRAW).flat() : DRAW[o.pack] || DRAW.christmas, order = shuffle(Array.from({ length: n }, (_, i) => i), rng);
  const s = { order: n <= 3 ? [...order, ...order] : order, at: -1, time: n <= 5 ? 60000 : 45000, bag: shuffle([...pool], rng).slice(0, 60), words: [], word: '', phase: 'pick', ink: [], size: 0, end: 0, until: 0,
    got: [], score: Array(n).fill(0), gain: [], near: [], chat: [], said: 0, open: [], out: Array(n).fill(false), over: false, n: 0, log: [] };
  next(s, rng, now); return s;
}
export const artist = (s) => s.order[s.at];
function next(s, rng, now) {
  do s.at++; while (s.at < s.order.length && (s.out[artist(s)] || s.away?.[artist(s)]));
  if (s.at >= s.order.length) { s.over = best(s, s.score); return; }
  s.phase = 'pick'; s.words = [s.bag.pop(), s.bag.pop(), s.bag.pop()].filter(Boolean); s.word = ''; s.ink = []; s.size = 0; s.open = [];
  s.got = s.out.map(() => 0); s.gain = s.out.map(() => 0); s.near = s.out.map(() => 0); s.until = s.end = now + PICK;
}
function begin(s, i, now) { s.word = s.words[i]; s.phase = 'draw'; s.from = now; s.end = now + s.time; hints(s, now); note(s, 'draws', artist(s)); }
// two letters appear by themselves, at 45% and 70% of the time
function hints(s, now) { const t = [0.45, 0.7].map(k => s.from + s.time * k).filter(x => x > now + 50 && x < s.end); s.until = t.length ? Math.min(...t) : s.end; }
function finish(s, now) {
  const all = active(s).filter(i => i !== artist(s)), n = s.got.filter(Boolean).length;
  if (n && !s.out[artist(s)]) { s.gain[artist(s)] = Math.round(200 * n / Math.max(1, all.length)); s.score[artist(s)] += s.gain[artist(s)]; }
  s.phase = 'show'; s.until = s.end = now + SHOW; note(s, 'word', artist(s), { w: s.word, x: n });
}
export function act(s, p, a, rng, now) {
  if (a.k === 'pick') {
    if (s.phase !== 'pick' || p !== artist(s)) return 'It is not your turn to draw.';
    const i = int(a.i); if (!s.words[i]) return 'Pick one of the words.'; return begin(s, i, now);
  }
  if (a.k !== 'guess') return 'Type your guess.';
  if (s.phase !== 'draw') return 'Wait for the next drawing.';
  if (p === artist(s)) return 'No helping! Only draw.';
  if (s.got[p]) return 'You already have it. Shh!';
  const t = tidy(a.t, 40), g = plain(t), w = plain(s.word); if (!g) return 'Type your guess.';
  if (g === w) {
    s.got[p] = s.got.filter(Boolean).length + 1; s.gain[p] = 100 + Math.round(200 * Math.max(0, (s.end - now) / s.time)) + (s.got[p] === 1 ? 50 : 0); s.score[p] += s.gain[p]; note(s, 'got', p);
    return nudge(s, rng, now);
  }
  s.near[p] = w.length > 3 && slips(g, w) <= (w.length > 8 ? 2 : 1) ? ++s.said : 0;
  if (!s.near[p]) s.chat = [...s.chat, { n: ++s.said, p, t }].slice(-30);                    // a near miss is only shown to the person who typed it
}
export function nudge(s, rng, now) {
  if (s.phase === 'draw') {
    const left = here(s).filter(i => i !== artist(s) && !s.got[i]);
    if (!left.length) return finish(s, now);
    if (s.away?.[artist(s)] && s.end > now + 10000) { s.end = now + 10000; hints(s, now); }
  }
}
export function tick(s, rng, now) {
  if (s.phase === 'pick') return s.away?.[artist(s)] ? next(s, rng, now) : begin(s, 0, now);
  if (s.phase === 'show') return next(s, rng, now);
  if (now >= s.end - 60) return finish(s, now);
  const free = [...s.word].map((c, i) => (/[a-z]/i.test(c) && !s.open.includes(i) ? i : -1)).filter(i => i >= 0); if (free.length > 2) s.open.push(free[Math.floor(rng() * free.length)]);
  hints(s, now);
}
// ink: [1, colour, width, x, y, …] starts a line, [2, x, y, …] goes on with it, [3] takes the last line back, [4] clears the page
export function relay(s, p, a) {
  if (s.phase !== 'draw' || p !== artist(s)) return false; const op = a[0];
  if (op === 4) { s.ink = []; s.size = 0; return true; } if (op === 3) { const l = s.ink.pop(); if (l) s.size -= l.length; return true; }
  if (s.size + a.length > INK) return false;
  if (op === 1 && a.length >= 5) s.ink.push(a.slice(1).map(Math.round)); else if (op === 2 && a.length >= 3 && s.ink.length) s.ink[s.ink.length - 1].push(...a.slice(1).map(Math.round)); else return false;
  s.size += a.length; return true;
}
export const extra = (s) => ({ ink: s.ink });
export function quit(s, p, rng, now) {
  const drawing = p === artist(s) && s.phase !== 'show'; s.out[p] = true; note(s, 'quit', p); const left = active(s);
  if (left.length < 2) { s.over = left; return; }
  if (drawing) { if (s.phase === 'pick') next(s, rng, now); else finish(s, now); } else nudge(s, rng, now);
}
export function view(s, p = null) {
  const knows = s.phase === 'show' || (p !== null && (p === artist(s) || s.got[p])), v = { phase: s.phase, by: artist(s), turn: s.at + 1, turns: s.order.length, end: s.end, time: s.time, score: s.score, got: s.got, chat: s.chat, out: s.out, over: s.over, n: s.n, log: s.log };
  if (s.phase === 'draw') v.mask = [...s.word].map((c, i) => (/[a-z]/i.test(c) ? (s.open.includes(i) || knows ? c : '_') : c)).join('');
  if (s.phase === 'show') { v.word = s.word; v.gain = s.gain; }
  if (p !== null) { v.me = p; if (knows && s.word) v.word = s.word; if (p === artist(s) && s.phase === 'pick') v.words = s.words; if (s.near[p]) v.near = s.near[p]; }
  return v;
}
