/* =========================================================================
   "See it at your place": the chosen boat in real size through the phone's camera.
   iPhone, iPad: Quick Look opens a USDZ file made here. Android: WebXR in Chrome. Anything else: a QR code for the phone.
   ========================================================================= */
import * as THREE from 'three';
import { t } from '../i18n.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { dialog } from '../ui/access.js';

const quickLook = () => { const a = document.createElement('a'); return !!a.relList?.supports?.('ar'); };
const webxr = async () => { try { return !!(await navigator.xr?.isSessionSupported('immersive-ar')); } catch { return false; } };
const phone = () => matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
const script = (src) => new Promise((ok, no) => { if (window.qrcode) return ok(); document.head.append(Object.assign(document.createElement('script'), { src, onload: ok, onerror: no })); });

/* o: { name, ready: promise (the boat is complete), url: () => address of this configuration } */
export async function openAr(stage, o) {
  const way = quickLook() ? 'apple' : await webxr() ? 'xr' : phone() ? 'none' : 'desk';
  const { root, close } = dialog(`<h2 id="ar-title">${t('See it at your place')}</h2>
    <p class="sub">${t('{0} in real size, through the camera of your phone.', o.name)}</p>
    <div class="ar-body" aria-live="polite"></div>`, 'ar-title');
  root.querySelector('.modal').classList.add('ar-card'); root.querySelector('.close').focus({ preventScroll: true });
  const body = root.querySelector('.ar-body'), say = (text) => { body.innerHTML = `<p>${text}</p>`; };
  if (way === 'none') { say(t('The camera view needs an iPhone, an iPad or an Android phone with Chrome.')); return; }
  if (way === 'desk') {
    say(t('Point your phone’s camera at this code. Your boat opens there, just as you chose it.'));
    try {
      await script('assets/vendor/qrcode-generator-1.4.4.js');
      const u = new URL(o.url()); u.searchParams.set('ar', '1');
      const q = window.qrcode(0, 'L'); q.addData(u.href); q.make(); const n = q.getModuleCount(); let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
      body.insertAdjacentHTML('afterbegin', `<svg class="ar-code" viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="${t('QR code')}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path d="${d}"/></svg>`);
    } catch (err) { console.error('[ar] code', err); }
    return;
  }
  body.innerHTML = `<div class="ar-wait" role="status"><div class="sun-loader" aria-hidden="true"><i></i></div><span>${t('Preparing your boat')}</span></div>`;
  try {
    await o.ready; const { arModel } = await import('./model.js'), group = await arModel(stage); let start;
    if (way === 'apple') {
      const { usdz } = await import('./usdz.js'), url = URL.createObjectURL(await usdz(group)); dispose(group);
      // the way Safari knows a 3D object: a link with rel="ar" around one picture. No pinching: the size stays real
      const a = Object.assign(document.createElement('a'), { rel: 'ar', href: `${url}#allowsContentScaling=0`, download: 'houseboat.usdz' });
      a.append(document.createElement('img')); a.style.display = 'none'; root.append(a);
      start = () => a.click();
      new MutationObserver((_, me) => { if (!root.isConnected) { me.disconnect(); setTimeout(() => URL.revokeObjectURL(url), 60000); } }).observe(document.body, { childList: true });
    } else start = () => { close(); placeInRoom(stage, group).catch((err) => { console.error('[ar]', err); o.toast?.(t('The camera view could not start.')); }); };
    if (!root.isConnected) return;
    const size = group.userData.size;
    body.innerHTML = `<button type="button" class="btn btn-primary btn-block ar-go">${t('Open the camera')}</button>
      <ul class="ar-tips"><li>${t('Go outside, to the shore or an open space: the boat is {0} m long.', size.x.toLocaleString(document.documentElement.lang, { maximumFractionDigits: 0 }))}</li>
      <li>${t('Move the phone slowly over the ground until the boat appears.')}</li><li>${t('Then walk around it, or step inside.')}</li></ul>`;
    body.querySelector('.ar-go').addEventListener('click', start); body.querySelector('.ar-go').focus({ preventScroll: true });
  } catch (err) { console.error('[ar]', err); say(t('The camera view could not be prepared. Please try again.')); }
}

const dispose = (group) => group.traverse((x) => { x.geometry?.dispose(); x.material?.map?.dispose(); x.material?.dispose?.(); });

/* The light around the boat: a bright sky, darker ground, a soft shadow under the floats */
export function arScene(group, renderer) {
  const scene = new THREE.Scene(), size = group.userData.size, sun = new THREE.DirectionalLight(0xfff1dd, 2);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture; pm.dispose();      // something to mirror for metal and glass
  scene.add(new THREE.HemisphereLight(0xeaf2ff, 0x8d8578, 0.5), sun, sun.target);
  const place = new THREE.Group(); place.add(group); scene.add(place); sun.position.set(6, 12, 9);
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.filter = 'blur(12px)'; x.fillRect(26, 26, 204, 76);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 1.25, size.z * 1.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.45, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2; shade.position.set(0, 0.005, -size.z / 2 - 0.6); place.add(shade);
  return { scene, place };
}

async function placeInRoom(stage, group) {
  const ui = document.createElement('div'); ui.className = 'ar-ui';
  ui.innerHTML = `<p class="ar-say glass-heavy" role="status">${t('Move the phone slowly over the ground')}</p>
    <div class="ar-tools"><button type="button" class="btn btn-glass" data-turn="1">↺ ${t('Turn')}</button><button type="button" class="btn btn-glass" data-turn="-1">${t('Turn')} ↻</button><button type="button" class="btn btn-primary" data-end>${t('Close')}</button></div>`;
  document.body.append(ui);
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local');
  const { scene, place } = arScene(group, renderer), camera = new THREE.PerspectiveCamera(60, 1, 0.05, 120); place.visible = false;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.23, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff })); ring.visible = false; scene.add(ring);
  let session = null, source = null;
  const end = () => { renderer.setAnimationLoop(null); source?.cancel?.(); dispose(group); scene.environment.dispose(); renderer.dispose(); ui.remove(); stage.setPaused(false); };
  try {
    session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay'], domOverlay: { root: ui } });
    stage.setPaused(true); session.addEventListener('end', end, { once: true });
    await renderer.xr.setSession(session);
    source = await session.requestHitTestSource({ space: await session.requestReferenceSpace('viewer') });
  } catch (err) { if (session) session.end(); else end(); throw err; }
  const say = ui.querySelector('.ar-say'), eye = new THREE.Vector3(), at = new THREE.Vector3(), m = new THREE.Matrix4(); let turn = 0, base = 0;
  ui.addEventListener('beforexrselect', (e) => { if (e.target.closest('button')) e.preventDefault(); });      // a tap on a button does not move the boat
  ui.querySelector('[data-end]').addEventListener('click', () => session.end());
  ui.querySelectorAll('[data-turn]').forEach((b) => b.addEventListener('click', () => { turn += b.dataset.turn * Math.PI / 12; place.rotation.y = base + turn; }));
  session.addEventListener('select', () => {
    if (!ring.visible) return;
    place.position.copy(at); renderer.xr.getCamera().getWorldPosition(eye);
    base = Math.atan2(eye.x - at.x, eye.z - at.z); place.rotation.y = base + turn;                             // its side towards the visitor
    place.visible = true; say.textContent = t('Tap the ground to move the boat. Walk around it, or step inside.');
  });
  renderer.setAnimationLoop((_, frame) => {
    if (!frame) return;                                      // the page's own loop, outside the camera view
    const hit = source && frame.getHitTestResults(source)[0], pose = hit?.getPose(renderer.xr.getReferenceSpace());
    ring.visible = !!pose; if (pose) { m.fromArray(pose.transform.matrix); at.setFromMatrixPosition(m); ring.position.copy(at); if (!place.visible) say.textContent = t('Tap the ground to put the boat there'); }
    renderer.render(scene, camera);
  });
}
