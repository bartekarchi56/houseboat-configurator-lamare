/* =========================================================================
   Test drive, on foot and outside: fishing from the terrace. A rod in the hand, a cast as far as the button is
   held, a float that nods when something nibbles and goes under when it bites; then strike, reel in and give line
   when the fish runs. What can bite: catch.js.
   The float and the fish live in metres on the lake (world.group: x east, z south, y from the water), so they stay
   where they are while the boat rocks and drifts; the rod hangs on the camera.
   ========================================================================= */
import * as THREE from 'three';
import { t, getLang } from '../i18n.js';
import { pick, build, KINDS } from './catch.js';
import { LAND, JETTY, inland } from './world.js';

const V = (...a) => new THREE.Vector3(...a), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, rand = (a, b) => a + (b - a) * Math.random();
const KEEP = 'drive.fish', calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const I = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ROD = I('<path d="M4.500 20.500 18 3.500c1.800 2 2 5 1.500 8.500"/><path d="M19.500 12v3.200a1.900 1.900 0 1 1-3.800 0"/><circle cx="8.800" cy="17.400" r="1.700"/>');
const REEL = I('<circle cx="11" cy="12" r="6.500"/><circle cx="11" cy="12" r="2"/><path d="M12.800 11l6.200-3.500M19 5.500v4"/>'), HOOK = I('<path d="M14 4v10.500a4.500 4.500 0 1 1-9 0V13l3 2.500"/><circle cx="14" cy="3.500" r="1"/>');

export function createFishing({ stage, world, boat, walk, spec, sound, el, say, hint, touch, onEnd }) {
  const { camera, scene } = stage, group = world.group, lake = stage.lake, [HX0, HX1, HALF] = spec.hull, cabin = spec.walk.cabin, own = [], keep = (x) => (own.push(x), x);
  const std = (color, roughness = 0.5, metalness = 0, more) => keep(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more })), mesh = (geo, mat, to) => { const m = new THREE.Mesh(keep(geo), mat); m.frustumCulled = false; to.add(m); return m; };

  /* ---------- Rod and reel, in the space of the eye ---------- */
  const hand = new THREE.Group(); hand.matrixAutoUpdate = false; scene.add(hand);
  const N = 26, M = 8, LONG = 1.95, rodGeo = keep(new THREE.BufferGeometry()), rp = new Float32Array((N + 1) * M * 3), rn = new Float32Array((N + 1) * M * 3), ri = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M; ri.push(a, b, a + M, b, b + M, a + M); }
  rodGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rodGeo.setAttribute('normal', new THREE.BufferAttribute(rn, 3)); rodGeo.setIndex(ri);
  rodGeo.addGroup(0, 5 * M * 6, 0); rodGeo.addGroup(5 * M * 6, (N - 5) * M * 6, 1);
  const cork = std('#b98b58', 0.85), carbon = std('#16181c', 0.28, 0.2), steel = std('#c9ced3', 0.25, 0.9), orange = std('#ff6a1f', 0.4), rod = new THREE.Mesh(rodGeo, [cork, carbon]); rod.frustumCulled = false; hand.add(rod);
  const rings = [7, 11, 15, 18, 21, 24, 26].map((k) => ({ k, m: mesh(new THREE.TorusGeometry(0.004 + (26 - k) * 0.0009, 0.0011, 6, 16), steel, hand) })), wraps = [5, 6].map((k) => ({ k, m: mesh(new THREE.CylinderGeometry(0.0098, 0.0098, 0.012, 14), orange, hand) }));
  const reel = new THREE.Group(); hand.add(reel); { mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.05, 10), carbon, reel).position.y = -0.03; const s = mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.036, 26), carbon, reel); s.rotation.x = Math.PI / 2; s.position.y = -0.066; const l = mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.0375, 26), std('#e9e2c8', 0.6), reel); l.rotation.x = Math.PI / 2; l.position.set(0, -0.066, -0.004); const r = mesh(new THREE.TorusGeometry(0.026, 0.003, 8, 28), orange, reel); r.position.set(0, -0.066, -0.018); }
  const crank = new THREE.Group(); crank.position.set(-0.03, -0.066, 0.004); reel.add(crank); { const a = mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.02, 8), steel, crank); a.rotation.z = Math.PI / 2; const b = mesh(new THREE.BoxGeometry(0.004, 0.05, 0.008), steel, crank); b.position.set(-0.012, 0.022, 0); const k = mesh(new THREE.SphereGeometry(0.0095, 14, 10), cork, crank); k.position.set(-0.022, 0.044, 0); }
  const spine = Array.from({ length: N + 1 }, () => V()), dir = V(), side = V(), up = V(), tmp = V(), tip = V(), pull = V(), UP = V(0, 1, 0);
  function shape(pitch, bend, away) {                                       // pitch: 0 level ahead, 1.57 upright; bend: 0..1 towards `away`
    const wide = camera.aspect > 1; spine[0].set(wide ? 0.27 : 0.15, wide ? -0.27 : -0.31, wide ? -0.42 : -0.5); const step = LONG / N;
    for (let i = 0; i <= N; i++) {
      const u = i / N; dir.set(wide ? -0.16 : -0.09, Math.sin(pitch), -Math.cos(pitch)).normalize(); dir.lerp(away, clamp(bend * u * u * 1.15, 0, 0.96)).normalize();
      if (i) spine[i].copy(spine[i - 1]).addScaledVector(dir, step); side.crossVectors(dir, Math.abs(dir.y) > 0.98 ? tmp.set(1, 0, 0) : UP).normalize(); up.crossVectors(side, dir);
      const r = u < 0.19 ? 0.0115 - 0.002 * Math.sin(u * 40) ** 2 : 0.0065 * (1 - u) + 0.0016;
      for (let j = 0; j < M; j++) { const a = j / M * 6.2832, o = (i * M + j) * 3, c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < 3; k++) { const n = side.getComponent(k) * c + up.getComponent(k) * s; rn[o + k] = n; rp[o + k] = spine[i].getComponent(k) + n * r; } }
      for (const g of rings) if (g.k === i) { g.m.position.copy(spine[i]).addScaledVector(up, -0.004 - (26 - i) * 0.0009); g.m.lookAt(0, 0, 0); g.m.quaternion.setFromUnitVectors(tmp.set(0, 0, 1), dir); }
      for (const g of wraps) if (g.k === i) { g.m.position.copy(spine[i]); g.m.quaternion.setFromUnitVectors(UP, dir); }
      if (i === 3) { reel.position.copy(spine[i]); reel.quaternion.setFromUnitVectors(tmp.set(0, 0, -1), dir); }
    }
    rodGeo.attributes.position.needsUpdate = rodGeo.attributes.normal.needsUpdate = true; tip.copy(spine[N]);
  }

  /* ---------- Line, float, the shadow of a fish, rings and drops ---------- */
  const LN = 28, lineGeo = keep(new THREE.BufferGeometry()); lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((LN + 1) * 3), 3)); const line = new THREE.Line(lineGeo, keep(new THREE.LineBasicMaterial({ color: 0xf2f5f7, transparent: true, opacity: 0.75 }))); line.frustumCulled = false; line.layers.set(6); camera.layers.enable(6); scene.add(line);          // a layer of its own: not in the mirror of the lake, where so thin a line only flickers
  const float = new THREE.Group(); group.add(float); { const red = std('#f0341d', 0.3, 0, { emissive: '#ff2a00', emissiveIntensity: 0.25 }), white = std('#fbfaf5', 0.35); mesh(new THREE.SphereGeometry(0.055, 22, 10, 0, 6.3, 0, Math.PI / 2), red, float); mesh(new THREE.SphereGeometry(0.055, 22, 10, 0, 6.3, Math.PI / 2, Math.PI / 2), white, float); mesh(new THREE.CylinderGeometry(0.0565, 0.0565, 0.008, 22), std('#17191b', 0.5), float); const a = mesh(new THREE.CylinderGeometry(0.007, 0.01, 0.15, 10), white, float); a.position.y = 0.12; const b = mesh(new THREE.SphereGeometry(0.017, 12, 10), red, float); b.position.y = 0.2; }
  const flat = (frag, uniforms) => { const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...world.sky, tWater: lake.uniforms.tWater, t: lake.uniforms.t, ...uniforms }, vertexShader: 'varying vec2 vU; void main() { vU = position.xz * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `${world.foamHead} varying vec2 vU; ${frag}` }))); m.frustumCulled = false; m.renderOrder = 2; m.visible = false; group.add(m); return m; };
  const shadow = flat(`uniform float dark, swim; void main() {
      vec2 p = vU * vec2(1.0, 1.9); p.y += 0.16 * (0.6 - p.x) * sin(swim + p.x * 2.6);                                                  // it swims with the tail
      float body = length(vec2((p.x - 0.12) / 0.74, p.y / (0.25 * (0.55 + 0.45 * smoothstep(-0.8, 0.35, p.x))))), tail = max(abs(p.x + 0.76) / 0.16, abs(p.y) / (0.10 + 0.30 * max(0.0, -p.x - 0.62)));
      float a = max(1.0 - smoothstep(0.55, 1.25, body), 1.0 - smoothstep(0.6, 1.25, tail)); gl_FragColor = vec4(vec3(0.006, 0.014, 0.016), a * dark); }`, { dark: { value: 0 }, swim: { value: 0 } });
  const waves = Array.from({ length: 9 }, () => ({ life: 9, m: flat(`uniform float age, force; void main() { float r = length(vU), a = 0.0; for (int i = 0; i < 3; i++) { float R = age * (0.95 - 0.27 * float(i)); a += exp(-pow((r - R) / (0.018 + 0.030 * age), 2.0)) * (1.0 - 0.28 * float(i)); }
      a *= (1.0 - age) * smoothstep(1.0, 0.86, r) * smoothstep(0.02, 0.3, age) * force; gl_FragColor = vec4(fromPhoto(vec3(0.86, 0.92, 0.94) * tint + low * 0.2), clamp(a, 0.0, 0.7)); }`, { age: { value: 0 }, force: { value: 1 } }) })); let nextWave = 0;
  const DROPS = 130, drops = new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(1, 1)), std('#ffffff', 0.12, 0, { emissive: '#bfe3f5', emissiveIntensity: 0.3 }), DROPS); drops.frustumCulled = false; drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(drops); const bits = Array.from({ length: DROPS }, () => ({ life: 0, p: V(), v: V(), r: 0 })), D = new THREE.Matrix4(), white = new THREE.Color('#e6f4fb'); for (let i = 0; i < DROPS; i++) drops.setColorAt(i, white); let nextBit = 0;
  const ripple = (x, z, size, force = 1, slow = 1) => { const w = waves[nextWave++ % waves.length]; w.life = 0; w.span = (0.9 + size * 0.45) * slow; w.m.scale.setScalar(size * 2); w.m.position.set(x, 0.045, z); w.m.material.uniforms.force.value = force; w.m.visible = true; };
  const tint = new THREE.Color(), spray = (x, y, z, n, force, colour) => { for (let i = 0; i < n; i++) { const k = nextBit++ % DROPS, b = bits[k], a = Math.random() * 6.283, s = rand(0.25, 1) * force; b.p.set(x, y, z); b.v.set(Math.cos(a) * s * 0.75, rand(1.3, 3) * Math.sqrt(force), Math.sin(a) * s * 0.75); b.r = rand(0.007, 0.022) * (0.7 + force * 0.4); b.life = 1.6; b.dry = !!colour; if (colour) { b.r *= 0.55; b.life = 2.4; } drops.setColorAt(k, colour ? tint.set(colour[i % colour.length]) : white); } drops.instanceColor.needsUpdate = true; };
  const place = (x, z) => group.localToWorld(V(x, 0, z)), splash = (x, z, k) => { spray(x, 0.03, z, Math.round(10 + 34 * k), 0.6 + 1.3 * k); ripple(x, z, 0.7 + 1.5 * k); if (k > 0.35) setTimeout(() => !closed && ripple(x, z, 0.5 + k, 0.7), 170); sound.splash(k, place(x, z)); };

  /* ---------- On the screen ---------- */
  const hud = document.createElement('div'); hud.className = 'fish-hud';
  hud.innerHTML = `<div class="fish-log glass-heavy" hidden></div><div class="fish-bang" aria-hidden="true">!</div>
    <button type="button" class="fish-act"><svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle r="45" cx="50" cy="50"/><circle class="on" r="45" cx="50" cy="50" pathLength="100"/></svg><i></i><span></span></button>`;
  el.append(hud); el.classList.add('fishing');
  const $ = (s) => hud.querySelector(s), act = $('.fish-act'), ring = $('.ring .on'), icon = $('.fish-act i'), label = $('.fish-act span'), bang = $('.fish-bang'), log = $('.fish-log');
  const face = (svg, text) => { if (label.textContent !== text) { icon.innerHTML = svg; label.textContent = text; act.setAttribute('aria-label', text); } }, meter = (v, hue) => { ring.style.strokeDashoffset = (100 - 100 * clamp(v, 0, 1)).toFixed(1); ring.style.stroke = hue === undefined ? '' : `hsl(${hue.toFixed(0)} 88% 54%)`; };
  const buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* not allowed */ } }, num = (v, d) => new Intl.NumberFormat(getLang(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  let best = null, count = 0; try { best = JSON.parse(localStorage.getItem(KEEP)); } catch { /* private mode */ } if (!(best?.cm > 0 && typeof best.name === 'string')) best = null;
  const tally = () => { log.hidden = !count && !best; log.textContent = [count ? t('Caught: {0}', count) : '', best ? t('Best: {0}, {1} cm', t(best.name), best.cm) : ''].filter(Boolean).join(' · '); }; tally();

  /* ---------- Where things are ---------- */
  const heave = (x, z) => lake.heave(x, z), toLake = (x, z) => { const c = Math.cos(boat.psi), s = Math.sin(boat.psi); return [boat.x + c * x - s * z, boat.z + s * x + c * z]; }, toBoat = (x, z) => { const c = Math.cos(boat.psi), s = Math.sin(boat.psi), dx = x - boat.x, dz = z - boat.z; return [c * dx + s * dz, -s * dx + c * dz]; };
  const wet = (x, z) => { const [bx, bz] = toBoat(x, z); return !(bx > HX0 - 0.25 && bx < HX1 + 0.25 && Math.abs(bz) < HALF + 0.25) && !LAND.some((l) => inland(l, x, z) < 1.09) && !(x > JETTY.x0 - 0.4 && x < JETTY.x1 + 0.4 && z > JETTY.z0 - 0.4 && z < JETTY.z1 + 0.4) && !(Math.abs(x - JETTY.path) < 1.4 && z < JETTY.z0 && z > JETTY.z0 - 32); };
  /* how far the edge of the boat is in the direction one looks; 0 when the cabin is in the way */
  const reach = (yaw) => { const me = walk.me, dx = Math.cos(yaw), dz = -Math.sin(yaw); for (let d = 0.1; d < 30; d += 0.1) { const x = me.x + dx * d, z = me.z + dz * d; if (x < HX0 || x > HX1 || Math.abs(z) > HALF) return d; if (x > cabin[0] && x < cabin[1]) return 0; } return 0; };

  /* ---------- The game ---------- */
  let state = 'idle', clock = 0, since = 0, held = false, power = 0, fish = null, closed = false, first = true, tension = 0, limp = 0, run = null, bite = 0, nibble = 0, pitch = 0.62, bend = 0, turns = 0, clicks = 0, kick = 0, cardEl = null, leap = 0, winding = false, early = false, told = {};
  const f = { x: 0, y: 0, z: 0, under: 0, tilt: 0 }, from = V(), to = V(), sh = { x: 0, z: 0, a: 0 }, model = new THREE.Group(); scene.add(model);
  const go = (s) => { state = s; since = 0; }, once = (k, s) => { if (!told[k]) { told[k] = true; hint(s); } };
  const wait = () => { go('wait'); bite = rand(3.2, 8) * (first ? 0.6 : 1); nibble = bite > 4.5 ? rand(1.6, bite - 2) : 0; const a = rand(0, 6.28); sh.x = f.x + Math.cos(a) * 3.4; sh.z = f.z + Math.sin(a) * 3.4; early = false; };
  function press() {
    if (closed || held) return; held = true;
    if (state === 'idle') { if (!reach(walk.me.yaw)) { held = false; say(t('Turn towards the open water to cast.')); return; } go('load'); power = 0; }
    else if (state === 'bite') strike();
    else if (state === 'wait') { winding = true; if (nibble && Math.abs(bite - since) < 2.4 && !early) { early = true; bite = since + rand(3, 6); nibble = 0; say(t('Too early. Wait until the float goes under.')); } }
  }
  function letGo() { if (!held) return; held = false; winding = false; if (state === 'load') cast(); }
  function cast() {
    const yaw = walk.me.yaw, edge = reach(yaw), way = [Math.cos(yaw), -Math.sin(yaw)]; let far = edge + 2 + 8 * power, spot = null;
    if (edge) for (; far > edge + 1.1; far -= 0.4) { const p = toLake(walk.me.x + way[0] * far, walk.me.z + way[1] * far); if (wet(...p)) { spot = p; break; } }
    if (!spot) { go('idle'); say(t('Turn towards the open water to cast.')); return; }
    to.set(spot[0], 0, spot[1]); go('swing'); sound.swish();
  }
  const strength = (x) => clamp(0.45 + x.cm / 105, 0.6, 1.5) * (x.kind.thing ? 0.5 : 1);
  function strike() {
    fish = pick(first); first = false; fish.s = strength(fish); go('fight'); tension = 0.45; limp = 0; run = { on: false, t: rand(0.8, 1.5), a: rand(-1, 1) }; leap = 0; kick = calm() ? 0 : 0.05; splash(f.x, f.z, 0.45); buzz(60);
    once('fight', touch ? t('Hold the button to reel in. Let go when the ring turns red.') : t('Hold the space bar or the button to reel in. Let go when the ring turns red.'));
  }
  function lose(text) { go('idle'); fish?.body?.dispose(); model.clear(); fish = null; leap = 0; held = false; f.under = 0; say(text, 3200); shadow.visible = false; }
  function land() {
    go('land'); fish.body?.dispose(); fish.body = build(fish.kind); model.clear(); model.add(fish.body.group); from.set(f.x, 0.05, f.z); group.localToWorld(from); splash(f.x, f.z, 0.9); held = false; shadow.visible = false; buzz([40, 60, 90]); el.querySelector('.drive-keys').classList.add('gone');
  }
  function show() {
    go('show'); count += 1; const k = fish.kind, record = !k.thing && fish.cm > (best?.cm ?? 0); if (record) { best = { name: k.name, cm: fish.cm }; try { localStorage.setItem(KEEP, JSON.stringify(best)); } catch { /* private mode */ } } tally();
    if (k.id === 'duck') sound.quack(); else { sound.tune(k.rare || record); if (!k.thing) sound.flap(); }
    cardEl = document.createElement('div'); cardEl.className = 'fish-card glass-heavy'; cardEl.setAttribute('role', 'dialog'); cardEl.setAttribute('aria-label', t(k.name));
    const kg = fish.kg >= 1 ? `${num(fish.kg, 1)} kg` : `${num(Math.round(fish.kg * 100) * 10, 0)} g`;
    cardEl.innerHTML = `${record && count > 1 ? `<em>${t('New record')}</em>` : ''}<h2>${t(k.name)}</h2><p>${k.thing ? t(k.say) : `${fish.cm} cm · ${kg}${k.say ? `<br>${t(k.say)}` : ''}`}</p><button type="button" class="btn btn-primary">${t(k.thing ? 'Throw it back' : 'Let it go')}</button>`;
    cardEl.querySelector('button').addEventListener('click', free); hud.append(cardEl); if (!touch) cardEl.querySelector('button').focus({ preventScroll: true });
    if (k.rare || record) { camera.getWorldDirection(tmp); from.copy(camera.position).addScaledVector(tmp, 1.6); group.worldToLocal(from); spray(from.x, from.y, from.z, 60, 1.1, k.rare ? ['#ffd34a', '#fff1b0', '#ffae1a'] : ['#ff6a1f', '#ffffff', '#3fb6e8', '#ffd34a']); }
  }
  function free() {
    if (state !== 'show') return; cardEl.remove(); cardEl = null; go('free'); from.copy(model.position); const e = reach(walk.me.yaw) || 2, [x, z] = toLake(walk.me.x + Math.cos(walk.me.yaw) * (e + 1), walk.me.z - Math.sin(walk.me.yaw) * (e + 1)); to.set(x, 0, z); sound.swish(true);
  }
  const done = () => { fish?.body?.dispose(); fish = null; model.clear(); go('idle'); };

  /* ---------- Every frame, after the eye has been placed ---------- */
  const eyeWant = V(), Qa = new THREE.Quaternion(), Qb = new THREE.Quaternion(), E = new THREE.Euler(), a3 = V(), b3 = V(), hangs = V();
  function update(dt) {
    clock += dt; since += dt; const portrait = camera.aspect < 1; kick *= Math.exp(-dt * 5);
    let wantPitch = 0.60, wantBend = 0.05, out = true, slack = 0.25;
    group.updateMatrixWorld();
    if (state === 'idle') { out = false; face(ROD, t('Hold to cast')); meter(0); once('idle', touch ? t('Look at the water, hold the button and let go to cast.') : t('Look at the water, hold the space bar or the button and let go to cast. F: put the rod away')); }
    else if (state === 'load') { out = false; power = 0.5 - 0.5 * Math.cos(since * 2.5); wantPitch = 0.75 + 1.25 * power; wantBend = 0; face(ROD, t('Let go')); meter(power, 130 - 100 * power); if (!held) cast(); }
    else if (state === 'swing') { out = false; wantPitch = 0.15; if (since > 0.16) { go('fly'); hangs.copy(tip).applyMatrix4(camera.matrixWorld); group.worldToLocal(from.copy(hangs)); f.under = 0; } }
    else if (state === 'fly') {
      const far = Math.hypot(to.x - from.x, to.z - from.z), T = 0.42 + far * 0.055, k = Math.min(1, since / T); wantPitch = 0.28; f.x = from.x + (to.x - from.x) * k; f.z = from.z + (to.z - from.z) * k; f.y = from.y * (1 - k) + 4 * (0.25 + far * 0.055) * k * (1 - k); f.tilt = k * 7; slack = 0.5; face(REEL, t('Reel in')); meter(0); if ((clicks += dt * 26) > 1) { clicks = 0; sound.click(); }
      if (k >= 1) { f.tilt = 0; splash(f.x, f.z, 0.22); wait(); once('wait', t('Now wait. When the float goes under, strike at once.')); }
    } else if (state === 'wait') {
      /* a shadow comes near, circles, nibbles */
      const left = bite - since, d = Math.hypot(f.x - sh.x, f.z - sh.z), near = left < 3.2 || (nibble && since > nibble - 1.4 && since < nibble + 1.2), ang = Math.atan2(f.z - sh.z, f.x - sh.x), want = near ? (d > 0.75 ? ang : ang + 1.35) : ang + 1.9; let q = want - sh.a; q -= Math.round(q / 6.2832) * 6.2832; sh.a += q * Math.min(1, dt * 2.6); const v = near ? 1.15 : 0.6; sh.x += Math.cos(sh.a) * v * dt; sh.z += Math.sin(sh.a) * v * dt;
      swimming(near ? 0.62 : 0.34, 0.75, dt * (near ? 11 : 6));
      const nib = nibble && since > nibble && since < nibble + 0.9 ? Math.max(0, Math.sin((since - nibble) * 14)) : 0; if (nib > 0.9 && f.nib < 0.9) { ripple(f.x, f.z, 0.5, 0.8); sound.splash(0.03, place(f.x, f.z)); buzz(15); } f.nib = nib; f.under = nib * 0.4; f.y = heave(f.x, f.z) - f.under * 0.12; f.tilt = nib * 0.35 + 0.08 * Math.sin(clock * 1.7);
      face(REEL, t('Reel in')); meter(0); if (winding) { wind(dt, 1.7); if (home() < 0.9) { go('idle'); winding = held = false; shadow.visible = false; } bite += dt; wantBend = 0.12; slack = 0.05; }
      if (Math.floor(since * 0.55) !== Math.floor((since - dt) * 0.55)) ripple(f.x, f.z, 0.38, 0.35);
      if (left <= 0) { go('bite'); splash(f.x, f.z, 0.3); buzz([50, 40, 50]); kick = calm() ? 0 : 0.03; sound.ding(); }
    } else if (state === 'bite') {
      f.under = Math.min(1, since * 6) * (0.85 + 0.15 * Math.sin(clock * 20)); f.x += Math.cos(sh.a) * 0.5 * dt; f.z += Math.sin(sh.a) * 0.5 * dt; f.y = heave(f.x, f.z) - f.under * 0.3; sh.x = f.x; sh.z = f.z; swimming(0.7, 0.8, dt * 16); wantBend = 0.45 + 0.1 * Math.sin(clock * 18); wantPitch = 0.42; slack = 0.02;
      face(HOOK, t('Strike!')); meter(1 - since / 1.9, 20); if (since > 1.9) { say(t('It got away. The next one will come.')); held = false; f.under = 0; wait(); }
    } else if (state === 'fight') {
      const S = fish.s; run.t -= dt; if (run.t < 0) { run.on = !run.on; run.t = run.on ? rand(0.8, 1.5) * (0.7 + 0.4 * S) : rand(1.2, 2.3); run.a = rand(-1.2, 1.2); if (run.on && !fish.kind.thing && Math.random() < 0.55) leap = 0.0001; }
      const want = held ? (run.on ? 0.92 + 0.30 * S : 0.60) : run.on ? 0.50 : 0.05; tension += (want - tension) * (1 - Math.exp(-dt * (want > tension ? 0.95 : 2.6))); limp = held ? Math.max(0, limp - 2 * dt) : tension < 0.14 ? limp + dt : limp;
      const [bx, bz] = toBoat(f.x, f.z), out2 = Math.atan2(bz - walk.me.z, bx - walk.me.x), far = home();
      if (run.on) { const v = 1.25 * S, a = out2 + run.a, [x, z] = toLake(bx + Math.cos(a) * v * dt * (held ? 0.35 : 1), bz + Math.sin(a) * v * dt * (held ? 0.35 : 1)); if (wet(x, z) && far < 15) { f.x = x; f.z = z; } else run.a = -run.a; if (!held && (clicks += dt * 34) > 1) { clicks = 0; sound.click(true); } }
      { const w = Math.sin(clock * 2.3) * 0.5 * S * dt, [px, pz] = toBoat(f.x, f.z), [x, z] = toLake(px - Math.sin(out2) * w, pz + Math.cos(out2) * w); if (wet(x, z)) { f.x = x; f.z = z; } } if (held) wind(dt, (1.95 - 0.35 * S) * (run.on ? 0.25 : 1));
      if (leap) { leap += dt / 0.95; if (!fish.body) { fish.body = build(fish.kind); model.clear(); model.add(fish.body.group); } if (leap - dt / 0.95 < 0.001) splash(f.x, f.z, 0.6); if (leap >= 1) { leap = 0; splash(f.x, f.z, 0.75); } }
      f.under = 1; f.y = heave(f.x, f.z) - 0.25; sh.x = f.x; sh.z = f.z; { const [ax, az] = toLake(walk.me.x, walk.me.z); sh.a = run.on ? Math.atan2(f.z - az, f.x - ax) + run.a * 0.6 : Math.atan2(az - f.z, ax - f.x) + 0.6 * Math.sin(clock * 3); } swimming(0.75, clamp(fish.cm / 62, 0.6, 1.9), dt * (run.on ? 20 : 12));
      if (Math.random() < dt * (run.on ? 7 : 2.5)) { ripple(f.x + rand(-0.2, 0.2), f.z + rand(-0.2, 0.2), rand(0.5, 1.0), 0.8); if (run.on) spray(f.x, 0.03, f.z, 5, 0.8); }
      wantPitch = held ? 0.95 : 0.72; wantBend = clamp(0.15 + tension * 0.85 + 0.03 * Math.sin(clock * 24) * tension, 0, 1); slack = Math.max(0, 0.18 - tension * 0.4);
      face(REEL, run.on ? t('Give line!') : t('Reel in')); meter(tension, 130 - 130 * clamp((tension - 0.45) / 0.5, 0, 1)); act.classList.toggle('hot', tension > 0.82);
      if (tension > 1) { sound.snap(); buzz(140); lose(t('The line broke. That was a big one!')); } else if (limp > 3.2) lose(t('It slipped off the hook. Keep the line tight.')); else if ((far < 1.0 || Math.hypot(bx - walk.me.x, bz - walk.me.z) < 2) && !leap) land();
    } else if (state === 'land' || state === 'show' || state === 'free') {
      out = state === 'land'; act.hidden = true; const L = fish.cm / 100, seen = portrait ? 0.62 : 0.72, k = state === 'land' ? smooth(since / 0.95) : state === 'show' ? 1 : 1 - smooth(since / 0.7);
      camera.getWorldDirection(a3); eyeWant.copy(camera.position).addScaledVector(a3, 0.95); b3.set(0, 1, 0).applyQuaternion(camera.quaternion); eyeWant.addScaledVector(b3, portrait ? 0.08 : 0.07);
      const size = state === 'free' ? fish.show * (0.4 + 0.6 * k) : 0; if (state !== 'free') fish.show = (fish.kind.thing ? 0.42 : clamp(0.36 + L * 0.35, 0.42, 0.78)) * seen * (portrait ? Math.min(1.15, camera.aspect * 2.3) : 1);
      if (state === 'free') { group.localToWorld(b3.copy(to)); model.position.lerpVectors(b3, from, k); model.position.y += 0.9 * (1 - k) * k * 4 * 0.35; } else { model.position.lerpVectors(from, eyeWant, k); model.position.y += 0.5 * 4 * k * (1 - k); }
      model.scale.setScalar(state === 'free' ? size : fish.show * (0.75 + 0.25 * k)); Qa.setFromEuler(E.set(0.1 * Math.sin(clock * 1.3), 0.35 * Math.sin(clock * 0.8) - (fish.kind.thing ? 0.55 : 0), 0.05 * Math.sin(clock * 1.9) + (fish.kind.thing ? 0.06 : 0.12))); Qb.setFromEuler(E.set(0, 0, state === 'free' ? -2.2 * (1 - k) : 1.3 * (1 - k))); model.quaternion.copy(camera.quaternion).multiply(Qa).multiply(Qb);
      fish.body.wag(clock * (state === 'show' ? 9 + 5 * Math.sin(clock * 0.7) : 24), state === 'show' ? 0.35 + 0.55 * Math.max(0, Math.sin(clock * 1.1)) ** 4 : 1.1);
      if (state !== 'free' && Math.random() < dt * (since < 2.5 ? 26 : 5)) { group.worldToLocal(b3.copy(model.position)); const kk = nextBit; spray(b3.x + rand(-0.12, 0.12), b3.y - 0.05, b3.z + rand(-0.12, 0.12), 1, 0.05); bits[kk % DROPS].r = 0.0035; bits[kk % DROPS].v.y = 0; }
      if (state === 'land') { group.worldToLocal(b3.copy(model.position)); f.x = b3.x; f.y = b3.y; f.z = b3.z; wantPitch = 1.1; wantBend = 0.5; slack = 0; if (since > 0.95) show(); }
      if (state === 'free' && since > 0.7) { splash(to.x, to.z, 0.7); done(); }
    }
    if (state !== 'land' && state !== 'show' && state !== 'free') { act.hidden = false; if (state !== 'fight') act.classList.remove('hot'); }

    /* fish in the air during the fight */
    model.visible = state === 'land' || state === 'show' || state === 'free' || leap > 0;
    if (leap > 0 && state === 'fight') { const L = clamp(fish.cm / 100, 0.35, 1.3) * 1.25, y = 4 * (0.45 + 0.3 * fish.s) * leap * (1 - leap); model.position.set(f.x, y, f.z); group.localToWorld(model.position); model.scale.setScalar(L); const [ax, az] = toLake(walk.me.x, walk.me.z); model.rotation.set(0.7 * Math.sin(leap * 9), -Math.atan2(f.z - az, f.x - ax) + boat.psi + 1.2, 1.1 * (1 - 2 * leap)); fish.body.wag(clock * 30, 1.2); if (Math.random() < dt * 40) spray(f.x, y, f.z, 2, 0.35); }

    /* rod and line */
    pitch += (wantPitch - pitch) * (1 - Math.exp(-dt * (state === 'swing' ? 22 : 7))); bend += (wantBend - bend) * (1 - Math.exp(-dt * 9)); hand.visible = state !== 'show' || camera.aspect > 1;
    if (state === 'show') { out = false; }
    const rise = winding || (held && state === 'fight'); if (rise) { turns += dt * 9; if ((clicks += dt * 13) > 1) { clicks = 0; sound.click(); } } crank.rotation.x = -turns;
    hand.matrix.copy(camera.matrixWorld); hand.matrixWorldNeedsUpdate = true;
    float.visible = out && state !== 'land' && state !== 'fight'; const size = Math.max(1, camera.position.distanceTo(group.localToWorld(a3.set(f.x, f.y, f.z))) / 5); float.scale.setScalar(size); float.position.set(f.x, f.y - f.under * 0.17 * size, f.z); float.rotation.set(0.3 * f.tilt, 0, f.tilt);
    if (leap > 0 && state === 'fight') a3.copy(model.position); else group.localToWorld(a3.set(f.x, out && (state === 'fight') ? -0.05 : f.y + 0.03, f.z)); pull.copy(a3).applyMatrix4(camera.matrixWorldInverse).sub(tip); if (out) pull.normalize(); else pull.set(0, -1, 0); shape(pitch, bend, pull);
    b3.copy(tip).applyMatrix4(camera.matrixWorld); if (!out) a3.copy(b3).y -= state === 'show' ? 0.2 : 0.42; const P = lineGeo.attributes.position, sag = out ? slack * Math.min(1.5, a3.distanceTo(b3) * 0.16) * 2 : 0; for (let i = 0; i <= LN; i++) { const k = i / LN; P.setXYZ(i, b3.x + (a3.x - b3.x) * k, b3.y + (a3.y - b3.y) * k - sag * 4 * k * (1 - k) * (0.5 + k * 0.5), b3.z + (a3.z - b3.z) * k); if (out && P.getY(i) < lake.level() && state !== 'land') P.setY(i, lake.level() + 0.005); } P.needsUpdate = true; line.visible = hand.visible;
    if (!out && state !== 'show' && state !== 'free') { float.visible = true; group.worldToLocal(a3); float.position.copy(a3); float.scale.setScalar(0.55); float.rotation.set(0.12 * Math.sin(clock * 2.1), 0, 0.12 * Math.sin(clock * 1.7)); }

    /* rings, drops, the call to strike */
    for (const w of waves) if (w.m.visible) { w.life += dt / w.span; if (w.life >= 1) w.m.visible = false; else { w.m.material.uniforms.age.value = Math.sqrt(w.life) * 0.92; w.m.position.y = heave(w.m.position.x, w.m.position.z) + 0.035; } }
    for (let i = 0; i < DROPS; i++) { const b = bits[i]; if (b.life > 0) { b.life -= dt; b.v.y -= (b.dry ? 2.2 : 9.8) * dt; if (b.dry) b.v.multiplyScalar(Math.exp(-dt * 1.6)); b.p.addScaledVector(b.v, dt); if (b.p.y < 0 && b.life > 0) b.life = 0; } const r = b.life > 0 ? b.r * Math.min(1, b.life * 3) : 0; D.makeScale(r, r * (b.dry ? 1 : 1.35), r).setPosition(b.p); drops.setMatrixAt(i, D); } drops.instanceMatrix.needsUpdate = true;
    if (state === 'bite') { group.localToWorld(a3.set(f.x, 0.45, f.z)).project(camera); const back = a3.z > 1, x = clamp(back ? -a3.x * 9 : a3.x, -0.86, 0.86), y = clamp(back ? -0.2 : a3.y, -0.6, 0.72); bang.style.left = `${(x + 1) * 50}%`; bang.style.top = `${(1 - y) * 50}%`; } bang.classList.toggle('on', state === 'bite');
  }
  const home = () => { const [x, z] = toBoat(f.x, f.z), ox = Math.max(HX0 - x, x - HX1, 0), oz = Math.max(Math.abs(z) - HALF, 0); return Math.hypot(ox, oz); };
  function wind(dt, v) { const [x, z] = toLake(walk.me.x, walk.me.z), d = Math.hypot(x - f.x, z - f.z) || 1; f.x += (x - f.x) / d * v * dt; f.z += (z - f.z) / d * v * dt; }
  function swimming(dark, size, step) { const u = shadow.material.uniforms; shadow.visible = true; shadow.position.set(sh.x, heave(sh.x, sh.z) + 0.03, sh.z); shadow.rotation.y = -sh.a; shadow.scale.set(size * 1.35, 1, size * 1.35); u.dark.value += (dark - u.dark.value) * 0.06; u.swim.value += step; }

  const down = (e) => { e.preventDefault(); act.setPointerCapture?.(e.pointerId); press(); }, off = () => letGo(); act.addEventListener('pointerdown', down); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) act.addEventListener(n, off); const menu = (e) => e.preventDefault(); act.addEventListener('contextmenu', menu);
  return {
    update, press, letGo, get kick() { return kick; }, get state() { return state; }, get busy() { return state === 'show'; },
    /* a tap on the water strikes too */
    tap() { if (state === 'bite') { press(); held = false; } },
    look: () => ({ state, since, bite, tension, run: run?.on, far: home(), fish: fish && { id: fish.kind.id, cm: fish.cm, kg: fish.kg }, f: { ...f }, power }),
    free, /* for the checks: this catch, now jumping */
    force(id, jump) { if (state !== 'fight') return; fish.kind = KINDS.find((k) => k.id === id); fish.cm = fish.kind.cm[1]; fish.kg = fish.kind.thing ? 0 : fish.kind.k * fish.cm ** 3 / 1e5; fish.body?.dispose(); fish.body = null; fish.s = strength(fish); leap = jump ? 0.0001 : 0; },
    end() { if (closed) return; closed = true; camera.layers.disable(6); fish?.body?.dispose(); for (const x of [hand, line, float, shadow, drops, model, ...waves.map((w) => w.m)]) x.removeFromParent(); drops.dispose(); own.forEach((x) => x.dispose()); hud.remove(); el.classList.remove('fishing'); onEnd?.(); },
  };
}
