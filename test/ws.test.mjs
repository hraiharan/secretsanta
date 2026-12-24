// node test/ws.test.mjs [http://127.0.0.1:8787] — runs against `npx wrangler dev` (needs DEV_LOGIN=1 in .dev.vars).
// Plays a whole Secret Santa with 10 people: joins, the full house, PINs, chat, draw, Santa mail,
// private hints, tasks + stars, redraw, reveal, forged and expired cookies.
import { PAY, SHOP } from '../public/shared/shop.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';

import { BASE, WSB, sleep, post, Client } from './client.mjs';
let checks = 0; const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

// ── host builds a house
const host = await post('/auth/dev', { name: 'Hari' });
ok(host.status === 200 && host.cookie, 'dev login works');
const made = await post('/api/rooms', { title: 'Test House', budget: '₹500', exchangeAt: '2026-12-25', revealAt: '', tz: -330 }, host.cookie);
ok(made.status === 200 && made.json.code, 'house created');
const code = made.json.code;
const guestTry = await post('/api/rooms', { title: 'x' }, '');
ok(guestTry.status === 401, 'only signed-in Google users can build a house');
const card = await (await fetch(`${BASE}/api/rooms/${code}`)).json();
ok(card.room.title === 'Test House' && card.room.phase === 'lobby' && card.room.count === 0, 'public room card');

const H = new Client('host', host.cookie);
const hw = await H.open(code);
ok(hw.t === 'welcome' && hw.you.admin && hw.you.slot === 0, 'host joins as admin in slot 0');

// ── 9 guests join → 10 people
const G = [];
for (let i = 1; i <= 9; i++) {
  const r = await post('/auth/guest', { code, name: `Guest${i}`, pin: '1234' });
  ok(r.status === 200, `guest ${i} signs in`);
  const c = new Client(`g${i}`, r.cookie); const w = await c.open(code);
  ok(w.t === 'welcome' && w.you.slot === i && !w.you.admin, `guest ${i} gets slot ${i}`);
  G.push(c);
}
// ── the character: its style is saved, and a style that does not exist becomes the normal one
H.clear(); G[0].send({ t: 'char', cfg: { costume: 'cat', style: 'doll' } });
ok((await H.next(m => m.t === 'member' && m.m.slot === 1)).m.cfg.style === 'doll', 'everyone sees the chosen style');
G[1].send({ t: 'char', cfg: { costume: 'cat', style: 'hologram' } });
ok((await H.next(m => m.t === 'member' && m.m.slot === 2)).m.cfg.style === 'story', 'an unknown style falls back to Storybook');
H.clear();
const full = await post('/auth/guest', { code, name: 'Eleventh', pin: '1111' });
ok(full.status === 403 && /full/i.test(full.json.error), '11th person: house full');
const dup = await post('/auth/guest', { code, name: 'guest3', pin: '9999' });
ok(dup.status === 403 && /PIN/.test(dup.json.error), 'wrong PIN for an existing name is refused');
const badPin = await post('/auth/guest', { code, name: 'Zed', pin: '12a4' });
ok(badPin.status === 403, 'PIN must be 4 digits');

// ── reconnect with name + PIN → same seat
const again = await post('/auth/guest', { code, name: 'GUEST3', pin: '1234' });
ok(again.status === 200, 'right PIN signs back in (name is case-insensitive)');
const G3b = new Client('g3b', again.cookie); const w3 = await G3b.open(code);
ok(w3.you.slot === 3, 'reconnect returns the same seat');
await G[2].next(m => m.t === 'replaced'); ok(true, 'the old tab is told it was replaced');
G[2] = G3b;

// ── online / offline (in a new house nobody is told when somebody was last here)
H.clear(); G[7].close();
const off = await H.next(m => m.t === 'offline');
ok(off.slot === 8 && !('seen' in off), 'everyone hears who went offline, but not when');
const G2b = new Client('g2b', G[1].cookie), seenBy = (await G2b.open(code)).members; G[1] = G2b;
ok(!seenBy[8].online && seenBy[3].online && seenBy.every(m => !('seen' in m)), 'people who come in later see who is online, but no last-seen times');
G[7] = new Client('g8b', G[7].cookie); await G[7].open(code);
const back8 = await H.next(m => m.t === 'member' && m.m.slot === 8); ok(back8.m.online, 'and they are online again when they come back'); ok(!back8.back && !back8.fresh, 'a quick reconnect is not announced to the others');

// ── cookies
const forged = new WebSocket(`${WSB}/ws/${code}`, { headers: { cookie: 'ss=eyJzdWIiOiJ4In0.AAAA', origin: BASE } });
const forgedRes = await new Promise(r => { forged.onopen = () => r('open'); forged.onerror = () => r('refused'); });
ok(forgedRes === 'refused', 'forged cookie is refused');
const secret = /SESSION_SECRET=(.*)/.exec(readFileSync(new URL('../.dev.vars', import.meta.url), 'utf8'))[1].trim();
const b64u = (b) => Buffer.from(b).toString('base64url');
const payload = b64u(JSON.stringify({ sub: 'dev:hari', name: 'Hari', kind: 'dev', exp: Math.floor(Date.now() / 1000) - 10 }));
const expired = `ss=${payload}.${b64u(createHmac('sha256', secret).update(payload).digest())}`;
const ex = new WebSocket(`${WSB}/ws/${code}`, { headers: { cookie: expired, origin: BASE } });
ok(await new Promise(r => { ex.onopen = () => r('open'); ex.onerror = () => r('refused'); }) === 'refused', 'expired cookie is refused');
const otherOrigin = new WebSocket(`${WSB}/ws/${code}`, { headers: { cookie: host.cookie, origin: 'https://evil.example' } });
ok(await new Promise(r => { otherOrigin.onopen = () => r('open'); otherOrigin.onerror = () => r('refused'); }) === 'refused', 'other websites cannot connect with your cookie');

// ── chat reaches everyone
const all = [H, ...G];
all.forEach(c => c.clear());
G[0].send({ t: 'chat', text: 'Hello house! 🎄' });
for (const c of all) { const m = await c.next(m => m.t === 'chat'); ok(m.msg.text === 'Hello house! 🎄' && m.msg.slot === 1, `${c.name} got the chat`); }

// ── draw: only the host, then each person sees only their own giftee
G[0].send({ t: 'draw' });
ok(await G[0].none(m => m.t === 'phase'), 'a guest cannot draw');
all.forEach(c => c.clear());
H.send({ t: 'draw' });
const giftee = {};
for (const c of all) {
  const m = await c.next(m => m.t === 'phase');
  ok(m.phase === 'drawn' && m.giftee && m.pairs === undefined, `${c.name} gets only their own giftee`);
  const w = await new Promise(r => r(m)); giftee[c.name] = w.giftee.slot;
}
const slotOf = Object.fromEntries(all.map((c, i) => [c.name, i]));
ok(all.every(c => giftee[c.name] !== slotOf[c.name]), 'nobody drew themselves');
ok(new Set(Object.values(giftee)).size === 10, 'everyone is somebody\'s giftee once');
const late = await post('/auth/guest', { code, name: 'Latecomer', pin: '1111' });
ok(late.status === 403 && /drawn/.test(late.json.error), 'nobody new can join after the draw');

// ── Santa mail is anonymous
const A = G[0], aGiftee = all[giftee[A.name]];
all.forEach(c => c.clear());
A.send({ t: 'mail', box: 'giftee', text: 'Ho ho ho, what colour do you like?' });
const toG = await aGiftee.next(m => m.t === 'mail');
ok(toG.box === 'santa' && !toG.msg.mine && toG.msg.text.startsWith('Ho ho'), 'giftee gets the Santa message');
ok(Object.keys(toG.msg).sort().join() === 'mine,text,ts', 'Santa mail carries no name or slot');
aGiftee.send({ t: 'mail', box: 'santa', text: 'Green please!' });
const back = await A.next(m => m.t === 'mail' && !m.msg.mine);
ok(back.box === 'giftee' && back.msg.text === 'Green please!', 'the giftee can reply to their unknown Santa');
ok(await all.filter(c => c !== A && c !== aGiftee).every(c => !c.msgs.some(m => m.t === 'mail')), 'nobody else sees that mail');

// ── private hints only reach their target
const others = all.filter(c => c !== A && c !== aGiftee);
all.forEach(c => c.clear());
A.send({ t: 'drop', kind: 'hint', to: giftee[A.name], text: 'Look under the tree', private: true, santa: true, L: 0, x: -5, z: 1 });
const hint = await aGiftee.next(m => m.t === 'drop');
ok(hint.d.santa && hint.d.from === null && hint.d.fromSlot === null && !hint.d.mine, 'a Santa hint hides who wrote it');
ok((await A.next(m => m.t === 'drop')).d.mine, 'the author sees their own hint');
ok(await others[0].none(m => m.t === 'drop') && others.every(c => !c.msgs.some(m => m.t === 'drop')), 'a private hint reaches only its target');
const notGiftee = others[0];
A.send({ t: 'drop', kind: 'hint', to: all.indexOf(notGiftee), text: 'x', santa: true, L: 0, x: 0, z: 0 });
ok(/own giftee/.test((await A.next(m => m.t === 'err')).text), 'you can only sign as Santa for your own giftee');

// ── a task, done, confirmed → a star
all.forEach(c => c.clear());
const B = G[4], C = G[5];
B.send({ t: 'drop', kind: 'task', to: all.indexOf(C), text: 'Sing a carol in the chat', L: 0, x: 2, z: 5 });
const task = (await C.next(m => m.t === 'drop')).d;
ok(task.kind === 'task' && task.status === 'open' && task.from === 'Guest5', 'task arrives, signed by its author');
await sleep(400);
C.send({ t: 'dropDone', id: task.id });
ok((await B.next(m => m.t === 'drop' && m.d.status === 'done')).d.doer === 'Guest6', 'author sees it marked done');
B.send({ t: 'dropOk', id: task.id });
const star = await H.next(m => m.t === 'member' && m.m.slot === all.indexOf(C));
ok(star.m.stars === 1, 'confirmed task gives a star');

// ── a Santa can set 3 tasks per draw: an unfinished one can be swapped, a finished one always counts
all.forEach(c => c.clear());
const setTask = (text) => A.send({ t: 'drop', kind: 'task', to: giftee[A.name], text, santa: true, L: 0, x: 1, z: 1 });
const mineSet = async (n, msg) => ok((await A.next(m => m.t === 'tasks')).tasks.set === n, msg), refused = async (msg) => ok(/all 3 are used/.test((await A.next(m => m.t === 'err')).text), msg);
const ids = [];
for (let i = 1; i <= 3; i++) { setTask('Dare ' + i); ids.push((await aGiftee.next(m => m.t === 'drop')).d.id); await mineSet(i, `task ${i} of 3 is set`); await sleep(700); }
ok(!aGiftee.msgs.some(m => m.t === 'tasks') && !others.some(c => c.msgs.some(m => m.t === 'tasks')), 'only the Santa hears how many tasks they have set');
setTask('Dare 4'); await refused('a 4th task is refused'); await sleep(700);
A.send({ t: 'drop', kind: 'hint', to: giftee[A.name], text: 'One more hint', santa: true, L: 0, x: 1, z: 1 });
ok((await aGiftee.next(m => m.t === 'drop')).d.kind === 'hint', 'hints still work when all tasks are used');
A.send({ t: 'dropDel', id: ids[0] }); await mineSet(2, 'taking down an unfinished task gives its place back'); await sleep(700);
setTask('Dare 1, but better'); await mineSet(3, 'and it can be set again');
aGiftee.send({ t: 'dropDone', id: ids[1] }); await A.next(m => m.t === 'drop' && m.d.status === 'done');
A.send({ t: 'dropOk', id: ids[1] }); await A.next(m => m.t === 'drop' && m.d.status === 'ok');
A.send({ t: 'dropDel', id: ids[1] }); await mineSet(3, 'a finished task still counts after it is taken down');
setTask('A sneaky extra star'); await refused('so there is no 4th star');
const aw = await A.open(code);        // like a page reload
ok(aw.tasks.set === 3 && aw.tasks.max === 3 && !aw.drops.some(d => d.id === ids[1]), 'the count survives a reload, and the removed task stays gone');

// ── kicking is only for the lobby; redraw; reveal
H.send({ t: 'kick', slot: 9 });
ok(/Redraw first/.test((await H.next(m => m.t === 'err')).text), 'cannot remove people after the draw');
all.forEach(c => c.clear());
H.send({ t: 'undraw' });
const re = await aGiftee.next(m => m.t === 'phase');
ok(re.phase === 'lobby' && re.redraw && re.giftee === null && re.drops.every(d => !d.santa), 'redraw: back to lobby, Santa-signed hints hidden');
H.send({ t: 'kick', slot: 9 });
ok((await G[0].next(m => m.t === 'gone')).slot === 9, 'host removes someone in the lobby');
ok((await G[8].next(m => m.t === 'kicked')), 'the removed person is told');
const players = all.slice(0, 9);
players.forEach(c => c.clear());
H.send({ t: 'draw' });
for (const c of players) { const m = await c.next(m => m.t === 'phase'); ok(m.phase === 'drawn' && m.tasks.set === 0, `${c.name} redrawn, with 3 new tasks to give`); }
G[1].send({ t: 'reveal' });
ok(await G[1].none(m => m.t === 'phase' && m.phase === 'revealed'), 'a guest cannot reveal');
H.send({ t: 'reveal' });
for (const c of players) {
  const m = await c.next(m => m.t === 'phase' && m.phase === 'revealed');
  ok(m.pairs.length === 9 && m.pairs.every(p => p.santa !== p.giftee), `${c.name} sees all pairs at the reveal`);
}

// ── other stuff: settings, rate limit, positions
H.send({ t: 'settings', s: { title: 'Renamed', budget: '₹700' } });
ok((await G[0].next(m => m.t === 'room')).room.title === 'Renamed', 'host can rename the house');
G[0].send({ t: 'settings', s: { title: 'Hacked' } });
ok(await G[1].none(m => m.t === 'room' && m.room.title === 'Hacked'), 'guests cannot change settings');
for (let i = 0; i < 8; i++) G[2].send({ t: 'chat', text: 'spam ' + i });
ok(!!(await G[2].next(m => m.t === 'err')), 'chat spam is slowed down');
G[3].send({ t: 'pos', p: { x: 1, y: 0, z: 2, L: 0, yaw: 0.5, mv: 1 } });
ok((await G[4].next(m => m.t === 'pos')).slot === 4, 'positions are relayed');
G[3].send({ t: 'pos', p: { x: -13, y: 0.12, z: 19, L: 0, yaw: 0, mv: 0 } });
const far = (await G[4].next(m => m.t === 'pos' && m.p.x < -9)).p;
ok(far.x === -13 && far.z === 19, 'you can walk as far as the common room');

// ── the common room: the piano is heard by everybody else, and nonsense is cleaned up
players[1].clear(); players[2].send({ t: 'piano', n: [60, 0, 64, 90, 9999, -5, 'x', 40, 72] });
const heard = await players[1].next(m => m.t === 'piano'); ok(Number.isInteger(heard.slot) && heard.n.join() === '60,0,64,90,96,0,60,40', 'you hear the piano');
ok(await players[2].none(m => m.t === 'piano'), 'your own notes are not sent back'); players[2].send({ t: 'piano', n: 'la la la' }); ok(await players[1].none(m => m.t === 'piano'), 'only notes are passed on');

// ── the Game Hall: three people play Jingle Cards, one leaves partway through
const trio = [G[0], G[1], G[2]], slots = [1, 2, 3], pubOf = (c, f) => c.next(m => m.t === 'table' && m.id === 'cards' && f(m.pub));
await sleep(1500); players.forEach(c => c.clear());
trio[0].send({ t: 'table', id: 'cards', op: 'sit' });
await pubOf(H, p => p.seats.length === 1);
trio[0].send({ t: 'table', id: 'cards', op: 'start' });
ok(/at least 2/.test((await trio[0].next(m => m.t === 'tableErr')).text), 'one person cannot start');
trio[1].send({ t: 'table', id: 'cards', op: 'sit' }); trio[2].send({ t: 'table', id: 'cards', op: 'sit' });
await pubOf(H, p => p.seats.length === 3);
trio[0].send({ t: 'table', id: 'cards', op: 'start' });
let pub = (await pubOf(H, p => p.phase === 'playing')).pub;
ok(pub.players.join() === slots.join() && pub.g.counts.every(n => n >= 7) && !pub.g.hand && pub.ms > 30000, 'everyone sees the game, without the cards');
ok(await H.none(m => m.t === 'hand'), 'someone who is not playing gets no cards');
const hands = []; for (const c of trio) hands.push((await c.next(m => m.t === 'hand')).view);
ok(hands.every((h, i) => h.me === i && h.hand.length === 7), 'each player gets only their own hand');
ok((await (async () => { trio[(pub.g.turn + 1) % 3].send({ t: 'table', id: 'cards', op: 'act', a: { k: 'draw' } }); return trio[(pub.g.turn + 1) % 3].next(m => m.t === 'tableErr'); })()).text.includes('not your turn'), 'cannot play out of turn');
trio[pub.g.turn].send({ t: 'table', id: 'cards', op: 'act', a: { k: 'draw' } });
pub = (await pubOf(H, p => p.g?.log.some(l => l.k === 'draw'))).pub;
ok(pub.g.counts.includes(8), 'drawing a card works');
trio[2].send({ t: 'table', id: 'cards', op: 'leave' });
pub = (await pubOf(H, p => p.g?.out[2])).pub;
ok(pub.phase === 'playing' && pub.seats.length === 2, 'the game goes on when one of three leaves');
trio[1].send({ t: 'table', id: 'race', op: 'sit' });
pub = (await pubOf(H, p => p.phase === 'over')).pub;
ok(pub.winners.join() === '1', 'moving to another table leaves the first; the last one there wins');
const hallC = new Client('hallC', host.cookie), bw = await hallC.open(code);
ok(bw.tables.find(t => t.id === 'race').pub.seats.join() === '2' && !bw.tables.some(t => t.id === 'quiz') && Array.isArray(bw.wins.list), 'a new connection gets the tables that are in use');

// ── the tower: walking on another floor, calling friends, options, a live game with ink and secrets, dropping out and coming back
G[3].send({ t: 'pos', p: { x: 2, y: 0, z: -3, L: 4, yaw: 0, mv: 1 } }); ok((await G[4].next(m => m.t === 'pos' && m.p.L === 4)).slot === 4, 'you can be on another floor');
G[3].send({ t: 'pos', p: { x: 2, y: 0, z: -3, L: 99, yaw: 0, mv: 1 } }); ok((await G[4].next(m => m.t === 'pos' && m.p.L !== 4)).p.L === 9, 'but not above the roof');
const art = [G[3], G[4], G[5], G[6]], sk = (c, f, ms) => c.next(m => m.t === 'table' && m.id === 'sketch' && f(m), ms);
[hallC, ...players].forEach(c => c.clear());
for (const c of art) { c.send({ t: 'table', id: 'sketch', op: 'sit' }); await sleep(60); }
await sk(hallC, m => m.pub.seats.length === 4);
hallC.send({ t: 'call', id: 'sketch' }); ok(await G[0].none(m => m.t === 'call'), 'you call from your chair, not from outside');
art[0].send({ t: 'call', id: 'sketch' }); ok((await hallC.next(m => m.t === 'call')).slot === 4, 'calling friends reaches the whole house');
art[1].send({ t: 'table', id: 'sketch', op: 'opt', k: 'pack', v: 'food' }); ok((await sk(hallC, m => m.pub.opts.pack === 'food')).pub.phase === 'waiting', 'everyone sees the chosen options');
hallC.send({ t: 'table', id: 'sketch', op: 'opt', k: 'pack', v: 'india' }); ok(/Sit down/.test((await hallC.next(m => m.t === 'tableErr')).text), 'only people at the table choose');
hallC.clear(); art.forEach(c => c.clear());
art[0].send({ t: 'table', id: 'sketch', op: 'start' });
const seen = await Promise.all(art.map(c => sk(c, m => m.pub.phase === 'playing'))), by = seen[0].pub.g.by, A2 = art[by], rest2 = art.filter(c => c !== A2);
ok(seen.every((m, i) => m.mine.me === i && (i === by) === !!m.mine.words && !m.pub.g.words), 'only the artist gets words to pick from');
ok(Math.abs(seen[0].pub.now - Date.now()) < 5000 && seen[0].pub.g.end > seen[0].pub.now, 'the page gets the server clock');
A2.send({ t: 'table', id: 'sketch', op: 'act', a: { k: 'pick', i: 0 } });
const drawing = await sk(A2, m => m.pub.g.phase === 'draw'); ok(drawing.mine.word && !(await sk(rest2[0], m => m.pub.g.phase === 'draw')).mine.word, 'the word goes to the artist only');
rest2[1].send({ t: 'live', id: 'sketch', a: [1, 2, 6, 1, 1, 9, 9] });
A2.send({ t: 'live', id: 'sketch', a: [1, 2, 6, 10, 10, 50, 50] }); A2.send({ t: 'live', id: 'sketch', a: [2, 60, 60] });
ok((await rest2[0].next(m => m.t === 'live')).a[3] === 10 && (await rest2[0].next(m => m.t === 'live')).a[0] === 2, 'ink from the artist reaches the others, and nobody else can draw');
ok(!A2.msgs.some(m => m.t === 'live') && await hallC.none(m => m.t === 'live' || (m.t === 'table' && m.id === 'sketch' && m.pub.g?.phase === 'draw')), 'people outside the game are not sent every move');
// the television in the common room: somebody who is not at the table watches live, sees no secrets, and can switch it off again
hallC.clear(); hallC.send({ t: 'watch', id: 'sketch' }); const onTv = await hallC.next(m => m.t === 'table' && m.id === 'sketch' && m.tv), inkTv = await hallC.next(m => m.t === 'extra');
ok(onTv.mine === null && !JSON.stringify(onTv.pub).includes(JSON.stringify(drawing.mine.word)) && inkTv.x.ink[0].length === 8, 'watching on TV: the drawing so far comes along, the secret word does not');
A2.send({ t: 'live', id: 'sketch', a: [1, 3, 6, 20, 20, 30, 30] }); ok((await hallC.next(m => m.t === 'live')).a[1] === 3, 'and every new line too');
hallC.send({ t: 'live', id: 'sketch', a: [1, 2, 6, 1, 1, 9, 9] }); hallC.send({ t: 'table', id: 'sketch', op: 'act', a: { k: 'guess', t: drawing.mine.word } }); ok(!!(await hallC.next(m => m.t === 'tableErr')).text, 'but somebody who watches cannot play');
hallC.send({ t: 'watch' }); await sleep(150); hallC.clear(); A2.send({ t: 'live', id: 'sketch', a: [2, 40, 40] }); ok(await hallC.none(m => m.t === 'live'), 'switched off: no more pictures'); A2.send({ t: 'live', id: 'sketch', a: [3] }); await sleep(100);
rest2[2].close(); await sk(rest2[0], () => true, 4000).catch(() => {});
const backAgain = new Client('back', rest2[2].cookie), bw2 = await backAgain.open(code), mineT = bw2.tables.find(t => t.id === 'sketch');
ok(mineT.pub.phase === 'playing' && mineT.mine && mineT.x.ink[0].length === 8, 'coming back in the middle of a game: still in it, with the drawing so far');
for (const c of [...rest2.slice(0, 2), backAgain]) c.send({ t: 'table', id: 'sketch', op: 'act', a: { k: 'guess', t: drawing.mine.word } });
const shown = await sk(A2, m => m.pub.g.phase === 'show'); ok(shown.pub.g.word === drawing.mine.word && shown.pub.g.score.filter(x => x > 0).length === 4, 'everybody guessed it: the word is shown and everyone scores');
for (const c of [A2, ...rest2.slice(0, 2)]) { c.send({ t: 'table', id: 'sketch', op: 'leave' }); await sleep(80); }
hallC.clear(); ok((await sk(hallC, m => m.pub.phase === 'over', 4000).catch(() => null)) || (await (async () => { const c = new Client('late', host.cookie); const w = await c.open(code); c.close(); return w.tables.find(t => t.id === 'sketch').pub.phase === 'over'; })()), 'the game ends when only one is left');
// one person can practise a quiz; it does not count as a win
G[0].clear(); G[0].send({ t: 'table', id: 'quiz', op: 'sit' }); G[0].send({ t: 'table', id: 'quiz', op: 'start' });
ok((await G[0].next(m => m.t === 'table' && m.id === 'quiz' && m.pub.phase === 'playing')).pub.g.choices.length === 4, 'you can practise alone');
// ── coins: a win pays, playing pays a little, a coin in the fountain doubles the next win, and the shop takes what things cost
{
  const eye = new Client('eye', host.cookie), w0 = await eye.open(code), slot = bw2.you.slot, host0 = w0.you.slot, mine = w0.members.find(m => m.slot === slot), said = (c, t) => c.next(m => m.t === t); [backAgain, eye].forEach(c => c.clear());
  ok(bw.members.every(m => m.coins >= PAY.start && m.luck === 0 && Object.keys(m.has).length === 0), 'everybody starts with a few coins and an empty bag');
  backAgain.send({ t: 'toss' }); const t1 = await said(eye, 'toss'); ok(t1.slot === slot && t1.coins === mine.coins - 1, 'a coin in the fountain costs one coin, and everybody sees it');
  backAgain.send({ t: 'buy', id: 'pet' }); ok(/costs 45 coins and you have/.test((await said(backAgain, 'err')).text), 'the shop does not lend coins');
  for (const id of ['nothing', 'constructor', null]) backAgain.send({ t: 'buy', id }); ok(await eye.none(m => m.t === 'bought'), 'and only sells what is in it');
  // tic-tac-toe, best of three: the one with good luck wins twice
  const ttt = (c, f, ms = 6000) => c.next(m => m.t === 'table' && m.id === 'ttt' && f(m.pub), ms), all2 = [backAgain, eye];
  for (const c of all2) { c.send({ t: 'table', id: 'ttt', op: 'sit' }); await sleep(80); } eye.clear(); backAgain.send({ t: 'table', id: 'ttt', op: 'start' }); let p = (await ttt(eye, q => q.phase === 'playing')).pub;
  while (p.phase === 'playing' && p.g.phase === 'play') {
    const m = p.g.matches[0]; if (m.again) { p = (await ttt(eye, q => q.phase !== 'playing' || q.g.phase !== 'play' || !q.g.matches[0].again)).pub; continue; }
    const who = p.players[m.ab[m.turn]], win = who === slot, free = m.board.map((v, i) => (v === null ? i : -1)).filter(i => i >= 0), n = free.length;
    const i = win ? free.find(k => k < 3) : free.filter(k => k > 2)[m.board.filter((v, k) => k > 2 && v !== null).length ? 1 : 0] ?? free[0];
    eye.clear(); (win ? backAgain : eye).send({ t: 'table', id: 'ttt', op: 'act', a: { i } }); p = (await ttt(eye, q => q.phase !== 'playing' || q.g.phase !== 'play' || q.g.matches[0].board.filter(v => v === null).length !== n)).pub;
  }
  const pay = await eye.next(m => m.t === 'coins', 8000), row = (s) => pay.c.find(e => e[0] === s), gold = SHOP.find(i => i.id === 'gold').price, cocoa = SHOP.find(i => i.id === 'cocoa').price; let have = mine.coins - 1 + PAY.win * PAY.luck;
  ok(pay.id === 'ttt' && row(slot).join() === [slot, have, PAY.win * PAY.luck, 1].join(), 'good luck doubles the coins of a win'); ok(pay.c.length === 2 && row(host0)[2] === PAY.play && row(host0)[3] === 0, 'playing pays a little too');
  backAgain.send({ t: 'buy', id: 'gold' }); const g1 = await said(eye, 'bought'); have -= gold; ok(g1.id === 'gold' && g1.coins === have && g1.has.gold === 1 && g1.fresh === 1, 'buying a golden name: everybody sees it');
  backAgain.send({ t: 'buy', id: 'gold', on: 0 }); const g2 = await said(eye, 'bought'); ok(g2.coins === have && g2.has.gold === 0 && !g2.fresh, 'what you own can be switched off, for free');
  if (have >= cocoa) { backAgain.send({ t: 'buy', id: 'cocoa' }); const g3 = await said(eye, 'bought'); have -= cocoa; ok(g3.coins === have && !('cocoa' in g3.has), 'cocoa for everybody is used up at once'); }
  const eye2 = new Client('eye2', host.cookie), after = (await eye2.open(code)).members.find(m => m.slot === slot); eye2.close(); ok(after.coins === have && after.luck === 0 && after.has.gold === 0, 'coins and what you bought are saved');
}
backAgain.close(); hallC.close();


// ── last seen, in a house of its own: the host switches it on and off, and while it is off no times leave the server
{
  const code = (await post('/api/rooms', { title: 'Last seen', budget: '₹500' }, host.cookie)).json.code, isOn = (on) => m => m.t === 'lastSeen' && m.on === on, left = m => m.t === 'offline';
  const cookie = {}, join = async (name) => { cookie[name] ||= (await post('/auth/guest', { code, name, pin: '1234' })).cookie; const c = new Client(name, cookie[name]), w = await c.open(code); return { c, w, slot: w.you.slot }; };
  const H = new Client('host', host.cookie), hw = await H.open(code), { c: A } = await join('Asha'), b = await join('Bala'); ok(hw.room.lastSeen === false, 'it is off in a new house');
  H.clear(); A.send({ t: 'lastSeen', on: true }); ok(await H.none(m => m.t === 'lastSeen'), 'a guest cannot switch it on');
  const t0 = Date.now(); b.c.close(); ok(!('seen' in await H.next(left)), 'while it is off, nobody hears when somebody left');
  H.send({ t: 'lastSeen', on: true }); const on = await A.next(isOn(true)), at = on.seen[b.slot];
  ok(Math.abs(at - t0) < 3000 && Object.keys(on.seen).length === 1, 'switched on: everyone gets the time of who is offline, and of nobody else');
  A.clear(); H.send({ t: 'settings', s: { title: 'Renamed' } }); const { room } = await A.next(m => m.t === 'room'); ok(room.lastSeen === true && room.title === 'Renamed' && room.budget === '₹500', 'saving the other settings leaves it on, and it leaves them alone');
  const c = await join('Chitra'); ok(c.w.room.lastSeen && c.w.members.every(m => (m.slot === b.slot ? m.seen === at : !('seen' in m))), 'people who come in later see it too');
  H.clear(); const b2 = await join('Bala'); ok(!('seen' in (await H.next(m => m.t === 'member')).m), 'no time for somebody who is back');
  b2.c.close(); ok(Math.abs((await H.next(left)).seen - Date.now()) < 3000, 'and a new time when they leave again');
  H.send({ t: 'lastSeen', on: false }); ok(!Object.keys((await A.next(isOn(false))).seen).length, 'switched off: the times are gone');
  c.c.close(); ok(!('seen' in await H.next(left)), 'and nobody hears a new one'); const d = await join('Dev'); ok(!d.w.room.lastSeen && d.w.members.every(m => !('seen' in m)), 'also not the people who come in later');
  for (const x of [H, A, d.c]) x.close();
}
all.forEach(c => c.close());
console.log(`ws: ${checks} checks passed`);
process.exit(0);
