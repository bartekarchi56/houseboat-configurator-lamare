/* =========================================================================
   Embedded 360° view for the Interior step (D5 panoramas).
   Sits over the 3D stage (the panel stays usable), drag to look around,
   scroll to zoom. show() cross-fades to another panorama and keeps the
   viewing direction, so changing an option feels like the room updating.
   ========================================================================= */
import * as THREE from 'three';

export function createPanoView(host) {
  const el = document.createElement('div');
  el.className = 'panoview';
  el.innerHTML = '<div class="panoview-loading glass" hidden>Loading view…</div>';
  host.appendChild(el);
  const loadingChip = el.querySelector('.panoview-loading');

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  el.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 100);
  const geo = new THREE.SphereGeometry(50, 96, 48); geo.scale(-1, 1, 1);
  const base = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
  const fade = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  fade.renderOrder = 1;
  scene.add(base, fade);

  const loader = new THREE.TextureLoader();
  const cache = new Map();          // url → texture (keeps recent views instant)
  let currentUrl = null, pending = null;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function load(url) {
    if (cache.has(url)) return Promise.resolve(cache.get(url));
    return new Promise((res, rej) => loader.load(url, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      cache.set(url, t);
      if (cache.size > 8) { const [k, old] = cache.entries().next().value; if (k !== currentUrl) { old.dispose(); cache.delete(k); } }
      res(t);
    }, undefined, rej));
  }

  /* Show a panorama. lookAt (degrees) only when switching rooms; option changes keep the view. */
  async function show(url, { lookAt = null } = {}) {
    if (url === currentUrl) return;
    pending = url;
    const slow = !cache.has(url);
    if (slow) loadingChip.hidden = false;
    let tex;
    try { tex = await load(url); } catch { loadingChip.hidden = true; return; }
    if (pending !== url) return;           // a newer request won
    loadingChip.hidden = true;
    if (lookAt != null) { lon = lookAt; lat = 0; vLon = vLat = 0; }
    if (!currentUrl || reduced() || lookAt != null) {
      base.material.map = tex; base.material.needsUpdate = true;
      fade.material.opacity = 0;
    } else {
      fade.material.map = tex; fade.material.needsUpdate = true;
      fade.material.opacity = 0; fadeStart = performance.now();
    }
    currentUrl = url;
  }

  // Look controls with inertia
  let lon = 0, lat = 0, vLon = 0, vLat = 0, drag = null, fadeStart = 0;
  const c = renderer.domElement;
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; vLon = vLat = 0; });
  c.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const k = camera.fov / c.clientHeight;
    const dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k;
    const dt = Math.max(e.timeStamp - drag.t, 1) / 1000;
    lon -= dx; lat += dy; vLon = -dx / dt; vLat = dy / dt;
    drag = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  });
  const end = () => { drag = null; };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  c.addEventListener('wheel', (e) => {
    e.preventDefault();
    camera.fov = THREE.MathUtils.clamp(camera.fov + e.deltaY * 0.04, 35, 95);
    camera.updateProjectionMatrix();
  }, { passive: false });

  // Same panel offset as the 3D stage, so the room is centred in the free area
  const insets = { right: 0, bottom: 0 };
  function resize() {
    const w = el.clientWidth, h = el.clientHeight;
    renderer.setSize(w, h, false);
    const fw = Math.max(1, w - insets.right), fh = Math.max(1, h - insets.bottom);
    camera.aspect = fw / fh;
    camera.setViewOffset(fw, fh, 0, 0, w, h);
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(el);

  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (!drag) { lon += vLon * dt; lat += vLat * dt; const f = Math.exp(-dt * 4); vLon *= f; vLat *= f; }
    lat = THREE.MathUtils.clamp(lat, -80, 80);
    const phi = THREE.MathUtils.degToRad(90 - lat), theta = THREE.MathUtils.degToRad(lon);
    camera.lookAt(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
    if (fadeStart) {
      const p = Math.min(1, (now - fadeStart) / 380);
      fade.material.opacity = p;
      if (p >= 1) { base.material.map = fade.material.map; base.material.needsUpdate = true; fade.material.opacity = 0; fadeStart = 0; }
    }
    renderer.render(scene, camera);
  });

  function setInsets(next) { Object.assign(insets, next); resize(); }
  function dispose() {
    renderer.setAnimationLoop(null); ro.disconnect();
    cache.forEach((t) => t.dispose()); cache.clear();
    geo.dispose(); base.material.dispose(); fade.material.dispose(); renderer.dispose();
    el.remove();
  }
  return { show, setInsets, dispose, get url() { return currentUrl; } };
}
