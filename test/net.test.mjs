// node test/net.test.mjs [http://127.0.0.1:8787]: losing the connection and coming back, against `npx wrangler dev`.
import assert from 'node:assert/strict';
import { BASE, WSB, sleep, post, Client } from './client.mjs';
let checks = 0; const ok = (c, m) => { assert.ok(c, m); checks++; };
const host = await post('/auth/dev', { name: 'Hari' }), code = (await post('/api/rooms', { title: 'Net House', tz: -330 }, host.cookie)).json.code;
const open = async (name, cookie, query = '') => { const c = new Client(name, cookie); const w = await c.open(code + query); return [c, w]; };
const [H] = await open('host', host.cookie);
const guest = (await post('/auth/guest', { code, name: 'Maya', pin: '1234' })).cookie;
let [G] = await open('maya', guest, '?tab=abc&n=1');

// the heartbeat: a plain 'ping' is answered with 'pong'
const pong = await new Promise((res) => { const ws = new WebSocket(`${WSB}/ws/${code}`, { headers: { cookie: host.cookie, origin: BASE } }); ws.onmessage = (e) => { if (e.data === 'pong') { ws.close(); res(true); } else ws.send('ping'); }; setTimeout(() => res(false), 4000); });
ok(pong, 'ping gets pong'); await sleep(300); const [H2] = await open('host', host.cookie);

// the same page connects again while its old connection still looks open (Wi-Fi → mobile data)
const [G2, w2] = await open('maya', guest, '?tab=abc&n=3'); await G.next(m => m.t === 'replaced'); ok(w2.t === 'welcome', 'the new connection gets the house');
const late = new WebSocket(`${WSB}/ws/${code}?tab=abc&n=2`, { headers: { cookie: guest, origin: BASE } });
const lateCode = await new Promise(r => { late.onclose = (e) => r(e.code); });
G2.send({ t: 'chat', text: 'still here' }); ok(lateCode === 4003 && (await G2.next(m => m.t === 'chat')).msg.text === 'still here' && G2.closed === undefined, 'a slow, older attempt does not throw the newer one out');
G = G2;

// coming back in every phase of a game
const table = (w, id) => w.tables.find(x => x.id === id);
const again = async (n) => { G.close(); await sleep(250); const [c, w] = await open('maya', guest, `?tab=abc&n=${n}`); G = c; return w; };
H2.send({ t: 'table', id: 'ladders', op: 'sit' }); G.send({ t: 'table', id: 'ladders', op: 'sit' }); await H2.next(m => m.t === 'table' && m.pub.seats.length === 2);
let w = await again(4); ok(!table(w, 'ladders')?.pub.seats.includes(w.you.slot), 'a waiting table: the chair is given up when the connection goes');
G.send({ t: 'table', id: 'ladders', op: 'sit' }); await H2.next(m => m.t === 'table' && m.pub.seats.length === 2); H2.send({ t: 'table', id: 'ladders', op: 'start' }); await H2.next(m => m.t === 'table' && m.pub.phase === 'playing');
w = await again(5); let t = table(w, 'ladders'); ok(t.pub.phase === 'playing' && t.mine && t.pub.ms > 0, 'a turn game: still in it, and the clock is running');
G.send({ t: 'table', id: 'ladders', op: 'leave' }); await H2.next(m => m.t === 'table' && m.pub.phase === 'over');
w = await again(6); ok(table(w, 'ladders').pub.phase === 'over' && table(w, 'ladders').pub.winners.length === 1, 'after the game: the result is there');
for (const id of ['ttt', 'sketch']) {
  H2.send({ t: 'table', id, op: 'sit' }); G.send({ t: 'table', id, op: 'sit' });
  if (id === 'sketch') { const third = (await post('/auth/guest', { code, name: 'Leo', pin: '1234' })).cookie, [L] = await open('leo', third); L.send({ t: 'table', id, op: 'sit' }); await H2.next(m => m.t === 'table' && m.id === id && m.pub.seats.length === 3); } else await H2.next(m => m.t === 'table' && m.id === id && m.pub.seats.length === 2);
  H2.send({ t: 'table', id, op: 'start' }); await H2.next(m => m.t === 'table' && m.id === id && m.pub.phase === 'playing');
  w = await again(id === 'ttt' ? 7 : 8); t = table(w, id); ok(t.pub.phase === 'playing' && t.mine && t.pub.ms > 0, `${id}, a live game: still in it`);
  // rubbish does not cost anybody the connection or the table
  for (const a of [{ k: 'pick', i: { toString: 1 } }, { k: 'guess', t: { toString: 1 } }, null]) G.send({ t: 'table', id, op: 'act', a });
  G.send({ t: 'table', id, op: { toString: 1 } }); G.send({ t: 'table', id: { toString: 1 }, op: 'sit' }); G.send({ t: 'chat', text: id });
  ok((await G.next(m => m.t === 'chat' && m.msg.text === id)) && G.closed === undefined, `${id}: still connected after rubbish`);
  G.send({ t: 'table', id, op: 'leave' }); await sleep(200);
}
for (const c of [H2, G]) c.close(); console.log(`net: ${checks} checks passed`); process.exit(0);
