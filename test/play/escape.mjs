import assert from 'node:assert/strict';
import * as G from '../../src/games/escape.js';
import { LEVELS, answers, holds, say, show, PLACES } from '../../public/shared/escape.js';
// the friends read out what they have, and open a lock as soon as what they know leaves one answer. They only use their own view
const slow = +globalThis.process?.env.PACE || 1;
export default {
  bot(v, r) {
    if (v.phase === 'out' || v.phase === 'late' || v.me === undefined) return null; if (v.mine.length && r() < 0.12 / slow) { const c = v.mine[0]; return { k: 'read', l: c.l, i: c.i }; }
    if (r() < 0.004) return r() < 0.5 ? { k: 'quick', q: Math.floor(r() * 8) } : { k: 'say', t: 'I see a mouse' }; if (v.phase !== 'play' || r() > 0.05 / slow) return null;
    const l = v.locks.findIndex((x, i) => x.done === null && (i % 2 === v.me % 2 || r() < 0.4)), x = v.locks[l]; if (!x) return null; if (r() < 0.02) return { k: 'hint', l };
    const know = [...x.given, ...x.hints, ...x.read.map(c => c.f), ...v.mine.filter(c => c.l === l).map(c => c.f)], a = answers(x.t, x.d, v.look, know, 60); return a.length === 1 || r() < 0.02 ? { k: 'try', l, v: a[0] } : null;
  },
  soft: true, minutes: 10,
  secret(pub, s) {                                                                    // an answer or a note that nobody has read out is not in what everybody gets
    const v = JSON.parse(pub).g ?? JSON.parse(pub); if ('mine' in v || (v.locks || []).length !== s.locks.length) return false;
    return s.locks.every((l, i) => { const q = v.locks[i]; return l.done !== null || (!('sol' in q) && q.read.length === l.clues.filter(c => c.read !== null).length && q.read.every(c => l.clues[c.i].read !== null)); });
  },
};
export function checks({ ok, dice }) {
  const seen = {}, many = []; let longest = 0, words = 0, bad = '';
  for (const level of Object.keys(LEVELS)) for (let n = 1; n <= 6; n++) for (let seed = 0; seed < 60; seed++) {
    const rng = dice(seed * 97 + n), t0 = 1e6, c0 = performance.now(), s = G.create(n, rng, t0, { level }); longest = Math.max(longest, performance.now() - c0); let now = t0 + G.READY; G.tick(s, rng, now); let turn = 0;
    while (s.phase === 'play') {
      now += 4000; const drop = seed % 3; if (n > 2 && turn++ === 1) { if (drop === 1) G.quit(s, 0, rng, now); if (drop === 2) { s.away = s.out.map((_, i) => i === 1); G.nudge(s, rng, now); } }
      const there = s.out.map((o, i) => (o || s.away?.[i] ? -1 : i)).filter(i => i >= 0), views = there.map(i => JSON.parse(JSON.stringify(G.view(s, i)))), l = s.locks.findIndex(x => x.done === null), q = s.locks[l], V = views[0].locks[l];
      const mine = views.map(v => v.mine.filter(c => c.l === l).map(c => c.f)), all = [...V.given, ...mine.flat()], a = answers(q.t, V.d, views[0].look, all, 3);      // only what the phones that are still there really got
      if (a.length !== 1 || a[0].join() !== q.sol.join()) bad ||= `${level} ${n} ${seed} ${q.t}: ${a.length} answers`;
      if (n > 1 && turn < 2 && mine.some(m => answers(q.t, V.d, views[0].look, [...V.given, ...m], 2).length < 2)) bad ||= `${level} ${n} ${seed} ${q.t}: one person can do it alone`;
      for (const f of all) { const w = say(q.t, f, q.d); if (/undefined|NaN/.test(w) || w.length > 100) bad ||= 'words: ' + w; words = Math.max(words, w.length); } if (/undefined/.test(show(q.t, q.sol, q.d))) bad ||= 'show ' + q.t;
      (seen[level + ' ' + q.t] ||= []).push(q.clues.length); many.push(JSON.stringify(G.view(s, there[0])).length); if (G.act(s, there[0], { k: 'try', l, v: a[0] }, rng, now)) bad ||= 'refused';
      if (many.length > 2e4) break;
    }
    if (s.phase !== 'out') bad ||= 'not out'; G.tick(s, rng, now + 9000); if (!s.over.length) bad ||= 'nobody won';
  }
  ok(!bad, 'escape: every room can be solved with the clues that are really on the phones, by nobody alone, also after somebody left · ' + bad);
  console.log('  clues per lock (average):', Object.entries(seen).map(([k, a]) => `${k} ${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1)}/${Math.min(...a)}-${Math.max(...a)}`).join(', ')); console.log(`  slowest room ${longest.toFixed(1)} ms, longest clue ${words} letters, largest view ${Math.max(...many)}`);
  ok(Math.max(...many) < 9000, 'escape: views stay small');
  const rng = dice(5), s = G.create(3, rng, 0, { level: 'medium' }), wrong = (l) => { const v = [...l.sol]; if (l.t === 'order') [v[0], v[1]] = [v[1], v[0]]; else if (l.t === 'lamps') v[0] = 1 - v[0]; else v[0] = v[0] > 1 ? v[0] - 1 : v[0] + 1; return v; };
  ok(G.act(s, 0, { k: 'try', l: 0, v: s.locks[0].sol }, rng, 100), 'escape: nothing opens during the story'); G.tick(s, rng, G.READY); const ends = s.ends, L = LEVELS.medium;
  ok(!G.act(s, 0, { k: 'try', l: 0, v: wrong(s.locks[0]) }, rng, 9000) && s.ends === ends - L.wrong && s.until === s.ends, 'escape: a wrong try costs time'); ok(G.act(s, 1, { k: 'try', l: 0, v: s.locks[0].sol }, rng, 9500) && s.locks[0].done === null, 'escape: then the lock is stuck for a moment');
  ok(G.act(s, 1, { k: 'try', l: 0, v: wrong(s.locks[0]) }, rng, 20000) && s.ends === ends - L.wrong, 'escape: the same wrong try costs nothing again'); ok(!G.act(s, 1, { k: 'hint', l: 0 }, rng, 21000) && s.ends === ends - L.wrong - L.hint && holds(s.locks[0].t, s.locks[0].hints[0], s.locks[0].sol, s.locks[0].d, s.look), 'escape: a hint is true and costs time');
  const c = s.locks[0].clues[0], other = [0, 1, 2].find(p => !c.who.includes(p)); ok(G.act(s, other, { k: 'read', l: 0, i: 0 }, rng, 22000), 'escape: nobody reads out the notes of somebody else'); ok(!G.act(s, c.who[0], { k: 'read', l: 0, i: 0 }, rng, 23000) && G.view(s, null).locks[0].read.length === 1, 'escape: a note that is read out is there for all');
  G.tick(s, rng, s.until); G.tick(s, rng, s.until); assert.deepEqual(s.over, []); ok(s.phase === 'late', 'escape: too late, and nobody wins'); ok(PLACES.length === 12, 'escape: twelve places');
}
