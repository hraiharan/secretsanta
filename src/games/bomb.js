// Bomb Squad: a glitter bomb wrapped as a present. One person has it on their phone, the others have the manual, and nobody has both.
// The present has two sides with two or three things on each. When one side is done it is turned over and somebody else gets it. Three mistakes or no time left: glitter.
// The manual for one thing is a short list of lines, the first line that fits is right. It is cut into two pages, and different people hold them (with two players one person has both).
// Views: only the person at the bomb gets `bomb` (what it looks like), only the others get `pages`. What people tell each other is made here from what they really have,
// so nobody has to talk or type: a phone sends "tell them about the tag", never the text itself. The right move is worked out here and is in no view.
import { shuffle, active, here, note, int } from './util.js';
import { STEP, fits, holds } from '../../public/shared/bomb.js';
export const live = true, min = 2, max = 4, options = { level: ['easy', 'medium', 'hard'] };
export const LEVELS = { easy: { sides: [2, 2], time: 270000, lines: 3, wires: [3, 4], seq: 3 }, medium: { sides: [3, 2], time: 270000, lines: 4, wires: [4, 5], seq: 4 }, hard: { sides: [3, 3], time: 255000, lines: 5, wires: [5, 5], seq: 5, double: true } };
const READY = 20000, TURN = 9000, END = 9000, LOST = 12000, MISSES = 3;

const roll = (rng, n) => Math.floor(rng() * n), pick = (rng, a) => a[roll(rng, a.length)], family = ([k, a]) => ({ even: 'par', odd: 'par', over: 'size', under: 'size', has: 'c' + a, two: 'c' + a })[k] || k;
const FACTS = [['even'], ['odd'], ['over'], ['under'], ...[0, 1, 2, 3].map(c => ['ribbon', c]), ...[1, 2, 3].map(n => ['bells', n])];
const four = (k, n = 4) => Array.from({ length: n }, (_, i) => [k, i]);
// which wire (or number) a line means on this present, -1 when there is no such wire
export function means(d, look) { const [k, a, b] = d; if (k !== 'cut') return a; return a === 'at' ? (b < look.w.length ? b : -1) : a === 'first' ? look.w.indexOf(b) : look.w.lastIndexOf(b); }

// The list of lines: the one that is right is chosen first (each about equally often), then conditions that make it so. The first line always asks about the thing itself.
function rules(rng, count, own, facts, look, act, double) {
  for (;;) {
    const right = roll(rng, count), used = new Set(), out = []; let bad = false;
    const draw = (pool, want) => { const p = pool.filter(c => !used.has(family(c)) && (want === null || holds(c, facts, look) === want)); if (!p.length) { bad = true; return ['even']; } const f = pick(rng, [...new Set(p.map(family))]), c = pick(rng, p.filter(x => family(x) === f)); used.add(f); return c; };
    for (let i = 0; i < count - 1 && !bad; i++) {
      const want = i < right ? false : i === right ? true : null, two = double && (i === 1 || i === 2), all = [...own, ...FACTS]; let l;
      if (!two) l = { c: [draw(i ? all : own, want)] };
      else { const u = rng() < 0.5, x = want === null ? null : want || rng() < 0.6, a = draw(all, x), b = draw(all, want === null ? null : want ? !u : x ? u : null); l = { c: [a, b], u }; }
      out.push(l);
    }
    if (bad) continue; out.push({ c: [] }); if (out.findIndex(l => fits(l, facts, look)) !== right) continue;
    const seen = new Set(), answer = {};
    for (const i of [right, ...out.keys()]) { if (out[i].d) continue; let d, ok = false; for (let k = 0; k < 60 && !ok; k++) { d = act(i === right || i === count - 1); const m = means(d, look); ok = !seen.has(JSON.stringify(d)) && (i === right ? m !== -1 : JSON.stringify(m) !== answer.is) && !out[i].c.some(c => c[0] === 'has' && c[2] === 0 && d[2] === c[1] && d[1] !== 'at'); } if (!ok) { bad = true; break; } seen.add(JSON.stringify(d)); out[i].d = d; if (i === right) answer.is = JSON.stringify(means(d, look)); }
    if (!bad) return { lines: out, right };
  }
}
// one thing on the present: what it looks like (look), its two pages, and what is right (goal = the moves in order)
function make(kind, L, facts, rng) {
  if (kind === 'wires') {
    const n = L.wires[0] + roll(rng, L.wires[1] - L.wires[0] + 1), hues = shuffle([0, 1, 2, 3, 4], rng).slice(0, 3), w = Array.from({ length: n }, () => pick(rng, hues)), look = { w }, own = [0, 1, 2, 3, 4].flatMap(c => [['has', c, 0], ['has', c, 1], ['two', c], ['last', c], ['first', c]]);
    const { lines, right } = rules(rng, L.lines, own, facts, look, (sure) => (rng() < 0.4 || (sure && rng() < 0.3) ? ['cut', 'at', roll(rng, n)] : ['cut', pick(rng, ['first', 'last']), pick(rng, sure || rng() < 0.7 ? w : [0, 1, 2, 3, 4])]), L.double);
    return { kind, look, lines, goal: [means(lines[right].d, look)] };
  }
  if (kind === 'button') { const look = { color: roll(rng, 4), word: roll(rng, 4), lamp: roll(rng, 4) }, own = [...four('lamp'), ...four('color'), ...four('word')]; let r; do r = rules(rng, L.lines, own, facts, look, () => ['let', 1 + roll(rng, 5)], L.double); while (!r.lines.some(l => l.c.some(c => c[0] === 'lamp'))); return { kind, look, lines: r.lines, goal: [means(r.lines[r.right].d)] }; }
  if (kind === 'dial') { const look = { lit: roll(rng, 5), plate: roll(rng, 5), at: 1 + roll(rng, 6) }, own = [...four('lit', 5), ...four('plate', 5)], { lines, right } = rules(rng, L.lines, own, facts, look, () => ['turn', 1 + roll(rng, 6)], L.double); return { kind, look, lines, goal: [means(lines[right].d)] }; }
  if (kind === 'keys') {
    const all = shuffle(Array.from({ length: 12 }, (_, i) => i), rng), keys = all.slice(0, 4), look = { keys }, only = (l) => l.filter(k => keys.includes(k)), n = L.double ? 3 : 2; let r;
    do r = rules(rng, n, Array.from({ length: 12 }, (_, i) => ['sees', i]), facts, look, () => ['order', shuffle([...keys, ...shuffle(all.slice(4), rng).slice(0, 2)], rng)], false); while (new Set(r.lines.map(l => only(l.d[1]).join())).size < n);
    return { kind, look, lines: r.lines, goal: only(r.lines[r.right].d[1]).map(k => keys.indexOf(k)) };
  }
  const seq = []; while (seq.length < L.seq) { const c = roll(rng, 4); if (seq.length < 2 || seq.at(-1) !== c || seq.at(-2) !== c) seq.push(c); } if (new Set(seq).size < 2) seq[0] = (seq[0] + 1) % 4;
  let to; do to = shuffle([0, 1, 2, 3], rng); while (to.filter((v, i) => v === i).length > 1); const look = { seq }, map = to.map((b, a) => ({ c: [], d: ['map', a, b] }));
  if (L.lines < 4) return { kind, look, lines: [], map, goal: seq.map(c => to[c]) };
  for (;;) { const back = rng() < 0.5, u = rng() < 0.5, a = pick(rng, FACTS), b = pick(rng, FACTS), l = L.double ? { c: [a, b], u } : { c: [a] }; if ((L.double && family(a) === family(b)) || fits(l, facts, look) !== back) continue; return { kind, look, lines: [{ ...l, d: ['back'] }, { c: [], d: ['same'] }], map, goal: (back ? [...seq].reverse() : seq).map(c => to[c]) }; }
}
// a page: half of the list. For the lights the first page also has the order
const cut = (m) => Math.max(1, Math.floor(m.lines.length / 2));
const half = (m, h) => (m.map ? (h ? m.map.slice(2) : [...m.lines, ...m.map.slice(0, 2)]) : h ? m.lines.slice(cut(m)) : m.lines.slice(0, cut(m)));
export const pageOf = (s, m, h) => half(s.mods[s.side][m], h);

export function create(n, rng, now, opts = {}) {
  const level = Object.hasOwn(LEVELS, opts.level) ? opts.level : 'easy', L = LEVELS[level], facts = { tag: 10 + roll(rng, 90), ribbon: roll(rng, 4), bells: 1 + roll(rng, 3) }, all = (v) => Array(n).fill(v);
  let kinds; const count = L.sides[0] + L.sides[1]; do kinds = [...shuffle(['wires', 'button', 'keys', 'lights', 'dial'], rng), pick(rng, ['wires', 'dial', 'keys'])].slice(0, count); while (count > 5 && kinds.slice(0, 3).includes(kinds[5]) === false);
  const made = kinds.map(k => ({ ...make(k, L, facts, rng), done: false, step: 0, seen: false }));
  const s = { level, facts, mods: [made.slice(0, L.sides[0]), made.slice(L.sides[0])], side: 0, bomber: roll(rng, n), parts: [], miss: 0, won: null, why: '', left: L.time, boom: 0, told: {}, looks: {}, tips: [], none: [], asks: [], said: 0, ready: all(false), lost: all(0), phase: 'ready', len: READY, until: now + READY, away: all(false), out: all(false), over: false, n: 0, log: [] };
  deal(s, rng); return s;
}
// who reads: everybody except the person at the bomb (and people whose phone has gone quiet, as long as there is somebody else)
const readers = (s) => { const a = active(s).filter(p => p !== s.bomber), b = a.filter(p => !s.away?.[p]); return b.length ? b : a; };
function deal(s, rng) {
  const r = shuffle(readers(s), rng); s.parts = []; let i = 0; s.mods[s.side].forEach((_, m) => [0, 1].forEach(h => { s.parts.push({ m, h, p: r.length ? r[(r.length === 2 ? i + m : i) % r.length] : -1 }); i++; }));
}
function handOn(s, from) { for (const x of s.parts.filter(x => from.includes(x.p))) { const r = readers(s).filter(p => !from.includes(p)), c = (p) => s.parts.filter(y => y.p === p && !s.mods[s.side][y.m].done).length; if (r.length) x.p = r.sort((a, b) => c(a) - c(b))[0]; } }
// somebody else gets the present: the one who has waited longest for it (the next number round the table)
const after = (s, p) => { const n = s.out.length, a = here(s).length ? here(s) : active(s); for (let k = 1; k <= n; k++) if (a.includes((p + k) % n) && (p + k) % n !== p) return (p + k) % n; return p; };
function takeOver(s, now) { const old = s.bomber, next = after(s, old); if (next === old) return; s.bomber = next; handOn(s, [next]); s.asks = []; note(s, 'take', next); }
function go(s, phase, ms, now) { s.phase = phase; s.len = ms; s.until = now + ms; s.ready = s.ready.map(() => false); }
function run(s, now) { s.phase = 'play'; s.len = LEVELS[s.level].time; s.boom = now + s.left; clock(s, now); }
function clock(s, now) { if (s.phase !== 'play') return; s.until = s.boom; active(s).forEach(p => { if (s.lost[p]) s.until = Math.min(s.until, Math.max(now + 50, s.lost[p] + LOST)); }); }
function finish(s, won, why, now) { s.left = Math.max(0, s.boom - now); s.won = won; s.why = why; note(s, won ? 'won' : 'boom', s.bomber, { why }); go(s, 'end', END, now); }
function right(s, m, rng, now) {
  const x = s.mods[s.side][m]; x.step++; if (x.step < x.goal.length) return; x.done = true; s.asks = s.asks.filter(a => a.m !== m); note(s, 'done', s.bomber, { m, kind: x.kind }); if (!s.mods[s.side].every(y => y.done)) return;
  if (s.side === 1) return finish(s, true, '', now); s.left = Math.max(0, s.boom - now); s.side = 1; s.told = {}; s.looks = {}; s.tips = []; s.none = []; s.asks = []; s.bomber = after(s, s.bomber); s.turned = true; deal(s, rng); note(s, 'turn', s.bomber); go(s, 'turn', TURN, now);
}
function wrong(s, m, now) { s.miss++; note(s, 'miss', s.bomber, { m, kind: s.mods[s.side][m].kind }); if (s.miss >= MISSES) finish(s, false, 'three', now); }
export function act(s, p, a, rng, now) {
  if (a.k === 'ready') { if (s.phase !== 'ready' && s.phase !== 'turn') return 'It has started already.'; s.ready[p] = true; return nudge(s, rng, now); }
  if (s.phase !== 'play') return 'Wait a moment.'; const side = s.mods[s.side], m = int(a.m), x = side[m], mine = p === s.bomber;
  if (a.k === 'tell') {
    if (!mine) return 'Only the person with the present can see that.'; if (['tag', 'ribbon', 'bells'].includes(a.f)) s.told[a.f] = s.facts[a.f]; else if (x && a.f === 'look') { s.looks[m] = seenLook(x); } else return 'Pick something on the present.';
    s.asks = s.asks.filter(q => !(q.f === a.f && (a.f !== 'look' || q.m === m))); note(s, 'tell', p, { f: a.f, m: a.f === 'look' ? m : -1 }); return;
  }
  if (a.k === 'ask') {
    if (mine) return 'You can see it yourself.'; if (!['tag', 'ribbon', 'bells'].includes(a.f) && !(a.f === 'look' && x && !x.done)) return 'Ask about something on the present.'; const q = { p, f: a.f, m: a.f === 'look' ? m : -1 };
    s.asks = [...s.asks.filter(o => !(o.f === q.f && o.m === q.m)), q].slice(-6); note(s, 'ask', p, { f: q.f, m: q.m }); return;
  }
  if (!x) return 'Pick something on the present.'; if (x.done) return 'That one is done already.';
  if (a.k === 'tip' || a.k === 'none') {
    const h = a.h === 1 ? 1 : 0; if (!s.parts.some(o => o.m === m && o.h === h && o.p === p)) return 'That page is not yours.';
    if (a.k === 'none') { if (h || x.map) return 'There is no page after this one.'; s.none = [...s.none.filter(o => o.m !== m), { m, p }]; s.tips = s.tips.filter(t => t.m !== m || t.p !== p); note(s, 'none', p, { m }); return; }
    const l = half(x, h)[int(a.i)]; if (!l) return 'Tap a line on your page.'; const key = l.d[0] === 'map' ? l.d[1] : -1; s.said++;
    s.tips = [...s.tips.filter(t => !(t.m === m && t.key === key)), { m, p, key, d: l.d, n: s.said }]; if (!h) s.none = s.none.filter(o => o.m !== m); note(s, 'tip', p, { m, d: l.d }); return;
  }
  if (!mine) return 'Only the person with the present can do that.'; const v = int(a.i);
  if (a.k === 'hold') { if (x.kind !== 'button') return 'You cannot hold that.'; x.seen = true; return; }
  if (a.k === 'let') {                       // the phone says which number was lit when the finger went up (and the one before, if it had only just changed): a slow connection cannot make a good move wrong
    const w = int(a.w); if (x.kind !== 'button' || !x.seen) return 'Press the button and hold it.'; if (v < 0 || v > 5 || w < -1 || w > 5 || (w >= 0 && (w + 1) % 6 !== v)) return 'Hold it down and watch the numbers.';
    if (v === x.goal[0] || w === x.goal[0]) return right(s, m, rng, now); if (v === 0 || w === 0) return; return wrong(s, m, now);
  }
  const kind = { cut: 'wires', key: 'keys', light: 'lights', dial: 'dial' }[a.k]; if (kind !== x.kind) return 'That does not work here.';
  if (a.k === 'dial' ? v < 1 || v > 6 : v < 0 || v >= (kind === 'wires' ? x.look.w.length : 4)) return 'There is nothing there.';
  if (kind === 'keys' && x.goal.slice(0, x.step).includes(v)) return 'You have pressed that one already.';
  return v === x.goal[x.step] ? right(s, m, rng, now) : wrong(s, m, now);
}
// everybody ready: go. And somebody who has lost their connection gets twelve seconds before the others take what they had
export function nudge(s, rng, now) {
  active(s).forEach(p => { if (!s.away?.[p]) { if (s.lost[p] && s.phase === 'play' && p !== s.bomber && !s.parts.some(x => x.p === p)) { const c = s.parts.filter(x => !s.mods[s.side][x.m].done), rich = c.find(x => c.filter(y => y.p === x.p).length > 1); if (rich) rich.p = p; } s.lost[p] = 0; } else if (!s.lost[p]) s.lost[p] = now; });
  const w = here(s); if ((s.phase === 'ready' || s.phase === 'turn') && w.length && w.every(p => s.ready[p])) s.until = Math.min(s.until, now + 600); clock(s, now);
}
function missing(s, now) { const gone = active(s).filter(p => s.lost[p] && s.away?.[p] && now >= s.lost[p] + LOST - 60); gone.forEach(p => { s.lost[p] = 0; }); if (gone.includes(s.bomber) && here(s).length) takeOver(s, now); const g = gone.filter(p => p !== s.bomber); if (g.length && readers(s).some(p => !g.includes(p))) handOn(s, g); }
export function tick(s, rng, now) {
  if (s.phase === 'ready' || s.phase === 'turn') { if (s.away?.[s.bomber] && here(s).length) takeOver(s, now); return run(s, now); }
  if (s.phase === 'play') { if (now >= s.boom) return finish(s, false, 'time', now); missing(s, now); return clock(s, now); }
  s.over = s.won ? active(s) : [];
}
export function quit(s, p, rng, now) {
  s.out[p] = true; s.lost[p] = 0; note(s, 'quit', p); const left = active(s); if (s.phase === 'end') { if (!left.length) s.over = []; return; } if (left.length < 2) { s.over = []; s.why = 'left'; return; }
  s.asks = s.asks.filter(a => a.p !== p); if (p === s.bomber) takeOver(s, now); else handOn(s, [p]); nudge(s, rng, now);
}
const seenLook = (x) => (x.kind === 'button' ? { color: x.look.color, word: x.look.word, ...(x.seen ? { lamp: x.look.lamp } : {}) } : x.kind === 'dial' ? { lit: x.look.lit, plate: x.look.plate } : x.look);
export function view(s, p = null) {
  const side = s.mods[s.side], v = { phase: s.phase, len: s.len, until: s.until, boom: s.phase === 'play' ? s.boom : 0, left: s.left, level: s.level, side: s.side, bomber: s.bomber, kinds: side.map(x => x.kind), done: side.map(x => x.done), steps: side.map(x => x.step), size: side.map(x => x.goal.length), miss: s.miss, told: s.told, looks: s.looks, tips: s.tips, none: s.none, asks: s.asks, parts: s.parts, ready: s.ready, turned: !!s.turned, won: s.won, why: s.why, away: s.out.map((_, i) => !!s.away?.[i]), out: s.out, over: s.over, n: s.n, log: s.log };
  if (p === null) return v; v.me = p; if (s.over) return v;
  if (p === s.bomber) v.bomb = { ...s.facts, mods: side.map(x => ({ ...seenLook(x), ...(x.kind === 'dial' ? { at: x.look.at } : {}), ...(x.done && x.kind === 'wires' ? { cut: x.goal[0] } : {}), ...(x.kind === 'keys' ? { down: x.goal.slice(0, x.step) } : {}) })) };
  else v.pages = s.parts.filter(o => o.p === p).map(o => ({ m: o.m, h: o.h, lines: half(side[o.m], o.h) }));
  return v;
}
