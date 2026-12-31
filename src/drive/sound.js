/* =========================================================================
   Test drive: what one hears. Sounds in assets/drive/sounds/: loops (engine, water, birds, night, wind, reel), each with
   a quarter of a second of its own end and beginning around it so that it runs on without a gap, and shots.mp3, all the single sounds
   one behind the other (SHOTS: start and length in seconds). They load after the drive has started; what has not arrived is silent.
   Two ways to the ear: `air` is everything outdoors (dull and quiet in the closed cabin), `room` what is at hand.
   ========================================================================= */
import { fresh } from '../files.js';

const LEAD = 0.25, LOOPS = { idle: 7.5177, run: 7.5372, electric: 7.5043, lap: 14.785, wash: 10.1943, 'birds-a': 21.7188, 'birds-b': 20.2618, night: 17.8766, wind: 13.9038, reel: 3.5183, drag: 0.765 };
const steps = (from, every, long) => Array.from({ length: 8 }, (_, i) => [from + i * every, long]);
const SHOTS = {
  gull: [[0.1, 1.544], [1.724, 1.84], [3.644, 1.412]], cuckoo: [[5.136, 1.08]], ducks: [[6.296, 2.809]], swan: [[9.185, 2.069]], owl: [[11.333, 2.191]],
  splash: [[13.604, 1.171], [14.855, 1.403], [16.339, 1.336]], plop: [[17.755, 0.321]], cast: [[18.157, 0.431], [18.668, 0.329]], snap: [[19.077, 0.467]], flap: [[19.624, 1.134]], squeak: [[20.838, 0.779]],
  horn: [[21.697, 1.237]], start: [[23.014, 2.756]], deck: steps(25.85, 0.42, 0.34), floor: steps(29.21, 0.38, 0.3), bump: [[32.25, 0.342]], creak: [[32.672, 1.971], [34.723, 2.089]], gear: [[36.892, 0.332]], door: [[37.304, 1.095], [38.479, 0.896]],
};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, rand = (a, b) => a + (b - a) * Math.random();
const NAMES = ['update', 'horn', 'bump', 'ding', 'step', 'door', 'splash', 'click', 'swish', 'snap', 'flap', 'tune', 'quack', 'shift', 'rope', 'swan', 'hush', 'mute', 'close'];

export function createSound(electric, { evening = false } = {}) {
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return Object.fromEntries(NAMES.map((n) => [n, () => {}]));
  const c = new A(), now = () => c.currentTime; let muted = false, gone = false;
  const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filt = (type, f, to) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = 0.5; n.connect(to); return n; };
  const aside = (to) => { if (!c.createStereoPanner) return Object.assign(gain(1, to), { side: null }); const p = c.createStereoPanner(); p.connect(to); return Object.assign(p, { side: p.pan }); };
  const guard = c.createDynamicsCompressor(); guard.threshold.value = -9; guard.ratio.value = 8; guard.attack.value = 0.004; guard.connect(c.destination);     // a horn and a splash together must not crackle
  const out = gain(0, guard), room = gain(1, out), airG = gain(1, out), air = filt('lowpass', 18000, airG);
  const seek = (p, v, slow = 0.15) => { if (!p || Math.abs(v - (p.aim ?? 1e9)) < 0.002 * Math.max(1, Math.abs(v))) return; p.aim = v; p.setTargetAtTime(v, now(), slow); };
  const level = () => seek(out.gain, muted || gone ? 0 : 1.25);

  /* ---------- Files ---------- */
  const load = async (name) => { const r = await fetch(fresh(new URL(`../../assets/drive/sounds/${name}.mp3`, import.meta.url).href)); if (!r.ok) throw new Error(`${name}: ${r.status}`); const b = await r.arrayBuffer(); return new Promise((ok, no) => { c.decodeAudioData(b, ok, no)?.catch?.(no); }); };
  const loop = (name, to) => {
    const side = aside(to), g = gain(0, side), v = { g: g.gain, side: side.side, rate: 1, src: null, turn(r, slow) { v.rate = r; if (v.src) seek(v.src.playbackRate, r, slow); } };
    v.ready = () => load(name).then((b) => { if (gone) return; const s = v.src = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = LEAD; s.loopEnd = LEAD + LOOPS[name]; s.playbackRate.value = v.rate; s.connect(g); s.start(0, LEAD + Math.random() * LOOPS[name]); });
    return v;
  };
  const engine = gain(1, air), tone = filt('lowpass', 2600, engine), idle = electric ? null : loop('idle', tone), run = loop(electric ? 'electric' : 'run', tone);
  const lap = loop('lap', air), wash = loop('wash', air), wind = loop('wind', air), nature = evening ? [loop('night', air)] : [loop('birds-a', air), loop('birds-b', air)], reel = loop('reel', room), drag = loop('drag', room);
  if (nature[1]) { seek(nature[0].side, -0.6); seek(nature[1].side, 0.6); }
  let shots = null; (async () => { for (const part of [[load('shots').then((b) => { shots = b; }), run.ready(), idle?.ready(), lap.ready()], [wash.ready(), ...nature.map((n) => n.ready())], [wind.ready(), reel.ready(), drag.ready()]].entries()) if (!gone) for (const r of await Promise.allSettled(part[1])) if (r.reason && !gone) console.warn('[sound]', r.reason); })();

  /* ---------- Single sounds. at: a place in the scene, heard from there; pan and gain otherwise ---------- */
  const ear = { x: 0, y: 0, z: 0, rx: 0, rz: 1 }, last = {};
  const hear = (p, near = 6) => { const dx = p.x - ear.x, dy = (p.y ?? 0) - ear.y, dz = p.z - ear.z, d = Math.hypot(dx, dy, dz); return { far: 1 / (1 + d / near), pan: clamp((dx * ear.rx + dz * ear.rz) / (d + 1.5), -0.85, 0.85) }; };
  function play(name, k = 1, { at, near, pan = 0, rate = 1, to = air, wait = 0, vary = 0.05 } = {}) {
    if (!shots || gone || c.state !== 'running') return;
    const list = SHOTS[name]; let i = Math.floor(Math.random() * list.length); if (list.length > 1 && i === last[name]) i = (i + 1) % list.length; last[name] = i;
    if (at) { const h = hear(at, near); k *= h.far; pan = h.pan; }
    const side = aside(to), g = gain(k, side), s = c.createBufferSource(); if (side.side) side.side.value = pan; s.buffer = shots; s.playbackRate.value = rate * rand(1 - vary, 1 + vary); s.connect(g); s.start(now() + wait, list[i][0], list[i][1]); s.onended = () => side.disconnect();
  }
  const note = (type, f, k, wait, long) => { const t = now() + wait, g = gain(0, room), o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t + long); o.start(t); o.stop(t + long + 0.05); o.onended = () => g.disconnect(); };

  /* A phone lets a page sound only after a touch, and stops it again for a call */
  const wake = () => { if (!gone && c.state !== 'running' && !document.hidden) c.resume?.(); }, TOUCH = ['pointerup', 'touchend', 'keydown']; TOUCH.forEach((n) => addEventListener(n, wake, true)); c.resume?.(); level();

  let on = false, live = 0, still = 0, caught = 0, reeling = -9, dragging = -9, call = 5, creak = 4, honked = -99;
  return {
    /* Every frame. s: { camera, power, speed, wanted: the engine is needed, stern: where it hangs, inside, open: the front doors, shore: 1 at the edge of the woods … 0 far out, roped } */
    update(dt, s) {
      const e = s.camera.matrixWorld.elements, t = now(), n = Math.abs(s.power), v = clamp(s.speed / 3.3), quiet = c.state !== 'running'; ear.x = e[12]; ear.y = e[13]; ear.z = e[14]; ear.rx = e[0]; ear.rz = e[2];
      /* the cabin around one's ears */
      seek(air.frequency, s.inside ? (s.open ? 4200 : 950) : 18000, 0.2); seek(airG.gain, s.inside ? (s.open ? 0.75 : 0.5) : 1, 0.2);
      /* the engine: it starts, idles, picks up; a while after one has left the wheel it is switched off and the lake gets quiet */
      still = s.wanted ? 0 : still + dt; if (electric) on = true; else if (!on && s.wanted && shots && !quiet) { on = true; caught = t + 1.1; play('start', 0.75, { at: s.stern, near: 9, vary: 0 }); } else if (on && still > 2.5) on = false;
      const alive = on && t > caught ? 1 : 0; live += (alive - live) * (1 - Math.exp(-dt * (alive ? 2.2 : 5)));
      const h = hear(s.stern, 9), up = smooth(n / 0.3); seek(run.side, h.pan * 0.7); if (idle) seek(idle.side, h.pan * 0.7); seek(tone.frequency, 1500 + 4200 * n, 0.2);
      if (electric) { seek(run.g, h.far * 1.5 * smooth(n / 0.08) * (0.18 + 0.55 * n)); run.turn(0.62 + 0.75 * n, 0.2); }
      else { seek(idle.g, h.far * 1.35 * live * (1 - 0.85 * up)); idle.turn((0.55 + 0.45 * live) * (1 + 0.55 * n), 0.2); seek(run.g, h.far * 1.9 * live * up * (0.45 + 0.55 * n)); run.turn(0.74 + 0.46 * n, 0.25); }
      /* water: lapping when still, rushing along the floats when under way; less of it from high up */
      const low = 1 / (1 + Math.max(0, ear.y - 2.8) / 7); seek(lap.g, 1.8 * (1 - 0.75 * v) * low, 0.4); seek(wash.g, 1.15 * v ** 1.3 * low, 0.4); wash.turn(0.82 + 0.3 * v, 0.4);
      seek(wind.g, (evening ? 0.16 : 0.24) + 0.24 * (1 - s.shore) + 0.25 * v, 0.6); nature.forEach((x) => seek(x.g, (evening ? 1.05 : 1) * (0.22 + 0.78 * s.shore) * (1 - 0.35 * v), 0.8));
      /* now and then somebody calls */
      if (!quiet && (call -= dt) < 0) {
        call = rand(7, 17); const pan = rand(-0.8, 0.8), k = Math.random();
        if (evening) { if (k < 0.6) play('owl', 0.10 + 0.22 * s.shore, { pan }); else play('ducks', 0.05 + 0.07 * s.shore, { pan, rate: 0.95 }); }
        else if (k < 0.45) play('gull', 0.13 + 0.12 * (1 - s.shore), { pan, vary: 0.09 });
        else if (k < 0.72) { const many = 2 + Math.floor(Math.random() * 3), loud = 0.06 + 0.2 * s.shore; for (let i = 0; i < many; i++) play('cuckoo', loud, { pan, wait: i * 1.35, vary: 0 }); call += many * 1.3; }
        else play('ducks', 0.05 + 0.13 * s.shore, { pan });
      }
      if (!quiet && s.roped && (creak -= dt) < 0) { creak = rand(6, 15); play('creak', 0.32, { at: s.stern, near: 9, rate: 0.85 }); }
      seek(reel.g, t - reeling < 0.2 ? 0.7 : 0, 0.03); seek(drag.g, t - dragging < 0.2 ? 0.75 : 0, 0.03);
    },
    horn() { if (now() - honked < 0.5) return; honked = now(); play('horn', 0.62, { vary: 0 }); play('horn', 0.10, { wait: 0.8, vary: 0, pan: -0.5, to: filt('lowpass', 750, air) }); if (!evening) call = Math.min(call, 2.2); },   // and back from the woods
    bump(k) { play('bump', 0.4 + 0.55 * clamp(k), { rate: 1.05 - 0.25 * clamp(k) }); if (k > 0.5) play('creak', 0.25, { wait: 0.25 }); },
    shift() { play('gear', 0.3, { to: room }); }, step(inside) { play(inside ? 'floor' : 'deck', inside ? 0.40 : 0.42, { to: room, vary: 0.08 }); }, door(front) { play('door', 0.5, { to: room, rate: front ? 0.82 : 1 }); },
    rope(off) { play('creak', 0.5, { rate: off ? 1.15 : 0.95 }); if (off) play('splash', 0.16, { wait: 0.7, rate: 1.3 }); }, swan(at) { play('swan', 0.9, { at, near: 9 }); },
    ding() { note('sine', 659, 0.12, 0, 0.8); note('sine', 988, 0.12, 0.13, 0.8); },
    /* fishing */
    splash(k, at) { if (k < 0.1) play('plop', 0.3, { at, near: 14 }); else if (k < 0.35) { play('plop', 0.8, { at, near: 14 }); play('splash', 0.25, { at, near: 14, rate: 1.4 }); } else play('splash', 0.3 + 0.5 * k, { at, near: 14, rate: 1.2 - 0.3 * k }); },
    click(hard) { if (hard) dragging = now(); else reeling = now(); }, swish(soft) { play('cast', soft ? 0.22 : 0.5, { to: room, rate: soft ? 0.8 : 1 }); }, snap() { play('snap', 0.55, { to: room }); }, flap() { play('flap', 0.5, { to: room }); }, quack() { play('squeak', 0.4, { to: room, vary: 0 }); },
    tune(rare) { (rare ? [523, 659, 784, 1047, 1319, 1568] : [523, 659, 784, 1047]).forEach((f, i) => note('triangle', f, 0.10, i * 0.1, 0.75)); },
    mute(x) { muted = x; level(); }, hush(x) { x ? c.suspend?.() : c.resume?.(); },
    close() { gone = true; level(); TOUCH.forEach((n) => removeEventListener(n, wake, true)); setTimeout(() => c.close?.(), 700); },
    context: c, output: guard,
  };
}
