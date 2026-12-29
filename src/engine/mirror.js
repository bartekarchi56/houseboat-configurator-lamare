/* =========================================================================
   Glossy surfaces that reflect the room (glossy stretch ceilings).
   Roughness alone shows little indoors: the environment map is a studio, not the
   room. A material option with `mirror: <0..1>` gets a snapshot of the room taken
   from under that surface (a cube camera, refreshed whenever the choices change)
   as its reflection; the number is how strongly the room shows in it.
   With `model.mirrorRoom(cfg)` = { min, max } (the room in viewer metres) the rich look also corrects the
   snapshot for where the visitor stands, so the light lines and windows meet their own reflection.
   ========================================================================= */
import * as THREE from 'three';

const cubeAt = new THREE.Vector3();

export function createMirrors(root, stage, room = () => null) {
  const made = new Map();   // material name → { rt, cam, mats, pos }
  let timer = 0;
  /* pictures arrive after the choice, and evening changes the light: take the snapshots again */
  const refresh = () => { clearTimeout(timer); timer = setTimeout(() => { for (const e of made.values()) if (e.on) capture(e); stage.invalidate(5); }, 160); };
  const unlisten = stage.onLight?.(refresh);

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
    return { rt, cam, mats: [...mats], meshes, on: false, shine: 0 };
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
    e.mats.forEach((m) => { m.userData.mirrorEnv = m.envMap; m.envMap = null; });
    const vis = e.meshes.map((o) => o.visible); e.meshes.forEach((o) => (o.visible = false));   // not itself
    // clear glass is left out: its extra pass makes three.js (0.160) draw all six sides of the cube into the first one
    const panes = new Set(); scene.traverseVisible((o) => { for (const m of [].concat(o.material ?? [])) if ((m.transmission > 0 || m.userData.pane) && m.visible) panes.add(m); });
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
      if (e) e.mats.forEach((m) => { delete m.userData.lookRoom; m.envMap = null; m.envMapIntensity = 1; m.needsUpdate = true; });
      return;
    }
    if (!e) { e = build(materialName); if (!e) return; made.set(materialName, e); }
    e.on = true; e.shine = shine;
    e.mats.forEach((m) => { m.envMapIntensity = strength; m.needsUpdate = true; });
    // after this frame's visibility and colours are in place
    requestAnimationFrame(async () => { await stage.whenWarm?.(); if (!e.on) return; capture(e); stage.invalidate(5); });
  }
  function dispose() { clearTimeout(timer); unlisten?.(); for (const e of made.values()) { e.on = false; e.rt.dispose(); } made.clear(); }
  return { set, refresh, dispose };
}
