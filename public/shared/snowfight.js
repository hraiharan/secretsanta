// Snowball Showdown: the whole yard from one seed. It looks the same from both ends (turned by half a circle), so no side has it easier.
// walls and trees are things to hide behind: { x, z, w, d, a, h } is a wall of snow, { x, z, r, h } is something round.
import { dice, mix, pick } from './dice.js';
export const R = 12.4, HIGH = 1.02, KINDS = ['big', 'triple', 'ice', 'heart', 'fast'], STAY = 16;      // STAY = seconds a gift waits for somebody

export function yard(seed) {
  const r = dice(seed), walls = [], round = [], spots = [], far = (x, z, m) => [...walls, ...round, ...spots].every(o => Math.hypot(o.x - x, o.z - z) > m + (o.w ? o.w / 2 : o.r || 0));
  const both = (list, o) => { list.push(o); list.push({ ...o, x: -o.x, z: -o.z, ...('a' in o ? { a: o.a + Math.PI } : {}) }); }, mid = pick(['tree', 'pond', 'ring'], r);
  if (mid === 'tree') round.push({ x: 0, z: 0, r: 0.95, h: 4, k: 'big' }); if (mid === 'pond') round.push({ x: 0, z: 0, r: 1.7, h: 0.85, k: 'well' }); if (mid === 'ring') for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785; walls.push({ x: Math.sin(a) * 1.9, z: Math.cos(a) * 1.9, w: 1.9, d: 0.7, a, h: HIGH }); }
  both(walls, { x: 0, z: 7.6, w: 3.4, d: 0.75, a: 0, h: HIGH, k: 'fort' }); both(walls, { x: -2.05, z: 8.5, w: 0.75, d: 2.2, a: 0, h: HIGH }); both(walls, { x: 2.05, z: 8.5, w: 0.75, d: 2.2, a: 0, h: HIGH });
  for (let k = 0, tries = 0; k < 4 && tries < 200; tries++) { const a = r() * Math.PI * 2, d = 3.6 + r() * 5, x = Math.cos(a) * d, z = Math.sin(a) * d, w = 1.8 + r() * 1.3; if (Math.abs(z) > 5.6 && Math.abs(x) < 4) continue; if (!far(x, z, 1.5 + w / 2)) continue; both(walls, { x, z, w, d: 0.7, a: Math.round(r() * 7) * Math.PI / 8, h: HIGH }); k++; }
  for (let k = 0, tries = 0; k < 3 && tries < 200; tries++) { const a = r() * Math.PI * 2, d = 4 + r() * 5.4, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!far(x, z, 1.7) || (Math.abs(z) > 6 && Math.abs(x) < 3.4)) continue; both(round, { x, z, r: 0.5, h: 3, k: r() < 0.3 ? 'man' : 'tree' }); k++; }
  for (let k = 0, tries = 0; k < 5 && tries < 300; tries++) { const a = r() * Math.PI * 2, d = 2.8 + r() * 8, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!far(x, z, 1.2)) continue; both(spots, { x, z }); k++; }
  const gifts = []; let bag = []; for (let i = 0; i < 24; i++) { if (!bag.length) bag = mix([...KINDS, 'big', 'triple'], r); const s = spots[Math.floor(r() * spots.length)]; gifts.push({ i, t: 5 + i * 5.8 + r() * 2.5, x: s.x, z: s.z, kind: bag.pop() }); }
  return { seed, mid, walls, round, gifts };
}
// where somebody starts: all around the edge, or each team at its own fort
export function start(i, n, teams) { if (teams) { const k = i % 2 ? -1 : 1, j = i >> 1, w = Math.ceil(n / 2); return [(j - (w - 1) / 2) * 1.5 * k, k * 10.4]; } const a = i / n * Math.PI * 2 + Math.PI / 2; return [Math.cos(a) * 10.6, Math.sin(a) * 10.6]; }
