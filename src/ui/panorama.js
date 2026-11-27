/* =========================================================================
   360° panorama viewer for D5 interior renders (equirectangular 2:1 JPG).
   Export from D5:  Panorama → 2:1 → 6000×3000 or 8192×4096, save into
   /panoramas and reference the file in config/<brand>.js (layout option).
   ========================================================================= */
import * as THREE from 'three';
import { icons } from './icons.js';

export function openPanorama({ title, layouts, current, onSelectLayout }) {
  const root = document.createElement('div');
  root.className = 'pano';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', `${title} interior`);
  root.innerHTML = `
    <div class="pano-bar">
      <div class="pano-title glass">${title}</div>
      <div class="seg glass" role="radiogroup" aria-label="Interior layout"><span class="seg-thumb"></span>
        ${layouts.map((l) => `<button type="button" data-id="${l.id}" aria-pressed="${l.id === current}">${l.name}</button>`).join('')}
      </div>
      <button class="icon-btn" aria-label="Close interior view">${icons.close}</button>
    </div>
    <div class="pano-hint glass">Drag to look around · Scroll to zoom</div>`;
  document.body.appendChild(root);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  root.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 100);
  const geo = new THREE.SphereGeometry(50, 64, 32); geo.scale(-1, 1, 1);
  const mat = new THREE.MeshBasicMaterial();
  scene.add(new THREE.Mesh(geo, mat));

  const loader = new THREE.TextureLoader();
  function show(layout) {
    loader.load(layout.panorama, (t) => { t.colorSpace = THREE.SRGBColorSpace; setTex(t); },
      undefined, () => setTex(placeholderPano(layout)));
  }
  function setTex(t) { mat.map?.dispose(); mat.map = t; mat.needsUpdate = true; }

  // Look controls with inertia
  let lon = 0, lat = 0, vLon = 0, vLat = 0, drag = null;
  const startOf = (l) => (l?.startLon ?? 0);
  lon = startOf(layouts.find((l) => l.id === current) ?? layouts[0]);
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
  c.addEventListener('wheel', (e) => { e.preventDefault(); camera.fov = THREE.MathUtils.clamp(camera.fov + e.deltaY * 0.04, 35, 95); camera.updateProjectionMatrix(); }, { passive: false });

  function resize() {
    renderer.setSize(root.clientWidth, root.clientHeight, false);
    camera.aspect = root.clientWidth / root.clientHeight; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(root);

  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (!drag) { lon += vLon * dt; lat += vLat * dt; const f = Math.exp(-dt * 4); vLon *= f; vLat *= f; }
    lat = THREE.MathUtils.clamp(lat, -80, 80);
    const phi = THREE.MathUtils.degToRad(90 - lat), theta = THREE.MathUtils.degToRad(lon);
    camera.lookAt(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
    renderer.render(scene, camera);
  });

  // Layout switcher (segmented control) — changes the configuration too
  const seg = root.querySelector('.seg');
  const thumb = seg.querySelector('.seg-thumb');
  const placeThumb = () => {
    const b = seg.querySelector('[aria-pressed="true"]');
    if (b) { thumb.style.width = `${b.offsetWidth}px`; thumb.style.transform = `translateX(${b.offsetLeft}px)`; }
  };
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    placeThumb();
    const l = layouts.find((x) => x.id === b.dataset.id);
    lon = startOf(l); lat = 0;
    show(l); onSelectLayout?.(l.id);
  });
  requestAnimationFrame(placeThumb);

  function close() {
    renderer.setAnimationLoop(null); ro.disconnect(); renderer.dispose(); geo.dispose(); mat.map?.dispose(); mat.dispose();
    removeEventListener('keydown', onKey); root.remove();
  }
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', onKey);
  root.querySelector('.pano-bar .icon-btn').addEventListener('click', close);
  root.querySelector('.pano-bar .icon-btn').focus();

  show(layouts.find((l) => l.id === current) ?? layouts[0]);
  return { close };
}

/* Stand-in equirect until the real D5 render exists */
function placeholderPano(layout) {
  const w = 4096, h = 2048;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#f3efe8'); sky.addColorStop(0.5, '#e7e0d4'); sky.addColorStop(0.5, '#b8946a'); sky.addColorStop(1, '#8a6a48');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  // Window band (lake view) on two sides
  for (const x0 of [w * 0.08, w * 0.58]) {
    const lake = g.createLinearGradient(0, h * 0.3, 0, h * 0.5);
    lake.addColorStop(0, '#cfe2ee'); lake.addColorStop(0.7, '#9fbfd2'); lake.addColorStop(1, '#5d8199');
    g.fillStyle = lake; g.fillRect(x0, h * 0.3, w * 0.34, h * 0.2);
    g.fillStyle = '#2a2b2d'; for (let i = 0; i <= 4; i++) g.fillRect(x0 + (w * 0.34 * i) / 4 - 6, h * 0.29, 12, h * 0.22);
  }
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(0,0,0,${0.04})`; g.fillRect(0, h * 0.5 + i * 34, w, 2); }
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.textAlign = 'center';
  g.font = '600 64px -apple-system, Segoe UI, sans-serif';
  for (const x of [w * 0.25, w * 0.75]) {
    g.fillText(`${layout.name}`, x, h * 0.2);
    g.font = '400 40px -apple-system, Segoe UI, sans-serif';
    g.fillText(`Place D5 panorama at ${layout.panorama}`, x, h * 0.2 + 70);
    g.font = '600 64px -apple-system, Segoe UI, sans-serif';
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
