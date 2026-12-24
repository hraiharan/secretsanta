// New Year's Eve on the rooftop: a clock on a pole with a golden ball that comes down in the last minute, a big countdown on the screen,
// and three minutes of fireworks. Midnight is midnight where the house is (the host's time zone), so everybody counts down together.
// ?newyear=40 in the link pretends that it is midnight in 40 seconds.
import * as THREE from 'three';
import { batch } from './kit3d.js?v=26';
import { el } from './ui.js?v=26';

const DAY = 864e5, SHOW = 180, TOP = 3.25, LOW = 1.95;
const CLOCK_AT = [0.14, 0.14];                                     // on the deck between the two tables (floors.js keeps this spot free)
const SONG = 'C4:1 F4:1.5 F4:.5 F4:1 A4:1 G4:1.5 F4:.5 G4:1 A4:1 F4:1.5 F4:.5 A4:1 C5:1 D5:3 D5:1 C5:1.5 A4:.5 A4:1 F4:1 G4:1.5 F4:.5 G4:1 A4:1 F4:1.5 D4:.5 D4:1 C4:1 F4:3'.split(' ').map(n => { const [k, d] = n.split(':'), s = { C: 0, D: 2, F: 5, G: 7, A: 9 }[k[0]] + 12 * (+k[1] + 1); return [440 * Math.pow(2, (s - 69) / 12), +d]; });   // Auld Lang Syne

export function createNewYear(app) {
  const test = parseFloat(new URLSearchParams(location.search).get('newyear')), fake = test >= 0 ? app.now() + test * 1000 : 0;
  const local = (ms) => new Date(ms - app.tz() * 60000);                   // read it with getUTC…: the time on the wall in the house
  function midnight() {                                                    // the New Year that is coming, or the one that has just started
    if (fake) return { at: fake, year: local(fake).getUTCFullYear() + (local(fake).getUTCMonth() > 5 ? 1 : 0) };
    const d = local(app.now()), y = d.getUTCFullYear() + (d.getUTCMonth() === 0 && d.getUTCDate() < 7 ? 0 : 1); return { at: Date.UTC(y, 0, 1) + app.tz() * 60000, year: y };
  }
  const left = () => (midnight().at - app.now()) / 1000;
  const up = () => { const s = left(); return s < 11 && s > -SHOW ? 1 : 0; };
  const days = () => (fake ? Math.ceil(left() / 86400) : Math.round((midnight().at - app.tz() * 60000 - Math.floor(local(app.now()).getTime() / DAY) * DAY) / DAY));      // 1 = it is the evening itself
  const once = (key) => { const k = `ss-ny-${key}-${midnight().year}`; try { if (localStorage.getItem(k)) return false; if (!fake) localStorage.setItem(k, '1'); } catch {} return true; };

  // ───────── the clock on the roof ─────────
  let clock = null;
  function furnish(scene, lite) {
    const root = new THREE.Group(); root.position.set(CLOCK_AT[0], 0, CLOCK_AT[1]); root.rotation.y = Math.PI / 4; scene.add(root);
    const b = batch(), BR = '#e0aa45', NAVY = '#1f2b5c', M = { m: 'metal' };
    b.cyl(0.4, 0.46, 0.12, '#3b4a86', 0, 0.06, 0, { seg: 8 }); b.cyl(0.3, 0.36, 0.1, NAVY, 0, 0.17, 0, { seg: 8 }); b.cyl(0.035, 0.05, TOP + 0.35, BR, 0, (TOP + 0.35) / 2 + 0.2, -0.05, { ...M, seg: 12 });
    b.rbox(1.72, 0.8, 0.12, 0.05, NAVY, 0, 1.12, 0.06); for (const y of [0.735, 1.505]) b.box(1.7, 0.03, 0.14, BR, 0, y, 0.06, M); for (const x of [-0.85, 0.85]) b.box(0.03, 0.8, 0.14, BR, x, 1.12, 0.06, M); b.rbox(1.76, 0.09, 0.2, 0.04, '#f6fafd', 0, 1.56, 0.05, { only: 'snow' });
    for (let i = 0; i < 13; i++) for (const y of [0.735, 1.505]) b.sph(0.026, i % 2 ? '#ffe9ad' : '#ffcf5e', -0.78 + i * 0.13, y, 0.14, { m: 'glow', seg: 8 });
    for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + i * Math.PI * 0.4; b.rod([0, TOP + 0.62, -0.05], [Math.cos(a) * 0.17, TOP + 0.62 + Math.sin(a) * 0.17, -0.05], 0.045, '#ffd76a', { m: 'glow', seg: 5, r2: 0.005 }); } b.done(root, { cast: !lite });
    const ball = new THREE.Group(), q = batch(); q.sph(0.27, '#f0bd4c', 0, 0, 0, { m: 'metal', seg: 20 }); for (let i = 0; i < 46; i++) { const u = 1 - 2 * (i + 0.5) / 46, a = i * 2.39996, w = Math.sqrt(1 - u * u); q.sph(0.034, ['#fff3c4', '#ffd35c', '#ffffff'][i % 3], Math.cos(a) * w * 0.27, u * 0.27, Math.sin(a) * w * 0.27, { m: 'glow', seg: 7 }); } q.done(ball, { cast: false }); ball.position.set(0, TOP, -0.05); root.add(ball);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 224; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.71), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); face.position.set(0, 1.12, 0.125); root.add(face); clock = { root, ball, cv, tex, said: '' };
  }
  const two = (n) => String(n).padStart(2, '0');
  function words() {                                                       // [small line, big line] for the board
    const s = Math.ceil(left()), { year } = midnight(), d = local(app.now()), day = d.getUTCDate(), mo = d.getUTCMonth();
    if (s <= 0 && s > -7 * DAY / 1000) return ['Happy New Year', String(year)];
    if (!fake && !(mo === 11 && day >= 20)) return [d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }), `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`];
    if (days() > 1) return [`${year} starts in`, `${days()} days`];
    return s > 60 ? [`${year} starts in`, `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`] : ['Get ready…', String(s)];
  }
  function drawClock(t) {
    const s = left(), k = s > 60 ? 0 : s > 0 ? 1 - s / 60 : s > -7 * DAY / 1000 ? 1 : 0; clock.ball.position.y = TOP + (LOW - TOP) * k; clock.ball.rotation.y = t * (k ? 1.6 : 0.4); clock.ball.scale.setScalar(k >= 1 ? 1.12 + Math.sin(t * 5) * 0.05 : 1);
    const [a, b] = words(), key = a + b; if (key === clock.said) return; clock.said = key; const g = clock.cv.getContext('2d'); g.fillStyle = '#141b3d'; g.fillRect(0, 0, 512, 224); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffe2a0'; g.font = '600 38px Fredoka, sans-serif'; g.fillText(a, 256, 42, 480); let f = 142; do g.font = `700 ${f}px Fredoka, sans-serif`; while (g.measureText(b).width > 470 && (f -= 4) > 60); g.fillStyle = '#ffffff'; g.shadowColor = '#ffb93d'; g.shadowBlur = 22; g.fillText(b, 256, 140); g.shadowBlur = 0; clock.tex.needsUpdate = true;
  }

  // ───────── the countdown on the screen and what happens at midnight ─────────
  const box = el('div', { id: 'nyCount', class: 'hidden', role: 'timer', 'aria-live': 'off' }), num = el('b'), cap = el('span', { text: 'until the New Year' }); box.append(num, cap); document.body.append(box);
  let was = null, wide = 1, shown = -1, party = 0, nextIn = 0, wroteIn = 0, songAt = 0, last = 0;
  function count(n) {
    if (n === shown) return; shown = n; box.classList.toggle('hidden', n < 1); if (n < 1) return; num.textContent = n; box.classList.toggle('last', n <= 10); num.style.animation = 'none'; void num.offsetWidth; num.style.animation = '';
    if (n <= 10) { app.tone(n <= 3 ? 1046 : 784, 0, 0.16, 'triangle', 0.09); app.tone(n <= 3 ? 2093 : 1568, 0, 0.1, 'sine', 0.03); }
  }
  function start(fresh) {                                                  // midnight! (fresh = you were here when it struck)
    const { year } = midnight(), roof = app.floor() === 8; party = 1; nextIn = 0; wroteIn = fresh ? 6.6 : 4;
    app.caption(`Happy New Year ${year}!`, 6000); app.cheer(); if (fresh) { songAt = 0.8; app.boom(); }
    if (!roof) app.toast('The fireworks are on the rooftop! Come up 🎆', app.ride, 12000); else app.dark();
  }
  function update(dt, t) {
    if (clock && app.floor() === 8) drawClock(t); if (!app.ready()) return;
    const s = left(), n = Math.ceil(s), roof = app.floor() === 8, quiet = app.busy(); if (was === null) was = s;
    if (!quiet && s > 0) {
      if (s <= 600 && s > 70 && !roof && once('soon')) app.toast(`The New Year starts in ${Math.round(s / 60)} minutes. Countdown on the rooftop! 🎆`, app.ride, 20000);
      else if (s <= 12 * 3600 && s > 900 && once('tonight')) app.toast('Tonight at midnight: countdown and fireworks on the rooftop 🎆', app.ride, 12000);
    }
    count(!quiet && s > 0 && s <= (roof ? 60 : 10) ? n : 0);
    if (s <= 0 && s > -SHOW) {
      if (!party && !quiet) start(was > 0); if (quiet) { was = s; return; } last = -s;
      if (songAt && (songAt -= dt) <= 0) { songAt = 0; let at = 0; for (const [f, d] of SONG) { app.tone(f * 2, at, d * 0.42 * 1.5, 'triangle', 0.06); app.tone(f, at, d * 0.42 * 1.3, 'sine', 0.035); at += d * 0.42; } }
      if (roof || last < 30) {
        const end = last > SHOW - 14; if ((nextIn -= dt) <= 0) { nextIn = (last < 5 || end ? 0.2 : 0.2 + Math.random() * 0.34) * (app.reduced ? 3 : 1); app.shell(roof, end); }
        if ((wroteIn -= dt) <= 0) { wroteIn = 34; app.write(String(midnight().year)); }
      }
    } else party = 0;
    const z = roof && up() ? 0.84 : 1; if (z !== wide) app.zoom(wide = z); was = s;      // on the roof the camera shows more sky while there is something to see in it
  }
  const season = () => { const d = local(app.now()), mo = d.getUTCMonth(), day = d.getUTCDate(); return !!fake || (mo === 11 && day >= 26) || (mo === 0 && day < 7); };
  // a line for the notice board, and one for the lift on the evening itself
  function news() { if (!season()) return null; if (left() <= 0) return ['🎆', `Happy New Year ${midnight().year}!`]; const d = days(); return ['🎆', `Rooftop fireworks: ${d <= 1 ? 'tonight at midnight' : d === 2 ? 'tomorrow at midnight' : `New Year's Eve, in ${d - 1} days`}`]; }
  return { furnish, update, news, left, up, night: () => { const s = left(); return s < 75 && s > -SHOW - 15; }, tonight: () => { const s = left(); return s > -SHOW && s < 86400 && season(); } };
}
