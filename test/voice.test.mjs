// node test/voice.test.mjs [http://127.0.0.1:8787]: the voice call of a game, as far as the house has to do with it (needs a running server and DEV_LOGIN=1):
// who may be in it, who hears of it, and that the notes between two phones never reach anybody else. The sound itself never passes the house.
import assert from 'node:assert/strict';
import { post, sleep, Client } from './client.mjs';
let checks = 0; const ok = (c, m) => { assert.ok(c, m); checks++; };
const host = await post('/auth/dev', { name: 'Hari' }), { code } = (await post('/api/rooms', { title: 'Call House', tz: -330 }, host.cookie)).json, P = [new Client('host', host.cookie)];
for (const name of ['Maya', 'Leo', 'Nina']) P.push(new Client(name, (await post('/auth/guest', { code, name, pin: '1234' })).cookie));
for (const p of P) await p.open(code); const [A, B, C, D] = P;       // A, B and C play cards, D is somewhere else in the house
const v = (m) => m.t === 'voice', ice = (m) => m.t === 'ice', sig = (m) => m.t === 'sig', err = (m) => m.t === 'err', on = (n) => (m) => v(m) && m.on.length === n, join = (c, mute) => c.send({ t: 'voice', op: 'join', id: 'cards', mute });
join(A); ok((await A.next(err)).text, 'no call before there is a game');
for (const p of [A, B, C]) p.send({ t: 'table', id: 'cards', op: 'sit' }); await C.next(m => m.t === 'table' && m.pub.seats.length === 3);
A.send({ t: 'table', id: 'cards', op: 'start' }); await D.next(m => m.t === 'table' && m.pub.phase === 'playing'); await sleep(200); P.forEach(p => p.clear());

join(A); const a = await A.next(ice); ok(a.id === 'cards' && a.key && a.servers[0].urls.length, 'who joins gets a key and the servers'); ok(!JSON.stringify(a).includes('TURN_KEY'), 'and no secrets');
ok((await B.next(on(1))).on[0][0] === 0 && (await C.next(on(1))).on[0][1] === a.key, 'the others in the game see that a call has started'); ok(await D.none(v), 'nobody else in the house does');
join(D); ok((await D.next(err)).text && await D.none(ice, 200), 'somebody who does not play cannot join');
join(B, true); const b = await B.next(ice); ok(b.key !== a.key && (await A.next(on(2))).on[1][2] === 1, 'the second one joins, muted'); B.send({ t: 'voice', op: 'mute', mute: false }); ok((await A.next(on(2))).on[1][2] === 0, 'and switches the microphone on');

// ── the notes between two phones
P.forEach(p => p.clear()); const note = { sdp: { type: 'offer', sdp: 'v=0' } };
A.send({ t: 'sig', from: a.key, to: b.key, d: note }); const s = await B.next(sig); ok(s.from === a.key && s.d.sdp.sdp === 'v=0', 'a note arrives'); ok(await C.none(sig, 300) && await D.none(sig, 0) && await A.none(sig, 0), 'only at the phone it is for');
C.send({ t: 'sig', from: a.key, to: b.key, d: note }); D.send({ t: 'sig', from: a.key, to: b.key, d: note }); A.send({ t: 'sig', from: b.key, to: b.key, d: note }); A.send({ t: 'sig', from: a.key, to: 'nobody', d: note }); A.send({ t: 'sig', from: a.key, to: b.key, d: 'x' }); A.send({ t: 'sig' });
ok(await B.none(sig, 400), 'nobody outside the call can send one, or pretend to be somebody else');
for (let i = 0; i < 400; i++) A.send({ t: 'sig', from: a.key, to: b.key, d: { i } }); await sleep(500); ok(B.msgs.filter(sig).length < 220, 'no flooding'); P.forEach(p => p.clear());

// ── coming and going
D.send({ t: 'voice', op: 'leave' }); D.send({ t: 'voice', op: 'mute', mute: true }); D.send({ t: 'voice' }); ok(await A.none(v, 300), 'odd messages do no harm');
B.close(); ok((await A.next(on(1))).on[0][1] === a.key, 'somebody who loses the connection is out of the call'); const w = (await B.open(code)).tables.find(x => x.id === 'cards'); ok(w.call.length === 1 && w.call[0][1] === a.key, 'and sees it again when they are back');
D.close(); await sleep(200); ok((await D.open(code)).tables.find(x => x.id === 'cards').call === undefined, 'others are not told, also not when they come in');
P.forEach(p => p.clear()); join(B); const b2 = await B.next(ice); await A.next(on(2)); ok(b2.key !== b.key, 'a new connection gets a new key'); join(C); await C.next(ice); await A.next(on(3)); P.forEach(p => p.clear());
C.send({ t: 'voice', op: 'leave' }); ok((await A.next(on(2))).on.every(x => x[0] !== 2) && (await C.next(on(2))).on.length === 2, 'leaving the call'); join(C); await A.next(on(3)); await sleep(100); P.forEach(p => p.clear());
C.send({ t: 'table', id: 'cards', op: 'leave' }); ok((await C.next(v)).on.length === 0 && (await A.next(on(2))).on.every(x => x[0] !== 2), 'who leaves the game is out of its call');
A.send({ t: 'sig', from: a.key, to: b2.key, d: note }); ok(await B.next(sig), 'the others go on talking'); P.forEach(p => p.clear());
B.send({ t: 'table', id: 'cards', op: 'leave' }); await A.next(m => m.t === 'table' && m.pub.phase === 'over'); ok((await A.next(on(1))).on[0][0] === 0, 'also when that ends the game'); A.send({ t: 'table', id: 'cards', op: 'leave' }); ok((await A.next(on(0))).on.length === 0, 'the last one is out too');
for (const p of P) p.close();
console.log(`voice: ${checks} checks passed`); process.exit(0);
