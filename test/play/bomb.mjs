import * as B from '../../src/games/bomb.js';
import { fits, SYMBOLS } from '../../public/shared/bomb.js';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// The person at the bomb: only uses the present and what the others have sent. The others: only their pages and what they were told. Nobody talks.
export function move(v, r) {
  const n = v.kinds.length, open = v.kinds.map((_, m) => m).filter(m => !v.done[m]);
  if (v.bomb) {
    const b = v.bomb, L = (m) => b.mods[m]; for (const f of ['tag', 'ribbon', 'bells']) if (v.told[f] === undefined) return { k: 'tell', f };
    for (const m of open) if (v.kinds[m] === 'button' && L(m).lamp === undefined) return { k: 'hold', m }; for (const m of open) if (!v.looks[m] || (v.kinds[m] === 'button' && v.looks[m].lamp === undefined)) return { k: 'tell', f: 'look', m };
    for (const m of open) {
      const t = v.tips.filter(x => x.m === m), d = t.find(x => x.key === -1)?.d, k = v.kinds[m], look = L(m), i = v.steps[m];
      if (k === 'lights') { const back = v.level === 'easy' ? 'same' : d?.[0]; if (!back) continue; const c = back === 'back' ? look.seq.at(-1 - i) : look.seq[i], to = t.find(x => x.key === c)?.d[2]; if (to !== undefined) return { k: 'light', m, i: to }; continue; }
      if (!d) continue; if (k === 'wires') return { k: 'cut', m, i: d[1] === 'at' ? d[2] : d[1] === 'first' ? look.w.indexOf(d[2]) : look.w.lastIndexOf(d[2]) }; if (k === 'button') return { k: 'let', m, i: d[1] }; if (k === 'dial') return { k: 'dial', m, i: d[1] };
      return { k: 'key', m, i: look.keys.indexOf(d[1].filter(x => look.keys.includes(x))[i]) };
    } return null;
  }
  for (const m of open) {
    const mine = (v.pages || []).filter(p => p.m === m).sort((a, b) => a.h - b.h), other = v.parts.find(p => p.m === m && p.h === 0)?.p !== v.me, sent = (d) => v.tips.some(t => t.m === m && same(t.d, d)); let sure = false;
    for (const p of mine) {
      for (const [i, l] of p.lines.entries()) if (l.d[0] === 'map' && !sent(l.d)) return { k: 'tip', m, h: p.h, i };
      const rules = p.lines.map((l, i) => [l, i]).filter(([l]) => l.d[0] !== 'map'); if (!rules.length || sure || (p.h === 1 && other && !v.none.some(o => o.m === m))) continue;
      const is = rules.map(([l]) => fits(l, v.told, v.looks[m])), at = is.findIndex(x => x !== false); if (at >= 0) { sure = true; if (is[at] && !sent(rules[at][0].d)) return { k: 'tip', m, h: p.h, i: rules[at][1] }; } else if (!mine.some(q => q.h === 1) && !v.none.some(o => o.m === m)) return { k: 'none', m, h: 0 };
    }
  } return null;
}
const bots = { minutes: 6, bot(v, r) {
  if (v.phase === 'ready' || v.phase === 'turn') return !v.ready[v.me] && r() < 0.05 ? { k: 'ready' } : null; if (v.phase !== 'play' || r() > 0.05) return null; const a = move(v, r); if (!a) return r() < 0.1 && !v.bomb ? { k: 'ask', f: 'tag' } : null;
  if (['cut', 'light', 'dial', 'let'].includes(a.k) && r() < 0.06) a.i = a.k === 'cut' ? 0 : 1 + Math.floor(r() * 3); return a; },
secret: (pub, s) => !/"(bomb|pages|facts|goal|mods|lines|map|seen)":/.test(pub) && (s.told.tag !== undefined || !/"(tag|ribbon)":\d/.test(pub)) };
export default bots;
// a second reading of the manual, written on its own: it only gets the present as it looks and the lines, and lists EVERY line that would be right
const TRUE = { even: b => b.tag % 2 === 0, odd: b => b.tag % 2 === 1, over: b => b.tag > 50, under: b => b.tag <= 50, ribbon: (b, x, a) => b.ribbon === a, bells: (b, x, a) => b.bells === a, has: (b, x, a, n) => x.w.reduce((k, c) => k + (c === a), 0) === n, two: (b, x, a) => x.w.indexOf(a) !== x.w.lastIndexOf(a), last: (b, x, a) => x.w[x.w.length - 1] === a, first: (b, x, a) => x.w[0] === a, color: (b, x, a) => x.color === a, word: (b, x, a) => x.word === a, lamp: (b, x, a) => x.lamp === a, sees: (b, x, a) => x.keys.some(k => k === a), lit: (b, x, a) => x.lit === a, plate: (b, x, a) => x.plate === a };
function solve(b, kind, x, lines) {
  const yes = (l) => { const t = l.c.map(([k, p, q]) => TRUE[k](b, x, p, q)); return !t.length || (t.length === 1 ? t[0] : l.u ? t[0] && !t[1] : t[0] && t[1]); }, d = lines.filter(l => l.d[0] !== 'map').find(yes)?.d;
  if (kind === 'lights') { const to = {}; for (const l of lines) if (l.d[0] === 'map') to[l.d[1]] = l.d[2]; const q = x.seq.map(c => to[c]); return d?.[0] === 'back' ? q.reverse() : q; }
  if (kind === 'keys') return d[1].filter(k => x.keys.includes(k)).map(k => x.keys.indexOf(k)); if (kind !== 'wires') return [d[1]]; if (d[1] === 'at') return [d[2]]; const at = x.w.map((c, i) => (c === d[2] ? i : -1)).filter(i => i >= 0); return [d[1] === 'first' ? at[0] : at[at.length - 1]];
}
const VERB = { wires: 'cut', button: 'let', keys: 'key', lights: 'light', dial: 'dial' }, ALL = { wires: x => x.w.map((_, i) => i), button: () => [1, 2, 3, 4, 5], keys: () => [0, 1, 2, 3], lights: () => [0, 1, 2, 3], dial: () => [1, 2, 3, 4, 5, 6] };
export function checks({ ok, dice }) {
  const T0 = 1e6, copy = (s) => JSON.parse(JSON.stringify(s)); let bombs = 0, steps = 0, tries = 0; const lineAt = {};
  for (const level of ['easy', 'medium', 'hard']) for (const n of [2, 3, 4]) for (let seed = 1; seed <= 200; seed++) {
    const r = dice(seed * 31 + n * 7 + level.length * 1009), s = B.create(n, r, T0, { level }); s.away = Array(n).fill(false); let now = T0; B.tick(s, r, now = s.until); let fine = true, secret = true; bombs++;
    for (let guard = 0; s.phase !== 'end' && guard < 60; guard++) {
      if (s.phase === 'turn') B.tick(s, r, now = s.until); const views = Array.from({ length: n }, (_, p) => B.view(s, p)), v = views[s.bomber]; secret &&= views.every((x, p) => (p === s.bomber) === !!x.bomb && (p === s.bomber) !== !!x.pages) && !JSON.stringify(v).includes('"lines"') && views.every(x => !JSON.stringify(x).includes('"goal"')) && views.every((x, p) => p === s.bomber || x.pages.length > 0 || n > 2);
      const m = v.done.indexOf(false), kind = v.kinds[m]; if (kind === 'button') B.act(s, s.bomber, { k: 'hold', m }, r, now); const b = B.view(s, s.bomber).bomb, x = b.mods[m], pages = views.flatMap(q => q.pages || []).filter(q => q.m === m).sort((a, c) => a.h - c.h), lines = pages.flatMap(q => q.lines), goal = solve(b, kind, x, lines); fine &&= pages.length === 2;
      const first = lines.findIndex(l => l.d[0] !== 'map' && fits(l, b, x)); if (kind === 'wires') lineAt[level + first] = (lineAt[level + first] || 0) + 1;
      for (const [k, g] of goal.entries()) { steps++; for (const i of ALL[kind](x)) { if (kind === 'keys' && goal.slice(0, k).includes(i)) continue; const c = copy(s), e = B.act(c, s.bomber, { k: VERB[kind], m, i }, r, now); tries++; fine &&= !e && (i === g ? c.miss === s.miss : c.miss === s.miss + 1); } B.act(s, s.bomber, { k: VERB[kind], m, i: g }, r, now); } fine &&= s.phase !== 'play' || s.mods[s.side][m].done;
    }
    ok(fine && s.won, `bomb: ${level}, ${n} people, seed ${seed}: one right move at every step, and it is on the pages`); ok(secret, `bomb: ${level}, ${n} people, seed ${seed}: nobody has both the present and the pages`);
  }
  for (const l of ['easy', 'medium', 'hard']) { const c = Object.entries(lineAt).filter(([k]) => k.startsWith(l)).map(x => x[1]), sum = c.reduce((a, b) => a + b, 0); ok(c.length === B.LEVELS[l].lines && Math.min(...c) > sum / c.length * 0.6, `bomb: ${l}, every line is right about equally often`); }
  // without a word: the bots only use the buttons, and never make a mistake
  for (const level of ['easy', 'medium', 'hard']) for (const n of [2, 3, 4]) for (let seed = 1; seed < 60; seed++) { const r = dice(seed + n * 100), s = B.create(n, r, T0, { level }); s.away = Array(n).fill(false); B.tick(s, r, s.until); let turns = 0; for (let k = 0; k < 400 && s.phase !== 'end'; k++) { if (s.phase === 'turn') B.tick(s, r, s.until); for (let p = 0; p < n; p++) { const a = move(B.view(s, p), r); if (a) { turns++; const e = B.act(s, p, a, r, s.boom - 1e5); if (e) throw new Error(`${JSON.stringify(a)}: ${e}`); } if (s.phase !== 'play') break; } } ok(s.won && !s.miss, `bomb: ${level}, ${n} people: solved with quick messages only (${turns} taps)`); }
  const start = (n, seed, level = 'medium') => { const r = dice(seed), s = B.create(n, r, T0, { level }); s.away = Array(n).fill(false); B.tick(s, r, s.until); return [s, r]; }, whole = (s) => s.parts.length === s.mods[s.side].length * 2 && s.parts.every(x => x.p !== s.bomber && !s.out[x.p]);
  for (let seed = 1; seed < 40; seed++) { let [s, r] = start(4, seed); const b = s.bomber; B.quit(s, b, r, s.boom - 9e4); ok(s.bomber !== b && whole(s) && !!B.view(s, s.bomber).bomb, 'bomb: the person at the bomb leaves, somebody else takes over, and all pages are with the others'); B.quit(s, s.parts[0].p, r, s.boom - 8e4); ok(whole(s), 'bomb: a reader leaves, their pages go on'); B.quit(s, s.bomber, r, s.boom - 7e4); ok(s.over && !s.over.length, 'bomb: one person alone cannot go on'); }
  let [s, r] = start(3, 5), b = s.bomber, t = s.boom - 2e5; s.away[b] = true; B.nudge(s, r, t); ok(s.until === t + 12000 && s.boom > s.until, 'bomb: a lost connection gets twelve seconds'); B.tick(s, r, s.until); ok(s.bomber !== b && whole(s) && s.until === s.boom, 'bomb: then somebody else takes the present'); s.away[b] = false; s.lost[b] = t; B.nudge(s, r, t + 2e4); ok(whole(s) && s.parts.some(x => x.p === b), 'bomb: they come back and get a page');
  [s, r] = start(2, 9); for (let k = 9; !s.mods[0].some(x => x.kind === 'button'); k++) [s, r] = start(2, k); const m = s.mods[0].findIndex(x => x.kind === 'button'), g = s.mods[0][m].goal[0], P = s.bomber, let_ = (i, w) => { const c = copy(s), e = B.act(c, P, { k: 'let', m, i, w }, r, s.boom - 1e5); return [e, c.miss, c.mods[0][m].done]; };
  ok(let_(g)[0] && B.view(s, P).bomb.mods[m].lamp === undefined, 'bomb: the light is only there while you hold'); B.act(s, P, { k: 'hold', m }, r, s.boom - 1e5); ok(let_(g)[2] && let_((g + 1) % 6, g)[2] && let_(0)[1] === 0 && !let_(0)[2] && let_(g % 5 + 1)[1] === 1 && let_((g + 3) % 6, g)[0], 'bomb: the number your phone showed counts, a hair too late is fine, the snowflake is safe');
  ok(B.act(s, 1 - P, { k: 'tell', f: 'tag' }, r, s.boom - 1e5) && B.act(s, P, { k: 'tip', m, h: 0, i: 0 }, r, s.boom - 1e5) && B.act(s, 1 - P, { k: 'let', m, i: g }, r, s.boom - 1e5), 'bomb: everybody can only do and send what is theirs');
  s.miss = 2; B.act(s, P, { k: 'let', m, i: g % 5 + 1 }, r, s.boom - 1e5); ok(s.phase === 'end' && s.won === false, 'bomb: three mistakes'); B.tick(s, r, s.until); ok(s.over && !s.over.length, 'bomb: glitter, nobody wins'); console.log(`bomb: ${bombs} random presents, ${steps} steps, ${tries} moves tried`);
}
