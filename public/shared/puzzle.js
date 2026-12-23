// Puzzle Rush: what the server and the phones have to agree on. How big every round is, what a move does, and when a piece is right.
// A board is { o, t }: o[place] = which piece lies there (a piece has the number of the place where it belongs), t[place] = how far that piece is turned, in quarters.
export const SCENES = 14;                                   // how many scenes there are in play/puzzle-pictures.js
// side = pieces in a row, time = the longest a round may take, turned = how many pieces are turned, hint = so many ms after the start the phones show which pieces fit
export const LEVELS = [{ side: 3, time: 50000, turned: 0, hint: 8000 }, { side: 4, time: 85000, turned: 0, hint: 12000 }, { side: 5, time: 120000, turned: 6, hint: 15000 }];
export const SAYS = { wait: 'Wait until the pieces are mixed.', late: 'That round is over.', lost: 'One of your moves got lost. Your phone sends it again.' };
export const fits = (b, i) => b.o[i] === i && !b.t[i];
export const right = (b) => b.o.filter((_, i) => fits(b, i)).length;
// m = { k: 'swap', a, b } or { k: 'turn', i }. Changes the board; false = that is not a move
export function play(b, m) {
  const on = (i) => Number.isInteger(i) && i >= 0 && i < b.o.length;
  if (m.k === 'swap' && on(m.a) && on(m.b) && m.a !== m.b) { for (const l of [b.o, b.t]) [l[m.a], l[m.b]] = [l[m.b], l[m.a]]; return true; }
  if (m.k === 'turn' && on(m.i) && b.t[m.i]) { b.t[m.i] = (b.t[m.i] + 1) % 4; return true; }     // a piece that stands upright stays like that, so nobody can turn it too far
  return false;
}
// ten points for every piece in the right place, and the first to finish gets them twice. Later rounds have more pieces, so they are worth more
export const points = (all, ok, place) => ok * 10 + (place < 0 ? 0 : all * ([10, 6, 4][place] ?? 2));
// boards travel as short texts, one letter for every place
export const pack = (l) => l.map(x => x.toString(36)).join(''), unpack = (s) => [...s].map(c => parseInt(c, 36));
