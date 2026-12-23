// Small helpers shared by all the games. Every game is a set of plain functions on a JSON state, so the server can
// save it after each move and the tests can play it without a server. Players are numbers 0..n-1.
//
// Turn games (cards, bluff, memory, race, ladders):
//   create(n, rng) → state            act(state, p, action, rng) → error text, or nothing when the move was fine
//   auto(state, rng): a move for someone who ran out of time     quit(state, p, rng): someone left the table
//   view(state, p | null) → what that player may see (null = everyone in the room)
//   state.turn = whose turn it is, state.over = false, or the list of winners.
//
// Live games (export const live = true) have a clock instead of turns. The same functions also get the time in ms:
//   create(n, rng, now, opts)   act(s, p, a, rng, now)   quit(s, p, rng, now)   view(s, p | null, now)
//   tick(s, rng, now): the clock (state.until) has run out, go to the next step. Every live game must end by itself.
//   nudge(s, rng, now): somebody lost their connection or came back (state.away[p] says who is gone)
//   relay(s, p, a, now) → true: pass this fast message (movement, ink) straight on to the others at the table
//   options = { key: [first choice, …] }: what people can pick in the lobby      solo = true: you can practise alone
export function shuffle(a, rng) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const int = (v) => (Number.isInteger(v) ? v : -1);
export const active = (s) => s.out.map((o, i) => (o ? -1 : i)).filter(i => i >= 0);
export const here = (s) => active(s).filter(i => !s.away?.[i]);                    // still playing and connected
export function nextFrom(s, p, dir = 1) { const n = s.out.length; for (let k = 1; k <= n; k++) { const q = (((p + dir * k) % n) + n) % n; if (!s.out[q]) return q; } return p; }
// the last few things that happened, numbered, so the page can say them out loud
export function note(s, k, p, x = {}) { s.n = (s.n || 0) + 1; s.log = [...(s.log || []), { n: s.n, k, p, ...x }].slice(-5); }
export const seedOf = (rng) => Math.floor(rng() * 2147483647);
export const best = (s, score, who = active(s)) => { const m = Math.max(...who.map(i => score[i])); return who.filter(i => score[i] === m); };
// text people type during a game: one tidy line
export const tidy = (v, n = 80) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
// guesses: "The Snow-Man" and "snowman" are the same word, and one slip of the thumb is forgiven
export const plain = (v) => String(v ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\b(the|a|an)\b/g, ' ').replace(/[^a-z0-9]+/g, '');
export function slips(a, b) {                                                       // how many letters are different (edit distance)
  if (Math.abs(a.length - b.length) > 3) return 9; let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}
// talking at the table (social games): the last 40 lines
export function talk(s, p, text) { const t = tidy(text, 120); if (!t) return 'Type something first.'; s.said = (s.said || 0) + 1; s.chat = [...(s.chat || []), { n: s.said, p, t }].slice(-40); }
// a vote: votes[p] = the player they chose, -1 = nobody, null = not yet. Returns who got the most, or -1 for a tie or nobody
export function counted(votes) {
  const n = {}; for (const v of votes) if (v !== null && v !== undefined) n[v] = (n[v] || 0) + 1;
  const list = Object.entries(n).map(([k, c]) => [+k, c]).sort((a, b) => b[1] - a[1]);
  return !list.length || (list[1] && list[1][1] === list[0][1]) ? -1 : list[0][0];
}
