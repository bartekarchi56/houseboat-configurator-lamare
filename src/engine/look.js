/* =========================================================================
   Rich look (off with ?look=plain): real sunlight, baked room light and surface detail
   1. Light volume: assets/look/<model>.light.bin.gz holds, for a grid of points in and around the
      boat, the light arriving from six directions (sky, water and sun bounced around the rooms),
      made by scripts/look/bake.js. It replaces the even studio light on every surface.
   2. Window glass on the lake mirrors the lake's own sky, trees and water; the environment map is a
      photo studio, whose softbox stood in the panes as a bright round grid.
   3. Surface detail: fabric, leather, oak and plaster drawn in world space (no UVs needed) on
      materials that have no texture of their own (scripts/look/make_textures.py).
   ========================================================================= */
import * as THREE from 'three';
import { fresh } from '../files.js';
import { SKY_GLSL } from './lake.js';
import { SEEN, SEEN_GLSL } from './onepass.js';
import { LED_LINES, LED_COLOR, ledLines, ledStrips } from './leds.js';

// A compiled surface keeps the values it was built with. Mirrors are made anew when more parts of a boat arrive, so the
// number of its mirror is part of a surface's key: with the old one it would show the thrown-away picture, flat black.
const ids = new WeakMap(); let lastId = 0;
const idOf = (o) => { if (!ids.has(o)) ids.set(o, ++lastId); return ids.get(o); };

export const SUN_DIR = new THREE.Vector3(0.681, 0.42, 0.454).normalize();   // low sun over the bow, as the lake
export const LIGHT = { sun: 6.2, sunColor: 0xffeedb };                      // same numbers in scripts/look/bake.js

/* name → detail: [texture, tiles per metre, bump, tone, roughness] */
const DETAIL = [
  [/^Tkanina|MAT_Sofa/i, ['fabric', 7, 0.8, 1.0, 0.95]],
  [/^INT_Bedding|^INT_Accent|^Tkanina - 02/, ['fabric', 11, 0.45, 0.35, 0.95]],
  [/^MAT_Chair/, ['leather', 9, 0.45, 0.3, 0.7]],
  [/^INT_Oak|INT_Coffee|Wood_Light/i, ['oak', 1.7, 0.35, 0.9, 0.5]],
  [/^Tynk|^Beton|^Farba - Królewski|^MAT_Ceiling/, ['plaster', 2.2, 0.5, 1.0, 0.93]],
  [/^MAT_Hull_Paint|^MAT_Skirting/, ['plaster', 4, 0.4, 1.2, 0.6]],
];

const HEAD = /* glsl */`
  varying vec3 vLookW; varying vec3 vLookN;
  uniform highp sampler3D lookVol; uniform vec3 lookMin, lookSize, lookCells; uniform float lookOpen; uniform vec3 lookFill, lookDay, lookLamp; uniform vec4 lookHouse; uniform vec2 lookHouseY;
  /* Evening: the lamps in the cabin, and what falls out of its glass front and door onto the terraces */
  vec3 lookGlow(vec3 p, vec3 n) {
    if (lookLamp.r <= 0.0) return vec3(0.0);
    float ix = min(p.x - lookHouse.x, lookHouse.z - p.x), iz = min(p.z - lookHouse.y, lookHouse.w - p.z), tall = step(lookHouseY.x, p.y) * step(p.y, lookHouseY.y);
    float in_ = smoothstep(-0.03, 0.03, min(ix, iz)) * tall;
    float out_ = max(-ix, 0.0), to = p.x < lookHouse.x ? 1.0 : -1.0;
    float spill = step(0.0, -ix) * smoothstep(-0.5, 0.3, iz) * exp(-out_ * 0.6) * smoothstep(lookHouseY.x - 0.5, lookHouseY.x - 0.1, p.y) * (1.0 - smoothstep(lookHouseY.y - 0.1, lookHouseY.y + 0.5, p.y));
    return lookLamp * (in_ * (0.72 + 0.3 * n.y + 0.09 * n.x - 0.05 * n.z) + spill * (0.14 + 0.85 * max(dot(n, normalize(vec3(to, 0.45, 0.0))), 0.0)));
  }
  /* In the dark: the LED strips outside (leds.js), each a line of light; the beam above it or the ledge below it lets nothing through */
  uniform vec3 lookLed; uniform vec4 lookLedA[${LED_LINES}], lookLedB[${LED_LINES}], lookLedCabin;      // a, 1 = shines down; b, power; cladding of the cabin: x0, z0, x1, z1
  vec3 lookLeds(vec3 p, vec3 n) {
    if (lookLed.r <= 0.0) return vec3(0.0);
    vec2 past = max(lookLedCabin.xy - p.xz, p.xz - lookLedCabin.zw); float out_ = smoothstep(-0.2, -0.12, max(past.x, past.y)), e = 0.0;
    if (out_ <= 0.0) return vec3(0.0);
    for (int i = 0; i < ${LED_LINES}; i++) {
      vec3 a = lookLedA[i].xyz - p, d = lookLedB[i].xyz - lookLedA[i].xyz; float l = length(d); d /= l;
      float t0 = dot(a, d), t1 = t0 + l; vec3 h = a - d * t0; float h2 = dot(h, h) + 0.0012, r0 = sqrt(h2 + t0 * t0), r1 = sqrt(h2 + t1 * t1), span = t1 / r1 - t0 / r0;
      float direct = max(dot(h, n) / h2 * span + dot(d, n) * (1.0 / r0 - 1.0 / r1), 0.0);
      float round_ = span * (0.55 + 0.45 * dot(h, n) / sqrt(h2)) / (0.5 + h2);                     // handed on by deck, beams and wall
      e += lookLedB[i].w * smoothstep(-0.015, 0.0, (lookLedA[i].y - p.y) * lookLedA[i].w) * (direct + 0.5 * round_);
    }
    return lookLed * (e / (1.0 + 0.5 * e)) * out_;                                                                     // a white wall right beside a strip keeps its drawing
  }
  /* A room looked at from outside: sky and water come in through the panes as blue light, and beside the sunny facade beige cloth would look blue.
     Its light is taken as neutral then, as the eye does once it is inside. lookOut: how far the eye is outside (setEye), 0 in the cabin */
  uniform float lookOut;
  float lookRoomSeen(vec3 p) {
    vec2 i = min(p.xz - lookHouse.xy, lookHouse.zw - p.xz);
    return lookOut * smoothstep(0.02, 0.1, min(i.x, i.y)) * step(lookHouseY.x, p.y) * step(p.y, lookHouseY.y);
  }
  vec3 lookSlice(vec3 q, float s) {                  // slab s of 6 along z, never blending into the next one
    float z = clamp(q.z * lookCells.z, 0.5, lookCells.z - 0.5);
    vec4 c = texture(lookVol, vec3(q.xy, (z + s * lookCells.z) / (6.0 * lookCells.z)));
    return c.rgb * c.rgb * 8.0;
  }
  vec3 lookLight(vec3 p, vec3 n) {
    vec3 q = clamp((p - lookMin) / lookSize, 0.0, 1.0), w = n * n;
    return w.x * lookSlice(q, n.x > 0.0 ? 0.0 : 1.0) + w.y * lookSlice(q, n.y > 0.0 ? 2.0 : 3.0) + w.z * lookSlice(q, n.z > 0.0 ? 4.0 : 5.0);
  }
  #if defined(LOOK_ROOM) || defined(LOOK_PLANE)
    uniform float lookShine;
  #endif
  #ifdef LOOK_ROOM
    uniform vec3 lookBoxMin, lookBoxMax, lookBoxAt;
    vec3 lookBoxed(vec3 r) {                          // where this ray meets the room's walls, as seen from the place of the snapshot
      vec3 p = clamp(vLookW, lookBoxMin + 0.002, lookBoxMax - 0.002), t = (mix(lookBoxMin, lookBoxMax, step(0.0, r)) - p) / (sign(r) * max(abs(r), 1e-5));
      return p + r * min(t.x, min(t.y, t.z)) - lookBoxAt;
    }
  #endif
  #ifdef LOOK_PLANE
    uniform sampler2D lookPlTex; uniform mat4 lookPlMat; uniform vec4 lookPlEq; uniform float lookPlOn;
    bool lookFlat() { return lookPlOn > 0.5 && abs(dot(vLookW, lookPlEq.xyz) + lookPlEq.w) < 0.012; }
    vec4 lookMirrored(float rough) {                  // the room from the mirrored eye (mirror.js); satin finishes blur it
      vec4 p = lookPlMat * vec4(vLookW, 1.0); vec2 uv = p.xy / p.w; float lod = clamp((rough - 0.07) * 14.0, 0.0, 4.0);
      if (lod <= 0.0) return vec4(texture2D(lookPlTex, uv).rgb, 1.0);
      vec2 s = exp2(lod) / vec2(textureSize(lookPlTex, 0)); vec3 c = vec3(0.0);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += textureLod(lookPlTex, uv + vec2(x, y) * s, lod).rgb * float((2 - abs(x)) * (2 - abs(y)));
      return vec4(c / 16.0, 1.0);
    }
  #endif
  #ifdef LOOK_BRUSHED
    float lookHash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
    float lookGrain(float u, float v) { float i = floor(u), a = lookHash(i + 57.0 * floor(v)), b = lookHash(i + 57.0 * (floor(v) + 1.0)); return mix(a, b, smoothstep(0.0, 1.0, fract(v))) - 0.5; }
    /* Brushed steel: an upright grain spreads what it mirrors sideways. Smooth metal under the wall units would mirror only a dark corner;
       this takes the light on the room in front of the panel, at two distances, over a fan of directions */
    vec3 lookSteel(vec3 v, vec3 n) {
      vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), n)), sum = vec3(0.0);
      for (int i = -2; i <= 2; i++) {
        vec3 r = reflect(-v, normalize(n + side * float(i) * 0.24)); r = normalize(r + n * max(0.0, 0.15 - dot(r, n)));
        for (int k = 0; k < 2; k++) { vec3 p = vLookW + n * 0.12 + r * (k == 0 ? 0.45 : 1.25); sum += min(lookLight(p, -r) * lookDay + lookGlow(p, -r), vec3(lookOpen * 0.5)) * (i == 0 ? 0.15 : 0.0875); }
      }
      float u = dot(vLookW, side), w = fwidth(u);
      float g = 0.55 * lookGrain(u * 1400.0, vLookW.y * 9.0) * clamp(1.5 - w * 1400.0, 0.0, 1.0) + 0.45 * lookGrain(u * 420.0, vLookW.y * 4.0) * clamp(1.5 - w * 420.0, 0.0, 1.0) + 0.3 * lookGrain(u * 90.0, vLookW.y * 1.5) * clamp(1.5 - w * 90.0, 0.0, 1.0);
      return sum * (1.0 + 0.6 * g);
    }
  #endif
  #ifdef LOOK_DETAIL
    uniform sampler2D lookTex; uniform vec4 lookK;   // tiles per metre, bump, tone
    vec3 lookW3(vec3 n) { vec3 w = pow(abs(n), vec3(6.0)); return w / (w.x + w.y + w.z); }
  #endif`;

const LAKE = SKY_GLSL + /* glsl */`
  uniform float lookOnLake; uniform vec4 lookCabin;            // outline of the cabin: x0, z0, x1, z1
  vec3 lookOutside(vec3 r) {
    // a pane seen from inside, or a shower screen, has the room before it and not the lake
    vec3 to = vLookW + r * 0.45, room = lookLight(to, r) * 0.12;
    vec2 past = max(lookCabin.xy - to.xz, to.xz - lookCabin.zw);
    vec2 rim = min(vLookW.xz - lookCabin.xy, lookCabin.zw - vLookW.xz);
    float leaves = smoothstep(-0.02, 0.05, max(past.x, past.y)) * step(min(rim.x, rim.y), 0.11);
    vec3 c = skyAt(normalize(vec3(r.x, max(abs(r.y), 0.002), r.z)), 1.0);
    float open = clamp(dot(lookLight(vLookW, vec3(0.0, 1.0, 0.0)), vec3(0.333)) / lookOpen, 0.0, 1.0);   // under the terrace roof only the low part of the sky is seen
    c *= 0.4 * mix(1.0, open, smoothstep(0.02, 0.38, r.y));
    c *= mix(vec3(0.22, 0.27, 0.30), vec3(1.0), smoothstep(-0.03, 0.0, r.y));                                // below the horizon: the same, seen in the water
    return mix(room, c, leaves);
  }`;

const isPane = (m) => m.roughness < 0.06 && m.metalness === 0 && (m.transmission > 0 || m.transparent) && /szk|glass|szyb|window/i.test(m.name);

const textures = new Map();
function detailTex(name) {
  if (!textures.has(name)) {
    const t = new THREE.TextureLoader().load(fresh(new URL(`../../assets/look/${name}.webp`, import.meta.url).href));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8;
    textures.set(name, t);
  }
  return textures.get(name);
}

/* gzip → bytes (as they are if the server has unpacked them already) */
const unzip = (buf) => { const b = new Uint8Array(buf); return b[0] === 0x1f && b[1] === 0x8b ? new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : buf; };

export async function createLook(modelId, leds = null) {
  const base = new URL('../../assets/look/', import.meta.url).href;
  const [meta, buf] = await Promise.all([
    fetch(fresh(`${base}${modelId}.light.json`)).then((r) => { if (!r.ok) throw new Error('no light volume'); return r.json(); }),
    fetch(fresh(`${base}${modelId}.light.bin.gz`)).then((r) => { if (!r.ok) throw new Error('no light volume'); return r.arrayBuffer(); }).then(unzip)]);
  const [nx, ny, nz] = meta.cells;
  const vol = new THREE.Data3DTexture(new Uint8Array(buf), nx, ny, nz * 6);
  vol.format = THREE.RGBAFormat; vol.type = THREE.UnsignedByteType;
  vol.minFilter = vol.magFilter = THREE.LinearFilter; vol.unpackAlignment = 1; vol.needsUpdate = true;
  const U = {
    lookVol: { value: vol }, lookMin: { value: new THREE.Vector3(...meta.min) },
    lookSize: { value: new THREE.Vector3(...meta.cells).multiplyScalar(meta.step) }, lookCells: { value: new THREE.Vector3(nx, ny, nz) },
    lookFill: { value: new THREE.Color(0.42, 0.415, 0.40) },   // lamps and light from other rooms
    lookDay: { value: new THREE.Vector3(1, 1, 1) }, lookLamp: { value: new THREE.Vector3() }, lookHouse: { value: new THREE.Vector4() }, lookOut: { value: 0 }, lookHouseY: { value: new THREE.Vector2() }, lookOpen: { value: meta.open },
    lookLed: { value: new THREE.Vector3() }, lookLedCabin: { value: new THREE.Vector4() }, lookLedA: { value: Array.from({ length: LED_LINES }, () => new THREE.Vector4()) }, lookLedB: { value: Array.from({ length: LED_LINES }, () => new THREE.Vector4()) },                  // light on a level surface under the open sky
  };
  const S = { lookOnLake: { value: 0 }, lookCabin: { value: new THREE.Vector4() } };                     // plus the lake's own uniforms, from setLake
  const done = new WeakSet(); let lampOf = [0, 0, 0], ledOf = 0;
  const lines = leds ? ledLines(leds) : [], strips = leds ? ledStrips(lines, leds) : null;
  if (leds) { U.lookLedCabin.value.set(leds.cabin[0], Math.min(...leds.wall), leds.cabin[1], Math.max(...leds.wall)); lines.forEach((l, i) => { U.lookLedA.value[i].set(l.a.x, l.a.y, l.a.z, l.down); U.lookLedB.value[i].set(l.b.x, l.b.y, l.b.z, l.power); }); }


  function patch(m) {
    if (!m?.isMeshStandardMaterial || done.has(m)) return;
    done.add(m);
    const pane = isPane(m); if (pane) m.specularIntensity = 1;   // the file of Modern 15 says 0: glass that mirrors nothing
    const kind = DETAIL.find(([re]) => re.test(m.name))?.[1];
    const own = kind && { lookTex: { value: detailTex(kind[0]) }, lookK: { value: new THREE.Vector4(kind[1], kind[2], kind[3], 0) } };
    const glossy = () => m.roughness < 0.3;                    // a stretch ceiling is smooth and shiny, no plaster on it
    if (kind) m.userData.lookRough = kind[4];                  // the applier keeps to it when an option is chosen later
    if (kind && !glossy()) m.roughness = kind[4];
    const detail = () => !!own && !m.normalMap && !glossy() && !(kind[0] === 'oak' && m.map);   // a wood picture brings its own grain
    m.onBeforeCompile = (sh) => {
      const room = m.userData.lookRoom, flat = m.userData.lookPlane, steel = m.userData.lookBrushed;
      Object.assign(sh.uniforms, U, own, room, flat, pane && S, SEEN);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLookW; varying vec3 vLookN;')
        .replace('#include <fog_vertex>', `#include <fog_vertex>
          vLookW = (modelMatrix * vec4(transformed, 1.0)).xyz; vLookN = mat3(modelMatrix) * objectNormal;`);
      let f = sh.fragmentShader.replace('#include <common>', `#include <common>\n${detail() ? '#define LOOK_DETAIL' : ''}\n${room ? '#define LOOK_ROOM' : ''}\n${flat ? '#define LOOK_PLANE' : ''}\n${steel ? '#define LOOK_BRUSHED' : ''}\n${HEAD}\n${pane ? LAKE : ''}`);
      f = f.replace('#include <transmission_pars_fragment>', (pane ? '#define LOOK_CLEAR\n' : '') + SEEN_GLSL);
      if (pane) f = f.replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('textureCubeUV( envMap, reflectVec, roughness )', '( lookOnLake > 0.5 ? vec4( lookOutside( reflectVec ), 1.0 ) : textureCubeUV( envMap, reflectVec, roughness ) )'));
      if (room || flat) {
        const far = `textureCubeUV( envMap, ${room ? 'lookBoxed( reflectVec )' : 'reflectVec'}, roughness )`;
        f = f.replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('textureCubeUV( envMap, reflectVec, roughness )', flat ? `( lookFlat() ? lookMirrored( roughness ) : ${far} )` : far));
      }
      if (room || flat) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = max(material.specularColor, vec3(lookShine));');
      f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 lookGeo = inverseTransformDirection(normal, viewMatrix);
        #ifdef LOOK_DETAIL
        { vec3 gn = normalize(vLookN) * (dot(normalize(vLookN), lookGeo) < 0.0 ? -1.0 : 1.0), w = lookW3(gn), p = vLookW * lookK.x;
          vec3 tx = texture2D(lookTex, p.zy).rgb, ty = texture2D(lookTex, p.xz).rgb, tz = texture2D(lookTex, p.xy).rgb;
          float fade = clamp(1.3 - length(vViewPosition) * 0.2, 0.12, 1.0);          // far away it would only shimmer
          vec2 sx = (tx.rg - 0.5) * 2.0, sy = (ty.rg - 0.5) * 2.0, sz = (tz.rg - 0.5) * 2.0;
          vec3 b = vec3(0.0, sx.y, sx.x) * w.x + vec3(sy.x, 0.0, sy.y) * w.y + vec3(sz.x, sz.y, 0.0) * w.z;
          vec3 nw = normalize(lookGeo + b * lookK.y * fade);
          normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz);
          diffuseColor.rgb *= max(0.0, 1.0 + (dot(vec3(tx.b, ty.b, tz.b), w) - 0.5) * 2.0 * lookK.z); }
        #endif`);
      f = f.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        { vec3 wn = inverseTransformDirection(normal, viewMatrix);
          vec3 at = vLookW + lookGeo * ${(meta.step * 0.75).toFixed(4)}, vol = lookLight(at, wn);
          vol = mix(vol, vec3(dot(vol, vec3(0.30, 0.59, 0.11))) * vec3(1.03, 1.0, 0.95), lookRoomSeen(vLookW));
          iblIrradiance = vec3(0.0);
          // rooms with little daylight have their lamps on
          vec3 lamps = lookFill * 2.4 * exp(-9.0 * dot(vol, vec3(0.333)));
          irradiance = vol * lookDay + lookFill + lookGlow(at, wn) + lookLeds(vLookW, wn) + lamps * (0.72 + 0.3 * wn.y + 0.09 * wn.x - 0.05 * wn.z);
          #if defined(USE_ENVMAP) && defined(LOOK_BRUSHED)
            vec3 steelN = normalize(lookGeo);
            radiance = (lookSteel(inverseTransformDirection(geometryViewDir, viewMatrix), steelN) + lookFill + lamps * 0.8) * 0.22;    // 0.22: a light room, seen in metal
          #elif defined(USE_ENVMAP) && !defined(LOOK_ROOM)
            vec3 rw = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
            vec3 seen = (lookLight(at, rw) * lookDay + lookGlow(at, rw) * 0.8 + lamps * (0.5 + 0.4 * rw.y)) / lookOpen;                                  // rooms reflect the room, not the open sky
            #ifdef LOOK_PLANE
              if (!lookFlat())                                          // the mirrored picture is lit already
            #endif
            radiance *= clamp(mix(seen, vec3(dot(seen, vec3(0.333))), 0.4), 0.0, 1.4);
            #ifdef USE_CLEARCOAT
              clearcoatRadiance *= clamp(dot(seen, vec3(0.333)), 0.0, 1.2);
            #endif
          #endif
        }`);
      // one broken pixel would spread through the blurred water mirror
      f = f.replace('#include <opaque_fragment>', `if (!(dot(outgoingLight, vec3(1.0)) >= 0.0 && dot(outgoingLight, vec3(1.0)) < 300.0)) outgoingLight = vec3(0.0);
        #include <opaque_fragment>`);
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => `look${pane ? 'G' : ''}${detail() ? 'D' : ''}${m.userData.lookRoom ? `R${idOf(m.userData.lookRoom)}` : ''}${m.userData.lookPlane ? `P${idOf(m.userData.lookPlane)}` : ''}${m.userData.lookBrushed ? 'B' : ''}`;
    m.needsUpdate = true;
  }
  return {
    apply(root) {
      if (strips && root.parent) root.parent.add(strips);              // beside the model, in viewer metres
      const all = new THREE.Box3(), b = new THREE.Box3(); root.updateMatrixWorld(true);
      root.traverse((o) => { if (!o.isMesh) return; const mats = [].concat(o.material); mats.forEach(patch); if (mats.some(isPane)) all.union(b.setFromObject(o)); });
      if (!all.isEmpty()) { U.lookHouse.value.set(all.min.x, all.min.z, all.max.x, all.max.z); U.lookHouseY.value.set(all.min.y - 0.12, all.max.y + 0.3); }
      if (!all.isEmpty()) S.lookCabin.value.set(all.min.x, all.min.z, all.max.x, all.max.z);   // the outer panes stand on it
    },
    /* o: { day, fill, lamp } colours of the daylight in the volume, of the light from everywhere, and of the lamps */
    setTime(o) { U.lookDay.value.set(...o.day); U.lookFill.value.set(...o.fill); lampOf = o.lamp; ledOf = o.led ?? 0; if (strips) strips.visible = ledOf > 0; },
    /* The eye opens wider inside: the lamps look the same through the window and in the room */
    setEye(exposure) { U.lookLamp.value.set(...lampOf).multiplyScalar((1 + 1.1 * Math.min(1, Math.max(0, (2 - exposure) / 0.9))) / exposure); U.lookLed.value.set(...LED_COLOR).multiplyScalar(ledOf / exposure); },   // and glow a little from outside
    /* Where the eye is: 1.2 m outside the walls the rooms have their neutral light, in the cabin (and in its mirrors) nothing changes */
    setPlace(p) { const h = U.lookHouse.value, d = Math.max(h.x - p.x, p.x - h.z, h.y - p.z, p.z - h.w); U.lookOut.value = h.z > h.x ? 0.85 * THREE.MathUtils.smoothstep(d, 0, 1.2) : 0; },
    /* The lake's own uniforms (sky, trees, where the boat points): shared, so the panes turn along. Called before the shaders are built */
    setLake(w, on) { for (const k of ['tSky', 'tShore', 'ex', 'tint', 'low', 'burn', 'pose']) S[k] = w[k]; S.lookOnLake.value = on ? 1 : 0; },
    dispose() { vol.dispose(); strips?.userData.dispose(); },
  };
}
