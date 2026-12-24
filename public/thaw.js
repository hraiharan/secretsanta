// Winter turns into summer, and back, while you watch. The snow melts in patches, first around you and then further out: it gets thin and
// grey at the edges and the ground below is wet and pale before it turns green. Heaps sink, the snowmen sag, the icicles drip, and things
// only grow where the snow is already gone. k is how far it is: 0 = all snow, 1 = all green. Only loaded when somebody changes the look.
// While it melts, everything made of snow wears a copy of its material that knows about melting. After that the old ones are put back.
import * as THREE from 'three';

const BARE = 0.8, EDGE = 0.12, SPAN = 1.25, LATE = 0.06;             // at k = BARE the last snow is gone from the ground; things on it are a little later
const clamp = (v) => Math.min(1, Math.max(0, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };

export function createThaw({ scene, renderer, camera, swaps, snowmen, ice, lite, ground, drip }) {
  // ───────── where it melts first: the same patches here and on the graphics chip ─────────
  const N = 128, map = [[4, 8, 16], [16, 32, 64]].map((cells, c) => {
    let s = 777 + c * 91; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, v = new Float32Array(N * N);
    cells.forEach((n, o) => { const g = Array.from({ length: n * n }, r), w = 1 / (1 + o * 1.4), at = (i, j) => g[(j % n) * n + i % n]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / N * n, Y = y / N * n, i = X | 0, j = Y | 0, a = smooth(0, 1, X - i), b = smooth(0, 1, Y - j); v[y * N + x] += w * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b); } });
    const rank = [...v.keys()].sort((a, b) => v[a] - v[b]); rank.forEach((i, n) => { v[i] = n / (N * N - 1); }); return v;                    // spread evenly, so the same amount melts every second
  });
  const px = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { px[i * 4] = map[0][i] * 255; px[i * 4 + 1] = map[1][i] * 255; px[i * 4 + 3] = 255; }
  const noise = new THREE.DataTexture(px, N, N); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.needsUpdate = true;
  const U = { uThaw: { value: 0 }, uWet: { value: 1 }, uFrom: { value: new THREE.Vector2() }, tThaw: { value: noise } }, from = U.uFrom.value;
  const read = (m, u, v) => { const X = ((u % 1) + 1) % 1 * N - 0.5, Y = ((v % 1) + 1) % 1 * N - 0.5, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, at = (x, y) => m[((y + N) % N) * N + (x + N) % N]; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
  // the moment (as k) when the ground at this spot has no snow left
  const bareAt = (x, z) => (0.42 * read(map[0], x * 0.045, z * 0.045) + 0.2 * read(map[1], x * 0.21, z * 0.21) + 0.38 * clamp(Math.hypot(x - from.x, z - from.y) / 34) + EDGE) / SPAN * BARE;

  const HEAD = `uniform float uThaw, uWet; uniform vec2 uFrom; uniform sampler2D tThaw; varying vec3 vThawP;
float thawE(vec3 p) { vec2 u = p.xz + p.y * vec2(.37, .61); return uThaw * ${SPAN} - ${EDGE} - .42 * texture2D(tThaw, u * .045).r - .2 * texture2D(tThaw, u * .21).g - .38 * min(1., distance(p.xz, uFrom) / 34.); }\n`;
  // Two programs do it all, so the graphics chip has little to learn: one for surfaces with a picture (what = 0 grass, 1 stone, 2 a see-through layer of snow on top)
  // and one for snow that lies on something (it gets thinner: sink) or in heaps on the ground (heap = 1: it sinks into the ground)
  const HEAPS = `vec4 thawW = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    thawW = instanceMatrix * thawW;
  #endif
  vThawP = (modelMatrix * thawW).xyz;`, SLUSH = 'vec3(.74, .83, .92)', put = (src, at, more) => src.replace(`#include <${at}>`, `#include <${at}>\n  ${more}`);
  function flatShader(sh) {
    sh.vertexShader = HEAD + put(sh.vertexShader, 'begin_vertex', HEAPS);
    sh.fragmentShader = HEAD + 'uniform sampler2D tBelow; uniform float uWhat;\n' + put(sh.fragmentShader, 'roughnessmap_fragment', 'roughnessFactor = mix(roughnessFactor, .3, .85 * thW * (1. - thC));').replace('#include <map_fragment>', `
  float thE = thawE(vThawP) + (uWhat > 1.5 ? .08 : 0.), thC = 1. - smoothstep(-.03, .012, thE), thW = uWhat > 1.5 ? 0. : uWet * smoothstep(-.1, -.01, thE) * (1. - smoothstep(.05, .32, thE));
  vec4 thS = texture2D(map, vMapUv), thG = texture2D(tBelow, vMapUv); thS.rgb *= mix(vec3(1.), ${SLUSH}, uWet * smoothstep(-.13, -.01, thE));
  if (uWhat < .5) thG.rgb = mix(thG.rgb, dot(thG.rgb, vec3(.33)) * vec3(1.5, 1.25, .62), uWet * .75 * (1. - smoothstep(.03, .34, thE)));      // pale after the winter, then green
  thG.rgb *= 1. - .42 * thW; diffuseColor *= uWhat > 1.5 ? vec4(thS.rgb, thS.a * thC) : mix(thG, thS, thC);`);
  }
  function snowShader(sh) {
    sh.vertexShader = 'uniform float uSink, uHeap;\n' + HEAD + put(put(sh.vertexShader, 'begin_vertex', HEAPS + ` float thawQ = smoothstep(-.3, .0, thawE(vThawP) - ${LATE}); transformed.y *= 1. - uHeap * .94 * thawQ;`), 'project_vertex', 'mvPosition.xyz -= uSink * thawQ * viewMatrix[1].xyz; gl_Position = projectionMatrix * mvPosition;');
    sh.fragmentShader = HEAD + put(sh.fragmentShader, 'map_fragment', `float thE = thawE(vThawP) - ${LATE}; if (thE > 0.) discard; diffuseColor.rgb *= mix(vec3(1.), ${SLUSH}, uWet * smoothstep(-.16, .0, thE));`);
  }
  const WHAT = { grass: 0, stone: 1, clear: 2 };
  function wear(m, kind, w) {
    const c = m.clone(), flat = kind in WHAT, mine = flat ? { ...U, uWhat: { value: WHAT[kind] }, tBelow: { value: w ? w.green : m.map } } : { ...U, uSink: { value: kind === 'heap' ? 0 : 0.1 }, uHeap: { value: kind === 'heap' ? 1 : 0 } };
    if (w) c.map = w.snow; c.userData = {}; c.visible = true; c.customProgramCacheKey = () => (flat ? 'thaw-flat' : 'thaw-snow'); c.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, mine); (flat ? flatShader : snowShader)(sh); }; return c;
  }

  // ───────── the snowmen: the snow sags, and the hat, the coal and the scarf come down with it ─────────
  const men = snowmen.map((g) => { const parts = [], add = (o) => parts.push({ o, p: o.position.clone(), s: o.scale.clone(), snow: !!o.isMesh && o.material.color.getHex() === 0xf7fafc }); for (const o of g.children) if (o.isMesh) add(o); else o.children.forEach(add); return { g, parts, x: g.position.x, z: g.position.z }; });
  const sag = (k) => { for (const m of men) { const a = bareAt(m.x, m.z), q = k <= 0 ? 0 : smooth(a - 0.2, a + 0.12, k), gone = k <= 0 ? 0 : smooth(a + 0.08, a + 0.16, k); for (const { o, p, s, snow } of m.parts) {
    o.position.set(p.x * (1 + q * 0.5), Math.max(p.y * (1 - q * 0.95), snow ? 0 : 0.05), p.z * (1 + q * 0.5)); if (snow) o.scale.set(s.x * (1 + q * 0.4), s.y * (1 - q * 0.93), s.z * (1 + q * 0.4)).multiplyScalar(Math.max(0.001, 1 - gone)); else o.scale.copy(s).multiplyScalar(Math.max(0.001, 1 - gone)); } } };

  // ───────── the icicles get shorter, and drops fall from them ─────────
  const Q0 = new THREE.Quaternion(), at3 = new THREE.Vector3(), by3 = new THREE.Vector3(), tips = ice.flatMap(i => i.list), len = ice.map(i => new Float32Array(i.list.length).fill(1));
  const shorten = (k) => ice.forEach(({ o, list }, n) => { let moved = false; list.forEach(([x, y, z, l, w], i) => { const a = k <= 0 ? 0 : bareAt(x, z), v = k <= 0 ? 1 : 1 - smooth(a - 0.16, a + 0.06, k); if (len[n][i] === Math.fround(v)) return; len[n][i] = v; moved = true; const t = Math.max(0.0001, w * Math.min(1, 0.45 + v * 1.2) * (v > 0 ? 1 : 0)); o.setMatrixAt(i, m4.compose(at3.set(x, y, z), Q0, by3.set(t, Math.max(0.0001, l * v), t))); }); if (moved) o.instanceMatrix.needsUpdate = true; });
  const D = lite ? 40 : 90, drops = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.022).scale(1, 2.1, 1), new THREE.MeshBasicMaterial({ color: '#cfeaff', transparent: true, opacity: 0.9 }), D), m4 = new THREE.Matrix4(), NONE = new THREE.Matrix4().makeScale(0, 0, 0);
  drops.frustumCulled = false; drops.castShadow = false; drops.visible = false; scene.add(drops); const wet = Array.from({ length: D }, () => ({ y: -1, v: 0, wait: Math.random() * 1.2 }));
  function rain(dt, k, on) {
    const much = on ? smooth(0.02, 0.12, k) * (1 - smooth(0.55, 0.78, k)) : 0; let any = false;
    wet.forEach((d, i) => {
      if (d.y < 0) { if (much > 0.01 && (d.wait -= dt * much) < 0) { const [x, y, z, l] = tips[Math.random() * tips.length | 0]; Object.assign(d, { x, z, y: y - l * 0.6, v: 0, end: ground(x, z), wait: 0.1 + Math.random() * 1.1 }); } else { drops.setMatrixAt(i, NONE); return; } }
      any = true; d.v += 9 * dt; d.y -= d.v * dt; if (d.y <= d.end) { d.y = -1; drops.setMatrixAt(i, NONE); if (Math.random() < 0.07) drip(); return; } drops.setMatrixAt(i, m4.makeTranslation(d.x, d.y, d.z));
    }); drops.visible = any; drops.instanceMatrix.needsUpdate = true;
  }

  // ───────── putting the copies on, and the old ones back ─────────
  let worn = null;                                                          // { pairs: [[old, copy]], put: [[mesh, old, new]] }
  function gather() {
    const pairs = new Map(), put = [], below = new Map(swaps.map(w => [w.m, w])), get = (m, kind, w) => { const id = m.uuid + kind; if (!pairs.has(id)) pairs.set(id, [m, wear(m, kind, w)]); return pairs.get(id)[1]; };
    const walk = (o, tagged) => {
      if (snowmen.includes(o)) return; tagged ||= o.userData.only === 'snow';
      if (o.isMesh) { const list = [].concat(o.material), now = list.map(m => {
        const w = below.get(m); if (w) return get(w.m, w.kind, w); if (m.userData.melts === false || !(tagged || m.userData.snow)) return m;
        const clear = m.userData.baseT ?? m.transparent; return get(m, clear ? 'clear' : m.userData.heap ? 'heap' : 'solid'); });
      if (now.some((m, i) => m !== list[i])) put.push([o, o.material, Array.isArray(o.material) ? now : now[0]]); }
      for (const c of o.children) walk(c, tagged);
    }; walk(scene, false); return { pairs: [...pairs.values()], put };
  }
  // The graphics chip learns the new materials before anything moves: one at a time, and each is put on right away (at k = 0 it looks like the old one), with
  // a few pictures in between. So the house never stands still for long
  async function ready(garden) {
    if (worn) return; const next = gather(), mine = worn = { pairs: next.pairs, put: [] }, rest = (n) => new Promise(r => { const t = setTimeout(r, 400), f = () => { if (n-- > 0) requestAnimationFrame(f); else { clearTimeout(t); r(); } }; f(); });
    for (const w of swaps) renderer.initTexture(w.green); renderer.initTexture(noise); const known = () => renderer.info.programs.length, until = performance.now() + 7000;
    const met = new Set(), learn = async (o, list) => { const id = list.map(m => m.uuid).join() + !!o.isInstancedMesh; if (met.has(id)) return false; met.add(id); const n = known(), box = new THREE.Scene(), done = []; for (const m of list) { const q = new THREE.Mesh(o.geometry, m); if (o.isInstancedMesh) { q.isInstancedMesh = true; q.instanceMatrix = o.instanceMatrix; q.instanceColor = o.instanceColor; } box.add(q); } done.push(renderer.compileAsync(box, camera, scene)); if (known() === n || performance.now() > until) return false; await Promise.race([...done, new Promise(r => setTimeout(r, 1500))]); return true; };
    for (const p of next.put) { const [o, , now] = p, fresh = await learn(o, [].concat(now)); if (worn !== mine) return; o.material = now; mine.put.push(p); if (fresh) await rest(2); }
    for (const o of garden.children) if (o.isInstancedMesh && await learn(o, [o.material])) await rest(2);
  }
  function off() { if (!worn) return; for (const [o, was, now] of worn.put) if (o.material === now) o.material = was; const old = worn.pairs; setTimeout(() => { for (const [, c] of old) c.dispose(); }, 9000); worn = null; drops.visible = false; sag(0); shorten(0); }      // (dispose later: the graphics chip may still be learning them)
  // k = how far, way = 1 while it melts and 0 while it snows again
  function update(dt, k, way) {
    U.uThaw.value = Math.min(1.1, k / BARE); U.uWet.value += (way - U.uWet.value) * Math.min(1, dt * 3); sag(k); shorten(k); rain(dt, k, way > 0); if (!worn) return;
    follow();
  }
  // whatever the house does with the old materials in the meantime (blue at night, a roof that fades when you go in), the copies do too
  function follow() { if (!worn) return; for (const [m, c] of worn.pairs) { c.color.copy(m.color); c.opacity = m.opacity; if (c.transparent !== m.transparent) { c.transparent = m.transparent; c.needsUpdate = true; } c.depthWrite = m.depthWrite; } }
  return { ready, update, off, follow, bareAt, start: (x, z, way, k) => { from.set(x, z); U.uWet.value = way; U.uThaw.value = k * 1.1 / BARE; }, busy: () => !!worn };
}
