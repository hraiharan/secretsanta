// node test/draw.test.mjs — checks the Secret Santa draw thousands of times.
import { drawCircle } from '../src/draw.js';
import assert from 'node:assert/strict';

let runs = 0;
const seenFirstGiftee = new Map();
for (let n = 3; n <= 10; n++) {
  const people = Array.from({ length: n }, (_, i) => 'p' + i);
  for (let k = 0; k < 1250; k++) {
    const pairs = drawCircle(people);
    assert.equal(pairs.length, n);
    assert.ok(pairs.every(p => p.santa !== p.giftee), 'nobody draws themselves');
    assert.deepEqual(new Set(pairs.map(p => p.santa)), new Set(people), 'everyone gives once');
    assert.deepEqual(new Set(pairs.map(p => p.giftee)), new Set(people), 'everyone receives once');
    const giver = Object.fromEntries(pairs.map(p => [p.santa, p.giftee]));
    for (const p of pairs) if (n > 2) assert.notEqual(giver[p.giftee], p.santa, 'no 2-person swaps');
    // one single circle: following giftees from p0 visits everyone
    let cur = 'p0', seen = 0; do { cur = giver[cur]; seen++; } while (cur !== 'p0' && seen <= n);
    assert.equal(seen, n, 'one big circle');
    if (n === 10) { const g = giver.p0; seenFirstGiftee.set(g, (seenFirstGiftee.get(g) || 0) + 1); }
    runs++;
  }
}
assert.throws(() => drawCircle(['a', 'b']), /at least 3/);
assert.throws(() => drawCircle([]), /at least 3/);
assert.throws(() => drawCircle(['a', 'a', 'b']), /once/);
// with 10 people p0 should get each of the other 9 about equally often (1250 runs → ~139 each)
assert.equal(seenFirstGiftee.size, 9);
for (const [, c] of seenFirstGiftee) assert.ok(c > 80 && c < 210, 'giftees look random, got ' + c);
console.log(`draw: ${runs} random draws OK (3–10 people), fewer than 3 refused, giftees spread evenly`);
