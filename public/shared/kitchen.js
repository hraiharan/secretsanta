// Christmas Kitchen: the floor plans, the food and the timings. The server and every phone read the same file.
// The rooms are deeper than they are wide, because most people hold their phone upright.
// Each letter is one square of the plan:   . floor   c counter   b chopping board   o oven   s stove   w clean plates   x bin   = the serving window   G gate
// and the crates:   d dough   t turkey   r carrots   a apples   p potatoes
export const PLANS = {
  open: ['coocssc', 'd.....r', 't.....a', 'c.bcb.p', 'c.....c', 'w.....x', 'c.....c', 'cc===cc'],
  split: ['cdtrapc', 'x.....c', 'c.....c', 'cbcGcbc', 'o.....s', 'o.....s', 'w.....x', 'cc===cc'],
};
export const CELL = 1.25, CRATE = { d: 'dough', t: 'turkey', r: 'carrot', a: 'apple', p: 'potato' };
export const CHOPS = 4, BAKE = { dough: 7000, turkey: 11000, potato: 8000 }, BURN = 11000;            // taps to chop; time until it is ready; time until it burns after that
// what a finished thing is called on a plate, and what it is worth
export const PART = { dough: 'cookies', turkey: 'roast', carrot: 'carrots', apple: 'apples', potato: 'mash' }, WORTH = { cookies: 15, roast: 20, carrots: 12, apples: 12, mash: 28 };
export const HOW = { cookies: ['dough', 'oven'], roast: ['turkey', 'oven'], carrots: ['carrot', 'chop'], apples: ['apple', 'chop'], mash: ['potato', 'chop', 'stove'] };
export const MENU = [[['cookies'], ['apples'], ['carrots']], [['cookies', 'apples'], ['roast', 'carrots'], ['roast'], ['mash']], [['roast', 'mash'], ['roast', 'carrots', 'mash'], ['cookies', 'apples'], ['roast', 'carrots']]];
export const NAME = { cookies: 'Cookies', apples: 'Apple plate', carrots: 'Reindeer snack', 'apples+cookies': 'Santa\'s plate', 'carrots+roast': 'Roast and carrots', roast: 'Roast turkey', mash: 'Mash', 'mash+roast': 'Roast and mash', 'carrots+mash+roast': 'Christmas dinner' };
export const dish = (parts) => [...parts].sort().join('+');
// every square that does something, in reading order: { i, k: letter, c: column, r: row }
export const stations = (map) => PLANS[map].flatMap((row, r) => [...row].map((k, c) => ({ k, c, r }))).filter(s => s.k !== '.' && s.k !== 'G').map((s, i) => ({ ...s, i }));
// the state of something in an oven or on the stove: 0 … 1 = getting ready, then 1 (ready), above 2 = burnt
export const heat = (it, now) => { if (!it?.t0) return 0; const t = now - it.t0, a = BAKE[it.k]; return t < a ? Math.max(0, t / a) : 1 + (t - a) / BURN; };
// Somebody (p) uses square number i. Changes s and returns nothing, or returns why it does not work. say(k, x) reports what is worth hearing.
// Things people can hold or put down:   { k: 'carrot', s: 0 raw · 1 chopped · 2 cooked · 3 burnt }   or   { k: 'plate', on: ['roast', 'carrots'] }
const PLACE = { open: stations('open'), split: stations('split') }, CHOP = ['carrot', 'apple', 'potato'], OVEN = ['dough', 'turkey'];
export const done = (h) => !!h && h.k !== 'plate' && ((h.s === 1 && h.k !== 'potato') || h.s === 2);                 // ready to go on a plate
export function use(s, p, i, now, say = () => {}) {
  const at = PLACE[s.map][i]; if (!at) return 'There is nothing there.'; const h = s.hold[p], it = s.st[i], take = (v) => { s.hold[p] = v; }, put = (v) => { s.st[i] = v; };
  // onto a plate: from my hand onto the one that lies here, or from here onto the one I hold
  const plate = (pl, thing) => { const x = PART[thing.k]; if (pl.on.includes(x)) return 'That is already on the plate.'; if (pl.on.length > 2) return 'The plate is full.'; pl.on = [...pl.on, x]; };
  if (CRATE[at.k]) { if (!h) take({ k: CRATE[at.k], s: 0 }); else if (h.k === CRATE[at.k] && h.s === 0) take(null); else return 'Your hands are full.'; return; }
  if (at.k === 'w') { if (!h) take({ k: 'plate', on: [] }); else if (done(h)) take({ k: 'plate', on: [PART[h.k]] }); else if (h.k === 'plate' && !h.on.length) take(null); else return h.k === 'plate' ? 'You already have a plate.' : 'That is not ready for a plate yet.'; return; }
  if (at.k === 'x') { if (!h) return 'Nothing to throw away.'; take(h.k === 'plate' && h.on.length ? { k: 'plate', on: [] } : null); say('bin'); return; }
  if (at.k === '=') {
    if (!h || h.k !== 'plate' || !h.on.length) return 'Bring a plate with food on it.'; const want = dish(h.on), o = s.orders.filter(q => dish(q.parts) === want).sort((x, y) => x.until - y.until)[0]; if (!o) return 'Nobody ordered that.';
    const left = Math.max(0, (o.until - now) / (o.until - o.from)), base = o.parts.reduce((t, x) => t + WORTH[x], 0), x = Math.round((base * (1 + left * 0.5)) * (1 + Math.min(5, s.combo) * 0.1)); s.score += x; s.combo++; s.served++; s.plates[p]++; s.orders = s.orders.filter(q => q !== o); take(null); say('serve', { x, i, parts: o.parts }); return;
  }
  if (at.k === 'b') {
    if (it) { if (h?.k === 'plate' && done(it)) { const e = plate(h, it); if (e) return e; put(null); return; } if (h) return 'Your hands are full.'; if (it.s === 0) { it.cut = (it.cut || 0) + 1; if (it.cut >= CHOPS) { put({ k: it.k, s: 1 }); say('chopped', { i }); } return; } take(it); put(null); return; }
    if (!h) return 'Put something on the board first.'; if (!CHOP.includes(h.k) || h.s) return 'That does not need chopping.'; put({ k: h.k, s: 0, cut: 0 }); take(null); return;
  }
  if (at.k === 'o' || at.k === 's') {
    if (it) { const k = heat(it, now); if (k < 1) return 'Not ready yet.'; const out = { k: it.k, s: k >= 2 ? 3 : 2 }; if (h?.k === 'plate' && out.s === 2) { const e = plate(h, out); if (e) return e; } else if (h) return 'Your hands are full.'; else take(out); put(null); if (out.s === 3) say('burnt', { i }); return; }
    if (!h) return at.k === 'o' ? 'Put dough or turkey in the oven.' : 'Put chopped potatoes on the stove.'; if (at.k === 'o' ? !OVEN.includes(h.k) || h.s : h.k !== 'potato' || h.s !== 1) return h.k === 'potato' && !h.s ? 'Chop the potatoes first.' : at.k === 'o' ? 'That does not go in the oven.' : 'That does not go on the stove.';
    put({ k: h.k, s: h.s, t0: now }); take(null); return;
  }
  // a counter
  if (!it) { if (!h) return 'Nothing here.'; put(h); take(null); return; } if (!h) { take(it); put(null); return; }
  if (it.k === 'plate' && done(h)) { const e = plate(it, h); if (e) return e; take(null); return; } if (h.k === 'plate' && done(it)) { const e = plate(h, it); if (e) return e; put(null); return; }
  if (it.k === 'plate' && h.k === 'plate' && !(it.on.some(x => h.on.includes(x))) && it.on.length + h.on.length < 4) { it.on = [...it.on, ...h.on]; take({ k: 'plate', on: [] }); return; }
  return 'There is already something here.';
}
