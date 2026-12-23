// Jingle Cards: match the colour or the symbol, and be the first to get rid of your cards.
// A card is two letters: colour r g y b (red, green, gold, ice) + 0-9, S skip, R turn back, D draw two; or wW wild, wF wild draw four.
import { shuffle, nextFrom, active, note, int } from './util.js';
const COLORS = ['r', 'g', 'y', 'b'];
export const min = 2, max = 10;

function deck(n) {
  const d = [];
  for (let k = 0; k < (n > 6 ? 2 : 1); k++) {
    for (const c of COLORS) for (const v of '0123456789SRD') d.push(c + v, c + v);
    for (let i = 0; i < 4; i++) d.push('wW', 'wF');
  }
  return d;
}
export const playable = (s, c) => c[0] === 'w' || c[0] === s.color || c[1] === s.top[1];
function take(s, p, n, rng) {
  let got = 0;
  for (; got < n; got++) {
    if (!s.draw.length) { s.draw = shuffle(s.pile, rng); s.pile = []; }
    if (!s.draw.length) break;
    s.hands[p].push(s.draw.pop());
  }
  if (got) s.called[p] = false;
  return got;
}
function pass(s, steps = 1) { for (let i = 0; i < steps; i++) s.turn = nextFrom(s, s.turn, s.dir); s.drew = null; }

export function create(n, rng) {
  const s = { hands: Array.from({ length: n }, () => []), draw: shuffle(deck(n), rng), pile: [], top: '', color: '', dir: 1, turn: Math.floor(rng() * n),
    drew: null, called: Array(n).fill(false), risk: null, out: Array(n).fill(false), over: false, n: 0, log: [] };
  for (let k = 0; k < 7; k++) for (const h of s.hands) h.push(s.draw.pop());
  const i = s.draw.findLastIndex(c => /\d/.test(c[1]));                 // start on a plain number
  s.top = s.draw.splice(i, 1)[0]; s.color = s.top[0];
  return s;
}
export function act(s, p, a, rng) {
  if (a.k === 'jingle') {
    if (s.hands[p].length > 2 || s.called[p] || (s.hands[p].length === 2 && s.turn !== p)) return 'Say “Jingle!” when you are about to have one card left.';
    s.called[p] = true; if (s.risk === p) s.risk = null; note(s, 'jingle', p); return;
  }
  if (a.k === 'catch') {
    if (s.risk === null || s.risk === p) return 'Too late, nobody to catch!';
    const q = s.risk; s.risk = null; take(s, q, 2, rng); note(s, 'catch', p, { q }); return;
  }
  if (s.turn !== p) return 'It is not your turn yet.';
  if (a.k === 'draw') {
    if (s.drew) return 'You already drew a card.';
    s.risk = null; const got = take(s, p, 1, rng), c = got ? s.hands[p].at(-1) : null;
    note(s, 'draw', p, { x: 1 });
    if (c && playable(s, c)) s.drew = c; else pass(s);
    return;
  }
  if (a.k === 'pass') { if (!s.drew) return 'Draw a card first.'; pass(s); return; }
  if (a.k !== 'play') return 'That move does not exist.';
  const i = s.hands[p].indexOf(a.card);
  if (i < 0) return 'You do not have that card.';
  if (s.drew && a.card !== s.drew) return 'You can only play the card you just drew.';
  if (!playable(s, a.card)) return 'That card does not match the colour or the symbol.';
  if (a.card[0] === 'w' && !COLORS.includes(a.color)) return 'Pick a colour.';
  s.risk = null; s.hands[p].splice(i, 1); if (s.top[0]) s.pile.push(s.top);
  s.top = a.card; s.color = a.card[0] === 'w' ? a.color : a.card[0];
  note(s, 'play', p, { card: a.card, color: s.color });
  if (!s.hands[p].length) { s.over = [p]; return; }
  if (s.hands[p].length === 1 && !s.called[p]) s.risk = p;
  const v = a.card[1], two = active(s).length === 2;
  if (v === 'R') { s.dir *= -1; pass(s, two ? 2 : 1); }
  else if (v === 'S') { note(s, 'skip', nextFrom(s, p, s.dir)); pass(s, 2); }
  else if (v === 'D' || v === 'F') { const q = nextFrom(s, p, s.dir), x = v === 'D' ? 2 : 4; take(s, q, x, rng); note(s, 'draw', q, { x, hit: 1 }); pass(s, 2); }
  else pass(s);
}
export function auto(s, rng) { const p = s.turn; if (!s.drew) act(s, p, { k: 'draw' }, rng); if (s.turn === p && s.drew) pass(s); }
export function quit(s, p) {
  if (s.turn === p) pass(s);
  s.out[p] = true; s.pile.push(...s.hands[p]); s.hands[p] = []; if (s.risk === p) s.risk = null; note(s, 'quit', p);
  const left = active(s); if (left.length < 2) s.over = left;
}
export function view(s, p = null) {
  const v = { turn: s.turn, over: s.over, out: s.out, n: s.n, log: s.log, counts: s.hands.map(h => h.length), top: s.top, color: s.color, dir: s.dir, risk: s.risk, called: s.called, left: s.draw.length };
  if (int(p) >= 0) { v.me = p; v.hand = s.hands[p]; v.drew = s.turn === p ? s.drew : null; v.can = s.turn === p ? [...new Set(s.hands[p])].filter(c => (s.drew ? c === s.drew : playable(s, c))) : []; }
  return v;
}
