/* =========================================================================
   Phones and tablets: pictures on the boat take a quarter of the graphics memory. The download stays the small
   jpg/webp; once it is on the graphics chip, the chip itself packs it (ASTC 4×4, which every phone of today draws
   directly), one picture at a time while nothing moves. Every packed picture is measured against its original,
   and where a difference could be seen the original stays.
   Also: pictures of choices no longer on the boat leave the graphics memory (KEEP of them stay ready).
   ========================================================================= */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const KEEP = 4, SMALLEST = 256;                // nothing to gain below
const GOOD = { mean: 2.6, worst: 9 };          // error in steps of 255: over the picture, in its worst 1% of squares

const VERT = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';
const READ = `precision highp float; precision highp int; uniform highp sampler2D map; uniform int lod; uniform bool srgb;
  vec3 at(ivec2 p) { vec3 c = texelFetch(map, min(p, textureSize(map, lod) - 1), lod).rgb; return srgb ? mix(1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))) : c; }`;
/* One square of 4×4 pixels → 128 bits: two colours (8 bits each) and for every pixel where it lies between them (8 steps) */
const PACK = `${READ} layout(location = 0) out highp uvec4 bits;
  void main() {
    ivec2 o = ivec2(gl_FragCoord.xy) * 4; vec3 c[16], mid = vec3(0.0);
    for (int i = 0; i < 16; i++) { c[i] = at(o + ivec2(i & 3, i >> 2)) * 255.0; mid += c[i] / 16.0; }
    mat3 m = mat3(0.0); for (int i = 0; i < 16; i++) { vec3 d = c[i] - mid; m += outerProduct(d, d); }
    vec3 axis = vec3(0.577); for (int i = 0; i < 8; i++) { vec3 n = m * axis; float l = length(n); if (l < 1e-4) break; axis = n / l; }
    if (dot(axis, vec3(1.0)) < 0.0) axis = -axis;
    float lo = 1e9, hi = -1e9; for (int i = 0; i < 16; i++) { float t = dot(c[i] - mid, axis); lo = min(lo, t); hi = max(hi, t); }
    vec3 a = mid + axis * lo, b = mid + axis * hi; float w[16]; vec3 bestA = a, bestB = b; float best = 1e18;
    for (int pass = 0; pass < 3; pass++) {
      vec3 A = floor(clamp(a, 0.0, 255.0) + 0.5), B = floor(clamp(b, 0.0, 255.0) + 0.5), d = B - A; float dd = max(dot(d, d), 1e-4), err = 0.0;
      float aa = 0.0, ab = 0.0, bb = 0.0; vec3 ca = vec3(0.0), cb = vec3(0.0);
      for (int i = 0; i < 16; i++) {
        float q = floor(clamp(dot(c[i] - A, d) / dd, 0.0, 1.0) * 7.0 + 0.5), t = (q * 9.0 + (q > 3.5 ? 1.0 : 0.0)) / 64.0; vec3 e = c[i] - mix(A, B, t); err += dot(e, e);
        float s = 1.0 - t; aa += s * s; ab += s * t; bb += t * t; ca += s * c[i]; cb += t * c[i];
      }
      if (err < best) { best = err; bestA = A; bestB = B; }
      float det = aa * bb - ab * ab; if (abs(det) < 1e-3) break;
      a = (ca * bb - cb * ab) / det; b = (cb * aa - ca * ab) / det;                      // the two colours that fit these steps best
    }
    uvec3 A = uvec3(bestA), B = uvec3(bestB);
    if (B.r + B.g + B.b < A.r + A.g + A.b) { uvec3 k = A; A = B; B = k; }               // the order has a meaning in this format
    vec3 d = vec3(B) - vec3(A); float dd = max(dot(d, d), 1e-4);
    // 4×4 steps of 3 bits, one pair of colours, plain RGB
    bits = uvec4(0x10053u, 0u, 0u, 0u);
    uint v[6]; v[0] = A.r; v[1] = B.r; v[2] = A.g; v[3] = B.g; v[4] = A.b; v[5] = B.b;
    for (int i = 0; i < 6; i++) { int p = 17 + i * 8, s = p & 31; if (p < 32) { bits.x |= v[i] << s; if (s > 24) bits.y |= v[i] >> (32 - s); } else { bits.y |= v[i] << s; if (s > 24) bits.z |= v[i] >> (32 - s); } }
    for (int i = 0; i < 16; i++) {
      uint q = uint(floor(clamp(dot(c[i] - vec3(A), d) / dd, 0.0, 1.0) * 7.0 + 0.5));
      for (int k = 0; k < 3; k++) if (((q >> k) & 1u) == 1u) { int p = 127 - (i * 3 + k); if (p >= 96) bits.w |= 1u << (p - 96); else bits.z |= 1u << (p - 64); }
    }
  }`;
/* The packed picture against the original, per square: root of the mean squared error, × 8 */
const TEST = `${READ} uniform highp sampler2D packed; layout(location = 0) out vec4 o;
  vec3 raw(vec3 c) { return srgb ? mix(1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))) : c; }
  void main() { ivec2 p = ivec2(gl_FragCoord.xy) * 4, end = textureSize(map, 0) - 1; float e = 0.0;
    for (int i = 0; i < 16; i++) { ivec2 q = min(p + ivec2(i & 3, i >> 2), end); vec3 d = at(q) - raw(texelFetch(packed, q, 0).rgb); e += dot(d, d) / 48.0; }
    o = vec4(min(sqrt(e) * 8.0, 1.0)); }`;

const packedNow = new WeakSet();
/* A copy of a packed texture as a plain one again (src/ar/model.js bakes its own pictures) */
export function plain(t) {
  if (!packedNow.has(t.source) || t.format === THREE.RGBAFormat) return t;
  t.isCompressedTexture = false; t.format = THREE.RGBAFormat; t.mipmaps = []; t.generateMipmaps = true; return t;
}

export function createSqueeze(stage) {
  const r = stage.renderer, gl = r.getContext();
  const can = !!gl.getExtension('WEBGL_compressed_texture_astc') && !!gl.getExtension('EXT_color_buffer_float');
  const quad = (fragmentShader, more) => new FullScreenQuad(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { map: { value: null }, lod: { value: 0 }, srgb: { value: false }, ...more } }));
  const packQuad = quad(PACK), testQuad = quad(TEST, { packed: { value: null } });
  const done = new WeakMap(), unused = new Map(), report = [];                       // texture source → what came of it
  let working = false, dead = false;

  /* What is drawn into `target`, without making the page wait for the graphics chip */
  async function readBack(target, out, format, type) {
    const buf = gl.createBuffer(), was = r.getRenderTarget(); r.setRenderTarget(target);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, out.byteLength, gl.STREAM_READ);
    gl.readPixels(0, 0, target.width, target.height, format, type, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); r.setRenderTarget(was);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    for (let n = 0; n < 400; n++) { await new Promise((ok) => setTimeout(ok, 8)); const s = gl.clientWaitSync(sync, 0, 0); if (s !== gl.TIMEOUT_EXPIRED) break; }
    gl.deleteSync(sync); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(buf);
  }
  const drawTo = (q, target) => { const was = r.getRenderTarget(); r.setRenderTarget(target); q.render(r); r.setRenderTarget(was); };

  async function pack(t) {
    const W = t.image.width, H = t.image.height, srgb = t.colorSpace === THREE.SRGBColorSpace, mipmaps = [];
    Object.assign(packQuad.material.uniforms, { map: { value: t }, srgb: { value: srgb } });
    for (let lod = 0, w = W, h = H; ; lod++, w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) {
      const bw = Math.ceil(w / 4), bh = Math.ceil(h / 4), target = new THREE.WebGLRenderTarget(bw, bh, { format: THREE.RGBAIntegerFormat, type: THREE.UnsignedIntType, internalFormat: 'RGBA32UI', depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      const data = new Uint32Array(bw * bh * 4); packQuad.material.uniforms.lod.value = lod;
      drawTo(packQuad, target); await readBack(target, data, gl.RGBA_INTEGER, gl.UNSIGNED_INT); target.dispose();
      if (dead) return null;
      mipmaps.push({ data: new Uint8Array(data.buffer), width: w, height: h }); if (w === 1 && h === 1) break;
    }
    const trial = new THREE.CompressedTexture([mipmaps[0]], W, H, THREE.RGBA_ASTC_4x4_Format); trial.colorSpace = t.colorSpace; trial.minFilter = trial.magFilter = THREE.NearestFilter; trial.needsUpdate = true;
    const target = new THREE.WebGLRenderTarget(Math.ceil(W / 4), Math.ceil(H / 4), { depthBuffer: false }), err = new Uint8Array(target.width * target.height * 4);
    Object.assign(testQuad.material.uniforms, { map: { value: t }, srgb: { value: srgb }, packed: { value: trial } });
    drawTo(testQuad, target); await readBack(target, err, gl.RGBA, gl.UNSIGNED_BYTE); target.dispose(); trial.dispose();
    const count = new Uint32Array(256); let sum = 0, n = err.length / 4; for (let i = 0; i < err.length; i += 4) { count[err[i]]++; sum += (err[i] / 8) ** 2; }
    let worst = 255; for (let left = n * 0.01; worst > 0 && (left -= count[worst]) > 0;) worst--;
    return { mipmaps, mean: Math.sqrt(sum / n), worst: worst / 8 };
  }

  /* Every picture on the boat: source → its textures, and if it is on a part in sight */
  function pictures() {
    const all = new Map();
    stage.boatRoot.traverse((o) => {
      if (!o.material) return; let seen = true; for (let p = o; p; p = p.parent) seen &&= p.visible;
      for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap']) {
        const t = m[k]; if (!t?.image?.width || t.isCanvasTexture || t.isVideoTexture || t.isRenderTargetTexture) continue;
        const e = all.get(t.source) ?? { textures: new Set(), seen: false, clear: false }; all.set(t.source, e);
        e.textures.add(t); e.seen ||= seen; e.clear ||= m.transparent || m.alphaTest > 0 || m.transmission > 0;
      }
    });
    return all;
  }
  const loaded = (t) => !!r.properties.get(t).__webglTexture;

  /* Called at rest. Does one picture a time; true: there is more to do */
  async function step() {
    if (working || dead) return false; working = true;
    try {
      const all = pictures();
      for (const [s, e] of all) { if (e.seen) unused.delete(s); else if ([...e.textures].some(loaded)) unused.set(s, e.textures); }
      for (const [s, ts] of unused) { if (unused.size <= KEEP) break; for (const t of ts) t.dispose(); unused.delete(s); }
      if (!can) return false;
      for (const [s, e] of all) {
        if (!e.seen || e.clear || done.has(s)) continue;
        const t = [...e.textures].find((x) => loaded(x) && !x.isCompressedTexture); if (!t || Math.min(t.image.width, t.image.height) < SMALLEST) continue;
        const p = await pack(t); if (!p || dead) return false;
        if (!pictures().has(s)) { t.dispose(); return true; }                            // another boat was chosen meanwhile
        const ok = p.mean <= GOOD.mean && p.worst <= GOOD.worst; done.set(s, ok);
        report.push({ name: (t.name || t.image.src || '').slice(-50), size: [t.image.width, t.image.height], mean: +p.mean.toFixed(2), worst: +p.worst.toFixed(1), ok });
        if (ok) { packedNow.add(s); for (const x of e.textures) { x.isCompressedTexture = true; x.format = THREE.RGBA_ASTC_4x4_Format; x.mipmaps = p.mipmaps; x.generateMipmaps = false; x.needsUpdate = true; } stage.invalidate(1); }
        return true;
      }
      return false;
    } catch (err) { console.warn('[squeeze]', err); dead = true; return false; } finally { working = false; }
  }
  return { step, report, can, stop() { dead = true; } };
}
