/* =========================================================================
   LED strips outside, part of the standard equipment ("outside led lights"): on when it is dark. One runs under the
   roof beams round the whole boat, one along the foot of the walls on either side.
   model.leds = { wall: [z of the cladding, both sides], edge: outer face of the beam, cabin: [x, x], ends: [x, x] middle
   of the end beams, bow: [x, z] the frame narrows from x on, to z at the front corner, top: underside of the beams, foot: top of the ledge }, in viewer metres.
   path: [[x, z], …] a roof with a curved front: the strip under it is drawn along this line; the light still comes from the straight lines above.
   This file draws the strips; the light they throw on the boat is in look.js (lookLeds), from the same lines.
   ========================================================================= */
import * as THREE from 'three';

export const LED_LINES = 8;
export const LED_COLOR = [1.0, 0.52, 0.19];

/* → [{ a, b, down, power }] : four below the side beams, two below the end beams, two on the ledges */
export function ledLines({ wall, edge, cabin: [c0, c1], ends: [e0, e1], bow: [bx, bz], top, foot }) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), z = wall.map((w) => (w + Math.sign(w) * edge) / 2), f = wall.map((w) => w + Math.sign(w) * 0.075), y = top - 0.008, g = foot + 0.008;
  const front = z.map((q) => V(e1, y, Math.sign(q) * bz));
  return [...z.map((q) => ({ a: V(e0, y, q), b: V(bx, y, q), down: 1, power: 1 })), ...z.map((q, i) => ({ a: V(bx, y, q), b: front[i], down: 1, power: 1 })),
    { a: V(e0, y, z[1]), b: V(e0, y, z[0]), down: 1, power: 0.8 }, { a: front[1].clone(), b: front[0].clone(), down: 1, power: 0.8 },
    ...f.map((q) => ({ a: V(c0, g, q), b: V(c1, g, q), down: -1, power: 0.55 }))];
}

export function ledStrips(lines, { path, top } = {}) {
  const mat = new THREE.MeshBasicMaterial({ name: 'LED_Strip', color: new THREE.Color(...LED_COLOR).multiplyScalar(2.6) }), group = new THREE.Group();
  group.name = 'LED_Strips'; group.visible = false;
  const at = ([x, z]) => new THREE.Vector3(x, top - 0.008, z);
  const drawn = path ? [...path.map((p, i) => ({ a: at(p), b: at(path[(i + 1) % path.length]) })), ...lines.filter((l) => l.down < 0)] : lines;
  for (const { a, b } of drawn) {
    const along = b.clone().sub(a), l = along.length();
    const m = new THREE.Mesh(new THREE.BoxGeometry(l + (path ? 0.004 : 0), 0.014, 0.016), mat); m.position.copy(a).addScaledVector(along, 0.5); m.rotation.y = -Math.atan2(along.z, along.x);
    m.raycast = () => {}; group.add(m);
  }
  group.userData.dispose = () => { group.removeFromParent(); group.children.forEach((m) => m.geometry.dispose()); mat.dispose(); };
  return group;
}
