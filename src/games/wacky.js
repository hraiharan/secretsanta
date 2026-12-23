// Wacky Race: three short tracks through the snowy village. The track comes from a seed (public/shared/wacky.js), every phone runs its own
// player along it and says when they are home. The first one home starts a countdown for everybody else.
import { active, note, seedOf, best } from './util.js';
import { track } from '../../public/shared/wacky.js';
export const live = true, min = 2, max = 10, solo = true, TRACKS = 3, READY = 5000, SHOW = 7000, LIMIT = 100000, RUSH = 25000;

export function create(n, rng, now) { const s = { round: 0, rounds: TRACKS, score: Array(n).fill(0), out: Array(n).fill(false), over: false, n: 0, log: [], base: seedOf(rng) }; begin(s, rng, now, 2500); return s; }
function begin(s, rng, now, more = 0) { s.round++; s.seed = (s.base + s.round * 7919) % 2147483647; s.phase = 'run'; s.t0 = now + READY + more; s.until = s.t0 + LIMIT; s.fin = s.out.map(() => null); s.gain = s.out.map(() => 0); s.doors = {}; s.quick = track(s.seed, s.round).len / 11 * 1000; }
const running = (s) => active(s).filter(i => s.fin[i] === null && !s.away?.[i]);
function finish(s, now) { s.phase = 'show'; s.until = now + SHOW; s.gain.forEach((g, i) => { s.score[i] += g; }); }
export function act(s, p, a, rng, now) {
  if (s.phase !== 'run') return;
  if (a.k === 'door') { const i = Number.isInteger(a.i) ? a.i : -1; if (i >= 0 && i < 60) s.doors[i] = 1; return; }                       // a real door has been broken open
  if (a.k !== 'fin') return 'That does nothing here.'; if (s.fin[p] !== null || now - s.t0 < s.quick) return;                               // nobody runs that fast
  const place = s.fin.filter(x => x !== null).length, n = active(s).length; s.fin[p] = now - s.t0; s.gain[p] = Math.max(1, n - place) + (place === 0 && n > 1 ? 1 : 0); note(s, 'home', p, { x: place + 1 });
  if (place === 0) s.until = Math.min(s.until, now + RUSH); if (!running(s).length) finish(s, now);
}
export function nudge(s, rng, now) { if (s.phase === 'run' && active(s).length && !running(s).length && s.fin.some(x => x !== null)) finish(s, now); }
export function tick(s, rng, now) { if (s.phase === 'run') return finish(s, now); if (s.round >= s.rounds) { s.over = best(s, s.score); return; } begin(s, rng, now); }
export function quit(s, p, rng, now) { s.out[p] = true; note(s, 'quit', p); const left = active(s); if (!left.length || (left.length < 2 && s.out.length > 1)) { s.over = left; return; } if (s.phase === 'run' && !running(s).length) finish(s, now); }
export const relay = (s, p, a) => (a[0] === 0 && a.length === 7) || (a[0] === 1 && a.length < 10);
export function view(s, p = null) { const v = { round: s.round, rounds: s.rounds, seed: s.seed, phase: s.phase, t0: s.t0, until: s.until, fin: s.fin, gain: s.gain, doors: s.doors, score: s.score, out: s.out, over: s.over, n: s.n, log: s.log }; if (p !== null) v.me = p; return v; }
