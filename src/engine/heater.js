/* =========================================================================
   The electric oil heater for the wall: seven round columns with their two headers, on brackets.
   Back on the plane z = 0, facing +z, y = 0 at the lower end; 46 × 58 cm like the ones drawn in the
   other floor plans. Placed by config/fittings.js.
   ========================================================================= */
import * as THREE from 'three';

const W = 0.46, H = 0.58, N = 7, R = 0.031;

export function makeOilHeater(mats) {
  const g = new THREE.Group(), z = 0.022 + R, white = mats.INT_White_Gloss, dark = mats.INT_Dark_Plastic, lit = mats.INT_AC_Display;
  const add = (geo, mat, x = 0, y = 0, dz = z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, dz); g.add(m); return m; };
  const column = new THREE.CapsuleGeometry(R, H - 2 * R, 10, 24), step = (W - 2 * R) / (N - 1);
  for (let i = 0; i < N; i++) add(column, white, -W / 2 + R + i * step, H / 2);
  for (const y of [0.07, H - 0.07]) add(new THREE.CylinderGeometry(0.017, 0.017, W - 2 * R, 20), white, 0, y).rotation.z = Math.PI / 2;
  for (const x of [-0.13, 0.13]) for (const y of [0.10, H - 0.10]) add(new THREE.BoxGeometry(0.03, 0.03, 0.03), white, x, y, 0.015);
  add(new THREE.BoxGeometry(0.05, 0.075, 0.035), dark, W / 2 + 0.006, 0.07, z);          // thermostat at the lower end
  add(new THREE.BoxGeometry(0.024, 0.010, 0.001), lit, W / 2 + 0.006, 0.088, z + 0.0182);
  return g;
}
