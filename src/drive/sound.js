/* Test drive: engine, water and horn, made in the browser (no files). Petrol: a low, uneven beat. Electric: a soft whine. */
export function createSound(electric) {
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return { update() {}, horn() {}, bump() {}, ding() {}, step() {}, splash() {}, click() {}, swish() {}, snap() {}, tune() {}, quack() {}, shift() {}, hush() {}, mute() {}, close() {} };
  const c = new A(), out = c.createGain(); out.gain.value = 0; out.connect(c.destination); let muted = false, gone = false;
  const gain = (v, to = out) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filt = (type, f, to, q = 0.7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
  const osc = (type, f, to) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };
  const buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = buf.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = 0.97 * l + 0.03 * (Math.random() * 2 - 1); d[i] = l * 6; }
  for (let i = 0; i < 4000; i++) d[i] = d[i] * i / 4000 + d[d.length - 4000 + i] * (1 - i / 4000);
  const noise = (to) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = 3 - 4000 / c.sampleRate; s.connect(to); s.start(); return s; };
  const water = gain(0), wf = filt('lowpass', 500, water); noise(wf); const lap = gain(0.03); noise(filt('bandpass', 420, lap, 0.6));
  const eng = gain(0), low = filt('lowpass', 320, eng); let set;
  if (electric) { const a = osc('triangle', 90, gain(0.5, low)), b = osc('sine', 270, gain(0.10, eng)), e = osc('sine', 405, gain(0.045, eng)); set = (n) => { a.frequency.setTargetAtTime(55 + 95 * n, c.currentTime, 0.12); b.frequency.setTargetAtTime(190 + 470 * n, c.currentTime, 0.12); e.frequency.setTargetAtTime(290 + 700 * n, c.currentTime, 0.12); low.frequency.setTargetAtTime(260 + 300 * n, c.currentTime, 0.1); eng.gain.setTargetAtTime(n < 0.02 ? 0 : 0.05 + 0.12 * n, c.currentTime, 0.12); }; }
  else {
    const beat = gain(0.55, low), a = osc('sawtooth', 34, gain(0.55, beat)), b = osc('square', 17, gain(0.3, beat)), e = osc('triangle', 68, gain(0.35, beat)), am = osc('sine', 8.5, gain(0.2, beat.gain)); noise(filt('bandpass', 180, gain(0.5, beat), 0.8));
    set = (n) => { const f = 27 + 46 * n; a.frequency.setTargetAtTime(f, c.currentTime, 0.15); b.frequency.setTargetAtTime(f / 2, c.currentTime, 0.15); e.frequency.setTargetAtTime(f * 2, c.currentTime, 0.15); am.frequency.setTargetAtTime(f / 4, c.currentTime, 0.15); low.frequency.setTargetAtTime(190 + 460 * n, c.currentTime, 0.12); eng.gain.setTargetAtTime(0.10 + 0.17 * n, c.currentTime, 0.15); };
  }
  const level = () => out.gain.setTargetAtTime(muted || gone ? 0 : 0.8, c.currentTime, 0.15); c.resume?.(); level();
  return {
    update(power, speed) { set(Math.abs(power)); water.gain.setTargetAtTime(0.02 + 0.42 * Math.min(1, speed / 3.3) ** 1.5, c.currentTime, 0.3); wf.frequency.setTargetAtTime(350 + 900 * Math.min(1, speed / 3.3), c.currentTime, 0.3); },
    horn() { const t = c.currentTime, g = gain(0, filt('lowpass', 1500, out)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.05); g.gain.setValueAtTime(0.16, t + 0.85); g.gain.linearRampToValueAtTime(0, t + 1.05); for (const f of [233, 294, 349]) { const o = osc('sawtooth', f, g); o.stop(t + 1.1); } },
    bump(k) { const t = c.currentTime, g = gain(0, filt('lowpass', 260, out)); g.gain.setValueAtTime(Math.min(0.9, 0.35 + k * 0.5), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4); const o = osc('sine', 85, g); o.frequency.exponentialRampToValueAtTime(38, t + 0.35); o.stop(t + 0.45); },
    ding() { const t = c.currentTime; [659, 988].forEach((f, i) => { const g = gain(0); g.gain.setValueAtTime(0, t + i * 0.13); g.gain.linearRampToValueAtTime(0.13, t + i * 0.13 + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + i * 0.13 + 0.8); osc('sine', f, g).stop(t + 1.2); }); },
    shift() { const t = c.currentTime, g = gain(0, filt('lowpass', 900, out)); g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09); const o = osc('square', 150, g); o.frequency.exponentialRampToValueAtTime(60, t + 0.08); o.stop(t + 0.1); },
    step(k) { const t = c.currentTime, g = gain(0, filt('lowpass', 240 + 120 * k, out)); g.gain.setValueAtTime(0.10, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13); const o = osc('sine', 95 + 25 * k, g); o.frequency.exponentialRampToValueAtTime(55, t + 0.12); o.stop(t + 0.15); },
    /* fishing */
    splash(k) { const t = c.currentTime, g = gain(0, filt('bandpass', 700 + 900 * (1 - k), out, 0.6)), s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = 1.6; g.gain.setValueAtTime(0.25 + 1.5 * k, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18 + 0.7 * k); s.connect(g); s.start(t, Math.random() * 2); s.stop(t + 1); const q = gain(0), o = osc('sine', 340 - 120 * k, q); q.gain.setValueAtTime(0.10 + 0.1 * k, t); q.gain.exponentialRampToValueAtTime(0.001, t + 0.16); o.frequency.exponentialRampToValueAtTime(760 - 300 * k, t + 0.13); o.stop(t + 0.18); },
    click(hard) { const t = c.currentTime, g = gain(0, filt('highpass', 1400, out)); g.gain.setValueAtTime(hard ? 0.07 : 0.035, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.022); osc('square', hard ? 2300 : 1700, g).stop(t + 0.03); },
    swish() { const t = c.currentTime, f = filt('bandpass', 500, out, 1.4), g = gain(0, f), s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = 2; f.frequency.exponentialRampToValueAtTime(2600, t + 0.2); f.frequency.exponentialRampToValueAtTime(700, t + 0.5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.3, t + 0.14); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); s.connect(g); s.start(t, Math.random() * 2); s.stop(t + 0.6); },
    snap() { const t = c.currentTime, g = gain(0); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35); const o = osc('triangle', 1500, g); o.frequency.exponentialRampToValueAtTime(130, t + 0.3); o.stop(t + 0.4); },
    tune(rare) { const t = c.currentTime; (rare ? [523, 659, 784, 1047, 1319, 1568] : [523, 659, 784, 1047]).forEach((f, i) => { const g = gain(0), a = t + i * 0.1; g.gain.setValueAtTime(0, t); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.11, a + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, a + 0.7); osc('triangle', f, g).stop(a + 0.8); }); },
    quack() { [0, 0.24].forEach((d) => { const t = c.currentTime + d, g = gain(0, filt('bandpass', 1100, out, 3)); g.gain.setValueAtTime(0, c.currentTime); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.17); const o = osc('sawtooth', 430, g); o.frequency.setValueAtTime(430, t); o.frequency.exponentialRampToValueAtTime(250, t + 0.16); o.stop(t + 0.2); }); },
    mute(on) { muted = on; level(); }, hush(on) { on ? c.suspend?.() : c.resume?.(); },
    close() { gone = true; level(); setTimeout(() => c.close?.(), 500); },
  };
}
