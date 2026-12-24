// node test/banter.test.mjs [http://127.0.0.1:8787]: Vetti Pechu, the talk of the people in one game. The lines, who may say what, and
// (against a running server, needs DEV_LOGIN=1) that nobody outside the game ever gets a word of it.
import assert from 'node:assert/strict';
import * as T from '../src/games/tables.js';
import { MOODS, GAME_LINES, NO_TYPING, MAX, isReady, linesFor, meaning } from '../public/shared/banter.js';
import { tidy } from '../src/games/util.js';
import { post, sleep, Client } from './client.mjs';
let checks = 0; const ok = (c, m) => { assert.ok(c, m); checks++; };

// ── the lines
const said = (l) => (Array.isArray(l) ? l[0] : l), all = [...MOODS.flatMap(m => m.lines), ...Object.values(GAME_LINES).flat()];
ok(new Set(all.map(said)).size === all.length, 'no line twice');
ok(all.every(l => said(l).length <= MAX && tidy(said(l), MAX) === said(l)), 'every line arrives as it was written');
ok(Object.keys(T.GAMES).every(id => GAME_LINES[id]?.length >= 2) && Object.keys(GAME_LINES).every(id => T.GAMES[id]), 'every game has lines of its own');
ok(Object.keys(T.GAMES).every(id => linesFor(id).length >= 9 && linesFor(id).every(l => l && isReady(id, said(l)))), 'the first page is full, and the server knows every line on it');
ok(NO_TYPING.every(id => T.GAMES[id]), 'the games without typing exist');
ok(isReady('cards', 'Vada poche! 😭') && isReady('soccer', said(GAME_LINES.soccer[0])) && !isReady('cards', said(GAME_LINES.soccer[0])) && !isReady('constructor', 'x') && meaning('Vada poche! 😭') && !meaning('hello'), 'ready lines are known');

// ── who may talk
const dice = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const c = { now: 1e6, rng: dice(5), online: () => true }, table = (id, n) => { const t = T.newTable(id); for (let i = 0; i < n; i++) T.sit(t, 'p' + i); T.start(t, 'p0', c); return t; };
for (const id of Object.keys(T.GAMES)) { const t = table(id, T.GAMES[id].min); ok(T.talkers(t).length === T.GAMES[id].min && Array.isArray(T.publicView(t, () => 0, c.now).g.out), id + ': everybody who plays can talk'); ok(!JSON.stringify(T.publicView(t, () => 0, c.now)).includes('"talk"'), id + ': the talk is not in what everybody gets'); }
let t = T.newTable('cards'); T.sit(t, 'p0'); T.sit(t, 'p1');
ok(T.banter(t, 'p0', 'hi').error, 'no talk before the game starts');
T.start(t, 'p0', c); T.sit(t, 'late');
ok(T.banter(t, 'p0', '  hi \n you ').line.text === 'hi you' && T.banter(t, 'p1', 'x'.repeat(200)).line.text.length === MAX, 'typed lines are tidied and kept short');
ok(T.banter(t, 'late', 'hi').error && T.banter(t, 'nobody', 'hi').error && T.banter(t, 'p0', '   ').error && T.banter(t, 'p0', { a: 1 }).line.text === '[object Object]', 'not for who waits or watches');
for (let i = 0; i < 50; i++) T.banter(t, 'p0', 'line ' + i); ok(t.talk.length === 30 && t.talk.at(-1).text === 'line 49' && new Set(t.talk.map(l => l.n)).size === 30, 'only the last lines are kept');
t = table('cards', 3); T.leave(t, 'p2', c); ok(T.banter(t, 'p2', 'hi').error && !T.talkers(t).includes('p2'), 'who left hears nothing more'); T.sit(t, 'p2'); ok(!T.talkers(t).includes('p2'), 'also not when they sit down again before the next round');
T.leave(t, 'p1', c); ok(t.phase === 'over' && T.banter(t, 'p0', 'Good game!').line, 'the winner can still talk when the round is over'); T.start(t, 'p0', c); ok(!t.talk.length, 'the next round starts empty');
t = table('sketch', 3); ok(T.banter(t, 'p0', 'it is a banana').error && T.banter(t, 'p0', 'Vada poche! 😭').line, 'nobody can type the answer in a guessing game'); t.phase = 'over'; ok(T.banter(t, 'p0', 'it was a banana').line, 'after it they can type');
t = table('undercover', 4); t.g.dead[1] = true; ok(T.banter(t, 'p1', 'Vada poche! 😭').error && T.talkers(t).includes('p1'), 'who was voted out only listens'); t.phase = 'over'; ok(T.banter(t, 'p1', 'I told you').line, 'until the round is over');
t = T.newTable('golf'); T.sit(t, 'p0'); T.start(t, 'p0', c); ok(!T.talkers(t).length, 'nobody to talk to when you practise alone');

// ── against a running server
const host = await post('/auth/dev', { name: 'Hari' }), { code } = (await post('/api/rooms', { title: 'Talk House', tz: -330 }, host.cookie)).json, P = [new Client('host', host.cookie)];
for (const name of ['Maya', 'Leo', 'Nina']) P.push(new Client(name, (await post('/auth/guest', { code, name, pin: '1234' })).cookie));
for (const p of P) await p.open(code); const [A, B, C, D] = P;       // A and B play. C sits down when the game is already going, D watches on television
const talk = (m) => m.t === 'banter', playing = (m) => m.t === 'table' && m.id === 'cards' && m.pub.phase === 'playing';
A.send({ t: 'table', id: 'cards', op: 'sit' }); B.send({ t: 'table', id: 'cards', op: 'sit' }); await B.next(m => m.t === 'table' && m.pub.seats.length === 2);
A.send({ t: 'table', id: 'cards', op: 'start' }); await D.next(playing); C.send({ t: 'table', id: 'cards', op: 'sit' }); D.send({ t: 'watch', id: 'cards' }); await sleep(300); P.forEach(p => p.clear());
A.send({ t: 'banter', id: 'cards', text: 'Vada poche! 😭' }); const b = await B.next(talk); await A.next(talk); ok(b.id === 'cards' && b.line.p === 0 && b.line.text === 'Vada poche! 😭' && b.round === 1, 'the other player gets the line');
ok(await C.none(talk) && await D.none(talk), 'nobody else in the house does');
C.send({ t: 'banter', id: 'cards', text: 'let me in' }); D.send({ t: 'banter', id: 'cards', text: 'me too' }); ok((await C.next(m => m.t === 'err')).text && (await D.next(m => m.t === 'err')).text && await B.none(talk), 'and they cannot say anything either');
D.send({ t: 'banter', id: 'constructor', text: 'x' }); D.send({ t: 'banter' }); D.send({ t: 'banter', id: 'tennis', text: 'x' }); ok((await D.next(m => m.t === 'err')).text, 'odd messages do no harm');
for (let i = 0; i < 12; i++) B.send({ t: 'banter', id: 'cards', text: 'spam ' + i }); await sleep(500); ok(A.msgs.filter(talk).length <= 6 && B.msgs.some(m => m.t === 'err'), 'no flooding');
const listOf = (w) => w.tables.find(x => x.id === 'cards'); B.close(); await sleep(300); ok(listOf(await B.open(code)).talk[0].text === 'Vada poche! 😭', 'after reconnecting the lines are still there');
D.close(); await sleep(200); const w = listOf(await D.open(code)); ok(w.talk === undefined && !JSON.stringify(w).includes('Vada poche'), 'somebody outside the game does not get them that way');
for (const p of P) p.close();
console.log(`banter: ${checks} checks passed`); process.exit(0);
