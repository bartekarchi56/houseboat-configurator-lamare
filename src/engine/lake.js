/* =========================================================================
   Lake: the boat on real water, live. A body of water, not a sheet:
   - a surface with waves (vertex waves near the boat, finer ripples in the shader)
   - what is under it: the floats and the lake bed seen by a ray bent at the surface, dimmed
     on the way by ABSORB (colour taken away) and SCATTER (the lake's own green, given back)
     per metre: two separate settings, so the water gets neither milky nor black
   - the sun reaching the bed as a moving net of light, soft shade under the boat
   - sky, shore and boat mirrored on top (Fresnel), glare and glitter capped
   Images: assets/lake/ (scripts/lake). Everything is drawn opaque, so it shows through the windows too.
   ========================================================================= */
import * as THREE from 'three';

const BASE = new URL('../../assets/lake/', import.meta.url).href;
const UNDER = 2;                                   // render layer of the parts that reach below the surface
/* Times of the day: tint of the sky picture, light on the lake, sun on the water, the warm band at the horizon, the glow around the setting sun */
export const SUNSET_AT = [0.881, 0.12, 0.457];                          // low over the bow, lake frame
const TIMES = {
  day: { tint: [1, 1, 1], light: 1, sun: 1, low: [0, 0, 0], burn: [0, 0, 0], sunCol: [1, 0.95, 0.86] },
  sunset: { tint: [0.62, 0.53, 0.56], light: 0.5, sun: 1.5, low: [0.30, 0.13, 0.03], burn: [0.62, 0.34, 0.10], sunCol: [1, 0.62, 0.30], shine: 1.3 },
  evening: { tint: [0.13, 0.18, 0.31], light: 0.16, sun: 0.12, low: [0.13, 0.075, 0.06], burn: [0.12, 0.06, 0.02], sunCol: [0.75, 0.85, 1], shine: 2.6 },
};

/* Direction → colour of the sky or the shore, as the scene value that the output tone mapping
   (ACES filmic, exposure `ex`) turns back into the picture's own colour */
export const SKY_GLSL = `
  uniform sampler2D tSky, tShore; uniform float ex; uniform vec3 tint, low, burn;
  uniform vec4 pose;                                                 // test drive: where the boat is on the lake (x, z) and its heading (cos, sin). The boat stays put, the lake moves
  vec2 toLake(vec2 b) { return vec2(pose.z * b.x - pose.w * b.y, pose.w * b.x + pose.z * b.y); }
  vec2 toBoat(vec2 w) { return vec2(pose.z * w.x + pose.w * w.y, pose.z * w.y - pose.w * w.x); }
  float fitInv(float y) {
    y = min(y, 0.97);
    float a = 0.983729 * y - 1.0, b = 0.432951 * y - 0.0245786, c = 0.238081 * y + 0.000090537;
    return max(0.0, (-b - sqrt(max(0.0, b * b - 4.0 * a * c))) / (2.0 * a));
  }
  vec3 fromPhoto(vec3 c) {
    mat3 OI = mat3(0.643038, 0.059269, 0.005962, 0.311187, 0.931436, 0.063929, 0.045775, 0.009295, 0.930118);
    mat3 II = mat3(1.764741, -0.147028, -0.036337, -0.675778, 1.160252, -0.162436, -0.088963, -0.013224, 1.198773);
    vec3 v = OI * c; v = vec3(fitInv(v.r), fitInv(v.g), fitInv(v.b));
    return max(II * v, 0.0) * (0.6 / ex);
  }
  vec3 skyAt(vec3 d, float blur) {                                  // image centre = -Z, right = +X
    d.xz = toLake(d.xz);
    float el = degrees(asin(clamp(d.y, -1.0, 1.0))), az = 0.5 + atan(d.x, -d.z) / 6.2831853;
    vec3 c = texture2D(tSky, vec2(az, clamp((el - 2.34) / 87.66, 0.001, 0.999))).rgb;
    c = c * tint + low * exp(-max(el, 0.0) / 9.0);
    if (burn.r > 0.0) {                                             // where the sun goes down
      vec3 sd = normalize(vec3(${SUNSET_AT.map((x) => x.toFixed(3)).join(', ')})); float side = max(dot(normalize(d.xz + 1e-5), normalize(sd.xz)), 0.0), at = max(dot(d, sd), 0.0);
      c += burn * (0.75 * pow(side, 5.0) * exp(-max(el, 0.0) / 12.0) + 0.9 * pow(at, 60.0)) + vec3(1.0, 0.85, 0.6) * smoothstep(0.99975, 0.99988, at) * step(0.4, burn.r);
      c = min(c, vec3(0.97));
    }
    float v = clamp((el + 0.25) / 4.0, 0.004, 0.996), k = az * 4.0, row = min(3.0, floor(k));
    if (el < 3.75) {
      vec4 s = texture2D(tShore, vec2(k - row, (3.0 - row + v) / 4.0), blur);
      c = mix(c, s.rgb * tint, s.a);
    }
    return fromPhoto(c);
  }`;

const SKY_VERT = 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww * vec4(1.0, 1.0, 0.99999, 1.0); }';
const SKY_FRAG = SKY_GLSL + 'varying vec3 vD; void main() { gl_FragColor = vec4(skyAt(normalize(vD), 0.0), 1.0); }';

const SWELL = [[0.62, 0.78, 5.2, 0.011, 0], [-0.35, 0.94, 3.1, 0.007, 1.7], [0.97, 0.25, 2.1, 0.0045, 4.1], [0.12, -0.99, 1.4, 0.0028, 2.6]];     // direction x z, length, height, phase
const WAVES = `
  uniform float t;
  // four long, low waves: height and slope
  vec3 swell(vec2 p) {
    vec3 r = vec3(0.0);
    ${SWELL
    .map(([x, z, len, h, ph]) => { const k = 2 * Math.PI / len; return `{ float a = dot(p, vec2(${(x * k).toFixed(4)}, ${(z * k).toFixed(4)})) - t * ${Math.sqrt(9.81 * k).toFixed(4)} + ${ph.toFixed(2)};
      r += vec3(sin(a) * ${h.toFixed(4)}, vec2(${(x * k * h).toFixed(5)}, ${(z * k * h).toFixed(5)}) * cos(a)); }`; }).join('\n')}
    return r;
  }`;

const WATER_VERT = WAVES + `
  uniform vec4 pose;
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    float d = distance(w.xz, cameraPosition.xz);
    w.y += swell(pose.xy + vec2(pose.z * w.x - pose.w * w.z, pose.w * w.x + pose.z * w.z)).x * (1.0 - smoothstep(25.0, 60.0, d));
    vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const WATER_FRAG = SKY_GLSL + WAVES + `
  varying vec3 vW;
  uniform sampler2D tWater, tMirror, tUnder, tUnderZ;
  uniform mat4 vp, mirrorMat, underInv; uniform vec4 box; uniform vec3 sunDir, absorb, scatter;
  uniform float level, bed, light, glow, sunK, boat, deep; uniform vec3 sunCol; uniform float shine;

  vec2 rip(vec2 uv) { return (texture2D(tWater, uv).rg * 255.0 - 127.5) / 42.0; }
  float net(vec2 p) {                                                // sunlight gathered by the waves
    float a = texture2D(tWater, p * 0.23 + vec2(t * 0.012, t * 0.007)).b, b = texture2D(tWater, p.yx * 0.19 - vec2(t * 0.009, -t * 0.011)).b;
    return min(a, b) * 5.2;
  }
  float shade(vec2 p, float soft) {                                  // 1 in the sun, 0 under the middle of the boat
    vec2 q = abs(p - box.xy) - box.zw; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    return smoothstep(-soft, soft, d);
  }
  void main() {
    vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
    // --- surface: long waves + three layers of ripples, each fading out before it turns to noise
    vec2 wp = pose.xy + toLake(vW.xz);                              // the same spot on the lake
    vec3 sw = swell(wp);
    float n1 = 1.0 / (1.0 + dist * dist / 900.0), n2 = 1.0 / (1.0 + dist * dist / 9000.0);
    vec2 s = sw.yz * n2;
    vec2 g = 0.75 + 0.5 * texture2D(tWater, wp * 0.011 + t * 0.0015).rg;                        // cat's paws: calmer and livelier patches
    s += rip(wp * 0.25 + vec2(-t * 0.055, -t * 0.043)) * 0.030 * n1 * g.x;
    s += rip(mat2(0.8, 0.6, -0.6, 0.8) * wp * 0.103 + vec2(t * 0.019, -t * 0.026)) * 0.026 * n2 * g.y;
    s += rip(mat2(0.3, -0.95, 0.95, 0.3) * wp * 0.031 + vec2(-t * 0.007, t * 0.009)) * 0.022;
    s = toBoat(s);
    vec3 N = normalize(vec3(-s.x, 1.0, -s.y));
    float cosV = max(dot(N, V), 0.02);
    float F = 0.02 + 0.98 * pow(1.0 - cosV, 5.0);
    F *= mix(1.0, 0.72, smoothstep(30.0, 400.0, dist));             // far waves turn their faces to the viewer

    // --- the volume: a ray bent at the surface, to the floats or to the bed
    vec3 R = refract(-V, N, 1.0 / 1.333);
    float hill = texture2D(tWater, wp * 0.013 + 0.31).r + texture2D(tWater, wp.yx * 0.0047).g - 1.0;     // the bed is not flat
    float depth = (level - bed) * (1.0 + 1.1 * hill), len = min(depth / max(-R.y, 0.12), 14.0);
    vec3 B = vW + R * len; vec3 Ls = refract(-sunDir, vec3(0.0, 1.0, 0.0), 1.0 / 1.333);
    float open = shade(B.xz + Ls.xz / Ls.y * (B.y - level), 0.9); vec2 bp = pose.xy + toLake(B.xz); float caus = net(bp);
    float weed = smoothstep(0.42, 0.60, texture2D(tWater, bp.yx * 0.021 + 0.6).g * 0.6 + texture2D(tWater, bp * 0.09).r * 0.4);
    vec3 sand = mix(vec3(0.30, 0.27, 0.19), vec3(0.045, 0.06, 0.03), weed * 0.85);
    vec3 down = exp(-absorb * depth * 1.15);                         // sunlight on its way to the bed
    vec3 seen = sand * down * light * (0.35 + 1.1 * open * mix(1.0, caus, 0.42));
    float near = shade(vW.xz, 0.5);
    if (deep > 0.5 && (near < 1.0 || dist < 45.0)) {
      // where the straight ray meets a part, then once more along the bent one
      vec4 c = vp * vec4(vW, 1.0); vec2 uv = c.xy / c.w * 0.5 + 0.5;
      float L = 0.0; vec3 P; bool hit = false;
      for (int i = 0; i < 2; i++) {
        float z = texture2D(tUnderZ, uv).r;
        vec4 q = underInv * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); P = q.xyz / q.w;
        hit = z < 0.99999 && P.y < level + 0.03 && uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0;
        if (!hit) break;
        L = distance(P, vW);
        if (i == 0) { c = vp * vec4(vW + R * L, 1.0); vec2 u2 = c.xy / c.w * 0.5 + 0.5;
          if (texture2D(tUnderZ, u2).r > 0.99999) break; uv = u2; }
      }
      vec2 px = 1.1 / vec2(textureSize(tUnder, 0)); vec4 u = vec4(0.0);     // alpha: how much of this pixel the part covers
      for (int i = 0; i < 9; i++) u += texture2D(tUnder, uv + px * vec2(float(i % 3) - 1.0, float(i / 3) - 1.0));
      u /= 9.0;
      if (hit && L < len && u.a > 0.02) {
        float dd = max(level - P.y, 0.0);
        vec3 part = u.rgb / u.a * exp(-absorb * dd) * (0.75 + 0.35 * net(P.xz + P.y * 0.7)) * mix(0.55, 1.0, near);
        seen = mix(seen * exp(-(absorb + scatter) * (len - L)), part, u.a); len = mix(len, L, u.a);
      }
    }
    vec3 T = exp(-(absorb + scatter) * len);
    float lit = mix(0.42, 1.0, shade(vW.xz + R.xz * min(len, 1.2) - Ls.xz / Ls.y * 0.8, 1.3));                        // less sun in the water beside and under the boat
    vec3 body = seen * T + scatter / (absorb + scatter) * (1.0 - T) * vec3(0.95, 1.0, 0.85) * glow * light * lit;

    // --- the mirror: sky and shore, smeared upright as calm water does; the boat over it
    vec3 M = reflect(-V, N); M.y = abs(M.y);
    float rough = 0.012 + 0.016 * smoothstep(8.0, 160.0, dist);
    vec3 sky = vec3(0.0);
    for (int i = 0; i < 4; i++) { vec3 m = M; m.y += rough * (float(i) * 0.8); sky += skyAt(normalize(m), 2.0); }
    sky *= 0.25;
    float top = max(sky.r, max(sky.g, sky.b)); sky *= min(1.0, 1.15 * light / ex / max(top, 1e-3) + 0.35);          // no white-out from the glare
    if (boat > 0.5) {
      vec4 pr = mirrorMat * vec4(vW.x, level, vW.z, 1.0); vec2 mv = pr.xy / pr.w;
      vec2 off = vec2(dot(s, normalize(vec2(-V.z, V.x)).xy) * 0.30, dot(s, normalize(V.xz)) * 0.9) * clamp(9.0 / dist, 0.25, 1.0);
      vec4 r = vec4(0.0);
      for (int i = -2; i <= 2; i++) r += texture2D(tMirror, mv + off + vec2(0.0, float(i) * 0.0024));
      r *= 0.2; sky = sky * (1.0 - r.a) + r.rgb * shine;
    }
    vec3 H = normalize(V + sunDir); float sp = pow(max(dot(N, H), 0.0), 900.0) * 6.0 * n2 + pow(max(dot(N, H), 0.0), 140.0) * 0.12;
    sp *= shade(vW.xz + sunDir.xz * 0.5, 0.6);
    gl_FragColor = vec4(mix(body, sky, F) + min(sp, 1.6) * sunK * sunCol / ex, 0.0);      // alpha 0 marks the water for refine() in stage.js; nothing blends with it
  }`;

/* Rings around the boat: 20 cm apart beside it, wider and wider out to the horizon */
function rings() {
  const r = [0]; let x = 0, d = 0.3;
  while (x < 4600) { if (x > 14) d *= 1.13; x += d; r.push(x); }
  const n = 144, pos = [], idx = [];
  for (const q of r) for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; pos.push(Math.cos(a) * q, 0, Math.sin(a) * q); }
  for (let k = 0; k < r.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}

export function createLake({ renderer, scene, camera, boatRoot, lights, high, onReady }) {
  const V3 = (...a) => new THREE.Vector3(...a), u = (value) => ({ value });
  const skyU = { tSky: u(null), tShore: u(null), ex: u(1), tint: u(V3(1, 1, 1)), low: u(V3()), burn: u(V3()), pose: u(new THREE.Vector4(0, 0, 1, 0)) };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    uniforms: skyU, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false }));
  sky.name = 'SYS_Sky'; sky.renderOrder = 20;              // last of the solid things, and the water before it: only what the boat leaves free is worked out
  sky.frustumCulled = false;
  const uni = { ...skyU, t: u(0), tWater: u(null), tMirror: u(null), tUnder: u(null), tUnderZ: u(null),
    vp: u(new THREE.Matrix4()), mirrorMat: u(new THREE.Matrix4()), underInv: u(new THREE.Matrix4()), box: u(new THREE.Vector4(0, 0, 6, 2.5)),
    sunDir: u(V3(0.681, 0.574, 0.454).normalize()), level: u(0.4), bed: u(-2.6), light: u(1), glow: u(0.27), sunK: u(1), sunCol: u(V3(1, 0.95, 0.86)), shine: u(1), boat: u(0), deep: u(0),
    /* per metre, red green blue. ABSORB: more = darker, clearer colour. SCATTER: more = cloudier, lighter */
    absorb: u(V3(0.44, 0.155, 0.135)), scatter: u(V3(0.045, 0.078, 0.088)) };
  const water = new THREE.Mesh(rings(), new THREE.ShaderMaterial({ uniforms: uni, vertexShader: WATER_VERT, fragmentShader: WATER_FRAG }));
  water.name = 'SYS_Lake'; water.frustumCulled = false; water.renderOrder = 10;
  sky.visible = water.visible = false; scene.add(sky, water);

  const target = (depth) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: depth ? 0 : high ? 4 : 0,
    ...(depth && { depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }) });
  const mirror = target(false), under = target(true);
  uni.tMirror.value = mirror.texture; uni.tUnder.value = under.texture; uni.tUnderZ.value = under.depthTexture;
  for (const l of lights) l.layers.enable(UNDER);

  /* ---------- Images: loaded once, when the lake is first wanted ---------- */
  let ready = false, loading = null;
  const image = async (name) => { const i = new Image(); i.src = BASE + name; await i.decode(); return i; };
  const load = () => (loading ??= (async () => {
    try {
      const [a, b, c] = await Promise.all(['sky.jpg', 'shore.webp', 'water.jpg'].map(image));
      const tex = (img, o) => Object.assign(new THREE.Texture(img), { needsUpdate: true, ...o });
      skyU.tSky.value = tex(a, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
      skyU.tShore.value = tex(b, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter });
      // three grey tiles side by side → one tile: slope x, slope z, light net
      const n = c.naturalHeight, k = document.createElement('canvas'); k.width = n * 3; k.height = n;
      const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0);
      const s = g.getImageData(0, 0, n * 3, n).data, d = new Uint8Array(n * n * 4);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; for (let j = 0; j < 3; j++) d[o + j] = s[(y * n * 3 + x + j * n) * 4]; d[o + 3] = 255; }
      const w = new THREE.DataTexture(d, n, n); w.wrapS = w.wrapT = THREE.RepeatWrapping; w.magFilter = THREE.LinearFilter;
      w.minFilter = THREE.LinearMipmapLinearFilter; w.generateMipmaps = true; w.anisotropy = high ? 8 : 2; w.needsUpdate = true; uni.tWater.value = w;
      ready = true; onReady?.();
    } catch (err) { loading = null; console.warn('[lake] images missing, staying in the studio', err); }
  })());

  /* ---------- The boat in the water ---------- */
  let glass = null, dim = [], below = [];
  const darkGlass = new THREE.MeshStandardMaterial({ color: 0x0b1114, roughness: 0.12, metalness: 0, envMapIntensity: 0.25 });
  const isGlass = (m) => m.transmission > 0 || /szk|glass|glaz/i.test(m.name);
  const _b = new THREE.Box3();
  function scan() {                                                   // which parts are glass, which reach under the surface
    glass = []; below = []; const mats = new Set();
    boatRoot.updateMatrixWorld(true);
    boatRoot.traverse((o) => {
      if (!o.isMesh) return;
      const list = [].concat(o.material); list.forEach((m) => { if (m && 'envMapIntensity' in m) mats.add(m); });
      if (!Array.isArray(o.material) && isGlass(o.material)) glass.push(o);
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      _b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      if (_b.min.y < uni.level.value - 0.01) { o.layers.enable(UNDER); below.push(o); } else o.layers.disable(UNDER);
    });
    dim = [...mats];
  }
  const vcam = new THREE.PerspectiveCamera(), ucam = new THREE.PerspectiveCamera(), size = new THREE.Vector2();
  const plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), look = V3(), flip = (v) => { v.y = 2 * uni.level.value - v.y; return v; };
  const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  /* Before a frame: the boat mirrored in the surface and its parts below it. `changed`: boat or camera
     moved since the last time (a frame where only the water moves uses the pictures it has). */
  let stale = true, under3d = true, share = 1;
  function update({ w, h, exposure, interior, changed = true, boat = true }) {
    skyU.ex.value = exposure;
    uni.vp.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    uni.boat.value = interior ? 0 : 1; uni.deep.value = interior || !under3d ? 0 : 1;
    if (interior) { stale = true; return; }
    if (!changed && !stale) return;
    if (boat || stale || !glass) scan(); stale = false;
    const k = (high ? 0.6 : 0.5) * share, W = Math.max(4, Math.round(w * k)), H = Math.max(4, Math.round(h * k));
    mirror.setSize(W, H); if (under3d) under.setSize(W, H);          // not while it is left out: its depth picture would keep the old size
    const keep = { t: renderer.getRenderTarget(), bg: scene.background, a: renderer.getClearAlpha(), sky: sky.visible, water: water.visible };
    renderer.getClearColor(_c); sky.visible = water.visible = false; scene.background = null; renderer.setClearColor(0x000000, 0);
    camera.updateMatrixWorld();
    // 1. mirrored camera, nothing under the surface (near plane laid on it)
    look.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
    vcam.position.copy(flip(V3().copy(camera.position))); vcam.up.set(0, -1, 0); vcam.lookAt(flip(look));
    vcam.projectionMatrix.copy(camera.projectionMatrix); vcam.updateMatrixWorld(); vcam.matrixWorldInverse.copy(vcam.matrixWorld).invert();
    uni.mirrorMat.value.copy(BIAS).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);
    plane.setComponents(0, 1, 0, -uni.level.value).applyMatrix4(vcam.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const p = vcam.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    clip.multiplyScalar(2 / clip.dot(q)); p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1; p[14] = clip.w;
    vcam.projectionMatrixInverse.copy(vcam.projectionMatrix).invert();
    // the underside of the deck gets light from dark water, not from the bright studio floor
    const env = dim.map((m) => m.envMapIntensity), was = glass.map((o) => o.material), hg = lights.filter((l) => l.isHemisphereLight).map((l) => [l, l.groundColor.getHex()]);
    dim.forEach((m) => (m.envMapIntensity *= 0.3)); glass.forEach((o) => (o.material = darkGlass)); hg.forEach(([l]) => l.groundColor.set(0x0c1418));
    renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, vcam);
    glass.forEach((o, i) => (o.material = was[i]));
    // 2. the parts under water, from the real camera
    if (under3d) { renderer.setRenderTarget(under); renderer.clear(); }
    if (under3d && below.length) {
      ucam.copy(camera, false); ucam.near = camera.near; ucam.far = 120; ucam.matrixAutoUpdate = false; ucam.matrix.copy(camera.matrixWorld); ucam.matrixWorld.copy(camera.matrixWorld);
      ucam.matrixWorldInverse.copy(camera.matrixWorldInverse); ucam.updateProjectionMatrix(); ucam.layers.set(UNDER);
      uni.underInv.value.multiplyMatrices(ucam.matrixWorld, ucam.projectionMatrixInverse);
      renderer.render(scene, ucam);
    }
    dim.forEach((m, i) => (m.envMapIntensity = env[i])); hg.forEach(([l, c]) => l.groundColor.setHex(c));
    renderer.setRenderTarget(keep.t); renderer.setClearColor(_c, keep.a); scene.background = keep.bg; sky.visible = keep.sky; water.visible = keep.water;
  }
  const _c = new THREE.Color();

  return {
    load, update, sky, water, uniforms: uni,
    get ready() { return ready; },
    show(on) { sky.visible = water.visible = on; stale = true; if (on) load(); },
    setLevel(y) { uni.level.value = y; water.position.y = y; uni.bed.value = y - 3.6; stale = true; },
    setBoat(box) { const s = box.getSize(V3()), c = box.getCenter(V3()); uni.box.value.set(c.x, c.z, s.x / 2 - 0.5, s.z / 2 - 0.3); water.position.x = c.x; water.position.z = c.z; stale = true; },
    setTime(name) { const d = TIMES[name]; for (const k of ['tint', 'low', 'burn', 'sunCol']) uni[k].value.set(...d[k]); uni.light.value = d.light; uni.shine.value = d.shine ?? 1; uni.sunK.value = d.sun; stale = true; },
    /* Test drive (src/drive): seen from the wheel nothing under water matters, and the mirror can be smaller */
    lighten(on, size = 1) { under3d = !on; share = size; stale = true; },
    level: () => uni.level.value,
    /* Height of the long waves at a spot on the lake, the same formula as in the shader */
    heave(x, z) { const T = uni.t.value; let y = 0; for (const [dx, dz, len, h, ph] of SWELL) { const k = 2 * Math.PI / len; y += Math.sin((x * dx + z * dz) * k - T * Math.sqrt(9.81 * k) + ph) * h; } return y; },
    /* seconds of water time */
    step(dt) { uni.t.value += dt; },
  };
}
