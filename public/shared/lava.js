// Floor Is Lava: one level from one seed. Used by every phone (to build it) and by the server (for the length of a round).
import { dice, mix } from './dice.js';
export const LEN = 78, HALF = 1.15, STEP = 3.35;                        // seconds in a round, half a box, distance between boxes
const near = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < (STEP * 1.25) ** 2;

export function level(seed, round = 1) {
  const r = dice(seed), tiles = [], rings = 3;
  for (let q = -rings; q <= rings; q++) for (let k = -rings; k <= rings; k++) {
    if (Math.abs(q + k) > rings) continue;                             // a hexagon of boxes, each pushed a little out of line
    tiles.push({ x: (q + k / 2) * STEP + (r() - 0.5) * 0.7, z: k * STEP * 0.866 + (r() - 0.5) * 0.7, y: 0.9 + r() * 1.3, turn: (r() - 0.5) * 0.5, look: Math.floor(r() * 5), gone: LEN });
  }
  for (let i = tiles.length - 1; i > 0; i--) if (r() < 0.16 && tiles.filter(t => near(t, tiles[i])).length > 4) tiles.splice(i, 1);
  // Which box sinks when: always one that leaves the others joined up, so there is a way to the last box for everybody.
  const last = tiles[Math.floor(r() * tiles.length)], left = new Set(tiles), first = 9 - round * 1.5, order = [];
  const joined = (set) => { const [a] = set, seen = new Set([a]), todo = [a]; while (todo.length) { const t = todo.pop(); for (const o of set) if (!seen.has(o) && near(t, o)) { seen.add(o); todo.push(o); } } return seen.size === set.size; };
  while (left.size > 1) {
    const far = mix([...left].filter(t => t !== last), r).sort((a, b) => dist(b) - dist(a)).slice(0, Math.max(3, left.size >> 1)); let hit = null;
    for (const t of mix(far, r)) { left.delete(t); if (joined(left)) { hit = t; break; } left.add(t); }
    if (!hit) { hit = far[0]; left.delete(hit); } order.push(hit);
  }
  function dist(t) { return (t.x - last.x) ** 2 + (t.z - last.z) ** 2 + 0; }
  order.forEach((t, i) => { const k = i / Math.max(1, order.length - 1); t.gone = first + (LEN - 12 - first) * Math.pow(k, 0.86); }); last.gone = LEN - 3; last.y = Math.max(last.y, 2);
  // snowballs from the sky, faster and faster, and presents that help you
  const rocks = [], gifts = []; let t = 11 - round * 2;
  while (t < LEN - 4) { const up = tiles.filter(o => o.gone > t + 0.5), o = up[Math.floor(r() * up.length)]; if (o) rocks.push({ t, x: o.x + (r() - 0.5) * 1.2, z: o.z + (r() - 0.5) * 1.2, y: o.y }); t += Math.max(up.length < 5 ? 1.7 : 1, 3.3 - round * 0.4 - t * 0.02) * (0.75 + r() * 0.5); }
  for (t = 7; t < LEN - 16; t += 7 + r() * 4) { const up = tiles.filter(o => o.gone > t + 8), o = up[Math.floor(r() * up.length)]; if (o) gifts.push({ t, tile: tiles.indexOf(o), kind: ['wings', 'shield', 'push'][Math.floor(r() * 3)] }); }
  const starts = mix(tiles.filter(o => o !== order[0] && o !== order[1] && o !== order[2]), r).slice(0, 10).map(o => tiles.indexOf(o));
  return { tiles, rocks, gifts, starts, last: tiles.indexOf(last) };
}
export const lavaAt = (t) => (t < 0 ? -0.35 : -0.35 + Math.min(1, t / (LEN - 8)) * 1.15);        // how high the lava stands, t in seconds
