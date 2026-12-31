/* =========================================================================
   The electric water heater: a white tank hung on the wall, its two pipes, safety valve and lead below it.
   Back on the plane z = 0, facing +z, y = 0 at the bottom of the tank. Placed by config/fittings.js.
   ========================================================================= */
import * as THREE from 'three';

const R = 0.225, BACK = 0.03;                                 // 45 cm tank, 3 cm off the wall

/* tall: height of the tank (0.56 = 50 l, 0.80 = 80 l); smart: touch display of the WiFi model; mats: materials of the fittings file by name */
export function makeBoiler(tall, smart, mats) {
  const g = new THREE.Group(), zc = BACK + R;
  const white = mats.INT_White_Gloss, steel = mats.INT_Steel, dark = mats.INT_Dark_Plastic, screen = mats.INT_Screen, lit = mats.INT_AC_Display;
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  // tank: rounded shoulders above and below, a fine joint where the lids meet the jacket
  const e = 0.05, side = [];
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; side.push([R - e + e * Math.sin(a), e - e * Math.cos(a)]); }
  const seam = (y) => [[R, y - 0.003], [R - 0.0025, y - 0.0015], [R - 0.0025, y + 0.0015], [R, y + 0.003]];
  const line = [[0.0001, 0], ...side, ...seam(0.09), ...seam(tall - 0.09), ...side.map(([r, y]) => [r, tall - y]).reverse(), [0.0001, tall]];
  add(new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), 72), white, 0, 0, zc);
  for (const y of [0.13, tall - 0.13]) add(new THREE.BoxGeometry(0.30, 0.045, BACK + 0.05), steel, 0, y, (BACK + 0.05) / 2);   // wall brackets
  // control panel low on the front, curved with the tank
  const arc = (r, h, half, y, mat) => add(new THREE.CylinderGeometry(r, r, h, 24, 1, true, -half, half * 2), mat, 0, y, zc);
  if (smart) { arc(R + 0.002, 0.10, 0.20, 0.19, screen); arc(R + 0.003, 0.016, 0.055, 0.20, lit); }
  else {
    arc(R + 0.002, 0.034, 0.16, 0.055 + 0.09, dark);
    const lamp = add(new THREE.CylinderGeometry(0.004, 0.004, 0.004, 14), lit, 0.022, 0.145, zc + R + 0.001); lamp.rotation.x = Math.PI / 2;
  }
  const knob = add(new THREE.CylinderGeometry(0.020, 0.022, 0.018, 28), dark, 0, -0.008, zc + 0.10); knob.name = 'thermostat';
  // cold in with the safety valve (blue), hot out (red): down, then back into the wall
  const ring = (c) => { const m = steel.clone(); m.name = 'INT_Boiler_Ring'; m.color.set(c); m.metalness = 0; m.roughness = 0.45; return m; };
  const drop = 0.17, pipe = (x) => {
    const at = (y, z) => new THREE.Vector3(x, y, z), path = new THREE.CurvePath();
    path.add(new THREE.LineCurve3(at(0.004, zc), at(-drop + 0.03, zc)));
    path.add(new THREE.QuadraticBezierCurve3(at(-drop + 0.03, zc), at(-drop, zc), at(-drop, zc - 0.03)));
    path.add(new THREE.LineCurve3(at(-drop, zc - 0.03), at(-drop, 0)));
    add(new THREE.TubeGeometry(path, 48, 0.0085, 14), steel);
    const rose = add(new THREE.CylinderGeometry(0.024, 0.026, 0.008, 28), steel, x, -drop, 0.004); rose.rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.0145, 0.0145, 0.026, 6), steel, x, -0.022, zc);
  };
  for (const [x, c] of [[0.05, '#1f5fae'], [-0.05, '#b3261e']]) { pipe(x); add(new THREE.CylinderGeometry(0.0165, 0.0165, 0.007, 24), ring(c), x, -0.0045, zc); }
  const valve = add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.055, 20), steel, 0.075, -0.075, zc); valve.rotation.z = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.0145, 0.0145, 0.014, 20), dark, 0.108, -0.075, zc).rotation.z = Math.PI / 2;
  // lead to a socket beside the pipes
  const lead = new THREE.CatmullRomCurve3([[-0.13, 0.01, zc], [-0.135, -0.07, zc - 0.03], [-0.16, -0.15, 0.09], [-0.17, -0.17, 0.045], [-0.17, -0.17, 0.02]].map((p) => new THREE.Vector3(...p)));
  add(new THREE.TubeGeometry(lead, 40, 0.0038, 10), dark);
  add(new THREE.BoxGeometry(0.08, 0.08, 0.011), mats.MAT_Socket ?? dark, -0.17, -0.17, 0.0055);
  const plug = add(new THREE.CylinderGeometry(0.018, 0.020, 0.030, 24), dark, -0.17, -0.17, 0.026); plug.rotation.x = Math.PI / 2;
  return g;
}
