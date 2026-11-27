/* Remove faces that sit exactly on top of another surface (z-fighting).
   CAD exports often leave e.g. a beam end-cap flush with a cladding face; both
   are drawn in the same spot and flicker as a speckled patch.

   rules: [{ remove: 'MAT_Hull_Paint', under: 'MAT_Frame' }]
   → every triangle of a `remove` material that lies inside a coplanar triangle
     of an `under` material is deleted (geometry is edited once, on load). */
import * as THREE from 'three';
import { normName } from './applier.js';

const TOL = 0.003;   // metres: plane distance / edge tolerance

function meshesWith(root, name) {
  const want = normName(name), out = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = [].concat(o.material);
    if (mats.length === 1 && normName(mats[0].name) === want) out.push(o);
  });
  return out;
}

function worldTris(mesh) {
  const g = mesh.geometry, p = g.attributes.position, idx = g.index;
  const n = idx ? idx.count : p.count, tris = [];
  for (let i = 0; i < n; i += 3) {
    const t = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, idx ? idx.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld));
    tris.push(t);
  }
  return tris;
}

function inside(pt, t) {
  const tri = new THREE.Triangle(t[0], t[1], t[2]);
  const n = tri.getNormal(new THREE.Vector3());
  if (Math.abs(n.dot(pt) - n.dot(t[0])) > TOL) return false;
  const b = tri.getBarycoord(pt, new THREE.Vector3());
  return b && b.x >= -0.02 && b.y >= -0.02 && b.z >= -0.02;
}

export function removeHiddenFaces(root, rules = []) {
  if (!rules.length) return 0;
  root.updateMatrixWorld(true);
  let removed = 0;
  for (const { remove, under } of rules) {
    const covers = meshesWith(root, under).flatMap(worldTris)
      .map((t) => ({ t, box: new THREE.Box3().setFromPoints(t).expandByScalar(TOL) }));
    for (const mesh of meshesWith(root, remove)) {
      const g = mesh.geometry, tris = worldTris(mesh), keep = [];
      const idx = g.index;
      tris.forEach((t, i) => {
        // covered when its centre and all three corners lie on an `under` face
        const c = new THREE.Vector3().add(t[0]).add(t[1]).add(t[2]).divideScalar(3);
        const pts = [c, ...t.map((v) => v.clone().lerp(c, 0.05))];
        const hit = pts.every((pt) => covers.some(({ t: u, box }) => box.containsPoint(pt) && inside(pt, u)));
        if (hit) { removed++; return; }
        for (let k = 0; k < 3; k++) keep.push(idx ? idx.getX(i * 3 + k) : i * 3 + k);
      });
      if (keep.length !== tris.length * 3) g.setIndex(keep);
    }
  }
  return removed;
}
