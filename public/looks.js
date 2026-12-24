// How the house looks when it is a games house: the Christmas things go away and the games things come out, in the same places,
// so everybody walks the same way as before. Nothing is built again when the host changes something: things are only shown,
// hidden and painted, and what a games house needs is made the first time it is needed.
export function createLooks(h) {
  const { THREE, V, scene, mat, box, rbox, cyl, sph, rod, canvasTex, MAT, RT, GFH, C, S } = h;
  let built = null, play = false, green = false, garden = null, loading = null;
  let k = 0, thaw = null, melting = false, turnNo = 0, flakes = 1;           // k: 0 = snow, 1 = green, in between it is melting (or snowing again)

  // ───────── the things of a games house ─────────
  const plus = (list) => list.map(c => new THREE.Color(c)), WARM = plus(['#ffd9a0', '#ffe9c8', '#ffcf8a', '#fff1dc']);
  function build() {
    const root = new THREE.Group(), wood = mat('#7a4a2b', { roughness: 0.7 }), dark = mat('#5b3520', { roughness: 0.75 }), gold = mat('#e9b23c', { roughness: 0.28, metalness: 0.65 }); scene.add(root);
    const glowing = (tex) => { const m = mat('#ffffff', { map: tex, roughness: 0.85, emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: 0.32 }); m.userData.keep = true; return m; };      // glows a little, so you can read it at night

    // the games board, where the tree stands in a Secret Santa house
    const boardG = new THREE.Group(); boardG.position.copy(RT); boardG.rotation.y = Math.PI / 4; root.add(boardG); const boardTex = canvasTex(1024, 768);
    for (const x of [-0.98, 0.98]) { cyl(0.05, 0.06, 2.35, wood, x, 1.17, 0, boardG, 12); cyl(0.13, 0.15, 0.06, dark, x, 0.03, 0, boardG, 16); sph(0.085, gold, x, 2.41, 0, boardG, 16); }
    rbox(1.98, 1.54, 0.08, 0.03, wood, 0, 1.5, 0, boardG); const face = new THREE.Mesh(new THREE.PlaneGeometry(1.82, 1.365), glowing(boardTex)); face.position.set(0, 1.5, 0.045); boardG.add(face);
    const bulbs = []; const bulb = (x, y) => { const m = new THREE.MeshBasicMaterial({ color: '#ffe2a8', toneMapped: false }); m.userData.keep = true; const b = sph(0.032, m, x, y, 0.05, boardG, 10); b.castShadow = false; bulbs.push(b); };
    for (let i = 0; i <= 10; i++) { const x = -0.95 + i * 0.19; bulb(x, 2.24); if (i % 2 === 0) bulb(x, 0.76); } for (let i = 1; i < 7; i++) for (const x of [-0.95, 0.95]) bulb(x, 0.76 + i * 0.211);
    // two big dice and three pawns at its foot
    const pip = mat('#fffaf0', { roughness: 0.4 }), PIPS = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]] };
    const die = (x, z, s, ry, col) => {
      const g = new THREE.Group(); g.position.set(x, s / 2, z); g.rotation.y = ry; boardG.add(g); rbox(s, s, s, s * 0.14, mat(col, { roughness: 0.35 }), 0, 0, 0, g); const geo = new THREE.CircleGeometry(s * 0.085, 14);
      for (const [n, rx, rry] of [[5, -Math.PI / 2, 0], [3, 0, 0], [6, 0, Math.PI / 2], [2, 0, -Math.PI / 2]]) { const f = new THREE.Group(); f.rotation.set(rx, rry, 0); g.add(f); for (const [a, b] of PIPS[n]) { const p = new THREE.Mesh(geo, pip); p.position.set(a * s * 0.25, b * s * 0.25, s / 2 + 0.002); p.castShadow = false; f.add(p); } }
    };
    die(-0.42, 0.52, 0.34, 0.35, '#d3473f'); die(0.02, 0.66, 0.26, -0.5, '#2f7f9e');
    const pawn = (x, z, s, col) => { const m = mat(col, { roughness: 0.35 }), pts = [[0.16, 0], [0.17, 0.04], [0.12, 0.09], [0.07, 0.2], [0.055, 0.31], [0.1, 0.33], [0.001, 0.35]].map(([r, y]) => new THREE.Vector2(r * s, y * s)); const b = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), m); b.position.set(x, 0, z); b.castShadow = b.receiveShadow = true; boardG.add(b); sph(0.1 * s, m, x, 0.42 * s, z, boardG, 18); };
    pawn(0.46, 0.5, 1.1, '#f2b544'); pawn(0.72, 0.62, 0.92, '#3d9a63'); pawn(0.68, 0.32, 0.92, '#7a57b8');
    h.tag(boardG, 'tree');

    // the trophy shelf, on the cupboard under the television
    const cupsG = new THREE.Group(); root.add(cupsG); const cups = [], plateTex = canvasTex(1024, 96);
    const ghost = mat('#cfc8bd', { roughness: 0.8 }); const bowl = new THREE.LatheGeometry([[0.001, 0], [0.03, 0.004], [0.068, 0.05], [0.084, 0.13], [0.09, 0.135], [0.078, 0.14], [0.06, 0.06], [0.001, 0.03]].map(([r, y]) => new THREE.Vector2(r, y)), 26);
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group(); g.position.set(-4.4 + i * 0.55, GFH + 0.55, -6.93); cupsG.add(g); const s = i ? 1 : 1.22; g.scale.setScalar(s);
      const base = rbox(0.15, 0.07, 0.15, 0.015, dark, 0, 0.035, 0, g), parts = [cyl(0.018, 0.04, 0.08, gold, 0, 0.11, 0, g, 16), new THREE.Mesh(bowl, gold)]; parts[1].position.y = 0.145; parts[1].castShadow = true; g.add(parts[1]);
      for (const x of [-1, 1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.009, 8, 18), gold); t.position.set(x * 0.093, 0.225, 0); g.add(t); parts.push(t); } cups.push({ g, base, parts });
    }
    const plates = new THREE.Mesh(new THREE.PlaneGeometry(2.86, 0.268), mat('#ffffff', { map: plateTex, roughness: 0.6 })); plates.position.set(-3.3, GFH + 0.3, -6.742); cupsG.add(plates); h.tag(cupsG, 'stockings');

    // a signpost by the gate, where Santa's mailbox is
    const signG = new THREE.Group(); signG.position.copy(h.MAILBOX); signG.rotation.y = Math.PI / 4; root.add(signG); cyl(0.05, 0.06, 1.95, wood, 0, 0.975, 0, signG, 12); sph(0.075, gold, 0, 1.98, 0, signG, 14);
    const arrow = new THREE.Shape(); arrow.moveTo(-0.5, 0); arrow.lineTo(-0.36, 0.13); arrow.lineTo(0.34, 0.13); arrow.lineTo(0.34, -0.13); arrow.lineTo(-0.36, -0.13); arrow.closePath();
    const arrowGeo = new THREE.ExtrudeGeometry(arrow, { depth: 0.035, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
    [['The games', '#c43a3a', '#fff6e0', 1.68, 0.03], ['Fountain', '#2f7f9e', '#ffffff', 1.36, -0.04], ['Campfire', '#f2b544', '#3b2a08', 1.05, 0.05]].forEach(([text, col, ink, y, tilt]) => {
      const p = new THREE.Group(); p.position.set(-0.04, y, 0.05); p.rotation.z = tilt; signG.add(p); const b = new THREE.Mesh(arrowGeo, mat(col, { roughness: 0.6 })); b.castShadow = true; p.add(b);
      const t = canvasTex(384, 128, (g, w, ht) => { g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 74px Fredoka, sans-serif'; g.fillText(text, w / 2, ht / 2 + 4, w - 10); }), l = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.233), mat('#ffffff', { map: t, transparent: true, roughness: 0.7 })); l.position.set(-0.02, 0, 0.046); l.castShadow = false; p.add(l);
    }); h.tag(signG, 'mailbox');
    return { root, boardTex, cups, gold, ghost, plateTex, bulbs };
  }

  // ───────── painting the boards (only when something on them has changed) ─────────
  const keys = {}, fresh = (k, v) => { const s = JSON.stringify(v); if (keys[k] === s) return false; keys[k] = s; return true; };
  const fit = (g, txt, w) => { txt = String(txt); if (g.measureText(txt).width <= w) return txt; while (txt && g.measureText(txt + '…').width > w) txt = txt.slice(0, -1); return txt.trimEnd() + '…'; };
  const paper = (g, W, H, seed) => { g.fillStyle = '#24443a'; g.fillRect(0, 0, W, H); let s = seed; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.045})`; g.fillRect(r() * W, r() * H, 3 + r() * 26, 1 + r() * 3); } };
  const F = (px, w = 600) => `${w} ${px}px Fredoka, sans-serif`, EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  const gameOf = (id) => ({ ...C.games[id], floor: C.floors.find(f => f.games.includes(id)) });
  function row(g, x, y, w, id, small, state) {                // one game on the board: its sign, its name, and a line below
    const G = gameOf(id); g.globalAlpha = state === 'past' ? 0.5 : 1; g.fillStyle = state === 'now' ? '#ffe49a' : 'rgba(255,255,255,.1)'; round(g, x, y, w, 106, 22); g.fillStyle = G.floor.color; round(g, x + 11, y + 11, 84, 84, 18);
    g.textAlign = 'center'; g.font = `52px ${EMOJI}`; g.fillStyle = '#fff'; g.fillText(G.icon, x + 53, y + 57); g.textAlign = 'left'; g.fillStyle = state === 'now' ? '#23243a' : '#fff6e0'; g.font = F(43); g.fillText(fit(g, G.tag || G.name, w - 124), x + 110, y + 37);
    g.font = F(33, 500); g.fillStyle = state === 'now' ? '#6b4a08' : '#cfe4d8'; g.fillText(fit(g, small, w - 124), x + 110, y + 79); g.globalAlpha = 1;
  }
  const round = (g, x, y, w, ht, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, ht, r); else g.rect(x, y, w, ht); g.fill(); };
  function people(g, x, y, w, list) { list.forEach((p, i) => { const yy = y + i * 78; g.fillStyle = i ? 'rgba(255,255,255,.1)' : 'rgba(255,214,110,.28)'; round(g, x, yy, w, 70, 18); g.textAlign = 'center'; g.fillStyle = '#ffd36a'; g.font = F(38); g.fillText(String(p.place), x + 32, yy + 37); g.fillStyle = p.color; g.beginPath(); g.arc(x + 74, yy + 35, 16, 0, 7); g.fill(); g.textAlign = 'left'; g.fillStyle = '#fff6e0'; g.font = F(41, 500); g.fillText(fit(g, p.name, w - 190), x + 104, yy + 37); g.textAlign = 'right'; g.font = F(42); g.fillText(String(p.n), x + w - 20, yy + 37); }); }
  function drawBoard() {
    const n = h.night(), air = h.onAir(), wins = (S.wins?.list || []).slice(0, 6), who = (slot, name, count, place) => ({ name: h.nameOf(slot) || name, color: h.colorOf(slot), n: count, place });
    const on = n?.state === 'on', list = on ? n.table.slice(0, 7).map(p => who(p.slot, '', p.pts, p.place)) : wins.map((w) => who(w.slot, w.name, w.wins, 1 + wins.filter(q => q.wins > w.wins).length));
    if (!fresh('board', [on, on && n.games, on && n.at, on ? 0 : air.map(a => [a.id, a.live, a.who]), list])) return;
    const { g } = built.boardTex.userData, W = 1024, H = 768; paper(g, W, H, 11); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#ffd36a'; g.font = '700 104px Caveat, cursive'; g.fillText(on ? 'Game night' : 'Games board', W / 2, 74);
    g.fillStyle = '#cfe4d8'; g.font = F(40, 500); g.textAlign = 'left'; g.fillText(on ? `Game ${n.at + 1} of ${n.games.length}` : 'Playing now', 44, 158); g.fillText(on ? 'Points' : 'Most wins', 590, 158);
    if (on) { const from = Math.max(0, Math.min(n.at - 1, n.games.length - 5)); n.games.slice(from, from + 5).forEach((id, i) => { const k = from + i, G = gameOf(id); row(g, 36, 192 + i * 113, 520, id, k < n.at ? 'played' : `floor ${G.floor.n} · ${G.floor.name}`, k < n.at ? 'past' : k === n.at ? 'now' : ''); }); }
    else if (air.length) air.slice(0, 5).forEach((a, i) => row(g, 36, 192 + i * 113, 520, a.id, `${a.live ? '' : 'waiting: '}${a.who.map(h.nameOf).join(', ')}`, a.live ? 'now' : ''));
    else { g.fillStyle = 'rgba(255,255,255,.08)'; round(g, 36, 192, 520, 540, 28); g.textAlign = 'center'; g.fillStyle = '#fff6e0'; g.font = `120px ${EMOJI}`; g.fillText('🎲', 296, 330); g.font = '700 84px Caveat, cursive'; g.fillText('Nobody yet.', 296, 480); g.font = '700 70px Caveat, cursive'; g.fillText('Take the lift and start!', 296, 580, 480); }
    if (list.length) people(g, 582, 192, 406, list); else { g.textAlign = 'center'; g.fillStyle = '#cfe4d8'; g.font = '700 66px Caveat, cursive'; g.fillText(on ? 'A win gives 3 points,' : 'Win a game and', 785, 420, 400); g.fillText(on ? 'playing gives 1' : 'your name is up here', 785, 494, 400); }
    built.boardTex.needsUpdate = true;
  }
  function drawCups() {
    const list = h.champs().slice(0, 5).map(c => h.champNames(c.who)); if (!fresh('cups', list)) return; const { g } = built.plateTex.userData, W = 1024, H = 96;
    g.fillStyle = '#5b3520'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; g.textAlign = 'center';
    built.cups.forEach((c, i) => { const has = !!list[i]; c.g.visible = has || !i && !list.length; for (const p of c.parts) p.material = has ? built.gold : built.ghost; });
    const x = (i) => (-4.4 + i * 0.55 + 3.3 + 1.43) / 2.86 * W, tag = (i, txt, w) => { g.fillStyle = '#e9c46a'; round(g, x(i) - w / 2, 18, w, 60, 10); g.fillStyle = '#3b2208'; let px = 34; g.font = F(px); while (g.measureText(txt).width > w - 16 && px > 20) g.font = F(--px); g.fillText(fit(g, txt, w - 12), x(i), 50); };
    if (list.length) list.forEach((n, i) => tag(i, n, 180)); else { g.fillStyle = '#e9c46a'; g.font = '700 58px Caveat, cursive'; g.fillText('Who will be the first champion?', W / 2 + 40, 50); }
    built.plateTex.needsUpdate = true;
  }
  function drawChampions() {                                  // on the big poster board in the garden
    const by = S.wins?.by || {}, all = C.floors.flatMap(f => f.games), list = [...all.filter(id => by[id]), ...all.filter(id => !by[id])].slice(0, 10).map(id => [id, by[id]?.name || '', by[id]?.wins || 0]);
    if (!fresh('champs', list)) return; const { g } = h.pinTex.userData, W = 1024, H = 760; paper(g, W, H, 23); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#ffd36a'; g.font = '700 98px Caveat, cursive'; g.fillText('The champions', W / 2, 70);
    list.forEach(([id, name, wins], i) => row(g, 32 + (i % 2) * 486, 138 + (i >> 1) * 120, 474, id, name ? `${name} · ${wins} ${wins === 1 ? 'win' : 'wins'}` : 'nobody yet', name ? '' : 'past'));
    h.pinTex.needsUpdate = true;
  }
  let redrawIn = 0;
  function update(dt, t, night, tint) {
    flakes += ((green ? 0 : 1) - flakes) * Math.min(1, dt * 0.9); if (melting) melt(dt); else thaw?.follow(); if (k) garden?.update(dt, t, night, tint);
    if (!play) return; for (const [i, b] of built.bulbs.entries()) b.material.color.setHSL(0.11, 1, 0.62 + 0.2 * Math.max(0, Math.sin(t * 2.4 - i * 0.5)));
    if ((redrawIn -= dt) > 0) return; redrawIn = 1; if (document.fonts && !document.fonts.check('700 40px Caveat')) { document.fonts.load('700 40px Caveat'); return; }
    drawBoard(); drawCups(); drawChampions();
  }

  // ───────── changing the house ─────────
  // parts that belong to one kind of house or one look (only: 'santa', 'play', 'snow' or 'green', see kit3d.js), and everything made of snow
  const wanted = { santa: () => !play, play: () => play, snow: () => k < 1, green: () => k > 0 };
  function dress(root) { root.traverse(o => { const on = wanted[o.userData.only]; if (on) o.visible = on(); if (o.material) for (const m of [].concat(o.material)) if (m.userData.snow) m.visible = k < 1; }); }
  const dressAll = () => { dress(scene); for (const s of h.floors()) dress(s); };
  const loadGarden = () => (loading ||= import('./garden.js?v=26').then(m => { garden = m.createGarden(h.garden); garden.grow(0); }).catch((e) => { loading = null; throw e; }));
  // at once: when you come in, when you are up in the tower, and for people who asked their computer for less movement
  function jump() { turnNo++; melting = false; thaw?.off(); k = green ? 1 : 0; flakes = 1 - k; if (garden) garden.grow(k); else if (green) loadGarden().then(() => { if (!melting) garden.grow(k); }).catch(() => {}); dressAll(); }
  // while you watch: the snow melts and the garden grows, or it snows again (thaw.js)
  async function change() {
    const no = ++turnNo; try {
      const [m] = await Promise.all([import('./thaw.js?v=26'), loadGarden()]); if (no !== turnNo) return; thaw ||= m.createThaw({ ...h.thaw, swaps: garden.swaps });
      if (!melting) { thaw.start(...h.here(), green ? 1 : 0, k); await thaw.ready(garden.root); } if (no !== turnNo) return; if (!melting) { melting = true; k = Math.min(0.9999, Math.max(0.0001, k)); thaw.update(0, k, green ? 1 : 0); garden.grow(k, thaw.bareAt); dressAll(); }      // from now on both are there, the snow and the green
    } catch (e) { console.warn(e); if (no === turnNo) jump(); }
  }
  function melt(dt) {
    k = green ? Math.min(1, k + dt / 10) : Math.max(0, k - dt / 8); if (k === (green ? 1 : 0)) { jump(); return; }
    thaw.update(dt, k, green ? 1 : 0); garden.grow(k, thaw.bareAt);
  }
  function set(games, grass, live) {
    play = games; if (grass !== green || !set.done) { green = grass; set.done = true; if (live) change(); else jump(); }
    dressAll();
    if (games && !built) built = build(); redrawIn = 0; for (const k in keys) delete keys[k];
    for (const o of h.santa) o.visible = !games; if (built) built.root.visible = games;
    for (const s of h.lightStrings) { s.xmas ||= s.cols; s.cols = games ? s.cols.map((_, i) => WARM[i % WARM.length]) : s.xmas; }
    for (const m of h.fairyMats()) { m.userData.xmas ??= new THREE.Color(m.userData.base).getHex(); m.userData.base = games ? WARM[m.id % WARM.length].clone() : new THREE.Color(m.userData.xmas); }
  }
  return { set, update, dress, thawed: () => k, flakes: () => flakes, finish: () => { if (melting || k !== (green ? 1 : 0)) jump(); }, warmth: () => (melting && green ? Math.sin(Math.PI * k) : 0) };
}
