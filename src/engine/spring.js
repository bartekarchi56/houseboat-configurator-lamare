/* =========================================================================
   Springs — Apple-style "damping ratio + response" parameterisation.
   damping 1.0 = critically damped (no overshoot). Response ≈ seconds.
   Springs start from the current value + velocity, so any flight can be
   interrupted or re-targeted without a jump.
   ========================================================================= */

export class Spring {
  constructor(value = 0, { damping = 1, response = 0.4 } = {}) {
    this.value = value; this.target = value; this.velocity = 0;
    this.setParams(damping, response);
  }
  setParams(damping, response) {
    this.k = Math.pow((2 * Math.PI) / response, 2);    // stiffness (mass = 1)
    this.c = 4 * Math.PI * damping / response;          // damping coefficient
  }
  step(dt) {
    // Semi-implicit Euler in small sub-steps for stability
    const n = Math.ceil(dt / (1 / 240));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = -this.k * (this.value - this.target) - this.c * this.velocity;
      this.velocity += a * h;
      this.value += this.velocity * h;
    }
    return this.value;
  }
  get settled() { return Math.abs(this.value - this.target) < 1e-3 && Math.abs(this.velocity) < 1e-3; }
}

/* Six independent scalar springs (camera xyz + target xyz) — decomposed per axis. */
export class CameraSpring {
  constructor(camera, controls) {
    this.camera = camera; this.controls = controls; this.active = false;
    this.springs = Array.from({ length: 6 }, () => new Spring(0, { damping: 1, response: 1.1 }));
  }
  to(pos, target) {
    const cur = [...this.camera.position.toArray(), ...this.controls.target.toArray()];
    const dst = [...pos.toArray(), ...target.toArray()];
    this.springs.forEach((s, i) => {
      if (!this.active) { s.value = cur[i]; s.velocity = 0; }   // start from the live value
      s.target = dst[i];
    });
    this.active = true;
  }
  stop() { this.active = false; this.springs.forEach((s) => (s.velocity = 0)); }
  // Jump straight to the destination (used when a flight into an interior is interrupted)
  finish() {
    if (!this.active) return;
    const v = this.springs.map((s) => (s.value = s.target));
    this.camera.position.set(v[0], v[1], v[2]);
    this.controls.target.set(v[3], v[4], v[5]);
    this.stop();
  }
  update(dt) {
    if (!this.active) return;
    const v = this.springs.map((s) => s.step(dt));
    this.camera.position.set(v[0], v[1], v[2]);
    this.controls.target.set(v[3], v[4], v[5]);
    if (this.springs.every((s) => s.settled)) this.active = false;
  }
}

/* Apple's momentum projection (Designing Fluid Interfaces sample code). */
export function project(velocity /* px/s */, decelerationRate = 0.998) {
  return (velocity / 1000) * decelerationRate / (1 - decelerationRate);
}

export function rubberband(overshoot, dimension, constant = 0.55) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}
