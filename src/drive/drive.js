/* =========================================================================
   Test drive: take the boat you put together out on the lake, seen from its own steering wheel.
   Loaded when somebody starts it (main.js). The boat stays at the origin of the scene, so its baked
   light, shadows and mirror keep working; the lake (engine/lake.js `pose`), the sun and the scenery
   (world.js) turn and move around it.
   ========================================================================= */
import * as THREE from 'three';
import { t } from '../i18n.js';
import { fresh } from '../files.js';
import { createWorld, inland, LAND, JETTY, BUOYS, EDGE } from './world.js';
import { createBoat, LOCK } from './boat.js';
import { createHelm } from './helm.js';
import { createSound } from './sound.js';
import { createWalk } from './walk.js';
import { createFishing, ROD } from './fish.js';

const css = fresh(new URL('../../styles/drive.css', import.meta.url).href);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const I = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {
  view: I('<path d="M4 8h3l1.6-2.4h6.8L17 8h3v10.5H4z"/><circle cx="12" cy="13" r="3.2"/>'), close: I('<path d="M6 6l12 12M18 6 6 18"/>'), go: I('<path d="M12 3.500 18.500 19 12 15.600 5.500 19z"/>'),
};
ICON.walk = I('<circle cx="13" cy="4.500" r="1.700"/><path d="M9 21l2-5.500 .600-5.500L8.500 12v3M11.600 10l1.400 5 3 2 1 4M11.600 9.500l3 .500 1.400 2.500 2.500 .500"/>');
ICON.wheel = I('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="2"/><path d="M12 10V3.500M10.300 13.100 4.700 16.300M13.700 13.100l5.600 3.200"/>');
ICON.horn = I('<path d="M4 10h3.500L17 5.500v13L7.500 14H4z"/><path d="M7.500 14l1.400 5h2.700l-1.200-3.600M20.500 10v4"/>');
ICON.sound = I('<path d="M4 9.5v5h3.500L13 19V5L7.500 9.500z"/><path class="on" d="M16.200 9.400v5.200M19 7.400v9.200"/><path class="off" d="M16.500 9.500l5 5M21.500 9.500l-5 5"/>');

/* o: { spec: model.drive, engine: id of the package, helm: 'inside' | 'terrace', lent: package shown only for the drive, boatName, onQuote(), onExit() } */
export async function startDrive(stage, o) {
  if (!document.querySelector(`link[href="${css}"]`)) await new Promise((r) => { const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: css, onload: r, onerror: r }); document.head.append(l); });
  const { boatRoot, camera, lake, renderer, sun } = stage, spec = o.spec, electric = o.engine === 'electric', indoors = o.helm === 'inside' && !o.lent, [HX0, HX1, HALF] = spec.hull, LEN = HX1 - HX0, big = LEN / 10.2;
  const boat = createBoat({ hull: spec.hull, top: spec.top * (electric ? 0.94 : 1), pull: spec.pull * (electric ? 1.12 : 1) }), world = createWorld({ lake, high: stage.highQuality, hull: spec.hull });
  const sound = createSound(electric, { evening: !!o.dark }), touch = matchMedia('(pointer: coarse)').matches;
  world.group.position.y = lake.level(); stage.scene.add(world.group);
  const sunK = lake.uniforms.sunK.value; lake.uniforms.sunK.value = sunK * 0.3; const before = { pos: camera.position.clone(), rot: boatRoot.rotation.clone(), at: boatRoot.position.clone(), sun: sun.position.clone(), sunDir: lake.uniforms.sunDir.value.clone() };

  /* ---------- Parts of the boat that this drive needs or moves ---------- */
  const here = (x) => { for (let p = x.parent; p; p = p.parent) if (/^CFG_Layout/.test(p.name) && !p.visible) return false; return true; };          // every floor plan can have a console of its own: the one in the plan shown
  const named = (n) => { let hit = null; boatRoot.traverse((x) => { if (!hit && x.name === n && here(x)) hit = x; }); return hit; }, flags = [];
  const show = (names, on) => names.forEach((n) => { const x = named(n); if (x) { flags.push([x, x.visible]); x.visible = on; } });
  if (o.lent) { show(spec.show.lent, true); show(spec.show.hide, false); }
  show([spec.show.out], !indoors); show([spec.show.inside], indoors);
  /* Plain clear panes while moving: the configurator's glass draws the boat a second time and softens the view behind it */
  const panes = new Map(); boatRoot.traverse((x) => { for (const m of [].concat(x.material ?? [])) if (m.transmission > 0 && !panes.has(m)) panes.set(m, [m.transmission, m.transparent, m.opacity, m.depthWrite]); });
  for (const m of panes.keys()) { m.transmission = 0; m.transparent = true; m.opacity = m.roughness > 0.2 ? 0.55 : 0.07; m.depthWrite = false; m.needsUpdate = true; }
  boatRoot.updateMatrixWorld(true);
  const console_ = named(indoors ? spec.show.inside : spec.show.out), engines = []; boatRoot.traverse((x) => { if (spec.engines.includes(x.name) && x.visible) engines.push(x); });
  const helmParts = createHelm({ boatRoot, consoleOf: console_, engines, transom: spec.transom }), wheelAt = helmParts.at;

  /* ---------- The screen on the console: speed, heading, chart ---------- */
  const dash = document.createElement('canvas'); dash.width = 896; dash.height = 480; const dg = dash.getContext('2d'), dashTex = new THREE.CanvasTexture(dash); dashTex.colorSpace = THREE.SRGBColorSpace; dashTex.anisotropy = 8;
  let dashMesh = null; { let scr = null; console_?.traverse((x) => { if (!scr && x.isMesh && [].concat(x.material).some((m) => m.name === 'INT_Screen')) scr = x; });
    if (scr) { const box = new THREE.Box3().setFromObject(scr), s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), tilt = Math.atan2(s.x, s.y); dashMesh = new THREE.Mesh(new THREE.PlaneGeometry(s.z * 0.96, Math.hypot(s.x, s.y) * 0.96), new THREE.MeshBasicMaterial({ map: dashTex, toneMapped: false }));
      dashMesh.rotation.set(0, -Math.PI / 2, 0, 'YXZ'); dashMesh.position.copy(c).add(new THREE.Vector3(-0.012, 0.003, 0)); dashMesh.userData.tilt = tilt; dashMesh.rotation.x = -tilt; const inv = boatRoot.matrixWorld.clone().invert(); dashMesh.updateMatrix(); dashMesh.matrix.premultiply(inv); dashMesh.matrix.decompose(dashMesh.position, dashMesh.quaternion, dashMesh.scale); boatRoot.add(dashMesh); } }

  /* ---------- Foam at the bows, one pair of waves for each row of floats ---------- */
  const rows = spec.floats.rows;
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(LEN + 1.6, HALF * 2 + 1.6, 1, 1).rotateX(-Math.PI / 2).translate((HX0 + HX1) / 2 - 0.4, 0, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...world.sky, tWater: lake.uniforms.tWater, t: lake.uniforms.t, speed: { value: 0 }, rows: { value: rows } },
    vertexShader: 'varying vec2 vB; void main() { vB = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(position + vec3(0.0, modelMatrix[3][1], 0.0), 1.0); }',
    fragmentShader: world.foamHead + `varying vec2 vB; uniform float speed, rows[${rows.length}];
      void main() {
        vec2 w = pose.xy + toLake(vB); float n = texture2D(tWater, w * 0.8 + t * 0.02).r * 0.6 + texture2D(tWater, w.yx * 2.1 - t * 0.02).g * 0.5;
        float back = ${(HX1 - 0.2).toFixed(2)} - vB.x, side = 0.0;
        for (int i = 0; i < ${rows.length}; i++) { float z = rows[i]; for (int k = -1; k <= 1; k += 2) side += exp(-pow((vB.y - z - float(k) * (${spec.floats.half.toFixed(2)} + 0.10 * back)) / (0.10 + 0.045 * back), 2.0)) * exp(-back * 0.33) * step(0.0, back); }
        float a = smoothstep(0.75 - 0.5 * side, 1.05 - 0.4 * side, n + side * 0.3) * min(side, 1.0) * speed;
        gl_FragColor = vec4(fromPhoto(vec3(0.82, 0.89, 0.90) * tint + low * 0.2), clamp(a, 0.0, 0.9));
      }` }));
  wash.position.y = lake.level() + 0.03; wash.frustumCulled = false; wash.renderOrder = 1; stage.scene.add(wash);
  /* The water the engines throw: behind them when going ahead, under the boat when going astern, always the way they point */
  const jet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...world.sky, tWater: lake.uniforms.tWater, t: lake.uniforms.t, power: { value: 0 }, turn: { value: 0 }, run: { value: 0 }, pins: { value: helmParts.motors.length ? helmParts.motors.map((m) => m.position.z) : [0] } },
    vertexShader: `varying vec2 vB; void main() { vB = vec2(${(spec.transom - 2.6).toFixed(2)} + position.x * 7.0, position.z * ${(HALF * 2 + 3).toFixed(1)}); gl_Position = projectionMatrix * viewMatrix * vec4(vec3(vB.x, 0.0, vB.y) + vec3(0.0, modelMatrix[3][1], 0.0), 1.0); }`,
    fragmentShader: world.foamHead + `varying vec2 vB; uniform float power, turn, run, pins[${Math.max(1, helmParts.motors.length)}];
      void main() {
        vec2 w = pose.xy + toLake(vB), d = vec2(cos(turn), -sin(turn)); float all = 0.0, hot = 0.0, n = texture2D(tWater, w * 0.7 - d * run * 0.05).r * 0.6 + texture2D(tWater, w.yx * 1.9 + run * 0.03).g * 0.5;
        for (int i = 0; i < ${Math.max(1, helmParts.motors.length)}; i++) { vec2 q = vB - vec2(${spec.transom.toFixed(2)}, pins[i]) + d * 0.72; float s = -dot(q, d) * sign(power), m = dot(q, vec2(-d.y, d.x)), wide = 0.16 + 0.15 * max(s, 0.0); all += exp(-m * m / (wide * wide)) * smoothstep(-0.25, 0.15, s) * exp(-max(s, 0.0) * (0.75 - 0.35 * abs(power))); hot += exp(-dot(q, q) * 9.0); }
        float p = sqrt(abs(power)), a = smoothstep(0.78 - 0.55 * all, 1.02 - 0.42 * all, n + all * 0.28) * min(all, 1.0) * p + hot * p * 0.25;
        gl_FragColor = vec4(fromPhoto(vec3(0.80, 0.88, 0.89) * tint + low * 0.2), clamp(a, 0.0, 0.85));
      }` }));
  jet.position.y = lake.level() + 0.035; jet.frustumCulled = false; jet.renderOrder = 1; stage.scene.add(jet);

  /* ---------- On the screen ---------- */
  const el = document.createElement('section'); el.className = `drive${touch ? ' touch' : ''}`; el.setAttribute('aria-label', t('Test drive'));
  el.innerHTML = `
    <div class="drive-top"><button type="button" class="drive-pill glass-heavy" data-a="exit">${ICON.close}<span>${t('End the drive')}</span></button>
      <div class="drive-task glass-heavy" aria-live="polite"><i class="drive-arrow">${ICON.go}</i><div><strong></strong><span></span></div></div>
      <div class="drive-tools"><button type="button" class="icon-btn" data-a="view" aria-label="${t('Change the view')}">${ICON.view}</button><button type="button" class="icon-btn" data-a="horn" aria-label="${t('Horn')}">${ICON.horn}</button><button type="button" class="icon-btn" data-a="sound" aria-pressed="true" aria-label="${t('Sound')}">${ICON.sound}</button></div></div>
    <canvas class="drive-map" width="264" height="264" aria-hidden="true"></canvas>
    <div class="drive-wheel" role="slider" tabindex="0" aria-label="${t('Steering wheel')}" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0"><svg viewBox="-100 -100 200 200" aria-hidden="true"><circle r="82"/><path d="M0 -20V-82M-17 11 -71 41M17 11 71 41"/><circle class="hub" r="20"/></svg></div>
    <div class="drive-speed glass-heavy"><b>0</b><span>km/h</span><div class="drive-rudder" title="${t('Engine angle')}"><u></u></div></div>
    <div class="drive-lever" role="slider" tabindex="0" aria-orientation="vertical" aria-label="${t('Throttle')}" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0"><i class="fwd">${t('Ahead')}</i><i class="neu">N</i><i class="rev">${t('Astern')}</i><div class="track glass-heavy"><em></em><u></u></div></div>
    <div class="drive-stick" aria-hidden="true"><u></u></div>
    <div class="drive-feet"><button type="button" class="drive-pill glass-heavy" data-a="leave">${ICON.walk}<span>${t('Leave the wheel')}</span></button><button type="button" class="drive-pill glass-heavy" data-a="helm">${ICON.wheel}<span>${t('Back to the wheel')}</span></button><button type="button" class="drive-pill glass-heavy" data-a="stern" hidden></button><button type="button" class="drive-pill glass-heavy" data-a="fish" hidden>${ROD}<span></span></button></div>
    <p class="drive-keys glass-heavy">${touch ? t('Turn the wheel with one thumb, set the throttle with the other.') : t('Arrow keys: steer and throttle · Space: neutral · H: horn · C: view · E: leave the wheel · drag to look around')}</p>
    <div class="drive-note glass-heavy" role="status"></div><div class="drive-shade"></div>`;
  document.body.append(el); document.body.classList.add('driving');
  const $ = (s) => el.querySelector(s), task = $('.drive-task strong'), sub = $('.drive-task span'), arrow = $('.drive-arrow svg'), note = $('.drive-note'), knob = $('.track u'), fill = $('.track em'), rim = $('.drive-wheel svg'), kmh = $('.drive-speed b'), rudderDot = $('.drive-rudder u'), map = $('.drive-map').getContext('2d');
  let noteTimer; const say = (s, ms = 2600) => { note.textContent = s; note.classList.add('on'); clearTimeout(noteTimer); noteTimer = setTimeout(() => note.classList.remove('on'), ms); };

  let mode = 'helm', next = 0, begun = 0, time = 0, away = false, finished = false, ended = false, held = null, look = { yaw: 0, pitch: 0, wy: 0, wp: 0 }, orbit = { yaw: 0, pitch: 0 }, fishing = null;
  world.setNext(0);
  const setLever = (v) => { const was = Math.sign(boat.lever); boat.lever = Math.abs(v) < 0.07 ? 0 : Math.min(1, Math.max(-1, v)); if (Math.sign(boat.lever) !== was) sound.shift(); if (boat.lever && !begun) { begun = performance.now(); $('.drive-keys').classList.add('gone'); } if (boat.lever && world.tied) { world.castOff(); sound.rope(true); say(t('Lines off. The boat answers slowly: steer early, straighten up early.'), 5200); } };
  const wording = () => {
    if (finished) return;
    if (next < BUOYS.length) { task.textContent = t('Drive to the orange buoy'); }
    else task.textContent = t('Now moor at the jetty');
  };
  wording();

  /* ---------- Hands: keys, wheel, lever, looking around ---------- */
  const keys = new Set(), KEY = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'f', w: 'f', W: 'f', ArrowDown: 'b', s: 'b', S: 'b' };
  const onKey = (e) => {
    if (ended || document.querySelector('.modal') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (fishing && e.key === ' ' && !fishing.busy) { if (!e.repeat) fishing.press(); e.preventDefault(); e.stopPropagation(); return; }
    if (mode === 'walk' ? WALK[e.key] : KEY[e.key]) { keys.add((mode === 'walk' ? WALK : KEY)[e.key]); e.preventDefault(); e.stopPropagation(); return; }
    if (e.repeat) return;
    if (e.key === ' ' && !e.target.closest?.('button')) { setLever(0); e.preventDefault(); } else if (e.key === 'h' || e.key === 'H') horn(); else if (e.key === 'c' || e.key === 'C') swap(); else if (e.key === 'e' || e.key === 'E') { mode === 'walk' ? helm() : leave(); } else if (e.key === 'f' || e.key === 'F') { if (!$('[data-a=fish]').hidden) fish(); } else if (e.key === 'Escape') { fishing ? fish() : exit(); }
  };
  const offKey = (e) => { if (e.key === ' ') fishing?.letGo(); keys.delete(KEY[e.key]); keys.delete(WALK[e.key]); }, noKeys = () => { keys.clear(); fishing?.letGo(); };
  addEventListener('keydown', onKey, true); addEventListener('keyup', offKey, true); addEventListener('blur', noKeys);
  const horn = () => { sound.horn(); }, swap = () => { if (mode === 'walk') return; mode = { helm: 'outside', outside: 'top', top: 'helm' }[mode]; if (indoors) stage.setInside(mode === 'helm'); camera.up.set(0, 1, 0); look = { yaw: 0, pitch: 0, wy: 0, wp: 0 }; orbit = { yaw: 0, pitch: 0 }; lake.lighten(mode === 'helm', stage.highQuality ? 1 : 0.7); el.classList.toggle('outside', mode !== 'helm'); };
  const press = (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'exit') exit(); else if (a === 'view') swap(); else if (a === 'leave') leave(); else if (a === 'helm') helm(); else if (a === 'stern') stern(); else if (a === 'fish') fish(); else if (a === 'horn') horn(); else if (a === 'sound') { const b = $('[data-a=sound]'), on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); sound.mute(!on); } else if (a === 'again') again(); else if (a === 'quote') { exit(); o.onQuote(); } };
  el.addEventListener('click', press);
  const FULL = 7.2;                                        // the wheel turns this far each way (rad): over a full turn, as on a real boat
  const grab = (node, move) => node.addEventListener('pointerdown', (e) => { e.preventDefault(); node.setPointerCapture(e.pointerId); const m = move(e); if (!m) return;
    const go = (x) => { if (x.pointerId === e.pointerId) m(x); }, end = (x) => { if (x.pointerId !== e.pointerId) return; node.removeEventListener('pointermove', go); node.removeEventListener('pointerup', end); node.removeEventListener('pointercancel', end); if (held === node) held = null; };
    node.addEventListener('pointermove', go); node.addEventListener('pointerup', end); node.addEventListener('pointercancel', end); });
  const turnAbout = (cx, cy, e, node) => { held = node; let was = Math.atan2(e.clientY - cy, e.clientX - cx); return (x) => { const a = Math.atan2(x.clientY - cy, x.clientX - cx); let d = a - was; d -= Math.round(d / 6.2832) * 6.2832; was = a; boat.wheel = Math.min(1, Math.max(-1, boat.wheel + d / FULL)); }; };
  grab($('.drive-wheel'), (e) => { const r = $('.drive-wheel').getBoundingClientRect(); return turnAbout(r.left + r.width / 2, r.top + r.height / 2, e, $('.drive-wheel')); });
  grab($('.drive-lever'), (e) => { const r = $('.track').getBoundingClientRect(), f = (x) => setLever(1.12 - 2.24 * (x.clientY - r.top) / r.height); f(e); return f; });
  const canvas = renderer.domElement, ndc = new THREE.Vector3();
  const looking = (e) => {
    const r = canvas.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
    if (mode === 'helm') { ndc.copy(wheelAt).applyMatrix4(boatRoot.matrixWorld).project(camera); const cx = r.left + (ndc.x + 1) / 2 * r.width, cy = r.top + (1 - ndc.y) / 2 * r.height, size = 0.26 / camera.position.distanceTo(wheelAt) / Math.tan(camera.fov / 114.6) * r.height / 2; if (Math.hypot(x0 - cx, y0 - cy) < size * (e.pointerType === 'touch' ? 1.25 : 1)) return turnAbout(cx, cy, e, canvas); }
    if (mode === 'walk') { const me = walk.me, y = me.yaw, p = me.pitch, k = 2.6 / Math.min(r.width, r.height); fishing?.tap(); held = canvas; canvas.style.cursor = 'grabbing'; return (x) => { me.yaw = y + (x.clientX - x0) * k; me.pitch = Math.min(1.1, Math.max(-1.2, p + (x.clientY - y0) * k * 0.8)); }; }
    held = canvas; canvas.style.cursor = 'grabbing'; if (mode === 'top') return () => {}; const s = mode === 'helm' ? { ...look } : { ...orbit }, k = 2.6 / Math.min(r.width, r.height);
    return (x) => { const yaw = s.yaw + (x.clientX - x0) * k * (mode === 'helm' ? 1 : -1), pitch = s.pitch + (x.clientY - y0) * k * 0.7; if (mode === 'helm') { look.wy = look.yaw = Math.min(2.9, Math.max(-2.9, yaw)); look.pitch = Math.min(0.8, Math.max(-0.9, pitch)); } else { orbit.yaw = yaw; orbit.pitch = Math.min(0.75, Math.max(-0.28, pitch)); } };
  };
  const down = (e) => { if (ended || e.button) return; e.preventDefault(); const m = looking(e); if (!m) return; canvas.setPointerCapture(e.pointerId); const go = (x) => x.pointerId === e.pointerId && m(x), end = (x) => { if (x.pointerId !== e.pointerId) return; for (const [n, f] of [['pointermove', go], ['pointerup', end], ['pointercancel', end]]) canvas.removeEventListener(n, f); canvas.style.cursor = ''; if (held === canvas) held = null; }; canvas.addEventListener('pointermove', go); canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); };
  canvas.addEventListener('pointerdown', down);
  const hide = () => sound.hush(document.hidden); document.addEventListener('visibilitychange', hide);

  /* ---------- Little chart ---------- */
  function chart() {
    const g = map, W = 264, k = W / 2 / (EDGE.r * 0.98), X = (x) => W / 2 + (x - EDGE.x) * k, Y = (z) => W / 2 + (z - EDGE.z) * k; g.clearRect(0, 0, W, W); g.save(); g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 2, 0, 7); g.clip();
    g.fillStyle = 'rgba(24,62,84,.82)'; g.fillRect(0, 0, W, W); g.fillStyle = '#7f9a62'; for (const l of LAND) { g.beginPath(); g.ellipse(X(l.x), Y(l.z), l.rx * k, l.rz * k, 0, 0, 7); g.fill(); }
    g.fillStyle = '#e9dcc4'; g.fillRect(X(JETTY.x0), Y(JETTY.z0) - 1, (JETTY.x1 - JETTY.x0) * k, 4); g.fillRect(X(JETTY.path) - 1.5, Y(-32), 3, 28 * k);
    BUOYS.forEach(([x, z], i) => { g.fillStyle = i < next ? 'rgba(255,255,255,.55)' : '#ff6a1f'; g.beginPath(); g.arc(X(x), Y(z), i === next ? 7 : 4.5, 0, 7); g.fill(); if (i === next) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); } });
    if (next >= BUOYS.length) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(X(boat.berth.x), Y(boat.berth.z), 10, 0, 7); g.stroke(); }
    g.save(); g.translate(X(boat.x), Y(boat.z)); g.rotate(boat.psi); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, -6); g.lineTo(-4, 0); g.lineTo(-7, 6); g.fill(); g.restore(); g.restore();
    const d = dg, deg = ((Math.round(boat.psi * 57.2958) + 90) % 360 + 360) % 360, bar = (x, y, w, from, to, col) => { d.fillStyle = 'rgba(255,255,255,.14)'; d.beginPath(); d.roundRect(x, y, w, 12, 6); d.fill(); d.fillStyle = col; d.beginPath(); d.roundRect(x + w * Math.min(from, to), y, Math.max(12, w * Math.abs(to - from)), 12, 6); d.fill(); };
    d.fillStyle = '#071018'; d.fillRect(0, 0, 896, 480); d.imageSmoothingQuality = 'high'; d.drawImage(map.canvas, 440, 14, 440, 440); d.textBaseline = 'alphabetic'; d.textAlign = 'left';
    d.fillStyle = '#fff'; d.font = '600 176px system-ui, sans-serif'; const v = String(Math.round(Math.abs(boat.u) * 3.6)); d.fillText(v, 36, 176); const w = d.measureText(v).width; d.fillStyle = '#8fb0c4'; d.font = '500 44px system-ui, sans-serif'; d.fillText('km/h', 50 + w, 176);
    d.fillStyle = '#ff8a4a'; d.font = '600 80px system-ui, sans-serif'; d.fillText(`${String(deg).padStart(3, '0')}\u00b0`, 38, 280);
    d.font = '500 28px system-ui, sans-serif'; d.fillStyle = '#8fb0c4'; d.fillText(boat.lever > 0 ? 'F' : boat.lever < 0 ? 'R' : 'N', 40, 350); bar(80, 330, 320, 0.5, 0.5 + boat.power / 2, '#3fb6e8'); d.fillText('\u2221', 38, 422); bar(80, 402, 320, 0.5, 0.5 + boat.rudder / 2, '#ff8a4a'); for (const y of [324, 396]) { d.fillStyle = 'rgba(255,255,255,.75)'; d.fillRect(238, y, 4, 24); } dashTex.needsUpdate = true;
  }

  /* ---------- Leaving the wheel: on foot through the boat ---------- */
  /* Where one stands to steer: at arm's length behind the wheel, on the nearest clear bit of floor, well off the glass */
  const STAND = 0.7; let fade = null; const nearWas = camera.near; const walk = createWalk({ stage, spec, layout: o.layout, start: [wheelAt.x - 0.66, wheelAt.z], wheelAt, pocket: o.pocket }), spot = walk.nearest(wheelAt.x - STAND, wheelAt.z), eyeAt = new THREE.Vector3(Math.min(Math.max(spot[0], wheelAt.x - 0.8), wheelAt.x - 0.64), spec.walk.floor + 1.44, wheelAt.z + (spot[1] - wheelAt.z) * 0.6); const stick = { x: 0, y: 0 }, shade = $('.drive-shade');
  const keysText = (s) => { const k = $('.drive-keys'); k.textContent = s; k.classList.remove('gone'); clearTimeout(keysText.t); keysText.t = setTimeout(() => k.classList.add('gone'), 9000); };
  const cut = (f) => { shade.classList.add('on'); setTimeout(() => { if (exit.done) return; f(); shade.classList.remove('on'); }, calm() ? 0 : 260); };
  const glide = () => { fade = calm() ? null : { t: 0, p: camera.position.clone().applyMatrix4(M.copy(boatRoot.matrix).invert()), q: boatRoot.quaternion.clone().invert().multiply(camera.quaternion), fov: camera.fov }; };
  function leave() {
    if (ended || mode === 'walk') return; const from = mode; while (mode !== 'helm') swap();
    setLever(0); keys.clear(); if (from === 'helm') glide();
    mode = 'walk'; walk.begin(-2.45); el.classList.add('walking'); $('[data-a=stern]').hidden = !walk.far; at0.copy(boatRoot.matrix); turnSun = true; $('[data-a=stern]').textContent = t('To the stern cabin');
    keysText(touch ? t('Walk with your left thumb, look around with the other.') : t('W and S or up and down: walk · A and D: sideways · left and right: turn · drag to look around · E: back to the wheel'));
  }
  function helm() {
    if (mode !== 'walk') return; fishing?.end(); const near = walk.near() < 2.2 && walk.me.inside === indoors, f = () => { if (mode !== 'walk') return; mode = 'helm'; look = { yaw: 0, pitch: 0, wy: 0, wp: 0 }; stage.setInside(indoors); walk.me.inside = indoors; stage.setDoors(false); el.classList.remove('walking'); stick.x = stick.y = 0; keys.clear(); $('.drive-keys').classList.add('gone'); };
    if (near) { glide(); f(); } else cut(f);
  }
  /* Outside with the boat lying still: the rod */
  function fish() {
    if (fishing) { fishing.end(); return; } if (ended || mode !== 'walk' || walk.me.inside) return; if (Math.abs(boat.u) > 0.7) { say(t('Wait until the boat lies still.')); return; }
    keys.clear(); stick.x = stick.y = 0; fishing = createFishing({ stage, world, boat, walk, spec, sound, el, say, hint: keysText, touch, onEnd() { fishing = null; $('.drive-keys').classList.add('gone'); } }); sound.swish(true);
  }
  const fishButton = () => { const b = $('[data-a=fish]'), on = mode === 'walk' && !walk.me.inside && !ended, s = fishing ? t('Put the rod away') : t('Go fishing'); if (b.hidden === on) b.hidden = !on; if (b.lastElementChild.textContent !== s) b.lastElementChild.textContent = s; };
  const stern = () => cut(() => { if (mode !== 'walk') return; if (walk.atStern()) walk.begin(Math.PI); else walk.stern(); stage.setInside(walk.me.inside); $('[data-a=stern]').textContent = walk.atStern() ? t('To the bow') : t('To the stern cabin'); });
  const WALK = { ArrowUp: 'f', w: 'f', W: 'f', ArrowDown: 'b', s: 'b', S: 'b', a: 'sl', A: 'sl', d: 'sr', D: 'sr', ArrowLeft: 'l', ArrowRight: 'r' };
  grab($('.drive-stick'), (e) => { const r = $('.drive-stick').getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width * 0.36, nub = $('.drive-stick u');
    const f = (x) => { let dx = (x.clientX - cx) / R, dy = (x.clientY - cy) / R; const l = Math.max(1, Math.hypot(dx, dy)); dx /= l; dy /= l; const q = (v) => (Math.abs(v) < 0.12 ? 0 : v); stick.x = q(dx); stick.y = -q(dy); nub.style.transform = `translate(${(dx * 36).toFixed(1)}%, ${(dy * 36).toFixed(1)}%)`; };
    f(e); const off = () => { stick.x = stick.y = 0; nub.style.transform = ''; }; for (const n of ['pointerup', 'pointercancel']) $('.drive-stick').addEventListener(n, off, { once: true }); return f; });

  /* ---------- Every frame ---------- */
  const M = new THREE.Matrix4(), base = new THREE.Matrix4(), at0 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(), P = new THREE.Vector3(), Lk = new THREE.Vector3(), rock = { y: 0, pitch: 0, roll: 0 };
  const sunLen = sun.position.length(), sun0 = sun.position.clone().normalize(), sd0 = before.sunDir;
  const cleats = [HX0 + 0.35, HX1 - 0.45].map((x) => new THREE.Vector3(x, spec.walk.floor + 0.06, -HALF + 0.12)); let lever = 0; if (indoors) stage.setInside(true);
  let sunAt = 0, turnSun = true, shot = false, yawLag = 0, ticks = 0, lastBump = 0, frames = [], lakeSize = stage.highQuality ? 1 : 0.7, sharpAt = 0, eyeYaw = 0, slid = false, flown = 0; const engineAt = new THREE.Vector3(spec.transom, 0.3, 0);
  const around = (v, src, a) => v.set(src.x * Math.cos(a) + src.z * Math.sin(a), src.y, src.z * Math.cos(a) - src.x * Math.sin(a));
  function frame(dt, now) {
    if (!ended && mode !== 'walk') {
      if (keys.has('f')) setLever(Math.min(1, Math.abs(boat.lever) < 0.07 ? 0.12 : boat.lever + dt * 0.75)); if (keys.has('b')) setLever(Math.max(-1, Math.abs(boat.lever) < 0.07 ? -0.12 : boat.lever - dt * 0.75));
      const want = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0);
      if (want) boat.wheel += Math.sign(want - boat.wheel) * Math.min(Math.abs(want - boat.wheel), dt * (Math.sign(boat.wheel) === -want ? 0.85 : 0.42)); else if (held !== $('.drive-wheel') && held !== canvas) boat.wheel *= Math.exp(-dt * (0.04 + Math.abs(boat.u) * 0.14));   // the water straightens the engines, slowly
    } else { boat.lever = 0; boat.wheel *= Math.exp(-dt); }
    boat.lines = next >= BUOYS.length && away; const wasRoped = boat.roped;
    boat.step(dt, (k, soft) => { if (now - lastBump > 1200) { sound.bump(k); say(soft ? t('Shallow water. Go astern to get free.') : k > 0.7 ? t('Ouch! Gently does it.') : t('Careful!')); } lastBump = now; });
    if (boat.roped && !wasRoped && !finished) { sound.rope(false); say(t('Lines ashore. Into neutral.'), 3200); }
    const T = lake.uniforms.t.value; world.update(dt, T, boat); time = begun && !finished ? (now - begun) / 1000 : time;
    for (const b of world.buoys) { const c = Math.cos(boat.psi), s = Math.sin(boat.psi), dx = b.x + b.dx - boat.x, dz = b.z + b.dz - boat.z, lx = c * dx + s * dz, lz = -s * dx + c * dz, ox = Math.max(lx - HX1, HX0 - lx, 0), oz = Math.max(Math.abs(lz) - HALF, 0), d = Math.hypot(ox, oz); if (d < 0.75) { const sg = lz < 0 ? -1 : 1, p = (0.75 - d) * 3 + 0.4; b.vx += (-s * sg) * p * dt * 9 + Math.max(0, boat.u) * c * dt; b.vz += c * sg * p * dt * 9 + Math.max(0, boat.u) * s * dt; if (now - lastBump > 1500 && Math.abs(boat.u) > 0.5) { sound.bump(0.2); lastBump = now; } } }

    /* the lake around the boat */
    const c = Math.cos(boat.psi), s = Math.sin(boat.psi); lake.uniforms.pose.value.set(boat.x, boat.z, c, s);
    world.group.rotation.y = boat.psi; world.group.position.set(-(c * boat.x + s * boat.z), lake.level(), s * boat.x - c * boat.z);
    around(lake.uniforms.sunDir.value, sd0, boat.psi);
    /* rocking: the waves under bow, stern and sides, leaning out of a turn */
    const H = (x, z) => lake.heave(boat.x + c * x - s * z, boat.z + s * x + c * z), k = calm() ? 0 : 1, ease = 1 - Math.exp(-dt * 2.2), f = H(HX1 * 0.8, 0), a = H(HX0 * 0.8, 0), p = H(0, -HALF), q = H(0, HALF);
    rock.y += (k * (f + a + p + q) * 0.55 - rock.y) * ease; rock.pitch += (k * ((f - a) * 0.5 / big + boat.acc * 0.05 / big + Math.max(0, boat.u) * 0.0018 / big) - rock.pitch) * ease; rock.roll += (k * ((p - q) * 1.8 / HALF + boat.r * boat.u * 0.075) - rock.roll) * ease;
    boatRoot.position.set(before.at.x, before.at.y + rock.y, before.at.z); boatRoot.rotation.set(rock.roll, 0, rock.pitch); boatRoot.updateMatrix(); boatRoot.matrixWorldNeedsUpdate = true;
    /* the shadows on the boat: drawn again when the sun has moved on, carried along with the rocking in between */
    if (shot) { base.copy(sun.shadow.matrix).multiply(at0); shot = false; }
    if (Math.abs(boat.psi - sunAt) > 0.035 || ticks < 2) { sunAt = boat.psi; around(sun.position, sun0, sunAt).multiplyScalar(sunLen); turnSun = true; at0.copy(boatRoot.matrix); }
    else if (!turnSun) sun.shadow.matrix.copy(base).multiply(M.copy(boatRoot.matrix).invert());
    helmParts.set(boat.wheel * FULL, lever += (boat.lever - lever) * (1 - Math.exp(-dt * 9)), boat.rudder * LOCK); { const j = jet.material.uniforms; j.power.value = boat.power; j.turn.value = boat.rudder * LOCK; j.run.value += boat.power * dt * 6; }
    { const e = finished ? 1 : world.tied || boat.roped; world.moor(e, cleats, boatRoot, dt, boat); }
    wash.material.uniforms.speed.value = Math.min(1, Math.max(0, boat.u) / 2.6) ** 1.4;

    /* the eye */
    const portrait = camera.aspect < 1; let fov;
    if (mode === 'walk') {
      const me = walk.me, has = (k) => (keys.has(k) ? 1 : 0), moved = ended ? false : walk.update(dt, fishing ? 0 : has('f') - has('b') + stick.y, fishing ? 0 : has('sr') - has('sl') + stick.x, (has('r') - has('l')) * 1.7);
      if (me.foot && !ended) sound.step(me.inside); if (me.changed) stage.setInside(me.inside); if (me.door) sound.door(); if (me.front !== slid) { slid = me.front; sound.door(true); }
      if (moved || stage.doorsMoving()) { at0.copy(boatRoot.matrix); turnSun = true; }
      walk.eye(P); P.applyMatrix4(boatRoot.matrix); Q.setFromEuler(E3.set(0, me.yaw - Math.PI / 2, 0, 'YXZ')); camera.quaternion.copy(boatRoot.quaternion).multiply(Q).multiply(Q.setFromEuler(E3.set(me.pitch + (fishing ? fishing.kick * Math.sin(now * 0.045) : 0), 0, 0))); camera.position.copy(P); fov = portrait ? 76 : 64;
    } else if (mode === 'helm') {
      if (held !== canvas) { const g = Math.exp(-dt * 0.9); if (Math.abs(boat.u) > 0.6) { look.yaw *= g; look.pitch *= g; } }
      eyeYaw += (boat.rudder * 0.10 + boat.r * 1.1 - eyeYaw) * (1 - Math.exp(-dt * 2)); const yaw = look.yaw - eyeYaw;
      /* one turns the head on the neck, not on the spot */
      P.copy(eyeAt); P.x += (1 - Math.cos(yaw)) * 0.10; P.z -= Math.sin(yaw) * 0.08; P.applyMatrix4(boatRoot.matrix); Q.setFromEuler(E3.set(0, -Math.PI / 2 + yaw, 0, 'YXZ')); camera.quaternion.copy(boatRoot.quaternion).multiply(Q).multiply(Q.setFromEuler(E3.set((portrait ? -0.30 : -0.35) + look.pitch, 0, 0))); camera.position.copy(P); fov = portrait ? 78 : 67;
    } else if (mode === 'top') {                             // straight down, bow up: for the last metres to the jetty
      const R = (portrait ? 30 : 25) * Math.max(1, big); camera.up.set(1, 0, 0); camera.position.set(0.8, R, 0); camera.lookAt(0.8, 0, 0); fov = 50;
    } else {
      yawLag += (boat.r * 1.1 - yawLag) * (1 - Math.exp(-dt * 1.4)); const y = yawLag + orbit.yaw + 0.32, e = 0.32 + orbit.pitch, R = (portrait ? 21 : 16.5) * (0.35 + 0.65 * big);
      camera.position.set(-Math.cos(y) * Math.cos(e) * R + 0.5, Math.max(1.0, 1.6 + Math.sin(e) * R), Math.sin(y) * Math.cos(e) * R); camera.up.set(0, 1, 0); camera.lookAt(Lk.set(1.5 * Math.cos(y), 1.7, -1.5 * Math.sin(y))); fov = portrait ? 58 : 45;
    }
    if (fade) {                                             // from one place to the other in one movement
      fade.t += dt / 0.8; if (fade.t >= 1 || mode === 'outside' || mode === 'top') fade = null;
      else { const k = fade.t * fade.t * (3 - 2 * fade.t); camera.position.lerp(P.copy(fade.p).applyMatrix4(boatRoot.matrix), 1 - k); camera.quaternion.slerp(Q.copy(boatRoot.quaternion).multiply(fade.q), 1 - k); fov += (fade.fov - fov) * (1 - k); }
    }
    const near = mode === 'walk' || mode === 'helm' ? 0.05 : nearWas; if (camera.near !== near) { camera.near = near; camera.fov = 0; }   // close to a wall it must not cut into it
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(); if (fishing) fishing.update(Math.min(dt, 0.05));

    /* what one hears from here */
    { const wood = Math.min(...LAND.map((l) => Math.max(0, inland(l, boat.x, boat.z) - 1) * Math.min(l.rx, l.rz) + (l.home ? 0 : 8)));
      sound.update(dt, { camera, power: boat.power, speed: Math.abs(boat.u), wanted: mode !== 'walk' || Math.abs(boat.u) > 0.7, stern: engineAt, inside: mode === 'walk' ? walk.me.inside : mode === 'helm' && indoors, open: mode === 'walk' && walk.me.front, shore: 1 / (1 + Math.max(0, wood - 6) / 28), roped: world.tied || boat.roped });
      const s = now - flown > 15000 && world.swans.find((x) => x.scared); if (s) { flown = now; sound.swan(world.group.localToWorld(P.set(s.x, 0.3, s.z))); } }

    /* the course */
    if (!finished && next < BUOYS.length) { const b = BUOYS[next]; if (Math.hypot(b[0] - boat.x, b[1] - boat.z) < 14) { next++; world.setNext(next); sound.ding(); wording(); if (next < BUOYS.length) say(t('Buoy {0} of {1}', next, BUOYS.length), 1800); else say(t('All buoys done. Slow down in time for the jetty.'), 4200); } }
    if (Math.hypot(boat.x, boat.z) > 25) away = true;
    if (!finished && next >= BUOYS.length && away && mode !== 'walk' && boat.moored()) finish();
    if (boat.far && now - lastBump > 6000) { say(t('This is as far as the test drive goes. Turn around.')); lastBump = now; }
    if (ticks++ % 4 === 0) {
      fishButton();      kmh.textContent = Math.round(Math.abs(boat.u) * 3.6); const goal = next < BUOYS.length ? BUOYS[next] : [boat.berth.x, boat.berth.z], dx = goal[0] - boat.x, dz = goal[1] - boat.z; arrow.style.transform = `rotate(${((Math.atan2(dz, dx) - boat.psi) * 57.2958).toFixed(0)}deg)`;
      sub.textContent = finished ? '' : `${next < BUOYS.length ? `${next + 1} / ${BUOYS.length} · ` : ''}${Math.max(0, Math.round(Math.hypot(dx, dz)))} m`; chart();
      $('.drive-lever').setAttribute('aria-valuenow', Math.round(boat.lever * 100)); $('.drive-wheel').setAttribute('aria-valuenow', Math.round(boat.wheel * 100));
    }
    rim.style.transform = `rotate(${(boat.wheel * FULL * 57.3).toFixed(1)}deg)`; knob.style.top = `${(50 - boat.lever * 44).toFixed(1)}%`; fill.style.top = `${50 - Math.max(0, boat.lever) * 44}%`; fill.style.bottom = `${50 + Math.min(0, boat.lever) * 44}%`; rudderDot.style.left = `${(50 + boat.rudder * 46).toFixed(1)}%`;

    /* a device that is too slow gets a coarser reflection in the lake; the picture itself always stays sharp (30 frames a second is
       what a phone in low power mode allows, that is no reason) */
    frames.push(now); if (frames.length > 45) frames.shift();
    if (frames.length === 45 && now > sharpAt && document.visibilityState === 'visible') { const ms = (frames[44] - frames[0]) / 44; if (ms > 38 && lakeSize > 0.4) lake.lighten(true, lakeSize = Math.max(0.4, lakeSize * 0.8)); frames = []; sharpAt = now + 900; }
  }

  function finish() {
    finished = true; sound.ding(); task.textContent = t('Moored. Well done!'); const m = Math.floor(time / 60), s = String(Math.floor(time % 60)).padStart(2, '0');
    const card = document.createElement('div'); card.className = 'drive-card glass-heavy'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', t('Moored. Well done!'));
    card.innerHTML = `<h2>${t('Moored. Well done!')}</h2><p>${t('{0}, {1} buoys, {2} min.', o.boatName, BUOYS.length, `${m}:${s}`)}${o.lent ? `<br>${t('You drove with {0}. It is not in your configuration yet.', o.lent)}` : ''}</p><div><button type="button" class="btn btn-primary" data-a="quote">${t('Request a quote')}</button><button type="button" class="btn btn-glass" data-a="again">${t('Drive again')}</button><button type="button" class="btn btn-glass" data-a="exit">${t('Back to the configurator')}</button></div>`;
    el.append(card); ended = true; card.querySelector('button').focus({ preventScroll: true });
  }
  function again() { $('.drive-card')?.remove(); boat.reset(); world.reset(); finished = ended = away = false; next = 0; begun = 0; time = 0; world.setNext(0); wording(); ticks = 0; }

  function exit() {
    if (exit.done) return; exit.done = true; ended = true; fishing?.end();
    removeEventListener('keydown', onKey, true); removeEventListener('keyup', offKey, true); removeEventListener('blur', noKeys); document.removeEventListener('visibilitychange', hide); canvas.removeEventListener('pointerdown', down); canvas.style.cursor = '';
    clearTimeout(keysText.t); walk.end(); stage.setInside(false); camera.near = nearWas; camera.up.set(0, 1, 0); camera.updateProjectionMatrix();
    stage.setDrive(null); sound.close(); helmParts.end(); world.dispose(); jet.removeFromParent(); jet.geometry.dispose(); jet.material.dispose(); if (dashMesh) { dashMesh.removeFromParent(); dashMesh.geometry.dispose(); dashMesh.material.dispose(); } dashTex.dispose(); lake.uniforms.sunK.value = sunK; wash.removeFromParent(); wash.geometry.dispose(); wash.material.dispose();
    boatRoot.position.copy(before.at); boatRoot.rotation.copy(before.rot); boatRoot.updateMatrix(); boatRoot.updateMatrixWorld(true); sun.position.copy(before.sun); lake.uniforms.sunDir.value.copy(before.sunDir); lake.uniforms.pose.value.set(0, 0, 1, 0); lake.lighten(false);
    for (const [m, [tr, transparent, opacity, depthWrite]] of panes) { Object.assign(m, { transmission: tr, transparent, opacity, depthWrite }); m.needsUpdate = true; }
    flags.reverse().forEach(([x, v]) => (x.visible = v)); el.remove(); document.body.classList.remove('driving'); stage.sceneChanged(); o.onExit();
  }
  if (o.dark !== undefined) world.lampLight(o.dark);
  lake.lighten(true, lakeSize);
  stage.setDrive({ frame, shadows() { if (!turnSun) return false; turnSun = false; shot = true; return true; } });
  return { exit, boat, world, swap, leave, helm, stern, walk: () => walk, wheelAt, stick, setLever, frame, state: () => ({ next, finished, time, mode }), finish, look, fish, fishing: () => fishing };
}
