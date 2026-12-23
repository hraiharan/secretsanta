// node test/games.test.mjs: plays whole games of everything in the Game Hall and the tower with seeded dice.
// node test/games.test.mjs whoami bomb: only these games. A live game that is not in the list below keeps its bot in test/play/<id>.mjs:
//   export default { bot(view, random, now) → a move or null, minutes: the longest it may take, secret?(public JSON, state), peek?(state), soft? }
//   export function checks({ ok, dice }) { … }      single rules of that game
import assert from 'node:assert/strict';
import * as T from '../src/games/tables.js';
import * as jingle from '../src/games/jingle.js';
import * as bluff from '../src/games/bluff.js';
import * as memory from '../src/games/memory.js';
import * as race from '../src/games/race.js';
import * as sketch from '../src/games/sketch.js';
import * as traitor from '../src/games/traitor.js';
import * as undercover from '../src/games/undercover.js';
import * as ttt from '../src/games/ttt.js';
import * as kitchen from '../src/games/kitchen.js';
import { cook, pickOf } from './bots.mjs';
let checks = 0; const ok = (c, m) => { assert.ok(c, m); checks++; };
const dice = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const cards = (s) => s.hands.flat().length + s.draw.length + s.pile.length + 1;

// ── Jingle Cards: single rules
{
  const rng = dice(1), base = (n = 3) => Object.assign(jingle.create(n, rng), { turn: 0, dir: 1, top: 'r5', color: 'r' });
  ok(jingle.create(4, rng).hands.every(h => h.length === 7), 'seven cards each');
  let s = base(); s.hands[0] = ['g3', 'r7', 'b5', 'wF', 'y1'];
  ok(jingle.act(s, 1, { k: 'draw' }, rng), 'not your turn'); ok(jingle.act(s, 0, { k: 'play', card: 'g3' }, rng), 'no match'); ok(jingle.act(s, 0, { k: 'play', card: 'b9' }, rng), 'not your card');
  ok(jingle.act(s, 0, { k: 'play', card: 'wF' }, rng), 'a wild needs a colour');
  ok(!jingle.act(s, 0, { k: 'play', card: 'b5' }, rng) && s.color === 'b' && s.turn === 1, 'same number changes the colour');
  s = base(); s.hands[0] = ['rS', 'r1', 'r2']; jingle.act(s, 0, { k: 'play', card: 'rS' }, rng); ok(s.turn === 2, 'skip');
  s = base(); s.hands[0] = ['rR', 'r1', 'r2']; jingle.act(s, 0, { k: 'play', card: 'rR' }, rng); ok(s.turn === 2 && s.dir === -1, 'reverse');
  s = base(2); s.hands[0] = ['rR', 'r1', 'r2']; jingle.act(s, 0, { k: 'play', card: 'rR' }, rng); ok(s.turn === 0, 'reverse with two people skips');
  s = base(); s.hands[0] = ['rD', 'r1', 'r2']; jingle.act(s, 0, { k: 'play', card: 'rD' }, rng); ok(s.turn === 2 && s.hands[1].length === 9, 'draw two');
  s = base(); s.hands[0] = ['wF', 'r1', 'r2']; jingle.act(s, 0, { k: 'play', card: 'wF', color: 'g' }, rng); ok(s.turn === 2 && s.hands[1].length === 11 && s.color === 'g', 'draw four');
  s = base(); s.hands[0] = ['r1', 'g2']; jingle.act(s, 0, { k: 'play', card: 'r1' }, rng); ok(s.risk === 0, 'forgot to say Jingle');
  ok(!jingle.act(s, 2, { k: 'catch' }, rng) && s.hands[0].length === 3, 'caught: two cards'); ok(jingle.act(s, 1, { k: 'catch' }, rng), 'only once');
  s = base(); s.hands[0] = ['r1', 'g2']; ok(!jingle.act(s, 0, { k: 'jingle' }, rng), 'jingle'); jingle.act(s, 0, { k: 'play', card: 'r1' }, rng); ok(s.risk === null, 'safe after saying it');
  s = base(); s.hands[0] = ['r1']; jingle.act(s, 0, { k: 'play', card: 'r1' }, rng); ok(s.over[0] === 0, 'last card wins');
}
// ── Bluff: single rules
{
  const rng = dice(2), base = () => Object.assign(bluff.create(3, rng), { turn: 0, rank: 0, hands: [[0, 5, 6], [1, 7], [2, 8]] });
  let s = base(); ok(bluff.act(s, 0, { k: 'play', cards: [1] }), 'not your card'); ok(bluff.act(s, 0, { k: 'play', cards: [] }), 'play something');
  bluff.act(s, 0, { k: 'play', cards: [5] }); ok(!('cards' in bluff.view(s, 1).last) && s.turn === 1 && s.rank === 1, 'the claim stays face down');
  bluff.act(s, 2, { k: 'bluff' }); ok(s.hands[0].length === 3 && s.shown.lie, 'a liar takes the pile');
  s = base(); bluff.act(s, 0, { k: 'play', cards: [0] }); ok(bluff.act(s, 0, { k: 'bluff' }), 'not your own'); bluff.act(s, 1, { k: 'bluff' }); ok(s.hands[1].length === 3 && s.turn === 1, 'a wrong call takes the pile');
  s = base(); s.hands[0] = [0]; bluff.act(s, 0, { k: 'play', cards: [0] }); ok(!s.over && bluff.act(s, 1, { k: 'play', cards: [1] }), 'last card must be believed or called');
  bluff.act(s, 1, { k: 'ok' }); ok(s.over[0] === 0, 'believed: wins');
  s = base(); s.hands[0] = [5]; bluff.act(s, 0, { k: 'play', cards: [5] }); bluff.act(s, 1, { k: 'bluff' }); ok(!s.over && s.hands[0].length === 1, 'caught on the last card');
}
// ── Memory + Snowman Dash: single rules
{
  const s = memory.create(2, dice(3)); s.turn = 0; const a = 0, b = s.deck.indexOf(s.deck[0], 1), c = s.deck.findIndex(x => x !== s.deck[0]);
  memory.act(s, 0, { k: 'flip', i: a }); ok(memory.act(s, 0, { k: 'flip', i: a }), 'same card twice'); memory.act(s, 0, { k: 'flip', i: b }); ok(s.score[0] === 1 && s.turn === 0, 'a pair: go again');
  const d = s.deck.findIndex((x, i) => x !== s.deck[c] && s.owner[i] < 0); memory.act(s, 0, { k: 'flip', i: c }); memory.act(s, 0, { k: 'flip', i: d }); ok(s.turn === 1 && memory.view(s).cards[c] !== null, 'a miss stays up for a moment');
  const r = race.create(2, dice(4)), roll = (x) => () => (x - 0.5) / 6; r.turn = 0;
  race.act(r, 0, { k: 'roll' }, roll(3)); ok(r.turn === 1, 'stuck without a 6'); race.act(r, 1, { k: 'roll' }, roll(6)); ok(r.men[1][0] === 0 && r.turn === 1, 'a 6 brings one out and rolls again');
  r.men[1] = [3, -1, -1, -1]; r.men[0] = [27, -1, -1, -1]; r.turn = 0; r.sixes = 0; race.act(r, 0, { k: 'roll' }, roll(2)); ok(r.men[1][0] === -1 && r.turn === 0, 'landing on someone sends them back');
  r.men[0] = [54, -1, -1, -1]; race.act(r, 0, { k: 'roll' }, roll(5)); ok(r.men[0][0] === 54, 'exact roll to get home');
}
// ── whole games at a table, with bots, shouts, time-outs and people leaving
const bots = {
  cards: (v, r) => (v.hand.length === 2 && !v.called[v.me] && r() < 0.6 ? { k: 'jingle' } : v.can.length ? { k: 'play', card: v.can[Math.floor(r() * v.can.length)], color: 'rgyb'[Math.floor(r() * 4)] } : { k: 'draw' }),
  bluff: (v, r) => { if (v.done !== null) return r() < 0.5 ? { k: 'ok' } : { k: 'bluff' }; if (v.last && r() < 0.25) return { k: 'bluff' }; const t = v.hand.filter(c => c % 13 === v.rank); return { k: 'play', cards: t.length ? t.slice(0, 4) : [v.hand[Math.floor(r() * v.hand.length)]] }; },
  memory: (v, r) => { const free = v.cards.map((c, i) => (v.owner[i] < 0 && (v.open.length === 2 || !v.open.includes(i)) ? i : -1)).filter(i => i >= 0); return { k: 'flip', i: free[Math.floor(r() * free.length)] }; },
  race: (v, r) => (v.moves.length ? { k: 'move', i: v.moves[Math.floor(r() * v.moves.length)] } : { k: 'roll' }),
  ladders: () => ({ k: 'roll' }),
};
const only = process.argv.slice(2), ids = Object.keys(T.GAMES).filter(i => !only.length || only.includes(i)), stats = {};
for (const id of ids.filter(i => !T.GAMES[i].live)) for (let seed = 1; seed <= 60; seed++) {
  const G = T.GAMES[id], rng = dice(seed * 77), n = G.min + seed % (G.max - G.min + 1), t0 = T.newTable(id); let t = t0;
  const c = { now: 1000, rng, online: () => true };
  if (G.min > 1) { T.sit(t, 'p0'); ok(T.start(t, 'p0', c).error, `${id}: too few people`); }
  for (let i = 0; i < n; i++) T.sit(t, 'p' + i);
  if (n === G.max) ok(T.sit(t, 'extra').error, `${id}: full`);
  ok(T.start(t, 'stranger', c).error && !T.start(t, 'p0', c).error, `${id}: starts`);
  let steps = 0;
  while (t.phase === 'playing' && steps++ < 40000) {
    t = JSON.parse(JSON.stringify(t));                                    // it must survive being saved
    c.now += 3000; const who = t.players[t.g.turn], v = T.privateView(t, who, c.now), pub = JSON.stringify(T.publicView(t, w => +w.slice(1), c.now));
    assert.ok(!pub.includes('"hand"') && !pub.includes('"hands"') && !pub.includes('"deck"') && !pub.includes('"can"'), `${id}: public view leaks`);
    if (steps === 30 && seed % 5 === 0) { T.leave(t, who, c); continue; }
    if (steps % 41 === 0) { c.now = t.deadline + 1; T.timeout(t, c); continue; }
    const r = T.act(t, who, bots[id](v, rng), c); assert.ok(!r.error, `${id} seed ${seed}: ${r.error}`);
    if (id === 'cards') assert.equal(cards(t.g), n > 6 ? 224 : 112, 'no card is lost');
    if (id === 'bluff') assert.equal(t.g.hands.flat().length + t.g.pile.length, n > 6 ? 104 : 52, 'no card is lost');
  }
  ok(t.phase === 'over' && t.winners.length >= 1, `${id} seed ${seed} with ${n} people finishes (${steps} steps)`);
  (stats[id] ||= []).push(steps);
  ok(!T.start(t, t.seats[0], c).error || t.seats.length < G.min, `${id}: play again`);
}
if (stats.ladders) { const avg = stats.ladders.reduce((a, b) => a + b, 0) / stats.ladders.length; ok(avg > 20 && avg < 75, `ladders: about ${avg.toFixed(0)} rolls in a game`); }

// ── live games: everybody acts whenever they like, phones drop out and come back, somebody leaves for good, and the clock keeps going.
// Each bot gets only its own view and returns a move, or nothing. secret(pub JSON, state) checks that the public view gives nothing away.
const live = {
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
for (const id of ids) if (T.GAMES[id].live && !live[id]) { const m = await import(`./play/${id}.mjs`); live[id] = m.default; m.checks?.({ ok, dice }); }
const minutes = {};
function playLive(id, seed, { idle = false } = {}) {
  const G = T.GAMES[id], L = live[id], rng = dice(seed * 131 + 7), n = G.min + seed % (G.max - G.min + 1), gone = new Set(); let t = T.newTable(id);
  const c = { now: 1e6, rng, online: (w) => !gone.has(w) };
  for (let i = 0; i < n; i++) T.sit(t, 'p' + i);
  for (const [k, list] of Object.entries(G.options || {})) ok(!T.choose(t, 'p0', k, list[seed % list.length], c).error && T.choose(t, 'p0', k, 'nonsense', c).error, `${id}: option ${k}`);
  ok(!T.start(t, 'p0', c).error, `${id}: starts with ${n}`);
  const t0 = c.now; let steps = 0;
  while (t.phase === 'playing' && steps++ < 60000) {
    t = JSON.parse(JSON.stringify(t)); c.now += 150 + Math.floor(rng() * 250);
    if (c.now >= t.deadline) { const r = T.timeout(t, c); assert.ok(r && (t.phase !== 'playing' || t.deadline > c.now), `${id} seed ${seed}: the clock moves on (${t.g?.phase})`); if (t.phase !== 'playing') break; }
    else assert.equal(T.timeout(t, c), null, 'not before its time');
    L.peek?.(t.g); const pub = JSON.stringify(T.publicView(t, w => +w.slice(1), c.now)); assert.ok(!L.secret || L.secret(pub, t.g), `${id} seed ${seed}: the public view gives a secret away in ${t.g.phase}`);
    assert.ok(pub.length < 9000, `${id}: ${pub.length} characters is too much to send every time`);
    if (idle) continue;
    if (seed % 3 === 0 && rng() < 0.01) { const w = 'p' + Math.floor(rng() * n); if (gone.has(w)) gone.delete(w); else gone.add(w); T.presence(t, c); if (t.phase !== 'playing') break; }
    if (seed % 5 === 0 && steps === 60) { const w = pickOf(t.players, rng); T.leave(t, w, c); if (t.phase !== 'playing') break; }
    for (const w of t.players) {
      if (gone.has(w) || t.phase !== 'playing') continue; const v = T.privateView(t, w, c.now); if (!v) continue;
      const a = L.bot(v, rng, c.now); if (a) { const r = T.act(t, w, a, c); assert.ok(!r.error || L.soft, `${id} seed ${seed} ${JSON.stringify(a)}: ${r.error}`); if (r.error) L.bad = (L.bad || 0) + 1; else L.good = (L.good || 0) + 1; if (t.phase === 'playing') L.peek?.(t.g); }
    }
  }
  const took = (c.now - t0) / 60000; ok(t.phase === 'over' && Array.isArray(t.winners), `${id} seed ${seed} with ${n} people finishes${idle ? ' without anybody touching it' : ''}`);
  ok(took < (idle ? 25 : L.minutes), `${id} seed ${seed} with ${n} people took ${took.toFixed(1)} minutes`); if (!idle) (minutes[id] ||= []).push(took);
  T.act(t, 'p0', { k: 'say', t: 'x' }, c); ok(T.act(t, 'p0', {}, c).error, `${id}: nothing to do after the end`);
  gone.clear(); return t;
}
for (const id of ids.filter(i => T.GAMES[i].live)) {
  ok(live[id], `${id} has a test bot`); for (let seed = 1; seed <= 40; seed++) playLive(id, seed); playLive(id, 3, { idle: true }); playLive(id, 8, { idle: true });
  const G = T.GAMES[id], t = T.newTable(id), c = { now: 5, rng: dice(4), online: () => true }; for (let i = 0; i < G.max; i++) T.sit(t, 'p' + i); ok(T.sit(t, 'extra').error, `${id}: full`);
  const one = T.newTable(id); T.sit(one, 'p0'); const r = T.start(one, 'p0', c); ok(G.solo ? !r.error && one.players.length === 1 : r.error, `${id}: ${G.solo ? 'can be practised alone' : 'needs friends'}`);
  // rubbish from a hacked page must never break a game
  const g = T.newTable(id); for (let i = 0; i < G.min; i++) T.sit(g, 'p' + i); T.start(g, 'p0', c);
  for (const a of [null, 5, 'x', {}, { k: 'pick', i: -1 }, { k: 'guess' }, { k: 'guess', t: {} }, { k: 'team', who: 'all' }, { k: 'team', who: [99, -3] }, { k: 'vote', v: 99 }, { k: 'vote' }, { k: '__proto__' }, { k: 'mark', i: 1e9 }, { k: 'a', i: '1' }, { k: 'gift', i: -2 }]) for (let i = 0; i < G.min; i++) { T.act(g, 'p' + i, a, c); JSON.stringify(g); }
  for (const a of [null, [], ['x'], [NaN], [1, 2, 1e9], Array(500).fill(1), {}]) ok(T.relay(g, 'p0', a, c) === -1, `${id}: bad fast messages stop here`);
}
console.log('minutes per game: ' + Object.entries(minutes).map(([k, l]) => `${k} ${(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1)} (max ${Math.max(...l).toFixed(1)})`).join(' · '));
// ── Draw & Guess: the word is safe, near misses stay private, quick guesses score more
{
  const rng = dice(12), s = sketch.create(4, rng, 0, { pack: 'everyday' }); s.words = ['umbrella', 'kite', 'robot']; const a = sketch.artist(s), [b, d, e] = [0, 1, 2, 3].filter(i => i !== a);
  ok(sketch.act(s, b, { k: 'pick', i: 0 }, rng, 10), 'only the artist picks'); sketch.act(s, a, { k: 'pick', i: 0 }, rng, 10); ok(s.word === 'umbrella' && sketch.view(s, a).word === 'umbrella' && !sketch.view(s, b).word && sketch.view(s, b).mask === '________', 'the word is secret');
  sketch.act(s, b, { k: 'guess', t: 'Umbrela' }, rng, 500); ok(sketch.view(s, b).near && !sketch.view(s, d).near && !s.chat.length, 'a near miss is only shown to you');
  sketch.act(s, b, { k: 'guess', t: ' the UMBRELLA! ' }, rng, 1000); sketch.act(s, d, { k: 'guess', t: 'umbrella' }, rng, 40000); ok(s.got[b] === 1 && s.score[b] > s.score[d] && s.score[d] > 0, 'faster is better'); ok(sketch.act(s, a, { k: 'guess', t: 'umbrella' }, rng, 41000), 'the artist cannot guess');
  ok(sketch.relay(s, a, [1, 3, 5, 10, 10, 20, 20]) && sketch.relay(s, a, [2, 30, 30]) && !sketch.relay(s, b, [2, 1, 1]), 'only the artist draws'); ok(sketch.extra(s).ink[0].length === 8, 'the drawing is kept for people who come later');
  sketch.act(s, e, { k: 'guess', t: 'umbrella' }, rng, 42000); ok(s.phase === 'show' && s.score[a] === 200, 'everybody got it: the artist gets full points');
}
// ── Secret Traitor and Undercover: who wins when
{
  const rng = dice(5), s = traitor.create(5, rng, 0); s.bad = [2]; for (const p of [0, 1, 2, 3, 4]) ok(!!traitor.view(s, p).bad === (p === 2), 'only a traitor knows who the traitors are');
  s.jobs = [{ ok: true, sab: 0, team: [0, 1] }, { ok: true, sab: 0, team: [0, 1] }]; s.phase = 'job'; s.team = [0, 1]; ok(traitor.act(s, 0, { k: 'job', bad: true }, rng, 5), 'a good elf cannot sabotage'); traitor.act(s, 0, { k: 'job' }, rng, 5); traitor.act(s, 1, { k: 'job' }, rng, 5);
  traitor.tick(s, rng, 10); traitor.tick(s, rng, 20); ok(s.win === 'good' && s.over.join() === '0,1,3,4', 'three jobs done: the good elves win');
  const z = traitor.create(5, rng, 0); z.bad = [2]; z.phase = 'vote'; for (const p of [0, 1, 3]) traitor.act(z, p, { k: 'vote', v: 2 }, rng, 5); traitor.act(z, 2, { k: 'vote', v: 0 }, rng, 5); traitor.tick(z, rng, 9); ok(z.dead[2] && z.last.bad, 'more than half vote for the traitor'); traitor.tick(z, rng, 10); ok(z.win === 'good', 'the last traitor is caught');
  const u = undercover.create(4, rng, 0); u.odd = [3]; undercover.tick(u, rng, 1); ok(undercover.act(u, 0, { k: 'clue', t: 'my ' + u.pair[0] }, rng, 2), 'a clue cannot contain the word');
  for (const p of [0, 1, 2, 3]) undercover.act(u, p, { k: 'clue', t: 'zz' }, rng, 2); undercover.tick(u, rng, 3); for (const p of [0, 1, 2]) undercover.act(u, p, { k: 'vote', v: 3 }, rng, 4); undercover.act(u, 3, { k: 'vote', v: 0 }, rng, 4); undercover.tick(u, rng, 5); undercover.tick(u, rng, 6); ok(u.team === 'same' && u.over.join() === '0,1,2', 'the odd one out is caught');
}
// ── Tic-Tac-Toe: a draw goes to the tie-break, where marks disappear
{
  const rng = dice(3), s = ttt.create(2, rng, 0), m = s.matches[0]; m.turn = 0; m.first = 0; let now = 1; for (const i of [0, 1, 2, 4, 3, 5, 7, 6, 8]) ok(!ttt.act(s, m.ab[m.turn], { i }, rng, now += 10), 'mark'); ok(m.drawn, 'a draw');
  now = m.again; ttt.tick(s, rng, now); ok(m.fade && m.board.every(x => x === null), 'tie-break'); const f = m.turn; for (const i of [0, 4, 8, 1, 5, 7]) ttt.act(s, m.ab[m.turn], { i }, rng, now += 10);
  ok(m.turn === f ? m.won !== null || m.line || m.gone === 0 : true, 'the oldest mark is about to go'); if (!m.line) { ttt.act(s, m.ab[m.turn], { i: 2 }, rng, now += 10); ok(m.board[0] === null, 'only three marks stay'); }
}
// two silent turns in a row and you are out; the last one left wins
{
  const t = T.newTable('race'), c = { now: 0, rng: dice(9), online: () => true }; T.sit(t, 'a'); T.sit(t, 'b'); T.start(t, 'a', c);
  let i = 0; while (t.phase === 'playing' && i++ < 10) { c.now = t.deadline; T.timeout(t, c); } ok(t.phase === 'over', 'nobody plays: the game ends by itself');
}
console.log(`games: ${checks} checks passed`);
