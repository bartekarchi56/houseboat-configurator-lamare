/* =========================================================================
   Shared fittings (toilets, radiators, towel radiators, doors, fridge …) from one small file,
   stood in the rooms of every boat and floor plan as listed in config/fittings.js. The CAD piece
   they replace is cut out of its mesh, or split off as a part of its own that options can switch.
   ========================================================================= */
import * as THREE from 'three';
import { makeBoiler } from './boiler.js';
import { makeOilHeater } from './heater.js';

export const FITTINGS_FILE = 'models/fittings.gltf.json';
const nameOf = (o) => o.userData?.name ?? o.name ?? '';

/* Connected pieces of a mesh: [{ faces: [index of the first corner], pts: [Vector3 in world] }] */
function pieces(mesh) {
  const pos = mesh.geometry.attributes.position, idx = mesh.geometry.index;
  const count = idx ? idx.count : pos.count, at = (i) => (idx ? idx.getX(i) : i);
  const key = new Map(), id = new Int32Array(pos.count), pts = [], up = [], v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    const k = `${Math.round(v.x * 1e3)},${Math.round(v.y * 1e3)},${Math.round(v.z * 1e3)}`;
    let n = key.get(k); if (n === undefined) { n = pts.length; key.set(k, n); pts.push(v.clone()); up.push(n); }
    id[i] = n;
  }
  const top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < count; i += 3) { const r = top(id[at(i)]); up[top(id[at(i + 1)])] = r; up[top(id[at(i + 2)])] = r; }
  const out = new Map();
  const get = (r) => { if (!out.has(r)) out.set(r, { faces: [], pts: [] }); return out.get(r); };
  pts.forEach((p, i) => get(top(i)).pts.push(p));
  for (let i = 0; i < count; i += 3) get(top(id[at(i)])).faces.push(i);
  return [...out.values()];
}

/* Belongs to an optional part of its own (CFG_Porthole, …): never CAD to be cut */
const ownPart = (o, from) => { for (let p = o; p && p !== from; p = p.parent) if (/^cfg_(?!layout)/i.test(nameOf(p))) return true; return false; };

/* Take the pieces that lie wholly inside (test(point)) out of every mesh under `from`; returns them as new meshes */
function carveOut(from, test, near) {
  const got = [], meshes = [], box = new THREE.Box3();
  from.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && !o.userData.fitting && !ownPart(o, from)) meshes.push(o); });
  for (const o of meshes) {
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    if (!box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).intersectsBox(near)) continue;
    const all = pieces(o), hit = all.filter((p) => p.pts.every(test)); if (!hit.length) continue;
    const g = o.geometry, idx = g.index, corner = (i) => (idx ? idx.getX(i) : i);
    const list = (ps) => ps.flatMap((p) => p.faces.flatMap((i) => [corner(i), corner(i + 1), corner(i + 2)]));
    const part = new THREE.BufferGeometry(), used = list(hit), map = new Map(used.map((i) => [i, 0])); [...map.keys()].forEach((i, n) => map.set(i, n));
    for (const [n, a] of Object.entries(g.attributes)) {
      const arr = new Float32Array(map.size * a.itemSize);
      for (const [i, k] of map) for (let c = 0; c < a.itemSize; c++) arr[k * a.itemSize + c] = a.getComponent(i, c);
      part.setAttribute(n, new THREE.BufferAttribute(arr, a.itemSize));
    }
    part.setIndex(used.map((i) => map.get(i)));
    const m = new THREE.Mesh(part, o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow;
    m.matrix.copy(o.matrixWorld); m.matrixAutoUpdate = false; got.push(m);
    g.setIndex(list(all.filter((p) => !hit.includes(p))));
  }
  return got;
}

/* The same shelf unit, shorter: its low-z end moves to `to`, the compartments before that go. Takes the meshes
   carveOut returned (world coordinates in their matrix) and leaves them as they are. */
function shorten(meshes, to) {
  const v = new THREE.Vector3(), out = [];
  const whole = new THREE.Box3(); meshes.forEach((m) => { m.updateMatrixWorld(true); whole.expandByObject(m); });
  // the end board of the frame, the piece that runs the whole length; inner boards may stick out a little past it
  let z0 = Infinity; for (const m of meshes) for (const p of pieces(m)) { const z = p.pts.map((q) => q.z), a = Math.min(...z); if (Math.max(...z) - a > 0.9 * (whole.max.z - whole.min.z)) z0 = Math.min(z0, a); }
  const middle = (z0 + to) / 2;
  for (const m of meshes) {
    const keep = pieces(m).filter((p) => { const z = p.pts.map((q) => q.z), a = Math.min(...z), b = Math.max(...z); return b > to + 0.1 && (a > to - 0.1 || b > whole.max.z - 0.01); });
    if (!keep.length) continue;
    const g = m.geometry.clone(), idx = m.geometry.index, pos = g.attributes.position, moved = new Set(), inv = m.matrix.clone().invert(), list = [];
    const frame = (p) => p.pts.some((q) => q.z < middle);          // runs the whole length: its end board comes along
    for (const p of keep) { const long = frame(p); for (const f of p.faces) for (let c = f; c < f + 3; c++) {
      const i = idx.getX(c); list.push(i); if (moved.has(i)) continue; moved.add(i);
      v.fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.matrix);
      v.z = long && v.z < middle ? v.z - z0 + to : Math.max(v.z, to); v.applyMatrix4(inv); pos.setXYZ(i, v.x, v.y, v.z);
    } }
    g.setIndex(list); g.computeBoundingBox(); g.computeBoundingSphere();
    const n = new THREE.Mesh(g, m.material); n.castShadow = m.castShadow; n.receiveShadow = m.receiveShadow; n.matrix.copy(m.matrix); n.matrixAutoUpdate = false; out.push(n);
  }
  return out;
}

/* Stand everything in place. Runs again when another floor plan has been downloaded: rooms already done
   are left alone. root.userData.fittingKit is the loaded file; without it the boat stays as drawn in CAD. */
export function addFittings(root, spec) {
  const kit = root.userData.fittingKit;
  if (!spec || !kit) return false;
  // rooms can come in two halves of the same name: the CAD file and the modelled interior
  const holders = new Map(), halves = new Map();
  root.traverse((o) => { const n = nameOf(o); if (!(n in spec.parts)) return; if (!holders.has(n)) holders.set(n, o); (halves.get(n) ?? halves.set(n, []).get(n)).push(o); });
  if ('' in spec.parts) { holders.set('', root); halves.set('', [root]); }
  // a plan in a file of its own brings its half later: what is cut out of the CAD, or turned, happens there too
  const done = (root.userData.fitted ??= new Set()), fresh = (n) => halves.get(n).filter((h) => !done.has(h)), todo = [...holders].filter(([n]) => fresh(n).length);
  if (!todo.length) return false;
  const mats = {}; kit.traverse((o) => { if (o.isMesh) mats[o.material.name] ??= o.material; });
  const BOILER = { Boiler: [0.56, false], Boiler_80: [0.80, false], Boiler_WiFi: [0.56, true] };
  const part = (n) => { if (BOILER[n]) return makeBoiler(...BOILER[n], mats); if (n === 'Oil_Heater') return makeOilHeater(mats); let r; kit.traverse((o) => { if (nameOf(o) === `FIT_${n}`) r ??= o; }); return r; };
  // the boat may be rocking on the water right now: work in the frame it was measured in
  const moving = root.parent; root.parent = null; root.updateMatrixWorld(true);
  const floor = spec.floor, back = new THREE.Matrix4(), M = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const [name, holder] of todo) {
    const first = !done.has(holder), late = fresh(name); late.forEach((h) => done.add(h));
    const { at = [], cut = [], doors = [], mirror = [], panels = [] } = spec.parts[name];
    // the CAD "boiler", a cupboard on the floor with a tank standing in it, gives way to the one on the wall
    if (at.some(([n]) => BOILER[n])) for (const h of late) { const old = []; h.traverse((o) => { if (/^INT_Tech(_?\d+)?$/.test(nameOf(o))) old.push(o); }); old.forEach((o) => { o.traverse((q) => q.geometry?.dispose()); o.removeFromParent(); }); }
    const wrap = (label, objs, matrix) => {
      const g = new THREE.Group(); g.name = label; g.userData = { name: label }; g.matrixAutoUpdate = false;
      g.matrix.copy(back.copy(holder.matrixWorld).invert()); if (matrix) g.matrix.multiply(matrix);
      g.add(...objs); g.traverse((o) => { o.userData.fitting = true; }); holder.add(g);
    };
    for (const c of cut) {
      const [x0, y0, z0, x1, y1, z1] = c.box, b = new THREE.Box3(new THREE.Vector3(x0, y0 + floor, z0), new THREE.Vector3(x1, y1 + floor, z1));
      const got = late.flatMap((h) => carveOut(h, (p) => b.containsPoint(p), b));
      if (c.short && got.length) wrap(c.short.as, shorten(got, c.short.to));
      if (c.as && got.length) wrap(c.as, got); else got.forEach((m) => m.geometry.dispose());
    }
    const place = (n, label, x, z, face, { y = 0, sx = 1, dx = 0, sw = 0 } = {}) => {
      const src = part(n); if (!src) return;
      const o = src.clone(true); o.name = n; o.userData = { name: n }; o.traverse((q) => { if (q.isMesh) q.castShadow = q.receiveShadow = true; });
      if (sw) o.traverse((q) => {                          // the wall switch is all that reaches above 0.9 m
        if (!q.isMesh) return; const g = q.geometry = q.geometry.clone(), p = g.attributes.position; q.updateWorldMatrix(true, false);
        const w = q.matrixWorld, inv = w.clone().invert();
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(w); if (v.y > 0.9) { v.x += sw; v.applyMatrix4(inv); p.setXYZ(i, v.x, v.y, v.z); } }
        g.computeBoundingBox(); g.computeBoundingSphere();
      });
      M.makeRotationY(Math.atan2(face[0], face[1])); M.setPosition(x, floor + y, z);
      if (sx !== 1 || dx) M.multiply(new THREE.Matrix4().makeTranslation(dx, 0, 0)).multiply(new THREE.Matrix4().makeScale(sx, 1, 1));
      wrap(label, [o], M.clone());
    };
    if (first) for (const [n, label, x, z, face, o] of at) place(n, label, x, z, face, o);
    for (const d of doors) {
      const f = Math.hypot(...d.face), nx = d.face[0] / f, nz = d.face[1] / f;        // out of the wall; along it: (nz, -nx)
      const b = new THREE.Box3(new THREE.Vector3(d.x - 0.45, floor - 0.02, d.z - 0.45), new THREE.Vector3(d.x + 0.45, floor + 2.12, d.z + 0.45));
      const leaf = late.flatMap((h) => carveOut(h, (p) => { v.copy(p); const a = (v.x - d.x) * nz - (v.z - d.z) * nx, t = (v.x - d.x) * nx + (v.z - d.z) * nz;
        return Math.abs(a) < 0.40 && Math.abs(t) < 0.14 && v.y > floor - 0.02 && v.y < floor + 2.12; }, b));
      if (leaf.length) wrap('CFG_Door_Hinged', leaf);
      if (!first) continue;
      const s = Math.sign(nz) || 1, [r0, r1] = s > 0 ? d.rail : [-d.rail[1], -d.rail[0]];   // rail given towards +x, the part's own x runs along (nz, -nx)
      place('Slide_Leaf', 'CFG_Door_Slide', d.x, d.z, [nx, nz]);
      place('Slide_Rail', 'CFG_Door_Slide', d.x, d.z, [nx, nz], { sx: r1 - r0, dx: (r0 + r1) / 2 });
      if (d.porthole) place('Porthole', 'CFG_Porthole', d.x, d.z, [nx, nz]);
    }
    // bathroom wall panels on bare CAD walls: [x0, z0, x1, z1, height, from height]
    let wall; kit.traverse((o) => { if (o.isMesh && o.material.name === 'MAT_Bath_Wall') wall ??= o.material; });
    for (const [x0, z0, x1, z1, top, from = 0] of wall && first ? panels : []) {
      const h = top - from, w = Math.max(Math.abs(x1 - x0), 0.012), d = Math.max(Math.abs(z1 - z0), 0.012), g = new THREE.BoxGeometry(w, h, d);
      const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) uv.setXY(i, Math.abs(nor.getX(i)) > 0.5 ? pos.getZ(i) : pos.getX(i), Math.abs(nor.getY(i)) > 0.5 ? pos.getZ(i) : pos.getY(i) + from / 2);   // 1 unit = 1 m
      const q = new THREE.Mesh(g, wall); q.receiveShadow = true; q.position.set((x0 + x1) / 2, floor + from + h / 2, (z0 + z1) / 2);
      wrap('Bath_Panel', [q]);
    }
    for (const m of mirror) {
      const list = []; for (const h of late) h.traverse((o) => { if (nameOf(o).replace(/_?\d+$/, '') === m.name.replace(/_?\d+$/, '')) list.push(o); });
      const at = new THREE.Vector3(); at[m.axis] = 2 * m.at; const sc = [1, 1, 1]; sc['xyz'.indexOf(m.axis)] = -1;
      const W = new THREE.Matrix4().makeTranslation(at).multiply(new THREE.Matrix4().makeScale(...sc));
      for (const o of list.filter((q) => !list.some((r) => r !== q && isUnder(q, r)))) {
        o.updateMatrixWorld(true);
        o.matrix.copy(back.copy(o.parent.matrixWorld).invert().multiply(W).multiply(o.matrixWorld)); o.matrixAutoUpdate = false; o.matrixWorldNeedsUpdate = true;
      }
    }
  }
  root.parent = moving; root.updateMatrixWorld(true); moving?.updateMatrixWorld(true);
  return true;
}
const isUnder = (o, a) => { for (let p = o.parent; p; p = p.parent) if (p === a) return true; return false; };
