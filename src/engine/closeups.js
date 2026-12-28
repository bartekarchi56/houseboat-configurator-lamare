/* =========================================================================
   Close-ups: short camera shots of the details, one after the other, with a caption (src/ui/closeups.js).
   Inside, the camera place is looked for on the spot, so it works in every boat and floor plan: from the
   subject outwards in many directions, as far as nothing stands in the way, and the place that sees most of it wins.
   ========================================================================= */
import * as THREE from 'three';

const nameOf = (o) => o.userData?.name ?? o.name ?? '';
const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
const mats = (o) => [].concat(o.material);

/* what to show inside: node or material name, distance (m), heights of the camera (degrees), groups whose choices make the caption */
const INSIDE = [
  { id: 'sofa', title: 'Stitched cushions', material: /^INT_Stitch/, far: 1.25, tilt: [24, 34], fov: 42, groups: [] },
  { id: 'chair', title: 'Dining area', material: /^MAT_Chair/, far: 1.5, tilt: [20, 32], fov: 42, groups: [] },
  { id: 'lamp', title: 'Lamp', node: /^CFG_Lamp_/, far: 1.3, tilt: [-12, 0], fov: 40, groups: ['bar'] },
  { id: 'sink', title: 'Sink and tap', node: /^CFG_Tap_/, far: 0.95, tilt: [18, 30], fov: 40, groups: ['sink', 'ktap', 'worktop'] },
  { id: 'hob', title: 'Worktop and hob', node: /^CFG_Hob_/, far: 1.0, tilt: [28, 40], fov: 42, groups: ['hob', 'worktop', 'fronts'] },
  { id: 'bath', title: 'Bathroom', group: 'bathset', fov: 46, groups: ['bathset', 'bathwall'] },
  { id: 'bed', title: 'Bedroom', material: /^INT_Bedding/, top: true, far: 1.9, tilt: [24, 36, 50], fov: 50, groups: [] },
];
/* outside: seen from a corner of the boat: which end (x), side (z) and height the target has, and the way to the camera in metres */
const OUTSIDE = [
  { id: 'terrace', title: 'Bow terrace', at: (b, w) => [b.max.x - 1.25, w + 1.05, 0.3], from: [3.1, 1.15, 2.5], fov: 34, groups: ['terrace', 'railings'] },
  { id: 'facade', title: 'Facade', at: (b, w) => [b.max.x - 3.4, w + 1.75, b.max.z - 0.35], from: [2.9, 0.35, 2.7], fov: 32, groups: ['elevation', 'frame'] },
  { id: 'floats', title: 'Floats', at: (b, w) => [b.max.x - 1.0, w + 0.2, b.max.z - 0.6], from: [2.6, 0.45, 2.5], fov: 34, groups: ['floats'] },
  { id: 'stern', title: 'Stern', at: (b, w) => [b.min.x + 0.9, w + 1.1, 0.2], from: [-3.6, 1.0, 2.9], fov: 36, groups: ['package'] },
];

export function createCloseups(stage, getGroupCamera) {
  const v = new THREE.Vector3(), d = new THREE.Vector3();
  function meshes() { const l = []; stage.boatRoot.updateMatrixWorld(true); stage.boatRoot.traverse((o) => { if (o.isMesh && shown(o)) l.push(o); }); return l; }
  /* all visible triangles in world metres (made once), and those around a point: many times quicker than three's own ray test */
  let soup = null;
  function triangles(all) {
    if (soup) return soup;
    const size = (o) => (o.geometry.index ?? o.geometry.attributes.position).count, list = all.filter((m) => !mats(m).every((q) => q.visible === false));
    soup = new Float32Array(list.reduce((a, o) => a + size(o) * 3, 0)); let k = 0;
    for (const o of list) { const p = o.geometry.attributes.position, ix = o.geometry.index, n = size(o); for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld); soup[k++] = v.x; soup[k++] = v.y; soup[k++] = v.z; } }
    return soup;
  }
  function around(all, c, R) {
    const t = triangles(all), out = [], m = [c.x, c.y, c.z];
    next: for (let i = 0; i < t.length; i += 9) {
      for (let a = 0; a < 3; a++) { const p = t[i + a], q = t[i + 3 + a], w = t[i + 6 + a]; if (Math.min(p, q, w) > m[a] + R || Math.max(p, q, w) < m[a] - R) continue next; }
      out.push(t[i], t[i + 1], t[i + 2], t[i + 3] - t[i], t[i + 4] - t[i + 1], t[i + 5] - t[i + 2], t[i + 6] - t[i], t[i + 7] - t[i + 1], t[i + 8] - t[i + 2]);   // corner and two edges
    }
    return Float32Array.from(out);
  }
  /* metres until something is in the way (at most max) */
  function free(t, o, r, max) {
    let near = max;
    for (let i = 0; i < t.length; i += 9) {
      const ax = t[i + 3], ay = t[i + 4], az = t[i + 5], bx = t[i + 6], by = t[i + 7], bz = t[i + 8];
      const px = r.y * bz - r.z * by, py = r.z * bx - r.x * bz, pz = r.x * by - r.y * bx, det = ax * px + ay * py + az * pz; if (Math.abs(det) < 1e-12) continue;
      const sx = o.x - t[i], sy = o.y - t[i + 1], sz = o.z - t[i + 2], u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue;
      const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, w = (r.x * qx + r.y * qy + r.z * qz) / det; if (w < 0 || u + w > 1) continue;
      const l = (bx * qx + by * qy + bz * qz) / det; if (l > 0.02 && l < near) near = l;
    }
    return near;
  }
  const inNode = (o, re) => { for (let p = o; p; p = p.parent) if (re.test(nameOf(p))) return true; return false; };

  /* m² of level surface facing up: tells a duvet from a few pillows in the same cloth */
  function flat(o) {
    const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, t = [0, 1, 2].map(() => new THREE.Vector3()); let sum = 0;
    for (let i = 0; i < n; i += 3) { t.forEach((q, k) => q.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld)); v.subVectors(t[1], t[0]).cross(d.subVectors(t[2], t[0])); if (v.y > 0.8 * v.length()) sum += v.length() / 2; }
    return sum;
  }
  /* the middle of the subject, moved onto it, and some more of its points */
  function pointsOf(o, top) {
    const p = o.geometry.attributes.position, ax = [[], [], []], step = Math.max(1, Math.floor(p.count / 900)), all = [];
    for (let i = 0; i < p.count; i += step) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); all.push(v.clone()); ax[0].push(v.x); ax[1].push(v.y); ax[2].push(v.z); }
    const mid = new THREE.Vector3(...ax.map((a) => a.sort((x, y) => x - y)[a.length >> 1]));
    const above = top && all.filter((q) => Math.hypot(q.x - mid.x, q.z - mid.z) < 0.4).sort((a, b) => b.y - a.y)[0];   // soft things: from the top of them
    const hub = above || all.reduce((a, b) => (b.distanceToSquared(mid) < a.distanceToSquared(mid) ? b : a)), near = all.filter((q) => q.distanceTo(hub) < 0.45);
    const head = new THREE.Vector3(); if (top) { for (const q of all) if (q.y > mid.y + 0.1) head.add(q).sub(mid); head.setY(0).normalize(); }   // where the pillows are
    return { hub, head, near: [0.1, 0.35, 0.6, 0.85].map((k) => near[Math.floor(near.length * k)]) };
  }
  function look(s) {
    if (s.group) { const c = getGroupCamera(s.group); return c?.inside ? { ...c, fov: s.fov } : null; }
    const all = meshes(), own = all.filter((o) => (s.node ? inNode(o, s.node) : mats(o).some((m) => s.material.test(m.name)))); if (!own.length) return null;
    const size = (o) => o.geometry.attributes.position.count, o = own.reduce((a, b) => (size(b) > size(a) ? b : a));
    if (s.top && flat(o) < 1.2) return null;
    const { hub, head, near } = pointsOf(o, s.top);
    const rest = around(all, hub, s.far + 1.2), list = [];
    for (const e of s.tilt) for (let a = 0; a < 360; a += 24) {
      const h = THREE.MathUtils.degToRad(e), w = THREE.MathUtils.degToRad(a); d.set(Math.cos(h) * Math.cos(w), Math.sin(h), Math.cos(h) * Math.sin(w));
      const go = free(rest, v.copy(hub).addScaledVector(d, 0.05), d, s.far + 0.2) - 0.15;           // 15 cm clear of what is behind the camera
      if (go > s.far * (s.top ? 0.35 : 0.55)) list.push({ dir: d.clone(), go });
    }
    list.sort((a, b) => b.go - a.go - (s.top ? 9 * (b.dir.dot(head) - a.dir.dot(head)) : 0));
    let best = null;
    for (const c of list.slice(0, s.top ? 40 : 16)) {
      const pos = hub.clone().addScaledVector(c.dir, c.go); let seen = 0;
      for (const q of near) { const l = pos.distanceTo(q); if (free(rest, pos, v.copy(q).sub(pos).normalize().clone(), l + 0.05) > l - 0.04) seen++; }
      // nothing may stand right beside the lens: look through the edges of the picture too
      const fw = hub.clone().sub(pos).normalize(), rt = new THREE.Vector3(-fw.z, 0, fw.x).normalize(), up = rt.clone().cross(fw), k = Math.tan(THREE.MathUtils.degToRad(s.fov / 2)); let open = 0;
      for (const [x, y] of [[-1.2, 0], [1.2, 0], [-1, 0.9], [1, 0.9], [0, 0.95], [-0.6, -0.8], [0.6, -0.8], [0.6, 0.4], [-0.6, 0.4]]) open += Math.min(1, free(rest, pos, fw.clone().addScaledVector(rt, x * k).addScaledVector(up, y * k).normalize(), 2) / (s.far * 0.75));
      const score = seen + c.go / s.far + open - (s.top ? 4 * c.dir.dot(head) : 0); if (!best || score > best.score) best = { score, pos };
    }
    return best && { inside: true, pos: best.pos.toArray(), target: hub.toArray(), fov: s.fov };
  }
  return {
    list(inside) { return inside ? INSIDE : OUTSIDE; },
    view(s, inside) {
      if (inside) return look(s);
      const b = new THREE.Box3(), one = new THREE.Box3(); for (const o of meshes()) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.union(one.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); }
      const t = s.at(b, stage.waterline?.() ?? 0.4); return { pos: t.map((x, i) => x + s.from[i]), target: t, fov: s.fov };
    },
  };
}
