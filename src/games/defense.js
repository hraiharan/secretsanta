// Tower Defense. The wave is not sent to anybody: every phone and the server compute it with the same code (public/shared/defense.js).
// The server gives every event a step a little in the future, checks it, and says how the round ended. It catches up with the clock whenever something
// happens, and at least every eight seconds, so that there is never much to compute at once.
import { active, note, int, seedOf } from './util.js';
import { begin, level, step, sum, copy, refuse, stars, STEP, LEAD, OP } from '../../public/shared/defense.js';
export const live = true, min = 2, max = 4, solo = true, READY = 4500;
const REST = 8000, over = (S) => S.ph === 'won' || S.ph === 'lost';

export function create(n, rng, now) { const S = begin(seedOf(rng), n), s = { t0: now + READY, until: 0, S, cp: copy(S), ev: [], out: Array(n).fill(false), off: Array(n).fill(false), over: false, n: 0, log: [] }; clock(s, now); return s; }
const at = (s, now) => Math.max(0, Math.floor((now - s.t0) / STEP));
function clock(s, now) { const S = s.S; s.until = Math.max(now + 200, Math.min(now + REST, S.ph === 'build' ? Math.max(s.t0 + (S.end + 1) * STEP, now + 200) : Infinity)); if (S.ph === 'build' && s.t0 + S.end * STEP > now + REST) s.until = s.t0 + (S.end + 1) * STEP; }
// compute up to the present. After every wave everything is written down once, so that somebody who comes back only has to compute one wave
function catchUp(s, now) {
  const S = s.S, L = level(S.seed), to = at(s, now); let ph = S.ph; while (S.k < to && !over(S)) { step(S, L, s.ev, null); if (S.ph !== ph) { if (S.ph === 'build') { s.cp = copy(S); s.ev = s.ev.filter(e => e[0] > S.k); } ph = S.ph; } }
  if (over(S) && !s.over) s.over = S.ph === 'won' ? active(s) : [];
}
export function act(s, p, a, rng, now) {
  if (now < s.t0 - 300) return 'Wait for the start.'; catchUp(s, now); if (s.over) return; if (a.k === 'done') { clock(s, now); return; }
  const op = { build: OP.build, up: OP.up, sell: OP.sell, ready: OP.ready, gift: OP.gift, throw: OP.throw }[typeof a.k === 'string' ? a.k : '']; if (op === undefined) return 'That does nothing here.'; const x = int(a.a), y = op === OP.build || op === OP.throw ? int(a.b) : 0; if ((op !== OP.throw && op !== OP.ready && x < 0) || Math.abs(x) > 99 || Math.abs(y) > 99) return 'That does nothing here.';
  const why = refuse(s.S, p, op, x, y); if (why) { clock(s, now); return why; } const when = s.S.k + LEAD; if (s.ev.some(e => e[1] === p && e[0] > s.S.k && e[2] === op && (op === OP.ready || op === OP.throw || e[3] === x))) return 'One moment.'; if (s.ev.length > 330) return 'One moment.';
  s.ev.push([when, p, op, op === OP.ready ? 0 : x, y]); clock(s, now);
}
export function tick(s, rng, now) { catchUp(s, now); if (!s.over) clock(s, now); }
export function nudge(s, rng, now) { s.out.forEach((o, p) => { const gone = !!s.away?.[p]; if (o || gone === s.off[p]) return; s.off[p] = gone; catchUp(s, now); if (!s.over) s.ev.push([s.S.k + LEAD, p, OP.away, gone ? 1 : 0, 0]); }); if (!s.over) clock(s, now); }
export function quit(s, p, rng, now) { catchUp(s, now); s.out[p] = true; note(s, 'quit', p); if (s.over) { s.over = s.over.filter(i => i !== p); return; } if (!active(s).length) { s.over = []; return; } s.ev.push([s.S.k + LEAD, p, OP.quit, 0, 0]); clock(s, now); }
export function view(s, p = null) {
  if (p !== null) return { me: p }; const S = s.S; return { t0: s.t0, until: s.until, k: S.k, sum: sum(S), cp: s.cp, ev: s.ev, stars: stars(S), wave: S.w + 1, won: S.ph === 'won', left: 20 - S.gone, hits: S.hits, out: s.out, over: s.over, n: s.n, log: s.log };
}
