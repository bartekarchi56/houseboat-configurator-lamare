/* =========================================================================
   Glossy surfaces that reflect the room (glossy stretch ceilings).
   Roughness alone shows little indoors: the environment map is a studio, not the
   room. A material option with `mirror: <0..1>` gets a snapshot of the room taken
   from under that surface (a cube camera, refreshed whenever the choices change)
   as its reflection; the number is how strongly the room shows in it.
   With `model.mirrorRoom(cfg)` = { min, max } (the room in viewer metres) the rich look also corrects the
   snapshot for where the visitor stands, so the light lines and windows meet their own reflection.
   Near the boat a ceiling does better still: it is flat, so the room is drawn a second time from the mirrored
   eye, before each frame that moves (plane), and look.js puts that picture on it. Sharp, and right from every place.
   ========================================================================= */
import * as THREE from 'three';

const cubeAt = new THREE.Vector3();
const NEAR = 6;                                // metres from the ceiling: further away the snapshot does
const V = () => new THREE.Vector3(), BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

/* The largest level surface of these meshes that looks down, in the space of the boat: { y, box } or null */
function levelOf(root, meshes) {
  const inv = root.matrixWorld.clone().invert(), M = new THREE.Matrix4(), [a, b, c, n] = [V(), V(), V(), V()], at = new Map();
  for (const o of meshes) {
    M.multiplyMatrices(inv, o.matrixWorld); const p = o.geometry.attributes.position, ix = o.geometry.index, count = ix ? ix.count : p.count;
    for (let i = 0; i + 2 < count; i += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(M));
      n.crossVectors(b.clone().sub(a), c.clone().sub(a)); const area = n.length() / 2;
      if (area < 1e-6 || Math.abs(n.y) / (2 * area) < 0.999) continue;
      const y = Math.round(a.y * 200) / 200, e = at.get(y) ?? { y: a.y, area: 0, box: new THREE.Box3() };
      if (n.y < 0) e.area += area; e.box.expandByPoint(a).expandByPoint(b).expandByPoint(c); at.set(y, e);
    }
  }
  return [...at.values()].sort((p, q) => q.area - p.area).find((e) => e.area > 1) ?? null;
}

export function createMirrors(root, stage, room = () => null) {
  const made = new Map();   // material name → { rt, cam, mats, pos }
  let timer = 0;
  /* pictures arrive after the choice, and evening changes the light: take the snapshots again */
  const refresh = () => { clearTimeout(timer); timer = setTimeout(() => { for (const e of made.values()) if (e.on) capture(e); stage.invalidate(5); }, 160); };
  const unlisten = stage.onLight?.(refresh);
  const unhook = stage.beforeDraw?.((f) => { for (const e of made.values()) if (e.on && e.plane) mirrored(e, f); });

  function build(materialName) {
    root.updateMatrixWorld(true);
    const mats = new Set(), meshes = [];
    const box = new THREE.Box3(), tmp = new THREE.Box3();
    root.traverse((o) => {
      if (!o.isMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      const hit = list.filter((m) => m?.name === materialName);
      if (!hit.length) return;
      hit.forEach((m) => mats.add(m)); meshes.push(o);
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.union(tmp.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
    });
    if (!mats.size) return null;
    const rt = new THREE.WebGLCubeRenderTarget(stage.highQuality ? 512 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cam = new THREE.CubeCamera(0.05, 60, rt);
    // eye height in the middle of the room; not a child of the boat, which is turned: the snapshot has to face as the world does
    cam.position.copy(box.getCenter(new THREE.Vector3())).y = box.max.y - 1.0;
    return { rt, cam, mats: [...mats], meshes, on: false, shine: 0, panes: [], plane: levelOf(root, meshes) };
  }

  /* ---------- The room from the mirrored eye ---------- */
  const eye = new THREE.PerspectiveCamera(), at = V(), n = V(), look = V(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4();
  const box = new THREE.Box3(), seen = new THREE.Frustum(), pv = new THREE.Matrix4();
  function mirrored(e, { w, h, changed }) {
    const u = e.plane.u; if (!u) return;
    if (!changed && !e.stale) return;
    const r = stage.renderer, cam = stage.camera; cam.updateMatrixWorld(); root.updateWorldMatrix(true, false);
    n.set(0, -1, 0).transformDirection(root.matrixWorld); at.set(0, e.plane.y, 0).applyMatrix4(root.matrixWorld); plane.setFromNormalAndCoplanarPoint(n, at);
    box.copy(e.plane.box).applyMatrix4(root.matrixWorld);
    u.lookPlOn.value = plane.distanceToPoint(cam.position) > 0.01 && box.distanceToPoint(cam.position) < NEAR ? 1 : 0;
    seen.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    if (!u.lookPlOn.value || !seen.intersectsBox(box)) return;
    e.stale = false;
    const k = stage.highQuality ? 1 : 0.8, W = Math.max(4, Math.round(w * k)), H = Math.max(4, Math.round(h * k));
    e.flat ??= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    e.flat.setSize(W, H);
    // the eye, what it looks at and its up, mirrored; the picture comes out left to right, so the shift of the view too
    const flip = (v) => v.addScaledVector(n, -2 * plane.distanceToPoint(v));
    look.set(0, 0, -1).transformDirection(cam.matrixWorld).add(cam.position); eye.up.set(0, 1, 0).transformDirection(cam.matrixWorld).reflect(n);
    flip(eye.position.copy(cam.position)); eye.lookAt(flip(look)); eye.updateMatrixWorld(); eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    eye.projectionMatrix.copy(cam.projectionMatrix); const p = eye.projectionMatrix.elements; p[8] = -p[8];
    u.lookPlMat.value.copy(BIAS).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse); u.lookPlEq.value.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    // nothing above the ceiling: the near plane is laid on it
    plane.applyMatrix4(eye.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    clip.multiplyScalar(2 / clip.dot(q)); p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1; p[14] = clip.w; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    const keep = r.getRenderTarget(), sun = r.shadowMap.needsUpdate, vis = e.meshes.map((o) => o.visible), panes = e.panes.filter((m) => m.visible);
    r.shadowMap.needsUpdate = false; e.meshes.forEach((o) => (o.visible = false)); panes.forEach((m) => (m.visible = false));
    try { r.setRenderTarget(e.flat); r.clear(); r.render(stage.scene, eye); } finally {
      r.setRenderTarget(keep); r.shadowMap.needsUpdate = sun; e.meshes.forEach((o, i) => (o.visible = vis[i])); panes.forEach((m) => (m.visible = true));
    }
    u.lookPlTex.value = e.flat.texture;
  }

  function capture(e) {
    const r = stage.renderer, scene = stage.scene;
    const box = room(), { sky, water } = stage.lake ?? {}, lakeOn = sky?.visible;
    const restore = stage.hideHelpers?.() ?? (() => {});
    if (lakeOn) sky.visible = water.visible = true;                       // the windows show the lake in the reflection too
    if (box) { cubeAt.set((box.min[0] + box.max[0]) / 2, box.max[1] - 1.05, (box.min[2] + box.max[2]) / 2); e.cam.position.copy(cubeAt); }
    // read by look.js: the room's walls and the place of the snapshot
    if (box) e.mats.forEach((m) => {
      if (!m.userData.lookRoom) m.needsUpdate = true;
      const u = (m.userData.lookRoom ??= { lookBoxMin: { value: new THREE.Vector3() }, lookBoxMax: { value: new THREE.Vector3() }, lookBoxAt: { value: new THREE.Vector3() }, lookShine: { value: 0 } });
      u.lookBoxMin.value.set(...box.min); u.lookBoxMax.value.set(...box.max); u.lookBoxAt.value.copy(cubeAt); u.lookShine.value = e.shine;
    });
    if (e.plane) {
      e.plane.u ??= { lookPlTex: { value: null }, lookPlMat: { value: new THREE.Matrix4() }, lookPlEq: { value: new THREE.Vector4() }, lookPlOn: { value: 0 }, lookShine: { value: 0 } };
      e.plane.u.lookShine.value = e.shine;
      e.mats.forEach((m) => { if (m.userData.lookPlane !== e.plane.u) { m.userData.lookPlane = e.plane.u; m.needsUpdate = true; } });
    }
    e.mats.forEach((m) => { m.userData.mirrorEnv = m.envMap; m.envMap = null; });
    const vis = e.meshes.map((o) => o.visible); e.meshes.forEach((o) => (o.visible = false));   // not itself
    // clear glass is left out: its extra pass makes three.js (0.160) draw all six sides of the cube into the first one
    const panes = new Set(); scene.traverseVisible((o) => { for (const m of [].concat(o.material ?? [])) if (m.transmission > 0 && m.visible) panes.add(m); });
    e.panes = [...panes]; e.stale = true;
    panes.forEach((m) => (m.visible = false));
    try { e.cam.update(r, scene); } finally {
      panes.forEach((m) => (m.visible = true));
      e.meshes.forEach((o, i) => (o.visible = vis[i]));
      e.mats.forEach((m) => { m.envMap = e.rt.texture; });
      restore();
    }
  }

  /* strength 0 / null = off */
  function set(materialName, strength, shine = 0) {
    let e = made.get(materialName);
    if (!strength) {
      if (e) e.on = false;
      if (e) e.mats.forEach((m) => { delete m.userData.lookRoom; delete m.userData.lookPlane; m.envMap = null; m.envMapIntensity = 1; m.needsUpdate = true; });
      return;
    }
    if (!e) { e = build(materialName); if (!e) return; made.set(materialName, e); }
    e.on = true; e.shine = shine;
    // the file of Modern 15 gives its ceiling 0, a surface that mirrors nothing; 0.76 is what the other boats have
    e.mats.forEach((m) => { m.envMapIntensity = strength; if (m.specularIntensity === 0) m.specularIntensity = 0.76; m.needsUpdate = true; });
    // after this frame's visibility and colours are in place
    requestAnimationFrame(async () => { await stage.whenWarm?.(); if (!e.on) return; capture(e); stage.invalidate(5); });
  }
  function dispose() { clearTimeout(timer); unlisten?.(); unhook?.(); for (const e of made.values()) { e.on = false; e.rt.dispose(); e.flat?.dispose(); } made.clear(); }
  return { set, refresh, dispose };
}
