// Murder Mystery, the kind in which nobody dies: "Who melted the snowman?" One person did it, and only they know.
// Everybody wears something different and has a public job with one small ability. Three rounds: search a room (perhaps you find a card, nobody else sees that),
// then talk: put cards on the board, ask people questions. The culprit can plant a false card in a room instead of searching. At the end everybody votes once.
// Caught (the most votes, no tie): everybody who voted right wins. Not caught: the culprit wins. Until then no view tells anybody more than they found themselves.
import { shuffle, active, here, note, int, talk } from './util.js';
import { TRAITS, ROOMS, JOBS, QUESTIONS, CASES } from '../../public/shared/murder.js';
export const live = true, min = 4, max = 10, ROUNDS = 3;
const READ = 25000, SEARCH = 40000, VOTE = 60000, SHOW = 15000, chatting = (n) => (n < 6 ? 110000 : n < 8 ? 125000 : 140000);
// how much there is to find, by number of people: chance of an empty room, how many of the four traits have a card that says exactly how it was, how many alibis
export const FIND = { 4: [0.5, 1, 1], 5: [0.48, 1, 1], 6: [0.5, 1, 1], 7: [0.52, 1, 1], 8: [0.55, 1, 1], 9: [0.58, 1, 1], 10: [0.62, 1, 1] };

// different in at least two things, and every hat, shoe, drink and pair of mittens about equally often
function dress(n, rng) {
  for (let tries = 0; ; tries++) {
    const all = shuffle(Array.from({ length: 81 }, (_, i) => [i % 3, Math.floor(i / 3) % 3, Math.floor(i / 9) % 3, Math.floor(i / 27)]), rng), out = [], most = Math.ceil(n / 3) + (tries > 40 ? 1 : 0);
    for (const c of all) if (out.length < n && out.every(o => o.filter((v, k) => v !== c[k]).length > 1) && c.every((v, k) => out.filter(o => o[k] === v).length < most)) out.push(c);
    if (out.length === n) return out;
  }
}
const give = (s, p, c, round) => { s.cards.push({ id: s.cards.length, ...c, of: p, round, on: false }); };
function go(s, phase, ms, now) { s.phase = phase; s.len = ms; s.until = now + ms; s.ready = s.ready.map(() => false); }
export function create(n, rng, now) {
  const all = (v) => Array(n).fill(v), who = Math.floor(rng() * n), traits = dress(n, rng), jobs = [...shuffle(Object.keys(JOBS), rng), ...shuffle(Object.keys(JOBS), rng)].slice(0, n), [, sure, alibis] = FIND[n];
  const exact = shuffle([0, 1, 2, 3], rng).slice(0, sure), innocent = shuffle(all(0).map((_, i) => i).filter(i => i !== who), rng);
  const piles = TRAITS.map((_, t) => { const v = traits[who][t]; return shuffle([...[0, 1, 2].filter(x => x !== v).map(x => ({ k: 'not', t, v: x })), ...(exact.includes(t) ? [{ k: 'is', t, v }] : [])], rng); });
  piles.push(innocent.slice(0, alibis).map(p => ({ k: 'alibi', p })));
  const s = { story: Math.floor(rng() * CASES.length), who, traits, jobs, piles, cards: [], round: 0, phase: 'read', len: READ, until: now + READ, room: all(null), plant: null, planted: [], went: [], used: all(false), tested: {}, checked: all(null), asked: all(false), open: [], chat: [], said: 0,
    vote: all(null), ready: all(false), caught: false, away: all(false), out: all(false), over: false, n: 0, log: [] };
  jobs.forEach((j, p) => { if (j === 'neighbour') give(s, p, { k: 'alibi', p: shuffle(innocent.filter(i => i !== p), rng)[0] }, 0); }); return s;
}
// one false card for every room, about the thing that is found there, so that it does not look strange
function lies(s, rng) { const me = s.traits[s.who]; return [...TRAITS.map((_, t) => (rng() < 0.45 ? { k: 'is', t, v: (me[t] + 1 + Math.floor(rng() * 2)) % 3 } : { k: 'not', t, v: me[t] })), { k: 'alibi', p: s.who }]; }
function search(s, rng, now) { s.round++; s.room = s.room.map(() => null); s.plant = null; s.lies = lies(s, rng); s.open = []; go(s, 'search', SEARCH, now); }
function found(s, rng, now) {                                                             // everybody is back
  const empty = FIND[s.out.length][0], [r] = s.room[s.who] || []; if (s.plant && r !== undefined) { const c = { ...s.lies[r], fake: true }; s.piles[r].unshift(c); s.planted.push({ ...s.lies[r], round: s.round }); }
  for (const p of shuffle(active(s), rng)) { if (p === s.who && s.plant) continue; for (const x of s.room[p] || []) { const top = s.piles[x][0]; if (top && (top.fake || rng() >= empty)) give(s, p, s.piles[x].shift(), s.round); } if (s.room[p]?.length > 1) s.used[p] = true; }
  s.went.push(s.room.map(x => x || [])); s.asked = s.asked.map(() => false); note(s, 'back', 0, { round: s.round }); go(s, 'talk', chatting(s.out.length), now);
}
const say = (s, line) => { s.said++; s.chat = [...s.chat, { n: s.said, ...line }].slice(-24); };
export function act(s, p, a, rng, now) {
  const P = s.phase, late = 'Not now.';
  if (a.k === 'say') { if (P === 'read' || P === 'show') return 'Wait a moment.'; const e = talk(s, p, typeof a.t === 'string' ? a.t : ''); s.chat = s.chat.slice(-24); return e; }
  if (a.k === 'ready') { if (P !== 'read' && P !== 'talk') return late; s.ready[p] = a.on !== false; return nudge(s, rng, now); }
  if (a.k === 'room') {
    if (P !== 'search') return 'You can search again in the next round.'; const l = Array.isArray(a.r) ? [...new Set(a.r.slice(0, 3).map(int))] : []; if (l.some(x => x < 0 || x >= ROOMS.length) || !l.length) return 'Pick a room.';
    const lie = a.plant === true && p === s.who; if (l.length > 1 && (lie || s.jobs[p] !== 'bird' || s.used[p] || l.length > 2)) return 'One room at a time.';
    s.room[p] = l; if (p === s.who) s.plant = lie; return nudge(s, rng, now);
  }
  if (a.k === 'vote') { if (P !== 'vote') return 'The vote comes at the end.'; const v = int(a.v); if (v < 0 || v >= s.out.length || v === p || s.out[v]) return 'Pick somebody else.'; s.vote[p] = v; return nudge(s, rng, now); }
  if (a.k === 'pin') { if (P !== 'talk' && P !== 'vote') return 'You can show it when everybody is talking.'; const c = s.cards[int(a.id)]; if (!c || c.of !== p) return 'That is not your card.'; if (c.on) return 'It is on the board already.'; s.pins = (s.pins || 0) + 1; c.on = s.pins; say(s, { p, k: 'pin', id: c.id }); note(s, 'pin', p, { id: c.id }); return; }
  if (P !== 'talk') return late;
  if (a.k === 'ask') {
    const q = int(a.q), to = int(a.p); if (q < 0 || q >= QUESTIONS.length || to < 0 || to >= s.out.length || to === p || s.out[to]) return 'Pick somebody and a question.'; if (s.asked[p]) return 'One question in each round.';
    s.asked[p] = true; s.open.push({ p, to, q }); say(s, { p, k: 'ask', to, q }); note(s, 'ask', p, { to, q }); return;
  }
  if (a.k === 'answer') {
    const i = s.open.findIndex(o => o.to === p), o = s.open[i], v = int(a.a); if (!o) return 'Nobody is asking you anything.'; const Q = QUESTIONS[o.q], n = s.out.length;
    if (v < 0 || !(v < Q.a.length || (Q.people && v >= 100 && v < 100 + n && v !== 100 + p && !s.out[v - 100]))) return 'Pick an answer.';
    s.open.splice(i, 1); say(s, { p, k: 'answer', to: o.p, q: o.q, a: v }); note(s, 'answer', p, { to: o.p, q: o.q, a: v }); return;
  }
  if (a.k === 'test') { const c = s.cards[int(a.id)]; if (s.jobs[p] !== 'detective') return 'Only a detective can do that.'; if (s.used[p]) return 'You have tested a card already.'; if (!c || !c.on) return 'Pick a card on the board.'; s.used[p] = true; s.tested[p] = { id: c.id, real: !c.fake }; return; }
  if (a.k === 'check') { const x = int(a.p); if (s.jobs[p] !== 'guard') return 'Only the night guard can do that.'; if (s.used[p]) return 'You have checked somebody already.'; if (x < 0 || x >= s.out.length || x === p || s.out[x]) return 'Pick somebody.'; s.used[p] = true; s.checked[p] = { p: x, round: s.round, yes: s.cards.some(c => c.of === x && c.round === s.round) }; return; }
  return 'That does not work right now.';
}
export function nudge(s, rng, now) {
  const w = here(s); if (!w.length) return; const all = (f, ms) => { if (w.every(f)) s.until = Math.min(s.until, now + ms); };
  if (s.phase === 'read' || s.phase === 'talk') all(i => s.ready[i], 700); if (s.phase === 'search') all(i => s.room[i], 2500); if (s.phase === 'vote') all(i => s.vote[i] !== null, 3000);
}
export function tick(s, rng, now) {
  if (s.phase === 'read') return search(s, rng, now); if (s.phase === 'search') return found(s, rng, now);
  if (s.phase === 'talk') { s.open = []; if (s.round < ROUNDS) return search(s, rng, now); note(s, 'vote', 0); return go(s, 'vote', VOTE, now); }
  if (s.phase === 'vote') { const c = tally(s), most = Math.max(...c), top = c.filter(x => x === most).length; s.caught = most > 0 && c[s.who] === most && top === 1; note(s, 'end', s.who, { caught: s.caught }); return go(s, 'show', SHOW, now); }
  s.over = s.caught ? active(s).filter(i => i !== s.who && s.vote[i] === s.who) : [s.who];
}
const tally = (s) => { const c = s.out.map(() => 0); s.vote.forEach((v, i) => { if (v !== null && !s.out[i] && !s.out[v]) c[v] += s.jobs[i] === 'judge' ? 2 : 1; }); return c; };
export function quit(s, p, rng, now) {
  s.out[p] = true; note(s, 'quit', p); const left = active(s); if (p === s.who) { s.ran = true; s.over = left; return; } if (left.length < 3 && s.phase !== 'show') { s.over = left; return; }
  s.open = s.open.filter(o => o.p !== p && o.to !== p); s.vote = s.vote.map(v => (v === p ? null : v)); nudge(s, rng, now);
}
const face = ({ id, k, t, v, p, of, round }) => (k === 'alibi' ? { id, k, p, of, round } : { id, k, t, v, of, round });      // a card without the mark that says it is false
export function view(s, p = null) {
  const end = s.phase === 'show' || !!s.over, v = { phase: s.phase, len: s.len, until: s.until, round: s.round, story: s.story, traits: s.traits, jobs: s.jobs, went: s.went, chosen: s.phase === 'search' ? s.room.map(r => !!r) : null, board: s.cards.filter(c => c.on).sort((a, b) => a.on - b.on).map(face), chat: s.chat, open: s.open, ready: s.ready, voted: s.vote.map(x => x !== null), away: s.out.map((_, i) => !!s.away?.[i]), out: s.out, over: s.over, n: s.n, log: s.log };
  if (end) Object.assign(v, { who: s.who, vote: s.vote, count: tally(s), caught: s.caught, ran: !!s.ran, fakes: s.cards.filter(c => c.fake).map(c => c.id) });
  if (p !== null) { Object.assign(v, { me: p, guilty: p === s.who, hand: s.cards.filter(c => c.of === p).map(c => ({ ...face(c), on: !!c.on })), room: s.room[p], used: s.used[p], asked: s.asked[p], tested: s.tested[p] || null, checked: s.checked[p], myVote: s.vote[p] }); if (p === s.who && !end) { v.plant = !!s.plant; v.lies = s.phase === 'search' ? s.lies : null; v.planted = s.planted; } }
  return v;
}
