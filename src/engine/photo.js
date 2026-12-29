/* =========================================================================
   Photo mode — photoreal stills by path tracing (three-gpu-pathtracer).
   When the camera rests, the current view refines in place: the normal
   studio render stays underneath (gradient, floor shadow, contact shadow)
   and the path-traced boat fades in over it, getting cleaner each frame.
   Any movement or change cancels it instantly. Saved images and the PDF
   use the same path tracer (capture()). The live refinement is off unless
   the brand sets photorealLive: true (createPhotoMode(stage, { live })).
   Desktop + studio scene only; the library loads on first use.
   ========================================================================= */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { realGlass } from './materials.js';

export function createPhotoMode(stage, opts = {}) {
  const o = { live: true, idleMs: 650, minSamples: 4, fadeMs: 500, maxSamples: 360, captureSamples: 96, captureSamplesInterior: 220, ...opts };
  const { renderer, scene, camera } = stage;
  let pt = null, loading = null, failed = false;
  // Edge-aware denoise between the tracer and the overlay (library DenoiseMaterial)
  let denoiseQuad = null, denoiseTarget = null;
  let active = false, done = false, starting = false;
  let sceneDirty = true, materialsDirty = false;
  let idleSince = performance.now(), fadeStart = 0;

  // Path-traced boat over the raster base. The tracer's colour is not
  // premultiplied (background pixels carry the environment colour with
  // alpha 0), so blend with straight alpha after tone mapping.
  const overlay = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, opacity: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D map; uniform float opacity; varying vec2 vUv;
      void main() {
        vec4 c = texture2D(map, vUv);
        float a = clamp(c.a, 0.0, 1.0) * opacity;
        gl_FragColor = vec4(max(c.rgb, 0.0), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a);
      }`,
    transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
  }));

  const usable = () => !failed && stage.highQuality && stage.sceneKind() === 'studio' && !!stage.hdrEquirect();

  function ensure() {
    if (pt) return Promise.resolve(pt);
    polyfillScene();
    loading ??= import('three-gpu-pathtracer').then((m) => {
      pt = new m.WebGLPathTracer(renderer);
      Object.assign(pt, {
        renderToCanvas: false, rasterizeScene: false, synchronizeRenderSize: true,
        renderDelay: 0, minSamples: 1, fadeDuration: 0, dynamicLowRes: false,
      });
      pt.tiles.set(2, 2);
      pt.bounces = 6;
      pt.transmissiveBounces = 8;
      pt.filterGlossyFactor = 0.5;
      denoiseQuad = new FullScreenQuad(new m.DenoiseMaterial({ map: null, blending: THREE.NoBlending, premultipliedAlpha: false }));
      denoiseQuad.material.toneMapped = false;          // tone mapping happens once, in the overlay
      denoiseTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
      return pt;
    }).catch((err) => { failed = true; console.warn('[photo] path tracer unavailable', err); throw err; });
    return loading;
  }

  /* Give the tracer the scene as it should see it: the boat only (no water,
     shadow floor or contact blob — those stay in the raster base), lit by the
     original equirect HDRI, transparent background. */
  function sync() {
    const restore = stage.hideHelpers(), clear = realGlass(stage.boatRoot);
    const bg = scene.background, env = scene.environment;
    scene.background = null;
    scene.environment = stage.hdrEquirect();
    try {
      if (sceneDirty) { pt.setScene(scene, camera); sceneDirty = false; materialsDirty = false; }
      else {
        if (materialsDirty) { pt.updateMaterials(); materialsDirty = false; }
        pt.updateEnvironment(); pt.updateLights(); pt.updateCamera();
      }
    } finally {
      scene.background = bg; scene.environment = env; clear(); restore();
    }
  }

  /* Interiors converge slowly (light only enters through windows) → stronger denoise.
     Exteriors get a light pass so edges stay crisp. */
  function denoised() {
    const src = pt.target.texture, img = src.image;
    if (denoiseTarget.width !== img.width || denoiseTarget.height !== img.height) denoiseTarget.setSize(img.width, img.height);
    const inside = stage.isInterior();
    const u = denoiseQuad.material.uniforms;
    u.map.value = src;
    u.sigma.value = inside ? 4.5 : 1.6;
    u.kSigma.value = inside ? 1.6 : 1.2;
    u.threshold.value = inside ? 0.14 : 0.05;
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(denoiseTarget);
    denoiseQuad.render(renderer);
    renderer.setRenderTarget(prev);
    return denoiseTarget.texture;
  }

  function draw(opacity) {
    const tex = denoised();
    stage.renderBase();
    overlay.material.uniforms.map.value = tex;
    overlay.material.uniforms.opacity.value = opacity;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(null);
    overlay.render(renderer);
    renderer.autoClear = auto;
  }

  /* Called by the stage loop on frames where nothing else changes.
     Returns true if it drew to the canvas. */
  function frame(now) {
    if (!o.live || !usable()) return false;      // live: false → only saved images and the PDF
    if (!active) {
      if (starting || now - idleSince < o.idleMs) return false;
      starting = true;
      ensure().then(() => {
        starting = false;
        if (now < idleSince) return;            // something moved while loading
        sync(); pt.reset(); active = true; done = false; fadeStart = 0;
      }).catch((err) => {
        starting = false; failed = true;         // don't retry every frame; stay on the normal render
        console.warn('[photo] photoreal mode disabled:', err);
      });
      return false;
    }
    if (done) return false;                      // converged: the canvas keeps the last image
    pt.renderSample();
    if (pt.samples < o.minSamples) return false; // keep showing the raster frame until it's clean enough
    fadeStart ||= now;
    const opacity = Math.min(1, (now - fadeStart) / o.fadeMs);
    draw(opacity);
    if (pt.samples >= o.maxSamples && opacity >= 1) done = true;
    return true;
  }

  /* Anything moved or changed: drop the photo and go back to live rendering. */
  function cancel(now = performance.now()) {
    idleSince = now;
    if (active || done) { active = false; done = false; }
  }

  // The applier/stage report what changed so the tracer rebuilds only what's needed
  function changed(kind) {
    if (kind === 'geometry') sceneDirty = true; else materialsDirty = true;
  }

  /* Photoreal image for "Save image" and the PDF. Falls back to the normal render. */
  async function capture(width) {
    if (!usable()) return stage.snapshot(width);
    try { await ensure(); } catch { return stage.snapshot(width); }
    const end = stage.beginCapture(width);
    try {
      cancel();
      sceneDirty = true;                         // camera without view offset → rebuild cleanly
      sync();
      pt.tiles.set(1, 1);
      pt.reset();
      const target = stage.isInterior() ? o.captureSamplesInterior : o.captureSamples;
      while (pt.samples < target) {
        pt.renderSample();
        await new Promise((r) => requestAnimationFrame(r));
      }
      draw(1);
      return renderer.domElement.toDataURL('image/png');
    } finally {
      pt.tiles.set(2, 2);
      end();
      sceneDirty = true;
      cancel();
    }
  }

  return { frame, cancel, changed, capture, get active() { return active; }, get samples() { return pt?.samples ?? 0; } };
}

/* three-gpu-pathtracer 0.0.23 reads Scene.backgroundRotation / environmentRotation /
   environmentIntensity, which three.js only added in r162. abit. runs r160, so give
   Scene neutral defaults (no rotation, intensity 1). Harmless on newer versions. */
function polyfillScene() {
  const probe = new THREE.Scene();
  const define = (key, make) => {
    if (key in probe) return;
    const slot = Symbol(key);
    Object.defineProperty(THREE.Scene.prototype, key, {
      configurable: true,
      get() { return this[slot] ??= make(); },
      set(v) { this[slot] = v; },
    });
  };
  define('backgroundRotation', () => new THREE.Euler());
  define('environmentRotation', () => new THREE.Euler());
  define('environmentIntensity', () => 1);
}
