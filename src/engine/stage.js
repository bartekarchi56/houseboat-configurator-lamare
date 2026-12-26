/* =========================================================================
   Stage — renderer, environment, water, lighting, camera, model loading
   ========================================================================= */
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
import { CameraSpring } from './spring.js';
import { hullPoints, fitPose } from './frame.js';

const THREE_VERSION = '0.160.0';
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// High quality (ambient occlusion, real glass) on desktops; phones get the lighter path.
// Override with ?quality=high or ?quality=low (high also turns off automatic downgrading).
const QUALITY_PARAM = new URLSearchParams(location.search).get('quality');
export const HIGH_QUALITY = QUALITY_PARAM ? QUALITY_PARAM === 'high' : !matchMedia('(max-width: 820px), (pointer: coarse)').matches;
const ADAPTIVE = QUALITY_PARAM !== 'high';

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

  let capturing = false;             // a photo capture is driving the renderer
  // Frames still to draw; see "render on demand" below
  let dirty = 3;
  let interior = false, pendingExteriorLimits = false;   // interior camera mode (see setInterior)
  let exposureWant = 1.0, walk = null;                    // walk: scripted path through the front door
  const invalidate = (frames = 2) => { dirty = Math.max(dirty, frames); };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 600);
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
    type: THREE.HalfFloatType, samples: HIGH_QUALITY ? 4 : 2,
  }));
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null;
  if (HIGH_QUALITY) {
    gtao = new GTAOPass(scene, camera, 1, 1);
    gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 16 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 16 });
    gtao.blendIntensity = 0.85;
    composer.addPass(gtao);
  }
  composer.addPass(new OutputPass());

  /* ---------- Lights ---------- */
  const hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 0.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff4e5, 2.2);
  sun.position.set(12, 18, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  /* ---------- Water ---------- */
  const waterNormals = makeWaterNormalMap();
  waterNormals.wrapS = waterNormals.wrapT = THREE.RepeatWrapping;
  waterNormals.repeat.set(160, 160);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x05080c, roughness: 0.18, metalness: 0.0,
    normalMap: waterNormals, normalScale: new THREE.Vector2(0.12, 0.12),
    envMapIntensity: 1.1,
  });
  waterMat.name = 'SYS_Water';
  const water = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = true;
  scene.add(water);

  scene.fog = new THREE.Fog(0x000000, 40, 160);

  /* ---------- Studio floor (no water): invisible ground that only shows the shadow ---------- */
  const floorMat = new THREE.ShadowMaterial({ opacity: 0.35 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.visible = false;
  scene.add(floor);
  // Soft blurred contact shadow under the hull (like a studio render), sized in setModel()
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTexture(), color: 0x000000, transparent: true, depthWrite: false, opacity: 0.5 });
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blobMat);
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.004; blob.renderOrder = -1; blob.visible = false;
  scene.add(blob);

  let sceneKind = 'water', themeNow = 'dark';
  const studioBg = { dark: studioGradient(true), light: studioGradient(false) };
  function setScene(kind) {
    sceneKind = kind === 'studio' ? 'studio' : 'water';
    const studio = sceneKind === 'studio';
    water.visible = !studio;
    floor.visible = studio;
    blob.visible = studio;
    scene.fog.near = studio ? 1e4 : 40;
    scene.fog.far = studio ? 2e4 : 160;
    boatRoot.position.set(0, 0, 0); boatRoot.rotation.set(0, 0, 0);
    setTheme(themeNow);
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

  /* ---------- Model root ---------- */
  const boatRoot = new THREE.Group();
  boatRoot.name = 'BoatRoot';
  scene.add(boatRoot);

  /* ---------- Theme ---------- */
  function setTheme(theme) {
    themeNow = theme;
    const dark = theme === 'dark';
    const bg = new THREE.Color(dark ? 0x000000 : 0xffffff);
    // Studio: seamless radial gradient backdrop. Water: solid colour so the fog blends in.
    scene.background = sceneKind === 'studio' ? studioBg[dark ? 'dark' : 'light'] : bg;
    scene.fog.color.copy(bg);
    blobMat.opacity = dark ? 0.75 : 0.42;
    waterMat.color.set(dark ? 0x060a10 : 0x8fa4b0);
    waterMat.roughness = dark ? 0.18 : 0.22;
    // With the studio HDRI most light comes from the environment; the sun just casts the shadow.
    hemi.intensity = hdriLoaded ? (dark ? 0.15 : 0.3) : (dark ? 0.45 : 0.9);
    hemi.groundColor.set(dark ? 0x223344 : 0x8899aa);
    sun.intensity = hdriLoaded ? (dark ? 1.3 : 1.7) : (dark ? 2.0 : 2.6);
    exposureWant = (hdriLoaded ? (dark ? 0.9 : 1.0) : (dark ? 0.95 : 1.05)) * (interior ? 1.6 : 1);
    if (!walk) renderer.toneMappingExposure = exposureWant;   // a walk through the door eases it
    floorMat.opacity = dark ? 0.45 : 0.16;    // crisp sun shadow, kept light; the blob does the soft part
    invalidate?.();
  }

  /* ---------- Resize ---------- */
  // UI covering the canvas (side panel / bottom sheet). The boat is centred in
  // the free area by rendering an off-centre sub-view of a smaller "full" frame.
  const insets = { right: 0, bottom: 0, top: 0 };
  let safeArea = null, fitted = null, hull = null, fitMax = 0;      // whole-boat views, see framed()
  // Touch devices: sharp, but never more pixels than a tablet can draw smoothly
  const pixelRatio = (w, h) => Math.min(devicePixelRatio, 2, HIGH_QUALITY ? 2 : Math.max(1, Math.sqrt(3.2e6 / Math.max(1, w * h))));
  function resize() {
    if (capturing) return;                       // a picture is being taken: beginCapture's end resizes
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setPixelRatio(pixelRatio(w, h));
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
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

  // Adaptive quality: if moving frames are slow, drop ambient occlusion
  const slow = []; let lastFrame = 0;
  function watchSpeed(now, continuous) {
    if (!gtao?.enabled || !ADAPTIVE || document.visibilityState !== 'visible') return;
    if (continuous && lastFrame) {
      slow.push(now - lastFrame);
      if (slow.length > 60) slow.shift();
      if (slow.length === 60) {
        const median = [...slow].sort((a, b) => a - b)[30];
        if (median > 40) { gtao.enabled = false; console.info(`[stage] ${Math.round(median)} ms/frame — ambient occlusion off for this device`); }
      }
    }
    lastFrame = now;
  }

  renderer.setAnimationLoop((now) => {
    const dt = Math.min(clock.getDelta(), 1 / 20);
    const t = clock.elapsedTime;
    camSpring.update(dt);
    if (walk) stepWalk(dt);
    if (doors.length && Math.abs(doorT - doorWant) > 1e-4) {
      doorT += Math.sign(doorWant - doorT) * Math.min(Math.abs(doorWant - doorT), dt / DOOR_TIME);
      placeDoors(); invalidate();
    }
    if (Math.abs(renderer.toneMappingExposure - exposureWant) > 1e-3) {
      renderer.toneMappingExposure += (exposureWant - renderer.toneMappingExposure) * (1 - Math.exp(-dt * 3)); invalidate();
    }
    // Lens eases between exterior and interior; exterior distance limits return after landing
    const wantFov = lensFor(camera.aspect);
    if (Math.abs(camera.fov - wantFov) > 0.05) { camera.fov += (wantFov - camera.fov) * (1 - Math.exp(-dt * 6)); camera.updateProjectionMatrix(); invalidate(); }
    if (pendingExteriorLimits && !camSpring.active && !walk) { controls.minDistance = EXTERIOR.min; pendingExteriorLimits = false; }
    const moved = controls.update();
    const water = !reducedMotion() && sceneKind === 'water';
    if (water) {
      waterNormals.offset.x = t * 0.004;
      waterNormals.offset.y = t * 0.0025;
      boatRoot.position.y = Math.sin(t * 0.7) * 0.025;
      boatRoot.rotation.z = Math.sin(t * 0.55) * 0.004;
      boatRoot.rotation.x = Math.sin(t * 0.43 + 1) * 0.003;
    }
    if (capturing || paused) return;     // a photo capture is driving the renderer / stage hidden
    let busy = false;
    for (const fn of tickers) if (fn(dt, t)) busy = true;
    // Orbit damping keeps reporting "moved" for ~2 s with invisible sub-millimetre
    // changes; only count movement you can actually see, so the view comes to rest.
    const visibleMove = moved && (camera.position.distanceToSquared(lastCamPos) > 1e-8
      || camera.quaternion.angleTo(lastCamQuat) > 2e-5);
    lastCamPos.copy(camera.position); lastCamQuat.copy(camera.quaternion);
    const animating = water || visibleMove || busy || camSpring.active || !!walk;
    if (animating || dirty > 0) {
      photo?.cancel(now);                // any change drops the photoreal view
      composer.render(dt);
      watchSpeed(now, animating);
      if (!animating) dirty--;
    } else {
      lastFrame = 0;
      photo?.frame(now);                 // at rest: refine into a photoreal still
    }
  });

  /* ---------- Hooks for photo mode (engine/photo.js) ---------- */
  let photo = null, paused = false;
  // Hidden behind something full-size (e.g. the interior 360° view): draw nothing, no photo mode
  const setPaused = (on) => { paused = !!on; photo?.cancel(); if (!paused) invalidate(3); };
  const setPhoto = (p) => { photo = p; };
  const renderBase = () => composer.render(0);
  // Hide the stage helpers the path tracer must not see; returns a restore function
  function hideHelpers() {
    const extra = []; scene.traverse((o) => { if (o.userData.rasterOnly) extra.push(o); });   // e.g. ceiling reflections
    const list = [water, floor, blob, ...extra].map((m) => [m, m.visible]);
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
    const res = await fetch(url, init);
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
    const root = gltf.scene;
    root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        // Glass from Archicad usually comes as transparent; keep it from hiding things behind it.
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => { if (m.transparent) m.depthWrite = false; });
      }
    });
    return root;
  }

  /* Real exports: fix units/orientation, centre on X/Z, keep waterline (Y=0) as modelled.
     transform: { units: 'm'|'cm'|'mm', rotateY: degrees, offset: [x,y,z], autoCenter: true } */
  function normalize(object3d, t = {}) {
    const unitScale = { m: 1, cm: 0.01, mm: 0.001 }[t.units ?? 'm'] ?? 1;
    object3d.scale.multiplyScalar(unitScale * (t.scale ?? 1));
    if (t.rotateY) object3d.rotation.y += THREE.MathUtils.degToRad(t.rotateY);
    object3d.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object3d);
    if (t.autoCenter !== false && !box.isEmpty()) {
      const c = box.getCenter(new THREE.Vector3());
      object3d.position.x -= c.x; object3d.position.z -= c.z;
    }
    // ground: stand the boat on the studio floor, at y = 0 or at the height given as a number (the floor
    // follows, so cameras and plates measured on the boat stay right). Optional CFG_ parts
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
    const size = new THREE.Box3().setFromObject(object3d).getSize(new THREE.Vector3());
    const bottom = new THREE.Box3().setFromObject(object3d).min.y;
    return { size: size.toArray().map((v) => +v.toFixed(2)), bottom: +bottom.toFixed(2) };
  }

  function setModel(object3d) {
    boatRoot.clear();
    boatRoot.add(object3d);
    // Fit shadow camera to the model
    const box = new THREE.Box3().setFromObject(object3d);
    boatBox.copy(box); hull = null;
    const size = box.getSize(new THREE.Vector3()).length();
    const half = Math.max(8, size * 0.7);
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half });
    sun.shadow.camera.updateProjectionMatrix();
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
    preset = framed(preset);
    const pos = new THREE.Vector3(...preset.pos);
    let target = new THREE.Vector3(...preset.target);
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
  /* plate: { img, waterY, margin } = a water-and-sky photo rendered in Blender from this same
     camera position (scripts/plates), its frame `margin` times wider than the capture lens. The
     boat is drawn on it: the plate is the background, a water plane at the waterline hides
     what is under water and shows the plate plus the boat's rippled reflection. */
  function snapshot(width = 2400, { fit = 0, plate = null } = {}) {
    const prev = { pr: renderer.getPixelRatio() };
    const height = frameForCapture(width);   // landscape photo framing
    const onPlate = plate && !plate.pano;    // on the water the floats are mostly under it: frame what shows
    const r = fit && !interior ? visibleBounds(width, height, onPlate ? (plate.waterY ?? 0.4) - 0.4 : undefined) : null;
    let win = [0, 0, width, height];
    if (r) {
      const cw = r[2] - r[0], ch = r[3] - r[1], aspect = width / height;
      const room = onPlate ? plate.margin : Infinity;                                       // never past the edge of the plate
      const w = Math.min(Math.max(cw / fit, (ch / fit) * aspect), room * width), h = w / aspect;
      const keepIn = (at, len, full) => (onPlate ? Math.min(Math.max(at, -(room - 1) / 2 * full), (room + 1) / 2 * full - len) : at);
      win = [keepIn((r[0] + r[2]) / 2 - w / 2, w, width), keepIn((r[1] + r[3]) / 2 - h / 2, h, height), w, h];
      camera.setViewOffset(width, height, ...win);
      camera.updateProjectionMatrix();
    }
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(1);
    composer.setSize(width, height);
    const undo = plate && (plate.pano || !interior) ? platePrepare(plate, width, height, win) : null;
    composer.render(0);                      // same AO + anti-aliasing as on screen
    const url = renderer.domElement.toDataURL('image/png');
    undo?.();
    renderer.setPixelRatio(prev.pr);
    resize();
    return url;
  }

  // The plate crop for this exact frame, as linear values that the output tone mapping (ACES
  // filmic + sRGB) turns back into the plate's own pixels
  function plateTexture(img, margin, width, height, win) {
    const c = document.createElement('canvas'); c.width = width; c.height = height;
    const g = c.getContext('2d'), W = img.naturalWidth, H = img.naturalHeight;
    const fw = W / margin, fh = H / margin, x0 = (W - fw) / 2, y0 = (H - fh) / 2;
    g.drawImage(img, x0 + win[0] / width * fw, y0 + win[1] / height * fh, win[2] / width * fw, win[3] / height * fh, 0, 0, width, height);
    const src = g.getImageData(0, 0, width, height).data, out = new Float32Array(width * height * 4);
    const e = renderer.toneMappingExposure;
    const lin = new Float32Array(256).map((_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    const fitInv = (y) => {                  // solve RRTAndODTFit(v) = y
      y = Math.min(y, 0.995);
      const a = 0.983729 * y - 1, b = 0.432951 * y - 0.0245786, cc = 0.238081 * y + 0.000090537;
      return Math.max(0, (-b - Math.sqrt(Math.max(0, b * b - 4 * a * cc))) / (2 * a));
    };
    // inverse of ACESOutputMat and of ACESInputMat (three.js tonemapping_pars_fragment)
    const OI = [0.643038, 0.311187, 0.045775, 0.059269, 0.931436, 0.009295, 0.005962, 0.063929, 0.930118];
    const II = [1.764741, -0.675778, -0.088963, -0.147028, 1.160252, -0.013224, -0.036337, -0.162436, 1.198773];
    for (let y = 0; y < height; y++) {
      const ro = (height - 1 - y) * width * 4;   // DataTexture rows start at the bottom
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4, o = ro + x * 4;
        const r0 = lin[src[i]], g0 = lin[src[i + 1]], b0 = lin[src[i + 2]];
        const r1 = fitInv(OI[0] * r0 + OI[1] * g0 + OI[2] * b0), g1 = fitInv(OI[3] * r0 + OI[4] * g0 + OI[5] * b0), b1 = fitInv(OI[6] * r0 + OI[7] * g0 + OI[8] * b0);
        const k = 0.6 / e;
        out[o] = Math.max(0, II[0] * r1 + II[1] * g1 + II[2] * b1) * k;
        out[o + 1] = Math.max(0, II[3] * r1 + II[4] * g1 + II[5] * b1) * k;
        out[o + 2] = Math.max(0, II[6] * r1 + II[7] * g1 + II[8] * b1) * k;
        out[o + 3] = 1;
      }
    }
    const t = new THREE.DataTexture(out, width, height, THREE.RGBAFormat, THREE.FloatType);
    t.colorSpace = THREE.LinearSRGBColorSpace; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
    return t;
  }
  /* Inverse of the output tone mapping on the GPU (for the 360° interior plate): a photo pixel,
     decoded to linear sRGB, back to the scene value that ACES filmic at exposure `ex` turns into it */
  const PHOTO_GLSL = `
    uniform float ex;
    float fitInv(float y) {
      y = min(y, 0.995);
      float a = 0.983729 * y - 1.0, b = 0.432951 * y - 0.0245786, c = 0.238081 * y + 0.000090537;
      return max(0.0, (-b - sqrt(max(0.0, b * b - 4.0 * a * c))) / (2.0 * a));
    }
    vec3 fromPhoto(vec3 c) {
      mat3 OI = mat3(0.643038, 0.059269, 0.005962, 0.311187, 0.931436, 0.063929, 0.045775, 0.009295, 0.930118);
      mat3 II = mat3(1.764741, -0.147028, -0.036337, -0.675778, 1.160252, -0.162436, -0.088963, -0.013224, 1.198773);
      vec3 v = OI * c; v = vec3(fitInv(v.r), fitInv(v.g), fitInv(v.b));
      return max(II * v, 0.0) * (0.6 / ex);
    }
    uniform sampler2D tPano;
    vec3 pano(vec3 d) {      // render_plates.py: image centre = -Z, right = +X, top = up
      vec2 uv = vec2(0.5 + atan(d.x, -d.z) / 6.2831853, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.1415927);
      return fromPhoto(texture2D(tPano, uv).rgb);
    }`;
  const panoTex = new Map();
  function panoTexture(img) {
    if (!panoTex.has(img)) {
      const t = new THREE.Texture(img);
      t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false;   // no mip seam where atan wraps
      t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true;
      panoTex.set(img, t);
    }
    return panoTex.get(img);
  }
  let plateWater = null, panoWater = null, panoSky = null;
  const WATER_FRAG = (screen) => `
    uniform sampler2D tBg, tRefl, tN; uniform vec2 res; uniform mat4 texMat; varying vec3 vW;
    ${screen ? '' : PHOTO_GLSL}
    void main() {
      vec3 V = normalize(cameraPosition - vW);
      vec3 base = ${screen ? 'texture2D(tBg, gl_FragCoord.xy / res).rgb' : 'pano(-V)'};
      float dist = length(cameraPosition - vW);
      vec2 n = texture2D(tN, vW.xz * 0.22).rg * 2.0 - 1.0;
      n += (texture2D(tN, vW.xz * 0.9 + 0.37).rg * 2.0 - 1.0) * 0.5;
      vec2 d = vec2(n.x * 0.5, n.y) * 0.014 * clamp(8.0 / dist, 0.3, 1.0);
      vec4 r = vec4(0.0);
      vec4 pr = texMat * vec4(vW, 1.0); vec2 ruv = pr.xy / pr.w;
      for (int i = -2; i <= 2; i++) r += texture2D(tRefl, ruv + d + vec2(0.0, float(i) * 0.0022));   // calm-water streaks
      r /= 5.0;
      float F = 0.02 + 0.98 * pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0);
      float k = clamp(F * 1.7 + 0.06, 0.0, 0.85) * r.a;
      vec3 rc = r.a > 0.0 ? r.rgb / max(r.a, 1e-3) : vec3(0.0);
      gl_FragColor = vec4(mix(base, rc * 0.92 + base * 0.08, k), 1.0);
    }`;
  const WORLD_VERT = 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  function waterMesh(screen) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShaderMaterial({
      uniforms: { tBg: { value: null }, tRefl: { value: null }, tN: { value: waterNormals }, res: { value: new THREE.Vector2() }, texMat: { value: new THREE.Matrix4() }, tPano: { value: null }, ex: { value: 1 } },
      vertexShader: WORLD_VERT, fragmentShader: WATER_FRAG(screen), fog: false,
    }));
    m.rotation.x = -Math.PI / 2; m.name = 'SYS_PlateWater';
    return m;
  }
  /* plate.img: a photo from this exact camera (exterior views); plate.pano: a 360° photo
     (interior views, seen through the windows) */
  function platePrepare(plate, width, height, win) {
    const isPano = !!plate.pano;
    const bgTex = isPano ? null : plateTexture(plate.img, plate.margin, width, height, win);
    const wy = plate.waterY ?? 0.4;
    // 1. The boat seen from a camera mirrored in the waterline (as a reflection is), only what
    //    is above water, into a target; the water samples it at each point's mirrored projection
    const refl = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 });
    const hidden = hideHelpers();
    const keep = { bg: scene.background, fog: scene.fog, clear: renderer.getClearAlpha() };
    scene.background = null; scene.fog = null;
    const mirror = (v) => new THREE.Vector3(v.x, 2 * wy - v.y, v.z);
    camera.updateMatrixWorld();
    const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
    const vcam = camera.clone();
    vcam.position.copy(mirror(camera.position)); vcam.up.set(0, -1, 0); vcam.lookAt(mirror(look));
    vcam.projectionMatrix.copy(camera.projectionMatrix); vcam.updateMatrixWorld();
    const texMat = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);
    renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -wy)];   // only what is above water
    // Under the deck there is only light reflected off the water: dim the studio light that
    // comes from below (environment and hemisphere ground), or the deck underside glows
    const dim = []; boatRoot.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && 'envMapIntensity' in m) dim.push([m, m.envMapIntensity]); });
    // glass seen from below mirrors the water, not the bright studio: much darker still
    dim.forEach(([m, v]) => (m.envMapIntensity = v * (m.transmission > 0 || /szk|glass|glaz/i.test(m.name) ? 0.06 : 0.2)));
    const hemiKeep = [hemi.intensity, hemi.groundColor.getHex()]; hemi.groundColor.set(0x0c1418);
    renderer.setRenderTarget(refl); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, vcam);
    dim.forEach(([m, v]) => (m.envMapIntensity = v)); hemi.intensity = hemiKeep[0]; hemi.groundColor.setHex(hemiKeep[1]);
    renderer.setRenderTarget(null); renderer.setClearAlpha(keep.clear); renderer.clippingPlanes = [];
    // 2. Plate behind everything; the water plane hides the hull under water and shows the plate
    //    with the reflection on it (Fresnel for calm water, ripples from the water normal map)
    const added = [];
    let water;
    if (isPano) {
      // Inside, the view out is lit for the room's longer exposure: undo only the outdoor one,
      // so the lake looks bright through the windows, as in a photo taken indoors
      const ex = renderer.toneMappingExposure / (interior ? 1.6 : 1);
      const tex = panoTexture(plate.pano);
      if (!panoSky) {
        panoSky = new THREE.Mesh(new THREE.SphereGeometry(500, 64, 32), new THREE.ShaderMaterial({
          uniforms: { tPano: { value: null }, ex: { value: 1 } }, side: THREE.BackSide, depthWrite: false, fog: false,
          vertexShader: WORLD_VERT,
          fragmentShader: PHOTO_GLSL + '\n varying vec3 vW; void main() { gl_FragColor = vec4(pano(normalize(vW - cameraPosition)), 1.0); }',
        }));
        panoSky.renderOrder = -10; panoSky.frustumCulled = false; panoSky.name = 'SYS_PanoSky';
        panoWater = waterMesh(false);
      }
      panoSky.material.uniforms.tPano.value = tex; panoSky.material.uniforms.ex.value = ex;
      panoSky.position.copy(camera.position);
      water = panoWater; water.material.uniforms.tPano.value = tex; water.material.uniforms.ex.value = ex;
      scene.add(panoSky); added.push(panoSky);
    } else {
      scene.background = bgTex;
      water = plateWater ??= waterMesh(true);
      water.material.uniforms.tBg.value = bgTex;
    }
    const mat = water.material;
    mat.uniforms.tRefl.value = refl.texture; mat.uniforms.res.value.set(width, height); mat.uniforms.texMat.value.copy(texMat);
    water.position.y = wy; scene.add(water); added.push(water);
    return () => {
      added.forEach((o) => scene.remove(o)); hidden(); scene.background = keep.bg; scene.fog = keep.fog;
      bgTex?.dispose(); refl.dispose();
    };
  }

  // Scene content changed (option applied, model swapped, texture arrived): tell photo mode
  const isInterior = () => interior;
  const sceneChanged = (kind = 'geometry') => { photo?.changed(kind); invalidate(); };

  return {
    THREE, renderer, scene, camera, controls, boatRoot, setTheme, setScene, setModel, normalize, loadGLB, flyTo,
    snapshot, tickers, setInsets, setSafeArea, walkThrough, setDoors, isWalking, setEnvironment, invalidate, sceneChanged, composer, gtao, highQuality: HIGH_QUALITY,
    // photo mode hooks
    setPhoto, renderBase, hideHelpers, beginCapture, setPaused,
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

/* Tileable procedural normal map for gentle lake ripples */
function makeWaterNormalMap(size = 256) {
  const h = new Float32Array(size * size);
  const waves = [
    [3, 1, 0.9, 0.3], [1, 4, 0.7, 1.7], [5, -2, 0.45, 2.4], [-2, 7, 0.35, 0.9],
    [9, 3, 0.2, 4.1], [-7, -9, 0.15, 3.3], [13, -5, 0.1, 5.2],
  ];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0;
    for (const [fx, fy, a, ph] of waves) v += a * Math.sin(2 * Math.PI * (fx * x + fy * y) / size + ph);
    h[y * size + x] = v;
  }
  const data = new Uint8Array(size * size * 4);
  const s = 2.2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const l = h[y * size + ((x - 1 + size) % size)], r = h[y * size + ((x + 1) % size)];
    const d = h[((y - 1 + size) % size) * size + x], u = h[((y + 1) % size) * size + x];
    let nx = (l - r) * s, ny = (d - u) * s, nz = 1;
    const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
    const i = (y * size + x) * 4;
    data[i] = (nx * 0.5 + 0.5) * 255; data[i + 1] = (ny * 0.5 + 0.5) * 255; data[i + 2] = (nz * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}
