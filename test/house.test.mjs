// node test/house.test.mjs: the house keeps going when one game throws, and sets its alarm again if it was lost. No server: a pretend Durable Object.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'cloudflare:workers' ? { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true } : next(s, c));`));
globalThis.WebSocketRequestResponsePair = class {};
const { HouseRoom } = await import('../src/house-room.js'), T = await import('../src/games/tables.js');
let alarmAt = null; const sent = [], ws = { readyState: 1, deserializeAttachment: () => ({ sub: 'a' }), send: (s) => sent.push(JSON.parse(s)) };
const ctx = { storage: { sql: { exec: () => ({ toArray: () => [] }) }, getAlarm: async () => alarmAt, setAlarm: async (t) => { alarmAt = t; } }, getWebSockets: () => [ws], setWebSocketAutoResponse() {} };
const H = new HouseRoom(ctx, {}), real = console.error; console.error = () => {};
const c = { now: Date.now() - 60000, rng: () => 0.5, online: () => true };
const start = (id) => { const t = H.table(id); T.sit(t, 'a'); T.sit(t, 'b'); T.start(t, 'a', c); t.deadline = Date.now() - 10; return t; };
const bad = start('ladders'); start('ttt').g.until = 0; bad.g.turn = 9; bad.players.length = 1; bad.g.out = null;   // ladders is now broken: its clock step throws
await H.alarm(); assert.ok(alarmAt > 0, 'the alarm is set again');
assert.ok(H.table('ttt').deadline > Date.now(), 'the other table moved on although one threw'); assert.equal(H.table('ladders').phase, 'playing', 'tried again first');
for (let i = 0; i < 2; i++) { H.table('ladders').deadline = 1; await H.alarm(); }
assert.equal(H.table('ladders').phase, 'waiting', 'after three times the chairs are given back'); assert.deepEqual(H.table('ladders').seats, ['a', 'b']);
assert.ok(sent.some(m => m.t === 'table' && m.id === 'ladders' && m.pub.phase === 'waiting'), 'and the phones are told');
// a move that throws leaves no half-made change behind
const was = JSON.stringify(H.table('ttt')); assert.throws(() => H.play('ttt', (t) => { t.g.matches = null; throw new Error('x'); })); assert.equal(JSON.stringify(H.table('ttt')), was);
// an alarm that was lost (its time is long past) is set again
H.alarmAt = alarmAt = Date.now() - 60000; H.table('ttt').deadline = Date.now() + 5000; await H.schedule(); assert.equal(alarmAt, H.table('ttt').deadline, 'set again');
console.error = real; console.log('house: 8 checks passed'); process.exit(0);
