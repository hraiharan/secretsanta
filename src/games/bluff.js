// Bluff: play 1-4 cards face down and say they are this turn's rank. Anyone may call it. Whoever is wrong takes the pile.
// A card is a number: rank = c % 13 (0 = ace … 12 = king), suit = floor(c / 13) % 4. The second deck starts at 52.
import { shuffle, nextFrom, active, note, int } from './util.js';
export const min = 3, max = 10;
export const pause = 2500;                                                // after a play, everyone gets this long to shout "Bluff!"
const sortHand = (h) => h.sort((a, b) => a % 13 - b % 13 || a - b);

export function create(n, rng) {
  const d = shuffle(Array.from({ length: n > 6 ? 104 : 52 }, (_, i) => i), rng), hands = Array.from({ length: n }, () => []);
  d.forEach((c, i) => hands[i % n].push(c)); hands.forEach(sortHand);
  return { hands, pile: [], last: null, rank: 0, turn: Math.floor(rng() * n), shown: null, out: Array(n).fill(false), over: false, n: 0, log: [] };
}
export const waits = (s, a) => !!s.last && (a.k === 'play' || a.k === 'ok');   // these moves close the window for calling a bluff
const emptied = (s) => (s.last && !s.hands[s.last.p].length ? s.last.p : null);
export function act(s, p, a) {
  if (a.k === 'bluff') {
    if (!s.last) return 'There is nothing to call right now.';
    if (s.last.p === p) return 'You can\'t call your own bluff!';
    const { p: q, cards, rank } = s.last, lie = cards.some(c => c % 13 !== rank), loser = lie ? q : p;
    const won = lie ? null : emptied(s), took = s.pile.length;
    s.hands[loser].push(...s.pile); sortHand(s.hands[loser]); s.pile = []; s.last = null;
    s.shown = { by: p, q, cards, rank, lie }; note(s, 'call', p, { q, lie, x: took });
    if (won !== null) s.over = [won];
    return;
  }
  if (s.turn !== p) return 'It is not your turn yet.';
  const w = emptied(s);
  if (a.k === 'ok') { if (w === null) return 'Play one to four cards.'; s.over = [w]; note(s, 'believe', p, { q: w }); return; }
  if (a.k !== 'play') return 'That move does not exist.';
  if (w !== null) return 'They have no cards left: believe it, or call “Bluff!”.';
  const cards = Array.isArray(a.cards) ? [...new Set(a.cards)] : [];
  if (cards.length < 1 || cards.length > 4) return 'Play one to four cards.';
  if (!cards.every(c => s.hands[p].includes(c))) return 'You do not have those cards.';
  s.hands[p] = s.hands[p].filter(c => !cards.includes(c)); s.pile.push(...cards);
  s.last = { p, cards, rank: s.rank }; s.shown = null; note(s, 'claim', p, { x: cards.length, rank: s.rank });
  s.rank = (s.rank + 1) % 13; s.turn = nextFrom(s, p);
}
export function auto(s) {
  const p = s.turn, h = s.hands[p]; if (emptied(s) !== null) return void act(s, p, { k: 'ok' });
  act(s, p, { k: 'play', cards: [h.find(c => c % 13 === s.rank) ?? h[0]] });
}
export function quit(s, p, rng) {
  if (s.last?.p === p) s.last = null;
  if (s.turn === p) s.turn = nextFrom(s, p);
  s.out[p] = true; note(s, 'quit', p); const left = active(s);
  shuffle(s.hands[p], rng).forEach((c, i) => s.hands[left[i % left.length]]?.push(c)); s.hands[p] = []; s.hands.forEach(sortHand);   // their cards are dealt out to the others
  if (left.length < 2) s.over = left;
}
export function view(s, p = null) {
  const v = { turn: s.turn, over: s.over, out: s.out, n: s.n, log: s.log, counts: s.hands.map(h => h.length), pile: s.pile.length, rank: s.rank,
    last: s.last && { p: s.last.p, x: s.last.cards.length, rank: s.last.rank }, shown: s.shown, done: emptied(s) };
  if (int(p) >= 0) { v.me = p; v.hand = s.hands[p]; } return v;
}
