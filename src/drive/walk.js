/* Test drive: leaving the wheel and walking through the boat. The map of where one can stand is drawn from the
   boat as it is configured (walls, furniture, railings, floor); doors swing or slide open as one comes near.
   Boat metres: x to the bow, z to starboard, the camera moves with the boat. */
import * as THREE from 'three';

const PX = 40;                                                              // map: 40 dots a metre
const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

export function createWalk({ stage, spec, layout, start, wheelAt, pocket }) {
  const { boatRoot } = stage, W = spec.walk, floor = W.floor, own = [], [hx0, hx1, hz] = spec.hull, X0 = hx0 - 0.6, Z0 = -hz - 0.45, NX = Math.ceil((hx1 - hx0 + 1.2) * PX), NZ = Math.ceil((2 * hz + 0.9) * PX);
  /* ---------- Doors: the triangles of a leaf become a part of their own on a hinge ---------- */
  boatRoot.updateMatrixWorld(true); const inv = boatRoot.matrixWorld.clone().invert(), a = new THREE.Vector3(), M = new THREE.Matrix4(), box = new THREE.Box3();
  const meshes = () => { const l = []; boatRoot.traverse((m) => { if (m.isMesh && shown(m)) l.push(m); }); return l; };
  const count = (m) => (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count);
  const restore = [], doors = [];
  /* A door in a slanting wall: cut [ax, az, bx, bz, t0, t1] = one long edge of the leaf from end to end and how far the leaf with its handles reaches to either side of it */
  const inside = ({ box: [x0, x1, z0, z1], cut }) => {
    if (!cut) return (x, z, g) => x > x0 - g && x < x1 + g && z > z0 - g && z < z1 + g;
    const [ax, az, bx, bz, t0, t1] = cut, l = Math.hypot(bx - ax, bz - az), c = (bx - ax) / l, s = (bz - az) / l;
    return (x, z, g) => { const u = (x - ax) * c + (z - az) * s, t = (z - az) * c - (x - ax) * s; return u > -0.0015 && u < l + 0.0015 && t > t0 - g && t < t1 + g; };
  };
  /* A leaf with no room beside the opening, or one made to run inside the wall: it slides into the wall in its way (or into the
     jamb) and a hand's breadth of it stays in sight. Its corners stop at that plane, so nothing comes out on the other side. */
  const intoWall = (o, way, d) => {
    const dir = way.clone().normalize(), parts = [], v = new THREE.Vector3(); let lo = 1e9, hi = -1e9, low = 1e9; const mid = new THREE.Vector3(), b3 = new THREE.Box3();
    o.traverse((m) => {
      if (!m.isMesh) return; const G = m.geometry, P = G.attributes.position, L = inv.clone().multiply(m.matrixWorld), at = new Float32Array(P.count * 3), g = G.clone();
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(L); v.toArray(at, i * 3); b3.expandByPoint(v); const q = v.dot(dir); lo = Math.min(lo, q); hi = Math.max(hi, q); low = Math.min(low, v.y); }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at.length), 3)); m.geometry = g; own.push(g); restore.push(() => (m.geometry = G)); parts.push({ P: g.attributes.position, at, back: L.clone().invert(), m, g });
    });
    let end = hi;
    if (!pocket) {                                             // the first wall in its way, at chest height along the leaf
      b3.getCenter(mid); mid.y = low + 1.2; const from = mid.clone().addScaledVector(dir, hi - 0.02 - mid.dot(dir)).applyMatrix4(boatRoot.matrixWorld), ray = new THREE.Raycaster(from, dir.clone().transformDirection(boatRoot.matrixWorld), 0, 0.9);
      const hit = ray.intersectObject(boatRoot, true).find((h) => { if (!shown(h.object)) return false; for (let p = h.object; p; p = p.parent) if (p === o || p.name === 'Slide_Rail') return false; return true; });
      end = hit ? hi - 0.02 + hit.distance : 1e9;
    }
    const run = Math.min(way.length(), hi - lo - 0.05), set = (k) => { for (const { P, at, back } of parts) { for (let i = 0; i < P.count; i++) { v.fromArray(at, i * 3); const q = v.dot(dir); v.addScaledVector(dir, Math.min(q + run * k, Math.max(end, q)) - q).applyMatrix4(back); P.setXYZ(i, v.x, v.y, v.z); } P.needsUpdate = true; } };
    set(0); for (const { g, m } of parts) { g.boundingSphere = null; g.computeBoundingSphere(); g.boundingSphere.radius += 1.2 / m.getWorldScale(v).x; g.boundingBox = null; g.computeBoundingBox(); }
    return set;
  };
  for (const d of W.doors.filter((x) => x.layout === layout)) {
    const [x0, x1, z0, z1] = d.box, within = inside(d), pivot = new THREE.Group(); pivot.position.set(d.hinge[0], 0, d.hinge[1]); pivot.userData.leaf = true; let n = 0;
    const slider = []; boatRoot.traverse((o) => { if (d.slide && o.name === 'Slide_Leaf' && shown(o)) slider.push(o); });
    if (!slider.length) for (const m of meshes()) {
      M.multiplyMatrices(inv, m.matrixWorld); if (m.geometry.boundingBox === null) m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox).applyMatrix4(M);
      if (box.max.x < x0 || box.min.x > x1 || box.max.z < z0 || box.min.z > z1 || box.min.y > floor + 2.13 || m.material.length || /^Tkanina/.test(m.material.name)) continue;
      let g = 0; for (let p = m; p; p = p.parent) if (/^CFG_Porthole/.test(p.name)) g = 0.06;                          // the round window is thicker than the leaf: all of it goes along
      const P = m.geometry.attributes.position, I = m.geometry.index?.array, In = new Uint8Array(P.count), Y = new Float32Array(P.count), R = new Float32Array(P.count), cut = [], rest = []; let far = 0;
      for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i).applyMatrix4(M); Y[i] = a.y; R[i] = Math.hypot(a.x - d.hinge[0], a.z - d.hinge[1]); In[i] = within(a.x, a.z, g) && a.y < floor + 2.16 && a.y > floor - 0.05 ? 1 : 0; if (In[i]) far = Math.max(far, R[i]); }
      /* The rebate of the frame lies exactly on the edges of the leaf: what is there stays in the frame as well (tall: nothing of a leaf is one piece higher than that, it is the frame) */
      const rim = (p, q, r) => { const lo = Math.min(Y[p], Y[q], Y[r]), hi = Math.max(Y[p], Y[q], Y[r]); return !d.fold && (hi - lo > 1.5 ? Math.max(R[p], R[q], R[r]) < 0.07 || Math.min(R[p], R[q], R[r]) > far - 0.05 : hi - lo < 0.01 && lo > floor + 2); };
      for (let i = 0, N = count(m); i < N; i += 3) { const p = I ? I[i] : i, q = I ? I[i + 1] : i + 1, r = I ? I[i + 2] : i + 2; const on = In[p] && In[q] && In[r] && Math.max(Y[p], Y[q], Y[r]) - Math.min(Y[p], Y[q], Y[r]) < (d.tall ?? 9); if (on) cut.push(p, q, r); if (!on || rim(p, q, r)) rest.push(p, q, r); }
      if (!cut.length) continue; n += cut.length;
      const part = (ix) => { const g = new THREE.BufferGeometry(); for (const k in m.geometry.attributes) g.setAttribute(k, m.geometry.attributes[k]); g.setIndex(ix); g.boundingBox = m.geometry.boundingBox; g.boundingSphere = m.geometry.boundingSphere ?? (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere); return g; };
      const leaf = new THREE.Mesh(part(cut), m.material); leaf.castShadow = m.castShadow; leaf.receiveShadow = m.receiveShadow; leaf.renderOrder = m.renderOrder; leaf.matrixAutoUpdate = false; leaf.matrix.makeTranslation(-d.hinge[0], 0, -d.hinge[1]).multiply(M); leaf.frustumCulled = false; pivot.add(leaf); own.push(leaf.geometry);
      const whole = m.geometry; if (rest.length) { m.geometry = part(rest); own.push(m.geometry); restore.push(() => (m.geometry = whole)); } else { m.visible = false; restore.push(() => (m.visible = true)); }
    }
    if (n) boatRoot.add(pivot);
    const way = Array.isArray(d.slide) ? d.slide : [d.slide ?? 0, d.slideZ ?? 0];                          // which way a sliding leaf runs, x and z
    doors.push({ ...d, pivot, t: 0, want: 0, slider: slider.map((o) => {
      const l = { o, x: o.position.clone(), to: new THREE.Vector3(way[0], 0, way[1]).transformDirection(M.multiplyMatrices(inv, o.parent.matrixWorld).invert()).multiplyScalar(Math.hypot(...way)) };
      if (d.gone || pocket) l.into = intoWall(o, new THREE.Vector3(way[0], 0, way[1]), d);
      return l;
    }) });
  }
  boatRoot.updateMatrixWorld(true);

  /* ---------- The map ---------- */
  const S = new Uint8Array(NX * NZ), T = new Uint8Array(NX * NZ), G = new Uint8Array(NX * NZ), free = new Uint8Array(NX * NZ).fill(1);
  /* Every dot a triangle touches, seen from above */
  const mark = (F, ax, az, bx, bz, cx, cz) => {
    const u0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), u1 = Math.min(NX - 1, Math.floor(Math.max(ax, bx, cx))), v0 = Math.max(0, Math.floor(Math.min(az, bz, cz))), v1 = Math.min(NZ - 1, Math.floor(Math.max(az, bz, cz)));
    if (u1 - u0 < 1 || v1 - v0 < 1) { for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) F[v * NX + u] = 1; return; }
    const edge = (px, pz, qx, qz) => { const l = Math.hypot(qx - px, qz - pz) || 1; return [(qz - pz) / l, (px - qx) / l, (qx * pz - qz * px) / l]; }, E = [edge(ax, az, bx, bz), edge(bx, bz, cx, cz), edge(cx, cz, ax, az)], k = (bx - ax) * (cz - az) - (bz - az) * (cx - ax) > 0 ? 1 : -1;
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) if (E.every(([n, m, o]) => (n * (u + 0.5) + m * (v + 0.5) + o) * k < 0.7)) F[v * NX + u] = 1;
  };
  for (const m of meshes()) {
    let door = false; for (let p = m; p; p = p.parent) if (p.userData.leaf || p.name === 'Slide_Leaf' || /^ANIM_Door|Curtain|Pliss/.test(p.name)) door = true; if (door) continue;
    M.multiplyMatrices(inv, m.matrixWorld); if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox).applyMatrix4(M); if (box.max.y < floor - 0.2 || box.min.y > floor + 1.75) continue;
    const P = m.geometry.attributes.position, I = m.geometry.index?.array, V = new Float32Array(P.count * 3), N = Math.min(count(m), m.geometry.drawRange.count);
    for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i).applyMatrix4(M); V[i * 3] = (a.x - X0) * PX; V[i * 3 + 1] = a.y; V[i * 3 + 2] = (a.z - Z0) * PX; }
    for (let i = 0; i < N; i += 3) {
      const p = (I ? I[i] : i) * 3, q = (I ? I[i + 1] : i + 1) * 3, r = (I ? I[i + 2] : i + 2) * 3, lo = Math.min(V[p + 1], V[q + 1], V[r + 1]), hi = Math.max(V[p + 1], V[q + 1], V[r + 1]);
      if (hi > floor + 0.27 && lo < floor + 1.7) mark(hi > floor + 1.3 ? T : S, V[p], V[p + 2], V[q], V[q + 2], V[r], V[r + 2]); else if (hi - lo < 0.02 && Math.abs(lo - floor) < 0.09) mark(G, V[p], V[p + 2], V[q], V[q + 2], V[r], V[r + 2]);
    }
  }
  for (const { box: [x0, x1, z0, z1] } of doors) for (let v = Math.round((z0 - Z0) * PX) - 3; v < (z1 - Z0) * PX + 3; v++) for (let u = Math.round((x0 - X0) * PX) - 3; u < (x1 - X0) * PX + 3; u++) G[v * NX + u] = 1;   // thresholds
  /* Room to keep: 12 cm to walls and the edge of the deck, 4 cm to a chair or a table one can lean over */
  const grow = (F, on, r) => { for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) if (!!F[z * NX + x] === on) for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) if (u * u + v * v <= r * r + 1 && x + u >= 0 && x + u < NX && z + v >= 0 && z + v < NZ) free[(z + v) * NX + x + u] = 0; };
  grow(T, true, 5); grow(G, false, 3); grow(S, true, 2);
  const cell = (x, z) => { const u = Math.floor((x - X0) * PX), v = Math.floor((z - Z0) * PX); return u >= 0 && v >= 0 && u < NX && v < NZ ? v * NX + u : -1; };
  const ok = (x, z) => { const i = cell(x, z); return i >= 0 && free[i] === 1; };
  const nearest = (x, z, among) => { let best = [x, z], d = 1e9; for (let i = 0; i < free.length; i++) if (free[i] && (!among || among[i])) { const px = X0 + (i % NX + 0.5) / PX, pz = Z0 + (Math.floor(i / NX) + 0.5) / PX, q = (px - x) ** 2 + (pz - z) ** 2; if (q < d) { d = q; best = [px, pz]; } } return best; };
  const reach = (x, z) => { const seen = new Uint8Array(free.length), list = [cell(...nearest(x, z))]; seen[list[0]] = 1; while (list.length) { const i = list.pop(); for (const j of [i - 1, i + 1, i - NX, i + NX]) if (j >= 0 && j < free.length && free[j] && !seen[j]) { seen[j] = 1; list.push(j); } } return seen; };

  const me = { x: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, step: 0, inside: false, front: false, door: false }, home = nearest(...start);
  /* A cabin with a door only on the stern deck cannot be reached from the bow: offer a way there */
  const mine = reach(...home), far = W.stern && !mine[cell(...nearest(...W.stern))] ? nearest(...W.stern) : null;
  const put = ([x, z], yaw) => Object.assign(me, { x, z, yaw, pitch: -0.06, vx: 0, vz: 0 });
  const within = () => me.x < W.cabin[1] && me.x > W.cabin[0];
  let moved = false;
  return {
    me, far, doors, maps: { T, S, G }, ok, reach, cell, nearest,
    begin(yaw) { put(home, yaw); me.inside = within(); },
    stern() { put(far, 0); me.inside = within(); },
    atStern: () => !!far && !mine[cell(me.x, me.z)],
    near: () => Math.hypot(me.x - wheelAt.x, me.z - wheelAt.z),
    /* fwd, side −1..1, turn rad/s. Returns true when a door has moved (its shadow too) */
    update(dt, fwd, side, turn) {
      me.yaw -= turn * dt; const c = Math.cos(me.yaw), s = Math.sin(me.yaw), len = Math.max(1, Math.hypot(fwd, side)), v = 1.35 / len, e = 1 - Math.exp(-dt * 9);
      me.vx += ((c * fwd + s * side) * v - me.vx) * e; me.vz += ((-s * fwd + c * side) * v - me.vz) * e;
      const speed = Math.hypot(me.vx, me.vz); let gone = 0;
      if (speed > 0.02) {
        const n = Math.ceil(speed * dt / 0.02), h = dt / n;
        for (let k = 0; k < n; k++) for (const t of [0, 0.5, -0.5, 1, -1, 1.35, -1.35]) {                      // along a wall or round a corner rather than stuck on it
          const q = Math.cos(t), r = Math.sin(t), dx = (me.vx * q - me.vz * r) * q * h, dz = (me.vx * r + me.vz * q) * q * h;
          if (ok(me.x + dx, me.z + dz)) { me.x += dx; me.z += dz; gone += Math.hypot(dx, dz); break; }
        }
      }
      const before = Math.floor(me.step / 0.72); me.step += gone; me.foot = Math.floor(me.step / 0.72) !== before; me.going = gone / dt;
      const at = within(); me.changed = at !== me.inside; me.inside = at;
      me.front = Math.abs(me.x - W.front[0]) < 1.5 && Math.abs(me.z - W.front[1]) < 1.3; stage.setDoors(me.front); me.door = false;
      moved = false;
      for (const d of doors) {
        const q = Math.hypot(me.x - d.at[0], me.z - d.at[1]); const want = q < (d.want ? 1.25 : 0.95) ? 1 : 0; if (want !== d.want) me.door = true; d.want = want;
        if (d.t !== d.want) { d.t += Math.sign(d.want - d.t) * Math.min(Math.abs(d.want - d.t), dt / 0.65); const k = d.t * d.t * (3 - 2 * d.t); if (d.fold) d.pivot.scale.z = 1 - d.fold * k; else d.pivot.rotation.y = d.open * k; for (const l of d.slider) { if (l.into) l.into(k); else l.o.position.copy(l.x).addScaledVector(l.to, k); } moved = true; }
      }
      return moved;
    },
    eye: (P) => P.set(me.x, floor + 1.63 + Math.min(1, me.going / 1.2) * 0.012 * Math.sin(me.step * 8.7), me.z),
    end() { for (const d of doors) { d.pivot.removeFromParent(); for (const l of d.slider) { l.o.position.copy(l.x); } } restore.reverse().forEach((f) => f()); own.forEach((g) => g.dispose()); stage.setDoors(false, { instant: true }); },
  };
}
