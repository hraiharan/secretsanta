// Escape Room: locked in Santa's study. Everybody has other clues on their phone, and only all of them together open a lock. All win or all lose.
// Rooms come in stages of one or two locks, and the door is always the last one. A stage is only made up when it opens.
// Every lock has just enough clues: together they leave exactly one answer, and without any one of them there is more than one. So nobody can open
// a lock with their own notes alone (the notes of a lock always go to at least two people), and nothing has to be guessed.
import { shuffle, active, here, note, tidy, seedOf } from './util.js';
import { LEVELS, LOCKS, SYMBOLS, THINGS, PLACES, QUICK, holds, answers, possible, say } from '../../public/shared/escape.js';
export const live = true, min = 2, max = 6, solo = true, options = { level: Object.keys(LEVELS) }, READY = 8000, END = 8000, STUCK = 3000;
const pick = (a, rng) => a[Math.floor(rng() * a.length)], die = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1)), upTo = (n) => Array.from({ length: n }, (_, i) => i);

export function create(n, rng, now, opts = {}) {
  const level = LEVELS[opts.level] ? opts.level : 'easy', L = LEVELS[level], kinds = shuffle(Object.keys(LOCKS).filter(t => t !== 'door'), rng), plan = [...L.stages.map(k => kinds.splice(0, k)), ['door']];
  const s = { level, look: { seed: seedOf(rng), candles: die(rng, 2, 6), socks: die(rng, 3, 6), mice: die(rng, 2, 6), flakes: die(rng, 2, 7) }, plan, stage: -1, locks: [], phase: 'ready', from: now + READY, until: now + READY, ends: 0, left: 0, wrong: 0, hints: 0, opened: Array(n).fill(0), said: [], talks: 0, spoke: Array(n).fill(0), out: Array(n).fill(false), over: false, n: 0, log: [] };
  open(s, rng); return s;
}
const total = (s) => s.plan.flat().length;
// the next stage: make its locks and hand out the clues
function open(s, rng) { s.stage++; for (const t of s.plan[s.stage]) { const l = make(t, LEVELS[s.level], s.look, rng); s.locks.push(l); deal(s, l, rng); } }
export function make(t, L, look, rng) {
  let d = {}, sol;
  if (t === 'code' || t === 'door') { d.n = t === 'door' ? L.door : L.wheels; if (t === 'door') d.sym = shuffle(upTo(SYMBOLS.length), rng).slice(0, d.n); sol = upTo(d.n).map(() => die(rng, 1, 9)); sol[die(rng, 0, d.n - 1)] = look[pick(Object.keys(THINGS), rng)]; }
  else if (t === 'clock') sol = [die(rng, 1, 12), die(rng, 1, 12)];
  else if (t === 'order') { d.n = L.books; d.sym = shuffle(upTo(SYMBOLS.length), rng).slice(0, d.n); sol = shuffle(upTo(d.n), rng); }
  else if (t === 'lamps') { d.n = L.lamps; do sol = upTo(d.n).map(() => die(rng, 0, 1)); while (sol.every(x => x === sol[0])); }
  else if (t === 'gift') { const all = []; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 3; c++) all.push([a, b, c]); d.items = shuffle(all, rng).slice(0, L.gifts); sol = [die(rng, 0, L.gifts - 1)]; }
  else sol = [die(rng, 0, PLACES.length - 1)];
  const l = { t, d, sol, clues: [], given: [], hints: [], tries: [], stuck: 0, done: null, by: -1 }, facts = t === 'door' ? chain(l, look, rng) : choose(l, L, look, rng);
  if (t === 'door' && facts.some(f => answers(t, d, look, [...l.given, ...facts.filter(x => x !== f)]).length < 2)) return make(t, L, look, rng);      // two symbols that add up to 18 are both 9: too easy, another door
  l.clues = facts.map(f => ({ f, who: [], read: null })); return l;
}
// the door: one symbol is scratched into the wood, and every other clue ties a new symbol to one that is already known
function chain({ d, sol, given }, look, rng) {
  const [root, ...rest] = shuffle(upTo(d.n), rng), known = [root], out = []; given.push(['at', root, sol[root]]);
  for (const i of rest) {
    const j = pick(known, rng), a = sol[i], b = sol[j], thing = Object.keys(THINGS).filter(k => look[k] === a), can = [['pair', i, j, a + b]];
    if (a > b) can.push(['more', i, j, a - b]); if (b > a) can.push(['more', j, i, b - a]); if (a === b) can.push(['eq', i, j]); if (a === 2 * b) can.push(['twice', i, j]); if (b === 2 * a) can.push(['twice', j, i]);
    out.push(thing.length && rng() < 0.6 ? ['count', i, pick(thing, rng)] : pick(can, rng)); known.push(i);
  }
  return shuffle(out, rng);
}
function pool({ t, d, sol }, hard, look) {                                             // true things to say about the answer, and at the end some that are sure to settle it
  const f = [], n = sol.length;
  if (t === 'code' || t === 'clock') {
    for (let i = 0; i < n; i++) {
      for (const k in THINGS) if (look[k] === sol[i]) f.push(['count', i, k], ['count', i, k]);
      f.push(['odd', i, sol[i] % 2]); for (const x of t === 'clock' ? [3, 5, 8, 10] : [3, 5, 7]) f.push(sol[i] > x ? ['gt', i, x] : ['lt', i, x + 1]);
      for (let j = 0; j < n; j++) if (i !== j) { if (i < j) f.push(['pair', i, j, sol[i] + sol[j]]); if (sol[i] > sol[j]) f.push(['more', i, j, sol[i] - sol[j]]); if (sol[i] === sol[j] && i < j) f.push(['eq', i, j]); if (sol[i] === 2 * sol[j]) f.push(['twice', i, j]); }
    } if (n > 2) f.push(['sum', sol.reduce((a, b) => a + b, 0)]);
    return [f, sol.map((x, i) => ['at', i, x])];
  }
  if (t === 'order') {
    const at = (a) => sol.indexOf(a); for (let a = 0; a < n; a++) { for (const p of [0, 1, n - 1]) if (at(a) !== p) f.push(['notat', a, p]); if (!hard) f.push(['place', a, at(a)]); for (let b = 0; b < n; b++) { if (at(a) < at(b)) f.push(['before', a, b]); if (at(a) + 1 === at(b)) f.push(['next', a, b]); if (a < b && Math.abs(at(a) - at(b)) > 1) f.push(['apart', a, b, Math.abs(at(a) - at(b)) - 1]); } }
    return [f, sol.map((a, i) => ['place', a, i])];
  }
  if (t === 'lamps') {
    f.push(['many', sol.reduce((a, b) => a + b, 0)]); for (let i = 0; i < n; i++) { if (!hard) f.push(['on', i, sol[i]]); for (let j = i + 1; j < n; j++) { f.push(['same', i, j, +(sol[i] === sol[j])]); for (let k = j + 1; k < n; k++) f.push(['few', i, j, k, sol[i] + sol[j] + sol[k]]); } }
    return [f, sol.map((x, i) => ['on', i, x])];
  }
  if (t === 'gift') {
    const g = d.items[sol[0]]; for (let a = 0; a < 3; a++) { if (!hard) f.push(['is', a, g[a]]); for (let x = 0; x < [4, 4, 3][a]; x++) if (x !== g[a]) f.push(['isnt', a, x]); } f.push(['row', Math.floor(sol[0] / (d.items.length / 2))]); return [f, g.map((x, a) => ['is', a, x])];
  }
  const p = PLACES[sol[0]]; f.push(['hang', p[2]], ['wash', p[3]]); for (let z = 0; z < 3; z++) f.push(['zone', z, +(p[1] === z)]); for (const c of 'rstoebgk') f.push(['letter', c, +p[0].includes(c)]);
  return [f, upTo(PLACES.length).filter(i => i !== sol[0]).map(i => ['not', i])];
}
function choose(l, L, look, rng) {
  const [some, sure] = pool(l, L === LEVELS.hard, look), [lo, hi] = L.clues, one = (f) => answers(l.t, l.d, look, f, 2).length === 1; let best = null, miss = Infinity;
  const fair = some.filter(x => !one([x]));                                            // nothing that gives the answer away all by itself
  for (let go = 0; go < 14 && miss; go++) {
    const list = [...shuffle([...fair], rng), ...shuffle([...sure], rng)]; let f = []; for (const x of list) { f.push(x); if (f.length > 1 && one(f)) break; }
    for (const x of [...f]) { const rest = f.filter(y => y !== x); if (one(rest)) f = rest; }                // away with everything that is not needed
    const off = f.length < 2 ? 99 : f.length < lo ? lo - f.length : Math.max(0, f.length - hi); if (off < miss) { miss = off; best = f; }
  }
  return best;
}
// clues go round, first to whoever has the fewest
const open_ = (s) => s.locks.filter(l => l.done === null), load = (s, p) => open_(s).reduce((a, l) => a + l.clues.filter(c => c.who.includes(p)).length, 0);
function deal(s, l, rng) { const who = shuffle(active(s), rng).sort((a, b) => load(s, a) - load(s, b)); shuffle([...l.clues], rng).forEach((c, i) => { c.who = [who[i % who.length]]; }); cover(s); }
// a clue whose owner has left or lost the connection also goes to somebody who is there
function cover(s) {
  const there = here(s), all = active(s); if (!all.length) return;
  for (const l of open_(s)) for (const c of l.clues) { c.who = c.who.filter(p => !s.out[p]); if (c.who.some(p => there.includes(p)) || (!there.length && c.who.length)) continue; c.who.push([...(there.length ? there : all)].sort((a, b) => load(s, a) - load(s, b))[0]); }
}

export function act(s, p, a, rng, now) {
  if (s.phase === 'out' || s.phase === 'late') return 'It is over for tonight.';
  const talk = (t) => { s.said = [...s.said, { n: ++s.talks, p, t }].slice(-14); s.spoke[p] = now; };
  if (a.k === 'say' || a.k === 'quick') { if (now - s.spoke[p] < 600) return 'One moment, not so fast.'; const t = a.k === 'say' ? tidy(a.t, 120) : QUICK[Number.isInteger(a.q) ? a.q : -1]; if (!t) return 'Type something first.'; return talk(t); }
  const l = Number.isInteger(a.l) ? s.locks[a.l] : null; if (!l) return 'There is nothing to open there.'; if (l.done !== null) return 'That one is already open.';
  if (a.k === 'read') { const c = Number.isInteger(a.i) ? l.clues[a.i] : null; if (!c || !c.who.includes(p)) return 'That is not your note.'; if (c.read === null) { c.read = p; talk(say(l.t, c.f, l.d)); } return; }
  if (s.phase === 'ready') return 'Wait a moment, the story has only just begun.';
  const L = LEVELS[s.level], pay = (ms) => { s.ends = Math.max(now + 1, s.ends - ms); s.until = s.ends; };
  if (a.k === 'hint') {
    if (now < (s.quiet || 0)) return 'Read the last hint first.'; const fits = (f) => ![...l.hints, ...l.given, ...l.clues.filter(c => c.read !== null).map(c => c.f)].some(x => JSON.stringify(x) === JSON.stringify(f));
    const more = shuffle(l.t === 'find' ? [['zone', PLACES[l.sol[0]][1], 1], ['starts', PLACES[l.sol[0]][0][0]]] : pool({ ...l, t: l.t === 'door' ? 'code' : l.t }, false, s.look)[1], rng).filter(fits); if (!more.length) return 'There are no more hints for this one.';
    l.hints.push(more[0]); s.hints++; s.quiet = now + 3000; pay(L.hint); note(s, 'hint', p, { l: a.l, ms: L.hint }); return;
  }
  if (a.k !== 'try') return 'Tap something in the room.';
  if (!possible(l.t, l.d, a.v)) return 'That is not something you can set here.'; if (now < l.stuck) return 'It is stuck for a moment.'; const v = [...a.v];
  if (v.join() !== l.sol.join()) {
    if (l.tries.some(x => x.v.join() === v.join())) return 'Somebody has tried exactly that already.';
    l.tries.push({ p, v }); l.stuck = now + STUCK; s.wrong++; pay(L.wrong); note(s, 'wrong', p, { l: a.l, ms: L.wrong, v }); return;
  }
  l.done = now - s.from; l.by = p; s.opened[p]++; note(s, 'open', p, { l: a.l });
  if (open_(s).length) return cover(s);
  if (s.stage < s.plan.length - 1) { open(s, rng); note(s, 'next', p); } else { s.left = Math.max(0, s.ends - now); s.phase = 'out'; s.until = now + END; }
}
export const nudge = (s) => cover(s);
export function tick(s, rng, now) {
  if (s.phase === 'ready') { s.phase = 'play'; s.ends = s.until = s.from + LEVELS[s.level].time; cover(s); }
  else if (s.phase === 'play') { s.phase = 'late'; s.until = now + END; }
  else s.over = s.phase === 'out' ? active(s) : [];
}
export function quit(s, p) { s.out[p] = true; note(s, 'quit', p); if (!active(s).length) s.over = []; else cover(s); }
// what everybody may see: the locks, the clues that were read out, the hints. Answers only of locks that are open, notes only of your own
export function view(s, p = null) {
  const v = { level: s.level, look: s.look, phase: s.phase, from: s.from, until: s.until, span: s.phase === 'play' ? LEVELS[s.level].time : s.phase === 'ready' ? READY : END, stage: s.stage, stages: s.plan.length, total: total(s), left: s.left, wrong: s.wrong, hints: s.hints, opened: s.opened, said: s.said, out: s.out, over: s.over, n: s.n, log: s.log,
    locks: s.locks.map(l => ({ t: l.t, d: l.d, done: l.done, by: l.by, stuck: l.stuck, clues: l.clues.length, given: l.given, hints: l.hints, tries: l.tries.slice(-3), read: l.clues.flatMap((c, i) => (c.read === null ? [] : [{ i, p: c.read, f: c.f }])), sol: l.done === null ? undefined : l.sol })) };
  if (p !== null) { v.me = p; v.mine = s.locks.flatMap((l, a) => (l.done !== null ? [] : l.clues.flatMap((c, i) => (c.who.includes(p) && c.read === null ? [{ l: a, i, f: c.f }] : [])))); }
  return v;
}
