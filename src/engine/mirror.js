/* =========================================================================
   Glossy surfaces that reflect the room (glossy stretch ceilings).
   Roughness alone shows little indoors: the environment map is a studio, not the
   room. A material option with `mirror: <0..1>` gets a snapshot of the room taken
   from under that surface (a cube camera, refreshed whenever the choices change)
   as its reflection; the number is how strongly the room shows in it.
   ========================================================================= */
import * as THREE from 'three';

export function createMirrors(root, stage) {
  const made = new Map();   // material name → { rt, cam, mats, pos }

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
    const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cam = new THREE.CubeCamera(0.05, 60, rt);
    // eye height in the middle of the room, in the boat's frame
    const c = box.getCenter(new THREE.Vector3()); c.y = box.max.y - 1.0;
    root.worldToLocal(c); cam.position.copy(c); root.add(cam);
    return { rt, cam, mats: [...mats], meshes };
  }

  function capture(e) {
    const r = stage.renderer, scene = stage.scene;
    const restore = stage.hideHelpers?.() ?? (() => {});
    e.mats.forEach((m) => { m.userData.mirrorEnv = m.envMap; m.envMap = null; });
    const vis = e.meshes.map((o) => o.visible); e.meshes.forEach((o) => (o.visible = false));   // not itself
    try { e.cam.update(r, scene); } finally {
      e.meshes.forEach((o, i) => (o.visible = vis[i]));
      e.mats.forEach((m) => { m.envMap = e.rt.texture; });
      restore();
    }
  }

  /* strength 0 / null = off */
  function set(materialName, strength) {
    let e = made.get(materialName);
    if (!strength) {
      if (e) e.mats.forEach((m) => { m.envMap = null; m.envMapIntensity = 1; m.needsUpdate = true; });
      return;
    }
    if (!e) { e = build(materialName); if (!e) return; made.set(materialName, e); }
    e.mats.forEach((m) => { m.envMapIntensity = strength; m.needsUpdate = true; });
    // after this frame's visibility and colours are in place
    requestAnimationFrame(() => { capture(e); stage.invalidate(5); });
  }
  return { set };
}
