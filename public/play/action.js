// What several action games share: snowballs that fly, shoving, and things you bump into.
import { THREE, mat, clamp } from '../stage.js?v=25';

// walls and posts. list: { x, z, r } (round) or { x, z, w, d, a } (a box w wide and d deep, turned by a). Gives back where somebody with radius R ends up
export function solid(list, R = 0.34) {
  return (x, z) => {
    for (let k = 0; k < 2; k++) for (const o of list) {
      if (o.off) continue;
      if (o.r) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), m = o.r + R; if (d < m) { x = o.x + (d ? dx / d : 1) * m; z = o.z + (d ? dz / d : 0) * m; } continue; }
      const c = Math.cos(o.a || 0), s = Math.sin(o.a || 0), px = x - o.x, pz = z - o.z, u = px * c - pz * s, v = px * s + pz * c, hw = o.w / 2, hd = o.d / 2, qu = clamp(u, -hw, hw), qv = clamp(v, -hd, hd); let du = u - qu, dv = v - qv; const d = Math.hypot(du, dv); if (d >= R) continue;
      let nu, nv; if (d > 1e-4) { nu = qu + du / d * R; nv = qv + dv / d * R; } else if (hw - Math.abs(u) < hd - Math.abs(v)) { nu = Math.sign(u || 1) * (hw + R); nv = v; } else { nu = u; nv = Math.sign(v || 1) * (hd + R); }
      x = o.x + nu * c + nv * s; z = o.z - nu * s + nv * c;
    }
    return [x, z];
  };
}
// is this point inside one of them (for snowballs)?
export const inside = (list, x, y, z, r = 0.12) => list.find(o => { if (o.off || y > (o.h ?? 1) + r) return false; if (o.r) return Math.hypot(x - o.x, z - o.z) < o.r + r; const c = Math.cos(o.a || 0), s = Math.sin(o.a || 0), px = x - o.x, pz = z - o.z; return Math.abs(px * c - pz * s) < o.w / 2 + r && Math.abs(px * s + pz * c) < o.d / 2 + r; });

export const G = 11;
// snowballs in the air. Every phone flies the same ball from the same message; only the phone of the person who is hit decides that it is a hit.
//   o = { me, people, ground(x, z), blocks, hit(ball) → true when it counts, team(i) }
export function snowballs(st, o) {
  const N = 48, mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.17, 1), mat({ color: '#f3f8ff', roughness: 0.6 }), N), m = new THREE.Matrix4(), col = new THREE.Color(), list = []; mesh.frustumCulled = false; mesh.castShadow = !st.lite; for (let i = 0; i < N; i++) { mesh.setMatrixAt(i, m.makeScale(0, 0, 0)); mesh.setColorAt(i, col.set('#ffffff')); } st.scene.add(mesh);
  const shade = new THREE.InstancedMesh(new THREE.CircleGeometry(0.2, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1d2f5c', transparent: true, opacity: 0.34, depthWrite: false }), N); shade.frustumCulled = false; shade.renderOrder = 2; for (let i = 0; i < N; i++) shade.setMatrixAt(i, m.makeScale(0, 0, 0)); st.scene.add(shade);      // a little shadow, so you can see where a ball is
  const splat = (b, loud) => { st.fx.burst(b.x, b.y, b.z, { n: b.size > 1.5 ? 24 : 9, color: b.kind === 2 ? ['#a8e4ff', '#ffffff'] : '#ffffff', speed: 2.4 * Math.sqrt(b.size), up: 2.2, size: 0.8 * Math.sqrt(b.size), max: 0.5 }); if (loud && o.me) { const d = Math.hypot(b.x - o.me.x, b.z - o.me.z); if (d < 8) st.sfx.noise(0.08, 700, 0.09 * (1 - d / 8), 0.8, 250); } };
  return {
    list,
    // from somebody's hand in direction yaw, so that it comes down after `dist`
    make(A, yaw, dist, { kind = 0, up = 0, v = 15 } = {}) { const t = Math.max(0.12, dist / v); return { x: A.x + Math.sin(yaw) * 0.4, y: A.y + 1.15 * A.scale, z: A.z + Math.cos(yaw) * 0.4, vx: Math.sin(yaw) * v, vz: Math.cos(yaw) * v, vy: G * t / 2 + (up - 0.35) / t, kind }; },
    add(b, by) { if (list.length >= N) list.shift(); list.push({ ...b, by, size: b.kind === 1 ? 2.7 : 1, life: 2.5, trail: 0 }); },
    pack: (b, t) => [1, Math.round(t / 10), Math.round(b.x * 100), Math.round(b.y * 100), Math.round(b.z * 100), Math.round(b.vx * 100), Math.round(b.vy * 100), Math.round(b.vz * 100), b.kind], unpack: (a) => ({ x: a[2] / 100, y: a[3] / 100, z: a[4] / 100, vx: a[5] / 100, vy: a[6] / 100, vz: a[7] / 100, kind: a[8] }),
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i]; b.life -= dt; const n = 2; let gone = b.life <= 0;
        for (let k = 0; k < n && !gone; k++) {
          b.vy -= G * dt / n; b.x += b.vx * dt / n; b.y += b.vy * dt / n; b.z += b.vz * dt / n; const g = o.ground ? o.ground(b.x, b.z) : 0, r = 0.17 * b.size;
          if ((g !== null && b.y < g + r * 0.5) || (o.blocks && inside(o.blocks, b.x, b.y, b.z, r * 0.6))) { splat(b, true); gone = true; break; }
          for (const A of o.people) { if (A.i === b.by || A.hidden || A.snow || (o.team && o.team(A.i) === o.team(b.by))) continue; if (Math.hypot(b.x - A.x, b.z - A.z) < 0.36 * A.scale + r && b.y > A.y - 0.1 && b.y < A.y + 1.75 * A.scale + r) { gone = true; splat(b, true); if (A === o.me) o.hit(b); else { A.squash = 0.18; o.seen?.(b, A); } break; } }
        }
        if (!gone && (b.trail -= dt) < 0) { b.trail = 0.06; st.fx.one({ x: b.x, y: b.y, z: b.z, vx: 0, vy: 0, vz: 0, g: 1, size: 0.35 * b.size, max: 0.3, color: b.kind === 2 ? '#a8e4ff' : '#ffffff' }); }
        if (gone) list.splice(i, 1);
      }
      for (let i = 0; i < N; i++) { const b = list[i]; if (b) { m.makeScale(b.size, b.size, b.size); m.setPosition(b.x, b.y, b.z); mesh.setColorAt(i, col.set(b.kind === 2 ? '#8fdcff' : '#ffffff')); } else m.makeScale(0, 0, 0); mesh.setMatrixAt(i, m); if (b) { const g = o.ground ? o.ground(b.x, b.z) : 0, k = g === null ? 0 : b.size * Math.max(0.55, 1 - (b.y - g) * 0.12); m.makeScale(k, k, k); m.setPosition(b.x, (g ?? 0) + 0.035, b.z); } shade.setMatrixAt(i, m); } mesh.instanceMatrix.needsUpdate = shade.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    },
  };
}
// who would I hit if I threw now? The person closest to where I am looking, with a little lead for people who run
export function aim(me, people, { range = 10, cone = 0.75, ok = () => true, v = 15 } = {}) {
  let best = null, score = 9; for (const A of people) { if (A === me || A.hidden || A.snow || !ok(A)) continue; const dx = A.x - me.x, dz = A.z - me.z, d = Math.hypot(dx, dz); if (d > range || d < 0.3) continue; const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - me.goal), Math.cos(Math.atan2(dx, dz) - me.goal))); if (off > cone) continue; const s = off * 1.6 + d / range; if (s < score) { score = s; best = A; } }
  if (!best) return null; const t = Math.hypot(best.x - me.x, best.z - me.z) / v, n = best.net, q = n[n.length - 1], p = n[n.length - 3] || n[0], k = q && p && q.t > p.t ? Math.min(0.5, t + 0.14) / (q.t - p.t) : 0, tx = best.x + (q ? (q.x - p.x) * k : 0), tz = best.z + (q ? (q.z - p.z) * k : 0); return { who: best, yaw: Math.atan2(tx - me.x, tz - me.z), dist: Math.hypot(tx - me.x, tz - me.z), up: best.y - me.y + 0.75 };
}
// shoving: the shover says so, the phone of whoever stands in front of them moves its own player
export function shoving(st, { people, me, reach = 1.9, power = 8, up = 3, cool = 1.2, may = () => true, got }) {
  return {
    push() { if (!me || !may()) return false; const dx = Math.sin(me.goal), dz = Math.cos(me.goal); me.arm('push', 0.32); me.vx += dx * 2.6; me.vz += dz * 2.6; st.sfx.whoosh(); st.shout([1, Math.round(dx * 100), Math.round(dz * 100)]); st.button('push', { cool }); for (const A of people) if (A !== me && !A.hidden) { const x = A.x - me.x, z = A.z - me.z, d = Math.hypot(x, z); if (d < reach && (x * dx + z * dz) / (d || 1) > 0.3) { st.sfx.hit(); st.fx.burst(A.x, A.y + 0.8, A.z, { n: 8, speed: 2.6, up: 2 }); } } return true; },
    hear(p, a) { const A = people[p]; if (!A) return; A.arm('push', 0.32); if (!me || !may()) return; const dx = a[1] / 100, dz = a[2] / 100, x = me.x - A.x, z = me.z - A.z, d = Math.hypot(x, z); if (d < reach + 0.2 && (x * dx + z * dz) / (d || 1) > 0.2) { me.vx = dx * power; me.vz = dz * power; if (up) { me.vy = up; me.air = true; me.y += 0.04; } me.stun = 0.32; st.sfx.hit(); st.cam.shake = 0.5; st.fx.burst(me.x, me.y + 0.8, me.z, { n: 10, speed: 2.8 }); got?.(p); } },
  };
}
