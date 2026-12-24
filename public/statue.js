// Baron Humbug: the grumpy statue across the fountain from the common room, with an icicle crown, a huge moustache,
// a candy-cane sceptre and one boot on somebody's present. Everyone who walks past is expected to hail him.
import * as THREE from 'three';
import { batch } from './kit3d.js?v=26';

export const STATUE = { x: 5.35, z: 16, apron: 1.95, turn: -0.12 };      // turned so both the plaza and the camera see his face
export const HAIL = 'All hail Baron Humbug!';

export function buildStatue({ scene, canvasTex, mat, MAT, ob, floorCircle }) {
  const { x: X, z: Z, apron: R, turn } = STATUE, root = new THREE.Group(); root.position.set(X, 0, Z); root.rotation.y = turn; scene.add(root);
  floorCircle(0, X, Z, R, 0); ob(0, X - 1.05, X + 1.05, Z - 1.05, Z + 1.05);

  // a round paved corner that joins the plaza
  const pave = new THREE.Mesh(new THREE.CircleGeometry(R, 48), mat('#aeb1b6', { roughness: 0.95 })); pave.rotation.x = -Math.PI / 2; pave.position.set(X, 0.009, Z); pave.receiveShadow = true; scene.add(pave);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(R, 0.09, 6, 48, Math.PI * 1.3), MAT.stone); edge.rotation.set(Math.PI / 2, 0, -Math.PI * 0.65); edge.scale.z = 0.6; edge.position.set(X, 0.03, Z); edge.receiveShadow = true; scene.add(edge);

  const b = batch(), M = { m: 'metal' };
  const BRONZE = '#c08a58', DARK = '#8a5f45', FACE = '#dcb48c', LIGHT = '#c79a6c', GOLD = '#e8b64c', ROCK = '#5d5868', ROCK2 = '#736d80', ICE = '#bfe4fb', SNOW = '#f6fafc';

  // the plinth
  b.box(2.0, 0.16, 2.0, ROCK2, 0, 0.08, 0); b.box(1.76, 0.12, 1.76, ROCK, 0, 0.22, 0); b.box(1.5, 0.94, 1.5, ROCK2, 0, 0.75, 0); b.box(1.72, 0.12, 1.72, ROCK, 0, 1.28, 0);
  b.only('snow', () => { b.rbox(1.6, 0.05, 0.3, 0.02, SNOW, 0, 1.355, -0.66); b.rbox(0.42, 0.05, 0.36, 0.02, SNOW, 0.58, 1.355, 0.62); b.rbox(0.5, 0.05, 0.22, 0.02, SNOW, -0.7, 0.18, 0.88); });

  b.at(0, 1.34, 0, 0, () => {
    // legs; the left boot rests on a present, or on a big die in a games house
    b.rbox(0.24, 0.16, 0.44, 0.06, DARK, -0.2, 0.08, 0.06, M); b.rod([-0.2, 0.12, 0], [-0.19, 0.7, 0], 0.13, DARK, M);
    b.only('santa', () => { b.box(0.42, 0.28, 0.42, '#b8443c', 0.3, 0.14, 0.42); b.box(0.44, 0.29, 0.09, GOLD, 0.3, 0.145, 0.42, M); b.box(0.09, 0.29, 0.44, GOLD, 0.3, 0.145, 0.42, M); });
    b.only('play', () => { b.rbox(0.42, 0.29, 0.42, 0.04, '#cf3b3b', 0.3, 0.145, 0.42); for (const [u, v] of [[-1, 1], [1, -1], [0, 0], [1, 1], [-1, -1]]) b.sph(0.036, '#fffaf0', 0.3 + u * 0.12, 0.145 + v * 0.08, 0.63, { s: [1, 1, 0.2], seg: 10 }); for (const [u, v] of [[-1, 1], [1, -1], [0, 0]]) for (const s of [-1, 1]) b.sph(0.036, '#fffaf0', 0.3 + s * 0.21, 0.145 + v * 0.08, 0.42 + u * 0.12, { s: [0.2, 1, 1], seg: 10 }); });
    b.rbox(0.24, 0.15, 0.42, 0.06, DARK, 0.27, 0.36, 0.42, M); b.rod([0.26, 0.4, 0.34], [0.25, 0.78, 0.36], 0.12, DARK, M); b.rod([0.25, 0.78, 0.36], [0.17, 0.74, 0.02], 0.14, DARK, M);
    // a round body in a buttoned coat
    const coat = [[0.001, 0.52], [0.44, 0.52], [0.5, 0.6], [0.56, 0.92], [0.53, 1.18], [0.42, 1.42], [0.24, 1.56], [0.001, 1.6]].map(p => new THREE.Vector2(...p));
    b.geo(new THREE.LatheGeometry(coat, 32), BRONZE, 0, 0, 0, { ...M, s: [1, 1, 0.88] });
    b.tor(0.555, 0.045, DARK, 0, 0.86, 0, { ...M, rx: Math.PI / 2, s: [1, 0.88, 1.4] }); b.box(0.2, 0.16, 0.05, GOLD, 0, 0.86, 0.51, M); b.box(0.11, 0.08, 0.06, DARK, 0, 0.86, 0.515, M);
    for (const [y, z] of [[1.04, 0.49], [1.2, 0.46], [1.34, 0.41]]) b.sph(0.038, GOLD, 0, y, z, { ...M, seg: 10 });
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; b.sph(0.135, i % 2 ? LIGHT : '#d5ad82', Math.sin(a) * 0.35, 1.5, Math.cos(a) * 0.3, { ...M, seg: 10 }); }   // fluffy collar

    // his right arm holds the sceptre, his left fist is in the air
    b.sph(0.18, BRONZE, -0.47, 1.34, 0, M); b.rod([-0.47, 1.34, 0], [-0.78, 1.02, 0.14], 0.12, BRONZE, M); b.sph(0.125, BRONZE, -0.78, 1.02, 0.14, M); b.rod([-0.78, 1.02, 0.14], [-0.74, 1.16, 0.44], 0.1, BRONZE, M); b.sph(0.135, DARK, -0.74, 1.17, 0.5, M);
    b.sph(0.18, BRONZE, 0.47, 1.34, 0, M); b.rod([0.47, 1.34, 0], [0.84, 1.38, 0.08], 0.12, BRONZE, M); b.sph(0.125, BRONZE, 0.84, 1.38, 0.08, M); b.rod([0.84, 1.38, 0.08], [0.88, 1.8, 0.12], 0.1, BRONZE, M); b.cyl(0.14, 0.12, 0.1, LIGHT, 0.88, 1.78, 0.12, M); b.rbox(0.23, 0.22, 0.22, 0.07, DARK, 0.88, 1.94, 0.12, M);
    b.only('santa', () => { const cane = []; for (let i = 0; i <= 14; i++) cane.push([-0.74, i * 0.14, 0.5]); for (let i = 1; i <= 7; i++) { const a = Math.PI - i * 0.5; cane.push([-0.52 + Math.cos(a) * 0.22, 1.96 + Math.sin(a) * 0.22, 0.5]); }
    cane.slice(1).forEach((p, i) => { const c = i % 2 ? '#f7f1ea' : '#cf3b3b'; b.rod(cane[i], p, 0.055, c); b.sph(0.055, c, ...p, { seg: 10 }); }); });
    b.only('play', () => { b.rod([-0.74, 0, 0.5], [-0.74, 2.02, 0.5], 0.05, GOLD, M); b.sph(0.075, GOLD, -0.74, 2.04, 0.5, { ...M, seg: 12 }); const m = { ...M, seg: 22 }; b.cyl(0.1, 0.17, 0.08, GOLD, -0.74, 2.1, 0.5, m); b.cyl(0.055, 0.12, 0.2, GOLD, -0.74, 2.22, 0.5, m); b.cyl(0.1, 0.1, 0.035, GOLD, -0.74, 2.33, 0.5, m); b.sph(0.125, GOLD, -0.74, 2.44, 0.5, m); });      // a golden pawn on a staff

    // the head: big nose, cross eyebrows, a monocle and a moustache that curls up at both ends
    b.sph(0.31, FACE, 0, 1.88, 0.03, { seg: 24, s: [1, 1.06, 0.95] }); b.sph(0.085, '#d98f78', 0, 1.85, 0.36, { seg: 14 });
    for (const s of [-1, 1]) {
      b.sph(0.07, FACE, s * 0.31, 1.87, 0.02, { seg: 10 }); b.sph(0.042, '#2b2028', s * 0.12, 1.93, 0.295, { seg: 10 }); b.box(0.19, 0.055, 0.07, DARK, s * 0.125, 2.02, 0.295, { ...M, rz: s * 0.38 });
      const curl = [[0.02, 1.76, 0.35], [0.14, 1.72, 0.35], [0.27, 1.72, 0.32], [0.38, 1.78, 0.29], [0.43, 1.88, 0.27], [0.38, 1.95, 0.27], [0.32, 1.91, 0.28]], thick = [0.075, 0.08, 0.066, 0.05, 0.038, 0.03, 0.022];
      curl.forEach((p, i) => { const q = [p[0] * s, p[1], p[2]]; b.sph(thick[i], SNOW, ...q, { seg: 10 }); if (i) b.rod([curl[i - 1][0] * s, curl[i - 1][1], curl[i - 1][2]], q, thick[i], SNOW); });
    }
    b.tor(0.085, 0.014, GOLD, 0.12, 1.93, 0.325, M);

    // the crown of icicles
    b.cyl(0.31, 0.3, 0.13, GOLD, 0, 2.13, 0.02, { ...M, seg: 28 }); b.sph(0.27, SNOW, 0, 2.18, 0.02, { s: [1, 0.35, 1], only: 'snow' }); b.sph(0.27, '#a8433f', 0, 2.18, 0.02, { s: [1, 0.35, 1], only: 'green' });
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, h = i % 2 ? 0.3 : 0.52; b.cone(0.075, h, ICE, Math.sin(a) * 0.27, 2.18 + h / 2, 0.02 + Math.cos(a) * 0.27, { seg: 6, only: 'snow' }); b.cone(0.07, h * 0.8, GOLD, Math.sin(a) * 0.27, 2.18 + h * 0.4, 0.02 + Math.cos(a) * 0.27, { ...M, seg: 6, only: 'green' }); if (i % 2) b.sph(0.03, '#d8453f', Math.sin(a) * 0.315, 2.13, 0.02 + Math.cos(a) * 0.315, { seg: 8 }); }
    for (const [x, y, z, w] of [[-0.45, 1.5, -0.04, 0.17], [0.47, 1.5, -0.04, 0.16], [0.88, 2.06, 0.12, 0.1], [0, 1.6, -0.28, 0.24]]) b.sph(w, SNOW, x, y, z, { seg: 12, s: [1, 0.36, 0.9], only: 'snow' });
  });
  b.done(root);

  // the words, on the three sides people can see
  const tex = canvasTex(1024, 640, () => {});
  function draw() {
    const g = tex.image.getContext('2d'), W = 1024, H = 640; g.fillStyle = '#2c2436'; g.fillRect(0, 0, W, H); g.strokeStyle = '#e8b64c'; g.lineWidth = 16; g.strokeRect(22, 22, W - 44, H - 44);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd97a'; g.font = '700 178px Fredoka, sans-serif'; g.fillText('ALL HAIL', W / 2, 186);
    g.fillStyle = '#fff4d6'; g.font = '700 116px Fredoka, sans-serif'; g.fillText('BARON HUMBUG!', W / 2, 368, W - 110); g.fillStyle = '#c9b6de'; g.font = '600 56px Fredoka, sans-serif'; g.fillText('Ruler of all the leftovers', W / 2, 510); tex.needsUpdate = true;
  }
  draw(); document.fonts?.load('700 178px Fredoka').then(draw).catch(() => {});
  const plate = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  for (const a of [0, Math.PI / 2, -Math.PI / 2]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.8625), plate); m.position.set(Math.sin(a) * 0.757, 0.75, Math.cos(a) * 0.757); m.rotation.y = a; root.add(m); }
  return root;
}
