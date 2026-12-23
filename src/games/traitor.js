// Secret Traitor: Santa's team has to get three jobs done, but one or two of the elves work for the Grinch.
// Each round a captain picks who goes; the people who go secretly help or sabotage; then everyone talks and may vote somebody off the team.
// The good elves win with three finished jobs or when every traitor is caught. The traitors win with three failed jobs, or when they are half of the people left.
import { shuffle, active, here, note, int, talk, counted } from './util.js';
export const live = true, min = 4, max = 10, READ = 12000, TEAM = 30000, JOB = 20000, RESULT = 7000, VOTE = 60000, SHOW = 7000;
export const JOBS = ['Load the sleigh', 'Wrap 200 presents', 'Bake the gingerbread', 'Feed the reindeer', 'Light the big tree', 'Polish the bells', 'Clear the runway'];

const alive = (s) => active(s).filter(i => !s.dead[i]), waiting = (s) => here(s).filter(i => !s.dead[i]);
export const size = (s) => { const n = alive(s).length; return Math.max(2, Math.min(n - 1, Math.round(n * 0.45) + (s.jobs.length >= 2 && n > 4 ? 1 : 0))); };
export function create(n, rng, now) {
  const order = shuffle(Array.from({ length: n }, (_, i) => i), rng), bad = shuffle(Array.from({ length: n }, (_, i) => i), rng).slice(0, n >= 7 ? 2 : 1);
  return { bad, order, turn: -1, names: shuffle([...JOBS], rng), jobs: [], team: [], did: Array(n).fill(null), vote: Array(n).fill(null), dead: Array(n).fill(false), phase: 'read', last: null, win: '', chat: [], out: Array(n).fill(false), over: false, until: now + READ, n: 0, log: [] };
}
export const captain = (s) => s.order[s.turn] ?? -1;
function choose(s, now) {
  const n = s.order.length; for (let k = 0; k < n; k++) { s.turn = (s.turn + 1) % n; const p = captain(s); if (alive(s).includes(p) && !s.away?.[p]) break; }
  while (!alive(s).includes(captain(s))) s.turn = (s.turn + 1) % n;                              // (everyone is away: still give it to somebody)
  s.phase = 'team'; s.team = []; s.did = s.did.map(() => null); s.until = now + TEAM;
}
function go(s, team, now) { s.team = team; s.phase = 'job'; s.until = now + JOB; note(s, 'team', captain(s), { team }); }
function check(s) {
  const a = alive(s), bad = a.filter(i => s.bad.includes(i)), ok = s.jobs.filter(j => j.ok).length, no = s.jobs.length - ok;
  s.win = ok >= 3 || !bad.length ? 'good' : no >= 3 || bad.length >= a.length - bad.length ? 'bad' : ''; if (!s.win) return false;
  s.over = active(s).filter(i => s.bad.includes(i) === (s.win === 'bad')); return true;
}
export function act(s, p, a, rng, now) {
  if (a.k === 'say') { if (s.dead[p]) return 'You were voted off the team. You can only listen now.'; return talk(s, p, a.t); }
  if (s.dead[p]) return 'You were voted off the team. Watch how it ends!';
  if (a.k === 'team') {
    if (s.phase !== 'team' || p !== captain(s)) return 'The captain picks the team.';
    const team = [...new Set(Array.isArray(a.who) ? a.who.map(int) : [])], n = size(s); if (team.length !== n || team.some(i => !alive(s).includes(i))) return `Pick ${n} people.`;
    return go(s, team, now);
  }
  if (a.k === 'job') {
    if (s.phase !== 'job' || !s.team.includes(p)) return 'You are not on this job.';
    if (a.bad && !s.bad.includes(p)) return 'You are a good elf. You always help.';
    s.did[p] = !!a.bad; return nudge(s, rng, now);
  }
  if (a.k === 'vote') {
    if (s.phase !== 'vote') return 'You can vote after the job.';
    const v = int(a.v); if (v !== -1 && (v === p || !alive(s).includes(v))) return 'Pick somebody who is still on the team.';
    s.vote[p] = v; return nudge(s, rng, now);
  }
  return 'That does not work right now.';
}
export function nudge(s, rng, now) {
  if (s.phase === 'job' && s.team.every(i => s.did[i] !== null || s.out[i] || s.away?.[i])) s.until = Math.min(s.until, now + 800);
  if (s.phase === 'vote' && waiting(s).length && waiting(s).every(i => s.vote[i] !== null)) s.until = Math.min(s.until, now + 2500);
  if (s.phase === 'team' && (s.away?.[captain(s)] || s.out[captain(s)])) s.until = Math.min(s.until, now + 5000);
}
export function tick(s, rng, now) {
  if (s.phase === 'read') return choose(s, now);
  if (s.phase === 'team') return go(s, shuffle(alive(s), rng).slice(0, size(s)), now);
  if (s.phase === 'job') {
    const sab = s.team.filter(i => s.did[i]).length; s.jobs.push({ team: s.team, sab, ok: !sab }); note(s, sab ? 'failed' : 'done', captain(s), { x: sab });
    s.phase = 'result'; s.until = now + RESULT; return;
  }
  if (s.phase === 'result') { if (check(s)) return; s.phase = 'vote'; s.vote = s.vote.map(() => null); s.until = now + VOTE; return; }
  if (s.phase === 'vote') {
    const a = alive(s), votes = s.vote.map((v, i) => (a.includes(i) ? v ?? -1 : null)), x = counted(votes), n = votes.filter(v => v === x).length, out = x >= 0 && n * 2 > a.length;     // more than half have to agree
    s.last = { who: out ? x : -1, bad: out && s.bad.includes(x), votes }; if (out) { s.dead[x] = true; note(s, 'voted', x, { bad: s.last.bad }); } else note(s, 'nobody', 0);
    s.phase = 'show'; s.until = now + SHOW; return;
  }
  if (check(s)) return; choose(s, now);
}
export function quit(s, p, rng, now) {
  s.out[p] = true; note(s, 'quit', p); const left = active(s); if (left.length < 3) { s.over = left; return; }
  if (s.phase !== 'result' && s.phase !== 'show' && check(s)) return;
  if (s.team.includes(p) && s.phase === 'job') s.did[p] = s.did[p] ?? false; nudge(s, rng, now);
}
export function view(s, p = null) {
  const end = !!s.over, job = s.names[Math.min(s.jobs.length - (s.phase === 'result' || s.phase === 'vote' || s.phase === 'show' ? 1 : 0), s.names.length - 1)] || s.names[0];
  const v = { phase: s.phase, cap: captain(s), need: alive(s).length > 1 ? size(s) : 1, team: s.team, job, jobs: s.jobs, did: s.team.map(i => s.did[i] !== null), voted: s.vote.map(x => x !== null), last: s.phase === 'show' || end ? s.last : null, dead: s.dead, count: s.bad.length, until: s.until,
    chat: s.chat, out: s.out, over: s.over, n: s.n, log: s.log };
  if (end) { v.win = s.win; v.bad = s.bad; }
  if (p !== null) { v.me = p; v.traitor = s.bad.includes(p); if (v.traitor) v.bad = s.bad; v.myJob = s.did[p]; v.myVote = s.vote[p]; }
  return v;
}
