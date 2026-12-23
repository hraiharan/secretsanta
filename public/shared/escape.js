// Escape Room: what a lock is, what a clue says and whether it is true. The server uses this to make rooms that can always be solved,
// the phones to write the clues out in words. The right answers themselves never leave the server before a lock is open.
// An answer v is a list of numbers. A clue f is a short list: [what it says, about which place, …].
//   code, door: the numbers on the wheels (1 to 9) · clock: [short hand, long hand] (1 to 12) · order: the books, first one first · lamps: 1 = on · gift, find: [which one]
export const SYMBOLS = ['star', 'bell', 'moon', 'heart', 'tree', 'key'], THINGS = { candles: 'candles on the mantelpiece', socks: 'stockings by the fire', mice: 'mice hiding in this room', flakes: 'paper snowflakes on the ceiling' };
export const COLOURS = ['red', 'green', 'blue', 'purple'], PATTERNS = ['stars', 'dots', 'stripes', 'hearts'], RIBBONS = ['gold', 'white', 'black'];
// places where a key can be hidden: name, left / middle / right, does it hang, can you wash it
export const PLACES = [['clock', 0, 0, 0], ['bookshelf', 0, 0, 0], ['globe', 0, 0, 0], ['chest', 0, 0, 0], ['painting', 1, 1, 0], ['stockings', 1, 1, 1], ['rug', 1, 0, 1], ['curtains', 2, 1, 1], ['tree', 2, 0, 0], ['gifts', 2, 0, 0], ['wreath', 2, 1, 0], ['basket', 2, 0, 0]];
export const LOCKS = { code: 'Safe', clock: 'Clock', order: 'Books', lamps: 'Lights', gift: 'Gifts', find: 'Lost key', door: 'Door' };
export const LEVELS = {
  easy: { stages: [1, 2], wheels: 3, door: 4, books: 4, lamps: 5, gifts: 8, time: 540000, wrong: 10000, hint: 20000, clues: [3, 4] },
  medium: { stages: [2, 2], wheels: 3, door: 5, books: 5, lamps: 6, gifts: 12, time: 480000, wrong: 15000, hint: 30000, clues: [3, 5] },
  hard: { stages: [2, 2, 1], wheels: 4, door: 5, books: 5, lamps: 6, gifts: 12, time: 480000, wrong: 20000, hint: 45000, clues: [4, 6] },
};
export const QUICK = ['Read out your notes, please', 'I know it', 'Wait, don’t try yet', 'Go on, try it', 'I have nothing for this one', 'Let’s count together', 'Let’s take a hint', 'Well done'];
const isWheels = (t) => t === 'code' || t === 'door' || t === 'clock', most = (t) => (t === 'clock' ? 12 : 9), size = (t, d) => (t === 'clock' ? 2 : d.n);

export function holds(t, f, v, d, look) {
  const [k, a, b, c, e] = f;
  if (isWheels(t)) return k === 'at' ? v[a] === b : k === 'count' ? v[a] === look[b] : k === 'sum' ? v.reduce((x, y) => x + y, 0) === a : k === 'pair' ? v[a] + v[b] === c : k === 'more' ? v[a] - v[b] === c : k === 'eq' ? v[a] === v[b] : k === 'twice' ? v[a] === 2 * v[b] : k === 'odd' ? v[a] % 2 === b : k === 'gt' ? v[a] > b : k === 'lt' ? v[a] < b : false;
  if (t === 'order') { const p = v.indexOf(a), q = v.indexOf(b); return k === 'place' ? p === b : k === 'notat' ? p !== b : k === 'before' ? p < q : k === 'next' ? p + 1 === q : k === 'apart' ? Math.abs(p - q) === c + 1 : false; }
  if (t === 'lamps') return k === 'on' ? v[a] === b : k === 'same' ? (v[a] === v[b]) === !!c : k === 'many' ? v.reduce((x, y) => x + y, 0) === a : k === 'few' ? v[a] + v[b] + v[c] === e : false;
  if (t === 'gift') { const g = d.items[v[0]]; return k === 'is' ? g[a] === b : k === 'isnt' ? g[a] !== b : k === 'row' ? Math.floor(v[0] / (d.items.length / 2)) === a : false; }
  const p = PLACES[v[0]]; return k === 'zone' ? (p[1] === a) === !!b : k === 'hang' ? p[2] === a : k === 'wash' ? p[3] === a : k === 'letter' ? p[0].includes(a) === !!b : k === 'not' ? v[0] !== a : k === 'starts' ? p[0][0] === a : false;
}
// every answer that fits all these clues, but no more than `stop` of them
export function answers(t, d, look, facts, stop = 2) {
  const out = [];
  if (isWheels(t)) {                                                                 // fill in one wheel after the other, and check a clue as soon as all its wheels are known
    const n = size(t, d), at = Array.from({ length: n }, () => []), v = [];
    for (const f of facts) at[f[0] === 'sum' ? n - 1 : ['pair', 'more', 'eq', 'twice'].includes(f[0]) ? Math.max(f[1], f[2]) : f[1]].push(f);
    const go = (i) => { if (i === n) { out.push([...v]); return; } for (let x = 1; x <= most(t) && out.length < stop; x++) { v[i] = x; v.length = i + 1; if (at[i].every(f => holds(t, f, v, d, look))) go(i + 1); } }; go(0); return out;
  }
  const test = (v) => { if (facts.every(f => holds(t, f, v, d, look))) out.push([...v]); return out.length >= stop; };
  if (t === 'order') { const go = (v) => v.length === d.n ? test(v) : Array.from({ length: d.n }, (_, i) => i).some(i => !v.includes(i) && go([...v, i])); go([]); }
  else if (t === 'lamps') { for (let m = 0; m < 1 << d.n; m++) if (test(Array.from({ length: d.n }, (_, i) => m >> i & 1))) break; }
  else for (let i = 0; i < (t === 'gift' ? d.items.length : PLACES.length); i++) if (test([i])) break;
  return out;
}
// is this list something you could set on that lock at all?
export function possible(t, d, v) {
  const list = (n, lo, hi) => Array.isArray(v) && v.length === n && v.every(x => Number.isInteger(x) && x >= lo && x <= hi);
  return isWheels(t) ? list(size(t, d), 1, most(t)) : t === 'order' ? list(d.n, 0, d.n - 1) && new Set(v).size === d.n : t === 'lamps' ? list(d.n, 0, 1) : list(1, 0, (t === 'gift' ? d.items.length : PLACES.length) - 1);
}

// ── in words
const ORD = ['first', 'second', 'third', 'fourth', 'fifth'], COUNT = ['none', 'one', 'two', 'three', 'four', 'five', 'six'], up = (s) => s[0].toUpperCase() + s.slice(1);
export const symbolOf = (t, d, i) => SYMBOLS[d.sym[i]];
export const giftName = ([c, p, r]) => `${COLOURS[c]} paper with ${PATTERNS[p]}, ${RIBBONS[r]} ribbon`;
export function say(t, f, d) {
  const [k, a, b, c, e] = f, N = (i) => (t === 'clock' ? ['the short hand', 'the long hand'][i] : t === 'door' ? 'the ' + symbolOf(t, d, i) : `the ${ORD[i]} number`), is = t === 'clock' ? 'points to' : 'is', B = (i) => `the ${symbolOf(t, d, i)} book`;
  if (isWheels(t)) return up(k === 'at' ? `${N(a)} ${is} ${b}.` : k === 'count' ? `${N(a)} ${is} the number of ${THINGS[b]}.` : k === 'sum' ? `all the numbers add up to ${a}.` : k === 'pair' ? (t === 'clock' ? `the two numbers the hands point to add up to ${c}.` : `${N(a)} and ${N(b)} add up to ${c}.`)
    : k === 'more' ? (t === 'clock' ? `${N(a)} points to a number ${c} higher than ${N(b)}.` : `${N(a)} is ${c} more than ${N(b)}.`) : k === 'eq' ? (t === 'clock' ? 'both hands point to the same number.' : `${N(a)} and ${N(b)} are the same.`) : k === 'twice' ? (t === 'clock' ? `${N(a)} points to twice the number of ${N(b)}.` : `${N(a)} is twice ${N(b)}.`)
    : k === 'odd' ? `${N(a)} ${is} an ${b ? 'odd' : 'even'} number.` : k === 'gt' ? `${N(a)} ${is} ${t === 'clock' ? 'a number ' : ''}higher than ${b}.` : `${N(a)} ${is} ${t === 'clock' ? 'a number ' : ''}lower than ${b}.`);
  if (t === 'order') return up(k === 'place' ? `${B(a)} comes ${ORD[b]}.` : k === 'notat' ? `${B(a)} does not come ${b === d.n - 1 ? 'last' : ORD[b]}.` : k === 'before' ? `${B(a)} comes some time before ${B(b)}.` : k === 'next' ? `right after ${B(a)} comes ${B(b)}.` : `there ${c === 1 ? 'is exactly one book' : `are exactly ${COUNT[c]} books`} between ${B(a)} and ${B(b)}.`);
  if (t === 'lamps') return k === 'on' ? `Lamp ${a + 1} is ${b ? 'on' : 'off'}.` : k === 'same' ? (c ? `Lamps ${a + 1} and ${b + 1} are both on or both off.` : `Of lamps ${a + 1} and ${b + 1}, one is on and one is off.`) : k === 'many' ? `Exactly ${COUNT[a]} of the lamps ${a === 1 ? 'is' : 'are'} on.` : `Of lamps ${a + 1}, ${b + 1} and ${c + 1}, ${e === 3 ? 'all three' : COUNT[e]} ${e === 1 || !e ? 'is' : 'are'} on.`;
  if (t === 'gift') return k === 'row' ? `It lies in the ${a ? 'bottom' : 'top'} row.` : a === 0 ? `The paper is ${k === 'is' ? '' : 'not '}${COLOURS[b]}.` : a === 1 ? `The paper has ${k === 'is' ? '' : 'no '}${PATTERNS[b]} on it.` : `The ribbon is ${k === 'is' ? '' : 'not '}${RIBBONS[b]}.`;
  return k === 'zone' ? (b ? ['It is left of the fireplace.', 'It is right by the fireplace.', 'It is right of the fireplace.'] : ['It is not left of the fireplace.', 'It is not by the fireplace.', 'It is not right of the fireplace.'])[a] : k === 'hang' ? (a ? 'It hangs. It does not touch the floor.' : 'It stands or lies on the floor.') : k === 'wash' ? (a ? 'You could put it in a washing machine.' : 'You could not put it in a washing machine.')
    : k === 'letter' ? `Its name ${b ? 'has' : 'does not have'} the letter ${a.toUpperCase()} in it.` : k === 'starts' ? `Its name starts with the letter ${a.toUpperCase()}.` : `It is not the ${PLACES[a][0]}.`;
}
// an answer in words, for "Ben tried …"
export const show = (t, v, d) => (t === 'clock' ? `${v[0]}:${String(v[1] % 12 * 5).padStart(2, '0')}` : isWheels(t) ? v.join(' ') : t === 'order' ? v.map(i => symbolOf(t, d, i)).join(', ') : t === 'lamps' ? (v.some(Boolean) ? 'lamps ' + v.map((x, i) => (x ? i + 1 : 0)).filter(Boolean).join(', ') : 'all off') : t === 'gift' ? giftName(d.items[v[0]]) : 'the ' + PLACES[v[0]][0]);
