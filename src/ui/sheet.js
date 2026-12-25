/* =========================================================================
   Bottom sheet (phones and upright tablets): 1:1 drag, momentum projection,
   velocity handoff, rubber-banding at the top. Side-panel layouts: does nothing.
   onMove(visible px) runs while it moves, so the boat stays centred above it.
   ========================================================================= */
import { Spring, project, rubberband } from '../engine/spring.js';
import { SHEET as mq } from './viewport.js';

export function makeSheet(panel, handles, { onMove: moved = () => {} } = {}) {
  const spring = new Spring(0, { damping: 1, response: 0.38 });
  let snaps = [0, 0, 0];
  let raf = 0, drag = null;

  const handle = panel.querySelector('.sheet-handle');
  const peek = () => (handle?.offsetHeight ?? 28) + (panel.querySelector('.panel-foot')?.offsetHeight ?? 120);
  let at = 1;                                        // snap in use: 0 full, 1 half, 2 price bar only
  function measure() {
    const H = panel.offsetHeight;
    // half: just over half of the screen, more on small phones so choices are in view
    const half = Math.min(H, Math.max(innerHeight * 0.54, Math.min(360, innerHeight * 0.62)));
    snaps = [0, Math.round(H - half), Math.round(H - peek())];
  }
  function setY(y) { panel.style.transform = `translateY(${y}px)`; moved(panel.offsetHeight - y); }
  // The part of the sheet below the screen edge becomes scroll room, so the last choice is always reachable
  function rest(y) {
    at = snaps.indexOf(nearest(y));
    panel.style.setProperty('--sheet-below', `${snaps[Math.min(at, 1)]}px`);
    handle?.setAttribute('aria-expanded', String(at < 2));
  }

  function animateTo(target, velocity = 0, bounce = false) {
    cancelAnimationFrame(raf);
    spring.setParams(bounce ? 0.86 : 1, 0.38);
    spring.target = target; rest(target);
    spring.velocity = velocity;
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
      setY(spring.step(dt));
      if (!spring.settled) raf = requestAnimationFrame(loop); else setY(target);
    };
    raf = requestAnimationFrame(loop);
  }

  function nearest(y) { return snaps.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a)); }

  // Tap or Enter on the handle: down to the price bar, and from there back to half (at: the snap in use, also mid-move)
  const toggle = () => animateTo(at === 2 ? snaps[1] : snaps[2]);

  function onDown(e) {
    if (!mq.matches || e.button > 0) return;
    if (e.target.closest('button, input, textarea, a') && !handle.contains(e.target)) return;
    cancelAnimationFrame(raf);
    drag = { id: e.pointerId, startY: e.clientY, y0: spring.value, hist: [[e.clientY, e.timeStamp]], moved: false, el: e.currentTarget };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.abs(dy) < 6) return;      // hysteresis
    drag.moved = true;
    let y = drag.y0 + dy;
    const max = snaps[2];
    if (y < 0) y = -rubberband(-y, panel.offsetHeight);
    else if (y > max) y = max + rubberband(y - max, panel.offsetHeight);
    spring.value = y; spring.velocity = 0;
    setY(y);
    drag.hist.push([e.clientY, e.timeStamp]);
    if (drag.hist.length > 6) drag.hist.shift();
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.moved) { toggle(); return; }
    const [a, b] = [d.hist[0], d.hist[d.hist.length - 1]];
    const v = b[1] > a[1] ? ((b[0] - a[0]) / (b[1] - a[1])) * 1000 : 0;   // px/s
    const target = nearest(spring.value + project(v));
    animateTo(target, v, Math.abs(v) > 600);
  }

  handles.forEach((h) => {
    h.addEventListener('pointerdown', onDown);
    h.addEventListener('pointermove', onMove);
    h.addEventListener('pointerup', onUp);
    h.addEventListener('pointercancel', onUp);
  });

  // keyboard and screen readers (a finger or mouse is handled above)
  handle?.addEventListener('click', (e) => { if (e.detail === 0 && mq.matches) toggle(); });

  function sync() {
    cancelAnimationFrame(raf); drag = null;
    if (mq.matches) { measure(); spring.velocity = 0; spring.value = spring.target = snaps[at]; setY(snaps[at]); rest(snaps[at]); }
    else { panel.style.transform = ''; panel.style.removeProperty('--sheet-below'); }
  }
  mq.addEventListener('change', sync);
  addEventListener('resize', () => { if (mq.matches && !drag) sync(); });
  sync();

  return { sync };
}
