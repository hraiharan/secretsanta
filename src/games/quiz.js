// Quiz Royale: ten questions, the same for everyone at the same moment. Faster right answers score more, three in a row gives a bonus,
// and the last question counts double. The right answer only leaves the server when the time is up.
import { shuffle, active, here, note, int, best } from './util.js';
import { BANK } from './quiz-questions.js';
export const live = true, min = 2, max = 10, solo = true, COUNT = 10, SHOW = 4500;
export const options = { pack: ['mix', 'general', 'films', 'songs', 'logos', 'christmas'] };
const time = (q) => (q.kind === 'songs' ? 20000 : 15000);

export function create(n, rng, now, o = {}) {
  const pack = o.pack || 'mix', kinds = Object.keys(BANK);
  const pool = pack === 'mix' ? kinds.flatMap(k => shuffle(BANK[k].map((_, i) => [k, i]), rng).slice(0, 2)) : shuffle(BANK[pack].map((_, i) => [pack, i]), rng).slice(0, COUNT);
  const qs = shuffle(pool, rng).slice(0, COUNT).map(([kind, i]) => ({ kind, i, order: shuffle([1, 2, 3, 4], rng) }));
  const s = { qs, i: -1, phase: 'ask', from: 0, until: 0, ans: [], gain: [], score: Array(n).fill(0), run: Array(n).fill(0), right: Array(n).fill(0), out: Array(n).fill(false), over: false, n: 0, log: [] };
  next(s, now, 3000); return s;
}
function next(s, now, wait = 0) { s.i++; s.phase = 'ask'; s.from = now + wait; s.until = s.from + time(s.qs[s.i]); s.ans = s.out.map(() => null); s.gain = s.out.map(() => 0); s.took = s.out.map(() => 0); }
const answer = (q) => q.order.indexOf(1);
export function act(s, p, a, rng, now) {
  if (a.k !== 'a' || s.phase !== 'ask' || now < s.from - 400) return 'Wait for the question.';
  const i = int(a.i); if (i < 0 || i > 3) return 'Pick one of the four answers.';
  if (s.ans[p] !== null) return 'You already answered.';
  s.ans[p] = i; s.took[p] = Math.max(0, now - s.from); nudge(s, rng, now);
}
export function nudge(s, rng, now) { if (s.phase === 'ask' && here(s).length && here(s).every(i => s.ans[i] !== null)) s.until = Math.min(s.until, now + 500); }
export function tick(s, rng, now) {
  const q = s.qs[s.i], last = s.i === s.qs.length - 1;
  if (s.phase === 'ask') {
    for (const p of active(s)) {
      if (s.ans[p] !== answer(q)) { s.run[p] = 0; continue; }
      s.run[p]++; s.right[p]++; const pts = 500 + Math.round(500 * Math.max(0, 1 - s.took[p] / time(q))) + (s.run[p] >= 3 ? 150 : 0);
      s.gain[p] = last ? pts * 2 : pts; s.score[p] += s.gain[p];
    }
    note(s, 'shown', 0); s.phase = 'show'; s.until = now + SHOW; return;
  }
  if (last) { s.over = best(s, s.score); return; }
  next(s, now);
}
export function quit(s, p, rng, now) { s.out[p] = true; note(s, 'quit', p); const left = active(s); if (!left.length || (left.length < 2 && s.out.length > 1)) s.over = left; else nudge(s, rng, now); }
export function view(s, p = null) {
  const q = s.qs[s.i], raw = BANK[q.kind][q.i], shown = s.phase === 'show';
  const v = { i: s.i, count: s.qs.length, kind: q.kind, q: raw[0], choices: q.order.map(k => raw[k]), phase: s.phase, from: s.from, until: s.until, score: s.score, run: s.run, done: s.ans.map(a => a !== null), out: s.out, over: s.over, n: s.n, log: s.log, last: s.i === s.qs.length - 1 };
  if (shown) { v.right = answer(q); v.ans = s.ans; v.gain = s.gain; }
  if (p !== null) { v.me = p; v.mine = s.ans[p]; }
  return v;
}
