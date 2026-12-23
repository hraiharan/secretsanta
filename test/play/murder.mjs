import * as M from '../../src/games/murder.js';
import { fitsCard, QUESTIONS } from '../../public/shared/murder.js';
const pick = (a, r) => a[Math.floor(r() * a.length)];
// how likely everybody is, from the cards on the board, your own cards and who came home with nothing. A card can be planted, so nothing is certain
export function suspects(v) {
  const cards = [...v.board, ...(v.hand || []).filter(c => !c.on)];
  return v.traits.map((_, i) => { if (v.out[i] || i === v.me) return -99; let x = 0; for (const c of cards) { const t = v.tested?.id === c.id ? v.tested.real : null; if (t === false) { if (fitsCard(c, v.traits, i)) x -= 9; } else if (!fitsCard(c, v.traits, i)) x -= t ? 9 : 2; }
    for (let r = 1; r <= v.went.length; r++) if (!v.board.some(c => c.of === i && c.round === r)) x += 0.35; return x; });
}
const top = (v, r, noise) => { const s = suspects(v).map(x => x + r() * noise); return s.indexOf(Math.max(...s)); };
const LINES = ['I found nothing at all', 'That card looks strange to me', 'Who was in the kitchen?', 'It was not me!', 'Look at the shoes', 'One of these cards is false'];
const bots = {
  minutes: 12,
  bot(v, r) {
    const me = v.me, P = v.phase;
    if (P === 'read') return !v.ready[me] && r() < 0.04 ? { k: 'ready' } : null;
    if (P === 'search') { if (v.room || r() > 0.05) return null; if (v.guilty && r() < 0.7) { const good = v.lies.map((c, i) => [i, v.traits.filter((_, j) => j !== me && fitsCard(c, v.traits, j)).length]).sort((a, b) => a[1] - b[1]); return { k: 'room', r: [pick(good.slice(0, 3), r)[0]], plant: true }; } const a = Math.floor(r() * 5); return { k: 'room', r: v.jobs[me] === 'bird' && !v.used && r() < 0.5 ? [a, (a + 1 + Math.floor(r() * 4)) % 5] : [a] }; }
    if (P === 'talk') {
      const o = v.open.find(x => x.to === me); if (o && r() < 0.05) return { k: 'answer', a: QUESTIONS[o.q].people ? 100 + top(v, r, 2) : Math.floor(r() * 3) };
      const c = v.hand.find(x => !x.on && (!v.guilty || !fitsCard(x, v.traits, me))); if (c && !v.ready[me] && r() < 0.03) return { k: 'pin', id: c.id };
      if (!v.used && v.jobs[me] === 'detective' && v.board.length > 2 && r() < 0.01) return { k: 'test', id: pick(v.board, r).id }; if (!v.used && v.jobs[me] === 'guard' && v.round > 1 && r() < 0.01) return { k: 'check', p: top(v, r, 2) };
      if (!v.asked && r() < 0.006) return { k: 'ask', p: top(v, r, 3), q: Math.floor(r() * 3) }; if (r() < 0.002) return { k: 'say', t: pick(LINES, r) }; return !c && !v.ready[me] && r() < 0.004 ? { k: 'ready' } : null;
    }
    return P === 'vote' && v.myVote === null && r() < 0.03 ? { k: 'vote', v: top(v, r, 2.5) } : null;
  },
  secret: (pub, s) => s.phase === 'show' || !!s.over || (!/"(who|guilty|hand|fake|fakes|planted|plant|lies|tested|checked|vote)":/.test(pub) && JSON.parse(pub).g.board.every(c => s.cards[c.id].on)),
};
export function checks({ ok, dice }) {
  const T0 = 1e6, make = (n, seed = 4) => { const s = M.create(n, dice(seed), T0); s.away = Array(n).fill(false); return s; }, step = (s, r) => M.tick(s, r, s.until), r = dice(8);
  for (let n = 4; n <= 10; n++) for (let k = 1; k < 9; k++) { const s = make(n, k * 7 + n); ok(s.traits.every((a, i) => s.traits.every((b, j) => i === j || a.filter((v, x) => v !== b[x]).length > 1)), `murder: ${n} people, all clearly different`); ok(s.piles.flat().every(c => fitsCard(c, s.traits, s.who)) && s.cards.every(c => fitsCard(c, s.traits, s.who)), 'murder: what is hidden in the house is true'); }
  let s = make(6); s.who = 0; s.jobs = ['judge', 'detective', 'bird', 'guard', 'neighbour', 'judge']; s.traits = [[0, 0, 0, 0], [1, 1, 1, 0], [2, 2, 2, 0], [0, 1, 2, 1], [1, 2, 0, 1], [2, 0, 1, 2]]; s.cards = []; s.piles = [[], [], [{ k: 'not', t: 2, v: 1 }], [], [{ k: 'alibi', p: 3 }]]; const does = (p, a) => M.act(s, p, a, r, s.until - 1000);
  ok(M.view(s, 0).guilty && !M.view(s, 1).guilty && !('guilty' in M.view(s, null)), 'murder: only the culprit knows'); ok(does(1, { k: 'room', r: [1] }), 'murder: no searching before it starts'); step(s, r);
  ok(!does(0, { k: 'room', r: [1], plant: true }) && !does(1, { k: 'room', r: [1], plant: true }) && !s.plant === false, 'murder: the culprit plants a card'); ok(does(1, { k: 'room', r: [1, 2] }) && !does(2, { k: 'room', r: [0, 3] }) && does(3, { k: 'room', r: [7] }), 'murder: two rooms are for the early bird'); const lie = s.lies[1];
  ok(s.lies.every(c => !fitsCard(c, s.traits, 0)), 'murder: planted cards are false'); ok(!JSON.stringify(M.view(s, 1)).includes('lies') && M.view(s, null).chosen[0] && M.view(s, null).went.length === 0, 'murder: nobody sees who plants, or where people are, while they choose'); step(s, r);
  const got = M.view(s, 1).hand[0]; ok(got && got.k === lie.k && !('fake' in got) && !M.view(s, 0).hand.length, 'murder: the next one in that room finds it, and it looks like any other card'); ok([0, 2, 3, null].every(p => !M.view(s, p).board.length && !(M.view(s, p).hand || []).length), 'murder: nobody else hears about a card in your hand');
  ok(does(2, { k: 'pin', id: got.id }) && does(1, { k: 'test', id: got.id }) && !does(1, { k: 'pin', id: got.id }) && M.view(s, null).board[0].of === 1, 'murder: you can only show your own cards'); ok(!does(1, { k: 'test', id: got.id }) && M.view(s, 1).tested.real === false && !JSON.stringify(M.view(s, 2)).includes('"real"') && does(1, { k: 'test', id: got.id }), 'murder: the detective tests one card, for themselves');
  ok(!does(3, { k: 'check', p: 1 }) && M.view(s, 3).checked.yes && !M.view(s, 1).checked && does(2, { k: 'check', p: 1 }), 'murder: the night guard checks one person'); ok(!does(3, { k: 'ask', p: 0, q: 1 }) && does(3, { k: 'ask', p: 1, q: 1 }) && does(1, { k: 'answer', a: 0 }) && does(0, { k: 'answer', a: 9 }) && !does(0, { k: 'answer', a: 0 }) && !s.open.length, 'murder: one question in each round, and only that person answers');
  step(s, r); step(s, r); step(s, r); step(s, r); step(s, r); ok(s.phase === 'vote' && s.round === 3, 'murder: three rounds, then the vote'); const end = JSON.stringify(s); for (const p of [1, 2, 3]) does(p, { k: 'vote', v: 0 }); does(0, { k: 'vote', v: 4 }); does(5, { k: 'vote', v: 4 }); ok(does(4, { k: 'vote', v: 4 }), 'murder: nobody votes for themselves'); step(s, r); step(s, r); ok(!s.caught && s.over.join() === '0', 'murder: three against two judges is not enough');
  s = JSON.parse(end); for (const p of [1, 2, 5]) does(p, { k: 'vote', v: 0 }); does(0, { k: 'vote', v: 4 }); does(3, { k: 'vote', v: 4 }); step(s, r); ok(s.caught && M.view(s, null).who === 0, 'murder: caught, and now everybody sees it'); step(s, r); ok(s.over.join() === '1,2,5', 'murder: everybody who voted right wins');
  s = make(5); M.quit(s, s.who, r, T0); ok(s.over.length === 4 && !s.over.includes(s.who), 'murder: a culprit who leaves has lost');
  for (const n of [4, 7, 10]) { let c = 0; const G = 60; for (let g = 0; g < G; g++) { const x = make(n, g * 31 + n), d = dice(g + 99); let now = T0; while (!x.over) { now += 250; if (now >= x.until) { M.tick(x, d, now); continue; } for (let p = 0; p < n; p++) { const a = this_bot(M.view(x, p), d); if (a) M.act(x, p, a, d, now); } } c += x.caught; } ok(c > G * 0.38 && c < G * 0.75, `murder: fair with ${n} people (caught ${c} of ${G})`); }
}
const this_bot = (v, r) => bots.bot(v, r);

export default bots;
