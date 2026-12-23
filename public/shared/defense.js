// Tower Defense: the whole game as one calculation in fixed steps, ten a second. The server and every phone run exactly this code with the same
// events, so nobody has to send goblins, shots or coins. Only + − × ÷ and square roots are used (they are the same on every machine), and seeded dice.
import { dice, mix } from './dice.js';
export const STEP = 100, LEAD = 4, WAVES = 8, PILE = 20, GIFT = 20, FIRST = 320, PAUSE = 170, FLIGHT = 5, COOL = 25, NEAR = 2.75, STARS = [1, 9, 16];
export const OP = { build: 0, up: 1, sell: 2, ready: 3, gift: 4, throw: 5, quit: 6, away: 7 };
const ROADS = [
  { road: [[-3, -7.4], [-3, -4.2], [3, -4.2], [3, -0.7], [-3, -0.7], [-3, 2.8], [1.6, 2.8], [1.6, 5.4]], spots: [[-1.2, 1], [1, -2.4], [-1.4, -2.6], [-1, -5.8], [0.8, 0.8], [-0.6, 4.2], [-4.2, 0.8], [4.2, -2.6], [1, -5.6], [-3.4, -2.5], [2.7, 1.5], [-4.3, -5.4], [-2.6, 4.2], [3, 3.7]] },
  { road: [[-3.2, -7.4], [-3.2, 2.6], [0, 2.6], [0, -4], [3.2, -4], [3.2, 5.2]], spots: [[-1.6, 0.6], [1.6, -2], [-1.6, -2.4], [1.6, 0], [1.6, 2], [-1.6, -4.4], [-1.6, 3.9], [-4.4, 0.6], [0.8, 3.9], [1.6, -5.3], [4.4, -2.4], [-4.4, -5.2], [-4.4, -3.2], [4.4, -0.4]] },
  { road: [[0, -7.4], [0, -4.8], [3.2, -4.8], [3.2, -1.6], [-3.2, -1.6], [-3.2, 1.6], [2.8, 1.6], [2.8, 4.4], [-0.6, 4.4], [-0.6, 5.6]], spots: [[-1.2, 0], [1.2, -3.2], [0.6, 3], [0.8, 0], [-1.4, 3], [-0.8, -3.2], [2.8, 0], [-4.4, 0], [4.4, -3.2], [4.1, 2.8], [-1.3, -5.8], [-2.8, -3], [-4.1, 2.8], [2.6, 5.7]] },
  { road: [[3.2, -7.4], [3.2, -5.2], [-3.2, -3.4], [3.2, -0.6], [-3.2, 2], [-3.2, 4.2], [0.4, 4.2], [0.4, 5.6]], spots: [[-1.1, 2.8], [0, -0.6], [0.4, -3.2], [2.5, -2.6], [-2, -1.2], [-1.8, -5.1], [0.8, -5.9], [1.8, 1.4], [-4.4, 3.2], [-2.8, 0.4], [1, 2.9], [4.4, -5.2], [-3.9, -2.2], [-3.9, -4.8]] },
];
// cost, reach, strength, steps between two shots, for each of the three levels. pay = coins at the end of every wave
export const TOWERS = [
  { id: 'cannon', name: 'Snowball cannon', line: 'Quick, one goblin at a time.', cost: [60, 60, 100], reach: [2.7, 2.9, 3.2], hit: [9, 16, 27], every: [8, 7, 6], air: true },
  { id: 'ice', name: 'Ice blower', line: 'Makes everybody near it slow.', cost: [70, 60, 90], reach: [2.2, 2.4, 2.7], hit: [2, 4, 7], every: [10, 10, 10], slow: [0.6, 0.5, 0.4], air: true },
  { id: 'bell', name: 'Bell tower', line: 'Rings and hits everybody near it.', cost: [90, 80, 130], reach: [2, 2.2, 2.4], hit: [8, 14, 23], every: [15, 14, 13], air: true, stun: [0, 0, 4] },
  { id: 'cane', name: 'Candy catapult', line: 'Far and strong, but not into the air.', cost: [120, 100, 160], reach: [4.4, 4.8, 5.3], hit: [25, 44, 74], every: [28, 26, 24], blast: [1.1, 1.25, 1.5] },
  { id: 'bank', name: 'Elf bank', line: 'Pays you coins after every wave.', cost: [90, 80, 110], reach: [0, 0, 0], hit: [0, 0, 0], every: [0, 0, 0], pay: [30, 58, 95] },
];
// life, steps per second, what one is worth, presents it carries away, armour
export const GOBLINS = [
  { id: 'walker', name: 'Goblin', many: 'goblins', hp: 30, v: 1.6, gold: 5, take: 1, arm: 0 },
  { id: 'runner', name: 'Runner', many: 'runners', hp: 20, v: 2.7, gold: 5, take: 1, arm: 0 },
  { id: 'big', name: 'Big one', many: 'big ones', hp: 110, v: 1.15, gold: 13, take: 2, arm: 3 },
  { id: 'imp', name: 'Little one', many: 'little ones', hp: 11, v: 1.9, gold: 2, take: 1, arm: 0 },
  { id: 'flyer', name: 'Sleigh', many: 'sleighs', hp: 38, v: 1.3, gold: 8, take: 1, arm: 0, air: true },
  { id: 'boss', name: 'The boss', many: 'boss', hp: 950, v: 0.85, gold: 60, take: 5, arm: 2 },
];
const PLAN = [[[0, 8]], [[0, 7], [1, 5]], [[3, 12], [0, 5]], [[2, 3], [0, 8]], [[4, 5], [1, 7], [3, 6]], [[2, 5], [1, 8], [3, 8]], [[4, 7], [0, 10], [2, 4]], [[5, 1], [2, 5], [1, 7], [3, 12]]];
export const HARD = [1.2, 2.1, 3.4, 4.9, 5.9, 6.5, 6.9, 7.2], CROWD = [0.68, 1.26, 2.05, 2.8], PAY = [1.02, 0.74, 0.61, 0.54], START = [270, 180, 150, 130];

let kept = null;
// the road, the spots and the waves of one round
export function level(seed) {
  if (kept?.seed === seed) return kept; const r = dice(seed), n = Math.floor(r() * ROADS.length), flip = r() < 0.5 ? -1 : 1, R = ROADS[n], road = R.road.map(([x, z]) => [x * flip, z]), spots = R.spots.map(([x, z]) => [x * flip, z]), at = [0];
  for (let i = 1; i < road.length; i++) { const dx = road[i][0] - road[i - 1][0], dz = road[i][1] - road[i - 1][1]; at.push(at[i - 1] + Math.sqrt(dx * dx + dz * dz)); }
  const end = road[road.length - 1], a = road[0], fx = end[0] - a[0], fz = end[1] - a[1], fly = Math.sqrt(fx * fx + fz * fz);
  // who comes when: [step, kind]. Little ones come in a bunch, everybody else with a gap; the boss comes last
  const waves = PLAN.map((list, w) => { const groups = []; for (const [k, c] of list) { if (k === 5) continue; if (k === 3) { for (let i = 0; i < c; i += 6) groups.push([k, Math.min(6, c - i)]); } else for (let i = 0; i < c; i += 4) groups.push([k, Math.min(4, c - i)]); } const out = []; let t = 5; for (const [k, c] of mix(groups, r)) { for (let i = 0; i < c; i++) { out.push([t, k]); t += k === 3 ? 3 : k === 2 ? 16 : k === 1 ? 6 : 9; } t += 11 - w; } if (w === WAVES - 1) out.push([t + 10, 5]); return out; });
  return (kept = { seed, n, flip, road, at, len: at[at.length - 1], end, fly, start: a, spots, waves });
}
export function where(L, k, d) {         // the place after d metres of road (or in a straight line through the air)
  if (GOBLINS[k].air) { const q = d < 0 ? 0 : d > L.fly ? 1 : d / L.fly; return [L.start[0] + (L.end[0] - L.start[0]) * q, L.start[1] + (L.end[1] - L.start[1]) * q]; }
  let i = 1; while (i < L.at.length - 1 && d > L.at[i]) i++; const a = L.road[i - 1], b = L.road[i]; let q = (d - L.at[i - 1]) / (L.at[i] - L.at[i - 1]); q = q < 0 ? 0 : q > 1 ? 1 : q; return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];
}
export const worth = (t) => { let c = 0; for (let l = 0; l <= t.l; l++) c += TOWERS[t.t].cost[l]; return Math.floor(c * 0.7); };

// S: k = steps done, ph = build | wave | won | lost, end = when building stops, coins in tenths, pile = presents here, gone = presents lost for good
// tw[spot] = { t: kind, l: level 0–2, p: owner, c: next shot, b: helped by a friend's tower }
// gb = [id, kind, life, metres, direction, presents, slow factor, slow until, stunned until, full life]    sh = [lands at step, kind, x, z, strength, blast, target, from spot or −1 − player]
export function begin(seed, n) { return { seed, k: 0, ph: 'build', w: 0, end: FIRST, ready: Array(n).fill(0), out: Array(n).fill(0), away: Array(n).fill(0), coins: Array(n).fill(START[n - 1] * 10), cool: Array(n).fill(0), hits: Array(n).fill(0), pile: PILE, gone: 0, tw: Array(14).fill(null), gb: [], sh: [], q: 0, from: 0, ids: 0 }; }
export const stars = (S) => (S.ph !== 'won' ? 0 : STARS.filter(n => PILE - S.gone >= n).length);
export const hard = (S) => HARD[S.w] * CROWD[S.out.length - 1];
function friends(S, L) { S.tw.forEach((a, i) => { if (a) a.b = S.tw.some((b, j) => { if (!b || j === i || b.p === a.p) return false; const dx = L.spots[i][0] - L.spots[j][0], dz = L.spots[i][1] - L.spots[j][1]; return dx * dx + dz * dz < NEAR * NEAR; }) ? 1 : 0; }); }
// why this cannot be done, or '' when it can
export function refuse(S, p, op, a, b) {
  if (S.out[p]) return 'You have left.'; if (S.ph === 'won' || S.ph === 'lost') return 'The round is over.'; const t = S.tw[a], have = S.coins[p];
  if (op === OP.build) return !(a >= 0 && a < S.tw.length) || !TOWERS[b] ? 'You cannot build there.' : t ? 'Somebody was faster here.' : have < TOWERS[b].cost[0] * 10 ? 'Not enough coins.' : '';
  if (op === OP.up) return !t ? 'There is no tower.' : t.l > 1 ? 'It is as good as it gets.' : have < TOWERS[t.t].cost[t.l + 1] * 10 ? 'Not enough coins.' : '';
  if (op === OP.sell) return !t ? 'There is no tower.' : t.p !== p && !S.out[t.p] ? 'Only the owner can sell it.' : '';
  if (op === OP.ready) return S.ph !== 'build' ? 'The wave is already here.' : S.ready[p] ? 'You are ready.' : '';
  if (op === OP.gift) return !(a >= 0 && a < S.out.length) || a === p || S.out[a] ? 'You cannot give coins to them.' : have < GIFT * 10 ? 'Not enough coins.' : '';
  if (op === OP.throw) return S.ph !== 'wave' ? 'Wait for the goblins.' : S.cool[p] > S.k ? 'Still making a snowball.' : !(a >= -80 && a <= 80 && b >= -90 && b <= 90) ? 'Too far.' : ''; return 'That does nothing here.';
}
function apply(S, L, [, p, op, a, b], say) {
  if (op === OP.quit) { if (S.out[p]) return; S.out[p] = 1; const left = S.out.map((o, i) => (o ? -1 : i)).filter(i => i >= 0); if (left.length) { const each = Math.floor(S.coins[p] / left.length); for (const i of left) S.coins[i] += each; } S.coins[p] = 0; return; } if (op === OP.away) { S.away[p] = a; return; }
  if (refuse(S, p, op, a, b)) return; const t = S.tw[a];
  if (op === OP.build) { S.coins[p] -= TOWERS[b].cost[0] * 10; S.tw[a] = { t: b, l: 0, p, c: 0, b: 0 }; friends(S, L); say?.('build', a, p); } else if (op === OP.up) { t.l++; S.coins[p] -= TOWERS[t.t].cost[t.l] * 10; say?.('up', a, p); } else if (op === OP.sell) { S.coins[p] += worth(t) * 10; S.tw[a] = null; friends(S, L); say?.('sell', a, p); }
  else if (op === OP.ready) { S.ready[p] = 1; say?.('ready', p); } else if (op === OP.gift) { S.coins[p] -= GIFT * 10; S.coins[a] += GIFT * 10; say?.('gift', p, a); } else if (op === OP.throw) { S.cool[p] = S.k + COOL; S.sh.push([S.k + FLIGHT, 9, a / 10, b / 10, (11 + 5 * S.w) * CROWD[S.out.length - 1] / Math.sqrt(S.out.length), 0.95, 0, -1 - p]); say?.('throw', p, S.sh[S.sh.length - 1]); }
}
const GX = new Float64Array(256), GZ = new Float64Array(256);
function hurt(S, g, i, power, by, say) {
  if (g[2] <= 0) return; g[2] -= Math.max(1, power - GOBLINS[g[1]].arm); if (g[2] > 0) return; const G = GOBLINS[g[1]], pay = Math.floor(G.gold * PAY[S.out.length - 1] * 10); for (let p = 0; p < S.out.length; p++) if (!S.out[p]) S.coins[p] += pay; S.pile += g[5]; if (by < 0) S.hits[-1 - by]++; else if (S.tw[by]) S.hits[S.tw[by].p]++; say?.('snowed', g, GX[i], GZ[i], Math.floor(pay / 10));
}
const slow = (S, g, f, n) => { const q = g[1] === 5 ? 1 - (1 - f) * 0.5 : f; if (g[7] <= S.k || q <= g[6]) { g[6] = q; g[7] = S.k + n; } };
// one tenth of a second. events: those of this step, in the order in which the server got them. say(what, …) tells the screen what to show
export function step(S, L, events, say) {
  S.k++; const k = S.k; for (const e of events) if (e[0] === k) apply(S, L, e, say); if (S.ph === 'won' || S.ph === 'lost') return;
  if (S.ph === 'build') { let all = true, any = false; for (let p = 0; p < S.out.length; p++) if (!S.out[p] && !S.away[p]) { any = true; if (!S.ready[p]) all = false; } if (k >= S.end || (any && all)) { S.ph = 'wave'; S.from = k; S.q = 0; S.ready.fill(0); say?.('wave', S.w); } return; }
  const W = L.waves[S.w], G = S.gb, f = hard(S); while (S.q < W.length && k - S.from >= W[S.q][0]) { const kind = W[S.q++][1], hp = Math.round(GOBLINS[kind].hp * f); G.push([++S.ids, kind, hp, 0, 1, 0, 1, 0, 0, hp]); }
  for (let i = 0; i < G.length; i++) {
    const g = G[i], K = GOBLINS[g[1]]; if (g[8] <= k) g[3] += K.v / 10 * g[4] * (g[7] > k ? g[6] : 1) * (g[4] < 0 ? 1.15 : 1); const len = K.air ? L.fly : L.len;
    if (g[4] > 0 && g[3] >= len) { g[3] = len; g[4] = -1; g[5] = Math.min(K.take, S.pile); S.pile -= g[5]; if (g[5]) say?.('grab', g); } else if (g[4] < 0 && g[3] <= 0) { S.gone += g[5]; say?.('lost', g); g[2] = -1; g[5] = 0; } const q = where(L, g[1], g[3]); GX[i] = q[0]; GZ[i] = q[1];
  }
  const around = (x, z, r, air, fn) => { const m = r * r; for (let i = 0; i < G.length; i++) { const g = G[i]; if (g[2] <= 0 || (!air && GOBLINS[g[1]].air)) continue; const dx = GX[i] - x, dz = GZ[i] - z; if (dx * dx + dz * dz <= m) fn(g, i); } };
  if (S.sh.length) { const later = []; for (const s of S.sh) { if (s[0] > k) { later.push(s); continue; } let x = s[2], z = s[3]; if (s[6]) { const i = G.findIndex(g => g[0] === s[6]); if (i >= 0) { x = GX[i]; z = GZ[i]; if (!s[5]) hurt(S, G[i], i, s[4], s[7], say); } } if (s[5]) around(x, z, s[5], s[1] === 9, (g, i) => { if (s[1] === 9) slow(S, g, 0.65, 12); hurt(S, g, i, s[4], s[7], say); }); say?.('land', s, x, z); } S.sh = later; }
  if (G.length) for (let j = 0; j < S.tw.length; j++) {
    const t = S.tw[j]; if (!t || t.c > k) continue; const T = TOWERS[t.t], r = T.reach[t.l]; if (!r) continue; const [x, z] = L.spots[j]; let best = -1, far = -1;
    // first the ones that carry presents away, then whoever is furthest
    around(x, z, r, T.air, (g, i) => { const len = GOBLINS[g[1]].air ? L.fly : L.len, q = (g[4] > 0 ? g[3] : len * 2 - g[3]) / len; if (q > far) { far = q; best = i; } }); if (best < 0) continue; t.c = k + (t.b ? Math.round(T.every[t.l] * 0.78) : T.every[t.l]);
    if (T.id === 'cannon' || T.id === 'cane') { const s = [k + (T.id === 'cane' ? 9 : 3), t.t, GX[best], GZ[best], T.hit[t.l], T.blast ? T.blast[t.l] : 0, G[best][0], j]; S.sh.push(s); say?.('shot', j, s); } else { say?.('pulse', j); around(x, z, r, true, (g, i) => { if (T.slow) slow(S, g, T.slow[t.l], 14); if (T.stun?.[t.l] && g[1] !== 5) g[8] = Math.max(g[8], k + T.stun[t.l]); hurt(S, g, i, T.hit[t.l], j, say); }); }
  }
  let dead = false; for (const g of G) if (g[2] <= 0) dead = true; if (dead) S.gb = G.filter(g => g[2] > 0);
  if (S.gone >= PILE) { S.ph = 'lost'; say?.('end'); return; }
  if (S.q >= W.length && !S.gb.length && !S.sh.length) { for (let p = 0; p < S.out.length; p++) if (!S.out[p]) S.coins[p] += Math.floor((22 + S.w * 5) * PAY[S.out.length - 1] * 10); for (const t of S.tw) if (t && TOWERS[t.t].pay && !S.out[t.p]) S.coins[t.p] += TOWERS[t.t].pay[t.l] * 10; S.w++; if (S.w >= WAVES) { S.w = WAVES - 1; S.ph = 'won'; say?.('end'); return; } S.ph = 'build'; S.end = k + PAUSE; say?.('calm', S.w); }
}
// a number that is only the same if everything is the same
export function sum(S) { let h = S.pile * 7 + S.gone * 131 + S.w * 17 + S.sh.length * 5 + S.ids; for (const c of S.coins) h = (h * 31 + c) % 1000003; for (const g of S.gb) h = (h * 31 + Math.round(g[2] * 8) + Math.round(g[3] * 64) * 7) % 1000003; for (const t of S.tw) h = (h * 7 + (t ? t.t * 3 + t.l + 1 : 0)) % 1000003; return h; }
export const copy = (S) => JSON.parse(JSON.stringify(S));

// The game on a phone (and in the test players): runs along with the clock, and starts again from the last quiet moment when an event came too late
export class Mirror {
  constructor(say) { this.say = say; this.S = null; this.base = null; this.ev = []; this.sums = new Map(); this.late = 0; this.wrong = 0; }
  feed(v) {
    if (!this.S || v.cp.k !== this.base.k) { const had = this.sums.get(v.cp.k); this.base = v.cp; if (!this.S || had !== sum(v.cp)) { if (this.S) this.late++; this.again(v.ev); } }
    const old = new Set(this.ev.map(String)), fresh = v.ev.filter(e => !old.has(String(e))); this.ev = v.ev; if (fresh.some(e => e[0] <= this.S.k)) { this.late++; this.again(v.ev); }
    const had = this.sums.get(v.k); if (had !== undefined && had !== v.sum) { this.wrong++; this.again(v.ev); }
  }
  again(ev) { const to = this.S?.k || 0; this.S = copy(this.base); this.L = level(this.S.seed); this.ev = ev; this.sums.clear(); this.sums.set(this.S.k, sum(this.S)); this.run(to, null); }
  run(to, say) { while (this.S.k < to) { step(this.S, this.L, this.ev, say); this.sums.set(this.S.k, sum(this.S)); if (this.sums.size > 1500) this.sums.delete(this.sums.keys().next().value); } }
  to(k) { if (!this.S) return; const far = k - this.S.k > 40; if (far) { this.run(k - 5, null); } this.run(k, this.say); return far; }
}
