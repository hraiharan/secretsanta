// What lies on the four tables in the Game Hall (floor 1), in 3D: card piles, the picture cards, the race board and its snowmen.
// Everyone in the room sees the same thing here; nobody's own cards are ever shown.
import * as THREE from 'three';
import { SUIT, FACE, PICS, RANKS, RACE, drawBoard, rounded } from './games.js?v=26';

export function createTabletop({ tables, mat, canvasTex, chairOf }) {
  const tex = new Map();
  const cardTex = (key, draw) => { if (!tex.has(key)) tex.set(key, new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTex(128, 180, draw) })); return tex.get(key); };
  const round = (g, c) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 180); g.fillStyle = c; rounded(g, 8, 8, 112, 164, 14); g.textAlign = 'center'; g.textBaseline = 'middle'; };
  const back = cardTex('back', (g) => { round(g, '#b8323a'); g.fillStyle = '#fff'; g.font = '84px sans-serif'; g.fillText('❄', 64, 94); });
  const jingle = (c) => cardTex('j' + c, (g) => { round(g, SUIT[c[0]].c); g.fillStyle = '#fff'; g.font = '600 78px Fredoka, sans-serif'; g.fillText(FACE[c[1]] || c[1], 64, 96); });
  const pic = (i) => cardTex('m' + i, (g) => { round(g, '#fdf6e8'); g.font = '76px sans-serif'; g.fillText(PICS[i], 64, 98); });
  const play = (c) => cardTex('p' + c % 52, (g) => { round(g, '#ffffff'); g.fillStyle = [1, 2].includes(Math.floor(c / 13) % 4) ? '#c8323a' : '#23243a'; g.font = '600 62px Fredoka, sans-serif'; g.fillText(RANKS[c % 13], 64, 60); g.font = '64px sans-serif'; g.fillText('♠♥♦♣'[Math.floor(c / 13) % 4], 64, 126); });
  // a slab has two materials: the edge all round and the picture on top (two pictures for the graphics chip instead of six)
  const slab = (w, d) => { const g = new THREE.BoxGeometry(w, 1, d), i = Array.from(g.index.array); g.setIndex([...i.slice(0, 12), ...i.slice(18), ...i.slice(12, 18)]); g.clearGroups(); g.addGroup(0, 30, 0); g.addGroup(30, 6, 1); return g; };
  const edge = mat('#f4efe4', { roughness: 0.9 }), GEO = slab(0.2, 0.28), SMALL = slab(0.17, 0.24);
  // one card, or a pile of them: a thin box with the face on top
  function stack(geo, face, parent) { const m = new THREE.Mesh(geo, [edge, face]); m.castShadow = false; m.receiveShadow = true; m.visible = false; parent.add(m); return m; }
  const thick = (m, n) => { const h = 0.006 + n * 0.0022; m.scale.y = h; m.position.y = 0.787 + h / 2; m.visible = n > 0; };
  const T = {};
  for (const t of tables) {
    const g = new THREE.Group(); t.group.add(g); const o = T[t.id] = { t, g, pub: null };
    const top = mat('#ffffff', { roughness: 0.7 }); top.map = null;
    if (t.id === 'race') {
      const cv = drawBoard(document.createElement('canvas'), 1024), bt = new THREE.CanvasTexture(cv); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8; top.map = bt;
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.02, 1.36), [edge, edge, top, edge, edge, edge]); b.position.y = 0.795; b.receiveShadow = true; g.add(b);
      const snow = mat('#ffffff', { roughness: 0.8 }), body = new THREE.SphereGeometry(0.036, 12, 9), head = new THREE.SphereGeometry(0.026, 12, 9), hat = new THREE.ConeGeometry(0.028, 0.05, 12), scarf = new THREE.CylinderGeometry(0.03, 0.034, 0.014, 12);
      o.men = RACE.colors.map((c, side) => { const cm = mat(c, { roughness: 0.6 }); return [0, 1, 2, 3].map(i => {
        const p = new THREE.Group(); const add = (geo, m, y) => { const q = new THREE.Mesh(geo, m); q.position.y = y; q.castShadow = true; p.add(q); };
        add(body, snow, 0.032); add(scarf, cm, 0.066); add(head, snow, 0.09); add(hat, cm, 0.132); g.add(p); p.position.set(0, 0.805, 0); p.userData.to = new THREE.Vector3(); return p; }); });
      o.die = new THREE.Group(); g.add(o.die);                              // a die that tumbles when somebody rolls
      const faces = [3, 4, 1, 6, 2, 5].map(n => new THREE.MeshStandardMaterial({ roughness: 0.4, map: canvasTex(64, 64, (c) => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#c8323a'; const P = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n]; for (const k of P) { c.beginPath(); c.arc(14 + (k % 3) * 18, 14 + ((k / 3) | 0) * 18, 6.5, 0, 7); c.fill(); } }) }));
      const dm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), faces); dm.castShadow = true; o.die.add(dm); o.dm = dm; o.die.position.set(0, 0.86, 0); o.die.visible = false;
    } else if (t.id === 'memory') {
      o.cells = Array.from({ length: 36 }, (_, i) => { const m = stack(SMALL, back, g); m.position.x = (i % 6 - 2.5) * 0.235; m.position.z = (((i / 6) | 0) - 2.5) * 0.262; thick(m, 1); m.scale.x = 0.95; m.scale.z = 0.82; return m; });
    } else {
      o.draw = stack(GEO, back, g); o.draw.position.x = -0.16; o.topCard = stack(GEO, back, g); o.topCard.position.x = 0.16; o.topCard.rotation.y = 0.12;
      o.hands = Array.from({ length: 10 }, () => stack(SMALL, back, g));
      o.shown = Array.from({ length: 4 }, (_, i) => { const m = stack(SMALL, back, g); m.position.x = (i - 1.5) * 0.19; m.position.z = 0.33; return m; });
      thick(o.draw, 30);
    }
  }
  const put = (m, face) => { if (m.material[1] !== face) m.material = [edge, face]; };
  function show(id, pub) {
    const o = T[id], G = pub.g, on = pub.phase !== 'waiting' && !!G; if (!o) return; const before = o.pub; o.pub = pub;
    if (id === 'race') {
      o.men.forEach((l, side) => { const q = on ? G.side.indexOf(side) : -1, gone = q >= 0 && G.out[q], used = {};
        l.forEach((p, i) => { p.visible = !on || (q >= 0 && !gone); const at = q >= 0 ? G.men[q][i] : -1, [r, c] = RACE.cell(side, at, i), k = r + ',' + c, n = used[k] = (used[k] || 0) + 1; p.userData.to.set((c - 7) * 1.36 / 15 + (n - 1) * 0.022, 0.805, (r - 7) * 1.36 / 15 - (n - 1) * 0.022); }); });
      if (on && G.die) { o.die.visible = true; if (!before?.g || before.g.n !== G.n) { if (G.log.some(e => e.k === 'roll' && e.n > (before?.g?.n || 0))) o.roll = 0.7; o.face = G.die; } }
      return;
    }
    if (id === 'memory') { o.cells.forEach((m, i) => { const c = on ? G.cards[i] : null; m.visible = !(on && G.owner[i] >= 0); put(m, c === null ? back : pic(c)); }); return; }
    if (id === 'cards') { thick(o.draw, on ? Math.min(60, G.left) : 30); thick(o.topCard, on ? 2 : 0); if (on) put(o.topCard, jingle(G.top)); }
    else { thick(o.draw, on ? 0 : 30); thick(o.topCard, on ? Math.min(104, G.pile) : 0); o.topCard.position.x = 0; }
    o.shown.forEach((m, i) => { const c = on && id === 'bluff' && G.shown ? G.shown.cards[i] : undefined; thick(m, c === undefined ? 0 : 1); if (c !== undefined) put(m, play(c)); });
    hands(o);
  }
  function hands(o) {                                        // each player's pile lies in front of the chair they sit on
    const pub = o.pub, on = pub && pub.phase === 'playing';
    o.hands.forEach((m, i) => {
      const slot = on ? pub.players[i] : undefined, k = slot === undefined || slot === null || pub.g.out[i] ? -1 : chairOf(slot, o.t), n = k < 0 ? 0 : pub.g.counts[i];
      thick(m, n); if (n) { const [x, z] = o.t.seats[k].seat, dx = x - o.t.c[0], dz = z - o.t.c[1], l = Math.hypot(dx, dz); m.position.x = dx / l * 0.76; m.position.z = dz / l * 0.76; m.rotation.y = Math.atan2(dx, dz); }
    });
  }
  const UPFACE = { 1: [0, 0], 6: [Math.PI, 0], 2: [-Math.PI / 2, 0], 5: [Math.PI / 2, 0], 3: [0, Math.PI / 2], 4: [0, -Math.PI / 2] };   // turn the die so this number is on top
  let acc = 0;
  function update(dt) {
    const o = T.race, k = Math.min(1, dt * 7);
    for (const l of o.men) for (const p of l) { const to = p.userData.to, d = Math.hypot(to.x - p.position.x, to.z - p.position.z); p.position.lerp(to, k); p.position.y = 0.805 + Math.min(0.12, d * 0.5); }
    if (o.die.visible) {
      if (o.roll > 0) { o.roll -= dt; o.dm.rotation.x += dt * 17; o.dm.rotation.z += dt * 13; o.die.position.y = 0.86 + Math.abs(Math.sin(o.roll * 9)) * 0.16; }
      else { const [x, z] = UPFACE[o.face] || [0, 0]; o.dm.rotation.set(x, 0, z); o.die.position.y = 0.86; }
    }
    if ((acc += dt) > 0.7) { acc = 0; for (const id of ['cards', 'bluff']) if (T[id].pub) hands(T[id]); }                    // somebody may have just reached their chair
  }
  for (const id of Object.keys(T)) show(id, { phase: 'waiting', players: [], g: null });
  return { show, update };
}
