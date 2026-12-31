/* =========================================================================
   Ceilings come from the CAD in many triangles whose corners do not always meet: along those edges single
   pixels stayed open and the dark roof showed as dotted lines. Every edge of a ceiling sheet gets a narrow
   strip of the same material a hair below the sheet; and the sheets of the floor plans hang 1.5 mm lower than
   the CAD roof, whose cut edges ended at exactly their height. Ceilings and the inner plaster also go without the
   depth offset the other surfaces have (stage.js): seen at a low angle it put them centimetres back, behind the
   edges of roof and walls that touch them from the other side, and those showed as black lines. The same goes for
   the roof covering (the walls end 1 cm under it and drew the floor plan on the roof); the floor of the roof
   terrace lies on that covering and wins where the two are at one height.
   ========================================================================= */
import * as THREE from 'three';

const HALF = 0.006, BELOW = 0.0003, LOWER = 0.0015;

export function sealCeilings(root) {
  root.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => { if (m.name === 'MAT_Ceiling' || m.name === 'MAT_Roof_Cover' || /Beż matowy/.test(m.name)) m.polygonOffset = false; else if (m.name === 'MAT_Roof_Terrace') { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; } }); });
  const moving = root.parent; root.parent = null; root.updateMatrixWorld(true);
  const list = []; root.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && o.material.name === 'MAT_Ceiling' && !o.userData.sealed && o.geometry.index) list.push(o); });
  const v = [0, 1, 2].map(() => new THREE.Vector3()), e = new THREE.Vector3(), f = new THREE.Vector3(), n = new THREE.Vector3(), back = new THREE.Matrix4();
  for (const o of list) {
    o.userData.sealed = true;
    const g = o.geometry, p = g.attributes.position, ix = g.index, names = Object.keys(g.attributes).filter((k) => k !== 'position'), out = Object.fromEntries(names.map((k) => [k, []])), pos = [], seen = new Set();
    back.copy(o.matrixWorld).invert();
    for (let i = 0; i < ix.count; i += 3) {
      const c = [0, 1, 2].map((k) => ix.getX(i + k)); c.forEach((q, k) => v[k].fromBufferAttribute(p, q).applyMatrix4(o.matrixWorld));
      n.crossVectors(e.subVectors(v[1], v[0]), f.subVectors(v[2], v[0])); const len = n.length(); if (len < 1e-9 || n.y / len > -0.999) continue;   // only what looks down
      for (let k = 0; k < 3; k++) {
        const a = v[k], b = v[(k + 1) % 3], id = [a, b].map((q) => q.toArray().map((x) => Math.round(x * 1e4)).join()).sort().join('|');
        if (seen.has(id)) continue; seen.add(id);
        const d = e.subVectors(b, a).setY(0), l = d.length(); if (l < 1e-4) continue; d.multiplyScalar(HALF / l);
        const corner = (q, s, t) => { const w = f.set(q.x + d.x * t + d.z * s, q.y - BELOW, q.z + d.z * t - d.x * s).applyMatrix4(back); return [w.x, w.y, w.z]; };
        const quad = [[a, 1, -1, c[k]], [a, -1, -1, c[k]], [b, -1, 1, c[(k + 1) % 3]], [b, 1, 1, c[(k + 1) % 3]]];
        for (const j of [0, 1, 2, 0, 2, 3]) {
          const [q, s, t, src] = quad[j]; pos.push(...corner(q, s, t));
          for (const m of names) { const at = g.attributes[m]; for (let x = 0; x < at.itemSize; x++) out[m].push(at.getComponent(src, x)); }
        }
      }
    }
    if (!pos.length) continue;
    const strip = new THREE.BufferGeometry(); strip.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    for (const m of names) strip.setAttribute(m, new THREE.Float32BufferAttribute(out[m], g.attributes[m].itemSize));
    strip.setIndex([...Array(pos.length / 3).keys()]);
    // wound to look down, whichever way the node is turned
    const t = [0, 1, 2].map((k) => new THREE.Vector3(...pos.slice(k * 3, k * 3 + 3)).applyMatrix4(o.matrixWorld));
    if (n.crossVectors(e.subVectors(t[1], t[0]), f.subVectors(t[2], t[0])).y > 0) for (let i = 0; i < strip.index.count; i += 3) { const a = strip.index.getX(i); strip.index.setX(i, strip.index.getX(i + 1)); strip.index.setX(i + 1, a); }
    const m = new THREE.Mesh(strip, o.material); m.name = `${o.name}_seams`; m.receiveShadow = o.receiveShadow; m.userData.sealed = true; o.add(m);
    if (/^INT_/.test(o.name) || /^INT_/.test(o.parent?.name ?? '')) {
      o.matrixAutoUpdate && o.updateMatrix();
      o.applyMatrix4(back.copy(o.parent.matrixWorld).invert().multiply(new THREE.Matrix4().makeTranslation(0, -LOWER, 0)).multiply(o.parent.matrixWorld));
    }
  }
  root.parent = moving; root.updateMatrixWorld(true); moving?.updateMatrixWorld(true);
}
