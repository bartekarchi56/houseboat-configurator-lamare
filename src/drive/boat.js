/* Test drive: how the boat moves. Lake metres, x east, z south; psi = heading, 0 = bow to the east,
   growing to starboard. u forward, v to starboard (m/s), r turning (rad/s).
   A houseboat is long, flat and heavy, and it is steered by turning the engine: the wheel moves the engine (with a delay),
   the push of the engine swings the stern, the hull takes seconds to begin turning and as long to stop again. Without
   throttle there is next to no steering. hull: [stern x, bow x, half width]; pull: push of the engine (m/s2);
   top: speed at full throttle (m/s). A longer boat turns and answers more slowly by itself. */
import { LAND, JETTY, EDGE, inland } from './world.js';

export const LOCK = 0.56;                                                   // the engine turns this far each way (rad)

export function createBoat({ top = 3.2, pull = 0.22, hull: [x0, x1, half] = [-5, 5.2, 1.95] } = {}) {
  const L = x1 - x0, k2 = (L * L + 4 * half * half) / 12, arm = -x0 + 0.1, slow = (10.2 / L) ** 0.8;
  /* Where it lies at the jetty: half a metre of water between the two */
  const berth = { x: 0, z: half - 1.95 }, start = { x: berth.x, z: berth.z, psi: 0, u: 0, v: 0, r: 0, lever: 0, power: 0, wheel: 0, rudder: 0, acc: 0, aground: false, lines: false, roped: false };
  const b = { ...start, berth, length: L };
  const hull = [], N = Math.ceil(L / 1.6); for (let i = 0; i <= N; i++) for (const s of [-1, 1]) hull.push([x0 + L * i / N, s * half]);
  hull.push([x1 + 0.1, 0], [x0 - 0.1, 0]);
  /* Where a point is inside something solid: way out and depth */
  function solid(x, z) {
    const m = 0.02; let best = null; const rects = [[JETTY.x0, JETTY.x1, JETTY.z0, JETTY.z1], [JETTY.path - 0.95, JETTY.path + 0.95, -40, JETTY.z0]];
    for (const [x0, x1, z0, z1] of rects) if (x > x0 && x < x1 && z > z0 && z < z1) {
      const o = [[x - x0, -1, 0], [x1 - x, 1, 0], [z - z0, 0, -1], [z1 - z, 0, 1]].sort((a, c) => a[0] - c[0])[0]; best = { d: o[0] + m, nx: o[1], nz: o[2], soft: false };
    }
    for (const l of LAND) { const q = inland(l, x, z); if (q < 1.04) { const nx = (x - l.x) / l.rx ** 2, nz = (z - l.z) / l.rz ** 2, n = Math.hypot(nx, nz) || 1; best = { d: (1.04 - q) * Math.min(l.rx, l.rz), nx: nx / n, nz: nz / n, soft: true }; } }
    return best;
  }
  /* Corners of the jetty that have come under the hull between two of its points: the way out is across the nearest side of the hull */
  const corners = [[JETTY.x0, JETTY.z1], [JETTY.x1, JETTY.z1], [JETTY.x1, JETTY.z0], [JETTY.x0, JETTY.z0]];
  function corner(c, s) {
    let best = null;
    for (const [px, pz] of corners) {
      const dx = px - b.x, dz = pz - b.z, lx = c * dx + s * dz, lz = -s * dx + c * dz; if (lx < x0 || lx > x1 || Math.abs(lz) > half) continue;
      const [d, nx, nz] = [[lx - x0, 1, 0], [x1 - lx, -1, 0], [lz + half, 0, 1], [half - lz, 0, -1]].sort((p, q) => p[0] - q[0])[0];
      if (!best || d > best.d) best = { d: d + 0.02, nx: c * nx - s * nz, nz: s * nx + c * nz, soft: false, ax: dx, az: dz };
    }
    return best;
  }
  /* One step. bump(strength, soft) is called when it touches something */
  b.step = (dt, bump) => {
    const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; b.aground = false;
    for (let i = 0; i < n; i++) {
      b.power += (b.lever - b.power) * (1 - Math.exp(-h * 1.1));
      { const d = b.wheel - b.rudder; b.rudder += Math.sign(d) * Math.min(Math.abs(d) * (1 - Math.exp(-h * 5)), 0.85 * h); }   // the steering cylinder needs over two seconds from side to side
      const push = pull * b.power * (b.power < 0 ? 0.5 : 1), k = (pull - 0.02 * top) / top ** 2, u0 = b.u, sn = Math.sin(b.rudder * LOCK), cs = Math.cos(b.rudder * LOCK);
      b.u += (push * cs - k * b.u * Math.abs(b.u) - 0.02 * b.u + b.v * b.r * 0.6 - 0.45 * Math.abs(b.r) * b.u) * h;
      b.v += (-(0.34 + 0.9 * Math.abs(b.v)) * b.v - b.u * b.r * 0.6 - push * sn * 0.7) * h;
      b.r += (sn * (push * arm / k2 + b.u * Math.abs(b.u) * 0.045 / L) - b.r * (0.17 + 0.06 * Math.abs(b.u) + 1.1 * Math.abs(b.r)) * slow) * h;
      /* the last metres: lines are thrown to the jetty and draw the boat alongside */
      b.roped = !!b.lines && Math.abs(b.x) < L * 0.5 + 4 && b.z > berth.z - 1 && b.z < berth.z + 5.5 && Math.abs(Math.sin(b.psi)) < 0.55 && Math.abs(b.u) < 1.2;
      if (b.roped) { const e = Math.sin(b.psi) * Math.sign(Math.cos(b.psi)), in_ = berth.z - 0.3 - b.z, side = Math.cos(b.psi) * in_ * 0.11, fwd = Math.sin(b.psi) * in_ * 0.11; b.v += (side - b.v * 0.5) * h; b.u += (fwd - b.u * 0.28) * h; b.r -= (e * 0.16 + b.r * 0.6) * h; const along = Math.max(-0.07, Math.min(0.07, (berth.x - b.x) * 0.03)) * h; b.u += Math.cos(b.psi) * along; b.v -= Math.sin(b.psi) * along; }
      b.acc += ((b.u - u0) / h - b.acc) * Math.min(1, h * 3);
      const out = Math.hypot(b.x - EDGE.x, b.z - EDGE.z) - EDGE.r; b.far = out > -8;
      const c = Math.cos(b.psi), s = Math.sin(b.psi); let wx = c * b.u - s * b.v, wz = s * b.u + c * b.v;
      if (out > 0) { const p = Math.min(1.4, out * 0.12) * h; wx += (EDGE.x - b.x) / EDGE.r * p; wz += (EDGE.z - b.z) / EDGE.r * p; }
      b.x += wx * h; b.z += wz * h; b.psi += b.r * h;
      let hit = null;
      for (const [px, pz] of hull) { const ax = c * px - s * pz, az = s * px + c * pz, q = solid(b.x + ax, b.z + az); if (q && (!hit || q.d > hit.d)) hit = { ...q, ax, az }; }
      { const q = corner(c, s); if (q && (!hit || q.d < hit.d)) hit = q; }
      if (hit) {
        b.x += hit.nx * Math.min(hit.d, 0.12); b.z += hit.nz * Math.min(hit.d, 0.12); b.aground = hit.soft;
        const vx = wx - b.r * hit.az, vz = wz + b.r * hit.ax, vn = vx * hit.nx + vz * hit.nz;
        if (vn < 0) { const lever = hit.ax * hit.nz - hit.az * hit.nx, j = -1.18 * vn / (1 + lever * lever / k2); wx += j * hit.nx; wz += j * hit.nz; b.r += j * lever / k2; if (hit.soft) { wx *= 0.97; wz *= 0.97; } if (vn < (hit.soft ? -0.12 : -0.22)) bump?.(-vn, hit.soft); }
      }
      b.u = c * wx + s * wz; b.v = -s * wx + c * wz;
    }
  };
  /* Alongside the jetty, nearly still, either way round */
  b.moored = () => Math.abs(b.x - berth.x) < 4.5 && b.z - berth.z > -0.6 && b.z - berth.z < 1.7 && Math.abs(Math.sin(b.psi)) < 0.2 && Math.abs(b.u) < 0.35 && Math.abs(b.v) < 0.25;
  b.reset = () => Object.assign(b, start);
  return b;
}
