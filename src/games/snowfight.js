// Snowball Showdown: two and a half minutes in a snowy yard. Every phone draws the same snowballs in the air; the phone of the person who
// is hit says so. The server counts hearts and points. Three hits and you are a snowman for a moment, then you are back.
import { active, note, int, seedOf, best } from './util.js';
import { yard } from '../../public/shared/snowfight.js';
export const live = true, min = 2, max = 10, options = { mode: ['ffa', 'teams'] }, LONG = 150000, READY = 6000, HEARTS = 3, SNOWED = 3500, SAFE = 1600;

export function create(n, rng, now, opts = {}) {
  const mode = opts.mode === 'teams' && n > 2 ? 'teams' : 'ffa';
  return { mode, team: Array.from({ length: n }, (_, i) => i % 2), seed: seedOf(rng), t0: now + READY, until: now + READY + LONG, hp: Array(n).fill(HEARTS), down: Array(n).fill(0), score: Array(n).fill(0), hits: Array(n).fill(0), kos: Array(n).fill(0), took: {}, out: Array(n).fill(false), over: false, n: 0, log: [] };
}
export const sides = (s) => [0, 1].map(k => s.score.reduce((t, x, i) => t + (s.team[i] === k ? x : 0), 0));
export function act(s, p, a, rng, now) {
  if (now < s.t0 - 500) return;
  if (a.k === 'gift') { const i = int(a.i); const g = yard(s.seed).gifts[i]; if (!g || s.took[i] !== undefined || s.down[p] > now || now < s.t0 + g.t * 1000 - 700) return; s.took[i] = p; if (g.kind === 'heart') s.hp[p] = Math.min(HEARTS, s.hp[p] + 1); note(s, 'gift', p, { i }); return; }
  if (a.k !== 'hit') return 'That does nothing here.';
  const q = int(a.by); if (q < 0 || q >= s.out.length || q === p || s.down[p] + SAFE > now || (s.mode === 'teams' && s.team[p] === s.team[q])) return;
  s.hp[p] -= a.big ? 2 : 1; s.hits[q]++; s.score[q]++; if (s.hp[p] > 0) { note(s, 'hit', q, { q: p }); return; }
  s.kos[q]++; s.score[q] += 2; s.hp[p] = HEARTS; s.down[p] = now + SNOWED; note(s, 'snowed', q, { q: p });
}
export function tick(s) { if (s.mode === 'ffa') { s.over = best(s, s.score); return; } const [a, b] = sides(s); s.over = active(s).filter(i => a === b || s.team[i] === (a > b ? 0 : 1)); }
export function quit(s, p) { s.out[p] = true; note(s, 'quit', p); const left = active(s); if (left.length < 2 || (s.mode === 'teams' && new Set(left.map(i => s.team[i])).size < 2)) s.over = left; }
export const relay = (s, p, a) => (a[0] === 0 && a.length === 7) || (a[0] === 1 && a.length === 9);
export function view(s, p = null) { const v = { mode: s.mode, team: s.team, seed: s.seed, t0: s.t0, until: s.until, hp: s.hp, down: s.down, score: s.score, kos: s.kos, sides: s.mode === 'teams' ? sides(s) : null, took: s.took, out: s.out, over: s.over, n: s.n, log: s.log }; if (p !== null) v.me = p; return v; }
