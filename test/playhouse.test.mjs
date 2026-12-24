// node test/playhouse.test.mjs [http://127.0.0.1:8787] — runs against `npx wrangler dev` (needs DEV_LOGIN=1 in .dev.vars).
// A games house: building one, turning a Secret Santa house into one and back, how it looks, and whole Game nights.
import assert from 'node:assert/strict';
import { PAY } from '../public/shared/shop.js';
import { BASE, sleep, post, Client } from './client.mjs';
let checks = 0; const ok = (c, m) => { assert.ok(c, m); checks++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
const is = (t, f = () => true) => (m) => m.t === t && f(m), host = await post('/auth/dev', { name: 'Hari' });
const build = async (s) => (await post('/api/rooms', { tz: -330, ...s }, host.cookie)).json.code, info = async (code) => (await (await fetch(`${BASE}/api/rooms/${code}`)).json()).room;
const come = async (code, name, all = []) => { const r = await post('/auth/guest', { code, name, pin: '1234' }), c = new Client(name, r.cookie); c.status = r.status; if (r.status === 200) c.w = await c.open(code); all.push(c); return c; };

const quiet = (c, f, ms) => { c.clear(); return c.none(f, ms); };          // nothing like that arrives from now on

// a quick game of tic-tac-toe between two people, which w wins
async function win(w, l) {
  const slot = w.w.you.slot, at = (f, ms = 9000) => l.next(is('table', m => m.id === 'ttt' && f(m.pub)), ms);
  for (const c of [w, l]) { c.send({ t: 'table', id: 'ttt', op: 'sit' }); await sleep(80); } w.clear(); l.clear(); w.send({ t: 'table', id: 'ttt', op: 'start' }); let p = (await at(q => q.phase === 'playing')).pub;
  for (let n = 0; p.phase === 'playing' && n < 60; n++) {
    if (p.g.phase !== 'play' || p.g.matches[0].won !== null || p.g.matches[0].again) { p = (await at(q => q.phase !== 'playing' || (q.g.phase === 'play' && q.g.matches[0].won === null && !q.g.matches[0].again))).pub; continue; }
    const m = p.g.matches[0], b = m.board, who = m.ab[m.turn], mine = p.players[who] === slot, line = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]], me = m.ab.indexOf(p.players.indexOf(slot));
    const free = b.map((v, i) => (v === null ? i : -1)).filter(i => i >= 0), full = (i, s) => line.some(L => L.includes(i) && L.every(k => k === i || b[k] === s));
    const i = mine ? free.find(i => full(i, me)) ?? free.find(i => full(i, 1 - me)) ?? free[0] : free.find(i => !full(i, 1 - me) && !full(i, me)) ?? free.find(i => !full(i, 1 - me)) ?? free[0];
    l.clear(); (mine ? w : l).send({ t: 'table', id: 'ttt', op: 'act', a: { i } }); p = (await at(q => q.phase !== 'playing' || q.g.phase !== 'play' || q.g.matches[0].board.join() !== b.join() || q.g.matches[0].won !== null)).pub;
  }
  eq(p.winners, [slot], 'the right one wins'); return p;
}

// ── building one
const code = await build({ kind: 'games', title: 'Play Place', look: 'green', budget: '' }), card = await info(code);
ok(card.kind === 'games' && card.look === 'green' && card.title === 'Play Place', 'a games house in the green look');
eq((({ kind, look }) => [kind, look])(await info(await build({ title: 'Old way' }))), ['santa', 'snow'], 'without a kind it is a Secret Santa house');
eq((({ kind, look, title }) => [kind, look, title])(await info(await build({ kind: 'castle', look: 'lava' }))), ['santa', 'snow', 'Our Secret Santa'], 'nonsense becomes the normal house');
ok((await info(await build({ kind: 'games' }))).title === 'Our games house', 'a name of its own');
const page = await (await fetch(`${BASE}/h/${code}`)).text(); ok(/invite-garden\.jpg/.test(page) && /Play Place/.test(page), 'the invite link shows a games house, in its own look');
ok(/invite-games\.jpg/.test(await (await fetch(`${BASE}/h/${await build({ kind: 'games' })}`)).text()), 'a snowy one shows snow');
for (const f of ['invite-games', 'invite-garden']) { const r = await fetch(`${BASE}/${f}.jpg`); ok(r.ok && /jpeg/.test(r.headers.get('content-type')) && (await r.arrayBuffer()).byteLength < 300000, `${f} is there, and small enough for WhatsApp`); } ok(!/og:(title|description)" content="[^"]*Secret Santa/i.test(page), 'and does not talk about Secret Santa');

const H = new Client('host', host.cookie); H.w = await H.open(code); const A = await come(code, 'Asha'), B = await come(code, 'Ben');
ok(H.w.room.phase === 'lobby' && H.w.night === null && H.w.champs.length === 0, 'an empty trophy shelf');
for (const m of [{ t: 'draw' }, { t: 'drop', kind: 'note', to: 'all', text: 'hi', L: 0, x: 1, z: 6 }]) { H.clear(); H.send(m); ok(/games house|Secret Santa house/.test((await H.next(is('err'))).text), `${m.t} is refused`); }
H.send({ t: 'settings', s: { kind: 'santa', look: 'snow', title: 'Play Place 2' } }); const r1 = (await A.next(is('room'))).room; ok(r1.kind === 'games' && r1.look === 'snow' && r1.title === 'Play Place 2', 'the settings change the look, never the kind');
A.send({ t: 'settings', s: { look: 'green' } }); ok(await quiet(B, is('room')), 'a guest can not change the look');
H.send({ t: 'music', song: 8 }); ok((await A.next(is('music'))).song === 8, 'the gramophone has more tunes'); H.send({ t: 'music', song: 99 }); ok((await A.next(is('music'))).song === 8, 'but not endlessly many');
H.send({ t: 'snowman' }); await H.next(is('snowmanYou')); ok((await A.next(is('snowman'))).names?.length === 1, 'who built the snowman is no secret here');

// Three houses at the same time, because every game takes a few seconds.
const G = (c, f, ms = 9000) => c.next(is('night', f), ms), LATER = 1100;      // (the server lets the host press these buttons about once a second)
async function house(s, ...names) { const code = await build(s), H = new Client('host', host.cookie); H.w = await H.open(code); const all = []; for (const n of names) all.push(await come(code, n)); for (const c of [H, ...all]) c.clear(); return [code, H, ...all]; }

// ── a Game night that the host ends
async function endedByHost() {
  const [code, H, A, B] = await house({ kind: 'games' }, 'Asha', 'Ben'), a = A.w.you.slot, b = B.w.you.slot;
  A.send({ t: 'night', op: 'start', games: ['ttt', 'quiz'] }); ok(await quiet(B, is('night')), 'only the host starts a Game night');
  for (const games of [['ttt'], ['ttt', 'ttt'], ['ttt', 'chess'], 'ttt', undefined]) { H.clear(); H.send({ t: 'night', op: 'start', games }); ok(/Pick 2 to 8/.test((await H.next(is('err'))).text), 'two real games at least'); await sleep(900); }
  H.send({ t: 'night', op: 'start', games: ['ttt', 'quiz', 'ladders'] }); let n = (await G(B, m => m.what === 'start')).night; ok(n.state === 'on' && n.at === 0 && n.table.length === 0, 'it starts with the first game');
  await sleep(LATER); H.clear(); H.send({ t: 'night', op: 'start', games: ['golf', 'quiz'] }); ok(/already/.test((await H.next(is('err'))).text), 'one at a time');
  await win(A, B); n = (await G(H, m => m.what === 'game')).night; eq(n.table.map(p => [p.slot, p.pts, p.place]), [[a, 3, 1], [b, 1, 2]], 'three points for the win, one for playing'); ok(n.at === 1 && n.last.id === 'ttt' && n.last.won[0] === a, 'and on to the next game');
  await win(B, A); ok(await quiet(H, is('night'), 300), 'the same game once more does not count');
  const late = await come(code, 'Cleo'); ok(late.w.night.at === 1 && late.w.night.table.length === 2, 'who comes later sees how it stands');
  H.send({ t: 'night', op: 'skip', id: 'ttt' }); ok(await quiet(A, is('night')), 'a second tap on “skip” does not skip the next game too'); H.send({ t: 'night', op: 'skip', id: 'quiz' }); n = (await G(A, m => m.what === 'skip')).night; ok(n.at === 2 && n.last.skipped && n.played === 1, 'skipped');
  await sleep(LATER); H.send({ t: 'night', op: 'stop' }); const end = await G(A, m => m.what === 'end'); eq([end.night.state, end.night.champs], ['done', [a]], 'whoever leads is the champion'); eq(end.champs.map(c => [c.who.map(w => [w.name, w.pts]), c.n]), [[[['Asha', 3]], 1]], 'and stands on the shelf');
  H.send({ t: 'kind', kind: 'santa' }); await A.next(is('kind')); const eye = new Client('eye', host.cookie), w = await eye.open(code); ok(w.wins.list.length === 2 && w.members.filter(m => m.coins === PAY.start + PAY.win + PAY.play).length === 2, 'wins and coins stay when the house is changed');
  for (const c of [H, A, B, late, eye]) c.close();
}
// ── a Game night that ends with its last game, one that nobody played, and a champion who leaves
async function endedByItself() {
  const [, H, A, B] = await house({ kind: 'games' }, 'Asha', 'Ben'), b = B.w.you.slot;
  H.send({ t: 'night', op: 'start', games: ['quiz', 'ttt'] }); await G(A, m => m.what === 'start'); H.send({ t: 'night', op: 'skip', id: 'quiz' }); await G(A, m => m.what === 'skip'); await win(B, A);
  const e = await G(H, m => m.what === 'end'); eq([e.night.champs, e.champs.map(c => c.who[0].name)], [[b], ['Ben']], 'the last game ends it by itself');
  await sleep(LATER); for (const c of [H, A]) c.clear(); H.send({ t: 'night', op: 'start', games: ['quiz', 'ttt'] }); await G(A, m => m.what === 'start'); H.send({ t: 'night', op: 'stop' }); const e2 = await G(A, m => m.what === 'end'); ok(!e2.night.champs.length && e2.champs.length === 1, 'no game played: nobody is crowned');
  H.send({ t: 'kick', slot: b }); const gone = await G(A, m => m.what === 'gone'); ok(gone.champs[0].who[0].slot === null && gone.champs[0].who[0].name === 'Ben', 'a champion who left keeps the trophy, by name');
  for (const c of [H, A, B]) c.close();
}
// ── into a Secret Santa house and back
async function changed() {
  const [code, H, A, late] = await house({ kind: 'games' }, 'Asha', 'Cleo');
  A.send({ t: 'kind', kind: 'santa' }); ok(await quiet(H, is('kind')), 'a guest can not change the house');
  A.send({ t: 'chat', text: 'still here?' }); await late.next(is('chat')); A.send({ t: 'wish', text: 'socks' }); await H.next(is('wish')); H.send({ t: 'night', op: 'start', games: ['quiz', 'ttt'] }); await G(A, m => m.what === 'start'); H.send({ t: 'kind', kind: 'santa' });
  const k = await A.next(is('kind')); ok(k.room.kind === 'santa' && k.room.phase === 'lobby', 'now a Secret Santa house'); const w2 = await (async () => { const c = new Client('again', host.cookie), w = await c.open(code); H.close(); Object.assign(H, { ws: c.ws, msgs: c.msgs, waiters: c.waiters }); c.ws.onmessage = (e) => { const m = JSON.parse(e.data); H.msgs.push(m); H.waiters = H.waiters.filter(x => !(x.f(m) && (x.r(m), true))); }; return w; })();
  ok(w2.night === null && w2.members.length === 3 && w2.members.find(m => m.name === 'Asha').wish === 'socks' && w2.chat.length === 1, 'people, wishlists and chat are still there; the Game night is over');
  H.send({ t: 'night', op: 'start', games: ['quiz', 'ttt'] }); ok(await quiet(A, is('night')), 'no Game night in a Secret Santa house');
  H.send({ t: 'draw' }); const drawn = await A.next(is('phase')); ok(drawn.phase === 'drawn' && drawn.giftee, 'names can be drawn');
  H.clear(); H.send({ t: 'kind', kind: 'games' }); ok(/reveal first|cancel the draw/.test((await H.next(is('err'))).text), 'not while the names are drawn'); ok((await info(code)).kind === 'santa', 'nothing changed');
  A.send({ t: 'drop', kind: 'note', to: 'all', text: 'hello all', L: 0, x: 1, z: 6 }); await late.next(is('drop')); H.send({ t: 'reveal' }); await A.next(is('phase', m => m.phase === 'revealed')); H.send({ t: 'kind', kind: 'games' });
  const k2 = await A.next(is('kind')); ok(k2.room.kind === 'games' && k2.room.phase === 'lobby' && !k2.drops.length, 'after the reveal it can, and the notes are put away'); const D = await come(code, 'Dev'); ok(D.status === 200 && D.w.t === 'welcome' && D.w.pairs === null, 'new people can come in again');
  H.send({ t: 'kind', kind: 'santa' }); ok((await A.next(is('kind'))).drops.length === 1, 'the notes for everybody come back');
  for (const c of [H, A, late, D]) c.close();
}
for (const c of [H, A, B]) c.close();
await Promise.all([endedByHost(), endedByItself(), changed()]); console.log(`playhouse: ${checks} checks passed`); process.exit(0);
