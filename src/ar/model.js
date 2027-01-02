/* =========================================================================
   The boat as chosen, as a light copy for the phone camera: in metres, one mesh per surface, small parts left out,
   round parts with fewer triangles, plain materials. Cut off at the water line, so it lies on the water.
   ========================================================================= */
import * as THREE from 'three';
import { plain as unpacked } from '../engine/squeeze.js';
import { MeshoptSimplifier } from '../vendor/meshopt_simplifier.js';

const SKIP = /socket|stitch|pinhole|screw|drain|hob_ring|display/i;       // nobody sees these on a phone
const FINE = 0.004;                                                       // metres a simplified surface may be off
const breath = () => new Promise((r) => setTimeout(r));                   // the page stays alive between two steps

/* → THREE.Group. The nearest side of the boat lies 0.6 m behind the origin, the point the visitor picks:
   with the origin in the middle they would stand in the living room. Side: +z, the side with the name. */
export async function arModel(stage, onProgress = () => {}) {
  await MeshoptSimplifier.ready;
  const root = stage.boatRoot; root.updateMatrixWorld(true);
  const toBoat = root.matrixWorld.clone().invert(), water = new THREE.Vector3(0, stage.lake.level(), 0).applyMatrix4(toBoat).y, sets = new Map(), m4 = new THREE.Matrix4(), one = new THREE.Matrix4();
  root.traverseVisible((o) => {
    if (!o.isMesh || o.userData.rasterOnly) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m?.isMeshStandardMaterial || SKIP.test(m.name) || SKIP.test(o.name) || (m.transparent && m.opacity < 0.02)) return;
    const list = sets.get(m) ?? []; sets.set(m, list);
    for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
      m4.multiplyMatrices(toBoat, o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(i, one); m4.multiply(one); }
      list.push([o.geometry, m4.clone()]);
    }
  });
  const group = new THREE.Group(); let n = 0, box = new THREE.Box3();
  for (const [m, list] of sets) {
    const g = merge(list, m.map, water); if (g) {
      const mesh = new THREE.Mesh(g, plain(m)); mesh.name = m.name; group.add(mesh); g.computeBoundingBox(); box.union(g.boundingBox);
    }
    onProgress(++n / sets.size); await breath();
  }
  for (const c of group.children) c.geometry.translate(0, -water, -box.max.z - 0.6);
  group.userData.size = box.getSize(new THREE.Vector3());
  return group;
}

function merge(list, map, water) {
  let nv = 0, ni = 0; for (const [g] of list) { nv += g.attributes.position.count; ni += (g.index ?? g.attributes.position).count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = map ? new Float32Array(nv * 2) : null, idx = new Uint32Array(ni);
  const v = new THREE.Vector3(), t = new THREE.Vector2(), nm = new THREE.Matrix3(); let a = 0, b = 0;
  if (map) map.updateMatrix();
  for (const [g, m] of list) {
    const P = g.attributes.position, N = g.attributes.normal, T = map && (g.attributes[map.channel ? `uv${map.channel}` : 'uv'] ?? null), turned = m.determinant() < 0; nm.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); pos.set([v.x, Math.max(v.y, water), v.z], (a + i) * 3);
      if (N) v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); else v.set(0, 1, 0); nor.set([v.x, v.y, v.z], (a + i) * 3);
      if (T) { t.fromBufferAttribute(T, i).applyMatrix3(map.matrix); uv.set([t.x, map.flipY ? 1 - t.y : t.y], (a + i) * 2); }     // v runs down, like the picture
    }
    const I = g.index, c = (I ?? P).count, at = (i) => a + (I ? I.getX(i) : i);
    for (let i = 0; i + 2 < c; i += 3) {
      const x = at(i), y = at(i + 1), z = at(i + 2);
      if (pos[x * 3 + 1] <= water && pos[y * 3 + 1] <= water && pos[z * 3 + 1] <= water) continue;                              // under water
      idx[b++] = x; idx[b++] = turned ? z : y; idx[b++] = turned ? y : z;
    }
    a += P.count;
  }
  if (!b) return null;
  let I = idx.slice(0, b);
  if (b > 1500) I = MeshoptSimplifier.simplify(I, pos, 3, 0, FINE / MeshoptSimplifier.getScale(pos, 3))[0];
  // only the corners still in use
  const [remap, left] = MeshoptSimplifier.compactMesh(I), g = new THREE.BufferGeometry();
  const take = (from, k) => { const to = new Float32Array(left * k); for (let i = 0; i < nv; i++) { const j = remap[i]; if (j !== 0xffffffff) for (let q = 0; q < k; q++) to[j * k + q] = from[i * k + q]; } return new THREE.BufferAttribute(to, k); };
  g.setAttribute('position', take(pos, 3)); g.setAttribute('normal', take(nor, 3)); if (uv) g.setAttribute('uv', take(uv, 2));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}

function plain(m) {
  const glass = m.transparent || m.transmission > 0, o = new THREE.MeshStandardMaterial({ name: m.name, color: m.color, roughness: m.roughness, metalness: m.metalness, side: m.side });
  if (glass) Object.assign(o, { color: new THREE.Color(0x1b2226), transparent: true, opacity: Math.min(m.transmission > 0 ? 0.28 : m.opacity, 0.6), roughness: 0.05, metalness: 0, depthWrite: false });
  else if (m.map?.image) { o.map = unpacked(m.map.clone()); o.map.repeat.set(1, 1); o.map.offset.set(0, 0); o.map.rotation = 0; o.map.channel = 0; o.map.flipY = false; }
  if (m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0) { o.emissive.copy(m.emissive); o.emissiveIntensity = Math.min(m.emissiveIntensity, 1.5); }
  return o;
}
