/* =========================================================================
   Stage: renderer, environment, lake or studio, lighting, camera, model loading
   ========================================================================= */
import { fresh } from '../files.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CameraSpring } from './spring.js';
import { hullPoints, fitPose } from './frame.js';
import { createLake, SUNSET_AT } from './lake.js';

const THREE_VERSION = '0.160.0';
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// High quality (ambient occlusion, real glass) on desktops; phones get the lighter path.
// Override with ?quality=high or ?quality=low (high also turns off automatic downgrading).
const QUALITY_PARAM = new URLSearchParams(location.search).get('quality');
export const HIGH_QUALITY = QUALITY_PARAM ? QUALITY_PARAM === 'high' : !matchMedia('(max-width: 820px), (pointer: coarse)').matches;
const ADAPTIVE = QUALITY_PARAM !== 'high';

/* Start downloads before anyone asks for them (main.js: the boat, while the page is still being built); readJson picks them up */
const early = new Map();                       // url → { answer, stop }
export function prefetch(urls) {
  for (const url of urls) if (!early.has(url)) { const stop = new AbortController(), answer = fetch(fresh(url), { signal: stop.signal }); answer.catch(() => {}); early.set(url, { answer, stop }); }
}

export function createStage(container) {
  /* ---------- Renderer ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  renderer.debug.checkShaderErrors = new URLSearchParams(location.search).has('debug');   // asking for errors makes the browser wait for every shader in turn

  let capturing = false;             // a photo capture is driving the renderer
  // Frames still to draw; see "render on demand" below
  let dirty = 3;
  let interior = false, pendingExteriorLimits = false;   // interior camera mode (see setInterior)
  let exposureWant = 1.0, walk = null;                    // walk: scripted path through the front door
  const invalidate = (frames = 2) => { dirty = Math.max(dirty, frames); };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 5200);
  camera.position.set(13, 5.5, 13);

  /* ---------- Environment (reflections) ---------- */
  // Built-in room light first (instant); a studio HDRI replaces it when loaded.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  let hdriLoaded = false, hdrEquirect = null;
  async function setEnvironment(url) {
    if (!url) return;
    try {
      // .hdr directly, or packed as JSON (scripts/pack-web.mjs) for hosts that only serve web types
      // Packed as JSON: decode in place (no blob:/data: URLs — some hosts block them)
      let hdr;
      if (/\.json$/i.test(url)) {
        const j = await (await fetch(url)).json();
        const bytes = base64ToBytes(j.data);
        const t = new RGBELoader().parse(bytes.buffer);
        hdr = new THREE.DataTexture(t.data, t.width, t.height, THREE.RGBAFormat, t.type);
        hdr.colorSpace = THREE.LinearSRGBColorSpace;
        hdr.minFilter = hdr.magFilter = THREE.LinearFilter;
        hdr.generateMipmaps = false; hdr.flipY = true; hdr.needsUpdate = true;
      } else {
        hdr = await new RGBELoader().loadAsync(url);
      }
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      const env = pmrem.fromEquirectangular(hdr).texture;
      hdrEquirect?.dispose();
      hdrEquirect = hdr;                       // kept for the path tracer (photo mode)
      scene.environment?.dispose?.();
      scene.environment = env;
      hdriLoaded = true;
      setTheme(themeNow);
    } catch (err) { console.warn('[stage] HDRI failed, keeping room light', err); }
  }

  /* ---------- Post-processing: MSAA + ambient occlusion + tone mapping ---------- */
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, samples: HIGH_QUALITY || screen.width * screen.height * Math.min(devicePixelRatio, 2) ** 2 < 2.2e6 ? 4 : 2,      // a phone has few pixels: smooth edges are cheap there
  }));
  composer.renderTarget1.samples = 0;            // only ever holds the finished picture with its occlusion: nothing to smooth there
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null;
  if (HIGH_QUALITY) {
    gtao = new GTAOPass(scene, camera, 1, 1);
    gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 16 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 16 });
    gtao.blendIntensity = 0.85;
    composer.addPass(gtao);
  }
  const output = new OutputPass(); composer.addPass(output);
  output.uniforms.solid = output.material.uniforms.solid = { value: 1 };        // on screen nothing is see-through; refine() wants to know where the water is
  output.material.fragmentShader = output.material.fragmentShader.replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse; uniform float solid;')
    .replace(/(gl_FragColor = texture2D\( tDiffuse, vUv \);)/, '$1 gl_FragColor.a = max(gl_FragColor.a, solid);');

  // Test drive: nothing stands still there to be averaged (refine), so the steps left where a dark frame meets the bright lake are smoothed here
  const edges = new ShaderPass(FXAAShader); edges.enabled = false; composer.addPass(edges);

  /* ---------- Lights ---------- */
  const hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 0.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff4e5, 2.2);
  sun.position.set(12, 18, 8); const sunRest = sun.position.clone();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  /* ---------- Studio floor (no water): invisible ground that only shows the shadow ---------- */
  const floorMat = new THREE.ShadowMaterial({ opacity: 0.35 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true; floor.renderOrder = -0.5;       // under the glass of the boat
  floor.visible = false;
  scene.add(floor);
  // Soft blurred contact shadow under the hull (like a studio render), sized in setModel()
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTexture(), color: 0x000000, transparent: true, depthWrite: false, opacity: 0.5 });
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blobMat);
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.004; blob.renderOrder = -1; blob.visible = false;
  scene.add(blob);

  /* ---------- Model root ---------- */
  const boatRoot = new THREE.Group();
  boatRoot.name = 'BoatRoot';
  scene.add(boatRoot);

  /* ---------- Lake (engine/lake.js) or studio ----------
     'water' is shown once its pictures are there, until then (or without them) the studio. */
  const lake = createLake({ renderer, scene, camera, boatRoot, lights: [hemi, sun], high: HIGH_QUALITY, onReady: () => setScene(sceneWant) });
  let sameView = false, aoReady = false;                      // only the water moved: the occlusion of the last frame still fits
  if (gtao) {                        // no occlusion on the sky; on the lake it read every wave as a crease and made the water black
    const render = gtao.render.bind(gtao);
    const size = gtao.setSize.bind(gtao); gtao.setSize = (...a) => { aoReady = false; size(...a); };
    gtao.render = (...a) => {
      if (sameView && aoReady) {
        const [r, out, picture] = a, put = (m) => gtao.renderPass(r, m, gtao.renderToScreen ? null : out);
        gtao.copyMaterial.uniforms.tDiffuse.value = picture.texture; gtao.copyMaterial.blending = THREE.NoBlending; put(gtao.copyMaterial);
        gtao.blendMaterial.uniforms.intensity.value = gtao.blendIntensity; gtao.blendMaterial.uniforms.tDiffuse.value = gtao.pdRenderTarget.texture; put(gtao.blendMaterial);
        return;
      }
      aoReady = true; const v = lake.sky.visible, w = lake.water.visible; lake.sky.visible = lake.water.visible = false; render(...a); lake.sky.visible = v; lake.water.visible = w;
    };
  }
  let sceneKind = 'studio', sceneWant = 'studio', themeNow = 'dark';
  const studioBg = { dark: studioGradient(true), light: studioGradient(false) };
  function setScene(kind) {
    sceneWant = kind === 'studio' ? 'studio' : 'water';
    const loading = sceneWant === 'water' ? lake.load() : null;
    sceneKind = sceneWant === 'water' && lake.ready ? 'water' : 'studio';
    const studio = sceneKind === 'studio';
    lake.show(!studio); floor.visible = studio; blob.visible = studio;
    setTheme(themeNow); rouse();
    return loading;                  // a promise while the pictures arrive
  }

  /* ---------- Controls ---------- */
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 5;
  controls.maxDistance = 42;
  controls.maxPolarAngle = Math.PI * 0.48;   // stay above the water line
  controls.target.set(0, 1.6, 0);
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  // Gentler wheel zoom: trackpad flicks (with inertia) and some app webviews send
  // long or large scroll deltas, which raced the camera in. Half speed, and any
  // single event larger than a mouse notch counts as one notch.
  const ZOOM_SPEED = 0.5;
  controls.zoomSpeed = ZOOM_SPEED;
  // Our own wheel dolly: r160 divides the delta by (devicePixelRatio | 0), which is 0
  // when the page is zoomed out (DPR < 1), so every wheel event jumped to min/max distance.
  controls.zoomSpeed = ZOOM_SPEED;
  const _off = new THREE.Vector3();
  window.addEventListener('wheel', (e) => {
    if (e.target !== renderer.domElement || !controls.enabled || !controls.enableZoom) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const px = Math.min(120, Math.abs(e.deltaY) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 800 : 1));
    if (!px) return;
    const f = Math.pow(0.95, ZOOM_SPEED * px / 100);
    controls.dispatchEvent({ type: 'start' });
    _off.copy(camera.position).sub(controls.target);
    const d = THREE.MathUtils.clamp(_off.length() * (e.deltaY < 0 ? f : 1 / f), controls.minDistance, controls.maxDistance);
    camera.position.copy(controls.target).addScaledVector(_off.normalize(), d);
    controls.update(); invalidate();
    controls.dispatchEvent({ type: 'end' });
  }, { capture: true, passive: false });

  const camSpring = new CameraSpring(camera, controls);
  // Interruptible: the moment the user grabs the scene, the flight yields.
  // Interruptible: grabbing the scene stops a flight where it is. A flight INTO an
  // interior is the exception: it completes instantly, so the visitor never ends up
  // half-way outside with interior controls (no zoom, orbit around a mid-point).
  controls.addEventListener('start', () => { if (walk) { endWalk(); return; } interior ? camSpring.finish() : camSpring.stop(); });

  /* ---------- Theme ---------- */
  /* Time of the day: chosen by the visitor (setTime), or as the page is (dark page: evening). dir: towards the sun */
  const TIME = {
    day: { dir: [0.681, 0.42, 0.454], sun: 6.2, color: 0xffeedb, eye: 0.95, day: [1, 1, 1], fill: [0.42, 0.415, 0.40], lamp: [0, 0, 0] },
    sunset: { dir: SUNSET_AT, sun: 4.4, color: 0xffaa6c, eye: 0.95, day: [0.46, 0.35, 0.32], fill: [0.20, 0.17, 0.18], lamp: [0.62, 0.42, 0.24] },
    studio: { dir: [0.681, 0.42, 0.454], sun: 0.7, color: 0xffeedb, eye: 0.8, day: [0.22, 0.22, 0.22], fill: [0.46, 0.37, 0.27], lamp: [0, 0, 0] },     // dark page, in the studio
    evening: { dir: [0.681, 0.42, 0.454], sun: 0.16, color: 0xa9c0ea, eye: 0.85, day: [0.075, 0.095, 0.15], fill: [0.07, 0.08, 0.115], lamp: [1.25, 0.86, 0.48], led: 4.2 },
  };
  let timeWant = null; const timeNow = () => (sceneKind === 'studio' ? (themeNow === 'dark' ? 'studio' : 'day') : timeWant ?? (themeNow === 'dark' ? 'evening' : 'day'));
  function setTime(name) { timeWant = name !== 'studio' && TIME[name] ? name : null; setTheme(themeNow); }
  const exposureOf = (dark) => (look ? TIME[timeNow()].eye * (interior ? 2.7 : 1)
    : (hdriLoaded ? (dark ? 0.9 : 1.0) : (dark ? 0.95 : 1.05)) * (interior ? 1.6 : 1) * (dark && sceneKind === 'water' && !interior ? 0.72 : 1));   // on the lake dark is dusk
  const see = (v) => { renderer.toneMappingExposure = v; look?.setEye(v); };
  function setTheme(theme) {
    themeNow = theme;
    const time = timeNow(), T = TIME[time], dark = time === 'evening' || time === 'studio';
    // Studio: seamless radial gradient backdrop. The lake brings its own sky.
    scene.background = sceneKind === 'studio' ? studioBg[dark ? 'dark' : 'light'] : null;
    lake.setTime(time === 'studio' ? 'evening' : time);
    blobMat.opacity = dark ? 0.75 : 0.42;
    // With the studio HDRI most light comes from the environment; the sun just casts the shadow.
    hemi.intensity = hdriLoaded ? (dark ? 0.15 : 0.3) : (dark ? 0.45 : 0.9);
    hemi.groundColor.set(dark ? 0x223344 : 0x8899aa);
    sun.intensity = hdriLoaded ? (dark ? 1.3 : 1.7) : (dark ? 2.0 : 2.6);
    exposureWant = exposureOf(dark);
    if (look) {
      sun.intensity = T.sun; sun.color.set(T.color); hemi.intensity = 0; look.setTime(T); look.setLake(lake.uniforms, sceneKind === 'water');
      if (!drive && sun.userData.time !== time) {
        sun.userData.time = time; sun.position.set(...T.dir).normalize().multiplyScalar(34); lake.uniforms.sunDir.value.set(...T.dir).normalize(); frameShadow(false); sceneChanged?.('geometry');
      }
    }
    if (!walk) see(exposureWant);              // a walk through the door eases it
    floorMat.opacity = dark ? 0.45 : 0.16;    // crisp sun shadow, kept light; the blob does the soft part
    invalidate?.(); if (look) lightListeners.forEach((fn) => fn());
  }

  /* ---------- Resize ---------- */
  // UI covering the canvas (side panel / bottom sheet). The boat is centred in
  // the free area by rendering an off-centre sub-view of a smaller "full" frame.
  const insets = { right: 0, bottom: 0, top: 0 };
  let safeArea = null, fitted = null, hull = null, fitMax = 0;      // whole-boat views, see framed()
  // Touch devices: sharp, but never more pixels than a tablet can draw smoothly
  const pixelRatio = (w, h) => Math.min(devicePixelRatio, 2, HIGH_QUALITY ? 2 : Math.max(1, Math.sqrt(3.2e6 / Math.max(1, w * h))));
  let drive = null;                             // test drive (src/drive): it moves the camera and asks for every frame
  function resize() {
    if (capturing) return;                       // a picture is being taken: beginCapture's end resizes
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setPixelRatio(pixelRatio(w, h));
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    renderer.getDrawingBufferSize(edges.uniforms.resolution.value); edges.uniforms.resolution.value.set(1 / edges.uniforms.resolution.value.x, 1 / edges.uniforms.resolution.value.y);
    frameView();
  }
  function frameView() {
    const w = container.clientWidth, h = container.clientHeight;
    const fw = Math.max(1, w - insets.right), fh = Math.max(1, h - insets.bottom - insets.top);
    camera.aspect = fw / fh;
    // On narrow screens pull the camera's FOV wider so the boat fits.
    camera.fov = lensFor(fw / fh);
    camera.setViewOffset(fw, fh, 0, -insets.top, w, h);
    camera.updateProjectionMatrix();
    refit();
    invalidate?.();
  }
  /* Lens for the shape of the free area. Outside: narrower than 7:5, the lens opens so the boat keeps
     its full width; in a low, wide area (above the bottom sheet) it closes, so the boat fills it. */
  const DEG = 180 / Math.PI, TAN = Math.tan(17.5 / DEG);
  let closeLens = null, nearest = 5;            // close-ups: a longer lens, and nearer to the boat than usual
  function lensFor(aspect, inside = interior) {
    if (inside) return aspect < 1 ? Math.min(80, 64 + (1 - aspect) * 80) : Math.min(64, 2 * DEG * Math.atan(1.11 / aspect));
    if (aspect < 1.4) return Math.min(78, 2 * DEG * Math.atan(TAN * 1.4 / aspect));
    return insets.bottom ? 2 * DEG * Math.atan(TAN * Math.max(0.8, 1.4 / aspect)) : 35;
  }
  function setInsets(next) {
    if (Object.keys(next).every((k) => insets[k] === next[k])) return;
    Object.assign(insets, next); if (!capturing) frameView();
  }
  new ResizeObserver(resize).observe(container);
  resize();

  /* ---------- Loop: render on demand ----------
     A still studio scene costs nothing: frames are drawn only while something
     changes (camera, colour fades, textures arriving, water). Anything that
     changes the picture from outside calls invalidate(). */
  const clock = new THREE.Clock();
  const tickers = new Set();       // fn(dt, t) → true while still animating
  const lastCamPos = new THREE.Vector3(), lastCamQuat = new THREE.Quaternion();
  controls.addEventListener('start', () => invalidate());

  /* The lake moves while someone is there and comes to rest after a while without a touch (battery).
     A device that is too slow for it shows still water. */
  let waterRate = 0, lastUse = 0, lastWater = 0, still = false;
  const REST = HIGH_QUALITY ? 25000 : 12000;
  const rouse = () => { lastUse = performance.now(); };
  for (const e of ['pointerdown', 'pointermove', 'wheel', 'keydown']) window.addEventListener(e, rouse, { passive: true });

  /* The picture itself is never made simpler. Only the waves stop on a device that cannot draw them (they come to rest anyway). */
  const slow = []; let lastFrame = 0;
  function watchWaves(now) {
    if (!ADAPTIVE || still || document.visibilityState !== 'visible') { lastFrame = 0; return; }
    if (lastFrame && now - lastFrame < 1500) slow.push(now - lastFrame);     // longer: a pause, not a slow frame
    if (slow.length >= 24) {
      const median = [...slow].sort((a, b) => a - b)[slow.length >> 1]; slow.length = 0;
      if (median > 90) { still = true; console.info(`[stage] ${Math.round(median)} ms/frame: still water`); }
    }
    lastFrame = now;
  }

  /* As soon as the camera stands still, every new frame is drawn a fraction of a pixel further and averaged with the ones
     before: within half a second edges and fine patterns are as smooth as in a rendering, also while the water moves. The
     water itself (alpha 0, lake.js) is shown as drawn, sharp, until it rests; then it is averaged too, FINE frames.
     Any change starts again from the normal picture. The alpha of the average holds how many frames are in it. */
  const FINE = 24, halton = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
  let fine = 0, shift = 0, fineNow = null, fineNext = null;
  const quad = (fragmentShader, uniforms) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
    blending: THREE.NoBlending, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }' }));
  const addQuad = quad(`uniform sampler2D map, before; uniform bool first, waves;
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy), end = textureSize(map, 0) - 1;
      vec4 c = clamp(texelFetch(map, at, 0), 0.0, 1.0), b = first ? vec4(0.0) : texelFetch(before, at, 0);
      if (waves && !first) {
        vec4 lo = c, hi = c;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec4 n = clamp(texelFetch(map, clamp(at + ivec2(x, y), ivec2(0), end), 0), 0.0, 1.0); lo = min(lo, n); hi = max(hi, n); }
        if (hi.a < 0.02) b.a = 0.0;                                   // water
        else if (lo.a < 0.98) { b.rgb = clamp(b.rgb, lo.rgb, hi.rgb); b.a = min(b.a, 31.0); }   // where it meets the boat
      }
      gl_FragColor = vec4(mix(b.rgb, c.rgb, 1.0 / (b.a + 1.0)), min(b.a + 1.0, 512.0));
    }`, { map: { value: null }, before: { value: null }, first: { value: true }, waves: { value: false } });
  const showQuad = quad('uniform sampler2D map; void main() { gl_FragColor = vec4(texelFetch(map, ivec2(gl_FragCoord.xy), 0).rgb, 1.0); }', { map: { value: null } });
  function refine(dt = 0, waves = false) {
    renderer.getDrawingBufferSize(_size); const W = _size.x, H = _size.y;
    const target = () => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    fineNow ??= target(); fineNext ??= target();
    if (fineNow.width !== W || fineNow.height !== H) { fineNow.setSize(W, H); fineNext.setSize(W, H); fine = 0; }
    const p = camera.projectionMatrix, back = p.clone(), step = 1 + shift++ % 16;
    p.elements[8] += (halton(step, 2) - 0.5) * 2 / W; p.elements[9] += (halton(step, 3) - 0.5) * 2 / H; camera.projectionMatrixInverse.copy(p).invert();
    if (!waves) aoReady = false;
    composer.renderToScreen = false; output.uniforms.solid.value = 0;
    try { draw(dt, false, false); } finally { composer.renderToScreen = true; output.uniforms.solid.value = 1; p.copy(back); camera.projectionMatrixInverse.copy(p).invert(); if (!waves) aoReady = false; }
    Object.assign(addQuad.material.uniforms, { map: { value: composer.readBuffer.texture }, before: { value: fineNow.texture }, first: { value: !fine }, waves: { value: waves } }); fine = waves ? 1 : fine + 1;
    renderer.setRenderTarget(fineNext); addQuad.render(renderer); [fineNow, fineNext] = [fineNext, fineNow];
    showQuad.material.uniforms.map.value = fineNow.texture; renderer.setRenderTarget(null); showQuad.render(renderer);
  }

  renderer.setAnimationLoop((now) => {
    const dt = Math.min(clock.getDelta(), 1 / 20);
    const t = clock.elapsedTime;
    if (drive) {
      if (capturing || paused) return;
      see(renderer.toneMappingExposure + (exposureWant - renderer.toneMappingExposure) * (1 - Math.exp(-dt * 3)));
      for (const fn of tickers) fn(dt, t);
      stepDoors(dt); drive.frame(dt, now); lake.step(dt); photo?.cancel(now);
      draw(dt, true, drive.shadows()); lastFrame = 0; return;
    }
    camSpring.update(dt);
    if (walk) stepWalk(dt);
    if (stepDoors(dt)) invalidate();
    if (Math.abs(renderer.toneMappingExposure - exposureWant) > 1e-3) {
      see(renderer.toneMappingExposure + (exposureWant - renderer.toneMappingExposure) * (1 - Math.exp(-dt * 3))); invalidate();
    }
    // Lens eases between exterior and interior; exterior distance limits return after landing
    const wantFov = closeLens ? 2 * DEG * Math.atan(Math.tan(closeLens / DEG / 2) * Math.max(1, 1.2 / camera.aspect)) : lensFor(camera.aspect);
    if (Math.abs(camera.fov - wantFov) > 0.05) { camera.fov += (wantFov - camera.fov) * (1 - Math.exp(-dt * 6)); camera.updateProjectionMatrix(); invalidate(); }
    if (pendingExteriorLimits && !camSpring.active && !walk) { controls.minDistance = nearest; pendingExteriorLimits = false; }
    const moved = controls.update();
    const onLake = sceneKind === 'water';
    if (onLake && !interior && !walk) camera.position.y = Math.max(camera.position.y, waterline + 0.2);
    if (onLake) {
      const idle = now - lastUse - REST, go = !still && !reducedMotion() && idle < 0 ? 1 : 0;
      waterRate = Math.abs(go - waterRate) < 0.01 || idle > 4000 ? go : waterRate + (go - waterRate) * (1 - Math.exp(-dt * 1.5));
      lake.step(dt * waterRate);
    }
    if (capturing || paused || warming) return;     // a photo capture is driving the renderer / stage hidden / shaders on their way
    let busy = false;
    for (const fn of tickers) if (fn(dt, t)) busy = true;
    // Orbit damping keeps reporting "moved" for ~2 s with invisible sub-millimetre
    // changes; only count movement you can actually see, so the view comes to rest.
    const visibleMove = moved && (camera.position.distanceToSquared(lastCamPos) > 1e-8
      || camera.quaternion.angleTo(lastCamQuat) > 2e-5);
    lastCamPos.copy(camera.position); lastCamQuat.copy(camera.quaternion);
    const animating = visibleMove || busy || camSpring.active || !!walk;
    const waves = onLake && waterRate > 0 && now - lastWater > 30;      // only the water moves: 30 frames a second do
    if (animating || dirty > 0 || waves) {
      photo?.cancel(now);                // any change drops the photoreal view
      if (HIGH_QUALITY && !animating && dirty <= 0) refine(dt, true); else { fine = 0; draw(dt, animating || dirty > 0, busy || dirty > 0); }
      if (animating || dirty > 0) lastFrame = 0; else watchWaves(now); lastWater = now;
      if (!animating && dirty > 0) dirty--;
    } else if (!waterRate || !onLake) {
      lastFrame = 0; if (!photo?.frame(now) && HIGH_QUALITY && fine < FINE) refine();      // at rest
    }
  });
  /* One frame. moved: boat or camera changed (else the lake keeps its mirror picture), boat: the boat itself
     changed (new shadows; turning the camera leaves them as they are). */
  const _size = new THREE.Vector2(); renderer.shadowMap.autoUpdate = false;
  const before = new Set(), beforeDraw = (fn) => { before.add(fn); return () => before.delete(fn); };      // pictures a frame needs first (mirror.js)
  function draw(dt = 0, moved = true, boat = true) {
    if (moved || boat) aoReady = false;
    if (boat) renderer.shadowMap.needsUpdate = true;
    if (sceneKind === 'water') {
      renderer.getDrawingBufferSize(_size); camera.updateMatrixWorld();
      lake.update({ w: _size.x, h: _size.y, exposure: exposureWant / (interior ? (look ? 1.8 : 1.6) : 1), interior, changed: moved, boat });
    }
    if (before.size) { renderer.getDrawingBufferSize(_size); for (const fn of before) fn({ w: _size.x, h: _size.y, changed: moved || boat }); }
    // the picture is always drawn into the second target, whichever passes are on
    composer.writeBuffer = composer.renderTarget1; composer.readBuffer = composer.renderTarget2;
    sameView = !moved && !boat; composer.render(dt); sameView = false;
  }

  /* ---------- Shaders ----------
     Drawing a new model would build its 50 or so shaders one after another, seconds on Windows. Here they are all started
     at once, the graphics driver works on several at a time, and the first frame waits until they are ready. */
  let warming = 0, warmed = null;              // warmed: resolves when the shaders of this model are there
  const drawable = (all) => { const list = []; const go = (o, on) => { on &&= o.visible; if (o.isMesh && (all ? !on : on)) list.push(o); o.children.forEach((c) => go(c, on)); }; go(scene, true); return list; };
  function compile(meshes) {
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(composer.renderTarget2);      // shaders differ between screen and target
    let left; try { left = renderer.compile({ traverse: (fn) => meshes.forEach(fn), traverseVisible() {} }, camera, scene); } finally { renderer.setRenderTarget(was); }
    // as renderer.compileAsync, which breaks when a material is thrown away meanwhile (another boat chosen)
    return new Promise((done) => {
      const look = () => { for (const m of left) { const p = renderer.properties.get(m).currentProgram; if (!p || p.isReady()) left.delete(m); } if (left.size) setTimeout(look, 10); else done(); };
      look();
    });
  }
  const onStage = (o) => { for (; o; o = o.parent) if (o === scene) return true; return false; };
  const warm = () => (warmed = getReady());
  async function getReady() {
    warming++;
    try { await Promise.race([compile(drawable(false)), new Promise((r) => setTimeout(r, 12000))]); }
    catch (err) { console.warn('[stage] shaders will be built while drawing', err); }
    finally { warming--; invalidate(4); lastFrame = 0; }
    // later, in quiet moments: the shaders of the options that are not chosen, so a click shows them at once
    const rest = drawable(true), idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 60));
    const next = () => { const some = rest.splice(0, 12); if (warming || !some.length || !onStage(some[0])) return; try { compile(some).catch(() => {}); } catch { return; } idle(next, { timeout: 1500 }); };
    setTimeout(() => idle(next), 2500);
  }

  /* ---------- Hooks for photo mode (engine/photo.js) ---------- */
  /* Rich look (engine/look.js, trial): the light volume replaces the even studio light, so the sun can be a real one */
  let look = null, restWater = null;
  const lightListeners = new Set();
  const onLight = (fn) => { lightListeners.add(fn); return () => lightListeners.delete(fn); };   // day or evening, called after a change
  function setLook(l) {
    if (!l && !look) return;
    look = l; const w = lake.uniforms;
    restWater ??= ['sunDir', 'absorb', 'scatter'].map((k) => [k, w[k].value.clone()]);
    if (l) {
      sun.userData.time = null;                                  // setTheme below puts the sun in its place
      sun.shadow.mapSize.set(4096, 4096); sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.radius = 2.5; sun.shadow.normalBias = 0.012;
      frameShadow(!!drive);
      if (gtao) { gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.2, thickness: 0.8, scale: 1.15, samples: 16 }); gtao.blendIntensity = 1; }
      w.absorb.value.set(0.50, 0.185, 0.115); w.scatter.value.set(0.030, 0.056, 0.082); w.glow.value = 0.2;      // deeper, bluer lake
    } else {
      sun.position.copy(sunRest); sun.color.set(0xfff4e5); sun.shadow.normalBias = 0.02; sun.shadow.radius = 1;
      restWater.forEach(([k, v]) => w[k].value.copy(v)); w.glow.value = 0.27; fitShadow();
      if (gtao) { gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 16 }); gtao.blendIntensity = 0.85; }
    }
    setTheme(themeNow); invalidate(4);
  }
  /* The shadow picture holds the whole boat: a corner outside it has no shadow, and the sun would shine through the roof there.
     In the drive the sun goes round the boat, so the frame fits from every side. */
  function frameShadow(round) {
    const D = sun.position.clone().normalize(), up = new THREE.Vector3(), side = new THREE.Vector3(), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    let l = -2, r = 2, t = 2, b = -2;
    for (let k = 0; k < (round ? 72 : 1); k++, D.applyAxisAngle(Y, Math.PI / 36)) {
      side.crossVectors(Y, D).normalize(); up.crossVectors(D, side);
      for (let i = 0; i < 8; i++) {
        p.set(i & 1 ? boatBox.max.x : boatBox.min.x, i & 2 ? boatBox.max.y : boatBox.min.y, i & 4 ? boatBox.max.z : boatBox.min.z);
        const x = p.dot(side), y = p.dot(up); l = Math.min(l, x); r = Math.max(r, x); b = Math.min(b, y); t = Math.max(t, y);
      }
    }
    const e = round ? 0.6 : 0.15, c = sun.shadow.camera;               // the boat also rocks
    Object.assign(c, { left: l - e, right: r + e, top: t + e, bottom: b - e, near: 5, far: 70 }); c.updateProjectionMatrix();
  }
  /* Test drive: d = { frame(dt, now), shadows() → true when the sun has turned on the boat }; null gives the stage back */
  function setDrive(d) {
    if (d) { camSpring.stop(); walk = null; fitted = null; closeLens = null; if (interior) setInterior(false); }
    if (gtao) gtao.enabled = !d; edges.enabled = !!d;
    if (look && !d !== !drive) frameShadow(!!d);
    drive = d; controls.enabled = !d; lastFrame = 0; slow.length = 0; resize(); invalidate(4);
  }
  /* Walking in or out during the drive: the eye gets used to the light by itself */
  const setInside = (on) => { interior = on; exposureWant = exposureOf(themeNow === 'dark'); };
  let photo = null, paused = false;
  // Hidden behind something full-size (e.g. the interior 360° view): draw nothing, no photo mode
  const setPaused = (on) => { paused = !!on; photo?.cancel(); if (!paused) invalidate(3); };
  const setPhoto = (p) => { photo = p; };
  const renderBase = () => draw();
  // Hide the stage helpers the path tracer must not see; returns a restore function
  function hideHelpers() {
    const extra = []; scene.traverse((o) => { if (o.userData.rasterOnly) extra.push(o); });   // e.g. ceiling reflections
    const list = [lake.sky, lake.water, floor, blob, ...extra].map((m) => [m, m.visible]);
    list.forEach(([m]) => (m.visible = false));
    return () => list.forEach(([m, v]) => (m.visible = v));
  }
  // Saved images: landscape 3:2 photo, standard lens, no panel offset; returns an end function
  const CAPTURE_ASPECT = 3 / 2;
  function frameForCapture(width) {
    const height = Math.round(width / CAPTURE_ASPECT);
    camera.clearViewOffset();
    camera.aspect = CAPTURE_ASPECT; camera.fov = lensFor(CAPTURE_ASPECT);
    camera.updateProjectionMatrix();
    return height;
  }
  function beginCapture(width) {
    capturing = true;
    const pr = renderer.getPixelRatio();
    const height = frameForCapture(width);
    renderer.setPixelRatio(1); renderer.setSize(width, height, false);
    composer.setPixelRatio(1); composer.setSize(width, height);
    return () => { renderer.setPixelRatio(pr); capturing = false; resize(); invalidate(3); };
  }

  /* ---------- Model loading ---------- */
  // Draco decoder shipped with the app (assets/draco, from three@0.160.0) so hosts that block
  // third-party downloads (e.g. artifact pages) still decode the model
  const draco = new DRACOLoader().setDecoderPath(new URL('../../assets/draco/', import.meta.url).href);
  const gltfLoader = new GLTFLoader().setDRACOLoader(draco);
  // Compressed models (scripts/meshopt.mjs): WebAssembly where the host allows it, else the plain JavaScript decoder
  const decoderReady = (async () => {
    let d = MeshoptDecoder;
    try { await WebAssembly.compile(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); await d.ready; }
    catch { ({ MeshoptDecoder: d } = await import('../vendor/meshopt_decoder_reference.js')); console.info('[stage] WebAssembly blocked: JavaScript decoder'); }
    gltfLoader.setMeshoptDecoder(d);
  })();

  // fetch + JSON with download progress (0..1). The size comes from Content-Length when the
  // response is not compressed; otherwise it is estimated and the fraction creeps towards 1.
  /* A download on a phone can break off: try again a few times before giving up. No data for
     20 s counts as broken too. The retries skip the browser cache, which may hold half a file. */
  async function fetchJson(url, onProgress) {
    for (let n = 0; ; n++) {
      const stop = new AbortController();
      try { return await fetchJsonOnce(url, onProgress, stop, n > 0); }
      catch (err) {
        stop.abort();
        if (n >= 3) throw err;
        console.warn(`[stage] download broke off, trying again (${n + 1})`, url, err);
        await new Promise((r) => setTimeout(r, 700 * 2 ** n));
      }
    }
  }
  async function fetchJsonOnce(url, onProgress, stop, again) {
    let timer; const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), 20000); };
    alive();
    try { return await readJson(url, onProgress, { signal: stop.signal, ...(again && { cache: 'reload' }) }, alive); }
    finally { clearTimeout(timer); }
  }
  async function readJson(url, onProgress, init, alive) {
    const sent = init?.cache ? null : early.get(url); early.delete(url);
    if (sent) init?.signal?.addEventListener('abort', () => sent.stop.abort());
    const res = await (sent ? sent.answer : fetch(fresh(url), init));
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const enc = res.headers.get('content-encoding');
    const total = !enc || enc === 'identity' ? +res.headers.get('content-length') || 0 : 0;
    if (!res.body || !onProgress) return res.json();
    const reader = res.body.getReader(), chunks = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      alive(); chunks.push(value); got += value.length;
      onProgress(total ? Math.min(1, got / total) : 1 - Math.exp(-got / 8e6));
    }
    onProgress(1);
    const buf = new Uint8Array(got); let o = 0;
    for (const c of chunks) { buf.set(c, o); o += c.length; }
    chunks.length = 0;
    return JSON.parse(new TextDecoder().decode(buf));
  }
  async function loadGLB(url, onProgress) {
    let gltf; await decoderReady;
    if (/\.json$/i.test(url)) {
      // Packed glTF (scripts/pack-web.mjs): unpack the embedded geometry ourselves and parse
      // it as an in-memory GLB, so the browser never fetches data:/blob: URLs. Textures are
      // ordinary image files next to the model.
      const json = await fetchJson(url, (f) => onProgress?.(f * 0.85));   // download: most of the wait
      onProgress?.(0.9);
      let bin = null;
      const uri = json.buffers?.[0]?.uri;
      if (uri?.startsWith('data:')) { bin = base64ToBytes(uri.slice(uri.indexOf(',') + 1)); delete json.buffers[0].uri; }
      gltf = await gltfLoader.parseAsync(buildGLB(json, bin), url.slice(0, url.lastIndexOf('/') + 1));
    } else {
      gltf = await gltfLoader.loadAsync(url, (e) => e.total && onProgress?.(e.loaded / e.total));
    }
    const root = gltf.scene, late = root.userData.laterBox;              // room taken by the half that comes later (scripts/split.mjs)
    if (late) root.userData.later = new THREE.Box3(new THREE.Vector3(...late.min), new THREE.Vector3(...late.max));
    root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        // Glass from Archicad usually comes as transparent; keep it from hiding things behind it.
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (m.transparent) m.depthWrite = false;
          // A wall seen exactly edge-on gets a rough depth at the antialiasing samples and showed through the cladding in
          // front of it as a thin light line: the slope factor puts steep faces a little further back.
          else { m.polygonOffset = true; m.polygonOffsetFactor = 1; m.polygonOffsetUnits = 0; }
        });
      }
    });
    return root;
  }

  /* Real exports: fix units/orientation, centre on X/Z, keep waterline (Y=0) as modelled.
     transform: { units: 'm'|'cm'|'mm', rotateY: degrees, offset: [x,y,z], autoCenter: true } */
  /* Box of the whole boat, with the parts that are still on their way, so it stands in the same place either way */
  const wholeBox = (o) => { const b = new THREE.Box3().setFromObject(o); if (o.userData.later) b.union(o.userData.later.clone().applyMatrix4(o.matrixWorld)); return b; };
  function normalize(object3d, t = {}) {
    const unitScale = { m: 1, cm: 0.01, mm: 0.001 }[t.units ?? 'm'] ?? 1;
    object3d.scale.multiplyScalar(unitScale * (t.scale ?? 1));
    if (t.rotateY) object3d.rotation.y += THREE.MathUtils.degToRad(t.rotateY);
    object3d.updateMatrixWorld(true);
    const box = wholeBox(object3d);
    if (t.at) { object3d.position.x += t.at[0]; object3d.position.z += t.at[1]; }        // a fixed place, so cameras stay right when an end of the boat changes
    else if (t.autoCenter !== false && !box.isEmpty()) {
      const c = box.getCenter(new THREE.Vector3());
      object3d.position.x -= c.x; object3d.position.z -= c.z;
    }
    // ground: stand the boat on the studio floor, at y = 0 or at the height given as a number (the floor
    // follows, so cameras measured on the boat stay right). Optional CFG_ parts
    // (motor, ladders) are ignored so hiding them never leaves the boat hovering.
    if (t.ground && !box.isEmpty()) {
      object3d.updateMatrixWorld(true);
      const base = new THREE.Box3();
      object3d.traverse((o) => {
        if (!o.isMesh) return;
        for (let p = o; p && p !== object3d; p = p.parent) if (/^cfg_/i.test(p.name)) return;
        base.expandByObject(o);
      });
      const at = typeof t.ground === 'number' ? t.ground : 0; object3d.userData.groundY = at;
      object3d.position.y += at - (base.isEmpty() ? box : base).min.y;
    }
    if (t.offset) object3d.position.add(new THREE.Vector3(...t.offset));
    object3d.updateMatrixWorld(true);
    const size = wholeBox(object3d).getSize(new THREE.Vector3());
    const bottom = wholeBox(object3d).min.y;
    return { size: size.toArray().map((v) => +v.toFixed(2)), bottom: +bottom.toFixed(2) };
  }

  let waterline = 0.4;                         // m above the model's zero (its floats stand at -0.135)
  function fitShadow() {
    const half = Math.max(8, boatBox.getSize(new THREE.Vector3()).length() * 0.7);
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 60 });
    sun.shadow.camera.updateProjectionMatrix();
  }
  function setModel(object3d, { waterline: wl = 0.4 } = {}) {
    boatRoot.clear();
    boatRoot.add(object3d);
    // Fit shadow camera to the model
    object3d.updateMatrixWorld(true);
    const box = wholeBox(object3d);
    boatBox.copy(box); hull = null; waterline = wl; lake.setLevel(wl); lake.setBoat(box);
    fitShadow();
    // Contact shadow footprint: a little larger than the hull
    const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    blob.scale.set(s.x * 1.25, s.z * 1.6, 1);
    const ground = object3d.userData.groundY ?? 0;
    floor.position.y = ground; blob.position.set(c.x, ground + 0.004, c.z);
    // Sliding doors (extras.slide on the node: offset of the open position, parent space)
    doors = []; doorT = doorWant = 0; object3d.traverse((o) => {
      const v = o.userData?.slide;
      if (Array.isArray(v)) doors.push({ o, base: o.position.clone(), slide: new THREE.Vector3(...v) });
    });
    placeDoors();
    invalidate(4); photo?.changed('geometry');
  }

  /* Interior views: preset.inside = true. The camera stands in the room and the
     orbit becomes "look around in place" (target 10 cm ahead, no zoom/pan) with a
     wider lens. Exterior limits come back once the flight out has landed. */
  const EXTERIOR = { min: 5, max: 42 };
  function setInterior(on) {
    interior = on;
    controls.enableZoom = !on; controls.enablePan = !on;
    controls.maxPolarAngle = on ? Math.PI * 0.85 : Math.PI * 0.48;   // inside you may look up at the ceiling
    controls.minDistance = 0.01;               // relaxed during the flight
    controls.maxDistance = on ? 100 : Math.max(EXTERIOR.max, fitMax);
    pendingExteriorLimits = !on;
    setTheme(themeNow);                        // exposure differs inside
  }

  /* ---------- Front doors and the walk through them ---------- */
  const DOOR_TIME = 1.3;                        // s, closed → open
  let doors = [], doorT = 0, doorWant = 0;
  const boatBox = new THREE.Box3();
  const ease = (t) => t * t * (3 - 2 * t);
  function stepDoors(dt) {                      // true while they move
    if (!doors.length || Math.abs(doorT - doorWant) <= 1e-4) return false;
    doorT += Math.sign(doorWant - doorT) * Math.min(Math.abs(doorWant - doorT), dt / DOOR_TIME); placeDoors(); return true;
  }
  function placeDoors() { const e = ease(doorT); for (const d of doors) d.o.position.copy(d.base).addScaledVector(d.slide, e); }
  function setDoors(open, { instant = false } = {}) {
    doorWant = open ? 1 : 0;
    if (instant || reducedMotion()) { doorT = doorWant; placeDoors(); invalidate(); }
  }
  const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
  const easeInOutInv = (u) => (u < 0.5 ? Math.cbrt(u / 4) : 1 - Math.cbrt(2 * (1 - u)) / 2);
  /* How far along the path (0..1) the camera first comes within half a metre of a closed door leaf */
  function reachDoors(path) {
    if (!doors.length) return null;
    const boxes = doors.map(({ o, base }) => {
      const b = new THREE.Box3().setFromObject(o), shift = base.clone().sub(o.position);      // open or half open now: back to shut
      shift.applyMatrix3(new THREE.Matrix3().setFromMatrix4(o.parent.matrixWorld));
      return b.translate(shift).expandByScalar(0.5);
    });
    for (let i = 0; i <= 200; i++) { const p = path.getPointAt(i / 200); if (boxes.some((b) => b.containsPoint(p))) return i / 200; }
    return null;
  }
  /* Walk in or out through the front door. entry: { outside: [x,y,z], inside: [x,y,z] } in
     viewer coordinates (in front of the door on the deck, just past it in the room).
     preset: where it ends (an interior camera going in, an exterior one going out). */
  function walkThrough(entry, preset, { inward = true } = {}) {
    camSpring.stop();
    if (reducedMotion()) { setDoors(inward, { instant: true }); flyTo(preset, { instant: true }); return; }
    const V = (a) => new THREE.Vector3(...a);
    hull = null; fitted = null;
    const last = framed(preset);
    const out = V(entry.outside), inn = V(entry.inside), end = V(last.pos), endT = V(last.target);
    const p0 = camera.position.clone();
    const into = inn.clone().sub(out).normalize();          // looking through the doorway
    const room = inn.clone().addScaledVector(into, 3);      // a point in the room
    const mid = out.clone().add(inn).multiplyScalar(0.5);   // the doorway
    const look0 = inward ? controls.target.clone() : p0.clone().add(controls.target.clone().sub(p0).normalize().multiplyScalar(3));
    // Going in from anywhere around the boat: first circle round it (looking at the boat) to a
    // point straight in front of the bow doors, then walk up to them while they open.
    const pts = [p0], tgs = [look0];
    if (inward) {
      const c = boatBox.isEmpty() ? new THREE.Vector3() : boatBox.getCenter(new THREE.Vector3());
      const hx = boatBox.isEmpty() ? 6 : (boatBox.max.x - boatBox.min.x) / 2, hz = boatBox.isEmpty() ? 3 : (boatBox.max.z - boatBox.min.z) / 2;
      const rx = hx + 5.5, rz = hz + 5.5;
      const ang = (p) => Math.atan2((p.z - c.z) / rz, (p.x - c.x) / rx);
      const s0 = Math.max(1, Math.hypot((p0.x - c.x) / rx, (p0.z - c.z) / rz));
      const a0 = ang(p0), a1 = ang(out);
      let d = a1 - a0; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
      const front = out.clone().addScaledVector(into, -3.2); front.y = out.y + 0.35;   // in front of the doors
      const centre = new THREE.Vector3(c.x, Math.max(1.2, c.y), c.z);
      if (Math.abs(d) > 0.5 || p0.distanceTo(front) > 6) {
        const n = Math.max(1, Math.ceil(Math.abs(d) / (Math.PI / 6)));
        const h0 = Math.min(6, Math.max(2.6, p0.y));
        for (let k = 1; k < n; k++) {
          const f = k / n, a = a0 + d * f, s = s0 + (1 - s0) * f;
          pts.push(new THREE.Vector3(c.x + Math.cos(a) * rx * s, h0 + (front.y - h0) * f, c.z + Math.sin(a) * rz * s));
          tgs.push(centre);
        }
        pts.push(front); tgs.push(mid);
      }
      pts.push(out, inn, end); tgs.push(mid, room, endT);
    } else {
      // Out: step back through the doorway still facing the room (the doors close in front of
      // you), then rise to the view.
      pts.push(inn, out, end); tgs.push(room, inn.clone(), endT);
    }
    const path = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const len = path.getLength(), lens = path.getLengths(400);
    // arc fraction of each control point (the aim is keyed to them) and of the doorway
    const near = (q) => { let best = 0, bd = Infinity; for (let i = 0; i <= 400; i++) { const dd = path.getPoint(i / 400).distanceTo(q); if (dd < bd) { bd = dd; best = lens[i] / len; } } return best; };
    const keys = pts.map((q, i) => (i === 0 ? 0 : i === pts.length - 1 ? 1 : near(q)));
    for (let i = 1; i < keys.length; i++) keys[i] = Math.max(keys[i], keys[i - 1] + 1e-4);
    const door = near(mid);
    let openAt = inward ? Math.max(0, near(out) - 0.12) : 0, wait = 0;
    const dur = Math.min(9, Math.max(3.6, 2 + len * 0.2));
    // The leaves are fully open before the camera gets to them: going in they start early enough,
    // going out the first step waits for them when the walk starts right behind closed doors.
    const reach = reachDoors(path);
    if (reach != null) {
      const at = easeInOutInv(reach) * dur, need = DOOR_TIME * (inward ? 1 : 1 - doorT) + 0.1;
      if (inward) openAt = Math.min(openAt, easeInOut(Math.max(0, at - need) / dur));
      else wait = Math.max(0, need - at);
    }
    controls.minDistance = 0.01; controls.maxPolarAngle = Math.PI * 0.85;
    if (openAt === 0) setDoors(true);
    walk = { path, keys, tgs, t: 0, wait, dur, door, openAt, opened: openAt === 0, inward, preset, switched: false };
  }
  const _aim = new THREE.Vector3();
  function aimAt(w, u) {
    const k = w.keys; let i = 0;
    while (i < k.length - 2 && u > k[i + 1]) i++;
    const f = Math.min(1, Math.max(0, (u - k[i]) / (k[i + 1] - k[i])));
    return _aim.copy(w.tgs[i]).lerp(w.tgs[i + 1], f * f * (3 - 2 * f));
  }
  function stepWalk(dt) {
    const w = walk;
    if (w.wait > 0) { w.wait -= dt; return; }                 // the doors are still opening
    w.t = Math.min(1, w.t + dt / w.dur);
    const u = easeInOut(w.t);
    camera.position.copy(w.path.getPointAt(u));
    controls.target.copy(aimAt(w, u));
    if (!w.opened && u >= w.openAt) { w.opened = true; setDoors(true); }
    if (!w.switched && u >= w.door) { w.switched = true; setInterior(w.inward); controls.minDistance = 0.01; if (!w.inward) setDoors(false); }
    if (w.t >= 1) endWalk();
  }
  function endWalk() {
    const w = walk; if (!w) return;
    walk = null;
    if (!w.opened) setDoors(true, { instant: true });
    if (!w.switched) { setInterior(w.inward); if (!w.inward) setDoors(false); }
    flyTo(w.preset, { instant: true });
  }
  const isWalking = () => !!walk;

  /* Views of the whole boat (preset.fit): the preset gives the direction, frame.js the distance that shows
     the boat in the free area. It stays fitted while the window or the sheet changes, until the visitor
     turns the boat or another view is chosen. safeArea: () => free rectangle in px { x0, y0, x1, y1 }. */
  const setSafeArea = (fn) => { safeArea = fn; refit(); };
  function framed(preset) {
    const free = preset.fit && !preset.inside && safeArea?.();
    if (!free || free.x1 - free.x0 < 80 || free.y1 - free.y0 < 60) return preset;
    hull ??= hullPoints(boatRoot); if (!hull.length) return preset;
    const w = Math.max(1, container.clientWidth - insets.right), h = Math.max(1, container.clientHeight - insets.bottom - insets.top);
    const k = 2 * Math.tan(lensFor(w / h, false) / DEG / 2) / h, cx = w / 2, cy = insets.top + h / 2;      // slope per px, middle of the lens
    const { pos, target } = fitPose(hull, { pos: new THREE.Vector3(...preset.pos), target: new THREE.Vector3(...preset.target) },
      { x0: (free.x0 - cx) * k, x1: (free.x1 - cx) * k, y0: (cy - free.y1) * k, y1: (cy - free.y0) * k });
    fitMax = pos.distanceTo(target) + 1;               // a long boat on a small screen: further away than the usual limit
    if (!interior) controls.maxDistance = Math.max(EXTERIOR.max, fitMax);
    return { ...preset, pos: pos.toArray(), target: target.toArray() };
  }
  function refit() {
    if (!fitted || walk || capturing || interior) return;
    const p = framed(fitted), pos = new THREE.Vector3(...p.pos), target = new THREE.Vector3(...p.target);
    if (camSpring.active) camSpring.to(pos, target);
    else { camera.position.copy(pos); controls.target.copy(target); }
  }
  controls.addEventListener('start', () => { fitted = null; });

  function flyTo(preset, { instant = false } = {}) {
    const cut = !!walk;                                            // a walk through the door ends here, halfway
    walk = null; hull = null; fitMax = 0;                          // options may have changed what is on the boat
    fitted = preset.fit && !preset.inside ? preset : null;
    preset = framed(preset); closeLens = preset.fov ?? null;
    const pos = new THREE.Vector3(...preset.pos);
    let target = new THREE.Vector3(...preset.target);
    nearest = closeLens ? Math.min(EXTERIOR.min, pos.distanceTo(target) * 0.7) : EXTERIOR.min;
    if (!preset.inside) { controls.minDistance = 0.01; pendingExteriorLimits = true; }
    if (cut || !!preset.inside !== interior) setInterior(!!preset.inside);      // cut: the walk had lifted the outside limits
    if (!preset.inside && (cut || !instant)) setDoors(false);      // out by another view than the walk (instant: a picture for the PDF)
    if (preset.inside) target = pos.clone().add(target.sub(pos).normalize().multiplyScalar(0.1));
    if (instant || reducedMotion()) {
      camera.position.copy(pos);
      controls.target.copy(target);
      camSpring.stop();
    } else {
      camSpring.to(pos, target);
    }
  }

  /* ---------- Snapshot (PNG) ---------- */
  /* Where the visible boat falls in the capture frame, in pixels: [x0, y0, x1, y1] */
  const _v = new THREE.Vector3(), _b = new THREE.Box3();
  function visibleBounds(width, height, from = -Infinity) {      // from: leave out what is lower than this height
    camera.updateMatrixWorld(); boatRoot.updateMatrixWorld(true);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    boatRoot.traverse((m) => {
      if (!m.isMesh || !m.geometry || !shown(m) || m.userData.rasterOnly) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      _b.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
      if (_b.max.y < from) return;
      _b.min.y = Math.max(_b.min.y, from);
      for (let i = 0; i < 8; i++) {
        _v.set(i & 1 ? _b.max.x : _b.min.x, i & 2 ? _b.max.y : _b.min.y, i & 4 ? _b.max.z : _b.min.z).project(camera);
        if (_v.z > 1) continue;                  // behind the camera
        const x = (_v.x + 1) / 2 * width, y = (1 - _v.y) / 2 * height;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
    });
    return x1 > x0 ? [x0, y0, x1, y1] : null;
  }

  /* fit: centre the boat and let it fill this share of the frame (e.g. 0.8), same viewpoint */
  function snapshot(width = 2400, { fit = 0, best = false } = {}) {
    const prev = { pr: renderer.getPixelRatio() };
    const height = frameForCapture(width);   // landscape photo framing
    const r = fit && !interior ? visibleBounds(width, height, sceneKind === 'water' ? waterline - 0.4 : undefined) : null;
    if (r) {
      const cw = r[2] - r[0], ch = r[3] - r[1], aspect = width / height;
      const w = Math.max(cw / fit, (ch / fit) * aspect), h = w / aspect;
      camera.setViewOffset(width, height, (r[0] + r[2]) / 2 - w / 2, (r[1] + r[3]) / 2 - h / 2, w, h);
      camera.updateProjectionMatrix();
    }
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(1);
    composer.setSize(width, height);
    draw();                                  // same AO + anti-aliasing as on screen
    if (best && HIGH_QUALITY) for (fine = 0; fine < 16;) refine();
    const url = renderer.domElement.toDataURL('image/png');
    renderer.setPixelRatio(prev.pr);
    resize();
    return url;
  }

  // Scene content changed (option applied, model swapped, texture arrived): tell photo mode
  const isInterior = () => interior;
  const sceneChanged = (kind = 'geometry') => { photo?.changed(kind); invalidate(); };

  return {
    THREE, renderer, scene, camera, controls, boatRoot, setTheme, setTime, time: () => timeNow(), timeWanted: () => timeWant, setScene, sceneWanted: () => sceneWant, lake, setModel, normalize, loadGLB, flyTo,
    waterline: () => waterline, snapshot, refineNow: refine, tickers, setInsets, setSafeArea, walkThrough, setDoors, isWalking, setEnvironment, invalidate, sceneChanged, composer, gtao, highQuality: HIGH_QUALITY,
    // photo mode hooks
    warm, whenWarm: () => warmed, setLook, onLight, beforeDraw, setDrive, setInside, doorsMoving: () => doors.length > 0 && Math.abs(doorT - doorWant) > 1e-4, sun, setPhoto, renderBase, hideHelpers, beginCapture, setPaused,
    hdrEquirect: () => hdrEquirect, sceneKind: () => sceneKind, isInterior,
  };
}

/* base64 → bytes without fetch(data:) */
function base64ToBytes(b64) {
  const s = atob(b64), out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/* Assemble a GLB container (JSON chunk + optional BIN chunk) in memory */
function buildGLB(json, bin) {
  const enc = new TextEncoder().encode(JSON.stringify(json));
  const jsonLen = Math.ceil(enc.length / 4) * 4;
  const binLen = bin ? Math.ceil(bin.length / 4) * 4 : 0;
  const total = 12 + 8 + jsonLen + (bin ? 8 + binLen : 0);
  const buf = new ArrayBuffer(total), dv = new DataView(buf), u8 = new Uint8Array(buf);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jsonLen, true); dv.setUint32(16, 0x4e4f534a, true);
  u8.set(enc, 20); u8.fill(0x20, 20 + enc.length, 20 + jsonLen);       // pad JSON with spaces
  if (bin) {
    const o = 20 + jsonLen;
    dv.setUint32(o, binLen, true); dv.setUint32(o + 4, 0x004e4942, true);
    u8.set(bin, o + 8);                                                // BIN pads with zeros
  }
  return buf;
}

/* Seamless studio backdrop (cyclorama look): light pool low-centre, soft vignette to the corners */
function studioGradient(dark) {
  const w = 1024, h = 1024;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const stops = dark
    ? [[0, '#3a3a3d'], [0.45, '#1f1f21'], [1, '#070708']]
    : [[0, '#f4f4f5'], [0.45, '#dedee0'], [1, '#a9a9ad']];
  const grd = g.createRadialGradient(w * 0.42, h * 0.62, 0, w * 0.42, h * 0.62, w * 0.82);
  for (const [o, col] of stops) grd.addColorStop(o, col);
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  // Fine noise kills 8-bit banding in the gradient
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 3; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* Radial falloff used for the contact shadow */
function blobTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  grd.addColorStop(0.7, 'rgba(255,255,255,0.22)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  return t;
}
