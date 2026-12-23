// Simulated players for the live games. Each one gets only its own view, like a real phone, and says what it does next (or null).
import { stations, CRATE, HOW, PART, dish, heat } from '../public/shared/kitchen.js';
export const pickOf = (a, r) => a[Math.floor(r() * a.length)];

// Christmas Kitchen: a cook who looks at the tickets and does the next useful thing. Returns the station to go to.
export function cook(v, r, now) {
  const S = stations(v.map), at = (k) => S.filter(s => s.k === k), h = v.hold[v.me], it = (s) => v.st[s.i], free = (k) => at(k).filter(s => !it(s)), done = (x) => x && x.k !== 'plate' && ((x.s === 1 && x.k !== 'potato') || x.s === 2), any = (l) => (l.length ? pickOf(l, r).i : null);
  const wants = v.orders.map(o => o.parts), fits = (on) => wants.some(w => on.every(x => w.includes(x))), exact = (on) => wants.some(w => dish(w) === dish(on)), hot = [...at('o'), ...at('s')];
  if (h) {
    if (h.k === 'plate') {
      if (h.on.length && exact(h.on)) return any(at('=')); if (!h.on.length || !fits(h.on)) { if (h.on.length) return any(at('x')); }
      const more = [...at('b'), ...at('c'), ...hot].filter(s => it(s) && ((hot.includes(s) && heat(it(s), now) >= 1 && heat(it(s), now) < 2) || done(it(s))) && !h.on.includes(PART[it(s).k]) && fits([...h.on, PART[it(s).k]])); if (more.length) return any(more);
      return free('c').length ? any(free('c')) : h.on.length ? any(at('x')) : any(at('w'));
    }
    if (h.s === 3) return any(at('x')); if (done(h)) { const p = at('c').filter(s => it(s)?.k === 'plate' && !it(s).on.includes(PART[h.k]) && fits([...it(s).on, PART[h.k]])); return p.length ? any(p) : any(at('w')); }
    const to = h.k === 'dough' || h.k === 'turkey' ? free('o') : h.s === 1 ? free('s') : free('b'); if (to.length) return any(to); return h.s === 1 ? any(free('c')) ?? any(at('x')) : S.find(s => CRATE[s.k] === h.k).i;
  }
  const ready = hot.filter(s => it(s) && heat(it(s), now) >= 1); if (ready.length) return any(ready); const cut = at('b').filter(s => it(s) && it(s).s === 0); if (cut.length && r() < 0.8) return any(cut);
  const plate = at('c').filter(s => it(s)?.k === 'plate' && it(s).on.length && (exact(it(s).on) || r() < 0.15)); if (plate.length) return any(plate); const good = [...at('b'), ...at('c')].filter(s => (done(it(s)) && wants.some(w => w.includes(PART[it(s).k]))) || (it(s)?.k === 'potato' && it(s).s === 1 && free('s').length)); if (good.length) return any(good);
  const need = wants.flat(), have = [...v.st, ...v.hold].flatMap(x => (!x ? [] : x.k === 'plate' ? x.on : [PART[x.k]])); for (const x of have) { const i = need.indexOf(x); if (i >= 0) need.splice(i, 1); } if (!need.length) return null; return S.find(s => CRATE[s.k] === HOW[need[0]][0]).i;
}
