// Out through the garden gate: a round snowy plaza with a huge three-tier fountain, benches and lamps,
// and the tower on its left. Its ground floor is the common room (lounge.js), where the lift is.
// Built in code like the house. house.js passes in its helpers and walk-map functions and calls update() every frame.
import * as THREE from 'three';
import { liftPortal } from './kit3d.js?v=26';
import { buildLounge } from './lounge.js?v=26';
import { buildAnnex, buildShell } from './annex.js?v=26';
import { buildStatue, STATUE } from './statue.js?v=26';

export const FC = { x: -1, z: 16 };                                    // fountain + plaza centre
export const PLAZA_R = 5.6;
// The hall stands left of the plaza (-x), with its glass sides and doors towards the camera, so it never hides anything.
export const HALL = { x0: -18.7, x1: -8.2, z0: 10.5, z1: 21.5, floor: 0.12, wall: 3.2, door: [14.8, 17.2] };
export const LIFT = { x: -13.45, stand: [-13.45, 11.75] };                // the lift in the hall's back wall; the tower stands behind it

export function buildPlaza(k) {
  const { scene, V, mat, MAT, box, bx, cyl, sph, rbox, canvasTex, glassWall, lightString, icicles, warmLight, floorM, woodM, TEX, glowM, glassM,
    floorRect, floorCircle, ramp, ob, obC, pathLights, gardenGlow, snowMats, freshMats, lite, floors } = k;
  let fs = 4242; const r = () => { fs = (fs * 16807) % 2147483647; return fs / 2147483647; };   // its own dice, so the house keeps its looks

  // ───────── walk map: path out of the gate, the plaza, the path to the hall, the hall floor ─────────
  floorRect(0, -1.95, -0.05, 8.8, 11.0, 0);
  floorCircle(0, FC.x, FC.z, PLAZA_R - 0.15, 0);
  floorRect(0, HALL.x1 - 0.3, -6.0, 15.05, 16.95, 0);
  floorRect(0, HALL.x0 + 0.2, HALL.x1 - 0.2, HALL.z0 + 0.2, HALL.z1 - 0.2, HALL.floor);
  ob(0, HALL.x1 - 0.2, HALL.x1 + 0.1, HALL.z0, HALL.door[0]);            // front wall either side of the doors
  ob(0, HALL.x1 - 0.2, HALL.x1 + 0.1, HALL.door[1], HALL.z1);
  obC(0, FC.x, FC.z, 2.85);                                              // the fountain basin

  // ───────── paving ─────────
  const paveTex = canvasTex(1024, 1024, (g, W) => {
    g.fillStyle = '#9b9ea3'; g.fillRect(0, 0, W, W);
    const c = W / 2;
    for (let ring = 0; ring < 14; ring++) {                               // stones laid in rings round the fountain
      const r0 = 60 + ring * 32, n = Math.round((2 * Math.PI * r0) / 44);
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2 + ring * 0.13, a1 = ((i + 1) / n) * Math.PI * 2 + ring * 0.13 - 0.012;
        const v = 168 + Math.floor(r() * 26);
        g.fillStyle = `rgb(${v - 6},${v - 3},${v + 2})`;
        g.beginPath(); g.arc(c, c, r0 + 28, a0, a1); g.arc(c, c, r0 + 2, a1, a0, true); g.closePath(); g.fill();
      }
    }
    for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.55)' : 'rgba(225,233,240,.5)'; g.fillRect(r() * W, r() * W, 2 + r() * 3, 2 + r() * 3); }   // a dusting of snow
  });
  const paveM = mat('#ffffff', { map: paveTex, roughness: 0.95 });
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(PLAZA_R, 72), paveM);
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(FC.x, 0.012, FC.z); plaza.receiveShadow = true; scene.add(plaza);
  const curb = new THREE.Mesh(new THREE.TorusGeometry(PLAZA_R, 0.09, 6, 90), MAT.stone);
  curb.rotation.x = Math.PI / 2; curb.scale.z = 0.6; curb.position.set(FC.x, 0.03, FC.z); curb.receiveShadow = true; scene.add(curb);
  const tileTex = canvasTex(256, 1024, (g, W, H) => {
    g.fillStyle = '#9b9ea3'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 80) for (let x = 0; x < W; x += 128) { const v = 168 + Math.floor(r() * 22); g.fillStyle = `rgb(${v - 4},${v - 2},${v + 2})`; g.fillRect(x + 4, y + 4, 120, 72); }
    for (let i = 0; i < 2500; i++) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(r() * W, r() * H, 2 + r() * 3, 2 + r() * 2); }
  });
  const pathM = mat('#ffffff', { map: tileTex, roughness: 0.95 });
  const strip = (len, x, z, turn) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, len), pathM); m.rotation.set(-Math.PI / 2, 0, turn ? Math.PI / 2 : 0); m.position.set(x, 0.01, z); m.receiveShadow = true; scene.add(m); };
  strip(1.6, -1, 10.0, false); strip(2.2, -7.2, 16, true);
  snowMats.push(paveM, pathM);
  // fresh snow lying on the paving: thick at the edge and in patches, trodden away round the fountain and where the paths come in
  const lieTex = canvasTex(1024, 1024, (g, W) => {
    const c = W / 2, blob = (x, y, R, a) => { const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(248,251,253,${a})`); q.addColorStop(0.55, `rgba(248,251,253,${a * 0.75})`); q.addColorStop(1, 'rgba(248,251,253,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); };
    g.clearRect(0, 0, W, W);
    for (let i = 0; i < 150; i++) { const a = r() * 6.283, d = c * (0.86 + r() * 0.14); blob(c + Math.cos(a) * d, c + Math.sin(a) * d, 45 + r() * 65, 0.9); }
    for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = c * (0.58 + r() * 0.3); blob(c + Math.cos(a) * d, c + Math.sin(a) * d, 28 + r() * 62, 0.45 + r() * 0.35); }
    g.globalCompositeOperation = 'destination-out'; g.filter = 'blur(14px)'; g.fillStyle = 'rgba(0,0,0,.85)';
    g.fillRect(c - 80, 0, 160, c * 0.55); g.fillRect(0, c - 80, c * 0.55, 160);
    g.filter = 'none'; g.globalCompositeOperation = 'source-over';
  });
  const lieM = new THREE.MeshStandardMaterial({ map: lieTex, transparent: true, opacity: 0, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const lie = new THREE.Mesh(new THREE.CircleGeometry(PLAZA_R - 0.05, 60), lieM); lie.rotation.x = -Math.PI / 2; lie.position.set(FC.x, 0.016, FC.z); lie.receiveShadow = true; lie.renderOrder = -0.6; scene.add(lie);
  snowMats.push(lieM); freshMats.push(lieM); lieM.userData.snow = true;

  // ───────── the fountain ─────────
  const fountainG = new THREE.Group(); fountainG.position.set(FC.x, 0, FC.z); scene.add(fountainG);
  const stone = mat('#c9c3b8', { roughness: 0.85, side: THREE.DoubleSide });
  const stoneDark = mat('#a8a196', { roughness: 0.9, side: THREE.DoubleSide });
  const lathe = (pts, m, seg = 64) => { const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.001), y)), seg); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; fountainG.add(o); return o; };
  const Y0 = 0.5;                                                       // bottom pool water level
  lathe([[0, 0.12], [2.38, 0.12], [2.38, 0.66], [2.46, 0.74], [2.76, 0.74], [2.86, 0.66], [2.86, 0.1], [3.0, 0.02], [3.0, 0]], stone, 80);
  const Y1 = 1.62, R1 = 1.55;                                           // middle bowl rim
  lathe([[0, Y1 - 0.42], [0.55, Y1 - 0.38], [1.2, Y1 - 0.2], [R1, Y1 - 0.02], [R1 + 0.06, Y1 + 0.08], [R1 - 0.1, Y1 + 0.1], [R1 - 0.14, Y1 - 0.02], [0, Y1 - 0.12]], stone);
  const Y2 = 2.72, R2 = 0.86;                                           // top bowl rim
  lathe([[0, Y2 - 0.3], [0.35, Y2 - 0.27], [0.7, Y2 - 0.13], [R2, Y2 - 0.01], [R2 + 0.05, Y2 + 0.07], [R2 - 0.08, Y2 + 0.08], [R2 - 0.11, Y2 - 0.01], [0, Y2 - 0.08]], stone);
  lathe([[0.55, 0.12], [0.42, 0.3], [0.36, 0.7], [0.4, 1.05], [0.3, Y1 - 0.4]], stoneDark, 32);     // lower column
  lathe([[0.3, Y1 - 0.1], [0.2, Y1 + 0.2], [0.17, 2.1], [0.24, Y2 - 0.29]], stoneDark, 28);           // upper column
  lathe([[0.14, Y2 - 0.07], [0.1, Y2 + 0.15], [0.16, Y2 + 0.3], [0.08, Y2 + 0.5], [0.05, Y2 + 0.6]], stoneDark, 20);
  const gold = mat('#e0b450', { metalness: 0.8, roughness: 0.3 });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), gold); star.position.y = Y2 + 0.75; star.castShadow = true; fountainG.add(star);
  // snow lying on the outer rim and the bowls
  const rimSnow = (rad, y, t) => { const m = new THREE.Mesh(new THREE.TorusGeometry(rad, t, 6, 80), MAT.snow); m.rotation.x = Math.PI / 2; m.scale.z = 0.45; m.position.y = y; m.castShadow = false; m.receiveShadow = true; fountainG.add(m); };
  rimSnow(2.61, 0.76, 0.12); rimSnow(R1 - 0.02, Y1 + 0.11, 0.05); rimSnow(R2 - 0.02, Y2 + 0.09, 0.035);

  // water: still surfaces with a moving shimmer, and sheets of water falling over each bowl's rim
  const shimmer = canvasTex(256, 256, (g, W) => {
    g.fillStyle = '#6fa9cc'; g.fillRect(0, 0, W, W);
    g.strokeStyle = 'rgba(220,245,255,.55)'; g.lineWidth = 2;
    for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * W, s = 8 + r() * 22; g.beginPath(); g.ellipse(x, y, s, s * 0.45, r() * 3, 0, Math.PI * 2); g.stroke(); }
  });
  shimmer.wrapS = shimmer.wrapT = THREE.RepeatWrapping; shimmer.repeat.set(3, 3);
  const waterM = new THREE.MeshStandardMaterial({ color: '#ffffff', map: shimmer, transparent: true, opacity: 0.88, roughness: 0.08, metalness: 0.15, emissive: new THREE.Color('#000000') });
  waterM.userData.keep = true;
  const pool = (rad, y) => { const m = new THREE.Mesh(new THREE.CircleGeometry(rad, 60), waterM); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; fountainG.add(m); return m; };
  pool(2.39, Y0); pool(R1 - 0.13, Y1 - 0.03); pool(R2 - 0.1, Y2 - 0.03);
  const streaks = canvasTex(128, 256, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    for (let i = 0; i < 46; i++) { const x = r() * W, w = 1 + r() * 3, a = 0.25 + r() * 0.55; g.fillStyle = `rgba(230,246,255,${a})`; g.fillRect(x, r() * H * 0.3, w, H * (0.5 + r() * 0.5)); }
  });
  streaks.wrapS = streaks.wrapT = THREE.RepeatWrapping; streaks.repeat.set(10, 1);
  const curtainM = new THREE.MeshStandardMaterial({ color: '#cfeaff', map: streaks, transparent: true, opacity: 0.75, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false, emissive: new THREE.Color('#000000') });
  curtainM.userData.keep = true;
  const curtain = (rTop, rBot, yTop, yBot) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, yTop - yBot, 64, 1, true), curtainM); m.position.y = (yTop + yBot) / 2; m.castShadow = false; m.renderOrder = 2; fountainG.add(m); };
  curtain(R1 + 0.07, R1 + 0.22, Y1 + 0.07, Y0); curtain(R2 + 0.06, R2 + 0.16, Y2 + 0.06, Y1 - 0.02);

  // droplets: a tall jet from the top and eight arcs from the outer rim, all in one InstancedMesh
  const N = lite ? 150 : 300;
  const dropM = new THREE.MeshStandardMaterial({ color: '#e4f4ff', roughness: 0.1, emissive: new THREE.Color('#000000') }); dropM.userData.keep = true;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 6, 4), dropM, N);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage); drops.frustumCulled = false; drops.castShadow = false; scene.add(drops);
  const P = new Float32Array(N * 3), Vv = new Float32Array(N * 3), live = new Uint8Array(N); let di = 0, jetAcc = 0, arcAcc = 0;
  const m4 = new THREE.Matrix4(), hide = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < N; i++) drops.setMatrixAt(i, hide);
  function spawn(x, y, z, vx, vy, vz) { const i = di = (di + 1) % N; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; Vv[i * 3] = vx; Vv[i * 3 + 1] = vy; Vv[i * 3 + 2] = vz; live[i] = 1; }
  // splash rings on the water
  const ringM = new THREE.MeshBasicMaterial({ color: '#f2fbff', transparent: true, opacity: 0, depthWrite: false }); ringM.userData.keep = true;
  const rings = Array.from({ length: lite ? 6 : 12 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24), ringM.clone()); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 3; scene.add(m); return { m, t: 1 }; });
  let ringI = 0;
  function ripple(x, y, z, s = 0.35) { const q = rings[ringI = (ringI + 1) % rings.length]; q.t = 0; q.s = s; q.m.position.set(x, y + 0.01, z); q.m.visible = true; }
  // coloured lights under the water at night
  // (every extra light costs every material a little, so there are only a few)
  const fLights = (lite ? [0] : [0, 1]).map(i => { const l = new THREE.PointLight(0x66ccff, 0, 9, 1.4); l.position.set(FC.x + (i ? -1.5 : 1.5), 1.15, FC.z + (i ? -1.5 : 1.5)); scene.add(l); return l; });

  // a coin tossed in for a wish
  const coins = [];
  const coinM = mat('#f0c454', { metalness: 0.85, roughness: 0.25 });
  function coin(from) {
    let c = coins.find(q => !q.on); if (!c) { c = { m: new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 14), coinM) }; c.m.castShadow = false; scene.add(c.m); coins.push(c); }
    const a = r() * Math.PI * 2, rad = 1.85 + r() * 0.4, to = V(FC.x + Math.cos(a) * rad, Y0, FC.z + Math.sin(a) * rad);
    Object.assign(c, { on: true, t: 0, a: from.clone().add(V(0, 1.1, 0)), b: to, dur: 0.85 }); c.m.visible = true;
    return to;
  }

  // ───────── benches and lamps round the plaza ─────────
  const benchSeats = [];                                               // one list per bench
  const benchGroups = [];
  const woodB = mat('#8a5a3c', { roughness: 0.8 }), iron = mat('#2a2c30', { roughness: 0.5, metalness: 0.4 });
  [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].forEach((a) => {
    const R = 4.45, cx = FC.x + Math.cos(a) * R, cz = FC.z + Math.sin(a) * R, th = Math.atan2(Math.cos(a), Math.sin(a));
    const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = th; scene.add(g);
    const L = 1.8;
    for (let i = 0; i < 3; i++) bx(-L / 2, L / 2, 0.42, 0.47, -0.25 + i * 0.17, -0.12 + i * 0.17, woodB, g);
    for (let i = 0; i < 3; i++) { const s = box(L, 0.12, 0.04, woodB, 0, 0.62 + i * 0.15, 0.3 + i * 0.03, g); s.rotation.x = -0.2; }
    for (const x of [-L / 2 + 0.12, 0, L / 2 - 0.12]) { bx(x - 0.03, x + 0.03, 0, 0.42, -0.25, -0.19, iron, g); bx(x - 0.03, x + 0.03, 0.36, 0.42, -0.25, 0.35, iron, g); bx(x - 0.03, x + 0.03, 0, 0.98, 0.32, 0.38, iron, g); }
    rbox(L + 0.04, 0.06, 0.12, 0.025, MAT.snow, 0, 1.0, 0.36, g).castShadow = false;                 // snow along the back
    const seats = [], dx = -Math.cos(a), dz = -Math.sin(a), yaw = Math.atan2(dx, dz), cs = Math.cos(th), sn = Math.sin(th);
    for (const lx of [-0.55, 0, 0.55]) {
      const lz = -0.02, sx = cx + lx * cs + lz * sn, sz = cz - lx * sn + lz * cs;
      seats.push({ seat: [sx, sz], app: [sx + dx * 0.8, sz + dz * 0.8], y: 0.47 - 0.275, yaw });
      obC(0, sx - dx * 0.05, sz - dz * 0.05, 0.24);
    }
    benchSeats.push(seats); benchGroups.push(g);
  });
  const lamp = (x, z) => {
    cyl(0.07, 0.1, 0.18, iron, x, 0.09, z, scene, 12);
    cyl(0.04, 0.05, 2.6, iron, x, 1.3, z, scene, 10);
    rbox(0.3, 0.05, 0.3, 0.02, iron, x, 2.6, z); rbox(0.32, 0.05, 0.32, 0.02, iron, x, 2.95, z);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(0.025, 0.34, 0.025, iron, x + a * 0.125, 2.78, z + b * 0.125);
    const glass = box(0.22, 0.31, 0.22, glowM('#ffe2a8'), x, 2.78, z); glass.castShadow = false; pathLights.push(glass);
    rbox(0.38, 0.06, 0.38, 0.02, MAT.snow, x, 3.0, z).castShadow = false;
    obC(0, x, z, 0.12);
  };
  lamp(3.79, 13.86); lamp(3.79, 18.14); lamp(FC.x, FC.z + 5.25); lamp(-2.45, 10.45); lamp(0.45, 10.45);
  if (!lite) { const l = new THREE.PointLight(0xffc77a, 0, 8, 1.6); l.position.set(-6.9, 2.6, 16); scene.add(l); gardenGlow.push(l); }
  const statueG = buildStatue({ scene, canvasTex, mat, MAT, ob, floorCircle });   // Baron Humbug, across the fountain from the hall
  // a few snowy pines behind the hall
  const pine = (x, z, s) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
    cyl(0.13, 0.17, 0.7, MAT.trunk, 0, 0.35, 0, g, 7);
    for (let i = 0; i < 3; i++) {
      const rad = 1.15 - i * 0.3, h = 1.25 - i * 0.2, y = 0.9 + i * 0.72;
      const t = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 9), mat('#2f5d3a', { roughness: 0.9 })); t.position.y = y; t.castShadow = true; g.add(t);
      const c = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.62, h * 0.42, 9), MAT.snow); c.position.y = y + h * 0.32; g.add(c);
    }
  };
  pine(-20.6, 12.4, 1.2); pine(-20.8, 17.2, 1.0); pine(-18.4, 8.4, 1.2); pine(-20.2, 21.6, 0.9);

  // ───────── the common room: a glass pavilion at the foot of the games tower (what they look like from outside is in annex.js) ─────────
  const { x0: X0, x1: X1, z0: Z0, z1: Z1, floor: HF, wall: WH, door: [D0, D1] } = HALL;
  const hallG = new THREE.Group(); scene.add(hallG);
  const hallRoofG = new THREE.Group(); scene.add(hallRoofG);
  const zc = (Z0 + Z1) / 2; buildShell({ hallG, HALL, TEX, canvasTex, bx, MAT, LIFT, lite });
  ramp([0], X1 - 0.25, X1 + 0.6, D0 + 0.05, D1 - 0.05, [X1 + 0.6, 16, 0], [X1 - 0.25, 16, HF]);
  const annex = buildAnnex({ scene, hallG, roof: hallRoofG, HALL, LIFT, MAT, TEX, glassM, canvasTex, glassWall, lightString, icicles, ob, lite });   // the roof fades out when you're inside

  // the furniture; the fire is the lamp of the room
  const lounge = buildLounge({ hall: hallG, HALL, canvasTex, ob, obC, lite }), fireLight = warmLight(...lounge.fire, 2.0, 14), FIRE = 2.0;
  // ───────── the lift, next to the bar, and the tower it goes up in (what is inside is in tower.js) ─────────
  const portal = liftPortal(hallG, { x: LIFT.x, y: HF, z: Z0 + 0.21, top: floors.length - 1, cast: !lite });
  ob(0, LIFT.x - 1.15, LIFT.x + 1.15, Z0, Z0 + 0.62);
  const dirTex = canvasTex(512, 620, () => {});
  function drawDirectory() {                                            // which floor has what
    const g = dirTex.image.getContext('2d'), rows = [...floors].reverse(); g.fillStyle = '#141519'; g.fillRect(0, 0, 512, 620); g.strokeStyle = '#d8a04a'; g.lineWidth = 5; g.strokeRect(9, 9, 494, 602); g.fillStyle = '#ffdca4'; g.font = '600 38px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Which floor?', 256, 46);
    rows.forEach((f, i) => { const y = 78 + i * 58; g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(24, y, 464, 52); g.fillStyle = f.color; g.beginPath(); g.roundRect ? g.roundRect(30, y + 5, 62, 42, 9) : g.rect(30, y + 5, 62, 42); g.fill(); g.fillStyle = f.ink; g.font = '600 32px Fredoka, sans-serif'; g.textAlign = 'center'; g.fillText(f.n || 'G', 61, y + 28); g.fillStyle = '#f7f0e2'; g.font = '600 33px Fredoka, sans-serif'; g.textAlign = 'left'; g.fillText(f.name, 110, y + 28); }); dirTex.needsUpdate = true;
  }
  drawDirectory(); document.fonts?.load('600 40px Fredoka').then(drawDirectory).catch(() => {});
  const dir = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.877), new THREE.MeshBasicMaterial({ map: dirTex, toneMapped: false })); dir.position.set(LIFT.x + 2.15, 1.85, Z0 + 0.22); hallG.add(dir);

  // ───────── every frame ─────────
  const _c = new THREE.Color(), _e = new THREE.Color();
  function update(dt, t, night) {
    portal.update(dt); annex.update(dt, t, night); fireLight.userData.k = FIRE * (1 + lounge.update(dt, t, night));
    shimmer.offset.set(t * 0.03, t * 0.02);
    streaks.offset.y = -t * 0.9;
    // emit
    jetAcc += dt * (lite ? 80 : 160);
    while (jetAcc >= 1) { jetAcc--; const a = r() * 6.283, s = r() * 0.32; spawn(FC.x, Y2 + 0.62, FC.z, Math.cos(a) * s, 3.7 + r() * 0.6, Math.sin(a) * s); }
    arcAcc += dt * (lite ? 70 : 150);
    while (arcAcc >= 1) { arcAcc--; const j = (r() * 8) | 0, a = j * 0.785 + 0.39, rx = Math.cos(a), rz = Math.sin(a); spawn(FC.x + rx * 2.62, 0.78, FC.z + rz * 2.62, -rx * (0.95 + r() * 0.15), 2.3 + r() * 0.3, -rz * (0.95 + r() * 0.15)); }
    // move
    for (let i = 0; i < N; i++) {
      if (!live[i]) continue;
      const o = i * 3; Vv[o + 1] -= 9.8 * dt; P[o] += Vv[o] * dt; P[o + 1] += Vv[o + 1] * dt; P[o + 2] += Vv[o + 2] * dt;
      const dx = P[o] - FC.x, dz = P[o + 2] - FC.z, rr = dx * dx + dz * dz, falling = Vv[o + 1] < 0;
      const land = rr < (R2 - 0.1) ** 2 ? Y2 - 0.03 : rr < (R1 - 0.13) ** 2 ? Y1 - 0.03 : Y0;
      if (falling && P[o + 1] < land) { live[i] = 0; drops.setMatrixAt(i, hide); if (r() < 0.04) ripple(P[o], land, P[o + 2], 0.25 + r() * 0.2); continue; }
      drops.setMatrixAt(i, m4.makeTranslation(P[o], P[o + 1], P[o + 2]));
    }
    drops.instanceMatrix.needsUpdate = true;
    if (r() < dt * 6) { const a = r() * 6.283, rad = R1 + 0.3 + r() * 0.5; ripple(FC.x + Math.cos(a) * rad, Y0, FC.z + Math.sin(a) * rad, 0.3 + r() * 0.3); }
    for (const q of rings) { if (!q.m.visible) continue; q.t += dt / 1.1; if (q.t >= 1) { q.m.visible = false; continue; } q.m.scale.setScalar(0.05 + q.t * q.s); q.m.material.opacity = (1 - q.t) * 0.55; }
    // night: coloured lights under the water, slowly changing
    const nk = Math.max(0, Math.min(1, (night - 0.4) / 0.5));
    fLights.forEach((l, i) => { l.color.setHSL((t * 0.03 + i * 0.4) % 1, 0.8, 0.6); l.intensity = nk * 5; });
    _c.setHSL((t * 0.03) % 1, 0.7, 0.5);
    _e.copy(_c).multiplyScalar(nk * 0.55); waterM.emissive.copy(_e); curtainM.emissive.copy(_e).multiplyScalar(1.2); dropM.emissive.copy(_e).multiplyScalar(1.4);
    star.rotation.y = t * 0.8; gold.emissive.setRGB(nk * 0.4, nk * 0.3, 0);
    // coins
    for (const c of coins) {
      if (!c.on) continue; c.t += dt / c.dur; const k2 = Math.min(1, c.t);
      c.m.position.lerpVectors(c.a, c.b, k2); c.m.position.y += Math.sin(k2 * Math.PI) * 1.4; c.m.rotation.x += dt * 18;
      if (k2 >= 1) { c.on = false; c.m.visible = false; ripple(c.b.x, Y0, c.b.z, 0.5); ripple(c.b.x, Y0, c.b.z, 0.3); }
    }
  }

  return {
    stone: [paveM, pathM], fountainG, statueG, hallG, hallRoofG, benchGroups, benchSeats, lounge, coin, update, portal, fireLight, cab: annex.call,
    inHall: (x, z, m = 0) => x > X0 - m && x < X1 + m && z > Z0 - m && z < Z1 + m,
    onPlaza: (x, z) => Math.hypot(x - FC.x, z - FC.z) < PLAZA_R + 0.3 || Math.hypot(x - STATUE.x, z - STATUE.z) < STATUE.apron || (z > 9.1 && z < 11 && Math.abs(x + 1) < 1.2) || (x > X1 && x < -6 && Math.abs(z - zc) < 1.2),
  };
}
