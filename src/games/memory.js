// Memory pairs: 18 pairs of Christmas pictures face down. Turn over two; a pair scores and you go again.
import { shuffle, nextFrom, active, note, int } from './util.js';
export const min = 2, max = 10, PAIRS = 18;

export function create(n, rng) {
  return { deck: shuffle(Array.from({ length: PAIRS * 2 }, (_, i) => i >> 1), rng), owner: Array(PAIRS * 2).fill(-1), open: [], score: Array(n).fill(0),
    turn: Math.floor(rng() * n), out: Array(n).fill(false), over: false, n: 0, log: [] };
}
export function act(s, p, a) {
  if (s.turn !== p) return 'It is not your turn yet.';
  const i = int(a.i); if (a.k !== 'flip' || i < 0 || i >= s.deck.length) return 'Pick a card to turn over.';
  if (s.open.length === 2) s.open = [];                                  // the last two that did not match turn back over
  if (s.owner[i] >= 0 || s.open.includes(i)) return 'That card is already turned over.';
  s.open.push(i); if (s.open.length < 2) return;
  const [x, y] = s.open;
  if (s.deck[x] === s.deck[y]) {
    s.owner[x] = s.owner[y] = p; s.score[p]++; s.open = []; note(s, 'pair', p, { pic: s.deck[x] });
    if (s.owner.every(o => o >= 0)) finish(s);
  } else { note(s, 'miss', p); s.turn = nextFrom(s, p); }
}
function finish(s) { const left = active(s), best = Math.max(...left.map(i => s.score[i])); s.over = left.filter(i => s.score[i] === best); }
export function auto(s) { s.open = []; note(s, 'slow', s.turn); s.turn = nextFrom(s, s.turn); }
export function quit(s, p) {
  if (s.turn === p) { s.open = []; s.turn = nextFrom(s, p); }
  s.out[p] = true; note(s, 'quit', p); const left = active(s); if (left.length < 2) s.over = left;
}
export function view(s, p = null) {
  const v = { turn: s.turn, over: s.over, out: s.out, n: s.n, log: s.log, score: s.score, owner: s.owner, open: s.open, cards: s.deck.map((c, i) => (s.owner[i] >= 0 || s.open.includes(i) ? c : null)) };
  if (int(p) >= 0) v.me = p; return v;
}
