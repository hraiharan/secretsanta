// node test/extras.test.mjs [http://127.0.0.1:8787] — runs against `npx wrangler dev`, like ws.test.mjs.
// A forgotten PIN, the preview of a shared link, the film, the moves and what you can buy for your corner by the bonfire.
import assert from 'node:assert/strict';
import { SHOP } from '../public/shared/shop.js';
import { BASE, sleep, post, Client } from './client.mjs';
let checks = 0; const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };
const price = (id) => SHOP.find(i => i.id === id).price, page = async (path) => { const r = await fetch(BASE + path); return { r, t: await r.text() }; };
const og = (t, k) => new RegExp(`<meta property="og:${k}" content="([^"]*)"`).exec(t)?.[1];

const host = await post('/auth/dev', { name: 'Hari' });
const nasty = 'Tom & "Jerry" <script>x';
const code = (await post('/api/rooms', { title: nasty, budget: '₹500', exchangeAt: '2026-12-31', revealAt: '', tz: -330 }, host.cookie)).json.code;
const guest = (name, pin, own) => post('/auth/guest', { code, name, pin, own });
const H = new Client('host', host.cookie), hw = await H.open(code); ok(Math.abs(hw.now - Date.now()) < 5000, 'the page gets the server clock, for the New Year countdown');
const a1 = await guest('Asha', '1234'), b1 = await guest('Bala', '5678'), A = new Client('Asha', a1.cookie), B = new Client('Bala', b1.cookie);
const sa = (await A.open(code)).you.slot, sb = (await B.open(code)).you.slot, all = [H, A, B], clear = () => all.forEach(c => c.clear());

// ── a shared link shows the house, and a strange title can't break out of the page
{
  const { r, t } = await page(`/h/${code}`);
  ok(r.status === 200 && og(t, 'title') === 'Tom & &quot;Jerry&quot; <script>x 🎄', 'the preview has the name of the house');
  ok(t.includes('<title>Tom &amp; "Jerry" &lt;script&gt;x') && t.split('<script>x').length === 2, 'code in a title stays text, inside its quotes'); ok(/Hari invites you/.test(og(t, 'description')) && /₹500/.test(og(t, 'description')) && /31 December/.test(og(t, 'description')), 'who invites you, the budget and the day');
  ok(og(t, 'image') === `${BASE}/invite.jpg` && t.includes('content="noindex"'), 'with a picture, and search engines stay out');
  const img = await fetch(`${BASE}/invite.jpg`); ok(img.ok && /jpeg/.test(img.headers.get('content-type')) && (await img.arrayBuffer()).byteLength < 300000, 'the picture is there, and small enough for WhatsApp');
  const no = await page('/h/zzzzzzzz'); ok(og(no.t, 'title') === 'Secret Santa House', 'a house that does not exist gives nothing away'); ok(og((await page('/')).t, 'image') === `${BASE}/invite.jpg`, 'the home page has a preview too');
}

// ── the film can be sent in pieces (iPhones ask for that)
{
  const film = (h) => fetch(`${BASE}/how-it-works.mp4`, { headers: h }), whole = await fetch(`${BASE}/how-it-works.mp4`, { method: 'HEAD' }), size = +whole.headers.get('content-length');
  const p1 = await film({ range: 'bytes=0-1' }), p2 = await film({ range: 'bytes=-500' }), p3 = await film({ range: `bytes=${size}-` });
  ok(whole.status === 200 && size > 1e6 && p1.status === 206 && p1.headers.get('content-range') === `bytes 0-1/${size}` && (await p1.arrayBuffer()).byteLength === 2, 'the first two bytes');
  ok(p2.status === 206 && (await p2.arrayBuffer()).byteLength === 500, 'the last piece'); ok(p3.status === 416, 'nothing after the end');
}

// ── moves: everybody can wave, the special ones are for people who have them
clear(); A.send({ t: 'emote', e: 'move:wave' }); const wave = await B.next(m => m.t === 'emote'); ok(wave.slot === sa && wave.e === 'move:wave', 'everybody sees you wave');
for (const e of ['move:floss', 'move:nonsense', 'move:']) A.send({ t: 'emote', e }); ok(await B.none(m => m.t === 'emote'), 'a special move you do not have, or one that does not exist, is not passed on');

// ── the bonfire camp is further out than the garden, but the world still ends somewhere
await sleep(1500); clear(); A.send({ t: 'pos', p: { x: 6, y: 0, z: 31, L: 0, yaw: 0, mv: 0 } }); ok((await B.next(m => m.t === 'pos')).p.z === 31, 'you can walk to the camp');
A.send({ t: 'pos', p: { x: 500, y: 0, z: 500, L: 0, yaw: 0, mv: 0 } }); const far = (await B.next(m => m.t === 'pos')).p; ok(far.x < 20 && far.z < 40, 'but not out of the picture');

// ── coins: win a few rounds of tic-tac-toe, buy a move and a rug, choose its colour
async function win(w, slot, l) {
  const at = (f, ms = 6000) => l.next(m => m.t === 'table' && m.id === 'ttt' && f(m.pub), ms); clear();
  for (const c of [w, l]) { c.send({ t: 'table', id: 'ttt', op: 'sit' }); await sleep(80); } l.clear(); w.send({ t: 'table', id: 'ttt', op: 'start' }); let p = (await at(q => q.phase === 'playing')).pub;
  while (p.phase === 'playing' && p.g.phase === 'play') {
    const m = p.g.matches[0]; if (m.again) { p = (await at(q => q.phase !== 'playing' || q.g.phase !== 'play' || !q.g.matches[0].again)).pub; continue; }
    const mine = p.players[m.ab[m.turn]] === slot, free = m.board.map((v, i) => (v === null ? i : -1)).filter(i => i >= 0), n = free.length;
    const i = mine ? free.find(k => k < 3) : free.filter(k => k > 2)[m.board.filter((v, k) => k > 2 && v !== null).length ? 1 : 0] ?? free[0];
    l.clear(); (mine ? w : l).send({ t: 'table', id: 'ttt', op: 'act', a: { i } }); p = (await at(q => q.phase !== 'playing' || q.g.phase !== 'play' || q.g.matches[0].board.filter(v => v === null).length !== n)).pub;
  }
  const c = (await l.next(m => m.t === 'coins', 8000)).c.find(e => e[0] === slot)[1]; for (const x of [w, l]) { x.send({ t: 'table', id: 'ttt', op: 'leave' }); await sleep(80); } return c;
}
{
  A.send({ t: 'buy', id: 'rug', on: 2 }); ok(/costs 8 coins/.test((await A.next(m => m.t === 'err')).text), 'a rug is not free');
  A.send({ t: 'toss' }); await A.next(m => m.t === 'toss'); let have = await win(A, sa, B); ok(have >= price('floss') + price('rug'), 'enough coins for a move and a rug');
  const bought = () => B.next(m => m.t === 'bought'); clear();
  A.send({ t: 'buy', id: 'floss' }); ok((await bought()).coins === (have -= price('floss')), 'the Floss is paid for'); A.send({ t: 'emote', e: 'move:floss' }); ok((await B.next(m => m.t === 'emote')).e === 'move:floss', 'and now everybody sees it');
  A.send({ t: 'buy', id: 'floss', on: 0 }); const again = await bought(); ok(again.has.floss === 1 && again.coins === have, 'you can not lose a move you have');
  A.send({ t: 'buy', id: 'rug' }); const r1 = await bought(); ok(r1.has.rug === 1 && r1.coins === (have -= price('rug')) && r1.fresh, 'the rug is in your corner'); await sleep(1200);
  A.send({ t: 'buy', id: 'rug', on: 3 }); const r3 = await bought(); ok(r3.has.rug === 3 && r3.coins === have && !r3.fresh, 'another colour is free');
  A.send({ t: 'buy', id: 'rug', on: 99 }); ok((await bought()).has.rug === 4, 'there are four colours, not ninety-nine'); A.send({ t: 'buy', id: 'rug', on: 0 }); ok((await bought()).has.rug === 0, 'and you can roll it up'); await sleep(600);
  A.send({ t: 'buy', id: 'rug', on: 'x' }); ok(Number.isInteger((await bought()).has.rug), 'nonsense is not saved');
}

// ── a forgotten PIN: only the host makes a new one, it works once, and then its owner picks their own
H.send({ t: 'draw' }); const mine = (await A.next(m => m.t === 'phase')).giftee.slot, friend = mine === sb ? B : H; clear();
A.send({ t: 'drop', kind: 'hint', to: mine, text: 'Look by the fire', santa: true, L: 0, x: 6, z: 31 }); const hid = (await friend.next(m => m.t === 'drop')).d; ok(hid.x === 6 && hid.z === 31, 'you can hide a hint at the bonfire camp'); clear();
B.send({ t: 'pin', slot: sa }); ok(await B.none(m => m.t === 'pin') && !A.msgs.some(m => m.t === 'pinNew'), 'a guest cannot make a new PIN for somebody');
H.send({ t: 'pin', slot: 0 }); ok(/Only guests/.test((await H.next(m => m.t === 'err')).text), 'the host signs in with Google and has no PIN');
H.send({ t: 'pin', slot: sa }); const { pin, slot } = await H.next(m => m.t === 'pin'), told = await B.next(m => m.t === 'pinNew');
ok(slot === sa && /^\d{4}$/.test(pin), 'the host gets a new PIN, also after the draw'); ok(told.slot === sa && !('pin' in told) && !JSON.stringify(A.msgs).includes(pin), 'the others hear about it, without the PIN');
if (pin !== '1234') ok((await guest('Asha', '1234')).status === 403, 'the old PIN no longer works');
const ask = await guest('asha', pin); ok(ask.status === 200 && ask.json.choose && ask.json.name === 'Asha' && !ask.cookie, 'the new PIN does not let you in yet: first choose your own');
ok((await guest('Asha', pin, pin)).status === 403 && (await guest('Asha', pin, '12')).status === 403, 'your own PIN has to be different, and 4 digits');
const own = pin === '4321' ? '4322' : '4321', inn = await guest('Asha', pin, own); ok(inn.status === 200 && inn.cookie, 'then you are in');
const A2 = new Client('Asha again', inn.cookie), w2 = await A2.open(code); ok(w2.you.slot === sa && w2.giftee && w2.members.find(m => m.slot === sa).has.floss === 1, 'in the same seat, with the same giftee and everything you bought');
ok((await guest('Asha', pin)).status === 403 && (await guest('Asha', own)).cookie, 'the PIN from the host is used up, and your own one works'); ok((await guest('Bala', '5678')).cookie, 'other people keep theirs');
H.clear(); for (let i = 0; i < 8; i++) H.send({ t: 'pin', slot: sb }); ok(!!(await H.next(m => m.t === 'err')), 'not too many at once');

const gone = await page(`/h/${code}`); ok(/names are drawn/.test(og(gone.t, 'description')), 'after the draw the shared link says so');

// ── deleting a house: only its host can, everybody inside is told, and nothing of it is left. The host's other houses stay
{
  const del = async (c, cookie = '') => { const r = await fetch(`${BASE}/api/rooms/${c}`, { method: 'DELETE', headers: { cookie, origin: BASE } }); return { status: r.status, json: await r.json() }; };
  const list = async (cookie) => (await (await fetch(`${BASE}/api/rooms`, { headers: { cookie } })).json()).rooms.map(r => r.code);
  const friend = await post('/auth/dev', { name: 'Meera' }), d = (await post('/api/rooms', { title: 'Short-lived' }, host.cookie)).json.code, g = await post('/auth/guest', { code: d, name: 'Ravi', pin: '1234' });
  const P = [new Client('host', host.cookie), new Client('Meera', friend.cookie), new Client('Ravi', g.cookie)]; for (const c of P) await c.open(d);
  P[0].send({ t: 'draw' }); await P[2].next(m => m.t === 'phase'); P[2].send({ t: 'chat', text: 'hello' }); await P[0].next(m => m.t === 'chat'); await sleep(300);
  ok((await list(friend.cookie)).includes(d) && (await list(host.cookie)).includes(d), 'the house is in the list of everybody who signed in with Google');
  ok((await del(d)).status === 401 && (await del(d, g.cookie)).status === 401, 'a guest cannot delete a house'); ok((await del(d, friend.cookie)).status === 403, 'nor can somebody who is not its host');
  ok((await fetch(`${BASE}/api/rooms/${d}`)).status === 200 && P.every(c => c.ws.readyState === 1), 'so it is still there');
  ok((await del(d, host.cookie)).status === 200, 'the host can, also after the draw');
  for (const c of P) ok(/^Hari deleted this house/.test((await c.next(m => m.t === 'nohouse')).text), `${c.name} is told`); await sleep(300); ok(P.every(c => c.ws.readyState >= 2), 'and disconnected');
  ok((await fetch(`${BASE}/api/rooms/${d}`)).status === 404 && (await del(d, host.cookie)).status === 404, 'the house is gone'); ok(!(await list(friend.cookie)).includes(d) && !(await list(host.cookie)).includes(d), 'from every list too');
  ok((await post('/auth/guest', { code: d, name: 'Ravi', pin: '1234' })).status === 403 && (await new Client('Ravi', g.cookie).open(d)).t === 'nohouse', 'nobody gets back in with the old link');
  ok((await list(host.cookie)).includes(code) && !H.closed, 'the other house of this host is untouched');
}
[...all, A2].forEach(c => c.close()); console.log(`extras: ${checks} checks passed`); process.exit(0);
