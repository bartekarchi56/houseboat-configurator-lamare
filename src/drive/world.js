/* =========================================================================
   Test drive: the lake to drive on. The jetty with the home shore, islands, buoys, sailing boats,
   swans, and the wash behind the boat. Everything hangs in `group`, in metres on the lake: x east,
   z south, y from the water. drive.js turns and moves the group, the boat itself stays where it is.
   ========================================================================= */
import * as THREE from 'three';
import { fresh } from '../files.js';
import { SKY_GLSL } from '../engine/lake.js';

export const JETTY = { x0: -9, x1: 11, z0: -4.5, z1: -2.45, path: -6 };       // the boat lies at 0, 0, bow to the east
export const LAND = [                                                    // islands: centre, half axes, height
  { x: -8, z: -66, rx: 84, rz: 38, h: 3.2, trees: 150, seed: 1, home: true },
  { x: 104, z: 18, rx: 17, rz: 11, h: 1.7, trees: 24, seed: 2 },
  { x: 172, z: -52, rx: 13, rz: 9, h: 1.2, trees: 11, seed: 3 },
  { x: 34, z: 128, rx: 34, rz: 13, h: 2.0, trees: 40, seed: 4 },
];
export const BUOYS = [[54, 10], [106, -30], [156, 22], [116, 66], [66, 38]];
export const EDGE = { x: 84, z: 22, r: 165 };                             // beyond this the lake pushes the boat back

const rng = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
/* How far out the shore of an island runs in a direction, 1 = the plain ellipse */
const ragged = (l, a) => 1 + 0.09 * Math.sin(a * 3 + l.seed * 2) + 0.06 * Math.sin(a * 5 + l.seed * 5) + 0.03 * Math.sin(a * 11 + l.seed);
export const inland = (l, x, z) => { const u = (x - l.x) / l.rx, v = (z - l.z) / l.rz; return Math.hypot(u, v) / ragged(l, Math.atan2(v, u)); };   // < 1 on land
const height = (l, q) => { const t = Math.min(1, Math.max(0, (1 - q) / 0.75)); return -0.35 + 0.5 * Math.min(1, Math.max(0, (1.12 - q) / 0.2)) + (l.h - 0.15) * t * t * (3 - 2 * t); };

export function createWorld({ lake, high, hull = [-5, 5.2, 1.95] }) {
  const group = new THREE.Group(); group.name = 'DRIVE_World';
  const U = lake.uniforms, own = [], keep = (x) => { own.push(x); return x; };
  const V3 = (...a) => new THREE.Vector3(...a);
  const std = (color, roughness = 0.8, metalness = 0, more = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more }));
  const add = (geo, mat, x = 0, y = 0, z = 0, to = group) => { const m = new THREE.Mesh(keep(geo), mat); m.position.set(x, y, z); to.add(m); return m; };
  const sky = { tSky: U.tSky, tShore: U.tShore, ex: U.ex, tint: U.tint, low: U.low, burn: U.burn, pose: U.pose };
  const AIR = `vec3 inAir(vec3 c, float d) { return fromPhoto(mix(c * tint, vec3(0.52, 0.64, 0.76) * tint, 0.30 * (1.0 - exp(-d / 260.0)))); }`;

  /* ---------- Land ---------- */
  const landMat = keep(new THREE.ShaderMaterial({ uniforms: { ...sky, tWater: U.tWater },
    vertexShader: 'varying vec3 vP, vN; varying float vD, vQ; attribute float q; void main() { vP = position; vN = normal; vQ = q; vec4 v = modelViewMatrix * vec4(position, 1.0); vD = length(v.xyz); gl_Position = projectionMatrix * v; }',
    fragmentShader: SKY_GLSL + AIR + `varying vec3 vP, vN; varying float vD, vQ; uniform sampler2D tWater;
      void main() {
        float n = texture2D(tWater, vP.xz * 0.21).r, m = texture2D(tWater, vP.zx * 0.043).g, f = texture2D(tWater, vP.xz * 1.3).b;
        vec3 sand = vec3(0.50, 0.42, 0.29) * (0.72 + 0.55 * n), wet = sand * vec3(0.42, 0.40, 0.38), grass = mix(vec3(0.10, 0.145, 0.045), vec3(0.20, 0.215, 0.085), m) * (0.55 + 0.9 * f * 0.6 + 0.4 * n);
        vec3 c = mix(wet, sand, smoothstep(0.04, 0.16, vP.y + 0.05 * n)); c = mix(c, grass, smoothstep(0.26, 0.46, vP.y + 0.35 * (n - 0.5) + 0.3 * (m - 0.5)));
        float sun = max(dot(normalize(vN), normalize(vec3(0.681, 0.42, 0.454))), 0.0);
        gl_FragColor = vec4(inAir(c * (0.42 + 1.05 * sun), vD), 1.0);
      }` }));
  const plants = [];                                                     // x, y, z, height, cell, shade, mirrored
  for (const l of LAND) {
    const N = l.home ? 160 : 72, M = 16, pos = [], q = [], idx = [], rnd = rng(l.seed * 991 + 7);
    for (let i = 0; i < N; i++) for (let j = 0; j <= M; j++) {
      const a = i / N * 2 * Math.PI, k = 1.14 * (1 - (j / M) ** 1.35), e = k * ragged(l, a);
      pos.push(l.x + Math.cos(a) * l.rx * e, height(l, k) + (k < 0.95 ? 0.12 * Math.sin(a * 9 + j) : 0), l.z + Math.sin(a) * l.rz * e); q.push(k);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = ((i + 1) % N) * (M + 1) + j; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 1)); g.setIndex(idx); g.computeVertexNormals();
    add(g, landMat).material.side = THREE.DoubleSide;
    const clear = (x, z) => l.home && (Math.abs(x - JETTY.path) < 5 && z > -52 || Math.hypot(x - 7, z + 36.5) < 9);        // the path and the boathouse
    for (let n = 0, tries = 0; n < l.trees && tries < 4000; tries++) {
      const a = rnd() * 6.283, k = Math.sqrt(rnd()) * 0.86, x = l.x + Math.cos(a) * l.rx * k * ragged(l, a), z = l.z + Math.sin(a) * l.rz * k * ragged(l, a);
      if (clear(x, z)) continue;
      const kind = rnd() < 0.55 ? Math.floor(rnd() * 3) : 3 + Math.floor(rnd() * 2);
      plants.push([x, height(l, k) - 0.15, z, (kind < 3 ? 9 + rnd() * 9 : 7 + rnd() * 6) * (l.home ? 1.15 : 0.8), kind, 0.8 + rnd() * 0.4, rnd() < 0.5]); n++;
      if (rnd() < 0.55) plants.push([x + rnd() * 5 - 2.5, height(l, k) - 0.1, z + rnd() * 5 - 2.5, 3.6 + rnd() * 3, 5, 0.75 + rnd() * 0.4, rnd() < 0.5]);
    }
    const belt = Math.round((l.rx + l.rz) * (l.home ? 1.5 : 2.2));                            // reeds in the shallows, in beds with gaps between them
    for (let i = 0; i < belt; i++) {
      const a = rnd() * 6.283; if (Math.sin(a * 4 + l.seed) + 0.5 * Math.sin(a * 9 + l.seed * 3) < 0.15) continue;
      const k = 1.0 + rnd() * 0.075, x = l.x + Math.cos(a) * l.rx * k * ragged(l, a), z = l.z + Math.sin(a) * l.rz * k * ragged(l, a);
      if (l.home && z > -34 && x > -13 && x < 20) continue;
      plants.push([x, -0.15, z, 2.3 + rnd() * 1.1, 6 + Math.floor(rnd() * 2), 0.85 + rnd() * 0.3, rnd() < 0.5]);
    }
  }
  /* ---------- Trees, bushes, reeds: pictures that turn to the viewer ---------- */
  const tex = keep(new THREE.TextureLoader().load(fresh(new URL('../../assets/drive/trees.webp', import.meta.url).href)));
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const quad = new THREE.InstancedBufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-0.42, 0, 0, 0.42, 0, 0, 0.42, 1.05, 0, -0.42, 1.05, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  plants.sort((a, b) => a[4] - b[4]);
  quad.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(plants.flatMap((p) => p.slice(0, 4))), 4));
  quad.setAttribute('look', new THREE.InstancedBufferAttribute(new Float32Array(plants.flatMap((p) => [p[4], p[5], p[6] ? -1 : 1])), 3)); quad.instanceCount = plants.length; keep(quad);
  const treeMat = keep(new THREE.ShaderMaterial({ uniforms: { ...sky, map: { value: tex }, t: U.t }, side: THREE.DoubleSide, alphaToCoverage: high,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,        // the picture itself stays opaque
   
    vertexShader: `attribute vec4 at; attribute vec3 look; varying vec2 vU; varying float vS, vD, vY; uniform float t;
      void main() {
        vec3 r = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0])); vec4 w = modelMatrix * vec4(at.xyz, 1.0);
        float sway = (look.x > 5.5 ? 0.030 : 0.006) * position.y * position.y * sin(t * 1.3 + at.x * 0.7 + at.z);
        w.xyz += (r * (position.x * look.z + sway) + vec3(0.0, position.y - 0.02, 0.0)) * at.w;
        float col = mod(look.x, 4.0), row = floor(look.x / 4.0);
        vU = vec2((col + 0.004 + (position.x / 0.84 + 0.5) * 0.992) / 4.0, (1.0 - row + 0.002 + position.y / 1.05 * 0.996) / 2.0); vS = look.y; vY = position.y;
        vec4 v = viewMatrix * w; vD = length(v.xyz); gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: SKY_GLSL + AIR + `varying vec2 vU; varying float vS, vD, vY; uniform sampler2D map;
      void main() {
        vec4 c = texture2D(map, vU); float a = clamp((c.a - 0.42) / max(fwidth(c.a), 0.0001) + 0.5, 0.0, 1.0); if (a < ${high ? '0.02' : '0.5'}) discard;
        gl_FragColor = vec4(inAir(c.rgb * vS * (0.62 + 0.5 * vY), vD), a);
      }` }));
  const trees = new THREE.Mesh(quad, treeMat); trees.frustumCulled = false; trees.renderOrder = -4; group.add(trees);

  /* ---------- The jetty and the boathouse ---------- */
  const planks = keep(canvasTex(512, 512, (g, w) => {
    const r = rng(5); for (let i = 0; i < 16; i++) { const v = 118 + r() * 44; g.fillStyle = `rgb(${v},${v * 0.93},${v * 0.82})`; g.fillRect(i * w / 16, 0, w / 16, w);
      for (let k = 0; k < 26; k++) { g.fillStyle = `rgba(50,42,34,${r() * 0.16})`; g.fillRect(i * w / 16 + r() * w / 16, r() * w, 1, 60 + r() * 240); } g.fillStyle = 'rgba(22,18,14,.85)'; g.fillRect(i * w / 16, 0, 2.5, w); } }));
  const deck = (len, wide, turn) => { const t = planks.clone(); keep(t); t.repeat.set(len / 2.2, wide / 2.2); t.needsUpdate = true; const m = std(0xffffff, 0.85, 0, { map: t }), g = new THREE.BoxGeometry(len, 0.09, wide); const b = add(g, m); if (turn) b.rotation.y = Math.PI / 2; return b; };
  const grey = std(0x6f655a, 0.9), dark = std(0x2a2c2e, 0.6, 0.3), J = JETTY, Y = 0.72, mid = (J.z0 + J.z1) / 2;
  deck(J.x1 - J.x0, J.z1 - J.z0).position.set((J.x0 + J.x1) / 2, Y, mid);
  const long = 30; deck(long, 1.9, true).position.set(J.path, Y, J.z0 - long / 2);
  const post = new THREE.CylinderGeometry(0.1, 0.11, 2.4, 10);
  for (let x = J.x0 + 0.3; x <= J.x1; x += 3.23) for (const z of [J.z0 + 0.12, J.z1 - 0.12]) add(post, grey, x, 0.1, z);
  for (let z = J.z0 - 2.4; z > J.z0 - long; z -= 3.4) for (const x of [J.path - 0.86, J.path + 0.86]) add(post, grey, x, 0.1, z);
  const BOLLARDS = [-8.3, -4.6, 5.4, 9.6]; for (const x of BOLLARDS) { add(new THREE.CylinderGeometry(0.07, 0.09, 0.3, 14), dark, x, Y + 0.2, J.z1 - 0.3); add(new THREE.CylinderGeometry(0.13, 0.1, 0.07, 14), dark, x, Y + 0.38, J.z1 - 0.3); }
  for (const x of [-5.6, -1.4, 2.8, 7.4]) add(new THREE.CylinderGeometry(0.13, 0.13, 0.62, 14), std(0x1b2b3a, 0.55), x, 0.42, J.z1 + 0.11);       // fenders
  const lampOn = std(0xfff4dc, 0.4, 0, { emissive: 0xffd9a0, emissiveIntensity: 0.6 });
  for (const [x, z] of [[J.x0 + 0.5, mid - 0.7], [J.x1 - 0.5, mid - 0.7], [J.path + 0.8, -16]]) { add(new THREE.CylinderGeometry(0.035, 0.045, 2.5, 10), dark, x, Y + 1.25, z); add(new THREE.CylinderGeometry(0.11, 0.09, 0.26, 12), lampOn, x, Y + 2.6, z); add(new THREE.CylinderGeometry(0.04, 0.16, 0.08, 12), dark, x, Y + 2.78, z); }
  const ring = add(new THREE.TorusGeometry(0.31, 0.075, 12, 32), std(0xe8602a, 0.6), J.x1 - 0.55, Y + 1.25, mid - 0.58); ring.rotation.y = 0;
  const hut = new THREE.Group(); hut.position.set(7, 0.55, -36.5); group.add(hut);
  const boards = keep(canvasTex(256, 256, (g, w) => { const r = rng(9); for (let i = 0; i < 12; i++) { const v = 0.85 + r() * 0.3; g.fillStyle = `rgb(${126 * v},${52 * v},${40 * v})`; g.fillRect(i * w / 12, 0, w / 12, w); g.fillStyle = 'rgba(30,8,6,.6)'; g.fillRect(i * w / 12, 0, 2, w); } })); boards.repeat.set(3, 1);
  const red = std(0xffffff, 0.85, 0, { map: boards }), white = std(0xeeeae2, 0.7), roof = std(0x3a3d40, 0.7), pane = std(0x1c2a33, 0.12, 0.2);
  add(new THREE.BoxGeometry(7, 2.9, 5), red, 0, 1.45, 0, hut);
  const gable = new THREE.Shape([new THREE.Vector2(-2.5, 0), new THREE.Vector2(2.5, 0), new THREE.Vector2(0, 1.7)]);
  const gg = new THREE.ExtrudeGeometry(gable, { depth: 6.98, bevelEnabled: false }); gg.rotateY(Math.PI / 2); gg.translate(-3.49, 2.9, 0); add(gg, red, 0, 0, 0, hut);
  for (const s of [-1, 1]) { const m = add(new THREE.BoxGeometry(7.7, 0.12, 3.45), roof, 0, 3.72, s * 1.36, hut); m.rotation.x = s * Math.atan2(1.7, 2.5); }
  add(new THREE.BoxGeometry(1.9, 2.2, 0.08), white, -1.3, 1.1, 2.51, hut); add(new THREE.BoxGeometry(1.66, 2.06, 0.1), std(0x5b2119, 0.8), -1.3, 1.05, 2.53, hut);
  for (const x of [1.3, 2.6]) { add(new THREE.BoxGeometry(0.95, 1.1, 0.08), white, x, 1.6, 2.51, hut); add(new THREE.BoxGeometry(0.78, 0.92, 0.1), pane, x, 1.6, 2.53, hut); }

  /* ---------- Buoys: the next one carries an arrow ---------- */
  const orange = std(0xff5a12, 0.45, 0, { emissive: 0xff4a00, emissiveIntensity: 0.18 }), done = std(0xe9e9e4, 0.5), band = std(0x17191b, 0.6);
  const cone = new THREE.CylinderGeometry(0.42, 0.62, 1.15, 28), cap = new THREE.SphereGeometry(0.42, 28, 12, 0, 6.3, 0, Math.PI / 2);
  const buoys = BUOYS.map(([x, z]) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); group.add(g);
    const body = add(cone, orange, 0, 0.45, 0, g), top = add(cap, orange, 0, 1.02, 0, g); add(new THREE.CylinderGeometry(0.545, 0.575, 0.17, 28), band, 0, 0.42, 0, g);
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 8), band, 0, 1.85, 0, g); const flag = add(new THREE.PlaneGeometry(0.55, 0.34), std(0xffffff, 0.8, 0, { side: THREE.DoubleSide }), 0.29, 2.12, 0, g);
    return { g, x, z, dx: 0, dz: 0, vx: 0, vz: 0, flag, paint: (m) => { body.material = top.material = m; } };
  });
  const arrow = new THREE.Group(); group.add(arrow);
  { const m = keep(new THREE.MeshBasicMaterial({ color: 0xff6a1f })); add(new THREE.ConeGeometry(0.62, 1.05, 4), m, 0, 0, 0, arrow).rotation.x = Math.PI; }

  /* ---------- Sailing boats and swans ---------- */
  const canvas = std(0xf7f5ef, 0.75, 0, { side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.12 }), hullWhite = std(0xf3f3f0, 0.35), blue = std(0x1d3f63, 0.4), mast = std(0xb9bdc0, 0.35, 0.6);
  const sail = (pts) => { const g = new THREE.BufferGeometry(), n = 8, p = [], ix = []; const [a, b, c] = pts;             // a triangle with a belly
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; p.push(a[0] * w + b[0] * u + c[0] * v, a[1] * w + b[1] * u + c[1] * v, 5.2 * u * w * v + 0.8 * (u * w + v * w)); }
    const at = (i, j) => i * (n + 1) - i * (i - 1) / 2 + j; for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { ix.push(at(i, j), at(i + 1, j), at(i, j + 1)); if (j < n - i - 1) ix.push(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const hullGeo = (() => { const n = 14, m = 8, p = [], ix = []; for (let i = 0; i <= n; i++) { const x = -3.2 + 6.8 * i / n, k = i / n, w = 1.08 * Math.sqrt(Math.max(0, 1 - Math.max(0, (k - 0.35) / 0.65) ** 2.2)) * (0.78 + 0.22 * Math.min(1, k / 0.35)); for (let j = 0; j <= m; j++) { const a = Math.PI * j / m; p.push(x + 0.25 * k * Math.abs(Math.cos(a)), 0.62 + 0.22 * k * k - 0.95 * Math.sin(a) ** 0.7, Math.cos(a) * w); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } const c0 = p.length / 3; for (let i = 0; i <= n; i++) { p.push(p[(i * (m + 1)) * 3], p[(i * (m + 1)) * 3 + 1] - 0.03, p[(i * (m + 1)) * 3 + 2], p[(i * (m + 1) + m) * 3], p[(i * (m + 1) + m) * 3 + 1] - 0.03, p[(i * (m + 1) + m) * 3 + 2]); } for (let i = 0; i < n; i++) { const a = c0 + i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } for (let j = 1; j < m - 0; j++) ix.push(0, j + 1, j);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; })();
  hullWhite.side = blue.side = THREE.DoubleSide;
  const sailors = [[212, -14, 34, 0.0, hullWhite], [66, -78, 26, 2.4, blue], [150, 122, 30, 4.0, hullWhite]].map(([x, z, r, a, paint]) => {
    const g = new THREE.Group(); group.add(g); add(hullGeo, paint, 0, 0, 0, g); add(new THREE.CylinderGeometry(0.045, 0.06, 8.4, 8), mast, 0.7, 4.8, 0, g); add(new THREE.CylinderGeometry(0.04, 0.04, 3.4, 8), mast, -1.0, 1.35, 0.1, g).rotation.z = Math.PI / 2;
    add(sail([[0.6, 1.5], [-2.7, 1.5], [0.6, 8.7]]), canvas, 0, 0, 0, g); add(sail([[3.5, 1.05], [0.95, 1.25], [0.85, 7.4]]), canvas, 0, 0, 0, g); add(new THREE.BoxGeometry(2.1, 0.34, 1.15), hullWhite, 0.2, 0.86, 0, g);
    return { g, x, z, r, a };
  });
  const feather = std(0xf6f6f2, 0.8, 0, { emissive: 0xffffff, emissiveIntensity: 0.1 }), beak = std(0xe2702a, 0.6);
  const swanBody = (() => { const g = new THREE.SphereGeometry(1, 20, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * 0.46, y * 0.19 + Math.max(0, -x) ** 2 * 0.17, z * 0.23 * (1 - 0.35 * Math.max(0, -x))); } g.computeVertexNormals(); return g; })();
  const neck = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0.33, 0.04, 0), V3(0.47, 0.18, 0), V3(0.41, 0.36, 0), V3(0.38, 0.52, 0), V3(0.47, 0.61, 0), V3(0.56, 0.57, 0)]), 18, 0.048, 8);
  const swans = [[-20, 17], [-22.4, 18.6], [-17.6, 19.4], [86, 34], [84, 36.4]].map(([x, z], i) => {
    const g = new THREE.Group(); group.add(g); add(swanBody, feather, 0, 0.1, 0, g); add(neck, feather, 0, 0, 0, g); const h = add(new THREE.SphereGeometry(0.066, 12, 10), feather, 0.56, 0.575, 0, g); h.scale.x = 1.3; const b = add(new THREE.ConeGeometry(0.03, 0.13, 8), beak, 0.69, 0.555, 0, g); b.rotation.z = -Math.PI / 2 - 0.2;
    return { g, x, z, a: i * 1.9, v: 0.12 };
  });

  /* ---------- The wash: a ribbon laid along the way the stern came ---------- */
  const MAX = 110, wake = [], wg = keep(new THREE.BufferGeometry()), wp = new Float32Array(MAX * 6), wa = new Float32Array(MAX * 8), wi = [];
  for (let i = 0; i < MAX - 1; i++) wi.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  wg.setAttribute('position', new THREE.BufferAttribute(wp, 3).setUsage(THREE.DynamicDrawUsage)); wg.setAttribute('info', new THREE.BufferAttribute(wa, 4).setUsage(THREE.DynamicDrawUsage)); wg.setIndex(wi);
  const foamHead = SKY_GLSL + 'uniform sampler2D tWater; uniform float t;';
  const wakeMat = keep(new THREE.ShaderMaterial({ uniforms: { ...sky, tWater: U.tWater, t: U.t }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 info; varying vec4 vI; varying vec2 vP; void main() { vI = info; vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: foamHead + `varying vec4 vI; varying vec2 vP;                    // across -1..1, half width, age, strength
      void main() {
        float m = abs(vI.x) * vI.y, n = texture2D(tWater, vP * 0.55 + t * 0.01).r * 0.6 + texture2D(tWater, vP.yx * 1.7 - t * 0.014).g * 0.55, big = texture2D(tWater, vP * 0.11).r;
        float churn = exp(-pow(m / (0.95 + 0.13 * vI.z) * (0.8 + 0.5 * big), 2.0)) * exp(-vI.z / 5.0) * smoothstep(0.0, 0.35, vI.z);
        float arm = exp(-pow((abs(vI.x) - 0.86) * vI.y / (0.28 + 0.045 * vI.z), 2.0)) * exp(-vI.z / 9.0) * 0.62;
        float a = smoothstep(0.80 - 0.40 * churn, 1.16 - 0.32 * churn, n + churn * 0.16) * churn * 0.9 + smoothstep(0.52, 0.86, n * 0.8 + big * 0.3) * arm;
        a += churn * 0.10; a *= vI.w * smoothstep(1.0, 0.9, abs(vI.x));
        gl_FragColor = vec4(fromPhoto(vec3(0.80, 0.87, 0.88) * tint + low * 0.2), clamp(a, 0.0, 0.8));
      }` }));
  const ribbon = new THREE.Mesh(wg, wakeMat); ribbon.frustumCulled = false; ribbon.renderOrder = 1; group.add(ribbon);

  let last = null, clock = 0;
  function trail(b, dt) {
    clock += dt; const sx = b.x + Math.cos(b.psi) * (hull[0] + 0.1), sz = b.z + Math.sin(b.psi) * (hull[0] + 0.1);
    if (!last || Math.hypot(sx - last.x, sz - last.z) > 0.55) { last = { x: sx, z: sz, a: b.psi, t: clock, s: Math.min(1, Math.abs(b.u) / 2.4) ** 1.3 * 0.75 + Math.min(1, Math.abs(b.power)) * 0.25 * Math.min(1, Math.abs(b.u) + 0.3) }; wake.unshift(last); if (wake.length > MAX - 1) wake.pop(); }
    const list = [{ x: sx, z: sz, a: b.psi, t: clock, s: wake[0].s }, ...wake]; let n = 0;
    for (const w of list) {
      const age = clock - w.t, half = hull[2] * 0.77 + Math.min(age, 16) * 0.62, nx = -Math.sin(w.a), nz = Math.cos(w.a), y = 0.035;
      for (const s of [-1, 1]) { wp.set([w.x + nx * half * s, y, w.z + nz * half * s], n * 3); wa.set([s, half, age, w.s * Math.max(0, 1 - age / 24)], n * 4); n++; }
    }
    wg.setDrawRange(0, Math.max(0, (list.length - 1) * 6)); wg.attributes.position.needsUpdate = wg.attributes.info.needsUpdate = true;
  }

  /* ---------- Mooring lines: from the cleats of the boat to the nearest bollards, hanging a little ---------- */
  const rope = std(0xe8e2d2, 0.9), RN = 22, RV = 7, ropes = [0, 1].map(() => { const g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((RN + 1) * RV * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((RN + 1) * RV * 3), 3).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < RN; i++) for (let j = 0; j < RV - 1; j++) { const a = i * RV + j; ix.push(a, a + RV, a + 1, a + 1, a + RV, a + RV + 1); } g.setIndex(ix); const m = add(g, rope); m.frustumCulled = false; m.visible = false; return m; });
  const from = new THREE.Vector3(), to = new THREE.Vector3(), at = new THREE.Vector3(), ahead = new THREE.Vector3(), side = new THREE.Vector3(), over = new THREE.Vector3(), UP = V3(0, 1, 0); let hold = 1;
  const string = (m, slack) => { const P = m.geometry.attributes.position, Q = m.geometry.attributes.normal; for (let i = 0; i <= RN; i++) { const k = i / RN; at.lerpVectors(from, to, k); at.y = Math.max(-0.05, at.y - slack * 4 * k * (1 - k)); ahead.subVectors(to, from); ahead.y -= slack * 4 * (1 - 2 * k); ahead.normalize(); side.crossVectors(ahead, UP).normalize(); over.crossVectors(side, ahead); for (let j = 0; j < RV; j++) { const a = j / (RV - 1) * 6.28319, c = Math.cos(a), s = Math.sin(a), nx = side.x * c + over.x * s, ny = side.y * c + over.y * s, nz = side.z * c + over.z * s; P.setXYZ(i * RV + j, at.x + nx * 0.013, at.y + ny * 0.013, at.z + nz * 0.013); Q.setXYZ(i * RV + j, nx, ny, nz); } } P.needsUpdate = Q.needsUpdate = true; };

  const lampLight = (dark) => { lampOn.emissiveIntensity = dark ? 3.2 : 0.6; canvas.emissiveIntensity = dark ? 0.02 : 0.12; feather.emissiveIntensity = dark ? 0.02 : 0.1; };
  return {
    group, buoys, swans, foamHead, sky, lampLight,
    setNext(i) { buoys.forEach((b, k) => b.paint(k < i ? done : orange)); arrow.visible = i < buoys.length; this.next = i; },
    next: 0, tied: true, castOff() { this.tied = false; },
    /* on: tied up. Thrown and taken in within a second; the boat's cleats are given in its own metres */
    moor(on, cleats, boatRoot, dt, boat) {
      hold += ((on ? 1 : 0) - hold) * Math.min(1, dt * (on ? 3 : 5)); if (hold < 0.02) { ropes.forEach((m) => (m.visible = false)); return; }
      group.updateMatrixWorld(); boatRoot.updateMatrixWorld(); const turned = Math.cos(boat.psi) < 0;
      cleats.forEach((c, i) => {
        from.copy(c); if (turned) from.z = -from.z; from.applyMatrix4(boatRoot.matrixWorld); group.worldToLocal(from); let best = 1e9; for (const x of BOLLARDS) { const d = Math.abs(x - from.x) + ((x < from.x) === ((i === 0) !== turned) ? 0 : 6); if (d < best) { best = d; to.set(x, Y + 0.27, J.z1 - 0.3); } }
        to.lerp(from, 1 - hold); ropes[i].visible = true; string(ropes[i], 0.10 * hold + 0.02 * from.distanceTo(to));
      });
    },
    reset() { wake.length = 0; last = null; this.tied = true; hold = 1; },
    update(dt, t, boat) {
      for (const b of buoys) {                                            // pushed aside by the boat, back on its anchor
        b.vx += (-b.dx * 0.5 - b.vx * 0.9) * dt; b.vz += (-b.dz * 0.5 - b.vz * 0.9) * dt; b.dx += b.vx * dt; b.dz += b.vz * dt;
        const x = b.x + b.dx, z = b.z + b.dz, h = lake.heave(x, z); b.g.position.set(x, h * 2.4, z); b.g.rotation.set(0.06 * Math.sin(t * 1.3 + b.x) + b.vz * 0.2, 0, 0.07 * Math.sin(t * 1.1 + b.z) - b.vx * 0.2); b.flag.rotation.y = 0.25 * Math.sin(t * 3 + b.x);
      }
      if (arrow.visible) { const b = buoys[this.next]; arrow.position.set(b.x + b.dx, 4.3 + 0.35 * Math.sin(t * 2.6), b.z + b.dz); arrow.rotation.y = t * 0.9; }
      for (const s of sailors) { s.a += dt * 1.9 / s.r; const x = s.x + Math.cos(s.a) * s.r, z = s.z + Math.sin(s.a) * s.r * 0.6; const dx = -Math.sin(s.a), dz = Math.cos(s.a) * 0.6; s.g.position.set(x, lake.heave(x, z) * 1.5, z); s.g.rotation.set(0.13 + 0.02 * Math.sin(t * 0.8 + s.r), -Math.atan2(dz, dx), 0, 'YXZ'); }
      for (const s of swans) {
        const dx = s.x - boat.x, dz = s.z - boat.z, d = Math.hypot(dx, dz), scared = s.scared = d < 13; const want = scared ? Math.atan2(dz, dx) : s.a + Math.sin(t * 0.11 + s.z) * 0.02;
        let turn = want - s.a; turn -= Math.round(turn / 6.2832) * 6.2832; s.a += turn * Math.min(1, dt * 1.6); s.v += ((scared ? 1.5 : 0.10) - s.v) * Math.min(1, dt * 1.2);
        const x = s.x + Math.cos(s.a) * s.v * dt, z = s.z + Math.sin(s.a) * s.v * dt; if (LAND.some((l) => inland(l, x, z) < 1.1)) s.a += dt * 2; else { s.x = x; s.z = z; }
        s.g.position.set(s.x, lake.heave(s.x, s.z), s.z); s.g.rotation.y = -s.a;
      }
      trail(boat, dt);
    },
    dispose() { group.removeFromParent(); own.forEach((x) => x.dispose?.()); },
  };
}

function canvasTex(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
