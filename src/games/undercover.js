// Undercover: everyone gets the same secret word, except one or two people whose word is slightly different. Nobody is told which they are.
// Each round everybody writes one clue at the same time, then you talk and vote somebody out.
import { shuffle, active, here, note, int, tidy, plain, talk, counted } from './util.js';
import { PAIRS } from './words.js';
export const live = true, min = 4, max = 10, READ = 9000, CLUE = 45000, VOTE = 60000, SHOW = 8000;

const alive = (s) => active(s).filter(i => !s.dead[i]), waiting = (s) => here(s).filter(i => !s.dead[i]);
export function create(n, rng, now) {
  const pair = shuffle([...PAIRS[Math.floor(rng() * PAIRS.length)]], rng), odd = shuffle(Array.from({ length: n }, (_, i) => i), rng).slice(0, n >= 7 ? 2 : 1);
  return { pair, odd, round: 1, votes: n <= 5 ? 2 : 3, phase: 'read', clue: Array(n).fill(null), old: [], vote: Array(n).fill(null), dead: Array(n).fill(false), last: null, team: '', chat: [], out: Array(n).fill(false), over: false, until: now + READ, n: 0, log: [] };
}
const wordOf = (s, p) => s.pair[s.odd.includes(p) ? 1 : 0];
function check(s) {
  const a = alive(s), bad = a.filter(i => s.odd.includes(i));
  const team = !bad.length ? 'same' : bad.length >= a.length - bad.length || s.round > s.votes ? 'odd' : ''; if (!team) return false;
  s.team = team; s.over = active(s).filter(i => s.odd.includes(i) === (team === 'odd')); return true;
}
export function act(s, p, a, rng, now) {
  if (a.k === 'say') { if (s.dead[p]) return 'You were voted out. You can only listen now.'; return talk(s, p, a.t); }
  if (s.dead[p]) return 'You were voted out. Watch how it ends!';
  if (a.k === 'clue') {
    if (s.phase !== 'clue') return 'Wait for the next round of clues.';
    const t = tidy(a.t, 40), w = plain(wordOf(s, p)); if (!t) return 'Write a word or two.';
    if (plain(t).includes(w)) return 'That gives your word away! Try something else.';
    s.clue[p] = t; return nudge(s, rng, now);
  }
  if (a.k === 'vote') {
    if (s.phase !== 'vote') return 'You can vote after the clues.';
    const v = int(a.v); if (v !== -1 && (v === p || !alive(s).includes(v))) return 'Pick somebody who is still in.';
    s.vote[p] = v; return nudge(s, rng, now);
  }
  return 'That does not work right now.';
}
export function nudge(s, rng, now) {
  const w = waiting(s); if (!w.length) return;
  if (s.phase === 'clue' && w.every(i => s.clue[i] !== null)) s.until = Math.min(s.until, now + 600);
  if (s.phase === 'vote' && w.every(i => s.vote[i] !== null)) s.until = Math.min(s.until, now + 2500);
}
export function tick(s, rng, now) {
  if (s.phase === 'read') { s.phase = 'clue'; s.until = now + CLUE; return; }
  if (s.phase === 'clue') { s.phase = 'vote'; s.vote = s.vote.map(() => null); s.until = now + VOTE; note(s, 'clues', 0); return; }
  if (s.phase === 'vote') {
    const x = counted(s.vote.filter((v, i) => alive(s).includes(i))); s.last = { who: x, odd: x >= 0 && s.odd.includes(x), votes: [...s.vote] };
    if (x >= 0) { s.dead[x] = true; note(s, 'voted', x, { odd: s.last.odd }); } else note(s, 'tie', 0);
    s.phase = 'show'; s.until = now + SHOW; return;
  }
  s.old.push(s.clue); s.round++; if (check(s)) return;
  s.phase = 'clue'; s.clue = s.clue.map(() => null); s.until = now + CLUE;
}
export function quit(s, p, rng, now) { s.out[p] = true; note(s, 'quit', p); const left = active(s); if (left.length < 3) { s.over = left; return; } if (s.phase !== 'show' && check(s)) return; nudge(s, rng, now); }
export function view(s, p = null) {
  const open = s.phase === 'vote' || s.phase === 'show' || s.over, end = !!s.over;
  const v = { phase: s.phase, round: s.round, votes: s.votes, until: s.until, dead: s.dead, wrote: s.clue.map(c => c !== null), clue: open ? s.clue : null, old: s.old, voted: s.vote.map(x => x !== null), last: s.phase === 'show' || end ? s.last : null, count: s.odd.length,
    chat: s.chat, out: s.out, over: s.over, n: s.n, log: s.log };
  if (end) { v.team = s.team; v.pair = s.pair; v.odd = s.odd; }
  if (p !== null) { v.me = p; v.word = wordOf(s, p); v.myClue = s.clue[p]; v.myVote = s.vote[p]; }
  return v;
}
