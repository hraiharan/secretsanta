// node test/ws.test.mjs [http://127.0.0.1:8787] — runs against `npx wrangler dev` (needs DEV_LOGIN=1 in .dev.vars).
// Plays a whole Secret Santa with 10 people: joins, the full house, PINs, chat, draw, Santa mail,
// private hints, tasks + stars, redraw, reveal, forged and expired cookies.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';

const BASE = process.argv[2] || 'http://127.0.0.1:8787';
const WSB = BASE.replace(/^http/, 'ws');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let checks = 0; const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

async function post(path, data, cookie = '') {
  const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', cookie, origin: BASE }, body: JSON.stringify(data) });
  const j = await r.json().catch(() => ({}));
  const sc = r.headers.get('set-cookie') || ''; const m = /ss=([^;]*)/.exec(sc);
  return { status: r.status, json: j, cookie: m ? `ss=${m[1]}` : cookie };
}
class Client {
  constructor(name, cookie) { this.name = name; this.cookie = cookie; this.msgs = []; this.waiters = []; }
  open(code) {
    return new Promise((res, rej) => {
      this.ws = new WebSocket(`${WSB}/ws/${code}`, { headers: { cookie: this.cookie, origin: BASE } });
      this.ws.onmessage = (e) => { const m = JSON.parse(e.data); this.msgs.push(m); this.waiters = this.waiters.filter(w => !(w.f(m) && (w.r(m), true))); };
      this.ws.onerror = () => rej(new Error('ws error for ' + this.name));
      this.ws.onclose = (e) => { this.closed = e.code; };
      this.next(m => m.t === 'welcome' || m.t === 'locked' || m.t === 'full' || m.t === 'signin', 4000).then(res, rej);
    });
  }
  send(m) { this.ws.send(JSON.stringify(m)); }
  next(f, ms = 3000) {
    const hit = this.msgs.find(f); if (hit) { this.msgs.splice(this.msgs.indexOf(hit), 1); return Promise.resolve(hit); }
    return new Promise((res, rej) => { const w = { f, r: (m) => { this.msgs.splice(this.msgs.indexOf(m), 1); res(m); } }; this.waiters.push(w); setTimeout(() => rej(new Error(`${this.name}: timed out waiting`)), ms); });
  }
  async none(f, ms = 600) { await sleep(ms); return !this.msgs.some(f); }
  clear() { this.msgs = []; }
  close() { try { this.ws.close(); } catch {} }
}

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
for (const c of players) ok((await c.next(m => m.t === 'phase')).phase === 'drawn', `${c.name} redrawn`);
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

all.forEach(c => c.close());
console.log(`ws: ${checks} checks passed`);
process.exit(0);
