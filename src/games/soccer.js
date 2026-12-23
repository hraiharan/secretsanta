// Snow Soccer: two teams, three minutes, no referee needed. The ball is either free, then its whole way is known from the last kick (public/shared/soccer.js), or somebody has it,
// then it is where they are. So there are only three messages: take (I touched the free ball), steal (I slid into the one who has it) and kick. The first one that comes in wins, everything
// else about that ball is too old. The server knows from the movement messages where everybody is, and it alone says when it is a goal.
// A free ball starts to roll when the message comes in (T), so nobody sees it late. Nobody can keep the ball longer than HOLD, so a lost phone never stops the match.
import { shuffle, active, note, int } from './util.js';
import { rink, after, whole, fence, inArea, feet, speed, spot, REACH, STEAL, BACK, R } from '../../public/shared/soccer.js';
export const live = true, min = 2, max = 10, LONG = 180000, GOLD = 45000, HOLD = 6000, READY = 6500, AGAIN = 2200, CHEER = 4000, GRACE = 400, LAST = 30000, SAFE = 600;

export function create(n, rng, now) {
  const order = shuffle(Array.from({ length: n }, (_, i) => i), rng), flip = rng() < 0.5 ? 1 : 0, team = Array(n).fill(0); order.forEach((p, i) => { team[p] = (i + flip) % 2; });
  const s = { size: n, team, big: [0, 0], z0: now, t0: 0, end: 0, left: LONG, phase: 'play', gold: false, goals: [0, 0], score: Array(n).fill(0), ball: { i: 0 }, pos: [], hurt: Array(n).fill(0), slid: Array(n).fill(0), touch: [], last: null, out: Array(n).fill(false), away: Array(n).fill(false), over: false, until: 0, n: 0, log: [] };
  kickoff(s, now, READY); return s;
}
const field = (s) => rink(s.size, s.big), sideOf = (s, k) => active(s).filter(i => s.team[i] === k), free = (b) => b.own < 0, clock = (s, now) => now - s.z0;
export const spots = (s) => { const f = field(s), at = []; for (const k of [0, 1]) { const l = sideOf(s, k); l.forEach((p, j) => { at[p] = spot(f, k, j, l.length); }); } return s.out.map((_, p) => at[p] || [0, 0]); };
function kickoff(s, now, wait) {
  const a = sideOf(s, 0).length, b = sideOf(s, 1).length; s.big = [a < b ? 1 : 0, b < a ? 1 : 0]; s.phase = 'play'; s.t0 = now + wait; s.end = s.t0 + s.left; s.pos = spots(s).map(([x, z]) => [x, z, now]); s.touch = []; s.hurt.fill(0);
  s.ball = { i: s.ball.i + 1, own: -1, by: -1, T: clock(s, s.t0), x: 0, z: 0, vx: 0, vz: 0, how: 'rest', side: -1, end: 0 }; next(s, now);
}
const due = (s) => (free(s.ball) && s.ball.how === 'goal' ? s.z0 + s.ball.T + s.ball.end + GRACE : 0);
function next(s, now) { if (s.phase !== 'play') return; const g = due(s), h = free(s.ball) ? 0 : s.z0 + s.ball.T + HOLD; s.until = Math.max(now + 1, now >= s.end && g ? g : Math.min(s.end, g || Infinity, h || Infinity)); }
function kicked(s, x, z, vx, vz, by, now) { s.ball = whole(field(s), { i: s.ball.i + 1, own: -1, by, T: clock(s, now), x, z, vx, vz }); next(s, now); }
// the ball slips away from somebody who held it too long, left, or lost their connection
function drop(s, now) { const f = field(s), p = s.ball.own, [x0, z0] = s.pos[p], [x, z] = fence(f, x0, z0, 0.3), d = Math.hypot(x, z) || 1; kicked(s, r3(x), r3(z), r3(-x / d * 3), r3(-z / d * 3), p, now); }
const r3 = (v) => Math.round(v * 1000) / 1000;
function grab(s, p, now) { s.ball = { i: s.ball.i + 1, own: p, by: p, T: clock(s, now) }; if (s.touch[0] !== p) s.touch = [p, ...s.touch].slice(0, 2); next(s, now); }

export function act(s, p, a, rng, now) {
  if (a.k !== 'take' && a.k !== 'steal' && a.k !== 'kick') return 'That does nothing here.'; const b = s.ball, f = field(s); if (s.phase !== 'play' || now < s.t0 - 100 || (now > s.end && !due(s))) return; if (int(a.i) !== b.i) return;          // too old: the new state goes out anyway
  const [px, pz, pt] = s.pos[p], wide = 0.5 + 9 * Math.min(0.2, Math.max(0, now - pt) / 1000);
  if (a.k === 'take') {
    if (!free(b) || s.hurt[p] > now) return; const c = clock(s, now) - b.T; let t = int(a.t); if (t < c - 900 || t > c + 150) t = c; t = Math.max(0, t); if (b.by === p && t < BACK) return; if (b.how === 'goal' && t >= b.end) return; const o = after(f, b, t);
    if (Math.hypot(o.x - px, o.z - pz) > REACH + wide) return ''; grab(s, p, now); return;
  }
  if (a.k === 'steal') {
    const q = b.own; if (q < 0 || s.team[q] === s.team[p] || clock(s, now) - b.T < SAFE - 200 || now - s.slid[p] < 800 || s.hurt[p] > now) return; const [x, z] = s.pos[q]; s.slid[p] = now; if (Math.hypot(x - px, z - pz) > STEAL + 1.1 + wide) return ''; s.hurt[q] = now + 500; note(s, 'steal', p, { q }); grab(s, p, now); return;
  }
  if (b.own !== p) return; const n = [a.x, a.z, a.dx, a.dz, a.p]; if (!n.every(Number.isInteger) || a.p < 0 || a.p > 100) return 'Hold the button, then let go.'; const d = Math.sqrt(a.dx * a.dx + a.dz * a.dz); if (d < 500 || d > 2000) return 'Hold the button, then let go.';
  let x = a.x / 100, z = a.z / 100; if (Math.hypot(x - px, z - pz) > 1 + wide) { x = px; z = pz; } const g = {}; [x, z] = fence(f, x, z, R); if (inArea(f, x, z, R - 0.1)) return 'Not from there.'; g.dx = a.dx / d; g.dz = a.dz / d; [x, z] = feet(f, x, z, g.dx, g.dz); const v = speed(a.p); kicked(s, r3(x), r3(z), r3(g.dx * v), r3(g.dz * v), p, now);
}
export function relay(s, p, a, now) {
  if (a[0] !== 0 || a.length !== 7) return false; if (s.phase !== 'play' || s.out[p] || !s.pos[p]) return true; const o = s.pos[p], dx = a[2] / 100 - o[0], dz = a[4] / 100 - o[1], d = Math.hypot(dx, dz), m = 1 + 12 * Math.max(0, now - o[2]) / 1000, k = d > m ? m / d : 1; const q = fence(field(s), o[0] + dx * k, o[1] + dz * k, R); s.pos[p] = [r3(q[0]), r3(q[1]), now]; return true;
}
function goal(s, now) {
  const b = s.ball, k = b.side, when = s.z0 + b.T + b.end, last = !s.gold && s.end - when <= LAST, v = last ? 2 : 1, p = s.touch.find(i => s.team[i] === k), own = s.team[b.by] !== k; s.goals[k] += v; const who = own ? b.by : p ?? b.by; if (!own) s.score[who] += v; s.last = { k, p: who, own, v }; note(s, 'goal', who, { t: k, own, v });
  s.left = Math.max(0, s.end - when); s.phase = 'goal'; s.until = now + (s.size < 3 ? CHEER - 1000 : CHEER); if (s.gold) finish(s); else if (s.left <= 0) s.left = 0;
}
function finish(s) { const [a, b] = s.goals; s.over = active(s).filter(i => a === b || s.team[i] === (a > b ? 0 : 1)); }
export function tick(s, rng, now) {
  if (s.phase === 'goal') { if (s.left > 0) return kickoff(s, now, AGAIN); s.phase = 'play'; s.end = now; s.ball = { ...s.ball, how: 'rest' }; }
  const b = s.ball, g = due(s); if (!free(b) && now >= s.z0 + b.T + HOLD && now < s.end) { drop(s, now); return; } if (g && now >= g) { goal(s, now); return; } if (now < s.end || g) { next(s, now); return; }
  if (s.goals[0] === s.goals[1] && !s.gold) { s.gold = true; s.left = GOLD; note(s, 'gold', 0); kickoff(s, now, AGAIN + 1500); return; } finish(s);
}
export function nudge(s, rng, now) { if (s.phase === 'play' && s.ball.own >= 0 && s.away[s.ball.own]) drop(s, now); }
export function quit(s, p, rng, now) { s.out[p] = true; note(s, 'quit', p); const l = [0, 1].map(k => sideOf(s, k)); if (!l[0].length || !l[1].length) { s.over = active(s); return; } if (s.phase === 'play' && s.ball.own === p) drop(s, now); }
export function view(s, p = null) { const v = { size: s.size, team: s.team, big: s.big, z0: s.z0, t0: s.t0, end: s.end, left: s.left, phase: s.phase, gold: s.gold, goals: s.goals, score: s.score, ball: s.ball, last: s.last, out: s.out, over: s.over, until: s.until, n: s.n, log: s.log }; if (p !== null) v.me = p; return v; }
