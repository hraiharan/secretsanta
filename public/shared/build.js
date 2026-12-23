// Build It Together: a plate of 8 by 8 by 8 blocks. A build is a list of 512 numbers: 0 = nothing, 1 to 8 = a block in that colour.
export const SIDE = 8, CELLS = SIDE ** 3, COLOURS = [['white', '#f4f1ea'], ['red', '#d63f3a'], ['orange', '#f08a2c'], ['yellow', '#f7c531'], ['green', '#36945a'], ['blue', '#3b83cc'], ['brown', '#8f5a35'], ['black', '#3a3744']];
export const cell = (x, y, z) => y * 64 + z * 8 + x, place = (i) => [i % 8, i >> 6, (i >> 3) % 8], inPlate = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < 8 && y < 8 && z < 8;
// on the way it is a short text: a letter for the colour and how many of them follow each other. "a9b2" = nine times nothing, two white ones
export function pack(b) { let s = ''; for (let i = 0; i < b.length;) { let n = 1; while (b[i + n] === b[i]) n++; if (i + n < b.length || b[i]) s += 'abcdefghi'[b[i]] + (n > 1 ? n : ''); i += n; } return s; }
export function unpack(s) { const b = []; for (const [, c, n] of String(s ?? '').matchAll(/([a-i])(\d*)/g)) for (let k = Math.min(CELLS, +(n || 1)); k > 0 && b.length < CELLS; k--) b.push(c.charCodeAt(0) - 97); while (b.length < CELLS) b.push(0); return b; }
export const blocks = (b) => b.reduce((n, c) => n + (c ? 1 : 0), 0);
