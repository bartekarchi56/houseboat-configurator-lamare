/* Test drive: the parts one steers with. The wheel of the console is taken off and a finely made one of the same
   size and style is put on its shaft (rim, spokes and hub turn together, a band marks the top); the handle of the
   throttle and the engines at the stern become parts that move. end() puts the boat back as it was. */
import * as THREE from 'three';

const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
const mats = (m) => [].concat(m.material);

export function createHelm({ boatRoot, consoleOf, engines, transom }) {
  boatRoot.updateMatrixWorld(true);
  const inv = boatRoot.matrixWorld.clone().invert(), M = new THREE.Matrix4(), box = new THREE.Box3(), restore = [], own = [], keep = (x) => { own.push(x); return x; };
  /* Triangles of a mesh by bucket: pick(a, b, c) in boat metres gives -1 (stays) or the number of a moving part */
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  function split(mesh, pick) {
    M.multiplyMatrices(inv, mesh.matrixWorld); const P = mesh.geometry.attributes.position, I = mesh.geometry.index?.array, n = I ? I.length : P.count, out = new Map();
    for (let i = 0; i < n; i += 3) { const p = I ? I[i] : i, q = I ? I[i + 1] : i + 1, r = I ? I[i + 2] : i + 2, k = pick(A.fromBufferAttribute(P, p).applyMatrix4(M), B.fromBufferAttribute(P, q).applyMatrix4(M), C.fromBufferAttribute(P, r).applyMatrix4(M)); if (!out.has(k)) out.set(k, []); out.get(k).push(p, q, r); }
    return out;
  }
  const part = (mesh, ix) => { const g = keep(new THREE.BufferGeometry()); for (const k in mesh.geometry.attributes) g.setAttribute(k, mesh.geometry.attributes[k]); g.setIndex(ix); return g; };
  /* Takes the picked triangles off a mesh and hangs them on groups[k] (pivots in boat metres) */
  function move(mesh, pick, groups) {
    if (Array.isArray(mesh.material)) return; const s = split(mesh, pick); if (!s.size || (s.size === 1 && s.has(-1))) return;
    M.multiplyMatrices(inv, mesh.matrixWorld); const whole = mesh.geometry;
    for (const [k, ix] of s) { const g = groups[k]; if (k < 0 || !g) continue; const leaf = new THREE.Mesh(part(mesh, ix), mesh.material); leaf.castShadow = mesh.castShadow; leaf.receiveShadow = mesh.receiveShadow; leaf.renderOrder = mesh.renderOrder; leaf.frustumCulled = false; leaf.matrixAutoUpdate = false; leaf.matrix.copy(g.matrix).invert().multiply(M); g.add(leaf); }
    if (s.has(-1)) { mesh.geometry = part(mesh, s.get(-1)); restore.push(() => (mesh.geometry = whole)); } else { mesh.visible = false; restore.push(() => (mesh.visible = true)); }
  }
  const pivot = (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); g.updateMatrix(); boatRoot.add(g); restore.push(() => g.removeFromParent()); return g; };
  const under = (root) => { const l = []; root?.traverse((m) => { if (m.isMesh && shown(m)) l.push(m); }); return l; };

  /* ---------- The wheel: where it sits and which way its shaft points ---------- */
  const at = new THREE.Vector3(), parts = under(consoleOf), rims = parts.filter((m) => mats(m).some((x) => x.name === 'MAT_Wheel')); let wheel = null, handle = null, lean = 0.49;
  if (rims.length) {
    const pts = []; for (const m of rims) { M.multiplyMatrices(inv, m.matrixWorld); const P = m.geometry.attributes.position, step = Math.max(1, Math.floor(P.count / 1200)); for (let i = 0; i < P.count; i += step) pts.push(new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(M)); }
    const span = (f) => { let lo = 1e9, hi = -1e9; for (const q of pts) { const d = f(q); lo = Math.min(lo, d); hi = Math.max(hi, d); } return [hi - lo, (lo + hi) / 2]; };
    let best = [9]; for (let a = 0; a <= 80; a += 0.5) { const c = Math.cos(a / 57.2958), s = Math.sin(a / 57.2958), d = span((q) => -q.x * c + q.y * s); if (d[0] < best[0]) best = [d[0], a / 57.2958, d[1]]; }
    lean = best[1]; const ax = new THREE.Vector3(-Math.cos(lean), Math.sin(lean), 0), up = new THREE.Vector3(Math.sin(lean), Math.cos(lean), 0), v = span((q) => q.dot(up)), R = v[0] / 2;      // ax: along the shaft to the helmsman
    at.copy(ax).multiplyScalar(best[2]).addScaledVector(up, v[1]); at.z = span((q) => q.z)[1];
    const hub = pivot(at.x, at.y, at.z), D = new THREE.Vector3(), rel = (a, b, c) => { D.copy(a).add(b).add(c).divideScalar(3).sub(at); const s = D.dot(ax); return [s, Math.sqrt(Math.max(0, D.lengthSq() - s * s))]; }, off = {};
    for (const m of parts) { const name = mats(m)[0].name; if (name === 'MAT_Wheel') { m.visible = false; restore.push(() => (m.visible = true)); continue; }
      if (name === 'INT_Steel') move(m, (a, b, c) => { const [s, r] = rel(a, b, c); return r < R + 0.01 && Math.abs(s) < 0.09 ? 0 : -1; }, [off.g ??= new THREE.Group()]); else if (name === 'INT_Black_Metal') move(m, (a, b, c) => { const [s, r] = rel(a, b, c); return r < 0.05 && s > -0.035 && s < 0.08 ? 0 : -1; }, [off.g ??= new THREE.Group()]); }
    hub.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), up, ax)); wheel = makeWheel(R, keep); hub.add(wheel);
    /* The throttle beside it: arm and grip swing about the axle in their box, ahead = away from the helmsman */
    const y0 = at.y + 0.135, h = pivot(at.x + 0.202, at.y + 0.09, at.z + 0.28); handle = h;
    for (const m of parts) if (mats(m)[0].name === 'INT_Black_Metal') move(m, (a, b, c) => { const l = Math.min(a.x, b.x, c.x) - at.x, r = Math.max(a.x, b.x, c.x) - at.x, y = Math.min(a.y, b.y, c.y), lid = y < y0 + 0.01 && Math.max(a.y, b.y, c.y) - y < 0.002, z = Math.min(a.z, b.z, c.z) - at.z, z1 = Math.max(a.z, b.z, c.z) - at.z; return !lid && l > 0.14 && r < 0.28 && y > y0 && z > 0.22 && z1 < 0.46 ? 0 : -1; }, [h]);
    for (const m of h.children) m.castShadow = true;
  }

  /* ---------- The engines: each on its own pin at the transom ---------- */
  const list = engines.flatMap((g) => under(g)), zs = []; let motors = [];
  if (list.length) {
    let lo = 1e9, hi = -1e9; for (const m of list) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox).applyMatrix4(M.multiplyMatrices(inv, m.matrixWorld)); lo = Math.min(lo, box.min.z); hi = Math.max(hi, box.max.z); }
    if (hi - lo > 0.8) zs.push([lo, lo + 0.42], [hi - 0.42, hi]); else zs.push([lo, hi]);
    const mid = (lo + hi) / 2; motors = zs.map(([p, q]) => pivot(transom, 1, (p + q) / 2));
    for (const m of list) move(m, (a, b, c) => (motors.length > 1 && (a.z + b.z + c.z) / 3 > mid ? 1 : 0), motors);
  }

  return {
    at, lean, motors, wheel, handle, own,
    /* wheel: rad to starboard; lever -1..1; rudder: rad, the push swings the stern the other way */
    set(turn, lever, rudder) { if (wheel) wheel.rotation.z = -turn; if (handle) handle.rotation.z = -lever * 0.62; for (const g of motors) g.rotation.y = rudder; },
    end() { restore.reverse().forEach((f) => f()); own.forEach((x) => x.dispose()); },
  };
}

/* Local axes: x to starboard, y up along the wheel, z along the shaft to the helmsman. R: outer radius of the rim */
function makeWheel(R, keep) {
  const g = new THREE.Group(), std = (o) => keep(new THREE.MeshStandardMaterial(o));
  const grip = std({ color: 0x131416, roughness: 0.58 }), steel = std({ color: 0xd9dde0, roughness: 0.2, metalness: 1 }), black = std({ color: 0x1b1d1f, roughness: 0.38, metalness: 0.25 }), mark = std({ color: 0xee8f2f, roughness: 0.5 });
  const add = (geo, mat, to = g) => { const m = new THREE.Mesh(keep(geo), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; to.add(m); return m; };
  /* Rim: round in the hand, with soft hollows for the fingers on the far side */
  const tube = 0.0158, r0 = R - tube, NU = 240, NV = 24, ring = (from, to, thick, mat) => {
    const p = [], ix = [], n = Math.max(2, Math.round(NU * (to - from) / 6.2832)); for (let i = 0; i <= n; i++) { const u = from + (to - from) * i / n, dent = 0.5 - 0.5 * Math.cos(u * 40); for (let j = 0; j <= NV; j++) { const v = j / NV * 6.28319, far = Math.max(0, -Math.sin(v)) * (0.6 + 0.4 * Math.max(0, -Math.cos(v))), t = thick * (1 - 0.13 * dent * far); p.push(Math.sin(u) * (r0 + Math.cos(v) * t), Math.cos(u) * (r0 + Math.cos(v) * t), Math.sin(v) * t); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(ix); q.computeVertexNormals(); return add(q, mat);
  };
  ring(0, 6.28319, tube, grip); ring(-0.045, 0.045, tube * 1.035, mark);
  for (const s of [-1, 1]) ring(s * 0.056 - 0.006, s * 0.056 + 0.006, tube * 1.03, steel);
  /* Five spokes, a little dished: steel, in a sleeve where they meet the rim */
  for (let i = 0; i < 5; i++) {
    const a = (i + 0.5) / 5 * 6.28319, arm = new THREE.Group(); arm.rotation.z = -a; g.add(arm);          // the top, between two spokes, stays open for the view
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.022, -0.020), new THREE.Vector3(0, r0 * 0.34, -0.018), new THREE.Vector3(0, r0 * 0.7, -0.007), new THREE.Vector3(0, r0, 0)]);
    add(new THREE.TubeGeometry(curve, 28, 0.0056, 14), steel, arm); const end = new THREE.CatmullRomCurve3([0.76, 0.84, 0.92, 1].map((t) => curve.getPointAt(t)));
    add(new THREE.TubeGeometry(end, 14, 0.0098, 16), grip, arm); const cap = add(new THREE.TorusGeometry(0.0078, 0.0026, 10, 20), steel, arm); cap.position.copy(curve.getPointAt(0.76)); cap.rotation.x = Math.PI / 2 - 0.12;
  }
  const lathe = (pts, mat) => { const m = add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 48), mat); m.rotation.x = Math.PI / 2; return m; };
  lathe([[0.017, -0.095], [0.017, -0.05], [0.030, -0.042], [0.036, -0.030], [0.036, -0.014], [0.033, -0.006], [0.028, -0.003]], steel);        // hub on the shaft
  lathe([[0.0285, -0.004], [0.0275, 0.002], [0.021, 0.0065], [0.010, 0.0085], [0, 0.009]], black); const eye = add(new THREE.TorusGeometry(0.0235, 0.0011, 8, 48), steel); eye.position.z = 0.0052;
  return g;
}
