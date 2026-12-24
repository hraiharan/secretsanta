// Simulated players for the live games. Each one gets only its own view, like a real phone, and says what it does next (or null).
import { stations, CRATE, HOW, PART, dish, heat } from '../public/shared/kitchen.js';
export const pickOf = (a, r) => a[Math.floor(r() * a.length)];

// Christmas Kitchen: a cook who looks at the tickets and does the next useful thing. Returns the station to go to.
export function cook(v, r, now) {
  const S = stations(v.map), at = (k) => S.filter(s => s.k === k), h = v.hold[v.me], it = (s) => v.st[s.i], free = (k) => at(k).filter(s => !it(s)), done = (x) => x && x.k !== 'plate' && ((x.s === 1 && x.k !== 'potato') || x.s === 2), any = (l) => (l.length ? pickOf(l, r).i : null);
  const wants = v.orders.map(o => o.parts), fits = (on) => wants.some(w => on.every(x => w.includes(x))), exact = (on) => wants.some(w => dish(w) === dish(on)), hot = [...at('o'), ...at('s')];
  if (h) {
    if (h.k === 'plate') {
      if (h.on.length && exact(h.on)) return any(at('=')); if (!h.on.length || !fits(h.on)) { if (h.on.length) return any(at('x')); }
      const more = [...at('b'), ...at('c'), ...hot].filter(s => it(s) && ((hot.includes(s) && heat(it(s), now) >= 1 && heat(it(s), now) < 2) || done(it(s))) && !h.on.includes(PART[it(s).k]) && fits([...h.on, PART[it(s).k]])); if (more.length) return any(more);
      return free('c').length ? any(free('c')) : h.on.length ? any(at('x')) : any(at('w'));
    }
    if (h.s === 3) return any(at('x')); if (done(h)) { const p = at('c').filter(s => it(s)?.k === 'plate' && !it(s).on.includes(PART[h.k]) && fits([...it(s).on, PART[h.k]])); return p.length ? any(p) : any(at('w')); }
    const to = h.k === 'dough' || h.k === 'turkey' ? free('o') : h.s === 1 ? free('s') : free('b'); if (to.length) return any(to); return h.s === 1 ? any(free('c')) ?? any(at('x')) : S.find(s => CRATE[s.k] === h.k).i;
  }
  const ready = hot.filter(s => it(s) && heat(it(s), now) >= 1); if (ready.length) return any(ready); const cut = at('b').filter(s => it(s) && it(s).s === 0); if (cut.length && r() < 0.8) return any(cut);
  const plate = at('c').filter(s => it(s)?.k === 'plate' && it(s).on.length && (exact(it(s).on) || r() < 0.15)); if (plate.length) return any(plate); const good = [...at('b'), ...at('c')].filter(s => (done(it(s)) && wants.some(w => w.includes(PART[it(s).k]))) || (it(s)?.k === 'potato' && it(s).s === 1 && free('s').length)); if (good.length) return any(good);
  const need = wants.flat(), have = [...v.st, ...v.hold].flatMap(x => (!x ? [] : x.k === 'plate' ? x.on : [PART[x.k]])); for (const x of have) { const i = need.indexOf(x); if (i >= 0) need.splice(i, 1); } if (!need.length) return null; return S.find(s => CRATE[s.k] === HOW[need[0]][0]).i;
}

// one move at a time for the games without a file in test/play/ (games.test.mjs and stuck.test.mjs both use them)
export const bots = {
  cards: (v, r) => (v.hand.length === 2 && !v.called[v.me] && r() < 0.6 ? { k: 'jingle' } : v.can.length ? { k: 'play', card: v.can[Math.floor(r() * v.can.length)], color: 'rgyb'[Math.floor(r() * 4)] } : { k: 'draw' }),
  bluff: (v, r) => { if (v.done !== null) return r() < 0.5 ? { k: 'ok' } : { k: 'bluff' }; if (v.last && r() < 0.25) return { k: 'bluff' }; const t = v.hand.filter(c => c % 13 === v.rank); return { k: 'play', cards: t.length ? t.slice(0, 4) : [v.hand[Math.floor(r() * v.hand.length)]] }; },
  memory: (v, r) => { const free = v.cards.map((c, i) => (v.owner[i] < 0 && (v.open.length === 2 || !v.open.includes(i)) ? i : -1)).filter(i => i >= 0); return { k: 'flip', i: free[Math.floor(r() * free.length)] }; },
  race: (v, r) => (v.moves.length ? { k: 'move', i: v.moves[Math.floor(r() * v.moves.length)] } : { k: 'roll' }),
  ladders: () => ({ k: 'roll' }),
};
export const live = {
  quiz: { bot: (v, r, now) => (v.phase === 'ask' && now >= v.from && v.mine === null && r() < 0.15 ? { k: 'a', i: Math.floor(r() * 4) } : null), secret: (p, s) => s.phase !== 'ask' || !p.includes('"right"'), minutes: 5 },
  sketch: { bot: (v, r) => (v.words && r() < 0.2 ? { k: 'pick', i: 1 } : v.phase === 'draw' && v.by !== v.me && !v.got[v.me] && r() < 0.03 ? { k: 'guess', t: r() < 0.3 ? live.sketch.word : 'no idea' } : null),
    peek: (s) => { live.sketch.word = s.word; }, secret: (p, s) => s.phase !== 'draw' || !p.includes(`"${s.word}"`), minutes: 13 },
  undercover: { bot: (v, r) => (v.dead[v.me] ? null : r() < 0.02 ? { k: 'say', t: 'hmm' } : v.phase === 'clue' && v.myClue === null && r() < 0.1 ? { k: 'clue', t: 'zz' + v.me } : v.phase === 'vote' && v.myVote === null && r() < 0.1 ? { k: 'vote', v: pickOf([-1, ...v.dead.map((d, i) => (d || v.out[i] || i === v.me ? null : i)).filter(i => i !== null)], r) } : null),
    secret: (p, s) => !!s.over || !(p.includes('"pair"') || p.includes('"odd":[') || p.includes('"word"')), minutes: 9 },
  traitor: { bot: (v, r) => {
    if (v.dead[v.me]) return null; const up = v.dead.map((d, i) => (d || v.out[i] ? null : i)).filter(i => i !== null);
    if (v.phase === 'team' && v.cap === v.me && r() < 0.1) return { k: 'team', who: up.sort(() => r() - 0.5).slice(0, v.need) };
    if (v.phase === 'job' && v.team.includes(v.me) && v.myJob === null && r() < 0.15) return { k: 'job', bad: v.traitor && r() < 0.8 };
    return v.phase === 'vote' && v.myVote === null && r() < 0.1 ? { k: 'vote', v: pickOf([-1, ...up.filter(i => i !== v.me)], r) } : null;
  }, secret: (p, s) => !!s.over || !(p.includes('"bad":[') || p.includes('"traitor":')), minutes: 14 },
  ttt: { bot: (v, r) => { const m = v.matches.find(x => x.won === null && x.ab[x.turn] === v.me); if (!m || m.again || v.phase !== 'play' || r() < 0.6) return null; return { k: 'mark', i: pickOf(m.board.map((c, i) => (c === null || i === m.gone ? i : -1)).filter(i => i >= 0), r) }; }, minutes: 8 },
  kitchen: { bot: (v, r, now) => { if (now < v.t0 || r() > 0.22) return null; const i = cook(v, r, now); return i === null ? null : { k: 'use', i }; }, soft: true, minutes: 4 },
  chairs: { bot: (v, r) => { const free = v.seat.map((x, i) => (x === null ? i : -1)).filter(i => i >= 0); return v.phase === 'grab' && v.up[v.me] && !v.seat.includes(v.me) && free.length && r() < 0.25 ? { k: 'sit', i: pickOf(free, r) } : null; },
    secret: (p, s) => s.phase !== 'walk' || !(p.replace(/"now":\d+/, '').includes(String(Math.floor(s.stop))) || p.includes('"stop":') || p.includes('"trick":') || !p.includes('"ms":0')), minutes: 4.5 },
  snowfight: { bot: (v, r, now) => (now < v.t0 || r() > 0.12 ? null : r() < 0.1 ? { k: 'gift', i: Math.floor(r() * 24) } : { k: 'hit', by: Math.floor(r() * v.hp.length), big: r() < 0.1 }), minutes: 2.8 },
  wacky: { bot: (v, r, now) => (v.phase === 'run' && now > v.t0 && v.fin[v.me] === null ? (r() < 0.004 ? { k: 'fin' } : r() < 0.01 ? { k: 'door', i: Math.floor(r() * 30) } : null) : null), minutes: 6.5 },
  lava: { bot: (v, r, now) => (v.phase === 'run' && now > v.t0 && v.fell[v.me] === null ? (r() < 0.004 ? { k: 'fell' } : r() < 0.02 ? { k: 'gift', i: Math.floor(r() * 6) } : null) : null), minutes: 6 },
};
