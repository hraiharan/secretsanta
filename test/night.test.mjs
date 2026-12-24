// node test/night.test.mjs — the rules of the Game night: points, ties, skipped games, and rounds that don't count.
import assert from 'node:assert/strict';
import * as N from '../src/night.js';
let checks = 0; const ok = (c, m) => { assert.ok(c, m); checks++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };

const rounds = { lava: 4, quiz: 0, golf: 2, cards: 0 }, known = (id) => Object.hasOwn(rounds, id), roundOf = (id) => rounds[id];
const begin = (...g) => N.start(g, known, roundOf).night, play = (n, id, played, won) => N.count(n, id, ++rounds[id], played, won, roundOf);

// ── choosing the games
ok(N.start(['lava'], known, roundOf).error, 'one game is not a Game night'); ok(N.start(['lava', 'lava'], known, roundOf).error, 'the same game twice is one game');
ok(N.start(['lava', '__proto__'], known, roundOf).error, 'only real games'); ok(N.start(null, known, roundOf).error && N.start('lava', known, roundOf).error, 'nonsense is refused');
ok(N.start(Array.from({ length: 9 }, (_, i) => 'g' + i), () => true, () => 0).error, 'nine games are too many'); eq(begin('lava', 'quiz').games, ['lava', 'quiz'], 'two are enough');

// ── a whole evening
let n = begin('lava', 'quiz', 'golf'); eq(N.current(n), 'lava', 'the first game is called');
ok(!N.count(n, 'lava', 4, ['a', 'b'], ['a'], roundOf), 'a round that was already going does not count'); ok(!play(n, 'cards', ['a', 'b'], ['a']), 'nor does another game'); eq(n.pts, {}, 'so nobody has points yet');
ok(play(n, 'lava', ['a', 'b', 'c'], ['a']), 'the first full round counts'); eq(n.pts, { a: 3, b: 1, c: 1 }, 'three for winning, one for playing'); eq(N.current(n), 'quiz', 'and the next game is called');
ok(!play(n, 'lava', ['a', 'b'], ['b']), 'playing the old game again changes nothing');
rounds.quiz++; ok(play(n, 'quiz', ['a', 'b', 'c'], []), 'a draw counts too'); eq(n.pts, { a: 4, b: 2, c: 2 }, 'and gives everybody one point');
ok(play(n, 'golf', ['b', 'c'], ['b', 'c']), 'a team can win together'); eq([n.state, N.current(n)], ['done', null], 'after the last game it is over'); eq(n.pts, { a: 4, b: 5, c: 5 }, 'the sums are right');
eq(N.champions(n).sort(), ['b', 'c'], 'the same points: two champions'); eq(N.standings(n).map(p => p.place), [1, 1, 3], 'and nobody is second'); ok(!play(n, 'golf', ['a'], ['a']) && !N.skip(n, roundOf) && !N.stop(n), 'nothing happens afterwards');

// ── a winner who is not in the list of people who stayed still gets the win, once
n = begin('lava', 'quiz'); play(n, 'lava', ['a'], ['a', 'b']); eq(n.pts, { a: 3, b: 3 }, 'no double points');

// ── skipping and stopping
n = begin('lava', 'quiz', 'golf'); N.skip(n, roundOf); eq([N.current(n), n.pts, N.counted(n)], ['quiz', {}, 0], 'a skipped game gives no points'); rounds.quiz += 3; ok(!N.count(n, 'quiz', n.after, ['a'], ['a'], roundOf), 'the round before does not count here either');
play(n, 'quiz', ['a', 'b'], ['b']); N.stop(n); eq([n.state, N.champions(n)], ['done', ['b']], 'stopping crowns whoever leads'); n = begin('lava', 'quiz'); N.skip(n, roundOf); N.skip(n, roundOf); eq([n.state, N.champions(n)], ['done', []], 'nothing played, nobody crowned');

// ── somebody is removed from the house
n = begin('lava', 'quiz'); play(n, 'lava', ['a', 'b', 'c'], ['a']); N.forget(n, 'a'); N.stop(n); eq([N.champions(n).sort(), n.log[0].won], [['b', 'c'], []], 'their points go too');

// ── what the page is sent: house slots, never ids
n = begin('lava', 'quiz'); play(n, 'lava', ['a', 'b', 'x'], ['b']); const slots = { a: 0, b: 7 }, v = N.view(n, (w) => slots[w] ?? null);
eq(v, { state: 'on', games: ['lava', 'quiz'], at: 1, played: 1, table: [{ slot: 7, pts: 3, wins: 1, place: 1 }, { slot: 0, pts: 1, wins: 0, place: 2 }], last: { id: 'lava', skipped: false, won: [7], got: [[0, 1], [7, 3]] }, champs: [] }, 'the view');
eq(N.view(null, () => null), null, 'no Game night, no view'); eq(JSON.parse(JSON.stringify(n)), n, 'it can be saved');
console.log(`night: ${checks} checks passed`);
