// Secret Santa draw: shuffle everyone into one big circle, each person gives to the next one.
// Nobody gets themselves, everyone gives once and receives once, and there are no 2-person swaps.
export function cryptoRandom() {
  const u = new Uint32Array(1); crypto.getRandomValues(u);
  return u[0] / 4294967296;
}

export function drawCircle(people, rand = cryptoRandom) {
  if (!Array.isArray(people) || people.length < 3) throw new Error('Need at least 3 people to draw names');
  if (new Set(people).size !== people.length) throw new Error('Everyone must be listed once');
  const a = people.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.map((santa, i) => ({ santa, giftee: a[(i + 1) % a.length] }));
}
