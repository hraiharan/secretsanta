// Floor Is Lava: three short rounds. The level (public/shared/lava.js) comes from one seed number, so every phone builds the same one.
// Each phone moves its own player and says so when they fall in. Outlasting somebody is worth a point, being the last one standing one more.
import { active, note, int, seedOf, best } from './util.js';
import { LEN } from '../../public/shared/lava.js';
export const live = true, min = 2, max = 10, solo = true, ROUNDS = 3, READY = 5000, SHOW = 6000;

export function create(n, rng, now) { const s = { round: 0, rounds: ROUNDS, score: Array(n).fill(0), out: Array(n).fill(false), over: false, n: 0, log: [] }; begin(s, rng, now, 2500); return s; }
function begin(s, rng, now, more = 0) { s.round++; s.seed = seedOf(rng); s.phase = 'run'; s.t0 = now + READY + more; s.until = s.t0 + LEN * 1000 + 1500; s.fell = s.out.map(() => null); s.gain = s.out.map(() => 0); s.took = {}; }
const standing = (s) => active(s).filter(i => s.fell[i] === null);
function drop(s, p, now) {
  if (s.fell[p] !== null) return; const others = active(s).filter(i => i !== p && s.fell[i] !== null).length;   // everybody who fell before you is a point
  s.fell[p] = Math.max(0, now - s.t0); s.gain[p] = others; note(s, 'fell', p);
}
function finish(s, now) {
  const last = standing(s), fallen = active(s).length - last.length; for (const p of last) { s.gain[p] = fallen + 1; note(s, 'stood', p); }
  s.gain.forEach((g, i) => { s.score[i] += g; }); s.phase = 'show'; s.until = now + SHOW;
}
const settled = (s) => standing(s).length <= (s.out.length > 1 ? 1 : 0);
export function act(s, p, a, rng, now) {
  if (s.phase !== 'run' || s.fell[p] !== null) return;                                   // too late: nothing to say about it
  if (a.k === 'fell') { if (now < s.t0 - 500) return; drop(s, p, now); if (settled(s)) finish(s, now); return; }
  if (a.k === 'gift') { const i = int(a.i); if (i >= 0 && i < 40 && s.took[i] === undefined) s.took[i] = p; return; }
  return 'That does not work here.';
}
export function nudge(s, rng, now) { if (s.phase !== 'run') return; for (const p of standing(s)) if (s.away?.[p]) drop(s, p, now); if (settled(s)) finish(s, now); }
export function tick(s, rng, now) {
  if (s.phase === 'run') return finish(s, now);
  if (s.round >= s.rounds) { s.over = best(s, s.score); return; }
  begin(s, rng, now);
}
export function quit(s, p, rng, now) { s.out[p] = true; note(s, 'quit', p); const left = active(s); if (!left.length || (left.length < 2 && s.out.length > 1)) { s.over = left; return; } if (s.phase === 'run' && settled(s)) finish(s, now); }
export const relay = (s, p) => s.phase === 'run' && s.fell[p] === null;
export function view(s, p = null) { const v = { round: s.round, rounds: s.rounds, seed: s.seed, phase: s.phase, t0: s.t0, until: s.until, fell: s.fell, gain: s.gain, score: s.score, took: s.took, out: s.out, over: s.over, n: s.n, log: s.log }; if (p !== null) v.me = p; return v; }
