// The northern lights over the star deck (stargaze.js): three folded curtains of light, high up, with the stars shining through them.
// Each curtain is a long sheet standing over a curved line in the sky. The folds move in the vertex shader, the rays are drawn in the fragment
// shader. A curtain is several sheets close together, so that its edges are soft and its folds get brighter where they overlap, like the real ones.
// They are drawn into a small picture of their own first (soft light needs no sharp pixels, and a phone stays fast), which is then laid over the sky.
import * as THREE from 'three';

// line = where the curtain stands (x, z: −z is where everybody looks first), y = its lower edge, h = how tall its longest rays are
const CURTAINS = [
  { line: [[265, -20], [185, -105], [95, -118], [30, -150], [-55, -138], [-130, -165], [-225, -95], [-265, 10]], y: 40, h: 150, op: 1, ph: 0 },
  { line: [[250, -120], [150, -52], [78, -58], [38, 4], [-34, 14], [-84, 74], [-180, 84], [-250, 150]], y: 84, h: 150, op: 0.8, ph: 2.1 },
  { line: [[240, 70], [150, 128], [60, 112], [-30, 158], [-120, 120], [-240, 170]], y: 46, h: 140, op: 0.85, ph: 4.4 },
];

const VERT = `
  attribute vec3 way; attribute vec3 sheet; uniform float t; uniform float ph; uniform float y0; uniform float h; varying vec2 vUv; varying vec3 vDir; varying vec2 vSheet; varying vec2 vFace;
  vec2 fold(float u, vec2 at, vec2 w) {                                                                                  // sideways and along the line: together they curl the folds over
    float a = u * 12.0 + t * 0.09 + ph, b = u * 29.0 - t * 0.15 + ph * 2.0, c = u * 73.0 + t * 0.27 + sin(u * 17.0 - t * 0.05) * 1.6;
    return at + vec2(-w.y, w.x) * (sin(a) * 15.0 + sin(b) * 12.0 + sin(c) * 5.0 + sheet.x) + w * (cos(b + 0.7) * 10.0 + cos(c) * 6.8);
  }
  void main() {
    float u = uv.x; vec2 w = way.xy, g = fold(u, position.xz, w), q = fold(u + 0.0015, position.xz + w * 0.0015 * way.z, w) - g;
    vec3 p = vec3(g.x, y0 + sin(u * 9.6 + t * 0.07 + ph) * 7.0 + sheet.x * 0.35 + uv.y * h, g.y); p.xz += vec2(-0.05, 0.16) * uv.y * h;       // the rays lean a little, all the same way
    vUv = uv; vSheet = sheet.yz; vFace = vec2(-q.y, q.x) * 100.0; vDir = p - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const FRAG = `
  uniform sampler2D noise; uniform float t; uniform float ph; uniform float op; uniform vec4 lit; varying vec2 vUv; varying vec3 vDir; varying vec2 vSheet; varying vec2 vFace;
  void main() {
    float u = vUv.x, v = vUv.y; vec3 d = normalize(vDir);
    float fine = texture2D(noise, vec2(u * 0.74 + ph, t * 0.0021)).r, mid = texture2D(noise, vec2(u * 0.23 - t * 0.0004, 0.4 + t * 0.0017 + ph)).r, wide = texture2D(noise, vec2(u * 0.034 + t * 0.0011 + ph * 0.3, 0.7 + t * 0.0009)).r;
    float ray = mix(0.62, 0.2 + 1.15 * fine * (0.45 + mid), vSheet.y), tall = 0.12 + 0.26 * mix(0.5, mid * 0.6 + fine * 0.4, vSheet.y) + 0.1 * wide;
    float foot = smoothstep(0.0, mix(0.13, 0.035, vSheet.y), v), body = foot * exp(-v / tall) * (1.0 - smoothstep(0.7, 1.0, v));
    float surge = smoothstep(0.2, 0.78, wide), ends = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.86, 1.0, u)), haze = smoothstep(0.03, 0.26, d.y);
    float side = abs(dot(normalize(vFace), normalize(d.xz))) * length(d.xz) + d.y * 0.25; side = smoothstep(0.02, 0.34, side);                 // a sheet seen from its edge would be a hard line: let it go
    vec3 c = mix(vec3(0.12, 1.0, 0.42), vec3(0.06, 0.70, 0.58), smoothstep(0.06, 0.32, v)); c = mix(c, vec3(0.58, 0.24, 1.0), smoothstep(0.15, 0.5, v) * 0.92);     // green below, then teal, violet at the top
    c = mix(c, vec3(0.86, 0.10, 0.62), (1.0 - smoothstep(0.016, 0.05, v)) * 0.8 * surge * vSheet.y);                     // a thin pink hem where it is brightest
    gl_FragColor = vec4(c * body * ray * (0.42 + 0.95 * surge) * ends * haze * side * vSheet.x * op * (1.0 - lit.w * smoothstep(0.84, 0.975, dot(d, lit.xyz))), 1.0);
  }`;

export function createAurora(scene, { lite, reduced }) {
  const W = 256, px = new Uint8Array(W * W * 4), r = (() => { let s = 4177; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(); for (let i = 0; i < W * W; i++) { px[i * 4] = r() * 255; px[i * 4 + 3] = 255; }
  const noise = new THREE.DataTexture(px, W, W); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = noise.minFilter = THREE.LinearFilter; noise.needsUpdate = true;
  // each sheet: [how far to the side, how bright, 1 = with rays or 0 = the soft light around them]
  const SIDE = lite ? 8 : 15, SHEETS = [[-11, 0.11, 0], [11, 0.11, 0]], N = lite ? 240 : 340; for (let i = 0; i < SIDE; i++) { const k = i / (SIDE - 1) * 2 - 1; SHEETS.push([k * 4.4, (1.25 - k * k) / SIDE * 1.1, 1]); }
  const lit = { value: new THREE.Vector4(0, 1, 0, 0) }, t = { value: 0 }, sky = new THREE.Scene(), size = new THREE.Vector2();
  const list = CURTAINS.map((q) => {
    const curve = new THREE.CatmullRomCurve3(q.line.map(([x, z]) => new THREE.Vector3(x, 0, z))), at = curve.getSpacedPoints(N), len = curve.getLength(), pos = [], way = [], uv = [], sheet = [], idx = [];
    for (const s of SHEETS) for (let i = 0; i <= N; i++) {
      const a = at[Math.max(0, i - 1)], b = at[Math.min(N, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), k = pos.length / 3;
      for (const v of [0, 1]) { pos.push(at[i].x, 0, at[i].z); way.push(dx / l, dz / l, len); uv.push(i / N, v); sheet.push(...s); } if (i < N) idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
    const g = new THREE.BufferGeometry(); for (const [n, a, m] of [['position', pos, 3], ['way', way, 3], ['uv', uv, 2], ['sheet', sheet, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, m)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { noise: { value: noise }, t, lit, ph: { value: q.ph }, y0: { value: q.y }, h: { value: q.h }, op: { value: 0 } } });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; sky.add(mesh); return { q, m };
  });
  // the small picture, laid over the whole view as far away as possible: behind the stars and the trees, in front of the Milky Way
  const small = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: small.texture }, dot2: { value: new THREE.Vector2() } },
    blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneFactor,                    // "screen": light on light gets brighter, but never burns out to plain white
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform vec2 dot2; varying vec2 vUv; void main() { vec2 a = dot2, b = vec2(dot2.x, -dot2.y); vec3 q = texture2D(map, vUv).rgb * 0.28 + (texture2D(map, vUv + a).rgb + texture2D(map, vUv - a).rgb + texture2D(map, vUv + b).rgb + texture2D(map, vUv - b).rgb) * 0.18; float top = max(q.g, max(q.r, q.b)) + 1e-5; vec3 c = mix(q / top * (1.0 - exp(-top * 1.45)), 1.0 - exp(-q * 1.45), 0.3) * 0.94; float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5; gl_FragColor = vec4(max(c + grain / 170.0 * step(0.004, c.g + c.b), 0.0), 1.0); }' }));      // the grain: no stripes in the soft parts
  sheet.frustumCulled = false; sheet.renderOrder = -4.5; scene.add(sheet);
  return {
    // clock = the shared time in ms (everybody on the deck sees the same lights), strength 0…1, picture = { dir, k }: around the star picture you are
    // looking at the lights step back. Returns how bright they are now, for the glow on the people and the snow.
    update(clock, strength, picture) {
      const s = (clock % 86400000) / 1000, T = reduced ? 40 : s, breath = 0.8 + 0.13 * Math.sin(T * 0.071) + 0.07 * Math.sin(T * 0.183 + 1); t.value = T;
      if (picture.dir) lit.value.set(picture.dir.x, picture.dir.y, picture.dir.z, picture.k);
      list.forEach(({ q, m }, i) => { m.uniforms.op.value = q.op * strength * breath * (0.86 + 0.14 * Math.sin(T * 0.11 + i * 2.2)); }); sheet.visible = strength > 0.004; return strength * breath;
    },
    draw(renderer, camera) {
      if (!sheet.visible) return; renderer.getDrawingBufferSize(size); const k = Math.min(1, Math.sqrt((lite ? 3e5 : 6e5) / (size.x * size.y))), w = Math.round(size.x * k), h = Math.round(size.y * k); if (small.width !== w || small.height !== h) { small.setSize(w, h); sheet.material.uniforms.dot2.value.set(1.3 / w, 1.3 / h); }
      const old = renderer.getRenderTarget(); renderer.setRenderTarget(small); renderer.clear(); renderer.render(sky, camera); renderer.setRenderTarget(old);
    },
  };
}
