// Bomb Squad: the words that the server (which makes the presents and the manual), the phones and the test bots share. No solution is in here.
export const COLORS = ['red', 'green', 'blue', 'gold', 'white'], WORDS = ['JOY', 'SNOW', 'HO HO', 'STAR'];
export const SYMBOLS = ['star', 'bell', 'tree', 'candle', 'cane', 'snowflake', 'mitten', 'moon', 'crown', 'heart', 'sock', 'drum'];
export const KINDS = { wires: 'Wires', button: 'Button', keys: 'Pictures', lights: 'Lights', dial: 'Dial' };
export const STEP = 1500;                                                                 // hold the button: how long each number is lit. Number 0 is the snowflake, there it is always safe to let go
const PLACE = ['first', 'second', 'third', 'fourth', 'fifth'], many = (n, a) => (n === 0 ? `there is no ${a}` : n === 1 ? `there is exactly one ${a}` : `there are exactly ${['', '', 'two', 'three'][n]} ${a}s`);
// a condition is a short list, for example ['last', 2]: the last wire is blue
export const condText = ([k, a, b]) => ({ even: () => 'the number on the tag is even', odd: () => 'the number on the tag is odd', over: () => 'the number on the tag is more than 50', under: () => 'the number on the tag is 50 or less', ribbon: () => `the ribbon is ${COLORS[a]}`, bells: () => (a === 1 ? 'there is one bell' : `there are ${['', '', 'two', 'three'][a]} bells`),
  has: () => many(b, COLORS[a] + ' wire'), two: () => `there are two or more ${COLORS[a]} wires`, last: () => `the last wire is ${COLORS[a]}`, first: () => `the first wire is ${COLORS[a]}`, color: () => `the button is ${COLORS[a]}`, word: () => `the button says ${WORDS[a]}`, lamp: () => `the light turns ${COLORS[a]}`, sees: () => `one of the pictures is a ${SYMBOLS[a]}`, lit: () => (a === 0 ? 'no candle is lit' : a === 1 ? 'exactly one candle is lit' : `exactly ${['', '', 'two', 'three', 'four'][a]} candles are lit`), plate: () => `the picture is a ${SYMBOLS[a]}` })[k]();
export const ifText = (l) => (!l.c.length ? 'If nothing else fits' : `If ${condText(l.c[0])}${l.c[1] ? (l.u ? ', unless ' : ' and ') + condText(l.c[1]) : ''}`);
export const doText = ([k, a, b]) => ({ cut: () => (a === 'at' ? `cut the ${PLACE[b]} wire` : `cut the ${a} ${COLORS[b]} wire`), let: () => `let go when ${a} is lit`, turn: () => `turn it to ${a}`, order: () => `press in this order: ${a.map(i => SYMBOLS[i]).join(', ')}`, back: () => 'start with the light that came last, and go back to the first', same: () => 'press them in the same order', map: () => `for ${COLORS[a]}, press ${COLORS[b]}` })[k]();
// is it true? facts = { tag, ribbon, bells }, look = what the thing itself looks like. undefined = nobody has said that yet
export function holds([k, a, b], f, look) {
  const need = (v, t) => (v === undefined || v === null ? undefined : t(v)), n = (c) => look.w.filter(x => x === c).length;
  if (k === 'even' || k === 'odd') return need(f.tag, v => (v % 2 === 0) === (k === 'even')); if (k === 'over' || k === 'under') return need(f.tag, v => (v > 50) === (k === 'over')); if (k === 'ribbon' || k === 'bells') return need(f[k], v => v === a);
  if (!look) return undefined; if (k === 'has') return n(a) === b; if (k === 'two') return n(a) > 1; if (k === 'last') return look.w.at(-1) === a; if (k === 'first') return look.w[0] === a; if (k === 'sees') return look.keys.includes(a);
  return need(look[k], v => v === a);
}
export const fits = (l, f, look) => { const [x, y] = l.c.map(c => holds(c, f, look)); if (!l.c.length) return true; if (l.c.length < 2) return x; if (x === undefined || y === undefined) return undefined; return x && (l.u ? !y : y); };
