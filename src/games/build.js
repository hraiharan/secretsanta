// Build It Together: everybody builds the same thing out of blocks, then the plates turn on a stage and everybody gives stars, without knowing who built it.
// Two or three people play two rounds, more people one. While people build, the others only see how many blocks they have.
import { shuffle, active, here, note, best } from './util.js';
import { CELLS, pack, unpack, blocks } from '../../public/shared/build.js';
export const live = true, min = 2, max = 8, READY = 5000, CLOSE = 1500, SHOW = 13000, END = 12000;
export const WORDS = ['a snowman', 'a Christmas tree', 'a house in the snow', 'a rocket', 'a reindeer', 'a gift with a bow', 'Santa’s sleigh', 'a penguin', 'a train', 'a castle', 'a robot', 'a candle', 'a gingerbread house', 'a duck', 'a ship', 'a car', 'a cat', 'a dinosaur', 'a mug of hot chocolate', 'an igloo', 'a Christmas stocking', 'a church', 'a mushroom', 'an ice cream', 'an elephant', 'a flower', 'a lighthouse', 'a giraffe', 'a cake', 'a chair', 'a helicopter', 'a dog', 'Santa Claus', 'a windmill', 'a whale', 'a bridge', 'a sheep', 'a tractor', 'a star', 'a fireplace', 'an owl', 'a bed', 'a plane', 'a snail', 'a crown', 'a lamp', 'a frog', 'a volcano'];
export const time = (n) => (n < 4 ? 125000 : 150000);

export function create(n, rng, now) {
  const s = { words: shuffle([...WORDS], rng).slice(0, n < 4 ? 2 : 1), r: -1, phase: 'ready', from: 0, until: 0, span: READY, b: [], got: [], order: [], at: -1, votes: [], past: [], score: Array(n).fill(0), out: Array(n).fill(false), over: false, n: 0, log: [] };
  next(s, now); return s;
}
const all = (s, v) => s.out.map(() => v), step = (s, phase, ms, now) => { s.phase = phase; s.span = ms; s.until = now + ms; };
function next(s, now) { s.r++; s.b = all(s, ''); s.got = all(s, 0); s.at = -1; s.order = []; s.votes = []; step(s, 'ready', READY, now); s.from = s.until; }
const voters = (s) => active(s).filter(p => p !== s.order[s.at]);

export function act(s, p, a, rng, now) {
  if (a.k === 'put') {                                                                // { n, r, c: [which cell * 9 + colour, …] }: what changed since the last message. Sent twice does no harm
    if (a.r !== s.r || (s.phase !== 'build' && s.phase !== 'close')) return 'Time to build is over.';
    if (!Array.isArray(a.c) || !a.c.length || a.c.length > CELLS || !a.c.every(x => Number.isInteger(x) && x >= 0 && x < CELLS * 9)) return 'That is not a block.';
    if (!Number.isInteger(a.n) || a.n < s.got[p] || a.n > 1e6) return; const b = unpack(s.b[p]); for (const x of a.c) b[Math.floor(x / 9)] = x % 9; s.b[p] = pack(b); s.got[p] = a.n; return;
  }
  if (a.k === 'star') {
    if (s.phase !== 'show' || a.at !== s.at) return 'That one has left the stage.'; if (s.order[s.at] === p) return 'You can’t give stars to your own.'; if (![1, 2, 3, 4, 5].includes(a.v)) return 'One to five stars.';
    s.votes[p] = a.v; nudge(s, rng, now); return;
  }
  return s.phase === 'build' ? 'Tap the plate to put a block there.' : 'Wait a moment.';
}
export function nudge(s, rng, now) { if (s.phase !== 'show') return; const v = here(s).filter(p => p !== s.order[s.at]); if (v.length && v.every(p => s.votes[p])) s.until = Math.min(s.until, now + 1500); }
function stage(s, now) {                                                               // the next plate, or the end of this round
  while (++s.at < s.order.length && s.out[s.order[s.at]]);
  if (s.at < s.order.length) { s.votes = all(s, 0); step(s, 'show', SHOW, now); return; }
  const P = s.past[s.r]; for (const p of active(s)) s.score[p] = Math.round(s.past.reduce((n, x) => n + x.stars[p], 0) / s.past.length * 10) / 10;
  const top = [...s.order].filter(p => !s.out[p]).sort((a, b) => P.stars[b] - P.stars[a])[0] ?? -1; note(s, 'best', top); step(s, 'end', END, now);
}
export function tick(s, rng, now) {
  if (s.phase === 'ready') return step(s, 'build', time(s.out.length), now);
  if (s.phase === 'build') return step(s, 'close', CLOSE, now);                        // the last blocks may still be on their way
  if (s.phase === 'close') { s.past.push({ word: s.words[s.r], b: [...s.b], stars: all(s, 0) }); s.order = shuffle(active(s).filter(p => s.b[p]), rng); return stage(s, now); }
  if (s.phase === 'show') { const v = voters(s).map(p => s.votes[p]).filter(Boolean); s.past[s.r].stars[s.order[s.at]] = v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : 0; return stage(s, now); }
  if (s.r < s.words.length - 1) return next(s, now);
  s.over = Math.max(...active(s).map(p => s.score[p])) > 0 ? best(s, s.score) : [];
}
export function quit(s, p, rng, now) { s.out[p] = true; note(s, 'quit', p); const left = active(s); if (left.length < 2) { s.over = left; return; } if (s.phase === 'show' && s.order[s.at] === p) stage(s, now); else nudge(s, rng, now); }
// for the gallery in the house: the winner's best build of tonight, once the game is over
export function trophy(s) {
  if (!s?.over || s.over.length < 1 || s.out.length < 2) return null; let top = null;
  for (const x of s.past) for (const p of s.over) if (x.b[p] && x.stars[p] > 0 && (!top || x.stars[p] > top.a || (x.stars[p] === top.a && blocks(unpack(x.b[p])) > blocks(unpack(top.d))))) top = { a: x.stars[p], word: x.word, p, d: x.b[p] };
  return top && { word: top.word, p: top.p, d: top.d };
}
export function view(s, p = null) {
  const v = { r: s.r, rounds: s.words.length, word: s.words[s.r], phase: s.phase, from: s.from, until: s.until, span: s.span, score: s.score, out: s.out, over: s.over, n: s.n, log: s.log };
  if (s.phase === 'ready' || s.phase === 'build' || s.phase === 'close') { v.count = s.b.map(b => blocks(unpack(b))); if (p !== null) { v.d = s.b[p]; v.got = s.got[p]; } }
  if (s.phase === 'show') { v.at = s.at; v.shows = s.order.length; v.d = s.b[s.order[s.at]]; v.given = s.votes.filter(Boolean).length; v.voters = voters(s).length; if (p !== null) { v.own = s.order[s.at] === p; v.star = s.votes[p]; } }
  if (s.phase === 'end') v.all = s.order.filter(i => !s.out[i]).map(i => ({ p: i, d: s.b[i], a: s.past[s.r].stars[i] })).sort((a, b) => b.a - a.a);
  if (p !== null) v.me = p; return v;
}
