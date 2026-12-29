/* Test drive: how the boat moves. Lake metres, x east, z south; psi = heading, 0 = bow to the east,
   growing to starboard. u forward, v to starboard (m/s), r turning (rad/s). A houseboat: slow to start,
   slow to stop, slides a little in a turn, and steers with the push of the engine. */
import { LAND, JETTY, EDGE, inland } from './world.js';

export function createBoat({ top = 3.3, pull = 0.36, size = { x0: -5, x1: 5.2, z: 1.95 } } = {}) {
  const b = { x: 0, z: 0, psi: 0, u: 0, v: 0, r: 0, lever: 0, power: 0, wheel: 0, acc: 0, aground: false };
  const hull = []; for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) hull.push([size.x0 + (size.x1 - size.x0) * i / 6, s * size.z]);
  hull.push([size.x1 + 0.1, 0], [size.x0 - 0.1, 0]);
  /* Where a point is inside something solid: way out and depth */
  function solid(x, z) {
    const m = 0.02; let best = null; const rects = [[JETTY.x0, JETTY.x1, JETTY.z0, JETTY.z1], [JETTY.path - 0.95, JETTY.path + 0.95, -40, JETTY.z0]];
    for (const [x0, x1, z0, z1] of rects) if (x > x0 && x < x1 && z > z0 && z < z1) {
      const o = [[x - x0, -1, 0], [x1 - x, 1, 0], [z - z0, 0, -1], [z1 - z, 0, 1]].sort((a, c) => a[0] - c[0])[0]; best = { d: o[0] + m, nx: o[1], nz: o[2], soft: false };
    }
    for (const l of LAND) { const q = inland(l, x, z); if (q < 1.04) { const nx = (x - l.x) / l.rx ** 2, nz = (z - l.z) / l.rz ** 2, n = Math.hypot(nx, nz) || 1; best = { d: (1.04 - q) * Math.min(l.rx, l.rz), nx: nx / n, nz: nz / n, soft: true }; } }
    return best;
  }
  /* One step. bump(strength, soft) is called when it touches something */
  b.step = (dt, bump) => {
    const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; b.aground = false;
    for (let i = 0; i < n; i++) {
      b.power += (b.lever - b.power) * (1 - Math.exp(-h * 1.7));
      const push = pull * b.power * (b.power < 0 ? 0.5 : 1), k = pull / top ** 2, u0 = b.u;
      b.u += (push - k * b.u * Math.abs(b.u) - 0.022 * b.u + b.v * b.r * 0.6 - 0.32 * Math.abs(b.r) * b.u) * h;
      b.v += (-(0.8 + 0.6 * Math.abs(b.v)) * b.v - b.u * b.r * 0.62 - push * b.wheel * 0.10) * h;
      b.r += (b.wheel * (push * 0.40 + b.u * Math.abs(b.u) * 0.0098) - b.r * (0.62 + 0.14 * Math.abs(b.u))) * h;
      /* the last metres: lines are thrown to the jetty and draw the boat alongside */
      b.roped = !!b.lines && Math.abs(b.x) < 9 && b.z > -1 && b.z < 5.5 && Math.abs(Math.sin(b.psi)) < 0.55 && Math.abs(b.u) < 1.2;
      if (b.roped) { const e = Math.sin(b.psi) * Math.sign(Math.cos(b.psi)), side = Math.cos(b.psi) * (-0.3 - b.z) * 0.11, fwd = Math.sin(b.psi) * (-0.3 - b.z) * 0.11; b.v += (side - b.v * 0.5) * h; b.u += (fwd - b.u * 0.28) * h; b.r -= (e * 0.16 + b.r * 0.6) * h; }
      b.acc += ((b.u - u0) / h - b.acc) * Math.min(1, h * 3);
      const out = Math.hypot(b.x - EDGE.x, b.z - EDGE.z) - EDGE.r; b.far = out > -8;
      const c = Math.cos(b.psi), s = Math.sin(b.psi); let wx = c * b.u - s * b.v, wz = s * b.u + c * b.v;
      if (out > 0) { const p = Math.min(1.4, out * 0.12) * h; wx += (EDGE.x - b.x) / EDGE.r * p; wz += (EDGE.z - b.z) / EDGE.r * p; }
      b.x += wx * h; b.z += wz * h; b.psi += b.r * h;
      let hit = null;
      for (const [px, pz] of hull) { const ax = c * px - s * pz, az = s * px + c * pz, q = solid(b.x + ax, b.z + az); if (q && (!hit || q.d > hit.d)) hit = { ...q, ax, az }; }
      if (hit) {
        b.x += hit.nx * Math.min(hit.d, 0.12); b.z += hit.nz * Math.min(hit.d, 0.12); b.aground = hit.soft;
        const vx = wx - b.r * hit.az, vz = wz + b.r * hit.ax, vn = vx * hit.nx + vz * hit.nz;
        if (vn < 0) { const arm = hit.ax * hit.nz - hit.az * hit.nx, j = -1.18 * vn / (1 + arm * arm / 11); wx += j * hit.nx; wz += j * hit.nz; b.r += j * arm / 11; if (hit.soft) { wx *= 0.97; wz *= 0.97; } if (vn < -0.12) bump?.(-vn, hit.soft); }
      }
      b.u = c * wx + s * wz; b.v = -s * wx + c * wz;
    }
  };
  /* Alongside the jetty, nearly still, either way round */
  b.moored = () => Math.abs(b.x) < 4.5 && b.z > -0.6 && b.z < 1.7 && Math.abs(Math.sin(b.psi)) < 0.2 && Math.abs(b.u) < 0.35 && Math.abs(b.v) < 0.25;
  b.reset = () => Object.assign(b, { x: 0, z: 0, psi: 0, u: 0, v: 0, r: 0, lever: 0, power: 0, wheel: 0, acc: 0, lines: false, roped: false });
  return b;
}
