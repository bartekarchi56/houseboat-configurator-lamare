/* =========================================================================
   Exterior views that always show the whole boat: keeps the viewing direction of a
   camera preset and moves the camera (sideways, up or down, back or a little closer)
   until the boat fills the free part of the screen. Works for every boat, every
   screen shape and every position of the bottom sheet.
   ========================================================================= */
import * as THREE from 'three';

/* Corner points that wrap the visible boat closely: the boat is cut into slices along its
   length and height, each cell gives the corners of what is really in it. */
const SLICES = 24, LAYERS = 8;
export function hullPoints(root) {
  const cells = new Map(), v = new THREE.Vector3(), box = new THREE.Box3();
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes.position || o.userData.rasterOnly) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.union(new THREE.Box3().copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); meshes.push(o);
  });
  if (box.isEmpty()) return [];
  const kx = SLICES / (box.max.x - box.min.x || 1), ky = LAYERS / (box.max.y - box.min.y || 1);
  for (const o of meshes) {
    const p = o.geometry.attributes.position;
    // indexed meshes: only corners a triangle uses (cut models keep unused ones)
    const ix = o.geometry.index, n = ix ? ix.count : p.count, seen = ix ? new Uint8Array(p.count) : null;
    for (let i = 0; i < n; i++) {
      const k = ix ? ix.getX(i) : i; if (seen) { if (seen[k]) continue; seen[k] = 1; }
      v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld);
      const id = Math.min(SLICES - 1, Math.floor((v.x - box.min.x) * kx)) * LAYERS + Math.min(LAYERS - 1, Math.floor((v.y - box.min.y) * ky));
      let c = cells.get(id); if (!c) cells.set(id, c = new THREE.Box3());
      c.expandByPoint(v);
    }
  }
  const pts = [];
  for (const { min, max } of cells.values()) for (let i = 0; i < 8; i++) pts.push(new THREE.Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z));
  return pts;
}

/* pose: { pos, target } as THREE.Vector3. area: the free part of the picture as slopes from the
   middle of the lens (x to the right, y up): { x0, x1, y0, y1 }. closer: how near the camera
   may come, as a share of the preset's distance. Returns a new { pos, target }. */
export function fitPose(points, { pos, target }, area, { closer = 0.85 } = {}) {
  const f = target.clone().sub(pos); const dist = f.length(); f.normalize();
  const r = f.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), u = r.clone().cross(f);
  // A point (r, u, f) is right of the left edge when  pr - x0·pf >= cr - x0·cf , and so on: with the
  // lens and direction fixed every edge is one straight limit for the camera (cr, cu, cf).
  let left = Infinity, right = -Infinity, low = Infinity, high = -Infinity;
  for (const p of points) {
    const a = p.dot(r), b = p.dot(u), c = p.dot(f);
    left = Math.min(left, a - area.x0 * c); right = Math.max(right, a - area.x1 * c);
    low = Math.min(low, b - area.y0 * c); high = Math.max(high, b - area.y1 * c);
  }
  const cf = Math.min(pos.dot(f) + dist * (1 - closer), (left - right) / (area.x1 - area.x0), (low - high) / (area.y1 - area.y0));
  const cr = (left + area.x0 * cf + right + area.x1 * cf) / 2, cu = (low + area.y0 * cf + high + area.y1 * cf) / 2;
  const at = new THREE.Vector3().addScaledVector(r, cr).addScaledVector(u, cu).addScaledVector(f, cf);
  // turn around the same depth as before
  return { pos: at, target: at.clone().addScaledVector(f, Math.max(1, target.dot(f) - cf)) };
}
