// The bot and the single rules of Puzzle Rush. The bot looks for the piece that belongs somewhere, and now and then it makes a silly swap.
import { LEVELS, SAYS, right, points, unpack } from '../../public/shared/puzzle.js';
import * as G from '../../src/games/puzzle.js';
export default {
  bot: (v, r, now) => {
    if (v.phase !== 'play' || v.done[v.me] !== null || now - v.from - 1500 < v.seq * ((+process.env.PACE || 900) + v.me * 260) || r() < 0.3) return null;
    const o = unpack(v.b[v.me]), t = v.t ? unpack(v.t[v.me]) : [], bad = o.map((x, i) => (x === i ? -1 : i)).filter(i => i >= 0), bent = t.map((x, i) => (x ? i : -1)).filter(i => i >= 0), any = (l) => l[Math.floor(r() * l.length)], x = { n: v.seq + 1, r: v.r };
    if (bent.length && (!bad.length || r() < 0.35)) return { k: 'turn', i: any(bent), ...x };
    const a = any(bad), b = r() < 0.1 ? any(bad) : o.indexOf(a); return a === b ? null : { k: 'swap', a, b, ...x };
  },
  minutes: 5, secret: (pub, s) => s.pics.slice(s.r + 1).every(([, seed]) => !pub.includes(String(seed))),
};
const bent = (s, p) => s.t[p].findIndex(x => x);
function finish(s, p, now, leave = 0) {                     // put the picture together, except for the last few places
  let moves = 0; while (bent(s, p) >= 0) { if (G.act(s, p, { k: 'turn', i: bent(s, p) }, null, now)) break; moves++; }
  for (let i = 0; i < s.o[p].length - leave; i++) if (s.o[p][i] !== i) { if (G.act(s, p, { k: 'swap', a: i, b: s.o[p].indexOf(i) }, null, now)) break; moves++; } return moves;
}
export function checks({ ok, dice }) {
  for (let seed = 1; seed <= 150; seed++) LEVELS.forEach((L, k) => {
    const m = G.mixUp(L, dice(seed * 7 + k)), n = L.side ** 2; let i = 0, ring = 0; do { i = m.o[i]; ring++; } while (i && ring < 99);
    if (new Set(m.o).size !== n || right(m) !== 0 || ring !== n || m.t.filter(x => x).length !== L.turned) ok(false, `puzzle: seed ${seed} of round ${k + 1} is mixed fairly`);
  }); ok(true, 'puzzle: no piece starts in the right place, and every mix needs the same number of swaps');
  const rng = dice(12), s = G.create(4, rng, 1000), t0 = s.from; ok(s.o.every(o => o.join() === s.o[0].join()) && s.o[0] !== s.o[1], 'puzzle: everybody starts with the same mix, on a board of their own');
  ok(G.act(s, 0, { k: 'swap', a: 0, b: 1 }, rng, t0 - 900) === SAYS.wait && s.phase === 'look', 'puzzle: no moves while everybody still looks at the picture');
  const first = s.o[0].join(); for (const a of [{ a: 0, b: 0 }, { a: -1, b: 2 }, { a: '1', b: 2 }, { a: 9, b: 1 }, { a: 1.5, b: 2 }, { a: 1 }, {}]) ok(G.act(s, 0, { k: 'swap', ...a }, rng, t0 + 5), 'puzzle: not a swap ' + JSON.stringify(a));
  ok(G.act(s, 0, { k: 'turn', i: 0 }, rng, t0 + 5) && s.o[0].join() === first, 'puzzle: nothing to turn in the first round, and refused moves change nothing');
  ok(!G.act(s, 0, { k: 'swap', a: 0, b: 1, n: 1, r: 0 }, rng, t0 + 10) && s.o[0].join() !== first && s.o[1].join() === first, 'puzzle: a swap only touches my own pieces'); const once = s.o[0].join();
  ok(!G.act(s, 0, { k: 'swap', a: 0, b: 1, n: 1, r: 0 }, rng, t0 + 11) && s.o[0].join() === once, 'puzzle: a move that arrives twice counts once');
  ok(G.act(s, 0, { k: 'swap', a: 2, b: 3, n: 3, r: 0 }, rng, t0 + 12) === SAYS.lost && s.o[0].join() === once && G.view(s, 0).seq === 1, 'puzzle: a gap in the numbers means that a move got lost');
  const swaps = finish(s, 1, t0 + 14200); ok(swaps === 8 && s.done[1] === 14200 && s.until === t0 + 14200 + G.RUSH, 'puzzle: the first to finish starts the last 25 seconds'); ok(G.act(s, 1, { k: 'swap', a: 0, b: 1 }, rng, t0 + 14300) === SAYS.late, 'puzzle: done is done');
  finish(s, 2, t0 + 20000); finish(s, 3, t0 + 21000, 3); ok(s.until === t0 + 14200 + G.RUSH && s.order.join() === '1,2', 'puzzle: the second one does not move the clock'); const some = right({ o: s.o[3], t: s.t[3] }), mine = right({ o: s.o[0], t: s.t[0] });
  G.tick(s, rng, s.until); ok(s.phase === 'show' && s.gain.join() === [mine * 10, 180, 144, some * 10].join() && some === 6, 'puzzle: points for the order, and for every piece in the right place'); ok(s.seen[0].w === 1 && s.seen[0].ms === 14200, 'puzzle: who was first, and how fast');
  G.tick(s, rng, s.until); ok(s.r === 1 && s.o[0].length === 16 && G.act(s, 0, { k: 'swap', a: 0, b: 1, n: 1, r: 0 }, rng, s.from) === SAYS.late, 'puzzle: a late move from the last round does not touch the new picture');
  G.tick(s, rng, s.until); s.away = [false, false, false, true]; for (const p of [0, 1, 2]) finish(s, p, s.from + 30000 + p); ok(s.until === s.from + 30002 + 1600, 'puzzle: when everybody who is here is done, the round ends');
  G.tick(s, rng, s.until); G.tick(s, rng, s.until); G.tick(s, rng, s.until); const v = G.view(s, 0), i = bent(s, 0), turns = 4 - s.t[0][i]; ok(s.r === 2 && s.o[0].length === 25 && v.t && s.t[0].filter(x => x).length === 6, 'puzzle: in the last round six pieces are turned');
  for (let k = 0; k < turns; k++) ok(!G.act(s, 0, { k: 'turn', i }, rng, s.from), 'puzzle: turn a piece'); ok(s.t[0][i] === 0 && G.act(s, 0, { k: 'turn', i }, rng, s.from), 'puzzle: an upright piece cannot be turned too far');
  const j = bent(s, 0), k = s.o[0].indexOf(j); if (j !== k) G.act(s, 0, { k: 'swap', a: j, b: k }, rng, s.from); const e = s.t[0].findIndex(x => x), at = s.o[0][e]; if (at !== e) G.act(s, 0, { k: 'swap', a: e, b: at }, rng, s.from); ok(s.o[0][at] === at && s.t[0][at] && !right({ o: [s.o[0][at] - at], t: [s.t[0][at]] }), 'puzzle: in the right place but turned is not right yet');
  ok(points(25, 25, 0) - points(25, 25, 3) >= 2 * (points(9, 9, 0) - points(9, 9, 1)) && points(25, 25, 0) === 500, 'puzzle: the last round can still turn everything around');
}
