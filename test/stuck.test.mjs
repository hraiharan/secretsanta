// node test/stuck.test.mjs [game ids]: nothing may ever get stuck. Pure rules and a pretend clock, no server.
// Every game is played by nobody at all, and then from every phase it goes through: somebody drops out (and comes back), leaves, the host leaves,
// only one is left, everybody is offline, a new round starts with other people, and rubbish arrives. Each time the game has to reach the end by itself.
import assert from 'node:assert/strict';
import * as T from '../src/games/tables.js';
import { pickOf, bots, live } from './bots.mjs';
let checks = 0; const ok = (c, m) => { assert.ok(c, m); checks++; };
const dice = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const only = process.argv.slice(2), ids = Object.keys(T.GAMES).filter(i => !only.length || only.includes(i));
const all = { ...live }; for (const id of ids) if (T.GAMES[id].live && !all[id]) all[id] = (await import(`./play/${id}.mjs`)).default;

const copy = (t) => JSON.parse(JSON.stringify(t));
function world(seed) { const gone = new Set(); return { gone, c: { now: 1e6, rng: dice(seed), online: (w) => !gone.has(w) } }; }
// a number that is not a number would be saved as null and break the game later
const sound = (v, path, where) => { if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${path} = ${v}`); else if (v && typeof v === 'object') for (const k in v) sound(v[k], path + '.' + k, where); };
const look = (t, c) => { T.publicView(t, (w) => +w.slice(1), c.now); for (const w of t.players) T.privateView(t, w, c.now); T.extra(t); };
// what the house does when a connection goes or comes back (house-room.js: closed and fetch)
function drop(t, w, W) {
  W.gone.add(w); if (t.phase !== 'playing') return;
  if (T.isLive(t)) T.presence(t, W.c); else if (t.players[t.g.turn] === w) t.deadline = Math.min(t.deadline, W.c.now + T.AWAY_MS);
}
function back(t, w, W) { W.gone.delete(w); if (t.phase === 'playing' && T.isLive(t)) T.presence(t, W.c); }
// the clock alone, as the alarm drives it: it must always be set, and always move on
function wait(t, W, where, until = Infinity) {
  const c = W.c, start = c.now;
  for (let n = 0; t.phase === 'playing' && c.now < until; n++) {
    assert.ok(t.deadline > 0, `${where}: no deadline (${t.g?.phase})`);
    assert.ok(n < 20000 && c.now - start < 40 * 60000, `${where}: still playing after ${n} steps and ${((c.now - start) / 60000).toFixed(0)} minutes (${t.g?.phase})`);
    const was = c.now = Math.max(c.now, t.deadline), r = T.timeout(t, c);
    assert.ok(r && (t.phase !== 'playing' || t.deadline > was), `${where}: the clock does not move on (${t.g?.phase}, ${t.deadline - was})`);
    if (n % 25 === 0) look(t, c);
  }
}
const ends = (t, W, where) => { wait(t, W, where); ok(t.phase === 'over' && Array.isArray(t.winners), `${where}: ends`); sound(t.g, 'g', where); look(t, W.c); };

// everybody who is there plays a moment
function move(id, t, W) {
  const c = W.c;
  if (!T.GAMES[id].live) { const w = t.players[t.g.turn]; c.now += 3000; if (!W.gone.has(w)) T.act(t, w, bots[id](T.privateView(t, w, c.now), c.rng), c); }
  else {
    c.now += 150 + Math.floor(c.rng() * 250); all[id].peek?.(t.g);
    for (const w of t.players) { if (t.phase !== 'playing') return; const v = !W.gone.has(w) && T.privateView(t, w, c.now); if (!v) continue; const a = all[id].bot(v, c.rng, c.now); if (a) { T.act(t, w, a, c); if (t.phase === 'playing') all[id].peek?.(t.g); } }
  }
  if (t.phase === 'playing' && c.now >= t.deadline) T.timeout(t, c);
}
const stage = (t) => [t.g.phase || t.g.S?.ph || (t.g.matches ? '' : 'turn'), t.g.matches?.[0]?.st, t.g.side, t.g.gold].filter(x => x !== undefined && x !== false && x !== '').join('/');
function table(id, n, W, opts = {}) {
  const t = T.newTable(id); t.opts = opts; for (let i = 0; i < n; i++) T.sit(t, 'p' + i);
  const r = T.start(t, 'p0', W.c); ok(!r.error, `${id}: starts with ${n}: ${r.error}`); return t;
}

// rubbish: every kind of move with every kind of value
const KINDS = 'play draw pass jingle catch bluff ok flip roll move a pick guess say clue vote team job fell gift door fin sit hit use swap turn mark room ready pin ask answer test check read hint try quick tell tip none hold let cut key light dial put star take give drop lose shoo steal kick miss build up sell throw done __proto__ constructor toString'.split(' ');
const FIELDS = 'i a b p s v t u f m h r c n l q w x z d dx dz who card color cards on plant bad by big ms'.split(' ');
const JUNK = [undefined, null, 0, 1, 2, 3, -1, 7, 99, 1e9, -1e9, 1.5, 1e308, '', 'x', '1', '__proto__', 'constructor', 'toString', 'length', true, false, [], [0], [0, 1], [-1], [1e9], ['__proto__'], {}, { length: 3 }, 'y'.repeat(300), JSON.parse('{"__proto__":{"x":1}}')];
function rubbish(t, W, r, where) {
  const c = W.c;
  for (let n = 0; n < 250 && t.phase === 'playing'; n++) {
    const a = r() < 0.05 ? pickOf(JUNK, r) : { k: pickOf(KINDS, r) }; if (a && typeof a === 'object' && !Array.isArray(a)) for (let j = Math.floor(r() * 6); j > 0; j--) { const f = pickOf(FIELDS, r); if (r() < 0.9) a[f] = r() < 0.5 ? Math.floor(r() * 6) : pickOf(JUNK, r); }
    if (a?.k === '__proto__' && !where.includes(t.id)) continue;
    const w = pickOf([...t.players, 'stranger'], r), was = JSON.stringify(a);
    try { T.act(t, w, a, c); T.relay(t, w, pickOf([a, [0, 1], [0, 1, 2, 3, 4, 5, 6], [1, -5], [2, 1, 1], [4], [1, 2, 9, 9, 9]], r), c); look(t, c); }
    catch (e) { assert.fail(`${where}: ${was} from ${w} in ${t.g.phase} threw ${e.stack.split('\n').slice(0, 3).join(' | ')}`); }
    if (n % 20 === 19) { sound(t.g, 'g', `${where} after ${was}`); c.now += 500; if (t.phase === 'playing' && c.now >= t.deadline) T.timeout(t, c); }
  }
}

const bad = [];
for (const id of ids) try {
  const G = T.GAMES[id], sizes = [...new Set([G.solo ? 1 : G.min, G.min, G.max])];
  // nobody does anything at all, from start to end
  const options = [{}, ...Object.entries(G.options || {}).flatMap(([k, l]) => l.map(v => ({ [k]: v })))];
  for (const n of sizes) for (const o of options) for (let seed = 1; seed <= 3; seed++) { const W = world(seed * 31 + n); ends(table(id, n, W, o), W, `${id} idle, ${n} people ${JSON.stringify(o)}`); }
  // from every phase
  const seen = new Set();
  for (let seed = 1; seed <= 6; seed++) {
    const W = world(seed * 101), n = seed % 3 === 0 ? G.max : seed % 3 === 1 ? G.min : Math.min(G.max, G.min + 2), t = table(id, n, W);
    for (let step = 0; t.phase === 'playing' && step < 6000; step++) {
      const key = `${n}:${stage(t)}`;
      if (!seen.has(key)) {
        seen.add(key); const where = `${id} ${n} people, at ${stage(t)}`, others = t.players.filter(w => w !== 'p0');
        const turn = G.live ? t.players[t.g.bomber ?? t.g.order?.[t.g.at ?? t.g.turn] ?? t.g.turn ?? 1] || 'p1' : t.players[t.g.turn];
        const from = (name, f) => { const x = copy(t), V = world(seed * 7 + name.length); V.c.now = W.c.now; f(x, V, `${where}: ${name}`); };
        for (const w of new Set([turn, 'p0', t.players.at(-1)])) {
          from(`${w} drops out`, (x, V, at) => { drop(x, w, V); ends(x, V, at); });
          from(`${w} drops out, comes back`, (x, V, at) => { drop(x, w, V); wait(x, V, at, V.c.now + 8000); back(x, w, V); for (let i = 0; i < 40 && x.phase === 'playing'; i++) move(id, x, V); ends(x, V, at); });
          from(`${w} leaves`, (x, V, at) => { T.leave(x, w, V.c); V.gone.add(w); look(x, V.c); for (let i = 0; i < 40 && x.phase === 'playing'; i++) move(id, x, V); ends(x, V, at); });
        }
        from('only one is left', (x, V, at) => { for (const w of others) if (x.phase === 'playing') { T.leave(x, w, V.c); V.gone.add(w); look(x, V.c); } ends(x, V, at); });
        from('everybody else drops out', (x, V, at) => { for (const w of others) drop(x, w, V); ends(x, V, at); });
        from('everybody offline, then back', (x, V, at) => { for (const w of x.players) drop(x, w, V); wait(x, V, at, V.c.now + 20000); for (const w of x.players) back(x, w, V); for (let i = 0; i < 40 && x.phase === 'playing'; i++) move(id, x, V); ends(x, V, at); });
        from('everybody offline for good', (x, V, at) => { for (const w of x.players) drop(x, w, V); ends(x, V, at); });
        from('rubbish', (x, V, at) => { rubbish(x, V, dice(seed * 997), at); ends(x, V, at); });
      }
      move(id, t, W);
    }
    ends(t, W, `${id} played`);
    // a new round straight away, with other people
    for (const w of [...t.seats]) if (w !== 'p0') T.leave(t, w, W.c);
    for (let i = 1; i < G.min; i++) T.sit(t, 'q' + i);
    const r = T.start(t, 'p0', W.c); if (t.seats.includes('p0')) { ok(!r.error, `${id}: new round: ${r.error}`); ends(t, W, `${id} second round`); }
  }
  ok(seen.size, `${id}: phases ${[...seen]}`);
} catch (e) { bad.push(e.message); }
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`stuck: ${checks} checks passed`);
