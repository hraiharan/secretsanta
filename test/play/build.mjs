import assert from 'node:assert/strict';
import * as G from '../../src/games/build.js';
import { CELLS, cell, pack, unpack, blocks, inPlate } from '../../public/shared/build.js';
// what the friends build: a snowman, a tree, a house or a rocket, each a bit different
export function model(kind, q = 0) {
  const b = Array(CELLS).fill(0), put = (x, y, z, c) => { if (inPlate(x, y, z)) b[cell(x, y, z)] = c; }, box = (x0, x1, y0, y1, z0, z1, c) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, c); };
  if (kind === 0) { box(2, 5, 0, 2, 2, 5, 1); box(3, 4, 0, 2, 1, 6, 1); box(2, 5, 3, 3, 3, 4, [2, 6, 5][q % 3]); box(3, 4, 3, 5, 3, 5, 1); put(3, 5, 5, 8); put(4, 5, 5, 8); put(3, 4, 6, 3); box(2, 5, 6, 6, 2, 5, 8); box(3, 4, 7, 7, 3, 4, 8); put(3, 1, 6, 8); put(1, 3, 3, 7); put(6, 3, 3, 7); }
  if (kind === 1) { box(3, 4, 0, 0, 3, 4, 7); box(1, 6, 1, 1, 1, 6, 5); box(1, 6, 2, 2, 2, 5, 5); box(2, 5, 3, 4, 2, 5, 5); box(3, 4, 5, 6, 3, 4, 5); put(3, 7, 3, 4); for (const [x, y, z, c] of [[1, 1, 6, 2], [4, 1, 6, 4], [6, 1, 5, 6], [2, 3, 5, 3], [5, 4, 5, 2], [5, 3, 3, 4], [3, 5, 4, 6]]) put(x, y, z, c); box(6, 7, 0, 0, 6, 7, 2); }
  if (kind === 2) { box(0, 7, 0, 0, 0, 7, 1); box(1, 6, 1, 3, 2, 6, [2, 4, 7][q % 3]); for (let k = 0; k < 3; k++) box(1 + k, 6 - k, 4 + k, 4 + k, 1, 7, k === 2 ? 1 : 1); box(3, 4, 1, 2, 6, 6, 7); put(1, 2, 6, 4); put(6, 2, 6, 4); box(5, 5, 4, 7, 3, 3, 8); box(0, 0, 1, 2, 0, 0, 5); }
  if (kind === 3) { box(3, 4, 0, 6, 3, 4, 1); box(2, 5, 1, 4, 3, 4, 1); box(3, 4, 1, 4, 2, 5, 1); box(3, 4, 7, 7, 3, 4, 2); box(3, 4, 0, 0, 3, 4, 3); for (const [x, z] of [[1, 3], [6, 4], [3, 6], [4, 1]]) box(x, x, 0, 1, z, z, 2); box(3, 4, 4, 4, 5, 5, 6); }
  return b;
}
const pace = +globalThis.process?.env.PACE || 1;
export default {
  bot(v, r) {
    if (v.phase === 'show') return !v.own && !v.star && r() < 0.06 / Math.min(2, pace) ? { k: 'star', at: v.at, v: 2 + Math.floor(r() * 4) } : null; if (v.phase !== 'build' || r() > 0.12) return null;
    const have = unpack(v.d), want = model((v.me + v.r) % 4, v.me), c = []; for (let i = 0; i < CELLS && c.length < 7; i++) if (have[i] !== want[i]) c.push(i * 9 + want[i]); return c.length ? { k: 'put', r: v.r, n: v.got + 1, c } : null;
  },
  soft: true, minutes: 7.2,
  secret(pub, s) { const v = JSON.parse(pub).g ?? JSON.parse(pub); return s.phase === 'end' || s.over ? true : s.phase === 'show' ? !('all' in v) && !('count' in v) && !('own' in v) && !('order' in v) && !('votes' in v) : !('d' in v); },
};
export function checks({ ok, dice }) {
  const r = dice(4); let good = true; for (let k = 0; k < 300; k++) { const b = Array.from({ length: CELLS }, () => (r() < k / 300 ? Math.floor(r() * 9) : 0)); good &&= pack(unpack(pack(b))) === pack(b) && unpack(pack(b)).join() === b.join() && pack(b).length <= 620; } ok(good, 'build: packing and unpacking gives the same build'); ok(unpack('zz<b>a999999b').length === CELLS && blocks(unpack('')) === 0, 'build: rubbish becomes an empty plate');
  const s = G.create(4, r, 0), put = (p, n, c) => G.act(s, p, { k: 'put', r: 0, n, c }, r, 9000); ok(s.words.length === 1 && G.create(2, r, 0).words.length === 2, 'build: two rounds only for two or three people'); ok(put(0, 1, [10]), 'build: nobody starts early'); G.tick(s, r, G.READY);
  ok(!put(0, 1, [cell(1, 0, 0) * 9 + 2, cell(2, 0, 0) * 9 + 3]) && !put(0, 1, [cell(1, 0, 0) * 9 + 2]) && blocks(unpack(s.b[0])) === 2, 'build: a message that comes twice does no harm'); ok(put(0, 2, [CELLS * 9]) && put(0, 2, ['a']) && put(0, 2, []) && put(0, 2, { length: 1 }), 'build: only real blocks'); put(1, 1, [5]); put(2, 1, [7, 14]);
  ok(!('d' in G.view(s, null)) && G.view(s, 1).d === s.b[1] && G.view(s, null).count[0] === 2, 'build: the others only see how many'); G.tick(s, r, s.until); ok(!put(0, 3, [cell(0, 3, 0) * 9 + 1]), 'build: the last blocks still count'); G.tick(s, r, s.until); ok(s.phase === 'show' && s.order.length === 3 && !s.order.includes(3), 'build: an empty plate does not go on the stage');
  while (s.phase === 'show') { const was = s.until, own = s.order[s.at], star = (p, v) => G.act(s, p, { k: 'star', at: s.at, v }, r, s.until - 9000); ok(star(own, 5) && star((own + 1) % 4, 9) && !JSON.stringify(G.view(s, null)).includes('"own"') && G.view(s, own).own, 'build: no stars for your own'); for (let p = 0; p < 4; p++) if (p !== own) star(p, own === 1 ? 5 : 2); ok(s.until <= was - 7500, 'build: quick when all have voted'); G.tick(s, r, s.until); }
  ok(s.phase === 'end' && s.score[1] === 5 && s.score[0] === 2 && G.trophy(s) === null, 'build: the average counts'); G.tick(s, r, s.until); assert.deepEqual(s.over, [1]); ok(G.trophy(s).p === 1 && G.trophy(s).d === s.b[1] && G.trophy(s).word === s.words[0], 'build: the winner goes to the gallery');
  const q = G.create(2, r, 0); G.quit(q, 0, r, 10); ok(q.over[0] === 1 && G.trophy(q) === null, 'build: no trophy when somebody just leaves');
}
