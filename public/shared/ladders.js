// The board of Snakes & Ladders, the same for the server and for every phone. 64 squares; the first row goes right, the next one back left.
export const LAST = 64;
export const UP = { 3: 21, 8: 26, 14: 35, 28: 45, 37: 54, 44: 59 };                 // the foot of a ladder → its top
export const DOWN = { 24: 7, 33: 12, 41: 23, 48: 30, 56: 36, 62: 47 };              // the head of a snake → its tail
export const S = 1.5;                                                               // the size of a square in the 3D world
export const cell = (q) => { const r = Math.floor((q - 1) / 8), c = (q - 1) % 8; return [r % 2 ? 7 - c : c, r]; };          // column and row of a square
export const middle = (q) => { const [c, r] = cell(q); return [(c - 3.5) * S, (3.5 - r) * S]; };                            // where that is: x, z
